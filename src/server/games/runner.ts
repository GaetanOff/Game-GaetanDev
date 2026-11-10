import "server-only";
import type { GameSession, Outcome, Prisma } from "@/generated/prisma/client";
import { getGame } from "@/games/registry";
import type { EngineContext, EngineStep, MoneyMove, Rng } from "@/games/sdk/engine";
import type { GameModule } from "@/games/sdk/module";
import type { GameEnvelope, GameView } from "@/games/sdk/types";
import { getDb } from "../db";
import { AppError, prismaErrorCode } from "../errors";
import { applyWalletMoves, type TxClient } from "../wallet/wallet";
import { cryptoRng } from "./rng";

/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  ORCHESTRATEUR DES PARTIES — commun à tous les jeux
 *
 *  Toute action passe par une transaction SQL unique qui :
 *   1. vérifie que la partie appartient au joueur et est en cours ;
 *   2. rejoue la réponse si l'action a déjà été traitée (même `actionId`) ;
 *   3. vérifie la version attendue (verrou optimiste : double clic, onglets) ;
 *   4. appelle le moteur PUR du jeu ;
 *   5. enregistre l'état + applique les mouvements de jetons (solde + journal) ;
 *   6. clôt la partie et met à jour les statistiques si elle est terminée.
 *  Si une étape échoue (solde insuffisant…), tout est annulé.
 * ═══════════════════════════════════════════════════════════════════════════
 */

/** Une partie sans activité depuis ce délai est terminée automatiquement. */
export const ABANDON_AFTER_MS = 24 * 60 * 60 * 1000;

export type RunnerOptions = { rng?: Rng; now?: Date };

function requireGame(slug: string): GameModule {
  const game = getGame(slug);
  if (!game) throw new AppError("NOT_FOUND", "Jeu introuvable.");
  return game;
}

function contextFor(game: GameModule, options: RunnerOptions): EngineContext {
  return { rng: options.rng ?? cryptoRng, minBet: game.manifest.minBet, maxBet: game.manifest.maxBet };
}

function splitMoves(moves: readonly MoneyMove[]) {
  let bet = 0;
  let payout = 0;
  for (const m of moves) {
    if (m.amount < 0) bet += -m.amount;
    else payout += m.amount;
  }
  return { bet, payout };
}

function outcomeOf(totalBet: number, totalPayout: number): Outcome {
  if (totalPayout > totalBet) return "WIN";
  if (totalPayout < totalBet) return "LOSS";
  return "PUSH";
}

function toView(game: GameModule, s: GameSession): GameView {
  return {
    sessionId: s.id,
    slug: s.gameSlug,
    version: s.version,
    status: s.status,
    totalBet: s.totalBet,
    totalPayout: s.totalPayout,
    net: s.totalPayout - s.totalBet,
    outcome: s.outcome,
    state: game.engine.toPublicState(s.state),
  };
}

async function readBalance(tx: TxClient, userId: string): Promise<number> {
  const u = await tx.user.findUniqueOrThrow({ where: { id: userId }, select: { balance: true } });
  return u.balance;
}

/** Statistiques agrégées (upsert atomique ; « plus gros gain » = meilleur gain net). */
async function recordStats(tx: TxClient, userId: string, slug: string, totalBet: number, totalPayout: number) {
  const outcome = outcomeOf(totalBet, totalPayout);
  const net = totalPayout - totalBet;
  await tx.$executeRaw`
    INSERT INTO "user_game_stats" ("userId", "gameSlug", "gamesPlayed", "wins", "losses", "pushes", "totalWagered", "totalWon", "biggestWin")
    VALUES (${userId}, ${slug}, 1, ${outcome === "WIN" ? 1 : 0}, ${outcome === "LOSS" ? 1 : 0}, ${outcome === "PUSH" ? 1 : 0},
            ${totalBet}, ${totalPayout}, ${Math.max(net, 0)})
    ON CONFLICT ("userId", "gameSlug") DO UPDATE SET
      "gamesPlayed"  = "user_game_stats"."gamesPlayed" + 1,
      "wins"         = "user_game_stats"."wins" + EXCLUDED."wins",
      "losses"       = "user_game_stats"."losses" + EXCLUDED."losses",
      "pushes"       = "user_game_stats"."pushes" + EXCLUDED."pushes",
      "totalWagered" = "user_game_stats"."totalWagered" + EXCLUDED."totalWagered",
      "totalWon"     = "user_game_stats"."totalWon" + EXCLUDED."totalWon",
      "biggestWin"   = GREATEST("user_game_stats"."biggestWin", EXCLUDED."biggestWin")`;
}

