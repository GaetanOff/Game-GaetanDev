import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { ECONOMY } from "@/config/economy";
import { getDb } from "@/server/db";
import { AppError, InsufficientFundsError } from "@/server/errors";
import {
  applyWalletMoves,
  claimDailyBonus,
  ensureSignupBonus,
  getDailyBonusStatus,
  grantSignupBonus,
  listTransactions,
} from "@/server/wallet/wallet";
import { createTestUser, getBalance, ledgerSum, resetDatabase } from "./helpers";

beforeEach(resetDatabase);
afterAll(() => getDb().$disconnect());

/** Débit/crédit dans sa propre transaction, comme le fera le moteur de jeu. */
function move(userId: string, amount: number) {
  return getDb().$transaction((tx) =>
    applyWalletMoves(tx, userId, [{ amount, type: amount < 0 ? "BET" : "PAYOUT" }]),
  );
}

describe("applyWalletMoves", () => {
  it("débite, crédite et journalise avec le solde après chaque mouvement", async () => {
    const user = await createTestUser(1_000);
    const balance = await getDb().$transaction((tx) =>
      applyWalletMoves(tx, user, [
        { amount: -300, type: "BET", reason: "mise" },
        { amount: 750, type: "PAYOUT", reason: "gain" },
      ]),
    );
    expect(balance).toBe(1_450);
    expect(await getBalance(user)).toBe(1_450);

    const rows = await getDb().walletTransaction.findMany({ where: { userId: user }, orderBy: { createdAt: "asc" } });
    expect(rows.map((r) => [r.type, r.amount, r.balanceAfter])).toEqual([
      ["BET", -300, 700],
      ["PAYOUT", 750, 1_450],
    ]);
  });

  it("refuse un débit supérieur au solde, sans rien modifier", async () => {
    const user = await createTestUser(100);
    await expect(move(user, -101)).rejects.toBeInstanceOf(InsufficientFundsError);
    expect(await getBalance(user)).toBe(100);
    expect(await ledgerSum(user)).toBe(0);
  });

  it("annule toute la transaction si un mouvement échoue (tout ou rien)", async () => {
    const user = await createTestUser(500);
    await expect(
      getDb().$transaction(async (tx) => {
        await applyWalletMoves(tx, user, [{ amount: -400, type: "BET" }]);
        await applyWalletMoves(tx, user, [{ amount: -400, type: "BET" }]); // dépasse le solde restant
      }),
    ).rejects.toBeInstanceOf(InsufficientFundsError);
    expect(await getBalance(user)).toBe(500);
    expect(await getDb().walletTransaction.count({ where: { userId: user } })).toBe(0);
  });

  it("autorise un débit qui vide exactement le solde", async () => {
    const user = await createTestUser(250);
    expect(await move(user, -250)).toBe(0);
  });

  it("rejette les montants nuls, décimaux ou non sûrs", async () => {
    const user = await createTestUser(1_000);
    for (const amount of [0, 1.5, Number.NaN, Number.MAX_SAFE_INTEGER + 1]) {
      await expect(move(user, amount)).rejects.toThrow(/invalide/);
    }
    expect(await getBalance(user)).toBe(1_000);
  });

  it("requêtes simultanées : jamais de solde négatif ni de jetons dépensés deux fois", async () => {
    const user = await createTestUser(1_000);
    // 25 mises de 100 lancées en même temps sur un solde de 1 000.
    const results = await Promise.allSettled(Array.from({ length: 25 }, () => move(user, -100)));

    const ok = results.filter((r) => r.status === "fulfilled").length;
    const refused = results.filter((r) => r.status === "rejected" && r.reason instanceof InsufficientFundsError).length;
    expect(ok).toBe(10);
    expect(refused).toBe(15);
    expect(await getBalance(user)).toBe(0);
    // Le journal reste cohérent avec le solde.
    expect(await ledgerSum(user)).toBe(-1_000);
  });

  it("crédits et débits concurrents : le solde final égale la somme du journal", async () => {
    const user = await createTestUser(500);
    const ops = Array.from({ length: 40 }, (_, i) => (i % 2 === 0 ? -50 : 30));
    await Promise.allSettled(ops.map((a) => move(user, a)));
    expect(await getBalance(user)).toBe(500 + (await ledgerSum(user)));
    expect(await getBalance(user)).toBeGreaterThanOrEqual(0);
  });
});

