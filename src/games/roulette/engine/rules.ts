/** Règles de la table de roulette (reprises par le manifeste et le moteur). */
export const RULES = {
  /** Mise totale minimum / maximum par lancer. */
  minBet: 10,
  maxBet: 10_000,
  /** Nombre maximum d'emplacements misés en un lancer. */
  maxPositions: 60,
} as const;
