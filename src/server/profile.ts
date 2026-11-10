import "server-only";
import type { ProfileInput } from "@/lib/validation/profile";
import { getDb } from "./db";

export type UpdateProfileResult = { ok: true } | { ok: false; reason: "USERNAME_TAKEN" };

function isUniqueViolation(error: unknown): boolean {
  return typeof error === "object" && error !== null && "code" in error && (error as { code: unknown }).code === "P2002";
}

/**
 * Met à jour le profil public. L'entrée doit déjà être validée (`profileSchema`).
 * L'unicité du pseudo est garantie par l'index unique en base (pas de course
 * possible entre « vérifier » et « écrire »).
 */
export async function updateProfile(userId: string, input: ProfileInput): Promise<UpdateProfileResult> {
  try {
    await getDb().user.update({
      where: { id: userId },
      data: {
        username: input.username.toLowerCase(),
        displayUsername: input.username,
        name: input.username,
        image: input.avatar,
      },
    });
    return { ok: true };
  } catch (error) {
    if (isUniqueViolation(error)) return { ok: false, reason: "USERNAME_TAKEN" };
    throw error;
  }
}
