import { cn } from "@/lib/cn";

type LogoProps = {
  className?: string;
  /** Emblème seul, sans le nom. */
  compact?: boolean;
  /** Classes du nom (ex. `hidden sm:flex` pour le masquer sur mobile). */
  textClassName?: string;
};

/** Emblème (jeton stylisé) + nom de la plateforme. Dégradés : voir SvgDefs. */
export function Logo({ className, compact = false, textClassName }: LogoProps) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <svg viewBox="0 0 40 40" className="size-9 shrink-0 drop-shadow-[0_0_12px_rgb(230_180_80/0.45)]" aria-hidden="true">
        <circle cx="20" cy="20" r="18.5" fill="#0d0f18" stroke="url(#g-gold)" strokeWidth="3" />
        {Array.from({ length: 8 }, (_, i) => (
          <rect
            key={i}
            x="18"
            y="1.5"
            width="4"
            height="6"
            rx="1"
            fill="url(#g-gold)"
            transform={`rotate(${i * 45} 20 20)`}
          />
        ))}
        <circle cx="20" cy="20" r="10.5" fill="none" stroke="url(#g-neon)" strokeWidth="1.2" opacity="0.9" />
        <path
          d="M20 12.5c-3.6 3.8-7 5.9-7 9a3.6 3.6 0 0 0 6 2.6l-1.2 3.4h4.4L21 24.1a3.6 3.6 0 0 0 6-2.6c0-3.1-3.4-5.2-7-9Z"
          fill="url(#g-gold)"
        />
      </svg>
      {!compact && (
        <span className={cn("flex flex-col leading-none", textClassName)}>
          <span className="font-display text-[17px] font-bold tracking-[0.16em] text-gold">GAETAN</span>
          <span className="mt-0.5 text-[9.5px] font-semibold tracking-[0.42em] text-neon-cyan/90">CASINO</span>
        </span>
      )}
    </span>
  );
}
