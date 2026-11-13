import { z } from "zod";
import { cn } from "@/lib/cn";
import { formatTokens } from "@/lib/format";
import type { GameSummaryProps } from "../sdk/module";
import { colorOf, getBet } from "./engine/bets";

/** Format du résumé produit par le moteur, revalidé à la lecture. */
const summarySchema = z.object({
  result: z.number().int().min(0).max(36),
  bets: z.array(z.object({ id: z.string(), amount: z.number(), payout: z.number() })),
});

const BG = { green: "bg-[#0f7a4f]", red: "bg-[#b3122e]", black: "bg-[#15161d] ring-1 ring-white/20" } as const;

/** Détail d'un lancer de roulette dans « Mes parties ». */
export function RouletteSummary({ summary }: GameSummaryProps) {
  const parsed = summarySchema.safeParse(summary);
  if (!parsed.success) return null;
  const { result, bets } = parsed.data;
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-2">
        <span className="w-20 shrink-0 text-xs text-muted">Numéro</span>
        <span className={cn("inline-flex size-7 items-center justify-center rounded-full text-xs font-bold text-white", BG[colorOf(result)])}>
          {result}
        </span>
      </div>
      <ul className="flex flex-col gap-1">
        {bets.map((b) => (
          <li key={b.id} className="flex items-center gap-2 text-xs">
            <span className="w-20 shrink-0 text-muted">Mise</span>
            <span className="min-w-0 flex-1 truncate text-text-soft">{getBet(b.id)?.label ?? b.id}</span>
            <span className="text-faint tabular">{formatTokens(b.amount)}</span>
            <span className={cn("w-16 text-right font-bold tabular", b.payout > 0 ? "text-success" : "text-faint")}>
              {b.payout > 0 ? `+${formatTokens(b.payout - b.amount)}` : "—"}
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
