import type { z } from "zod";

/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  CONTRAT D'UN MOTEUR DE JEU
 *
 *  Un moteur est PUR : il ne touche ni à la base, ni au réseau, ni à l'heure.
 *  Il reçoit un état, renvoie le nouvel état et la liste des mouvements de
 *  jetons à appliquer. La plateforme (orchestrateur) se charge du reste :
 *  authentification, verrous, solde, journal, statistiques, historique.
 * ═══════════════════════════════════════════════════════════════════════════
 */

/** Générateur aléatoire injecté (cryptographique en production, déterministe en test). */
export interface Rng {
  /** Entier uniforme dans [0, maxExclusive). */
  int(maxExclusive: number): number;
}

export type EngineContext = {
  rng: Rng;
  /** Bornes de mise du manifeste. */
  minBet: number;
  maxBet: number;
};

/** Mouvement de jetons demandé par le moteur : négatif = mise, positif = gain. */
export type MoneyMove = { amount: number; reason: string };

/** Valeur JSON (l'état et le résumé sont stockés en base au format JSON). */
export type Json = string | number | boolean | null | Json[] | { [key: string]: Json };

export type EngineStep<State> = {
  state: State;
  moves: MoneyMove[];
  /** `true` quand la partie est terminée (la plateforme calcule le résultat). */
  finished: boolean;
  /** Résumé lisible pour l'historique (fourni quand `finished`). */
  summary?: Json;
};

export interface GameEngine<State, StartParams, Action, PublicState> {
  /** Schéma de l'état complet : revalidé à chaque chargement depuis la base. */
  stateSchema: z.ZodType<State>;
  /** Paramètres de début de partie (ex. la mise), validés côté serveur. */
  startSchema: z.ZodType<StartParams>;
  /** Actions possibles du joueur, validées côté serveur. */
  actionSchema: z.ZodType<Action>;

  start(params: StartParams, ctx: EngineContext): EngineStep<State>;
  /** Lève `GameRuleError` si l'action est interdite dans cet état. */
  applyAction(state: State, action: Action, ctx: EngineContext): EngineStep<State>;
  /** Ce que le client a le droit de voir (jamais de carte cachée ni de sabot). */
  toPublicState(state: State): PublicState;
  /**
   * Action jouée automatiquement pour terminer une partie abandonnée (ex.
   * « rester »). `null` si la partie est terminée.
   */
  autoAction(state: State): Action | null;
}

/** Action contraire aux règles (ex. doubler avec trois cartes). */
export class GameRuleError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "GameRuleError";
  }
}
