import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { Rng } from "@/games/sdk/engine";
import { getDb } from "@/server/db";
import { performAction, startGame } from "@/server/games/runner";
import { isOwnSessionCursor, listGameHistory } from "@/server/social/history";
import { getLeaderboard } from "@/server/social/leaderboard";
import { getPublicProfile } from "@/server/social/profile";
import { createTestUser, resetDatabase } from "./helpers";

beforeEach(resetDatabase);
afterAll(() => getDb().$disconnect());

async function usernameOf(id: string) {
  return (await getDb().user.findUniqueOrThrow({ where: { id }, select: { username: true } })).username!;
}

async function setStats(userId: string, s: { played: number; wins: number; losses?: number; wagered: number; won: number; best: number }) {
  await getDb().userGameStats.create({
    data: {
      userId,
      gameSlug: "blackjack",
      gamesPlayed: s.played,
      wins: s.wins,
      losses: s.losses ?? s.played - s.wins,
      pushes: 0,
      totalWagered: s.wagered,
      totalWon: s.won,
      biggestWin: s.best,
    },
  });
}

describe("classement", () => {
  it("par solde : ordre décroissant, ex-aequo au même rang", async () => {
    const a = await createTestUser(5_000);
    const b = await createTestUser(9_000);
    const c = await createTestUser(5_000);
    const { entries } = await getLeaderboard("balance");
    expect(entries.map((e) => [e.username, e.rank])).toEqual([
      [await usernameOf(b), 1],
      [await usernameOf(a), 2],
      [await usernameOf(c), 2],
    ]);
  });

  it("renvoie la position du joueur connecté s'il est hors du top", async () => {
    for (let i = 0; i < 5; i++) await createTestUser(10_000 + i);
    const me = await createTestUser(1);
    const r = await getLeaderboard("balance", { limit: 3, meId: me });
    expect(r.entries).toHaveLength(3);
    expect(r.me).toMatchObject({ rank: 6, isMe: true, balance: 1 });
  });

  it("le joueur dans le top est marqué et pas dupliqué", async () => {
    const me = await createTestUser(50_000);
    await createTestUser(10);
    const r = await getLeaderboard("balance", { meId: me });
    expect(r.entries[0]).toMatchObject({ isMe: true, rank: 1 });
    expect(r.me).toBeNull();
  });

  it("par gains nets et par record : seuls les joueurs ayant joué", async () => {
    const winner = await createTestUser(1_000);
    const loser = await createTestUser(1_000);
    await createTestUser(1_000); // n'a jamais joué
    await setStats(winner, { played: 10, wins: 6, wagered: 1_000, won: 1_800, best: 250 });
    await setStats(loser, { played: 5, wins: 1, wagered: 2_000, won: 500, best: 900 });

    const profit = await getLeaderboard("profit");
    expect(profit.entries.map((e) => [e.username, e.value])).toEqual([
      [await usernameOf(winner), 800],
      [await usernameOf(loser), -1_500],
    ]);

    const record = await getLeaderboard("record");
    expect(record.entries.map((e) => e.value)).toEqual([900, 250]);
    expect(record.entries[0]!.gamesPlayed).toBe(5);
  });
});

describe("profil public", () => {
  it("statistiques agrégées, rang et dernières parties, sans donnée privée", async () => {
    const u = await createTestUser(2_000);
    await createTestUser(5_000); // plus riche
    await setStats(u, { played: 8, wins: 2, losses: 6, wagered: 800, won: 450, best: 150 });

    const profile = await getPublicProfile((await usernameOf(u)).toUpperCase());
    expect(profile).not.toBeNull();
    expect(profile!.totals).toMatchObject({ gamesPlayed: 8, wins: 2, losses: 6, winRate: 0.25, net: -350, biggestWin: 150 });
    expect(profile!.balanceRank).toBe(2);
    expect(profile!.byGame[0]).toMatchObject({ slug: "blackjack", gameName: "Blackjack" });
    expect(JSON.stringify(profile)).not.toContain("@example.test");
  });

  it("joueur sans partie : taux de victoire à 0", async () => {
    const u = await createTestUser(10);
    const p = await getPublicProfile(await usernameOf(u));
    expect(p!.totals).toMatchObject({ gamesPlayed: 0, winRate: 0 });
  });

  it("pseudo inconnu ou invalide", async () => {
    expect(await getPublicProfile("personne")).toBeNull();
    expect(await getPublicProfile("'; DROP TABLE user; --")).toBeNull();
  });
});

describe("historique des parties", () => {
  const ordered: Rng = { int: (max) => max - 1 };

  it("parties terminées uniquement, paginées, propres au joueur", async () => {
    const u = await createTestUser(10_000);
    const other = await createTestUser(10_000);
    for (let i = 0; i < 4; i++) {
      const env = await startGame(u, "blackjack", { bet: 10 + i }, { rng: ordered });
      await performAction(u, "blackjack", env.game.sessionId, {
        action: { type: "stand" },
        expectedVersion: env.game.version,
        actionId: crypto.randomUUID(),
      }, { rng: ordered });
    }
    await startGame(u, "blackjack", { bet: 50 }, { rng: ordered }); // en cours : exclue
    await startGame(other, "blackjack", { bet: 50 }, { rng: ordered });

    const p1 = await listGameHistory(u, { limit: 3 });
    expect(p1.items.map((g) => g.totalBet)).toEqual([13, 12, 11]);
    expect(p1.items[0]).toMatchObject({ outcome: "LOSS", net: -13 });
    expect(p1.items[0]!.summary).toMatchObject({ dealer: { total: 17 } });

    const p2 = await listGameHistory(u, { limit: 3, cursor: p1.nextCursor });
    expect(p2.items.map((g) => g.totalBet)).toEqual([10]);
    expect(p2.nextCursor).toBeNull();

    expect(await isOwnSessionCursor(u, p1.nextCursor!)).toBe(true);
    expect(await isOwnSessionCursor(other, p1.nextCursor!)).toBe(false);
  });
});
