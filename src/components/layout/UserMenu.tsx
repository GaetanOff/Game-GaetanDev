"use client";

import { AnimatePresence, motion } from "motion/react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Avatar } from "@/components/ui/Avatar";
import { useToast } from "@/components/ui/Toast";
import { authClient } from "@/lib/auth-client";

type Props = { username: string; avatar: string; profileHref: string };

export function UserMenu({ username, avatar, profileHref }: Props) {
  const ITEMS: { href: string; label: string; mobileOnly?: boolean }[] = [
    { href: "/", label: "Lobby", mobileOnly: true },
    { href: "/classement", label: "Classement", mobileOnly: true },
    { href: profileHref, label: "Mon profil public" },
    { href: "/historique", label: "Mes parties" },
    { href: "/portefeuille", label: "Portefeuille" },
    { href: "/profil", label: "Paramètres du compte" },
  ];
  const router = useRouter();
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  async function signOut() {
    if (signingOut) return;
    setSigningOut(true);
    const { error } = await authClient.signOut();
    if (error) {
      toast.error("Déconnexion impossible", "Réessaie dans un instant.");
      setSigningOut(false);
      return;
    }
    setOpen(false);
    router.replace("/");
    router.refresh();
  }

  return (
    <div ref={rootRef} className="relative">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="menu"
        className="flex cursor-pointer items-center gap-2 rounded-full p-0.5 pr-0.5 transition-colors hover:bg-white/5 sm:pr-3"
      >
        <Avatar avatarId={avatar} size="sm" />
        <span className="hidden max-w-32 truncate text-sm font-medium sm:block">{username}</span>
      </button>

      <AnimatePresence>
        {open ? (
          <motion.div
            role="menu"
            initial={{ opacity: 0, y: -6, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6, scale: 0.97, transition: { duration: 0.12 } }}
            transition={{ type: "spring", stiffness: 500, damping: 34 }}
            className="surface absolute right-0 mt-2 w-56 origin-top-right overflow-hidden rounded-xl p-1.5"
          >
            <div className="px-3 py-2.5">
              <p className="text-xs text-muted">Connecté en tant que</p>
              <p className="truncate text-sm font-semibold">{username}</p>
            </div>
            <div className="my-1 h-px bg-white/[0.06]" />
            {ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                role="menuitem"
                onClick={() => setOpen(false)}
                className={`block rounded-lg px-3 py-2 text-sm text-text-soft transition-colors hover:bg-white/5 hover:text-text ${item.mobileOnly ? "md:hidden" : ""}`}
              >
                {item.label}
              </Link>
            ))}
            <div className="my-1 h-px bg-white/[0.06]" />
            <button
              type="button"
              role="menuitem"
              onClick={signOut}
              disabled={signingOut}
              className="block w-full cursor-pointer rounded-lg px-3 py-2 text-left text-sm text-danger transition-colors hover:bg-danger/10 disabled:opacity-50"
            >
              {signingOut ? "Déconnexion…" : "Se déconnecter"}
            </button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
