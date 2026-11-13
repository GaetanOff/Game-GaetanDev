/** Types publics de la roulette, partagés avec le client (aucun code serveur). */
import type { PocketColor } from "./bets";

export type PlacedBet = { id: string; amount: number };

export type RouletteBetResult = PlacedBet & { label: string; won: boolean; payout: number };

export type RouletteView = {
  result: number;
  color: PocketColor;
  bets: RouletteBetResult[];
  totalBet: number;
  totalPayout: number;
};