describe("bonus de bienvenue", () => {
  it(`crédite ${ECONOMY.signupBonus} jetons une seule fois`, async () => {
    const user = await createTestUser();
    expect(await grantSignupBonus(user)).toBe(true);
    expect(await grantSignupBonus(user)).toBe(false);
    expect(await ensureSignupBonus(user)).toBe(false);
    expect(await getBalance(user)).toBe(ECONOMY.signupBonus);
  });

  it("reste unique même avec 10 appels simultanés", async () => {
    const user = await createTestUser();
    const results = await Promise.all(Array.from({ length: 10 }, () => grantSignupBonus(user)));
    expect(results.filter(Boolean)).toHaveLength(1);
    expect(await getBalance(user)).toBe(ECONOMY.signupBonus);
    expect(await getDb().walletTransaction.count({ where: { userId: user, type: "SIGNUP_BONUS" } })).toBe(1);
  });
});

describe("bonus quotidien", () => {
  const day1 = new Date("2026-11-10T09:00:00Z"); // 10:00 à Paris
  const sameDayLater = new Date("2026-11-10T22:30:00Z"); // 23:30 à Paris, même jour
  const nextDay = new Date("2026-11-10T23:05:00Z"); // 00:05 le 11 à Paris

  it("une fois par jour calendaire (heure de Paris)", async () => {
    const user = await createTestUser(0);

    const first = await claimDailyBonus(user, day1);
    expect(first.balance).toBe(ECONOMY.dailyBonus);
    expect(first.nextAt).toBe("2026-11-10T23:00:00.000Z");

    await expect(claimDailyBonus(user, sameDayLater)).rejects.toMatchObject({ code: "DAILY_BONUS_ALREADY_CLAIMED" });

    const second = await claimDailyBonus(user, nextDay);
    expect(second.balance).toBe(2 * ECONOMY.dailyBonus);
  });

  it("10 réclamations simultanées : une seule est créditée", async () => {
    const user = await createTestUser(0);
    const results = await Promise.allSettled(Array.from({ length: 10 }, () => claimDailyBonus(user, day1)));
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    for (const r of results) {
      if (r.status === "rejected") expect((r.reason as AppError).code).toBe("DAILY_BONUS_ALREADY_CLAIMED");
    }
    expect(await getBalance(user)).toBe(ECONOMY.dailyBonus);
  });

  it("calcule la disponibilité", () => {
    expect(getDailyBonusStatus(null, day1).available).toBe(true);
    const claimed = getDailyBonusStatus(day1, sameDayLater);
    expect(claimed.available).toBe(false);
    expect(claimed.nextAt).toBe("2026-11-10T23:00:00.000Z");
    expect(getDailyBonusStatus(day1, nextDay).available).toBe(true);
  });
});

describe("historique", () => {
  it("pagine du plus récent au plus ancien", async () => {
    const user = await createTestUser(10_000);
    for (let i = 1; i <= 7; i++) await move(user, -i);

    const page1 = await listTransactions(user, { limit: 3 });
    expect(page1.items.map((t) => t.amount)).toEqual([-7, -6, -5]);
    expect(page1.nextCursor).not.toBeNull();

    const page2 = await listTransactions(user, { limit: 3, cursor: page1.nextCursor! });
    expect(page2.items.map((t) => t.amount)).toEqual([-4, -3, -2]);

    const page3 = await listTransactions(user, { limit: 3, cursor: page2.nextCursor! });
    expect(page3.items.map((t) => t.amount)).toEqual([-1]);
    expect(page3.nextCursor).toBeNull();
  });

  it("ne montre que les transactions du joueur", async () => {
    const a = await createTestUser(1_000);
    const b = await createTestUser(1_000);
    await move(a, -10);
    await move(b, -20);
    const list = await listTransactions(a);
    expect(list.items).toHaveLength(1);
    expect(list.items[0]!.amount).toBe(-10);
  });
});
