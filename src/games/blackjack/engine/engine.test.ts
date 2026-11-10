import { describe, expect, it } from "vitest";
import { type EngineContext, type EngineStep, GameRuleError } from "../../sdk/engine";
import { netOf, seededRng } from "../../sdk/testing";
import { type Card, createShoe, shuffle } from "./cards";
import { type BlackjackState, blackjackEngine as engine, dealInitial } from "./engine";
import { handTotal } from "./hand";
import type { BlackjackAction } from "./types";

const ctx: EngineContext = { rng: seededRng(1), minBet: 10, maxBet: 10_000 };

/**
 * Sabot truqué : cartes distribuées dans l'ordre joueur, croupier (visible),
 * joueur, croupier (cachée), puis les suivantes.
 */
function deal(bet: number, ...cards: Card[]) {
  return dealInitial(bet, cards);
}

function act(step: EngineStep<BlackjackState>, action: BlackjackAction) {
  return engine.applyAction(step.state, action, ctx);
}

function play(bet: number, cards: Card[], actions: BlackjackAction[]) {
  const steps: EngineStep<BlackjackState>[] = [deal(bet, ...cards)];
  for (const a of actions) steps.push(act(steps[steps.length - 1]!, a));
  const last = steps[steps.length - 1]!;
  return { steps, last, state: last.state, net: netOf(steps), view: engine.toPublicState(last.state) };
}

describe("valeur des mains", () => {
  it.each<[Card[], number, boolean]>([
    [["AS", "6H"], 17, true],
    [["AS", "6H", "TC"], 17, false],
    [["AS", "AH"], 12, true],
    [["AS", "AH", "9C"], 21, true],
    [["KS", "QH"], 20, false],
    [["TS", "6H", "9D"], 25, false],
  ])("%j = %i (soft: %s)", (cards, total, soft) => {
    expect(handTotal(cards)).toEqual({ total, soft });
  });
});

describe("sabot", () => {
  it("contient 6 jeux complets, et le mélange conserve les cartes", () => {
    const shoe = createShoe(6);
    expect(shoe).toHaveLength(312);
    const shuffled = shuffle(shoe, seededRng(42));
    expect(shuffled).not.toEqual(shoe);
    expect([...shuffled].sort()).toEqual([...shoe].sort());
    expect(shuffled.filter((c) => c === "AS")).toHaveLength(6);
  });
});

describe("blackjack naturel", () => {
  it("payé 3:2", () => {
    const r = play(100, ["AS", "9H", "KD", "7C"], []);
    expect(r.last.finished).toBe(true);
    expect(r.state.hands[0]!.result).toBe("BLACKJACK");
    expect(r.last.moves).toEqual([
      { amount: -100, reason: "Mise" },
      { amount: 250, reason: "Blackjack" },
    ]);
    expect(r.net).toBe(150);
  });

  it("arrondi à l'entier inférieur pour une mise impaire", () => {
    expect(play(25, ["AS", "9H", "KD", "7C"], []).net).toBe(37);
  });

  it("égalité si le croupier a aussi blackjack", () => {
    const r = play(100, ["AS", "KH", "QD", "AC"], []);
    expect(r.state.hands[0]!.result).toBe("PUSH");
    expect(r.net).toBe(0);
  });

  it("le croupier vérifie son blackjack quand il montre un 10 (peek)", () => {
    const r = play(100, ["KS", "KH", "QD", "AC"], []);
    expect(r.last.finished).toBe(true);
    expect(r.state.hands[0]!.result).toBe("LOSS");
    expect(r.net).toBe(-100);
  });
});

