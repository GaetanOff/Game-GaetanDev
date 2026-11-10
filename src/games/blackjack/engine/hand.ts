import { type Card, cardValue, rankOf } from "./cards";

export type HandTotal = {
  total: number;
  /** Vrai si un As compte encore pour 11 (main « soft »). */
  soft: boolean;
};

export function handTotal(cards: readonly Card[]): HandTotal {
  let total = 0;
  let aces = 0;
  for (const c of cards) {
    total += cardValue(c);
    if (rankOf(c) === "A") aces++;
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces--;
  }
  return { total, soft: aces > 0 };
}

/** Blackjack naturel : 21 en deux cartes, hors main issue d'un split. */
export function isNaturalBlackjack(cards: readonly Card[], fromSplit = false): boolean {
  return !fromSplit && cards.length === 2 && handTotal(cards).total === 21;
}

export function isBust(cards: readonly Card[]): boolean {
  return handTotal(cards).total > 21;
}