/**
 * Enregistre une étape du moteur sur une partie existante (verrou optimiste),
 * applique les mouvements de jetons et clôt la partie si besoin.
 */
async function commitStep(
  tx: TxClient,
  game: GameModule,
  session: GameSession,
  step: EngineStep<unknown>,
  now: Date,
): Promise<GameEnvelope> {
  const { bet, payout } = splitMoves(step.moves);
  const totalBet = session.totalBet + bet;
  const totalPayout = session.totalPayout + payout;
  const finished = step.finished;

  const data = {
    state: step.state as Prisma.InputJsonValue,
    version: session.version + 1,
    totalBet,
    totalPayout,
    ...(finished
      ? {
          status: "FINISHED" as const,
          outcome: outcomeOf(totalBet, totalPayout),
          summary: (step.summary ?? null) as Prisma.InputJsonValue,
          finishedAt: now,
        }
      : {}),
  };

  // La condition sur `version` garantit qu'aucune autre requête n'a modifié la
  // partie entre notre lecture et notre écriture (la ligne est ensuite verrouillée).
  const updated = await tx.gameSession.updateMany({ where: { id: session.id, version: session.version }, data });
  if (updated.count !== 1) throw new AppError("VERSION_CONFLICT", "La partie a changé entre-temps.");

  const balance = step.moves.length
    ? await applyWalletMoves(tx, session.userId, toWalletMoves(step.moves, session.id))
    : await readBalance(tx, session.userId);

  if (finished) await recordStats(tx, session.userId, session.gameSlug, totalBet, totalPayout);

  const fresh = await tx.gameSession.findUniqueOrThrow({ where: { id: session.id } });
  return { game: toView(game, fresh), balance };
}

function toWalletMoves(moves: readonly MoneyMove[], gameSessionId: string) {
  return moves
    .filter((m) => m.amount !== 0)
    .map((m) => ({
      amount: m.amount,
      type: m.amount < 0 ? ("BET" as const) : ("PAYOUT" as const),
      reason: m.reason.slice(0, 120),
      gameSessionId,
    }));
}

// ─── Parties abandonnées ────────────────────────────────────────────────────

/**
 * Termine une partie inactive depuis trop longtemps en jouant les actions par
 * défaut du moteur (ex. « rester »). Les gains éventuels sont crédités.
 */
async function resolveAbandoned(tx: TxClient, game: GameModule, session: GameSession, options: RunnerOptions) {
  const ctx = contextFor(game, options);
  let state: unknown = session.state;
  const moves: MoneyMove[] = [];
  let step: EngineStep<unknown> | null = null;

  for (let i = 0; i < 50; i++) {
    const action = game.engine.autoAction(state);
    if (action === null) break;
    step = game.engine.applyAction(state, action, ctx);
    moves.push(...step.moves);
    state = step.state;
    if (step.finished) break;
  }
  if (!step || !step.finished) throw new Error(`[${game.manifest.slug}] autoAction n'a pas terminé la partie ${session.id}`);
  await commitStep(tx, game, session, { ...step, moves }, options.now ?? new Date());
}

function isAbandoned(session: GameSession, now: Date) {
  return now.getTime() - session.updatedAt.getTime() > ABANDON_AFTER_MS;
}

// ─── API publique ───────────────────────────────────────────────────────────

/** Partie en cours du joueur pour ce jeu (`null` si aucune). */
export async function getActiveGame(userId: string, slug: string, options: RunnerOptions = {}): Promise<GameView | null> {
  const game = requireGame(slug);
  const now = options.now ?? new Date();
  const session = await getDb().gameSession.findFirst({ where: { userId, gameSlug: slug, status: "ACTIVE" } });
  if (!session) return null;

  if (isAbandoned(session, now)) {
    try {
      await getDb().$transaction((tx) => resolveAbandoned(tx, game, session, options));
    } catch (error) {
      // Une autre requête l'a déjà résolue : rien à faire.
      if (!(error instanceof AppError && error.code === "VERSION_CONFLICT")) throw error;
    }
    return null;
  }
  return toView(game, session);
}