describe("assurance", () => {
  it("proposée quand le croupier montre un As, sans révéler la carte cachée", () => {
    const r = play(100, ["9S", "AH", "9D", "KC"], []);
    expect(r.view.phase).toBe("INSURANCE");
    expect(r.view.allowed).toMatchObject({ insurance: true, hit: false, stand: false });
    expect(r.view.dealer.cards).toEqual(["AH", null]);
    expect(r.view.dealer.total).toBe(11);
    expect(JSON.stringify(r.view)).not.toContain("KC");
    expect(r.view).not.toHaveProperty("shoe");
  });

  it("acceptée et croupier blackjack : l'assurance paie 2:1 et compense la mise", () => {
    const r = play(100, ["9S", "AH", "9D", "KC"], [{ type: "insurance", accept: true }]);
    expect(r.last.finished).toBe(true);
    expect(r.state.insurance).toMatchObject({ bet: 50, result: "WON" });
    expect(r.last.moves).toEqual([
      { amount: -50, reason: "Assurance" },
      { amount: 150, reason: "Assurance gagnée" },
    ]);
    expect(r.net).toBe(0);
  });

  it("acceptée sans blackjack du croupier : l'assurance est perdue, la main continue", () => {
    const r = play(100, ["TS", "AH", "9D", "7C"], [{ type: "insurance", accept: true }, { type: "stand" }]);
    // Joueur 19 contre croupier A+7 = 18 « soft » : le croupier reste (S17 ne s'applique qu'à 17).
    expect(r.state.insurance).toMatchObject({ bet: 50, result: "LOST" });
    expect(r.state.hands[0]!.result).toBe("WIN");
    expect(r.net).toBe(-100 - 50 + 200);
  });

  it("refusée : la partie continue normalement", () => {
    const r = play(100, ["9S", "AH", "9D", "7C"], [{ type: "insurance", accept: false }, { type: "stand" }]);
    expect(r.state.insurance.bet).toBe(0);
    expect(r.state.hands[0]!.result).toBe("PUSH"); // 18 contre 18
    expect(r.net).toBe(0);
  });

  it("interdite si elle n'est pas proposée", () => {
    const s = deal(100, "9S", "6H", "9D", "7C");
    expect(() => act(s, { type: "insurance", accept: true })).toThrow(GameRuleError);
  });

  it("le joueur ne peut pas jouer sa main avant de répondre à l'assurance", () => {
    const s = deal(100, "9S", "AH", "9D", "7C");
    expect(() => act(s, { type: "hit" })).toThrow(GameRuleError);
  });
});

describe("croupier", () => {
  it("reste sur 17 « soft » (S17)", () => {
    const r = play(100, ["TS", "6H", "8H", "AD"], [{ type: "stand" }]);
    expect(r.state.dealer).toHaveLength(2);
    expect(r.view.dealer).toMatchObject({ total: 17, soft: true, revealed: true });
    expect(r.state.hands[0]!.result).toBe("WIN"); // 18 contre 17
  });

  it("tire à 16", () => {
    const r = play(100, ["TS", "TH", "8H", "6D", "5C"], [{ type: "stand" }]);
    expect(r.state.dealer).toEqual(["TH", "6D", "5C"]);
    expect(r.state.hands[0]!.result).toBe("LOSS"); // 18 contre 21
  });

  it("le joueur gagne si le croupier dépasse 21", () => {
    const r = play(100, ["TS", "TH", "7H", "6D", "9C"], [{ type: "stand" }]);
    expect(r.view.dealer.total).toBe(25);
    expect(r.state.hands[0]!.result).toBe("WIN");
    expect(r.net).toBe(100);
  });

  it("ne tire pas si toutes les mains du joueur ont sauté", () => {
    const r = play(100, ["TS", "7H", "6H", "9D", "9C"], [{ type: "hit" }]);
    expect(r.state.hands[0]!.status).toBe("BUST");
    expect(r.state.dealer).toHaveLength(2);
    expect(r.net).toBe(-100);
  });
});

