import { z } from "zod";
import { type EngineContext, type EngineStep, type GameEngine, GameRuleError, type Json, type MoneyMove } from "../../sdk/engine";
import { type Card, cardValue, createShoe, isCard, rankOf, shuffle } from "./cards";
import { handTotal, isNaturalBlackjack } from "./hand";
import { RULES } from "./rules";
import type { BlackjackAction, BlackjackView, HandResult, PublicHand } from "./types";

// ─── Schémas ────────────────────────────────────────────────────────────────

const cardSchema = z.custom<Card>(isCard, "Carte invalide");

const handSchema = z.object({
  cards: z.array(cardSchema).max(22),
  bet: z.number().int().positive(),
  doubled: z.boolean(),
  fromSplit: z.boolean(),
  splitAces: z.boolean(),
  status: z.enum(["PLAYING", "STOOD", "BUST", "BLACKJACK"]),
  result: z.enum(["BLACKJACK", "WIN", "PUSH", "LOSS"]).nullable(),
  payout: z.number().int().nonnegative(),
});

const stateSchema = z.object({
  phase: z.enum(["INSURANCE", "PLAYER", "FINISHED"]),
  shoe: z.array(cardSchema),
  dealer: z.array(cardSchema).min(2),
  dealerRevealed: z.boolean(),
  hands: z.array(handSchema).min(1).max(RULES.maxHands),
  active: z.number().int().min(0),
  baseBet: z.number().int().positive(),
  insurance: z.object({
    offered: z.boolean(),
    decided: z.boolean(),
    bet: z.number().int().nonnegative(),
    result: z.enum(["WON", "LOST"]).nullable(),
  }),
});

export type BlackjackState = z.infer<typeof stateSchema>;
type Hand = BlackjackState["hands"][number];

const startSchema = z.object({
  bet: z
    .number({ error: "La mise doit être un nombre" })
    .int("La mise doit être un nombre entier")
    .min(RULES.minBet, `Mise minimum : ${RULES.minBet}`)
    .max(RULES.maxBet, `Mise maximum : ${RULES.maxBet}`),
});

const actionSchema: z.ZodType<BlackjackAction> = z.discriminatedUnion("type", [
  z.object({ type: z.literal("hit") }),
  z.object({ type: z.literal("stand") }),
  z.object({ type: z.literal("double") }),
  z.object({ type: z.literal("split") }),
  z.object({ type: z.literal("insurance"), accept: z.boolean() }),
]);

// ─── Outils ─────────────────────────────────────────────────────────────────

function draw(s: BlackjackState): Card {
  const card = s.shoe.shift();
  if (!card) throw new Error("Sabot vide"); // impossible avec 6 jeux sur une main
  return card;
}

function newHand(bet: number, cards: Card[] = [], fromSplit = false, splitAces = false): Hand {
  return { cards, bet, doubled: false, fromSplit, splitAces, status: "PLAYING", result: null, payout: 0 };
}

function dealerShouldHit(cards: readonly Card[]): boolean {
  const { total, soft } = handTotal(cards);
  return total < 17 || (total === 17 && soft && RULES.dealerHitsSoft17);
}

function canDouble(h: Hand): boolean {
  return h.status === "PLAYING" && h.cards.length === 2 && !h.splitAces && (!h.fromSplit || RULES.doubleAfterSplit);
}

function canSplit(s: BlackjackState, h: Hand): boolean {
  return (
    h.status === "PLAYING" &&
    h.cards.length === 2 &&
    cardValue(h.cards[0]!) === cardValue(h.cards[1]!) &&
    s.hands.length < RULES.maxHands &&
    !(h.splitAces && !RULES.resplitAces)
  );
}

function activeHand(s: BlackjackState): Hand {
  if (s.phase !== "PLAYER") throw new GameRuleError("Ce n'est pas le moment de jouer une main.");
  const h = s.hands[s.active];
  if (!h || h.status !== "PLAYING") throw new GameRuleError("Aucune main en cours.");
  return h;
}

/** Paiement d'une main gagnée en blackjack naturel (3:2). */
function blackjackPayout(bet: number): number {
  const { numerator, denominator } = RULES.blackjackPayout;
  return bet + Math.floor((bet * numerator) / denominator);
}

// ─── Déroulement ────────────────────────────────────────────────────────────

/**
 * Fin de la main : révélation du croupier, tirage jusqu'à 17, paiement.
 * Le croupier ne tire que s'il reste une main « vivante » à battre.
 */