/** Démarre une partie (ex. place la mise et distribue). */
export async function startGame(
  userId: string,
  slug: string,
  rawParams: unknown,
  options: RunnerOptions = {},
): Promise<GameEnvelope> {
  const game = requireGame(slug);
  const now = options.now ?? new Date();

  // Une partie abandonnée bloquerait le démarrage : on la termine d'abord.
  await getActiveGame(userId, slug, options);

  // Moteur pur : exécuté hors transaction (valide les paramètres au passage).
  const step = game.engine.start(rawParams, contextFor(game, options));

  try {
    return await getDb().$transaction(async (tx) => {
      // L'index unique partiel « une partie ACTIVE par joueur et par jeu »
      // empêche deux démarrages simultanés (double clic, deux onglets).
      const session = await tx.gameSession.create({
        data: {
          userId,
          gameSlug: slug,
          state: step.state as Prisma.InputJsonValue,
          version: 0,
          totalBet: 0,
          totalPayout: 0,
        },
      });
      // Mise débitée ici ; la partie peut même se terminer dès la distribution (blackjack naturel…).
      return commitStep(tx, game, session, step, now);
    });
  } catch (error) {
    if (prismaErrorCode(error) === "P2002") {
      const current = await getActiveGame(userId, slug, options);
      throw new AppError("GAME_IN_PROGRESS", "Une partie est déjà en cours.", current ? { game: current } : undefined);
    }
    throw error;
  }
}

export type ActionInput = { action: unknown; expectedVersion: number; actionId: string };

async function findReplay(sessionId: string, actionId: string, userId: string): Promise<GameEnvelope | null> {
  const previous = await getDb().gameAction.findUnique({
    where: { sessionId_clientActionId: { sessionId, clientActionId: actionId } },
    select: { response: true, session: { select: { userId: true } } },
  });
  if (!previous || previous.session.userId !== userId) return null;
  return previous.response as unknown as GameEnvelope;
}

/** Joue une action du joueur sur une partie en cours. */
export async function performAction(
  userId: string,
  slug: string,
  sessionId: string,
  input: ActionInput,
  options: RunnerOptions = {},
): Promise<GameEnvelope> {
  const game = requireGame(slug);
  const now = options.now ?? new Date();

  // Action déjà traitée (réseau coupé après traitement, double envoi) : on rejoue la réponse.
  const replay = await findReplay(sessionId, input.actionId, userId);
  if (replay) return replay;

  const action = game.engine.parseAction(input.action);

  try {
    return await getDb().$transaction(async (tx) => {
      const session = await tx.gameSession.findFirst({ where: { id: sessionId, userId, gameSlug: slug } });
      if (!session) throw new AppError("NOT_FOUND", "Partie introuvable.");
      if (session.status === "FINISHED") {
        throw new AppError("GAME_FINISHED", "Cette partie est terminée.", { game: toView(game, session) });
      }
      if (session.version !== input.expectedVersion) {
        throw new AppError("VERSION_CONFLICT", "La partie a changé entre-temps.", { game: toView(game, session) });
      }

      const step = game.engine.applyAction(session.state, action, contextFor(game, options));
      const envelope = await commitStep(tx, game, session, step, now);

      await tx.gameAction.create({
        data: {
          sessionId,
          clientActionId: input.actionId,
          seq: session.version + 1,
          action: action as Prisma.InputJsonValue,
          response: envelope as unknown as Prisma.InputJsonValue,
        },
      });
      return envelope;
    });
  } catch (error) {
    // Deux requêtes identiques simultanées : la seconde perd la course, mais la
    // première a réussi → on renvoie sa réponse plutôt qu'une erreur.
    const conflict = prismaErrorCode(error) === "P2002" || (error instanceof AppError && error.code === "VERSION_CONFLICT");
    if (conflict) {
      const again = await findReplay(sessionId, input.actionId, userId);
      if (again) return again;
      if (!(error instanceof AppError)) {
        const session = await getDb().gameSession.findFirst({ where: { id: sessionId, userId } });
        throw new AppError("VERSION_CONFLICT", "La partie a changé entre-temps.", session ? { game: toView(game, session) } : undefined);
      }
      if (!error.details?.game) {
        const session = await getDb().gameSession.findFirst({ where: { id: sessionId, userId } });
        throw new AppError("VERSION_CONFLICT", error.message, session ? { game: toView(game, session) } : undefined);
      }
    }
    throw error;
  }
}
