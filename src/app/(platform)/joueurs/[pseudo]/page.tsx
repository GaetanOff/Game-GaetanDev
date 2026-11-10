import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { OutcomeBadge, StatCard, WinLossBar } from "@/components/stats/StatsBits";
import { Avatar, Badge, ButtonLink, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { TokenAmount } from "@/components/ui/TokenAmount";
import { cn } from "@/lib/cn";
import { formatLongDate, formatPercent, formatRelative, formatSignedTokens, formatTokens } from "@/lib/format";
import { getPublicProfile } from "@/server/social/profile";
import { getCurrentUser } from "@/server/session";

type Params = { params: Promise<{ pseudo: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const profile = await getPublicProfile(decodeURIComponent((await params).pseudo));
  return profile ? { title: profile.displayUsername } : { title: "Joueur introuvable" };
}

export default async function PlayerPage({ params }: Params) {
  const profile = await getPublicProfile(decodeURIComponent((await params).pseudo));
  if (!profile) notFound();
  const me = await getCurrentUser();
  const isMe = me?.username === profile.username;
  const t = profile.totals;

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8">
      {/* En-tête */}
      <section className="surface ring-gradient relative overflow-hidden rounded-3xl p-6 sm:p-10">
        <div aria-hidden="true" className="pointer-events-none absolute -top-24 -right-24 size-72 rounded-full bg-gold-400/10 blur-3xl" />
        <div className="relative flex flex-col items-center gap-6 text-center sm:flex-row sm:text-left">
          <Avatar avatarId={profile.avatar} size="xl" />
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start">
              <h1 className="truncate font-display text-3xl font-bold tracking-wide sm:text-4xl">{profile.displayUsername}</h1>
              {isMe ? <Badge tone="cyan">C&apos;est toi</Badge> : null}
            </div>
            <p className="text-sm text-muted">
              Membre depuis le {formatLongDate(profile.memberSince)}
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 sm:justify-start">
              <TokenAmount value={profile.balance} className="text-xl text-gold-200" />
              <Link href="/classement" className="text-sm text-muted hover:text-text">
                #{profile.balanceRank} au classement
              </Link>
            </div>
          </div>
          {isMe ? (
            <ButtonLink href="/profil" variant="secondary" size="sm">
              Modifier mon profil
            </ButtonLink>
          ) : null}
        </div>
      </section>

      {/* Chiffres clés */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <StatCard label="Parties jouées" value={formatTokens(t.gamesPlayed)} />
        <StatCard label="Taux de victoire" value={formatPercent(t.winRate)} hint={`${t.wins} victoire${t.wins > 1 ? "s" : ""}`} />
        <StatCard label="Plus gros gain" value={<TokenAmount value={t.biggestWin} className="text-gold-200" />} accent />
        <StatCard
          label="Gains nets"
          value={<span className={t.net > 0 ? "text-success" : t.net < 0 ? "text-[#ff8fa3]" : ""}>{formatSignedTokens(t.net)}</span>}
          hint={`${formatTokens(t.totalWagered)} jetons misés`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_1.2fr]">
        <Card>
          <CardHeader>
            <CardTitle>Bilan</CardTitle>
          </CardHeader>
          <CardContent className="flex flex-col gap-6">
            <WinLossBar wins={t.wins} pushes={t.pushes} losses={t.losses} />
            {profile.byGame.length > 0 ? (
              <ul className="flex flex-col gap-3">
                {profile.byGame.map((g) => (
                  <li key={g.slug} className="flex items-center justify-between gap-3 rounded-xl border border-white/[0.06] bg-ink-950/40 px-4 py-3">
                    <div>
                      <Link href={`/jeux/${g.slug}`} className="font-semibold hover:text-gold-200">
                        {g.gameName}
                      </Link>
                      <p className="text-xs text-muted">
                        {g.gamesPlayed} parties · {formatPercent(g.winRate)} de victoires
                      </p>
                    </div>
                    <span className={cn("text-sm font-bold tabular", g.net > 0 ? "text-success" : g.net < 0 ? "text-[#ff8fa3]" : "text-text-soft")}>
                      {formatSignedTokens(g.net)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted">Aucune partie jouée pour l&apos;instant.</p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Dernières parties</CardTitle>
            {isMe ? (
              <Link href="/historique" className="text-sm text-neon-cyan hover:underline">
                Tout voir
              </Link>
            ) : null}
          </CardHeader>
          <CardContent>
            {profile.recentGames.length === 0 ? (
              <p className="text-sm text-muted">Pas encore de partie terminée.</p>
            ) : (
              <ul className="divide-y divide-white/[0.05]">
                {profile.recentGames.map((g) => (
                  <li key={g.id} className="flex items-center gap-3 py-3">
                    <OutcomeBadge outcome={g.outcome} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">{g.gameName}</p>
                      <p className="text-xs text-faint">
                        {formatRelative(g.finishedAt)} · mise {formatTokens(g.totalBet)}
                      </p>
                    </div>
                    <span className={cn("text-sm font-bold tabular", g.net > 0 ? "text-success" : g.net < 0 ? "text-[#ff8fa3]" : "text-text-soft")}>
                      {formatSignedTokens(g.net)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
