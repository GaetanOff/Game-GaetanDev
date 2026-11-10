"use server";

import { revalidatePath } from "next/cache";
import { fieldErrors } from "@/lib/validation/account";
import { profileSchema } from "@/lib/validation/profile";
import { updateProfile } from "@/server/profile";
import { getRateLimiter } from "@/server/rate-limit";
import { getCurrentUser } from "@/server/session";

export type ProfileFormState = {
  status: "idle" | "success" | "error";
  message?: string;
  errors?: Record<string, string>;
  /** Incrémenté à chaque succès : permet au client de réagir une seule fois. */
  version: number;
};

// Les Server Actions de Next vérifient l'en-tête Origin (protection CSRF native).
export async function updateProfileAction(prev: ProfileFormState, formData: FormData): Promise<ProfileFormState> {
  const user = await getCurrentUser();
  if (!user) return { ...prev, status: "error", message: "Ta session a expiré. Reconnecte-toi." };

  const limit = getRateLimiter("profile-update", { max: 10, windowMs: 60_000 }).consume(user.id);
  if (!limit.ok) return { ...prev, status: "error", message: "Trop de modifications. Réessaie dans un instant." };

  const parsed = profileSchema.safeParse({
    username: formData.get("username"),
    avatar: formData.get("avatar"),
  });
  if (!parsed.success) return { ...prev, status: "error", errors: fieldErrors(parsed.error) };

  const result = await updateProfile(user.id, parsed.data);
  if (!result.ok) return { ...prev, status: "error", errors: { username: "Ce pseudo est déjà pris." } };

  revalidatePath("/", "layout");
  return { status: "success", version: prev.version + 1 };
}
