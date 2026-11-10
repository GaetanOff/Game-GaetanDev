import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

type Tone = "gold" | "cyan" | "magenta" | "neutral" | "success" | "danger";

const tones: Record<Tone, string> = {
  gold: "text-gold-200 bg-gold-400/10 border-gold-400/30",
  cyan: "text-neon-cyan bg-neon-cyan/10 border-neon-cyan/30",
  magenta: "text-neon-magenta bg-neon-magenta/10 border-neon-magenta/30",
  neutral: "text-text-soft bg-white/5 border-white/10",
  success: "text-success bg-success/10 border-success/30",
  danger: "text-danger bg-danger/10 border-danger/30",
};

export function Badge({ tone = "neutral", className, ...props }: ComponentProps<"span"> & { tone?: Tone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-[0.12em]",
        tones[tone],
        className,
      )}
      {...props}
    />
  );
}
