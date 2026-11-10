import "dotenv/config";
import { execSync } from "node:child_process";

/** Applique les migrations sur la base de test avant la suite. */
export default function setup() {
  const testUrl = process.env.DATABASE_URL_TEST;
  if (!testUrl) throw new Error("DATABASE_URL_TEST manquant (voir .env.example)");
  if (!/localhost|127\.0\.0\.1/.test(testUrl)) {
    throw new Error("Par sécurité, les tests d'intégration ne tournent que sur une base locale.");
  }
  execSync("npx prisma migrate deploy", {
    stdio: "inherit",
    env: { ...process.env, DATABASE_URL: testUrl },
  });
}
