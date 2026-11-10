import Link from "next/link";
import { ButtonLink, Logo } from "@/components/ui";
import { BalancePill } from "@/components/wallet/BalancePill";
import { getCurrentUser } from "@/server/session";
import { MainNav } from "./MainNav";
import { UserMenu } from "./UserMenu";

export async function SiteHeader() {
  const user = await getCurrentUser();

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.06] bg-ink-900/75 backdrop-blur-xl">
      <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4 sm:px-6 lg:px-8">
        <Link href="/" aria-label="Accueil Gaetan Casino" className="shrink-0 rounded-lg">
          <Logo textClassName="hidden sm:flex" />
        </Link>

        <MainNav authenticated={!!user} />

        <div className="ml-auto flex items-center gap-2 sm:gap-3">
          {user ? (
            <>
              <BalancePill balance={user.balance} bonusAvailable={user.dailyBonus.available} />
              <UserMenu username={user.displayUsername} avatar={user.avatar} profileHref={`/joueurs/${user.username}`} />
            </>
          ) : (
            <>
              <ButtonLink href="/connexion" variant="ghost" size="sm">
                Connexion
              </ButtonLink>
              <ButtonLink href="/inscription" size="sm">
                Inscription
              </ButtonLink>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
