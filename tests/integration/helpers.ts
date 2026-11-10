import { randomUUID } from "node:crypto";
import { getDb } from "@/server/db";

/** Vide toutes les tables de la plateforme (base de test uniquement). */
export async function resetDatabase() {
  await getDb().$executeRawUnsafe(
    `TRUNCATE "game_action", "game_session", "wallet_transaction", "user_game_stats", "session", "account", "verification", "rate_limit", "user" RESTART IDENTITY CASCADE`,
  );
}

let counter = 0;

/** Crée un joueur directement en base, avec un solde initial optionnel. */
export async function createTestUser(balance = 0) {
  counter += 1;
  const id = randomUUID();
  const name = `joueur_${counter}_${id.slice(0, 6)}`;
  await getDb().user.create({
    data: { id, email: `${name}@example.test`, name, username: name, displayUsername: name, balance },
  });
  return id;
}

export async function getBalance(userId: string) {
  const u = await getDb().user.findUniqueOrThrow({ where: { id: userId }, select: { balance: true } });
  return u.balance;
}

/** Somme des mouvements du journal d'un joueur. */
export async function ledgerSum(userId: string) {
  const r = await getDb().walletTransaction.aggregate({ where: { userId }, _sum: { amount: true } });
  return r._sum.amount ?? 0;
}
