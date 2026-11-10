import "server-only";
import type { Outcome } from "@/generated/prisma/client";
import type { Json } from "@/games/sdk/engine";
import { getDb } from "../db";

export type HistoryEntry = {
  id: string;
  slug: string;
  outcome: Outcome;
  totalBet: number;
  totalPayout: number;
  net: number;
  summary: Json | null;
  finishedAt: string;
};

/** Dernières parties terminées d'un joueur, de la plus récente à la plus ancienne. */
export async function listGameHistory(
  userId: string,
  options: { cursor?: string | null; limit?: number } = {},
): Promise<{ items: HistoryEntry[]; nextCursor: string | null }> {
  const limit = Math.min(Math.max(options.limit ?? 15, 1), 50);
  const rows = await getDb().gameSession.findMany({
    where: { userId, status: "FINISHED" },
    orderBy: [{ finishedAt: "desc" }, { id: "desc" }],
    take: limit + 1,
    ...(options.cursor ? { cursor: { id: options.cursor }, skip: 1 } : {}),
    select: { id: true, gameSlug: true, outcome: true, totalBet: true, totalPayout: true, summary: true, finishedAt: true },
  });
  const hasMore = rows.length > limit;
  const page = hasMore ? rows.slice(0, limit) : rows;
  return {
    items: page.map((r) => ({
      id: r.id,
      slug: r.gameSlug,
      outcome: r.outcome ?? "PUSH",
      totalBet: r.totalBet,
      totalPayout: r.totalPayout,
      net: r.totalPayout - r.totalBet,
      summary: (r.summary ?? null) as Json | null,
      finishedAt: (r.finishedAt ?? new Date(0)).toISOString(),
    })),
    nextCursor: hasMore ? page[page.length - 1]!.id : null,
  };
}

/** Le curseur doit désigner une partie du joueur (sinon : première page). */
export async function isOwnSessionCursor(userId: string, cursor: string): Promise<boolean> {
  if (!/^[a-z0-9]{1,64}$/i.test(cursor)) return false;
  const s = await getDb().gameSession.findFirst({ where: { id: cursor, userId }, select: { id: true } });
  return !!s;
}
