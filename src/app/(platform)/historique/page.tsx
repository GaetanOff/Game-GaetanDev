import type { Metadata } from "next";
import Link from "next/link";
import { OutcomeBadge } from "@/components/stats/StatsBits";
import { ButtonLink, Card } from "@/components/ui";
import { getGame } from "@/games/registry";
import { cn } from "@/lib/cn";
import { formatSignedTokens, formatTokens } from "@/lib/format";
import { requireUser } from "@/server/session";
import { isOwnSessionCursor, listGameHistory } from "@/server/social/history";

export const metadata: Metadata = { title: "Mes parties" };

const dateFormat = new Intl.DateTimeFormat("fr-FR", {
  timeZone: "Europe/Paris",
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

export default async function HistoryPage({ searchParams }: { searchParams: Promise<{ avant?: string }> }) {
  const user = await requireUser("/historique");
  const { avant } = await searchParams;
  // Curseur d'URL : seulement s'il désigne une partie du joueur.
  const cursor = avant && (await isOwnSessionCursor(user.id, avant)) ? avant : null;
  const { items, nextCursor } = await listGameHistory(user.id, { cursor, limit: 15 });

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-wide sm:text-4xl">Mes parties</h1>
          <p className="mt-1 text-sm text-muted">Tes parties terminées, de la plus récente à la plus ancienne.</p>
        </div>
        <Link href={`/joueurs/${user.username}`} className="text-sm text-neon-cyan hover:underline">
          Voir mes statistiques →
        </Link>
      </div>

      {items.length === 0 ? (
        <Card className="flex flex-col items-center gap-4 p-10 text-center">
          <p className="text-sm text-muted">{cursor ? "Plus aucune partie plus ancienne." : "Tu n'as pas encore terminé de partie."}</p>
          <ButtonLink href="/">Aller au lobby</ButtonLink>
        </Card>
      ) : (
        <ul className="flex flex-col gap-3">
          {items.map((g) => {
            const game = getGame(g.slug);
            const Summary = game?.Summary;
            return (
              <li key={g.id}>
                <details className="surface group rounded-2xl open:ring-1 open:ring-white/10">
                  <summary className="flex cursor-pointer list-none items-center gap-3 p-4 sm:gap-4 sm:px-6 [&::-webkit-details-marker]:hidden">
                    <OutcomeBadge outcome={g.outcome} />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">{game?.manifest.name ?? g.slug}</p>
                      <p className="text-xs text-faint">
                        <time dateTime={g.finishedAt}>{dateFormat.format(new Date(g.finishedAt))}</time> · mise{" "}
                        {formatTokens(g.totalBet)}
                      </p>
                    </div>
                    <span
                      className={cn(
                        "text-sm font-bold tabular sm:text-base",
                        g.net > 0 ? "text-success" : g.net < 0 ? "text-[#ff8fa3]" : "text-text-soft",
                      )}
                    >
                      {formatSignedTokens(g.net)}
                    </span>
                    {Summary ? (
                      <span aria-hidden="true" className="text-faint transition-transform group-open:rotate-180">
                        ▾
                      </span>
                    ) : null}
                  </summary>
                  {Summary && g.summary !== null ? (
                    <div className="border-t border-white/[0.06] px-4 py-4 sm:px-6">
                      <Summary summary={g.summary} />
                    </div>
                  ) : null}
                </details>
              </li>
            );
          })}
        </ul>
      )}

      <div className="flex justify-center gap-3">
        {cursor ? (
          <ButtonLink href="/historique" variant="ghost">
            ← Plus récentes
          </ButtonLink>
        ) : null}
        {nextCursor ? (
          <ButtonLink href={`/historique?avant=${nextCursor}`} variant="secondary">
            Parties plus anciennes →
          </ButtonLink>
        ) : null}
      </div>
    </div>
  );
}