describe("tirer / rester", () => {
  it("21 en tirant : la main reste automatiquement", () => {
    const r = play(100, ["5S", "TH", "6H", "7D", "TC", "4D"], [{ type: "hit" }]);
    expect(r.state.hands[0]!.status).toBe("STOOD");
    expect(r.last.finished).toBe(true);
    expect(r.state.hands[0]!.result).toBe("WIN"); // 21 contre 17 (le croupier reste, le 4D n'est pas tiré)
    expect(r.state.dealer).toHaveLength(2);
  });

  it("refuse toute action une fois la partie terminée", () => {
    const r = play(100, ["AS", "9H", "KD", "7C"], []);
    for (const a of [{ type: "hit" }, { type: "stand" }, { type: "double" }, { type: "split" }] as const) {
      expect(() => act(r.last, a)).toThrow(GameRuleError);
    }
  });
});

describe("doubler", () => {
  it("double la mise, une seule carte, puis le croupier joue", () => {
    const r = play(100, ["5S", "TH", "6H", "6D", "TC", "TD"], [{ type: "double" }]);
    expect(r.state.hands[0]).toMatchObject({ bet: 200, doubled: true, status: "STOOD" });
    expect(r.state.hands[0]!.cards).toHaveLength(3);
    expect(r.state.hands[0]!.result).toBe("WIN"); // 21 contre 26
    expect(r.last.moves[0]).toEqual({ amount: -100, reason: "Double" });
    expect(r.net).toBe(200);
  });

  it("interdit après une troisième carte", () => {
    const s = act(deal(100, "2S", "7H", "3H", "9D", "4C"), { type: "hit" });
    expect(engine.toPublicState(s.state).allowed.double).toBe(false);
    expect(() => act(s, { type: "double" })).toThrow(GameRuleError);
  });
});

describe("séparer (split)", () => {
  it("deux mains jouées l'une après l'autre, chacune avec sa mise", () => {
    const r = play(
      100,
      ["8S", "6H", "8H", "TD", "3C", "TC", "9D"],
      [{ type: "split" }, { type: "stand" }, { type: "stand" }],
    );
    expect(r.state.hands.map((h) => h.cards)).toEqual([
      ["8S", "3C"],
      ["8H", "TC"],
    ]);
    expect(r.state.hands.map((h) => h.result)).toEqual(["WIN", "WIN"]); // croupier 16 + 9 = 25
    expect(r.net).toBe(200);
  });

  it("la 2ᵉ carte de la seconde main n'est distribuée qu'à son tour", () => {
    const s = act(deal(100, "8S", "6H", "8H", "TD", "3C", "TC"), { type: "split" });
    const v = engine.toPublicState(s.state);
    expect(v.hands[1]!.cards).toEqual(["8H"]);
    expect(v.activeHand).toBe(0);
  });

  it("double autorisé après un split", () => {
    const s = act(deal(100, "8S", "6H", "8H", "TD", "3C", "TC"), { type: "split" });
    expect(engine.toPublicState(s.state).allowed.double).toBe(true);
  });

  it("As splittés : une carte chacun, et 21 paie 1:1 (pas un blackjack)", () => {
    const r = play(100, ["AS", "6H", "AH", "TD", "KC", "9C", "6D"], [{ type: "split" }]);
    expect(r.last.finished).toBe(true);
    expect(r.state.hands.map((h) => h.cards)).toEqual([
      ["AS", "KC"],
      ["AH", "9C"],
    ]);
    expect(r.state.hands.map((h) => [h.result, h.payout])).toEqual([
      ["WIN", 200], // 21 après split : 1:1
      ["WIN", 200], // 20 contre 22
    ]);
  });

  it("quatre mains maximum", () => {
    let s = deal(10, "8S", "6H", "8H", "TD", "8C", "8D", "8H");
    s = act(s, { type: "split" }); // 2 mains, la 1re reçoit 8C
    s = act(s, { type: "split" }); // 3 mains, la 1re reçoit 8D
    s = act(s, { type: "split" }); // 4 mains, la 1re reçoit 8H
    expect(s.state.hands).toHaveLength(4);
    expect(engine.toPublicState(s.state).allowed.split).toBe(false);
    expect(() => act(s, { type: "split" })).toThrow(GameRuleError);
  });

  it("refuse deux cartes de valeurs différentes", () => {
    expect(() => act(deal(100, "8S", "6H", "9H", "TD"), { type: "split" })).toThrow(GameRuleError);
  });

  it("autorise deux figures de même valeur (K + Q)", () => {
    expect(engine.toPublicState(deal(100, "KS", "6H", "QH", "9D").state).allowed.split).toBe(true);
  });
});

