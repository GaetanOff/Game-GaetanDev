"use client";

import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useCallback, useState, useTransition } from "react";
import { claimDailyBonusAction } from "@/app/(platform)/portefeuille/actions";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { TokenAmount } from "@/components/ui/TokenAmount";
import { cn } from "@/lib/cn";
import { formatTokens } from "@/lib/format";
import { CoinBurst } from "./CoinBurst";
import { Countdown } from "./Countdown";

type Props = {
  available: boolean;
  amount: number;
  nextAt: string | null;
  className?: string;
};

function GiftIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className={className} aria-hidden="true">
      <rect x="3" y="8" width="18" height="4" rx="1" />
      <path d="M12 8v13M5 12v8a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-8" />
      <path d="M12 8S10.5 3 8 3a2.5 2.5 0 0 0 0 5h4Zm0 0s1.5-5 4-5a2.5 2.5 0 0 1 0 5h-4Z" />
    </svg>
  );
}

export function DailyBonusCard({ available, amount, nextAt, className }: Props) {
  const router = useRouter();
  const toast = useToast();
  const [pending, startTransition] = useTransition();
  const [claimedNextAt, setClaimedNextAt] = useState<string | null>(null);
  const [burstKey, setBurstKey] = useState(0);

  const isAvailable = available && !claimedNextAt;
  const countdownTarget = claimedNextAt ?? nextAt;

  const claim = () => {
    if (pending || !isAvailable) return; // anti double-clic côté client (le serveur est la vraie garde)
    startTransition(async () => {
      const result = await claimDailyBonusAction();
      if (result.ok) {
        setClaimedNextAt(result.nextAt);
        setBurstKey((k) => k + 1);
        toast.show({ tone: "gold", title: `+${formatTokens(result.amount)} jetons`, description: "Reviens demain pour le suivant !" });
      } else {
        if (result.nextAt) setClaimedNextAt(result.nextAt);
        toast.error("Bonus indisponible", result.message);
      }
      router.refresh();
    });
  };

  const onCountdownDone = useCallback(() => {
    setClaimedNextAt(null);
    router.refresh();
  }, [router]);

  return (
    <div
      className={cn(
        "surface relative flex flex-col gap-4 overflow-hidden rounded-2xl p-6",
        isAvailable && "ring-gradient shadow-glow-gold",
        className,
      )}
    >
      {isAvailable ? (
        <div aria-hidden="true" className="pointer-events-none absolute -top-16 -right-16 size-48 rounded-full bg-gold-400/20 blur-3xl animate-pulse-glow" />
      ) : null}

      <div className="relative flex items-center gap-4">
        <span
          className={cn(
            "flex size-12 shrink-0 items-center justify-center rounded-xl border",
            isAvailable ? "border-gold-400/50 bg-gold-400/15 text-gold-200 animate-float" : "border-white/10 bg-white/5 text-muted",
          )}
        >
          <GiftIcon className="size-6" />
        </span>
        <div className="min-w-0">
          <p className="font-display text-lg font-semibold tracking-wide">Bonus quotidien</p>
          <p className="text-sm text-muted">
            <TokenAmount value={amount} className="text-gold-200" /> offerts chaque jour
          </p>
        </div>
      </div>

      <div className="relative">
        <AnimatePresence mode="wait" initial={false}>
          {isAvailable ? (
            <motion.div key="claim" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -6 }}>
              <Button fullWidth size="lg" loading={pending} onClick={claim}>
                Récupérer {formatTokens(amount)} jetons
              </Button>
            </motion.div>
          ) : (
            <motion.div
              key="wait"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              className="flex h-13 items-center justify-between rounded-full border border-white/[0.08] bg-ink-950/50 px-5 text-sm"
            >
              <span className="text-muted">Prochain bonus dans</span>
              {countdownTarget ? (
                <span className="text-base font-bold text-neon-cyan">
                  <Countdown target={countdownTarget} onDone={onCountdownDone} />
                </span>
              ) : null}
            </motion.div>
          )}
        </AnimatePresence>
        {burstKey > 0 ? <CoinBurst key={burstKey} /> : null}
      </div>
    </div>
  );
}
