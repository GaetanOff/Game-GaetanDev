import type { ComponentType } from "react";
import { AppError } from "@/server/errors";
import { type EngineContext, type EngineStep, type GameEngine, GameRuleError, type Json } from "./engine";
import type { GameManifest } from "./manifest";
import type { GameTableProps } from "./types";

/**
 * Moteur « effacé » utilisé par l'orchestrateur : il accepte des données
 * brutes (JSON de la base, corps de requête) et les valide avec les schémas Zod
 * du jeu avant d'appeler le moteur typé. Le typage reste donc strict de bout en
 * bout, sans `any`.
 */
export type RuntimeEngine = {
  start(rawParams: unknown, ctx: EngineContext): EngineStep<unknown>;
  parseAction(rawAction: unknown): unknown;
  applyAction(rawState: unknown, parsedAction: unknown, ctx: EngineContext): EngineStep<unknown>;
  toPublicState(rawState: unknown): unknown;
  autoAction(rawState: unknown): unknown;
};

/** Props du résumé d'une partie terminée (historique). */
export type GameSummaryProps = { summary: Json };

/** Un jeu enregistré : métadonnées + moteur serveur + composant de table. */
export type GameModule = {
  manifest: GameManifest;
  engine: RuntimeEngine;
  Table: ComponentType<GameTableProps>;
  /** Optionnel : rendu du résumé `EngineStep.summary` dans l'historique. */
  Summary?: ComponentType<GameSummaryProps>;
};

function invalid(what: string, issues: { message: string }[]): never {
  throw new AppError("INVALID_INPUT", `${what} : ${issues[0]?.message ?? "format incorrect"}`);
}

/** Exécute le moteur en traduisant ses erreurs de règle en erreur HTTP 400. */
function guarded<T>(fn: () => T): T {
  try {
    return fn();
  } catch (error) {
    if (error instanceof GameRuleError) throw new AppError("ILLEGAL_ACTION", error.message);
    throw error;
  }
}

export function defineGame<State, StartParams, Action, PublicState>(def: {
  manifest: GameManifest;
  engine: GameEngine<State, StartParams, Action, PublicState>;
  Table: ComponentType<GameTableProps<PublicState>>;
  Summary?: ComponentType<GameSummaryProps>;
}): GameModule {
  const e = def.engine;

  const parseState = (raw: unknown): State => {
    const r = e.stateSchema.safeParse(raw);
    // Un état illisible en base est un bug serveur, pas une erreur utilisateur.
    if (!r.success) throw new Error(`[${def.manifest.slug}] état de partie corrompu : ${r.error.message}`);
    return r.data;
  };

  const runtime: RuntimeEngine = {
    start(rawParams, ctx) {
      const r = e.startSchema.safeParse(rawParams);
      if (!r.success) invalid("Paramètres invalides", r.error.issues);
      return guarded(() => e.start(r.data, ctx));
    },
    parseAction(rawAction) {
      const r = e.actionSchema.safeParse(rawAction);
      if (!r.success) invalid("Action invalide", r.error.issues);
      return r.data;
    },
    applyAction(rawState, parsedAction, ctx) {
      return guarded(() => e.applyAction(parseState(rawState), parsedAction as Action, ctx));
    },
    toPublicState(rawState) {
      return e.toPublicState(parseState(rawState));
    },
    autoAction(rawState) {
      return e.autoAction(parseState(rawState));
    },
  };

  return {
    manifest: def.manifest,
    engine: runtime,
    // Seul transtypage du SDK : le composant reçoit toujours l'état public de
    // SON moteur (garanti par l'orchestrateur qui associe moteur et table).
    Table: def.Table as ComponentType<GameTableProps>,
    Summary: def.Summary,
  };
}
