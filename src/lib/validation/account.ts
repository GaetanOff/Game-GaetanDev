import { z } from "zod";

/**
 * Règles de validation des comptes, partagées entre les formulaires (retour
 * immédiat) et le serveur (seule validation qui fait foi).
 */

export const USERNAME_MIN = 3;
export const USERNAME_MAX = 20;
export const USERNAME_REGEX = /^[a-zA-Z0-9_]+$/;
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 128;

/** Pseudos interdits (usurpation du staff, confusion avec des pages). */
const RESERVED_USERNAMES = new Set([
  "admin",
  "administrateur",
  "moderateur",
  "moderator",
  "support",
  "staff",
  "system",
  "systeme",
  "croupier",
  "dealer",
  "casino",
  "gaetan",
  "gaetandev",
  "root",
  "null",
  "undefined",
]);

export function isUsernameValid(value: string): boolean {
  return (
    value.length >= USERNAME_MIN &&
    value.length <= USERNAME_MAX &&
    USERNAME_REGEX.test(value) &&
    !RESERVED_USERNAMES.has(value.toLowerCase())
  );
}

export const usernameSchema = z
  .string()
  .trim()
  .min(USERNAME_MIN, `Le pseudo doit faire au moins ${USERNAME_MIN} caractères`)
  .max(USERNAME_MAX, `Le pseudo doit faire au plus ${USERNAME_MAX} caractères`)
  .regex(USERNAME_REGEX, "Lettres, chiffres et _ uniquement")
  .refine((v) => !RESERVED_USERNAMES.has(v.toLowerCase()), "Ce pseudo est réservé");

export const emailSchema = z.string().trim().toLowerCase().pipe(z.email("Adresse email invalide"));

export const passwordSchema = z
  .string()
  .min(PASSWORD_MIN, `Au moins ${PASSWORD_MIN} caractères`)
  .max(PASSWORD_MAX, `Au plus ${PASSWORD_MAX} caractères`)
  .refine((v) => /[a-zA-Z]/.test(v) && /\d/.test(v), "Au moins une lettre et un chiffre");

export const signUpSchema = z
  .object({
    username: usernameSchema,
    email: emailSchema,
    password: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Les mots de passe ne correspondent pas",
  });

export const signInSchema = z.object({
  identifier: z.string().trim().min(1, "Email ou pseudo requis"),
  password: z.string().min(1, "Mot de passe requis"),
});

export const forgotPasswordSchema = z.object({ email: emailSchema });

export const resetPasswordSchema = z
  .object({ password: passwordSchema, confirmPassword: z.string() })
  .refine((d) => d.password === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Les mots de passe ne correspondent pas",
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Mot de passe actuel requis"),
    newPassword: passwordSchema,
    confirmPassword: z.string(),
  })
  .refine((d) => d.newPassword === d.confirmPassword, {
    path: ["confirmPassword"],
    message: "Les mots de passe ne correspondent pas",
  });

/** Transforme les erreurs Zod en dictionnaire `champ → premier message`. */
export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".") || "_form";
    if (!(key in out)) out[key] = issue.message;
  }
  return out;
}
