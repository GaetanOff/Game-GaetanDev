/**
 * Types partagés client/serveur (aucune dépendance serveur : importable depuis
 * un composant client).
 */

export type GameOutcome = "WIN" | "LOSS" | "PUSH";

/** Vue d'une partie renvoyée au client. `state` = `toPublicState()` du moteur. */
export type GameView<PublicState = unknown> = {
  sessionId: string;
  slug: string;
  version: number;
  status: "ACTIVE" | "FINISHED";
  totalBet: number;
  totalPayout: number;
  /** Gain net (payout - mise), connu une fois la partie terminée. */
  net: number;
  outcome: GameOutcome | null;
  state: PublicState;
};

/** Réponse de l'API de jeu : la partie + le solde à jour du joueur. */
export type GameEnvelope<PublicState = unknown> = {
  game: GameView<PublicState>;
  balance: number;
};

/** Props reçues par le composant de table de chaque jeu. */
export type GameTableProps<PublicState = unknown> = {
  slug: string;
  minBet: number;
  maxBet: number;
  initialGame: GameView<PublicState> | null;
  initialBalance: number;
};

/** Format des erreurs de l'API. */
export type ApiErrorBody = {
  error: { code: string; message: string; details?: Record<string, unknown> };
};
