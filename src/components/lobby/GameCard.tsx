import Link from "next/link";
import { Badge } from "@/components/ui";
import type { GameManifest } from "@/games/sdk/manifest";
import { formatTokens } from "@/lib/format";

export function GameCard({ game }: { game: GameManifest }) {
  const { Cover } = game;
  return (
    <Link
      href={`/jeux/${game.slug}`}
      className="group surface relative flex flex-col overflow-hidden rounded-2xl transition-[transform,box-shadow] duration-300 ease-out hover:-translate-y-1.5 hover:shadow-glow-gold focus-visible:-translate-y-1.5"
    >
      <div className="relative aspect-[16/10] overflow-hidden">
        <Cover />
        <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-900 via-transparent to-transparent" />
        {/* Reflet qui balaie la carte au survol */}
        <div className="pointer-events-none absolute inset-0 -translate-x-full bg-[linear-gradient(105deg,transparent_40%,rgb(255_255_255/0.18)_50%,transparent_60%)] transition-transform duration-700 ease-out group-hover:translate-x-full" />
        <div className="absolute top-3 left-3 flex gap-2">
          {game.isNew ? <Badge tone="magenta">Nouveau</Badge> : null}
          <Badge tone="neutral" className="bg-ink-950/60 backdrop-blur">
            {game.category === "cartes" ? "Cartes" : game.category === "table" ? "Table" : "Casino"}
          </Badge>
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div>
          <h3 className="font-display text-xl font-bold tracking-wide text-text transition-colors group-hover:text-gold-200">
            {game.name}
          </h3>
          <p className="mt-1 text-sm text-muted">{game.tagline}</p>
        </div>
        <div className="mt-auto flex items-center justify-between gap-3 pt-2">
          <span className="text-xs text-faint">
            Mise <span className="tabular text-text-soft">{formatTokens(game.minBet)}</span> –{" "}
            <span className="tabular text-text-soft">{formatTokens(game.maxBet)}</span>
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-400/10 px-3.5 py-1.5 text-xs font-bold tracking-wider text-gold-200 uppercase transition-colors group-hover:bg-gold-400 group-hover:text-[#1a1305]">
            Jouer
            <span aria-hidden="true" className="transition-transform group-hover:translate-x-0.5">
              →
            </span>
          </span>
        </div>
      </div>
    </Link>
  );
}
