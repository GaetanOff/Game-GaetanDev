"use client";

import { AnimatePresence, motion } from "motion/react";
import { useState, useTransition } from "react";
import { loadMoreTransactionsAction } from "@/app/(platform)/portefeuille/actions";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { ECONOMY } from "@/config/economy";
import { cn } from "@/lib/cn";
import { formatTokens } from "@/lib/format";
import type { TransactionView } from "@/server/wallet/wallet";

const TYPE_META: Record<TransactionView["type"], { label: string; glyph: string; tone: string }> = {
  SIGNUP_BONUS: { label: "Bonus de bienvenue", glyph: "★", tone: "text-gold-200 bg-gold-400/10 border-gold-400/30" },
  DAILY_BONUS: { label: "Bonus quotidien", glyph: "✦", tone: "text-gold-200 bg-gold-400/10 border-gold-400/30" },
  BET: { label: "Mise", glyph: "↓", tone: "text-text-soft bg-white/5 border-white/10" },
  PAYOUT: { label: "Gain", glyph: "↑", tone: "text-success bg-success/10 border-success/30" },
  REFUND: { label: "Remboursement", glyph: "↺", tone: "text-neon-cyan bg-neon-cyan/10 border-neon-cyan/30" },
  ADJUSTMENT: { label: "Ajustement", glyph: "±", tone: "text-neon-magenta bg-neon-magenta/10 border-neon-magenta/30" },
};

// Fuseau fixe : même rendu sur le serveur et dans le navigateur.
const dateFormat = new Intl.DateTimeFormat("fr-FR", {
  timeZone: ECONOMY.timeZone,
  day: "numeric",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
});

type Props = {
  initialItems: TransactionView[];
  initialCursor: string | null;
  gameNames: Record<string, string>;
};

export function TransactionList({ initialItems, initialCursor, gameNames }: Props) {
  const toast = useToast();
  const [items, setItems] = useState(initialItems);
  const [cursor, setCursor] = useState(initialCursor);
  const [pending, startTransition] = useTransition();

  const loadMore = () => {
    if (!cursor || pending) return;
    startTransition(async () => {
      const page = await loadMoreTransactionsAction(cursor);
      if (!page) {
        toast.error("Chargement impossible", "Réessaie dans un instant.");
        return;
      }
      // Dédoublonnage par sécurité (double clic, nouvelle transaction entre-temps).
      setItems((prev) => {
        const seen = new Set(prev.map((t) => t.id));
        return [...prev, ...page.items.filter((t) => !seen.has(t.id))];
      });
      setCursor(page.nextCursor);
    });
  };

  if (items.length === 0) {
    return <p className="py-10 text-center text-sm text-muted">Aucune transaction pour le moment.</p>;
  }

  return (
    <div className="flex flex-col">
      <ul className="divide-y divide-white/[0.05]">
        <AnimatePresence initial={false}>
          {items.map((t) => {
            const meta = TYPE_META[t.type];
            const detail = [t.gameSlug ? (gameNames[t.gameSlug] ?? t.gameSlug) : null, t.reason].filter(Boolean).join(" · ");
            return (
              <motion.li
                key={t.id}
                layout="position"
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex items-center gap-3 py-3.5 sm:gap-4"
              >
                <span
                  aria-hidden="true"
                  className={cn("flex size-10 shrink-0 items-center justify-center rounded-xl border text-base font-bold", meta.tone)}
                >
                  {meta.glyph}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-text">{meta.label}</p>
                  <p className="truncate text-xs text-muted">
                    <time dateTime={t.createdAt}>{dateFormat.format(new Date(t.createdAt))}</time>
                    {detail ? <> · {detail}</> : null}
                  </p>
                </div>
                <div className="text-right">
                  <p className={cn("text-sm font-bold tabular", t.amount > 0 ? "text-success" : "text-text-soft")}>
                    {t.amount > 0 ? "+" : "−"}
                    {formatTokens(Math.abs(t.amount))}
                  </p>
                  <p className="text-[11px] text-faint tabular">solde {formatTokens(t.balanceAfter)}</p>
                </div>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ul>
      {cursor ? (
        <Button variant="secondary" onClick={loadMore} loading={pending} className="mt-4 self-center">
          Voir plus
        </Button>
      ) : null}
    </div>
  );
}
