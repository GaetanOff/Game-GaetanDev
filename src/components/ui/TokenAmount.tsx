import { formatTokens } from "@/lib/format";
import { cn } from "@/lib/cn";

/** Petit jeton doré, utilisé à côté des montants. */
export function ChipIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-4 shrink-0", className)} aria-hidden="true">
      <circle cx="12" cy="12" r="11" fill="url(#g-gold)" />
      <circle cx="12" cy="12" r="7.5" fill="none" stroke="#5c3f0b" strokeWidth="1.4" strokeDasharray="3 2.2" />
      <circle cx="12" cy="12" r="4.5" fill="#f7d98b" stroke="#8a5f14" strokeWidth="0.8" />
    </svg>
  );
}

export function TokenAmount({ value, className }: { value: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-1.5 font-bold tabular", className)}>
      <ChipIcon />
      <span>{formatTokens(value)}</span>
    </span>
  );
}
