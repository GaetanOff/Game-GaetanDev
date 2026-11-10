-- This is an empty migration.-- Un seul bonus de bienvenue par joueur, garanti par la base (appels simultanés compris).
CREATE UNIQUE INDEX "wallet_transaction_one_signup_bonus"
  ON "wallet_transaction" ("userId")
  WHERE "type" = 'SIGNUP_BONUS';

-- Un mouvement de jetons n'est jamais nul.
ALTER TABLE "wallet_transaction" ADD CONSTRAINT "wallet_transaction_amount_non_zero" CHECK ("amount" <> 0);
ALTER TABLE "wallet_transaction" ADD CONSTRAINT "wallet_transaction_balance_after_non_negative" CHECK ("balanceAfter" >= 0);
