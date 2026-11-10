import { z } from "zod";
import { AVATAR_IDS } from "@/lib/avatars";
import { usernameSchema } from "./account";

export const profileSchema = z.object({
  username: usernameSchema,
  avatar: z.enum(AVATAR_IDS, { error: "Avatar inconnu" }),
});

export type ProfileInput = z.infer<typeof profileSchema>;
