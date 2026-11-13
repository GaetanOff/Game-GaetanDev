import { cn } from "@/lib/cn";

/** Couleurs classiques des plaques de casino, par valeur. */
const CHIP_COLORS: Record<number, { main: string; edge: string; ink: string }> = {
  10: { main: "#2b59c3", edge: "#f4f1ea", ink: "#fff" },
  25: { main: "#15803d", edge: "#f4f1ea", ink: "#fff" },
  100: { main: "#17181f", edge: "#e6b450", ink: "#f7d98b" },
  500: { main: "#6d28d9", edge: "#f4f1ea", ink: "#fff" },
  1000: { main: "#b8862b", edge: "#fff2c7", ink: "#1a1305" },
  5000: { main: "#b91c1c", edge: "#f4f1ea", ink: "#fff" },
};

export const CHIP_VALUES = [10, 25, 100, 500, 1000, 5000] as const;

export function chipLabel(value: number): string {
  if (value >= 1000) return `${value / 1000}K`;
  return String(value);
}

/** Couleur de plaque correspondant à un montant (la plus grosse valeur ≤ montant). */
function colorsFor(value: number) {
  const key = [...CHIP_VALUES].reverse().find((v) => v <= value) ?? 10;
  return CHIP_COLORS[key]!;
}

export function Chip({ value, label, className }: { value: number; label?: string; className?: string }) {
  const c = colorsFor(value);
  return (
    <span
      className={cn(
        "@container relative inline-flex aspect-square items-center justify-center rounded-full font-bold select-none",
        "shadow-[0_6px_12px_-4px_rgb(0_0_0/0.8),inset_0_-3px_0_rgb(0_0_0/0.25),inset_0_2px_0_rgb(255_255_255/0.25)]",
        className,
      )}
      style={{ background: `repeating-conic-gradient(${c.main} 0deg 22deg, ${c.edge} 22deg 30deg)` }}
    >
      <span
        className="absolute inset-[16%] flex items-center justify-center rounded-full border-2 border-dashed"
        style={{ background: c.main, borderColor: `${c.edge}99`, color: c.ink }}
      >
        <span className="text-[30cqw] leading-none tracking-tight">{label ?? chipLabel(value)}</span>
      </span>
    </span>
  );
}
