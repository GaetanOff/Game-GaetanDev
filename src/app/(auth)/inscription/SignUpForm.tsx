"use client";

import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { FormAlert } from "@/components/auth/FormAlert";
import { PasswordField } from "@/components/auth/PasswordField";
import { Button, Field } from "@/components/ui";
import { useToast } from "@/components/ui/Toast";
import { authClient, authErrorMessage } from "@/lib/auth-client";
import { fieldErrors, PASSWORD_MIN, signUpSchema, USERNAME_MAX, USERNAME_MIN } from "@/lib/validation/account";

export function SignUpForm() {
  const router = useRouter();
  const toast = useToast();
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const parsed = signUpSchema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setFormError(null);
    setPending(true);

    const { username, email, password } = parsed.data;
    const { error } = await authClient.signUp.email({
      email,
      password,
      name: username,
      username,
      displayUsername: username,
    });

    if (error) {
      const message = authErrorMessage(error);
      if (error.code === "USERNAME_IS_ALREADY_TAKEN" || error.code === "INVALID_USERNAME") setErrors({ username: message });
      else if (error.code?.startsWith("USER_ALREADY_EXISTS")) setErrors({ email: message });
      else setFormError(message);
      setPending(false);
      return;
    }
    toast.show({ tone: "gold", title: `Bienvenue ${username} !`, description: "Ton compte est prêt." });
    router.replace("/");
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      <Field
        label="Pseudo"
        name="username"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        maxLength={USERNAME_MAX}
        required
        hint={`${USERNAME_MIN} à ${USERNAME_MAX} caractères : lettres, chiffres et _`}
        error={errors.username}
      />
      <Field label="Email" name="email" type="email" autoComplete="email" required error={errors.email} />
      <PasswordField
        label="Mot de passe"
        name="password"
        autoComplete="new-password"
        required
        hint={`Au moins ${PASSWORD_MIN} caractères, dont une lettre et un chiffre`}
        error={errors.password}
      />
      <PasswordField
        label="Confirmation du mot de passe"
        name="confirmPassword"
        autoComplete="new-password"
        required
        error={errors.confirmPassword}
      />
      <Button type="submit" size="lg" fullWidth loading={pending}>
        Créer mon compte
      </Button>
    </form>
  );
}
