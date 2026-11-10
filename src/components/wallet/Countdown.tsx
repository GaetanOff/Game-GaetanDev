"use client";

import { useEffect, useState } from "react";

function format(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  return [h, m, s].map((n) => String(n).padStart(2, "0")).join(":");
}

/**
 * Compte à rebours jusqu'à `target`. Rendu après montage uniquement (l'heure
 * du serveur et celle du navigateur diffèrent : évite un écart d'hydratation).
 */
export function Countdown({ target, onDone }: { target: string; onDone?: () => void }) {
  const [now, setNow] = useState<number | null>(null);

  useEffect(() => {
    const tick = () => setNow(Date.now());
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  const remaining = now === null ? null : new Date(target).getTime() - now;

  useEffect(() => {
    if (remaining !== null && remaining <= 0) onDone?.();
  }, [remaining, onDone]);

  return (
    <span className="tabular" suppressHydrationWarning>
      {remaining === null ? "--:--:--" : format(remaining)}
    </span>
  );
}
