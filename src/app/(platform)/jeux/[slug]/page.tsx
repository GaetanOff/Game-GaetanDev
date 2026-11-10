import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Badge, ButtonLink, Card, CardContent, CardHeader, CardTitle } from "@/components/ui";
import { getGame } from "@/games/registry";
import { formatTokens } from "@/lib/format";
import { getActiveGame } from "@/server/games/runner";
import { getCurrentUser } from "@/server/session";

type Params = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const game = getGame((await params).slug);
  return game ? { title: game.manifest.name, description: game.manifest.description } : {};
}

/**
 * Page générique d'un jeu : la plateforme fournit le cadre (fil d'Ariane,
 * règles, bornes de mise, reprise de la partie en cours) et le module fournit
 * la table. Aucune page à écrire pour un nouveau jeu.
 */
export default async function GamePage({ params }: Params) {
  const { slug } = await params;
  const game = getGame(slug);
  if (!game) notFound();
  const { manifest, Table } = game;

  const user = await getCurrentUser();
  const initialGame = user ? await getActiveGame(user.id, slug) : null;

  return (
    <div className="flex flex-col gap-6">
      <nav aria-label="Fil d'Ariane" className="text-sm text-muted">
        <Link href="/" className="hover:text-text">
          Lobby
        </Link>{" "}
        <span aria-hidden="true">/</span> <span className="text-text-soft">{manifest.name}</span>
      </nav>

      <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
        {user ? (
          <Table
            slug={slug}
            minBet={manifest.minBet}
            maxBet={manifest.maxBet}
            initialGame={initialGame}
            initialBalance={user.balance}
          />
        ) : (
          <section className="relative flex min-h-[28rem] items-center justify-center overflow-hidden rounded-[3rem] border border-gold-400/25 bg-[radial-gradient(ellipse_at_50%_20%,#18916a,#0e4f3b_45%,#062219)] p-8 text-center">
            <div className="flex flex-col items-center gap-4">
              <Badge tone="gold">10 000 jetons offerts</Badge>
              <p className="font-display text-2xl font-bold sm:text-3xl">Prends place à la table</p>
              <p className="max-w-sm text-sm text-text-soft">Crée un compte gratuit pour jouer. Aucun argent réel, jamais.</p>
              <div className="flex flex-col gap-3 sm:flex-row">
                <ButtonLink href="/inscription" size="lg">
                  Créer mon compte
                </ButtonLink>
                <ButtonLink href={`/connexion?retour=/jeux/${slug}`} variant="secondary" size="lg">
                  Me connecter
                </ButtonLink>
              </div>
            </div>
          </section>
        )}

        <Card className="self-start">
          <CardHeader>
            <CardTitle>{manifest.name}</CardTitle>
            <p className="text-sm text-muted">{manifest.description}</p>
          </CardHeader>
          <CardContent className="flex flex-col gap-4">
            <p className="text-sm text-text-soft">
              Mise : <span className="tabular text-gold-200">{formatTokens(manifest.minBet)}</span> à{" "}
              <span className="tabular text-gold-200">{formatTokens(manifest.maxBet)}</span> jetons
            </p>
            <ul className="flex flex-col gap-2 text-sm text-text-soft">
              {manifest.rules.map((rule) => (
                <li key={rule} className="flex gap-2">
                  <span className="text-gold-400" aria-hidden="true">
                    ◆
                  </span>
                  {rule}
                </li>
              ))}
            </ul>
            <p className="text-xs text-faint">
              Raccourcis : <kbd>T</kbd> tirer · <kbd>R</kbd> rester · <kbd>D</kbd> doubler · <kbd>S</kbd> séparer ·{" "}
              <kbd>Entrée</kbd> distribuer.
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
