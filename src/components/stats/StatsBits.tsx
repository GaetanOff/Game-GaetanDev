import type { ReactNode } from "react";
import { cn } from "@/lib/cn";
import { formatPercent } from "@/lib/format";

export function StatCard({ label, value, hint, accent }: { label: string; value: ReactNode; hint?: ReactNode; accent?: boolean }) {
  return (
    <div className={cn("surface flex flex-col gap-1.5 rounded-2xl p-5", accent && "ring-gradient")}>
      <span className="text-[11px] font-semibold tracking-[0.14em] text-muted uppercase">{label}</span>
      <span className="text-2xl font-bold tabular sm:text-3xl">{value}</span>
      {hint ? <span className="text-xs text-faint">{hint}</span> : null}
    </div>
  );
}

const OUTCOME = {
  WIN: { label: "Gagnée", cls: "text-success bg-success/10 border-success/30" },
  LOSS: { label: "Perdue", cls: "text-[#ff8fa3] bg-danger/10 border-danger/30" },
  PUSH: { label: "Égalité", cls: "text-text-soft bg-white/5 border-white/15" },
} as const;

export function OutcomeBadge({ outcome }: { outcome: keyof typeof OUTCOME }) {
  const o = OUTCOME[outcome];
  return (
    <span className={cn("inline-flex items-center rounded-full border px-2.5 py-0.5 text-[11px] font-bold tracking-wider uppercase", o.cls)}>
      {o.label}
    </span>
  );
}

/** Barre empilée victoires / égalités / défaites. */
export function WinLossBar({ wins, pushes, losses }: { wins: number; pushes: number; losses: number }) {
  const total = wins + pushes + losses;
  if (total === 0) return <div className="h-2.5 rounded-full bg-white/5" />;
  const pct = (n: number) => `${(n / total) * 100}%`;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-2.5 overflow-hidden rounded-full bg-white/5" role="img" aria-label={`${wins} victoires, ${pushes} égalités, ${losses} défaites`}>
        <span className="bg-success" style={{ width: pct(wins) }} />
        <span className="bg-white/40" style={{ width: pct(pushes) }} />
        <span className="bg-danger" style={{ width: pct(losses) }} />
      </div>
      <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted">
        <span>
          <span className="mr-1.5 inline-block size-2 rounded-full bg-success" />
          {wins} victoire{wins > 1 ? "s" : ""} ({formatPercent(wins / total)})
        </span>
        <span>
          <span className="mr-1.5 inline-block size-2 rounded-full bg-white/40" />
          {pushes} égalité{pushes > 1 ? "s" : ""}
        </span>
        <span>
          <span className="mr-1.5 inline-block size-2 rounded-full bg-danger" />
          {losses} défaite{losses > 1 ? "s" : ""}
        </span>
      </div>
    </div>
  );
}
