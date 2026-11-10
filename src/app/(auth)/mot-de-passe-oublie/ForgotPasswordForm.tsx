"use client";

import { type FormEvent, useState } from "react";
import { FormAlert } from "@/components/auth/FormAlert";
import { Button, Field } from "@/components/ui";
import { authClient, authErrorMessage } from "@/lib/auth-client";
import { fieldErrors, forgotPasswordSchema } from "@/lib/validation/account";

export function ForgotPasswordForm() {
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const parsed = forgotPasswordSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setFormError(null);
    setPending(true);
    const { error } = await authClient.requestPasswordReset({
      email: parsed.data.email,
      redirectTo: `${window.location.origin}/reinitialiser-mot-de-passe`,
    });
    setPending(false);
    // Même réponse que l'email existe ou non : on ne révèle pas quels comptes existent.
    if (error && error.status === 429) {
      setFormError(authErrorMessage(error));
      return;
    }
    setSent(true);
  }

  if (sent) {
    return (
      <FormAlert tone="success">
        Si un compte est associé à cette adresse, un email vient d&apos;être envoyé. Pense à vérifier tes indésirables. Le lien
        est valable 1 heure.
      </FormAlert>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      <Field label="Email" name="email" type="email" autoComplete="email" required error={errors.email} />
      <Button type="submit" size="lg" fullWidth loading={pending}>
        Envoyer le lien
      </Button>
    </form>
  );
}
