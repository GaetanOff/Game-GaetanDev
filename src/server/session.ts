import "server-only";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { type AvatarId, getAvatar } from "@/lib/avatars";
import { getAuth } from "./auth";
import { getDb } from "./db";
import { type DailyBonusStatus, ensureSignupBonus, getDailyBonusStatus } from "./wallet/wallet";

/** Vue « sûre » de l'utilisateur connecté, transmissible aux composants client. */
export type CurrentUser = {
  id: string;
  email: string;
  username: string;
  displayUsername: string;
  avatar: AvatarId;
  balance: number;
  dailyBonus: DailyBonusStatus;
};

const USER_SELECT = {
  id: true,
  email: true,
  username: true,
  displayUsername: true,
  name: true,
  image: true,
  balance: true,
  lastDailyBonusAt: true,
} as const;

/**
 * Lit la session (cookie → table session) puis l'utilisateur. Mémoïsé pour la
 * durée d'une requête : plusieurs composants peuvent l'appeler sans surcoût.
 */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  // `headers()` d'abord : il signale à Next que la page est dynamique, avant
  // toute lecture des variables d'environnement (absentes au moment du build Docker).
  const requestHeaders = await headers();
  const session = await getAuth().api.getSession({ headers: requestHeaders });
  if (!session) return null;

  const db = getDb();
  let user = await db.user.findUnique({ where: { id: session.user.id }, select: USER_SELECT });
  if (!user) return null;

  // Filet de sécurité : si le bonus de bienvenue n'a pas pu être crédité à
  // l'inscription (incident), on le rattrape. Requête faite seulement à 0 jeton.
  if (user.balance === 0 && (await ensureSignupBonus(user.id))) {
    user = (await db.user.findUnique({ where: { id: user.id }, select: USER_SELECT })) ?? user;
  }

  const username = user.username ?? user.name;
  return {
    id: user.id,
    email: user.email,
    username,
    displayUsername: user.displayUsername ?? username,
    avatar: getAvatar(user.image).id as AvatarId,
    balance: user.balance,
    dailyBonus: getDailyBonusStatus(user.lastDailyBonusAt),
  };
});

/** Pour les pages protégées : redirige vers la connexion si besoin. */
export async function requireUser(returnTo?: string): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) {
    redirect(returnTo ? `/connexion?retour=${encodeURIComponent(returnTo)}` : "/connexion");
  }
  return user;
}
