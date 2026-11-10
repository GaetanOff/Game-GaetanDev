"use client";

import { type ReactNode, useEffect, useRef } from "react";
import { cn } from "@/lib/cn";

type ModalProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  className?: string;
};

/**
 * Modale basée sur <dialog> natif : piège du focus, touche Échap et
 * « inert » du reste de la page gérés par le navigateur.
 */
export function Modal({ open, onClose, title, description, children, footer, className }: ModalProps) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        // Clic sur le fond (hors contenu) : fermeture.
        if (e.target === e.currentTarget) onClose();
      }}
      aria-labelledby="modal-title"
      className={cn(
        "surface ring-gradient m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl p-0 text-text",
        "backdrop:bg-ink-950/75 backdrop:backdrop-blur-sm",
        "open:animate-[modal-in_220ms_cubic-bezier(0.2,0.9,0.3,1.2)]",
        className,
      )}
    >
      <div className="p-6 sm:p-7">
        <h2 id="modal-title" className="font-display text-xl font-semibold tracking-wide">
          {title}
        </h2>
        {description ? <p className="mt-1.5 text-sm text-muted">{description}</p> : null}
        <div className="mt-5">{children}</div>
        {footer ? <div className="mt-6 flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">{footer}</div> : null}
      </div>
      <style>{`@keyframes modal-in{from{opacity:0;transform:translateY(12px) scale(.96)}to{opacity:1;transform:none}}`}</style>
    </dialog>
  );
}
