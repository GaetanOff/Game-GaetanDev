"use client";

import { AnimatePresence, motion } from "motion/react";
import { createContext, type ReactNode, useCallback, useContext, useMemo, useRef, useState } from "react";
import { cn } from "@/lib/cn";

type ToastTone = "success" | "error" | "info" | "gold";

type Toast = { id: number; tone: ToastTone; title: string; description?: string };

type ToastApi = {
  show: (toast: Omit<Toast, "id">, durationMs?: number) => void;
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
  info: (title: string, description?: string) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

const toneStyles: Record<ToastTone, { bar: string; icon: string; glyph: string }> = {
  success: { bar: "bg-success", icon: "text-success", glyph: "✓" },
  error: { bar: "bg-danger", icon: "text-danger", glyph: "!" },
  info: { bar: "bg-neon-cyan", icon: "text-neon-cyan", glyph: "i" },
  gold: { bar: "bg-gold-400", icon: "text-gold-200", glyph: "★" },
};

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => setToasts((t) => t.filter((x) => x.id !== id)), []);

  const show = useCallback<ToastApi["show"]>(
    (toast, durationMs = 4500) => {
      const id = nextId.current++;
      setToasts((t) => [...t.slice(-3), { ...toast, id }]);
      window.setTimeout(() => dismiss(id), durationMs);
    },
    [dismiss],
  );

  const api = useMemo<ToastApi>(
    () => ({
      show,
      success: (title, description) => show({ tone: "success", title, description }),
      error: (title, description) => show({ tone: "error", title, description }),
      info: (title, description) => show({ tone: "info", title, description }),
    }),
    [show],
  );

  return (
    <ToastContext value={api}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 p-4 sm:items-end sm:p-6"
      >
        <AnimatePresence initial={false}>
          {toasts.map((t) => {
            const s = toneStyles[t.tone];
            return (
              <motion.div
                key={t.id}
                layout
                initial={{ opacity: 0, y: 24, scale: 0.95 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, x: 40, transition: { duration: 0.18 } }}
                transition={{ type: "spring", stiffness: 420, damping: 32 }}
                className="surface pointer-events-auto relative flex w-full max-w-sm items-start gap-3 overflow-hidden rounded-xl p-4 pl-5"
                role={t.tone === "error" ? "alert" : "status"}
              >
                <span className={cn("absolute inset-y-0 left-0 w-1", s.bar)} />
                <span
                  className={cn("mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full border border-current text-[11px] font-bold", s.icon)}
                  aria-hidden="true"
                >
                  {s.glyph}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-text">{t.title}</p>
                  {t.description ? <p className="mt-0.5 text-[13px] text-muted">{t.description}</p> : null}
                </div>
                <button
                  type="button"
                  onClick={() => dismiss(t.id)}
                  className="-m-1 cursor-pointer rounded p-1 text-faint transition-colors hover:text-text"
                  aria-label="Fermer la notification"
                >
                  ✕
                </button>
              </motion.div>
            );
          })}
        </AnimatePresence>
      </div>
    </ToastContext>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast doit être utilisé sous <ToastProvider>");
  return ctx;
}
