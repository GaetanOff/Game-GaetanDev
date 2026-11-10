-- Suppression de la fonction « joueurs en ligne » : la date de dernière activité n'est plus collectée.
DROP INDEX IF EXISTS "user_lastSeenAt_idx";
ALTER TABLE "user" DROP COLUMN IF EXISTS "lastSeenAt";
