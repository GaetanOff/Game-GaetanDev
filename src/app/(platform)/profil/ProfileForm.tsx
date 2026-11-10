"use client";

import { useRouter } from "next/navigation";
import { useActionState, useEffect, useRef, useState } from "react";
import { FormAlert } from "@/components/auth/FormAlert";
import { Avatar, Button, Field } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { AVATARS, type AvatarId } from "@/lib/avatars";
import { cn } from "@/lib/cn";
import { USERNAME_MAX, USERNAME_MIN } from "@/lib/validation/account";
import { type ProfileFormState, updateProfileAction } from "./actions";

const initialState: ProfileFormState = { status: "idle", version: 0 };

export function ProfileForm({ defaultUsername, defaultAvatar }: { defaultUsername: string; defaultAvatar: AvatarId }) {
  const router = useRouter();
  const toast = useToast();
  const [state, formAction, pending] = useActionState(updateProfileAction, initialState);
  // Champs contrôlés : React réinitialise les formulaires après une action,
  // on ne veut pas perdre la saisie quand le serveur renvoie une erreur.
  const [avatar, setAvatar] = useState<AvatarId>(defaultAvatar);
  const [username, setUsername] = useState(defaultUsername);
  const lastVersion = useRef(0);

  useEffect(() => {
    if (state.status === "success" && state.version !== lastVersion.current) {
      lastVersion.current = state.version;
      toast.success("Profil mis à jour");
      router.refresh();
    }
  }, [state, toast, router]);

  return (
    <form action={formAction} className="flex flex-col gap-6">
      {state.status === "error" && state.message ? <FormAlert>{state.message}</FormAlert> : null}

      <fieldset className="flex flex-col gap-3">
        <legend className="mb-3 text-[13px] font-medium tracking-wide text-text-soft">Avatar</legend>
        <div className="grid grid-cols-4 gap-3 sm:grid-cols-8">
          {AVATARS.map((a) => {
            const selected = a.id === avatar;
            return (
              <label
                key={a.id}
                title={a.label}
                className={cn(
                  "group relative flex aspect-square cursor-pointer items-center justify-center rounded-2xl border transition-all duration-200",
                  "has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-neon-cyan",
                  selected
                    ? "border-gold-400/70 bg-gold-400/10 shadow-glow-gold"
                    : "border-white/[0.06] bg-ink-950/40 hover:border-white/20 hover:bg-white/[0.03]",
                )}
              >
                <input
                  type="radio"
                  name="avatar"
                  value={a.id}
                  checked={selected}
                  onChange={() => setAvatar(a.id)}
                  className="sr-only"
                />
                <Avatar avatarId={a.id} size="md" className="transition-transform duration-200 group-hover:scale-105" />
              </label>
            );
          })}
        </div>
        {state.errors?.avatar ? <p className="text-[13px] text-danger">{state.errors.avatar}</p> : null}
      </fieldset>

      <Field
        label="Pseudo"
        name="username"
        value={username}
        onChange={(e) => setUsername(e.target.value)}
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={USERNAME_MAX}
        required
        hint={`${USERNAME_MIN} à ${USERNAME_MAX} caractères : lettres, chiffres et _`}
        error={state.errors?.username}
      />

      <Button type="submit" loading={pending} className="self-start">
        Enregistrer
      </Button>
    </form>
  );
}
