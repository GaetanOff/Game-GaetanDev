import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { insideId } from "@/games/roulette/engine/bets";
import type { RouletteView } from "@/games/roulette/engine/types";
import type { GameEnvelope } from "@/games/sdk/types";
import { getDb } from "@/server/db";
import { AppError } from "@/server/errors";
import { getActiveGame, startGame } from "@/server/games/runner";
import { createTestUser, getBalance, ledgerSum, resetDatabase } from "./helpers";

beforeEach(resetDatabase);
afterAll(() => getDb().$disconnect());

const landOn = (n: number) => ({ rng: { int: () => n } });

async function spin(userId: string, bets: { id: string; amount: number }[], n: number) {
  return (await startGame(userId, "roulette", { bets }, landOn(n))) as GameEnvelope<RouletteView>;
}

async function expectCode(p: Promise<unknown>, code: string) {
  await expect(p).rejects.toSatisfy((e: unknown) => e instanceof AppError && e.code === code);
}

describe("roulette via l'orchestrateur", () => {
  it("lancer complet : mises débitées, gains crédités, partie close, statistiques", async () => {
    const user = await createTestUser(1_000);
    const env = await spin(
      user,
      [
        { id: insideId([17]), amount: 10 },
        { id: "red", amount: 100 },
      ],
      17, // noir
    );

    expect(env.game).toMatchObject({ status: "FINISHED", outcome: "WIN", totalBet: 110, totalPayout: 360, net: 250 });
    expect(env.game.state).toMatchObject({ result: 17, color: "black" });
    expect(env.balance).toBe(1_250);
    expect(await getBalance(user)).toBe(1_250);

    const tx = await getDb().walletTransaction.findMany({ where: { userId: user }, orderBy: { createdAt: "asc" } });
    expect(tx.map((t) => [t.type, t.amount, t.balanceAfter])).toEqual([
      ["BET", -110, 890],
      ["PAYOUT", 360, 1_250],
    ]);

    const stats = await getDb().userGameStats.findUniqueOrThrow({
      where: { userId_gameSlug: { userId: user, gameSlug: "roulette" } },
    });
    expect(stats).toMatchObject({ gamesPlayed: 1, wins: 1, totalWagered: 110, totalWon: 360, biggestWin: 250 });
    expect(await getActiveGame(user, "roulette")).toBeNull();
  });

  it("lancers successifs sans partie « en cours » bloquante", async () => {
    const user = await createTestUser(1_000);
    for (let i = 0; i < 3; i++) await spin(user, [{ id: "odd", amount: 10 }], 0);
    expect(await getBalance(user)).toBe(970);
    expect(await getDb().gameSession.count({ where: { userId: user, status: "FINISHED" } })).toBe(3);
  });

  it("mises invalides refusées sans rien débiter", async () => {
    const user = await createTestUser(1_000);
    await expectCode(spin(user, [{ id: "i:3-4", amount: 10 }], 3), "INVALID_INPUT");
    await expectCode(spin(user, [{ id: "red", amount: 5 }], 3), "INVALID_INPUT");
    await expectCode(spin(user, [{ id: "red", amount: 20_000 }], 3), "INVALID_INPUT");
    await expectCode(startGame(user, "roulette", { bets: "red" }, landOn(3)), "INVALID_INPUT");
    expect(await getBalance(user)).toBe(1_000);
    expect(await getDb().gameSession.count()).toBe(0);
  });

  it("solde insuffisant : refusé et entièrement annulé", async () => {
    const user = await createTestUser(50);
    await expectCode(spin(user, [{ id: "black", amount: 100 }], 2), "INSUFFICIENT_FUNDS");
    expect(await getBalance(user)).toBe(50);
    expect(await getDb().gameSession.count()).toBe(0);
  });

  it("lancers simultanés : jamais plus de jetons misés que le solde", async () => {
    const user = await createTestUser(300);
    const results = await Promise.allSettled(Array.from({ length: 6 }, () => spin(user, [{ id: "red", amount: 100 }], 0)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(3);
    for (const r of results) {
      if (r.status === "rejected") expect((r.reason as AppError).code).toBe("INSUFFICIENT_FUNDS");
    }
    expect(await getBalance(user)).toBe(0);
    expect(await ledgerSum(user)).toBe(-300);
  });
});
