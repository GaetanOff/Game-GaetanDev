/** Règles de la table, regroupées pour être lisibles et modifiables en un seul endroit. */
export const RULES = {
  /** Bornes de mise (reprises par le manifeste). */
  minBet: 10,
  maxBet: 10_000,
  /** Nombre de jeux de 52 cartes dans le sabot (remélangé à chaque main). */
  decks: 6,
  /** Blackjack payé 3:2 (gain = mise × 3/2, arrondi à l'entier inférieur). */
  blackjackPayout: { numerator: 3, denominator: 2 },
  /** Le croupier tire sur un 17 « soft » (As + 6) ? Non : il reste (S17). */
  dealerHitsSoft17: false,
  /** Nombre maximum de mains après splits. */
  maxHands: 4,
  /** Double autorisé après un split. */
  doubleAfterSplit: true,
  /** Re-split des As interdit, et les As splittés ne reçoivent qu'une carte. */
  resplitAces: false,
  /** L'assurance coûte la moitié de la mise et paie 2:1. */
  insuranceCostRatio: 0.5,
  insurancePayout: 2,
} as const;