function finishRound(s: BlackjackState, moves: MoneyMove[]) {
  s.dealerRevealed = true;
  const dealerBJ = isNaturalBlackjack(s.dealer);
  const needsDealer = !dealerBJ && s.hands.some((h) => h.status === "STOOD");
  if (needsDealer) {
    while (dealerShouldHit(s.dealer)) s.dealer.push(draw(s));
  }
  const dealerTotal = handTotal(s.dealer).total;
  const dealerBust = dealerTotal > 21;

  for (const h of s.hands) {
    let result: HandResult;
    let payout = 0;
    if (h.status === "BUST") {
      result = "LOSS";
    } else if (h.status === "BLACKJACK") {
      if (dealerBJ) {
        result = "PUSH";
        payout = h.bet;
      } else {
        result = "BLACKJACK";
        payout = blackjackPayout(h.bet);
      }
    } else if (dealerBJ) {
      result = "LOSS";
    } else {
      const total = handTotal(h.cards).total;
      if (dealerBust || total > dealerTotal) {
        result = "WIN";
        payout = h.bet * 2;
      } else if (total === dealerTotal) {
        result = "PUSH";
        payout = h.bet;
      } else {
        result = "LOSS";
      }
    }
    h.result = result;
    h.payout = payout;
    if (payout > 0) {
      const label = result === "BLACKJACK" ? "Blackjack" : result === "WIN" ? "Main gagnée" : "Égalité (mise rendue)";
      moves.push({ amount: payout, reason: s.hands.length > 1 ? `${label} · main ${s.hands.indexOf(h) + 1}` : label });
    }
  }
  s.phase = "FINISHED";
}

/** Passe à la prochaine main à jouer (en distribuant la 2ᵉ carte des mains splittées), sinon fin. */
function advance(s: BlackjackState, moves: MoneyMove[]) {
  while (s.active < s.hands.length) {
    const h = s.hands[s.active]!;
    if (h.status === "PLAYING") {
      if (h.cards.length < 2) {
        h.cards.push(draw(s));
        if (handTotal(h.cards).total === 21) {
          h.status = "STOOD"; // 21 après split : on reste automatiquement
          s.active++;
          continue;
        }
      }
      return;
    }
    s.active++;
  }
  s.active = s.hands.length - 1;
  finishRound(s, moves);
}

function step(s: BlackjackState, moves: MoneyMove[]): EngineStep<BlackjackState> {
  const finished = s.phase === "FINISHED";
  return { state: s, moves, finished, summary: finished ? summarize(s) : undefined };
}

function summarize(s: BlackjackState): Json {
  return {
    dealer: { cards: s.dealer, total: handTotal(s.dealer).total },
    hands: s.hands.map((h) => ({ cards: h.cards, total: handTotal(h.cards).total, bet: h.bet, result: h.result, payout: h.payout })),
    insurance: s.insurance.bet > 0 ? { bet: s.insurance.bet, result: s.insurance.result } : null,
  };
}

/**
 * Distribution initiale à partir d'un sabot donné (exportée pour les tests,
 * qui fournissent un sabot « truqué » pour rendre les scénarios déterministes).
 */
export function dealInitial(bet: number, shoe: Card[]): EngineStep<BlackjackState> {
  const s: BlackjackState = {
    phase: "PLAYER",
    shoe: [...shoe],
    dealer: [],
    dealerRevealed: false,
    hands: [newHand(bet)],
    active: 0,
    baseBet: bet,
    insurance: { offered: false, decided: false, bet: 0, result: null },
  };
  const moves: MoneyMove[] = [{ amount: -bet, reason: "Mise" }];
  const hand = s.hands[0]!;

  // Ordre réel d'un casino : joueur, croupier (visible), joueur, croupier (cachée).
  hand.cards.push(draw(s));
  s.dealer.push(draw(s));
  hand.cards.push(draw(s));
  s.dealer.push(draw(s));

  if (isNaturalBlackjack(hand.cards)) hand.status = "BLACKJACK";
  const up = s.dealer[0]!;

  if (rankOf(up) === "A") {
    // Le croupier montre un As : on propose l'assurance avant de regarder sa carte cachée.
    s.phase = "INSURANCE";
    s.insurance.offered = true;
    return step(s, moves);
  }
  // Le croupier montre une figure ou un 10 : il vérifie s'il a blackjack (« peek »).
  if (cardValue(up) === 10 && isNaturalBlackjack(s.dealer)) {
    finishRound(s, moves);
    return step(s, moves);
  }
  if (hand.status === "BLACKJACK") {
    finishRound(s, moves);
    return step(s, moves);
  }
  return step(s, moves);
}

// ─── Actions ────────────────────────────────────────────────────────────────

function applyInsurance(s: BlackjackState, accept: boolean, moves: MoneyMove[]) {
  if (s.phase !== "INSURANCE" || s.insurance.decided) throw new GameRuleError("L'assurance n'est pas proposée.");
  s.insurance.decided = true;
  if (accept) {
    const cost = Math.floor(s.baseBet * RULES.insuranceCostRatio);
    if (cost > 0) {
      s.insurance.bet = cost;
      moves.push({ amount: -cost, reason: "Assurance" });
    }
  }
  const dealerBJ = isNaturalBlackjack(s.dealer);
  if (s.insurance.bet > 0) {
    s.insurance.result = dealerBJ ? "WON" : "LOST";
    if (dealerBJ) moves.push({ amount: s.insurance.bet * (RULES.insurancePayout + 1), reason: "Assurance gagnée" });
  }
  if (dealerBJ || s.hands[0]!.status === "BLACKJACK") {
    finishRound(s, moves);
  } else {
    s.phase = "PLAYER";
  }
}

