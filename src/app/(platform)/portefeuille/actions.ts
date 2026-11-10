"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { isAppError } from "@/server/errors";
import { getRateLimiter } from "@/server/rate-limit";
import { getCurrentUser } from "@/server/session";
import { claimDailyBonus, listTransactions, type TransactionView } from "@/server/wallet/wallet";

export type ClaimDailyBonusResult =
  | { ok: true; amount: number; balance: number; nextAt: string }
  | { ok: false; message: string; nextAt?: string };

// Server Action : Next vérifie l'en-tête Origin (protection CSRF native).
export async function claimDailyBonusAction(): Promise<ClaimDailyBonusResult> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, message: "Ta session a expiré. Reconnecte-toi." };

  const limit = getRateLimiter("daily-bonus", { max: 10, windowMs: 60_000 }).consume(user.id);
  if (!limit.ok) return { ok: false, message: "Trop de tentatives. Patiente un instant." };

  try {
    const result = await claimDailyBonus(user.id);
    revalidatePath("/", "layout");
    return { ok: true, ...result };
  } catch (error) {
    if (isAppError(error) && error.code === "DAILY_BONUS_ALREADY_CLAIMED") {
      return { ok: false, message: "Tu as déjà récupéré ton bonus aujourd'hui.", nextAt: String(error.details?.nextAt ?? "") };
    }
    throw error;
  }
}

const cursorSchema = z.string().min(1).max(64).regex(/^[a-z0-9]+$/i);

export async function loadMoreTransactionsAction(
  cursor: string,
): Promise<{ items: TransactionView[]; nextCursor: string | null } | null> {
  const user = await getCurrentUser();
  if (!user) return null;
  const parsed = cursorSchema.safeParse(cursor);
  if (!parsed.success) return null;

  const limit = getRateLimiter("transactions-page", { max: 30, windowMs: 60_000 }).consume(user.id);
  if (!limit.ok) return null;

  return listTransactions(user.id, { cursor: parsed.data, limit: 25 });
}
