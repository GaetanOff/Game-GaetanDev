"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { FormAlert } from "@/components/auth/FormAlert";
import { PasswordField } from "@/components/auth/PasswordField";
import { Button, Field } from "@/components/ui";
import { authClient, authErrorMessage } from "@/lib/auth-client";
import { fieldErrors, signInSchema } from "@/lib/validation/account";

export function SignInForm({ redirectTo }: { redirectTo: string }) {
  const router = useRouter();
  const [pending, setPending] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const data = Object.fromEntries(new FormData(event.currentTarget));
    const parsed = signInSchema.safeParse(data);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      return;
    }
    setErrors({});
    setFormError(null);
    setPending(true);

    const { identifier, password } = parsed.data;
    const { error } = identifier.includes("@")
      ? await authClient.signIn.email({ email: identifier.toLowerCase(), password, rememberMe: true })
      : await authClient.signIn.username({ username: identifier, password, rememberMe: true });

    if (error) {
      setFormError(authErrorMessage(error));
      setPending(false);
      return;
    }
    router.replace(redirectTo);
    router.refresh();
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      {formError ? <FormAlert>{formError}</FormAlert> : null}
      <Field
        label="Email ou pseudo"
        name="identifier"
        autoComplete="username"
        autoCapitalize="none"
        spellCheck={false}
        required
        error={errors.identifier}
      />
      <div className="flex flex-col gap-2">
        <PasswordField label="Mot de passe" name="password" autoComplete="current-password" required error={errors.password} />
        <Link href="/mot-de-passe-oublie" className="self-end text-[13px] text-muted transition-colors hover:text-neon-cyan">
          Mot de passe oublié ?
        </Link>
      </div>
      <Button type="submit" size="lg" fullWidth loading={pending}>
        Se connecter
      </Button>
    </form>
  );
}
