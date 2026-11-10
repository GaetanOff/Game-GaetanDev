import { type ComponentProps, type ReactNode, useId } from "react";
import { cn } from "@/lib/cn";

export type InputProps = ComponentProps<"input"> & { invalid?: boolean };

export function Input({ className, invalid, ...props }: InputProps) {
  return (
    <input
      className={cn(
        "h-12 w-full rounded-xl border bg-ink-950/60 px-4 text-[15px] text-text placeholder:text-faint",
        "transition-[border-color,box-shadow] duration-200 outline-none",
        "focus:border-neon-cyan/70 focus:shadow-[0_0_0_3px_rgb(34_227_255/0.15)]",
        invalid ? "border-danger/70" : "border-white/10 hover:border-white/20",
        className,
      )}
      aria-invalid={invalid || undefined}
      {...props}
    />
  );
}

type FieldProps = Omit<InputProps, "id"> & {
  label: string;
  error?: string;
  hint?: ReactNode;
  trailing?: ReactNode;
};

/** Champ complet : label + input + aide/erreur, accessibles (aria-describedby). */
export function Field({ label, error, hint, trailing, className, ...props }: FieldProps) {
  const id = useId();
  const describedBy = error ? `${id}-error` : hint ? `${id}-hint` : undefined;
  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <label htmlFor={id} className="text-[13px] font-medium tracking-wide text-text-soft">
          {label}
        </label>
        {trailing}
      </div>
      <Input id={id} invalid={!!error} aria-describedby={describedBy} {...props} />
      {error ? (
        <p id={`${id}-error`} role="alert" className="text-[13px] text-danger">
          {error}
        </p>
      ) : hint ? (
        <p id={`${id}-hint`} className="text-[13px] text-muted">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
