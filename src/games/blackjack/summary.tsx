import { z } from "zod";
import { cn } from "@/lib/cn";
import { formatTokens } from "@/lib/format";
import type { GameSummaryProps } from "../sdk/module";
import { isCard } from "./engine/cards";

/** Format du résumé produit par le moteur (`summarize`), revalidé à la lecture. */
const summarySchema = z.object({
  dealer: z.object({ cards: z.array(z.custom<string>(isCard)), total: z.number() }),
  hands: z.array(
    z.object({
      cards: z.array(z.custom<string>(isCard)),
      total: z.number(),
      bet: z.number(),
      result: z.enum(["BLACKJACK", "WIN", "PUSH", "LOSS"]).nullable(),
      payout: z.number(),
    }),
  ),
  insurance: z.object({ bet: z.number(), result: z.enum(["WON", "LOST"]).nullable() }).nullable(),
});

const SUIT = { S: "♠", H: "♥", D: "♦", C: "♣" } as const;
const RESULT = { BLACKJACK: "Blackjack", WIN: "Gagnée", PUSH: "Égalité", LOSS: "Perdue" } as const;

function MiniCard({ card }: { card: string }) {
  const suit = card[1] as keyof typeof SUIT;
  const rank = card[0] === "T" ? "10" : card[0] === "J" ? "V" : card[0] === "Q" ? "D" : card[0] === "K" ? "R" : card[0];
  return (
    <span
      className={cn(
        "inline-flex h-7 min-w-6 items-center justify-center rounded-[5px] bg-[#f6f2e9] px-1 text-xs font-bold shadow-sm",
        suit === "H" || suit === "D" ? "text-[#c41e3a]" : "text-[#14151c]",
      )}
    >
      {rank}
      {SUIT[suit]}
    </span>
  );
}

function CardsLine({ label, cards, total, extra }: { label: string; cards: string[]; total: number; extra?: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <span className="w-20 shrink-0 text-xs text-muted">{label}</span>
      <span className="flex flex-wrap gap-1">
        {cards.map((c, i) => (
          <MiniCard key={i} card={c} />
        ))}
      </span>
      <span className={cn("text-xs font-bold tabular", total > 21 ? "text-[#ff8fa3]" : "text-text-soft")}>
        {total > 21 ? `${total} (sauté)` : total}
      </span>
      {extra ? <span className="text-xs text-faint">{extra}</span> : null}
    </div>
  );
}

/** Détail d'une main de blackjack dans l'historique. */
export function BlackjackSummary({ summary }: GameSummaryProps) {
  const parsed = summarySchema.safeParse(summary);
  if (!parsed.success) return null;
  const s = parsed.data;
  return (
    <div className="flex flex-col gap-2">
      <CardsLine label="Croupier" cards={s.dealer.cards} total={s.dealer.total} />
      {s.hands.map((h, i) => (
        <CardsLine
          key={i}
          label={s.hands.length > 1 ? `Main ${i + 1}` : "Ta main"}
          cards={h.cards}
          total={h.total}
          extra={`mise ${formatTokens(h.bet)}${h.result ? ` · ${RESULT[h.result]}` : ""}`}
        />
      ))}
      {s.insurance ? (
        <p className="text-xs text-faint">
          Assurance {formatTokens(s.insurance.bet)} · {s.insurance.result === "WON" ? "gagnée" : "perdue"}
        </p>
      ) : null}
    </div>
  );
}
