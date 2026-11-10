import "server-only";
import { Prisma } from "@/generated/prisma/client";
import { type AvatarId, getAvatar } from "@/lib/avatars";
import { getDb } from "../db";

/**
 * Classements :
 *  - balance : solde actuel (tous les joueurs) ;
 *  - profit  : gains nets cumulés (gains − mises), joueurs ayant joué ;
 *  - record  : plus gros gain net sur une seule partie.
 */
export const LEADERBOARD_KINDS = ["balance", "profit", "record"] as const;
export type LeaderboardKind = (typeof LEADERBOARD_KINDS)[number];

export type LeaderboardEntry = {
  rank: number;
  username: string;
  displayUsername: string;
  avatar: AvatarId;
  balance: number;
  profit: number;
  record: number;
  gamesPlayed: number;
  /** Valeur classée (selon le type de classement). */
  value: number;
  isMe: boolean;
};

type Row = {
  id: string;
  username: string;
  displayUsername: string | null;
  image: string | null;
  balance: number;
  profit: bigint;
  record: number;
  games: bigint;
  rank: bigint;
};

// Colonne de tri : liste blanche (jamais d'entrée utilisateur dans le SQL).
const METRIC: Record<LeaderboardKind, Prisma.Sql> = {
  balance: Prisma.raw(`u."balance"`),
  profit: Prisma.raw(`COALESCE(s.profit, 0)`),
  record: Prisma.raw(`COALESCE(s.record, 0)`),
};

/**
 * Top `limit` + la ligne du joueur connecté s'il est hors du top (pour
 * afficher « Ta position »). Les ex-aequo partagent le même rang.
 */
export async function getLeaderboard(
  kind: LeaderboardKind,
  options: { limit?: number; meId?: string | null } = {},
): Promise<{ entries: LeaderboardEntry[]; me: LeaderboardEntry | null }> {
  const limit = Math.min(Math.max(options.limit ?? 50, 1), 100);
  const meId = options.meId ?? "";
  const metric = METRIC[kind];
  const onlyPlayers = kind === "balance" ? Prisma.empty : Prisma.sql`AND COALESCE(s.games, 0) > 0`;

  const rows = await getDb().$queryRaw<Row[]>`
    WITH s AS (
      SELECT "userId",
             SUM("totalWon"::bigint - "totalWagered"::bigint) AS profit,
             MAX("biggestWin") AS record,
             SUM("gamesPlayed")::bigint AS games
      FROM "user_game_stats"
      GROUP BY "userId"
    ),
    ranked AS (
      SELECT u.id, u.username, u."displayUsername", u.image, u.balance, u."createdAt",
             COALESCE(s.profit, 0)::bigint AS profit,
             COALESCE(s.record, 0)::int AS record,
             COALESCE(s.games, 0)::bigint AS games,
             RANK() OVER (ORDER BY ${metric} DESC) AS rank
      FROM "user" u
      LEFT JOIN s ON s."userId" = u.id
      WHERE u.username IS NOT NULL ${onlyPlayers}
    )
    SELECT * FROM ranked
    WHERE rank <= ${limit} OR id = ${meId}
    ORDER BY rank ASC, "createdAt" ASC
    LIMIT ${limit + 1}`;

  const toEntry = (r: Row): LeaderboardEntry => {
    const profit = Number(r.profit);
    const values: Record<LeaderboardKind, number> = { balance: r.balance, profit, record: r.record };
    return {
      rank: Number(r.rank),
      username: r.username,
      displayUsername: r.displayUsername ?? r.username,
      avatar: getAvatar(r.image).id as AvatarId,
      balance: r.balance,
      profit,
      record: r.record,
      gamesPlayed: Number(r.games),
      value: values[kind],
      isMe: r.id === meId,
    };
  };

  const all = rows.map(toEntry);
  const entries = all.filter((e) => e.rank <= limit).slice(0, limit);
  const meEntry = all.find((e) => e.isMe) ?? null;
  return { entries, me: meEntry && !entries.some((e) => e.isMe) ? meEntry : null };
}

export function parseLeaderboardKind(value: unknown): LeaderboardKind {
  const map: Record<string, LeaderboardKind> = { solde: "balance", gains: "profit", record: "record" };
  return (typeof value === "string" && map[value]) || "balance";
}

export const KIND_SLUG: Record<LeaderboardKind, string> = { balance: "solde", profit: "gains", record: "record" };
