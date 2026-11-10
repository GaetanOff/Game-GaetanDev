import { z } from "zod";
import { type GameEngine, GameRuleError } from "@/games/sdk/engine";

/**
 * Moteur du pile ou face : la partie se joue en un seul appel à `start`.
 * Le joueur mise et choisit un côté ; le serveur lance la pièce.
 * Gagné : la mise est rendue doublée (paiement 1:1).
 */
export const RULES = { minBet: 10, maxBet: 5_000 } as const;

const sideSchema = z.enum(["PILE", "FACE"]);
export type Side = z.infer<typeof sideSchema>;

// État complet stocké en base (revalidé à chaque lecture).
const stateSchema = z.object({
  bet: z.number().int().positive(),
  choice: sideSchema,
  result: sideSchema,
});
export type PileOuFaceState = z.infer<typeof stateSchema>;

// Paramètres envoyés par le client pour démarrer : validés côté serveur.
const startSchema = z.object({
  bet: z.number().int().min(RULES.minBet).max(RULES.maxBet),
  choice: sideSchema,
});

/** Ce que le client a le droit de voir (ici : tout, la partie est déjà finie). */
export type PileOuFaceView = PileOuFaceState & { won: boolean; payout: number };

export const pileOuFaceEngine: GameEngine<PileOuFaceState, z.infer<typeof startSchema>, never, PileOuFaceView> = {
  stateSchema,
  startSchema,
  // Aucune action après le lancer.
  actionSchema: z.never(),

  start({ bet, choice }, ctx) {
    // Toujours le générateur fourni par la plateforme (cryptographique en prod).
    const result: Side = ctx.rng.int(2) === 0 ? "PILE" : "FACE";
    const won = result === choice;
    return {
      state: { bet, choice, result },
      // Négatif = mise débitée, positif = gain crédité. La plateforme applique
      // le tout dans UNE transaction (solde insuffisant → rien n'est fait).
      moves: won
        ? [
            { amount: -bet, reason: "Mise" },
            { amount: bet * 2, reason: "Pièce gagnante" },
          ]
        : [{ amount: -bet, reason: "Mise" }],
      finished: true,
      summary: { choice, result },
    };
  },

  applyAction() {
    throw new GameRuleError("La partie se joue en un seul lancer.");
  },

  toPublicState(s) {
    const won = s.result === s.choice;
    return { ...s, won, payout: won ? s.bet * 2 : 0 };
  },

  autoAction() {
    return null; // une partie de pile ou face n'est jamais « en cours »
  },
};
