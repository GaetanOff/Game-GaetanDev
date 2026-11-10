"use client";

import { animate, useReducedMotion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { formatTokens } from "@/lib/format";

/**
 * Affiche un nombre qui « défile » jusqu'à sa nouvelle valeur. `onChange`
 * reçoit le sens de la variation (pour un effet de flash par exemple).
 */
export function AnimatedNumber({
  value,
  durationMs = 900,
  onChange,
}: {
  value: number;
  durationMs?: number;
  onChange?: (direction: "up" | "down") => void;
}) {
  const reduceMotion = useReducedMotion();
  const [display, setDisplay] = useState(value);
  const previous = useRef(value);

  useEffect(() => {
    const from = previous.current;
    if (from === value) return;
    previous.current = value;
    onChange?.(value > from ? "up" : "down");
    const controls = animate(from, value, {
      // Animations réduites : saut direct à la valeur finale.
      duration: reduceMotion ? 0 : durationMs / 1000,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (v) => setDisplay(Math.round(v)),
    });
    return () => controls.stop();
  }, [value, durationMs, onChange, reduceMotion]);

  return <span className="tabular">{formatTokens(display)}</span>;
}
