import type { Metadata } from "next";
import { Avatar, Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui";
import { TokenAmount } from "@/components/ui/TokenAmount";
import { requireUser } from "@/server/session";
import { PasswordForm } from "./PasswordForm";
import { ProfileForm } from "./ProfileForm";
import { SessionsCard } from "./SessionsCard";

export const metadata: Metadata = { title: "Mon profil" };

export default async function ProfilePage() {
  const user = await requireUser("/profil");

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-8">
      <div className="flex flex-col items-center gap-4 text-center sm:flex-row sm:text-left">
        <Avatar avatarId={user.avatar} size="xl" />
        <div className="flex flex-col gap-1.5">
          <h1 className="font-display text-3xl font-bold tracking-wide sm:text-4xl">{user.displayUsername}</h1>
          <p className="text-sm text-muted">{user.email}</p>
          <TokenAmount value={user.balance} className="text-lg text-gold-200 sm:self-start" />
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>Profil public</CardTitle>
          <CardDescription>Ton pseudo et ton avatar sont visibles par tous les joueurs.</CardDescription>
        </CardHeader>
        <CardContent>
          <ProfileForm defaultUsername={user.displayUsername} defaultAvatar={user.avatar} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Mot de passe</CardTitle>
          <CardDescription>Après modification, tes autres appareils seront déconnectés.</CardDescription>
        </CardHeader>
        <CardContent>
          <PasswordForm />
        </CardContent>
      </Card>

      <SessionsCard />
    </div>
  );
}
