"use client";

import { usernameClient } from "better-auth/client/plugins";
import { createAuthClient } from "better-auth/react";

/** Client Better Auth (même origine : pas besoin de baseURL). */
export const authClient = createAuthClient({
  plugins: [usernameClient()],
});

const MESSAGES: Record<string, string> = {
  INVALID_EMAIL_OR_PASSWORD: "Identifiants incorrects.",
  INVALID_USERNAME_OR_PASSWORD: "Identifiants incorrects.",
  USER_ALREADY_EXISTS: "Un compte existe déjà avec cet email.",
  USER_ALREADY_EXISTS_USE_ANOTHER_EMAIL: "Un compte existe déjà avec cet email.",
  USERNAME_IS_ALREADY_TAKEN: "Ce pseudo est déjà pris.",
  INVALID_USERNAME: "Pseudo invalide.",
  USERNAME_TOO_SHORT: "Pseudo trop court.",
  USERNAME_TOO_LONG: "Pseudo trop long.",
  PASSWORD_TOO_SHORT: "Mot de passe trop court.",
  PASSWORD_TOO_LONG: "Mot de passe trop long.",
  INVALID_PASSWORD: "Mot de passe actuel incorrect.",
  INVALID_TOKEN: "Ce lien n'est plus valide. Fais une nouvelle demande.",
  TOKEN_EXPIRED: "Ce lien a expiré. Fais une nouvelle demande.",
  INVALID_EMAIL: "Adresse email invalide.",
};

/** Traduit une erreur Better Auth en message affichable. */
export function authErrorMessage(error: { code?: string; status?: number; message?: string } | null | undefined): string {
  if (!error) return "Une erreur inattendue est survenue.";
  if (error.status === 429) return "Trop de tentatives. Réessaie dans quelques minutes.";
  if (error.code && MESSAGES[error.code]) return MESSAGES[error.code]!;
  return "Une erreur inattendue est survenue. Réessaie.";
}
