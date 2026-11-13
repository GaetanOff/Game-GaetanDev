"use client";

import { motion, useReducedMotion } from "motion/react";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { WHEEL_ORDER } from "../engine/bets";
import { POCKET_ANGLE, WheelFace } from "./WheelFace";

export const SPIN_SECONDS = 5.2;

type Props = {
  /** Numéro tiré par le serveur (null tant qu'aucun lancer). */
  result: number | null;
  /** Identifiant du lancer : un nouveau lancer relance l'animation. */
  spinKey: string | null;
  /** Appelé quand la bille est arrêtée dans sa case. */
  onSettled: (spinKey: string) => void;
  settled: boolean;
  className?: string;
};

/**
 * Roue animée. La roue tourne dans le sens horaire et s'arrête avec la case
 * du résultat en haut ; la bille tourne en sens inverse sur la piste, puis
 * descend dans cette case. Aucun hasard ici : tout vient du serveur.
 */
export function Wheel({ result, spinKey, onSettled, settled, className }: Props) {
  const reduce = useReducedMotion();
  const [anim, setAnim] = useState<{ key: string | null; wheel: number; ball: number }>({ key: null, wheel: 0, ball: 0 });

  // Nouveau lancer : calcul des angles d'arrivée (ajustement d'état pendant le rendu).
  if (spinKey && spinKey !== anim.key && result !== null) {
    const target = -WHEEL_ORDER.indexOf(result) * POCKET_ANGLE;
    const delta = (((target - anim.wheel) % 360) + 360) % 360;
    const wheel = anim.wheel + 360 * 4 + delta;
    const ball = (Math.floor(anim.ball / 360) - 7) * 360; // multiple de 360 : la bille finit en haut
    setAnim({ key: spinKey, wheel, ball });
  }

  const duration = reduce ? 0.05 : SPIN_SECONDS;
  const spinning = !!anim.key && !settled;

  return (
    <div className={cn("relative aspect-square w-full", className)}>
      {/* Halo */}
      <div
        aria-hidden="true"
        className={cn(
          "absolute -inset-3 rounded-full bg-gold-400/10 blur-2xl transition-opacity duration-700",
          spinning ? "opacity-100" : "opacity-40",
        )}
      />

      <motion.div
        className="absolute inset-0 rounded-full shadow-[0_30px_60px_-20px_rgb(0_0_0/0.9)]"
        initial={false}
        animate={{ rotate: anim.wheel }}
        transition={{ duration, ease: [0.12, 0.55, 0.2, 1] }}
        onAnimationComplete={() => {
          if (anim.key) onSettled(anim.key);
        }}
      >
        <WheelFace />
      </motion.div>

      {/* Bille */}
      <motion.div
        className="pointer-events-none absolute inset-0"
        initial={false}
        animate={{ rotate: anim.ball }}
        transition={{ duration, ease: [0.1, 0.5, 0.25, 1] }}
      >
        <svg viewBox="0 0 400 400" className="size-full" aria-hidden="true">
          <motion.circle
            key={anim.key ?? "idle"}
            cx={200}
            r={7.5}
            fill="#fbfbf8"
            stroke="#b9b9b0"
            strokeWidth="1"
            initial={{ cy: anim.key ? 11 : 47 }}
            animate={{ cy: anim.key ? [11, 11, 30, 47] : 47 }}
            transition={{ duration, times: [0, 0.62, 0.86, 1], ease: "easeOut" }}
            style={{ filter: "drop-shadow(0 2px 2px rgb(0 0 0 / 0.6))" }}
          />
        </svg>
      </motion.div>

      {/* Repère du résultat */}
      <svg viewBox="0 0 400 400" className="pointer-events-none absolute inset-0 size-full" aria-hidden="true">
        <path d="M192 2 L208 2 L200 16 Z" fill="#e6b450" stroke="#5c3f0b" strokeWidth="1" />
        {settled && anim.key ? (
          <circle cx="200" cy="38" r="20" fill="none" stroke="#f7d98b" strokeWidth="2.5" className="animate-pulse-glow" />
        ) : null}
      </svg>
    </div>
  );
}
