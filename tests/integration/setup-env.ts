import "dotenv/config";

// Avant tout import du code applicatif : on pointe vers la base de test.
const testUrl = process.env.DATABASE_URL_TEST;
if (!testUrl) throw new Error("DATABASE_URL_TEST manquant (voir .env.example)");
process.env.DATABASE_URL = testUrl;
