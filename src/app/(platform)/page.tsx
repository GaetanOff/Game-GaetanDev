import { CommunityStrip } from "@/components/lobby/CommunityStrip";
import { GameCard } from "@/components/lobby/GameCard";
import { UpcomingGameCard } from "@/components/lobby/UpcomingGameCard";
import { Badge, ButtonLink } from "@/components/ui";
import { TokenAmount } from "@/components/ui/TokenAmount";
import { DailyBonusCard } from "@/components/wallet/DailyBonusCard";
import { ECONOMY } from "@/config/economy";
import { listGames } from "@/games/registry";
import { UPCOMING_GAMES } from "@/games/upcoming";
import { formatTokens } from "@/lib/format";
import { getCurrentUser } from "@/server/session";

function greeting(): string {
  const hour = Number(new Intl.DateTimeFormat("fr-FR", { hour: "numeric", timeZone: ECONOMY.timeZone }).format(new Date()));
  return hour >= 18 || hour < 5 ? "Bonsoir" : "Bonjour";
}

export default async function LobbyPage() {
  const user = await getCurrentUser();
  const games = listGames();

  return (
    <div className="flex flex-col gap-14">
      {/* ─── Bandeau d'accueil ─── */}
      <section className="relative overflow-hidden rounded-3xl border border-white/[0.06] bg-[radial-gradient(ellipse_at_20%_0%,rgb(17_97_73/0.6),rgb(6_34_25/0.92)_50%,rgb(9_10_17)_100%)]">
        <div aria-hidden="true" className="pointer-events-none absolute inset-0">
          <div className="absolute -top-24 left-1/4 h-64 w-[32rem] rounded-full bg-gold-400/15 blur-3xl" />
          <div className="absolute -right-24 -bottom-24 size-80 rounded-full bg-neon-magenta/10 blur-3xl" />
          <div className="absolute inset-0 bg-[radial-gradient(rgb(255_255_255/0.05)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,black,transparent)]" />
        </div>

        <div className="relative grid gap-8 p-6 sm:p-10 lg:grid-cols-[1fr_minmax(0,22rem)] lg:items-center lg:p-12">
          {user ? (
            <>
              <div className="flex flex-col gap-4">
                <Badge tone="cyan" className="self-start">
                  Lobby
                </Badge>
                <h1 className="font-display text-3xl leading-tight font-bold tracking-wide sm:text-5xl">
                  {greeting()}, <span className="text-gold">{user.displayUsername}</span>
                </h1>
                <p className="flex flex-wrap items-center gap-2 text-text-soft sm:text-lg">
                  Ton solde :
                  <TokenAmount value={user.balance} className="text-xl text-gold-200 sm:text-2xl" />
                </p>
                {user.balance === 0 && !user.dailyBonus.available ? (
                  <p className="text-sm text-muted">Plus de jetons ? Ton bonus quotidien revient à minuit.</p>
                ) : null}
              </div>
              <DailyBonusCard {...user.dailyBonus} />
            </>
          ) : (
            <>
              <div className="flex flex-col gap-5">
                <Badge tone="cyan" className="self-start">
                  100 % gratuit · Monnaie virtuelle
                </Badge>
                <h1 className="font-display text-4xl leading-tight font-bold tracking-wide sm:text-6xl">
                  <span className="text-gold">Le frisson du casino.</span>
                  <br />
                  Sans rien miser.
                </h1>
                <p className="max-w-xl text-text-soft sm:text-lg">
                  {formatTokens(ECONOMY.signupBonus)} jetons offerts à l&apos;inscription, {formatTokens(ECONOMY.dailyBonus)} de
                  plus chaque jour. Aucun achat, aucun retrait : juste le jeu.
                </p>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <ButtonLink href="/inscription" size="lg">
                    Créer mon compte
                  </ButtonLink>
                  <ButtonLink href="/connexion" variant="secondary" size="lg">
                    J&apos;ai déjà un compte
                  </ButtonLink>
                </div>
              </div>
              <div className="hidden lg:block">
                <div className="surface ring-gradient flex flex-col gap-3 rounded-2xl p-6">
                  <p className="font-display text-lg font-semibold">Bienvenue à la table</p>
                  <ul className="flex flex-col gap-2.5 text-sm text-text-soft">
                    <li>♠ Blackjack aux règles officielles</li>
                    <li>♦ Classement des meilleurs joueurs</li>
                    <li>♥ Bonus quotidien de {formatTokens(ECONOMY.dailyBonus)} jetons</li>
                    <li>♣ D&apos;autres jeux bientôt</li>
                  </ul>
                </div>
              </div>
            </>
          )}
        </div>
      </section>

      {/* ─── Jeux ─── */}
      <section aria-labelledby="jeux-titre" className="flex flex-col gap-6">
        <div className="flex items-end justify-between gap-4">
          <div>
            <h2 id="jeux-titre" className="font-display text-2xl font-bold tracking-wide sm:text-3xl">
              Les tables
            </h2>
            <p className="mt-1 text-sm text-muted">Choisis ton jeu et prends place.</p>
          </div>
          <span className="text-xs text-faint">
            {games.length} jeu{games.length > 1 ? "x" : ""} · {UPCOMING_GAMES.length} à venir
          </span>
        </div>

        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {games.map((g) => (
            <GameCard key={g.manifest.slug} game={g.manifest} />
          ))}
          {UPCOMING_GAMES.map((g) => (
            <UpcomingGameCard key={g.name} game={g} />
          ))}
        </div>
      </section>

      {/* ─── Communauté ─── */}
      <CommunityStrip meId={user?.id} />
    </div>
  );
}
