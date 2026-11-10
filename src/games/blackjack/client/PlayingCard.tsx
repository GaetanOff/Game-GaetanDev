"use client";

import { motion, useReducedMotion } from "motion/react";
import { cn } from "@/lib/cn";
import type { Card } from "../engine/types";

const SUIT_GLYPH = { S: "♠", H: "♥", D: "♦", C: "♣" } as const;
const SUIT_NAME = { S: "pique", H: "cœur", D: "carreau", C: "trèfle" } as const;
const RANK_LABEL: Record<string, string> = { T: "10", J: "V", Q: "D", K: "R", A: "A" };
const RANK_NAME: Record<string, string> = { T: "10", J: "Valet", Q: "Dame", K: "Roi", A: "As" };

export function cardLabel(card: Card): string {
  const r = card[0]!;
  return `${RANK_NAME[r] ?? r} de ${SUIT_NAME[card[1] as keyof typeof SUIT_NAME]}`;
}

function CardFace({ card }: { card: Card }) {
  const rank = card[0]!;
  const suit = card[1] as keyof typeof SUIT_GLYPH;
  const glyph = SUIT_GLYPH[suit];
  const red = suit === "H" || suit === "D";
  const label = RANK_LABEL[rank] ?? rank;
  const face = rank === "J" || rank === "Q" || rank === "K";

  const corner = (
    <span className="flex flex-col items-center leading-[0.9]">
      <span className={cn("font-display font-bold", label.length > 1 ? "text-[21cqw] tracking-[-0.06em]" : "text-[25cqw]")}>{label}</span>
      <span className="text-[19cqw]">{glyph}</span>
    </span>
  );

  return (
    <div
      className={cn(
        "@container absolute inset-0 flex flex-col justify-between rounded-[9%] p-[7%] [backface-visibility:hidden]",
        "bg-[linear-gradient(155deg,#ffffff_0%,#f6f2e9_55%,#e9e2d3_100%)] shadow-[inset_0_0_0_1px_rgb(0_0_0/0.08)]",
        red ? "text-[#c41e3a]" : "text-[#14151c]",
      )}
    >
      <span className="self-start">{corner}</span>
      <span className="absolute inset-0 flex items-center justify-center">
        {face ? (
          <span className="flex h-[52%] w-[56%] flex-col items-center justify-center rounded-[10%] border-[1.5px] border-gold-600/60 bg-[linear-gradient(160deg,rgb(230_180_80/0.18),rgb(230_180_80/0.04))]">
            <span className="font-display text-[34cqw] leading-none font-bold">{label}</span>
            <span className="text-[18cqw] leading-none">{glyph}</span>
          </span>
        ) : (
          <span className={cn("leading-none", rank === "A" ? "text-[62cqw]" : "text-[44cqw]")}>{glyph}</span>
        )}
      </span>
      <span className="rotate-180 self-end">{corner}</span>
    </div>
  );
}

function CardBack() {
  return (
    <div
      className={cn(
        "absolute inset-0 overflow-hidden rounded-[9%] [backface-visibility:hidden] [transform:rotateY(180deg)]",
        "bg-[#2a0f1f] p-[7%] shadow-[inset_0_0_0_1px_rgb(255_255_255/0.12)]",
      )}
    >
      <div className="relative size-full rounded-[6%] border border-gold-400/60 bg-[repeating-linear-gradient(45deg,rgb(230_180_80/0.16)_0_2px,transparent_2px_9px),repeating-linear-gradient(-45deg,rgb(230_180_80/0.16)_0_2px,transparent_2px_9px),linear-gradient(160deg,#5b1636,#1d0a17)]">
        <span className="absolute inset-0 m-auto flex size-[42%] rotate-45 items-center justify-center rounded-[18%] border border-gold-400/70 bg-[#1d0a17] shadow-[0_0_14px_rgb(230_180_80/0.35)]">
          <span className="-rotate-45 text-[11px] text-gold-200">♠</span>
        </span>
      </div>
    </div>
  );
}

type PlayingCardProps = {
  /** `null` = carte face cachée. */
  card: Card | null;
  /** Délai (s) avant l'arrivée de la carte depuis le sabot. */
  dealDelay?: number;
  /** Délai (s) avant le retournement (carte révélée après coup). */
  flipDelay?: number | null;
  /** "shoe" = vient du sabot ; "slide" = déplacée (split) ; "none" = déjà en place. */
  from?: "shoe" | "slide" | "none";
  className?: string;
};

export function PlayingCard({ card, dealDelay = 0, flipDelay = null, from = "shoe", className }: PlayingCardProps) {
  const reduce = useReducedMotion();
  const initial =
    reduce || from === "none"
      ? false
      : from === "slide"
        ? { opacity: 0, x: -36, scale: 0.96 }
        : { opacity: 0, x: 260, y: -220, rotate: -28, scale: 0.85 };

  return (
    <motion.div
      role="img"
      aria-label={card ? cardLabel(card) : "Carte face cachée"}
      className={cn("relative aspect-[5/7] w-[var(--card-w)] shrink-0 [perspective:900px]", className)}
      initial={initial}
      animate={{ opacity: 1, x: 0, y: 0, rotate: 0, scale: 1 }}
      transition={{ delay: reduce ? 0 : dealDelay, type: "spring", stiffness: 240, damping: 24, mass: 0.8 }}
    >
      <motion.div
        className="relative size-full rounded-[9%] shadow-[0_10px_22px_-10px_rgb(0_0_0/0.9),0_2px_4px_rgb(0_0_0/0.35)] [transform-style:preserve-3d]"
        initial={{ rotateY: card && flipDelay === null ? 0 : 180 }}
        animate={{ rotateY: card ? 0 : 180 }}
        transition={{ delay: reduce ? 0 : (flipDelay ?? 0), duration: reduce ? 0 : 0.55, ease: [0.3, 0.8, 0.3, 1] }}
      >
        {card ? <CardFace card={card} /> : null}
        <CardBack />
      </motion.div>
    </motion.div>
  );
}
