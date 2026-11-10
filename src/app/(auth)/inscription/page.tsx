import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Badge, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import { getCurrentUser } from "@/server/session";
import { SignUpForm } from "./SignUpForm";

export const metadata: Metadata = { title: "Inscription" };

export default async function SignUpPage() {
  if (await getCurrentUser()) redirect("/");

  return (
    <Card glow>
      <CardHeader>
        <Badge tone="gold" className="self-start">
          10 000 jetons offerts
        </Badge>
        <CardTitle className="mt-2">Crée ton compte</CardTitle>
        <CardDescription>Gratuit, sans carte bancaire. Les jetons n&apos;ont aucune valeur réelle.</CardDescription>
      </CardHeader>
      <CardContent>
        <SignUpForm />
        <p className="mt-6 text-center text-sm text-muted">
          Déjà inscrit ?{" "}
          <Link href="/connexion" className="font-semibold text-gold-200 hover:text-gold-50">
            Connecte-toi
          </Link>
        </p>
      </CardContent>
    </Card>
  );
}
