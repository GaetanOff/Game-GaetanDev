"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { ChipIcon } from "@/components/ui/TokenAmount";
import { cn } from "@/lib/cn";
import { formatTokens } from "@/lib/format";
import { setLiveBalance, useLiveBalance } from "@/lib/live-balance";
import { AnimatedNumber } from "./AnimatedNumber";

/** Solde du joueur dans l'en-tête : défilement animé + flash à chaque variation. */
export function BalancePill({ balance, bonusAvailable }: { balance: number; bonusAvailable: boolean }) {
  const live = useLiveBalance();
  const shown = live ?? balance;
  const [flash, setFlash] = useState<"up" | "down" | null>(null);

  // Une nouvelle valeur venue du serveur remplace la valeur « en direct ».
  useEffect(() => {
    setLiveBalance(null);
  }, [balance]);

  const onChange = useCallback((direction: "up" | "down") => {
    setFlash(direction);
    window.setTimeout(() => setFlash(null), 900);
  }, []);

  return (
    <Link
      href="/portefeuille"
      title={bonusAvailable ? "Ton bonus quotidien est disponible !" : "Ton portefeuille"}
      aria-label={`Solde : ${formatTokens(shown)} jetons${bonusAvailable ? ", bonus quotidien disponible" : ""}`}
      className={cn(
        "relative flex h-10 items-center gap-1.5 rounded-full border px-3.5 text-[15px] font-bold tabular transition-[box-shadow,border-color,color,background-color] duration-500",
        flash === "up"
          ? "border-gold-200 bg-gold-400/20 text-gold-50 shadow-[0_0_28px_-2px_rgb(230_180_80/0.9)]"
          : flash === "down"
            ? "border-white/20 bg-white/5 text-text-soft"
            : "border-gold-400/30 bg-gold-400/[0.06] text-gold-200 shadow-[0_0_20px_-8px_rgb(230_180_80/0.7)] hover:border-gold-400/60",
      )}
    >
      <ChipIcon className={cn("transition-transform duration-500", flash === "up" && "scale-125 rotate-180")} />
      <AnimatedNumber value={shown} onChange={onChange} />
      {bonusAvailable ? (
        <span className="absolute -top-0.5 -right-0.5 flex size-3">
          <span className="absolute inline-flex size-full animate-ping rounded-full bg-neon-magenta opacity-75" />
          <span className="relative inline-flex size-3 rounded-full bg-neon-magenta ring-2 ring-ink-900" />
        </span>
      ) : null}
    </Link>
  );
}
