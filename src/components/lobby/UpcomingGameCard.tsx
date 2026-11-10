import { Badge } from "@/components/ui";
import type { UpcomingGame } from "@/games/upcoming";

export function UpcomingGameCard({ game }: { game: UpcomingGame }) {
  return (
    <div
      aria-disabled="true"
      className="surface relative flex flex-col overflow-hidden rounded-2xl opacity-80 saturate-[0.7]"
    >
      <div
        className="relative flex aspect-[16/10] items-center justify-center overflow-hidden"
        style={{ backgroundImage: `radial-gradient(ellipse at 50% 35%, ${game.from}, ${game.to} 75%)` }}
      >
        <span className="font-display text-7xl font-bold text-white/15 sm:text-8xl" aria-hidden="true">
          {game.glyph}
        </span>
        <div className="absolute inset-0 bg-[repeating-linear-gradient(135deg,transparent_0_14px,rgb(255_255_255/0.025)_14px_28px)]" />
        <span className="absolute flex size-11 items-center justify-center rounded-full border border-white/15 bg-ink-950/70 backdrop-blur">
          <svg viewBox="0 0 24 24" className="size-5 text-text-soft" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
            <rect x="5" y="11" width="14" height="10" rx="2" />
            <path d="M8 11V7a4 4 0 0 1 8 0v4" />
          </svg>
        </span>
        <div className="absolute top-3 left-3">
          <Badge tone="cyan" className="bg-ink-950/60 backdrop-blur">
            Bientôt disponible
          </Badge>
        </div>
      </div>
      <div className="flex flex-col gap-1 p-5">
        <h3 className="font-display text-xl font-bold tracking-wide text-text-soft">{game.name}</h3>
        <p className="text-sm text-faint">{game.tagline}</p>
      </div>
    </div>
  );
}
