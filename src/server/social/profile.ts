import "server-only";
import type { Outcome } from "@/generated/prisma/client";
import { gameName } from "@/games/registry";
import { type AvatarId, getAvatar } from "@/lib/avatars";
import { getDb } from "../db";

export type StatsTotals = {
  gamesPlayed: number;
  wins: number;
  losses: number;
  pushes: number;
  /** Victoires / parties jouées, entre 0 et 1 (0 si aucune partie). */
  winRate: number;
  totalWagered: number;
  totalWon: number;
  net: number;
  biggestWin: number;
};

export type RecentGame = {
  id: string;
  slug: string;
  gameName: string;
  outcome: Outcome;
  totalBet: number;
  net: number;
  finishedAt: string;
};

export type PublicProfile = {
  username: string;
  displayUsername: string;
  avatar: AvatarId;
  memberSince: string;
  balance: number;
  balanceRank: number;
  totals: StatsTotals;
  byGame: (StatsTotals & { slug: string; gameName: string })[];
  recentGames: RecentGame[];
};

export function winRate(wins: number, played: number): number {
  return played > 0 ? wins / played : 0;
}

function totalsOf(s: {
  gamesPlayed: number;
  wins: number;
  losses: number;
  pushes: number;
  totalWagered: number;
  totalWon: number;
  biggestWin: number;
}): StatsTotals {
  return { ...s, winRate: winRate(s.wins, s.gamesPlayed), net: s.totalWon - s.totalWagered };
}

/** Profil public d'un joueur (aucune donnée privée : ni email, ni détails de session). */
export async function getPublicProfile(username: string): Promise<PublicProfile | null> {
  const normalized = username.trim().toLowerCase();
  if (!/^[a-z0-9_]{1,30}$/.test(normalized)) return null;

  const db = getDb();
  const user = await db.user.findUnique({
    where: { username: normalized },
    select: { id: true, username: true, displayUsername: true, image: true, createdAt: true, balance: true },
  });
  if (!user) return null;

  const [stats, recent, richer] = await Promise.all([
    db.userGameStats.findMany({ where: { userId: user.id }, orderBy: { gamesPlayed: "desc" } }),
    db.gameSession.findMany({
      where: { userId: user.id, status: "FINISHED" },
      orderBy: { finishedAt: "desc" },
      take: 10,
      select: { id: true, gameSlug: true, outcome: true, totalBet: true, totalPayout: true, finishedAt: true },
    }),
    db.user.count({ where: { balance: { gt: user.balance }, username: { not: null } } }),
  ]);

  const sum = stats.reduce(
    (acc, s) => ({
      gamesPlayed: acc.gamesPlayed + s.gamesPlayed,
      wins: acc.wins + s.wins,
      losses: acc.losses + s.losses,
      pushes: acc.pushes + s.pushes,
      totalWagered: acc.totalWagered + s.totalWagered,
      totalWon: acc.totalWon + s.totalWon,
      biggestWin: Math.max(acc.biggestWin, s.biggestWin),
    }),
    { gamesPlayed: 0, wins: 0, losses: 0, pushes: 0, totalWagered: 0, totalWon: 0, biggestWin: 0 },
  );

  return {
    username: user.username!,
    displayUsername: user.displayUsername ?? user.username!,
    avatar: getAvatar(user.image).id as AvatarId,
    memberSince: user.createdAt.toISOString(),
    balance: user.balance,
    balanceRank: richer + 1,
    totals: totalsOf(sum),
    byGame: stats.map((s) => ({ ...totalsOf(s), slug: s.gameSlug, gameName: gameName(s.gameSlug) })),
    recentGames: recent.map((g) => ({
      id: g.id,
      slug: g.gameSlug,
      gameName: gameName(g.gameSlug),
      outcome: g.outcome ?? "PUSH",
      totalBet: g.totalBet,
      net: g.totalPayout - g.totalBet,
      finishedAt: (g.finishedAt ?? new Date(0)).toISOString(),
    })),
  };
}
