/**
 * Données de démonstration pour le développement local : `npm run db:seed`.
 *
 * Comptes créés (mot de passe identique pour tous : voir DEMO_PASSWORD) :
 *   - demo@example.test    / pseudo « Demo »
 *   - croupier_test@example.test / pseudo « Joueur_Test »
 *
 * Ne JAMAIS lancer ce script en production.
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { PrismaPg } from "@prisma/adapter-pg";
import { hashPassword } from "better-auth/crypto";
import { PrismaClient } from "../src/generated/prisma/client";

const DEMO_PASSWORD = "Jeton2026";

const ACCOUNTS = [
  { email: "demo@example.test", username: "Demo", avatar: "crown" },
  { email: "croupier_test@example.test", username: "Joueur_Test", avatar: "star-neon" },
];

async function main() {
  if (process.env.NODE_ENV === "production") throw new Error("Seed interdit en production");
  const db = new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) });
  const passwordHash = await hashPassword(DEMO_PASSWORD);

  for (const a of ACCOUNTS) {
    const existing = await db.user.findUnique({ where: { email: a.email } });
    if (existing) {
      console.log(`= ${a.username} existe déjà`);
      continue;
    }
    const id = randomUUID();
    await db.user.create({
      data: {
        id,
        email: a.email,
        name: a.username,
        username: a.username.toLowerCase(),
        displayUsername: a.username,
        image: a.avatar,
        emailVerified: true,
        accounts: {
          create: { id: randomUUID(), accountId: id, providerId: "credential", password: passwordHash },
        },
      },
    });
    console.log(`+ ${a.username} <${a.email}>`);
  }
  await db.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
