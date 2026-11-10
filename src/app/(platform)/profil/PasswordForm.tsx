"use client";

import { type FormEvent, useState } from "react";
import { FormAlert } from "@/components/auth/FormAlert";
import { PasswordField } from "@/components/auth/PasswordField";
import { Button } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { authClient, authErrorMessage } from "@/lib/auth-client";
import { changePasswordSchema, fieldErrors, PASSWORD_MIN } from "@/lib/validation/account";

export function PasswordForm() {
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = event.currentTarget;
    const parsed = changePasswordSchema.safeParse(Object.fromEntries(new FormData(form)));
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setFormError(null);
    setPending(true);
    const { error } = await authClient.changePassword({
      currentPassword: parsed.data.currentPassword,
      newPassword: parsed.data.newPassword,
      revokeOtherSessions: true,
    });
    setPending(false);
    if (error) {
      if (error.code === "INVALID_PASSWORD") setErrors({ currentPassword: authErrorMessage(error) });
      else setFormError(authErrorMessage(error));
      return;
    }
    form.reset();
    toast.success("Mot de passe modifié", "Tes autres appareils ont été déconnectés.");
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      <PasswordField
        label="Mot de passe actuel"
        name="currentPassword"
        autoComplete="current-password"
        required
        error={errors.currentPassword}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <PasswordField
          label="Nouveau mot de passe"
          name="newPassword"
          autoComplete="new-password"
          required
          hint={`${PASSWORD_MIN}+ caractères, lettre et chiffre`}
          error={errors.newPassword}
        />
        <PasswordField
          label="Confirmation"
          name="confirmPassword"
          autoComplete="new-password"
          required
          error={errors.confirmPassword}
        />
      </div>
      <Button type="submit" variant="secondary" loading={pending} className="self-start">
        Changer le mot de passe
      </Button>
    </form>
  );
}
