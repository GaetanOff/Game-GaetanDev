/**
 * Types publics du blackjack : partagés avec le composant client (aucun code
 * serveur ici).
 */
import type { Card } from "./cards";

export type BlackjackAction =
  | { type: "hit" }
  | { type: "stand" }
  | { type: "double" }
  | { type: "split" }
  | { type: "insurance"; accept: boolean };

export type HandStatus = "PLAYING" | "STOOD" | "BUST" | "BLACKJACK";
export type HandResult = "BLACKJACK" | "WIN" | "PUSH" | "LOSS";

export type PublicHand = {
  cards: Card[];
  bet: number;
  doubled: boolean;
  fromSplit: boolean;
  total: number;
  soft: boolean;
  status: HandStatus;
  result: HandResult | null;
  payout: number;
};

export type BlackjackView = {
  phase: "INSURANCE" | "PLAYER" | "FINISHED";
  dealer: {
    /** `null` = carte face cachée. */
    cards: (Card | null)[];
    /** Total des cartes visibles. */
    total: number;
    soft: boolean;
    revealed: boolean;
    blackjack: boolean;
  };
  hands: PublicHand[];
  activeHand: number;
  insurance: { offered: boolean; bet: number; result: "WON" | "LOST" | null };
  allowed: { hit: boolean; stand: boolean; double: boolean; split: boolean; insurance: boolean };
  insuranceCost: number;
  shoeRemaining: number;
};

export type { Card };
