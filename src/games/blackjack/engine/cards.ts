import type { Rng } from "../../sdk/engine";

/**
 * Cartes encodées sur 2 caractères pour un état compact : rang + couleur.
 * Rangs : A 2-9 T(=10) J Q K · Couleurs : S(pique) H(cœur) D(carreau) C(trèfle).
 */
export const RANKS = ["A", "2", "3", "4", "5", "6", "7", "8", "9", "T", "J", "Q", "K"] as const;
export const SUITS = ["S", "H", "D", "C"] as const;

export type Rank = (typeof RANKS)[number];
export type Suit = (typeof SUITS)[number];
export type Card = `${Rank}${Suit}`;

export const CARD_REGEX = /^[A2-9TJQK][SHDC]$/;

export function isCard(value: unknown): value is Card {
  return typeof value === "string" && CARD_REGEX.test(value);
}

export function rankOf(card: Card): Rank {
  return card[0] as Rank;
}

export function suitOf(card: Card): Suit {
  return card[1] as Suit;
}

/** Valeur d'une carte (As = 11 ; la réduction à 1 se fait au niveau de la main). */
export function cardValue(card: Card): number {
  const r = rankOf(card);
  if (r === "A") return 11;
  if (r === "T" || r === "J" || r === "Q" || r === "K") return 10;
  return Number(r);
}

/** Sabot de `decks` jeux de 52 cartes, non mélangé. */
export function createShoe(decks: number): Card[] {
  const shoe: Card[] = [];
  for (let d = 0; d < decks; d++) {
    for (const s of SUITS) for (const r of RANKS) shoe.push(`${r}${s}`);
  }
  return shoe;
}

/** Mélange de Fisher-Yates (uniforme si `rng` l'est). Renvoie une copie. */
export function shuffle<T>(items: readonly T[], rng: Rng): T[] {
  const out = [...items];
  for (let i = out.length - 1; i > 0; i--) {
    const j = rng.int(i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}