describe("validation des entrées", () => {
  it("bornes et format de la mise", () => {
    for (const bet of [9, 10_001, 10.5, -10, "100"]) expect(engine.startSchema.safeParse({ bet }).success).toBe(false);
    expect(engine.startSchema.safeParse({ bet: 10 }).success).toBe(true);
  });

  it("actions inconnues refusées", () => {
    expect(engine.actionSchema.safeParse({ type: "surrender" }).success).toBe(false);
    expect(engine.actionSchema.safeParse({ type: "insurance" }).success).toBe(false);
  });

  it("un état falsifié est rejeté par le schéma", () => {
    const { state } = deal(100, "8S", "6H", "8H", "TD");
    expect(engine.stateSchema.safeParse({ ...state, baseBet: -1 }).success).toBe(false);
    expect(engine.stateSchema.safeParse({ ...state, dealer: ["XX", "YY"] }).success).toBe(false);
  });
});

describe("robustesse (3 000 parties aléatoires)", () => {
  it("chaque partie se termine, reste cohérente et respecte les bornes de gain", () => {
    const rng = seededRng(2026);
    for (let game = 0; game < 3_000; game++) {
      const bet = 10 + rng.int(200);
      let step = engine.start({ bet }, { ...ctx, rng });
      const steps = [step];
      let guard = 0;
      while (!step.finished) {
        const v = engine.toPublicState(step.state);
        const options: BlackjackAction[] = [];
        if (v.allowed.insurance) options.push({ type: "insurance", accept: rng.int(2) === 1 });
        if (v.allowed.hit) options.push({ type: "hit" });
        if (v.allowed.stand) options.push({ type: "stand" });
        if (v.allowed.double) options.push({ type: "double" });
        if (v.allowed.split) options.push({ type: "split" });
        expect(options.length).toBeGreaterThan(0);
        step = engine.applyAction(step.state, options[rng.int(options.length)]!, ctx);
        steps.push(step);
        expect(engine.stateSchema.safeParse(step.state).success).toBe(true);
        if (++guard > 50) throw new Error("partie sans fin");
      }

      const moves = steps.flatMap((s) => s.moves);
      for (const m of moves) expect(Number.isInteger(m.amount) && m.amount !== 0).toBe(true);
      const wagered = -moves.filter((m) => m.amount < 0).reduce((a, m) => a + m.amount, 0);
      const won = moves.filter((m) => m.amount > 0).reduce((a, m) => a + m.amount, 0);
      // Borne large : une main rapporte au plus 2,5× sa mise, l'assurance 3×.
      expect(won).toBeLessThanOrEqual(wagered * 3);
      // Toutes les mains ont un résultat, et aucune carte n'apparaît plus de 6 fois.
      expect(step.state.hands.every((h) => h.result !== null)).toBe(true);
      const all = [...step.state.dealer, ...step.state.hands.flatMap((h) => h.cards)];
      const counts = new Map<string, number>();
      for (const c of all) counts.set(c, (counts.get(c) ?? 0) + 1);
      expect(Math.max(...counts.values())).toBeLessThanOrEqual(6);
      expect(engine.autoAction(step.state)).toBeNull();
    }
  });

  it("autoAction termine toujours une partie abandonnée", () => {
    const rng = seededRng(7);
    for (let i = 0; i < 300; i++) {
      let step = engine.start({ bet: 100 }, { ...ctx, rng });
      let a = engine.autoAction(step.state);
      while (a) {
        step = engine.applyAction(step.state, a, ctx);
        a = engine.autoAction(step.state);
      }
      expect(step.finished).toBe(true);
    }
  });
});
