import "server-only";
import { betterAuth } from "better-auth";
import { prismaAdapter } from "better-auth/adapters/prisma";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { nextCookies } from "better-auth/next-js";
import { username } from "better-auth/plugins/username";
import { randomAvatarId } from "@/lib/avatars";
import { isUsernameValid, PASSWORD_MAX, PASSWORD_MIN, USERNAME_MAX, USERNAME_MIN } from "@/lib/validation/account";
import { getDb } from "./db";
import { sendPasswordResetEmail } from "./email";
import { env } from "./env";
import { grantSignupBonus } from "./wallet/wallet";

const MINUTE = 60;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

function createAuth() {
  const e = env();

  return betterAuth({
    appName: "Gaetan Casino",
    baseURL: e.APP_URL,
    secret: e.BETTER_AUTH_SECRET,
    trustedOrigins: [e.APP_URL],
    database: prismaAdapter(getDb(), { provider: "postgresql" }),

    emailAndPassword: {
      enabled: true,
      minPasswordLength: PASSWORD_MIN,
      maxPasswordLength: PASSWORD_MAX,
      autoSignIn: true,
      resetPasswordTokenExpiresIn: HOUR,
      // Après un reset, toutes les sessions ouvertes (ex. appareil volé) sont fermées.
      revokeSessionsOnPasswordReset: true,
      sendResetPassword: async ({ user, url }) => {
        const u = user as typeof user & { displayUsername?: string | null };
        await sendPasswordResetEmail({ to: user.email, username: u.displayUsername ?? user.name, url });
      },
    },

    session: {
      expiresIn: 30 * DAY,
      updateAge: DAY,
    },

    // Limitation des requêtes, stockée en base pour survivre aux redémarrages.
    rateLimit: {
      enabled: true,
      storage: "database",
      window: MINUTE,
      max: 100,
      customRules: {
        "/sign-in/email": { window: 5 * MINUTE, max: 10 },
        "/sign-in/username": { window: 5 * MINUTE, max: 10 },
        "/sign-up/email": { window: HOUR, max: 5 },
        "/request-password-reset": { window: 15 * MINUTE, max: 3 },
        "/reset-password": { window: 15 * MINUTE, max: 10 },
        "/change-password": { window: 15 * MINUTE, max: 5 },
        "/get-session": false,
      },
    },

    advanced: {
      // En prod, Caddy remplace X-Forwarded-For par l'IP réelle du client.
      ipAddress: { ipAddressHeaders: ["x-forwarded-for"] },
      useSecureCookies: e.APP_URL.startsWith("https://"),
    },

    // Le profil (pseudo, avatar) passe par nos propres actions serveur, mieux
    // contrôlées. On ferme donc les routes génériques de modification.
    disabledPaths: ["/update-user", "/delete-user", "/change-email"],

    plugins: [
      username({
        minUsernameLength: USERNAME_MIN,
        maxUsernameLength: USERNAME_MAX,
        usernameValidator: isUsernameValid,
      }),
      nextCookies(), // doit rester le dernier plugin
    ],

    hooks: {
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.path !== "/sign-up/email") return;
        const body = (ctx.body ?? {}) as Record<string, unknown>;
        if (typeof body.username !== "string" || !isUsernameValid(body.username.trim())) {
          throw new APIError("BAD_REQUEST", { message: "Pseudo invalide", code: "INVALID_USERNAME" });
        }
      }),
    },

    databaseHooks: {
      user: {
        create: {
          // L'avatar est toujours choisi par le serveur : on ignore toute valeur
          // `image` envoyée dans la requête d'inscription.
          before: async (user) => ({ data: { ...user, image: randomAvatarId() } }),
          // 10 000 jetons de bienvenue (idempotent ; rattrapé par getCurrentUser si besoin).
          after: async (user) => {
            await grantSignupBonus(user.id);
          },
        },
      },
    },
  });
}

export type Auth = ReturnType<typeof createAuth>;

let instance: Auth | undefined;

/** Instance Better Auth, créée au premier appel (pas au build). */
export function getAuth(): Auth {
  instance ??= createAuth();
  return instance;
}
