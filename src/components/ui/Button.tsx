import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Spinner } from "./Spinner";

export type ButtonVariant = "primary" | "secondary" | "neon" | "ghost" | "danger";
export type ButtonSize = "sm" | "md" | "lg";

const base =
  "relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap rounded-full font-semibold tracking-wide " +
  "transition-[transform,box-shadow,background-color,color,opacity] duration-200 ease-out " +
  "active:scale-[0.97] disabled:pointer-events-none disabled:opacity-50 cursor-pointer";

const variants: Record<ButtonVariant, string> = {
  primary:
    "text-[#1a1305] bg-[linear-gradient(180deg,var(--color-gold-200),var(--color-gold-400)_55%,var(--color-gold-600))] " +
    "shadow-[inset_0_1px_0_rgb(255_255_255/0.5),0_6px_20px_-6px_rgb(230_180_80/0.6)] hover:shadow-glow-gold hover:brightness-110",
  secondary:
    "text-text bg-ink-700/80 border border-white/10 hover:bg-ink-600 hover:border-white/20",
  neon:
    "text-neon-cyan bg-neon-cyan/5 border border-neon-cyan/50 hover:bg-neon-cyan/10 hover:shadow-glow-cyan",
  ghost: "text-text-soft hover:text-text hover:bg-white/5",
  danger: "text-white bg-danger/90 hover:bg-danger hover:shadow-[0_0_24px_-4px_rgb(251_90_120/0.6)]",
};

const sizes: Record<ButtonSize, string> = {
  sm: "h-9 px-4 text-sm",
  md: "h-11 px-6 text-sm",
  lg: "h-13 px-8 text-base",
};

type CommonProps = {
  variant?: ButtonVariant;
  size?: ButtonSize;
  fullWidth?: boolean;
  leftIcon?: ReactNode;
};

export function buttonClasses({ variant = "primary", size = "md", fullWidth }: CommonProps = {}) {
  return cn(base, variants[variant], sizes[size], fullWidth && "w-full");
}

export type ButtonProps = ComponentProps<"button"> & CommonProps & { loading?: boolean };

export function Button({
  variant,
  size,
  fullWidth,
  loading = false,
  leftIcon,
  className,
  children,
  disabled,
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(buttonClasses({ variant, size, fullWidth }), className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...props}
    >
      {loading ? <Spinner className="size-4" /> : leftIcon}
      <span>{children}</span>
    </button>
  );
}

export type ButtonLinkProps = ComponentProps<typeof Link> & CommonProps;

export function ButtonLink({ variant, size, fullWidth, leftIcon, className, children, ...props }: ButtonLinkProps) {
  return (
    <Link className={cn(buttonClasses({ variant, size, fullWidth }), className)} {...props}>
      {leftIcon}
      <span>{children}</span>
    </Link>
  );
}
