import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import { safeRedirectPath } from "@/lib/redirect";
import { getCurrentUser } from "@/server/session";
import { SignInForm } from "./SignInForm";

export const metadata: Metadata = { title: "Connexion" };

export default async function SignInPage({ searchParams }: { searchParams: Promise<{ retour?: string }> }) {
  const { retour } = await searchParams;
  const redirectTo = safeRedirectPath(retour);
  if (await getCurrentUser()) redirect(redirectTo);

  return (
    <Card glow>
      <CardHeader>
        <CardTitle>Bon retour parmi nous</CardTitle>
        <CardDescription>Connecte-toi pour retrouver tes jetons et ta place au classement.</CardDescription>
      </CardHeader>
      <CardContent>
        <SignInForm redirectTo={redirectTo} />
        <p className="mt-6 text-center text-sm text-muted">
          Pas encore de compte ?{" "}
          <Link href="/inscription" className="font-semibold text-gold-200 hover:text-gold-50">
            Inscris-toi et reçois 10 000 jetons
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
