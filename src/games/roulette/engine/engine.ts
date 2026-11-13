import { z } from "zod";
import { type GameEngine, GameRuleError, type MoneyMove } from "../../sdk/engine";
import { BETS, colorOf, getBet, returnFor } from "./bets";
import { RULES } from "./rules";
import type { PlacedBet, RouletteView } from "./types";

/**
 * Moteur de la roulette européenne. Un lancer = un appel à `start` :
 * le joueur envoie ses mises, le serveur tire le numéro (0 à 36) avec le
 * générateur de la plateforme et calcule les gains.
 */

const placedBetSchema = z.object({
  id: z.string().max(32),
  amount: z.number().int("Montant entier attendu").min(1).max(RULES.maxBet),
});

const startSchema = z
  .object({
    bets: z
      .array(placedBetSchema)
      .min(1, "Place au moins une mise")
      .max(RULES.maxPositions, `${RULES.maxPositions} emplacements maximum`),
  })
  .superRefine(({ bets }, ctx) => {
    const seen = new Set<string>();
    let total = 0;
    for (const b of bets) {
      if (!BETS.has(b.id)) ctx.addIssue({ code: "custom", message: `Mise inconnue : ${b.id}` });
      if (seen.has(b.id)) ctx.addIssue({ code: "custom", message: `Mise en double : ${b.id}` });
      seen.add(b.id);
      total += b.amount;
    }
    if (total < RULES.minBet) ctx.addIssue({ code: "custom", message: `Mise totale minimum : ${RULES.minBet}` });
    if (total > RULES.maxBet) ctx.addIssue({ code: "custom", message: `Mise totale maximum : ${RULES.maxBet}` });
  });

const stateSchema = z.object({
  bets: z.array(placedBetSchema).min(1).max(RULES.maxPositions),
  result: z.number().int().min(0).max(36),
});

export type RouletteState = z.infer<typeof stateSchema>;

function settle(bets: readonly PlacedBet[], result: number) {
  return bets.map((b) => {
    const def = getBet(b.id);
    if (!def) throw new Error(`Mise inconnue dans l'état : ${b.id}`);
    const payout = returnFor(def, b.amount, result);
    return { ...b, label: def.label, won: payout > 0, payout };
  });
}

export const rouletteEngine: GameEngine<RouletteState, z.infer<typeof startSchema>, never, RouletteView> = {
  stateSchema,
  startSchema,
  actionSchema: z.never(),

  start({ bets }, ctx) {
    const result = ctx.rng.int(37);
    const settled = settle(bets, result);
    const totalBet = bets.reduce((s, b) => s + b.amount, 0);
    const totalPayout = settled.reduce((s, b) => s + b.payout, 0);

    const moves: MoneyMove[] = [{ amount: -totalBet, reason: bets.length > 1 ? `Mises (${bets.length})` : "Mise" }];
    if (totalPayout > 0) moves.push({ amount: totalPayout, reason: `Numéro ${result}` });

    return {
      state: { bets: bets.map((b) => ({ id: b.id, amount: b.amount })), result },
      moves,
      finished: true,
      summary: { result, bets: settled.map((b) => ({ id: b.id, amount: b.amount, payout: b.payout })) },
    };
  },

  applyAction() {
    throw new GameRuleError("Chaque lancer est une partie : place tes mises et relance.");
  },

  toPublicState(s) {
    const bets = settle(s.bets, s.result);
    return {
      result: s.result,
      color: colorOf(s.result),
      bets,
      totalBet: bets.reduce((t, b) => t + b.amount, 0),
      totalPayout: bets.reduce((t, b) => t + b.payout, 0),
    };
  },

  autoAction() {
    return null;
  },
};
