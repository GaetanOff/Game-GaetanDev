"use client";

import { playSound, setSoundEnabled, useSoundEnabled } from "@/lib/sound";

/** Bouton « son activé / coupé », réglage mémorisé dans le navigateur. */
export function SoundToggle() {
  const on = useSoundEnabled();
  return (
    <button
      type="button"
      onClick={() => {
        setSoundEnabled(!on);
        if (!on) playSound("click");
      }}
      aria-pressed={on}
      aria-label={on ? "Couper le son" : "Activer le son"}
      title={on ? "Couper le son" : "Activer le son"}
      className="flex size-10 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-ink-950/50 text-text-soft backdrop-blur transition-colors hover:border-neon-cyan/60 hover:text-neon-cyan"
    >
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor" fillOpacity="0.15" />
        {on ? (
          <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" strokeLinecap="round" />
        ) : (
          <path d="m17 9 5 6m0-6-5 6" strokeLinecap="round" />
        )}
      </svg>
    </button>
  );
}
