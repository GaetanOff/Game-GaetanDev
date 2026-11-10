import type { Metadata } from "next";
import Link from "next/link";
import { FormAlert } from "@/components/auth/FormAlert";
import { ButtonLink, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import { ResetPasswordForm } from "./ResetPasswordForm";

export const metadata: Metadata = { title: "Nouveau mot de passe" };

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string; error?: string }>;
}) {
  const { token, error } = await searchParams;
  const invalid = !!error || !token;

  return (
    <Card glow>
      <CardHeader>
        <CardTitle>Nouveau mot de passe</CardTitle>
        <CardDescription>Choisis un mot de passe solide. Tes autres sessions seront déconnectées.</CardDescription>
      </CardHeader>
      <CardContent>
        {invalid ? (
          <div className="flex flex-col gap-5">
            <FormAlert>Ce lien est invalide ou a expiré.</FormAlert>
            <ButtonLink href="/mot-de-passe-oublie" size="lg" fullWidth>
              Refaire une demande
            </ButtonLink>
          </div>
        ) : (
          <ResetPasswordForm token={token} />
        )}
        <p className="mt-6 text-center text-sm text-muted">
          <Link href="/connexion" className="font-semibold text-gold-200 hover:text-gold-50">
            ← Retour à la connexion
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
