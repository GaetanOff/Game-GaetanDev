import { getAvatar } from "@/lib/avatars";
import { cn } from "@/lib/cn";

type AvatarProps = {
  avatarId: string | null | undefined;
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  className?: string;
};

const sizes = {
  xs: "size-7 text-sm",
  sm: "size-9 text-base",
  md: "size-12 text-xl",
  lg: "size-16 text-3xl",
  xl: "size-24 text-5xl",
};

export function Avatar({ avatarId, size = "md", className }: AvatarProps) {
  const a = getAvatar(avatarId);
  return (
    <span className={cn("relative inline-flex shrink-0", className)}>
      <span
        role="img"
        aria-label={`Avatar ${a.label}`}
        className={cn(
          "inline-flex items-center justify-center rounded-full font-display font-bold leading-none",
          "shadow-[inset_0_1px_0_rgb(255_255_255/0.35),inset_0_-6px_12px_rgb(0_0_0/0.25),0_4px_14px_-4px_rgb(0_0_0/0.6)]",
          "ring-1 ring-white/15",
          sizes[size],
        )}
        style={{ backgroundImage: `linear-gradient(145deg, ${a.from}, ${a.to})`, color: a.ink }}
      >
        <span aria-hidden="true">{a.glyph}</span>
      </span>
    </span>
  );
}
