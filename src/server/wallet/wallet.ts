import "server-only";
import { ECONOMY } from "@/config/economy";
import type { Prisma, TxType } from "@/generated/prisma/client";
import { startOfDayIn, startOfNextDayIn } from "@/lib/time";
import { getDb } from "../db";
import { AppError, InsufficientFundsError, prismaErrorCode } from "../errors";

/**
 * Service portefeuille : SEUL endroit du code qui modifie `user.balance`.
 *
 * Garanties :
 *  - chaque mouvement est inscrit au journal dans la même transaction SQL que
 *    la mise à jour du solde (tout ou rien) ;
 *  - un débit est un `UPDATE … WHERE balance >= montant` : deux requêtes
 *    simultanées ne peuvent pas dépenser deux fois les mêmes jetons (la ligne
 *    est verrouillée par la première, la seconde réévalue la condition) ;
 *  - une contrainte CHECK en base interdit de toute façon un solde négatif.
 */

export type TxClient = Prisma.TransactionClient;

export type WalletMove = {
  /** Montant signé, entier non nul : négatif = débit, positif = crédit. */
  amount: number;
  type: TxType;
  reason?: string;
  gameSessionId?: string;
};

/**
 * Applique des mouvements de jetons dans une transaction existante et renvoie
 * le nouveau solde. Lève `InsufficientFundsError` si un débit dépasse le solde :
 * l'appelant doit alors laisser la transaction échouer (rollback complet).
 */
export async function applyWalletMoves(tx: TxClient, userId: string, moves: readonly WalletMove[]): Promise<number> {
  let balance: number | undefined;

  for (const move of moves) {
    if (!Number.isSafeInteger(move.amount) || move.amount === 0) {
      throw new Error(`Montant de mouvement invalide : ${move.amount}`);
    }

    let updated: { balance: number };
    try {
      updated = await tx.user.update({
        where: move.amount < 0 ? { id: userId, balance: { gte: -move.amount } } : { id: userId },
        data: { balance: { increment: move.amount } },
        select: { balance: true },
      });
    } catch (error) {
      if (prismaErrorCode(error) === "P2025") {
        const current = await tx.user.findUnique({ where: { id: userId }, select: { balance: true } });
        if (!current) throw new AppError("NOT_FOUND", "Joueur introuvable.");
        throw new InsufficientFundsError(-move.amount, current.balance);
      }
      throw error;
    }

    await tx.walletTransaction.create({
      data: {
        userId,
        type: move.type,
        amount: move.amount,
        balanceAfter: updated.balance,
        reason: move.reason,
        gameSessionId: move.gameSessionId,
      },
    });
    balance = updated.balance;
  }

  if (balance === undefined) {
    const current = await tx.user.findUnique({ where: { id: userId }, select: { balance: true } });
    if (!current) throw new AppError("NOT_FOUND", "Joueur introuvable.");
    balance = current.balance;
  }
  return balance;
}

// ─── Bonus de bienvenue ─────────────────────────────────────────────────────

/**
 * Crédite le bonus de bienvenue. Idempotent : un index unique partiel en base
 * n'autorise qu'une ligne SIGNUP_BONUS par joueur, même en cas d'appels simultanés.
 * Renvoie `true` si le bonus vient d'être crédité.
 */
export async function grantSignupBonus(userId: string): Promise<boolean> {
  try {
    await getDb().$transaction((tx) =>
      applyWalletMoves(tx, userId, [{ amount: ECONOMY.signupBonus, type: "SIGNUP_BONUS", reason: "Bienvenue !" }]),
    );
    return true;
  } catch (error) {
    if (prismaErrorCode(error) === "P2002") return false;
    throw error;
  }
}

/** Filet de sécurité : crédite le bonus de bienvenue s'il manque. */
export async function ensureSignupBonus(userId: string): Promise<boolean> {
  const existing = await getDb().walletTransaction.findFirst({
    where: { userId, type: "SIGNUP_BONUS" },
    select: { id: true },
  });
  if (existing) return false;
  return grantSignupBonus(userId);
}

// ─── Bonus quotidien ────────────────────────────────────────────────────────

export type DailyBonusStatus = { available: boolean; amount: number; nextAt: string | null };

export function getDailyBonusStatus(lastClaimAt: Date | null, now: Date = new Date()): DailyBonusStatus {
  const available = !lastClaimAt || lastClaimAt < startOfDayIn(now, ECONOMY.timeZone);
  return {
    available,
    amount: ECONOMY.dailyBonus,
    nextAt: available ? null : startOfNextDayIn(now, ECONOMY.timeZone).toISOString(),
  };
}

/**
 * Récupère le bonus quotidien. La condition « pas encore réclamé aujourd'hui »
 * est évaluée par l'UPDATE lui-même : impossible de le toucher deux fois, même
 * avec des requêtes simultanées.
 */
export async function claimDailyBonus(
  userId: string,
  now: Date = new Date(),
): Promise<{ balance: number; amount: number; nextAt: string }> {
  const dayStart = startOfDayIn(now, ECONOMY.timeZone);
  const nextAt = startOfNextDayIn(now, ECONOMY.timeZone).toISOString();

  try {
    return await getDb().$transaction(async (tx) => {
      const user = await tx.user.update({
        where: { id: userId, OR: [{ lastDailyBonusAt: null }, { lastDailyBonusAt: { lt: dayStart } }] },
        data: { balance: { increment: ECONOMY.dailyBonus }, lastDailyBonusAt: now },
        select: { balance: true },
      });
      await tx.walletTransaction.create({
        data: { userId, type: "DAILY_BONUS", amount: ECONOMY.dailyBonus, balanceAfter: user.balance },
      });
      return { balance: user.balance, amount: ECONOMY.dailyBonus, nextAt };
    });
  } catch (error) {
    if (prismaErrorCode(error) === "P2025") {
      throw new AppError("DAILY_BONUS_ALREADY_CLAIMED", "Bonus quotidien déjà récupéré aujourd'hui.", { nextAt });
    }
    throw error;
  }
}

// ─── Historique ─────────────────────────────────────────────────────────────

export type TransactionView = {
  id: string;
  type: TxType;
  amount: number;
  balanceAfter: number;
  reason: string | null;
  gameSlug: string | null;
  createdAt: string;
};

export async function listTransactions(
  userId: string,
  options: { cursor?: string; limit?: number } = {},
): Promise<{ items: TransactionView[]; nextCursor: string | null }> {
  const limit = Math.min(Math.max(options.limit ?? 25, 1), 100);
  const rows = await getDb().walletTransaction.findMany({
    where: { userId },
    orderBy: [{ createdAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
    select: {
      id: true,
      type: true,
      amount: true,
      balanceAfter: true,
      reason: true,
      createdAt: true,
      gameSession: { select: { gameSlug: true } },
    },
  });

  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  return {
    items: page.map((r) => ({
      id: r.id,
      type: r.type,
      amount: r.amount,
      balanceAfter: r.balanceAfter,
      reason: r.reason,
      gameSlug: r.gameSession?.gameSlug ?? null,
      createdAt: r.createdAt.toISOString(),
    })),
    nextCursor: hasMore ? page[page.length - 1]!.id : null,
  };
}