function applyHit(s: BlackjackState, moves: MoneyMove[]) {
  const h = activeHand(s);
  if (h.splitAces) throw new GameRuleError("Les As splittés ne reçoivent qu'une carte.");
  h.cards.push(draw(s));
  const total = handTotal(h.cards).total;
  if (total > 21) h.status = "BUST";
  else if (total === 21) h.status = "STOOD";
  advance(s, moves);
}

function applyStand(s: BlackjackState, moves: MoneyMove[]) {
  activeHand(s).status = "STOOD";
  advance(s, moves);
}

function applyDouble(s: BlackjackState, moves: MoneyMove[]) {
  const h = activeHand(s);
  if (!canDouble(h)) throw new GameRuleError("Doubler n'est possible que sur les deux premières cartes.");
  moves.push({ amount: -h.bet, reason: "Double" });
  h.bet *= 2;
  h.doubled = true;
  h.cards.push(draw(s));
  h.status = handTotal(h.cards).total > 21 ? "BUST" : "STOOD";
  advance(s, moves);
}

function applySplit(s: BlackjackState, moves: MoneyMove[]) {
  const h = activeHand(s);
  if (!canSplit(s, h)) throw new GameRuleError("Séparer demande deux cartes de même valeur (4 mains maximum).");
  const [c1, c2] = h.cards as [Card, Card];
  const aces = rankOf(c1) === "A";
  moves.push({ amount: -h.bet, reason: "Split" });

  const first = newHand(h.bet, [c1], true, aces);
  const second = newHand(h.bet, [c2], true, aces);
  s.hands.splice(s.active, 1, first, second);

  if (aces) {
    // As splittés : une seule carte chacun, puis on reste.
    first.cards.push(draw(s));
    second.cards.push(draw(s));
    first.status = "STOOD";
    second.status = "STOOD";
  }
  advance(s, moves);
}

// ─── Moteur ─────────────────────────────────────────────────────────────────

export const blackjackEngine: GameEngine<BlackjackState, z.infer<typeof startSchema>, BlackjackAction, BlackjackView> = {
  stateSchema,
  startSchema,
  actionSchema,

  start({ bet }, ctx: EngineContext) {
    return dealInitial(bet, shuffle(createShoe(RULES.decks), ctx.rng));
  },

  applyAction(state, action) {
    const s = structuredClone(state);
    const moves: MoneyMove[] = [];
    switch (action.type) {
      case "insurance":
        applyInsurance(s, action.accept, moves);
        break;
      case "hit":
        applyHit(s, moves);
        break;
      case "stand":
        applyStand(s, moves);
        break;
      case "double":
        applyDouble(s, moves);
        break;
      case "split":
        applySplit(s, moves);
        break;
    }
    return step(s, moves);
  },

  toPublicState(s): BlackjackView {
    const playing = s.phase === "PLAYER" ? s.hands[s.active] : undefined;
    const dealerCards = s.dealerRevealed ? s.dealer : [s.dealer[0]!];
    const dealerTotal = handTotal(dealerCards);
    return {
      phase: s.phase,
      dealer: {
        // La carte cachée n'est JAMAIS envoyée au client avant d'être révélée.
        cards: s.dealerRevealed ? [...s.dealer] : [s.dealer[0]!, null],
        total: dealerTotal.total,
        soft: dealerTotal.soft,
        revealed: s.dealerRevealed,
        blackjack: s.dealerRevealed && isNaturalBlackjack(s.dealer),
      },
      hands: s.hands.map((h): PublicHand => {
        const t = handTotal(h.cards);
        return {
          cards: [...h.cards],
          bet: h.bet,
          doubled: h.doubled,
          fromSplit: h.fromSplit,
          total: t.total,
          soft: t.soft,
          status: h.status,
          result: h.result,
          payout: h.payout,
        };
      }),
      activeHand: s.active,
      insurance: { offered: s.phase === "INSURANCE", bet: s.insurance.bet, result: s.insurance.result },
      allowed: {
        hit: !!playing && playing.status === "PLAYING" && !playing.splitAces,
        stand: !!playing && playing.status === "PLAYING",
        double: !!playing && canDouble(playing),
        split: !!playing && canSplit(s, playing),
        insurance: s.phase === "INSURANCE",
      },
      insuranceCost: Math.floor(s.baseBet * RULES.insuranceCostRatio),
      shoeRemaining: s.shoe.length,
    };
  },

  autoAction(s) {
    if (s.phase === "INSURANCE") return { type: "insurance", accept: false };
    if (s.phase === "PLAYER") return { type: "stand" };
    return null;
  },
};
