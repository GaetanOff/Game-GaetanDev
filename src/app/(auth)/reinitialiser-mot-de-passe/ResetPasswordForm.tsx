"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { FormAlert } from "@/components/auth/FormAlert";
import { PasswordField } from "@/components/auth/PasswordField";
import { Button } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { authClient, authErrorMessage } from "@/lib/auth-client";
import { fieldErrors, PASSWORD_MIN, resetPasswordSchema } from "@/lib/validation/account";

export function ResetPasswordForm({ token }: { token: string }) {
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const parsed = resetPasswordSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setFormError(null);
    setPending(true);
    const { error } = await authClient.resetPassword({ newPassword: parsed.data.password, token });
    if (error) {
      setFormError(authErrorMessage(error));
      setPending(false);
      return;
    }
    toast.success("Mot de passe modifié", "Tu peux te connecter avec ton nouveau mot de passe.");
    router.replace("/connexion");
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      <PasswordField
        label="Nouveau mot de passe"
        name="password"
        autoComplete="new-password"
        required
        hint={`Au moins ${PASSWORD_MIN} caractères, dont une lettre et un chiffre`}
        error={errors.password}
      />
      <PasswordField
        label="Confirmation"
        name="confirmPassword"
        autoComplete="new-password"
        required
        error={errors.confirmPassword}
      />
      <Button type="submit" size="lg" fullWidth loading={pending}>
        Enregistrer
      </Button>
    </form>
  );
}
