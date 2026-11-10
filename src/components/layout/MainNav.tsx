"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/cn";

const LINKS = [
  { href: "/", label: "Lobby", auth: false },
  { href: "/classement", label: "Classement", auth: false },
  { href: "/portefeuille", label: "Portefeuille", auth: true },
];

export function MainNav({ authenticated }: { authenticated: boolean }) {
  const pathname = usePathname();
  return (
    <nav aria-label="Navigation principale" className="hidden items-center gap-1 md:flex">
      {LINKS.filter((l) => !l.auth || authenticated).map((link) => {
        const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
        return (
          <Link
            key={link.href}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={cn(
              "relative rounded-full px-4 py-2 text-sm font-medium transition-colors",
              active ? "text-text" : "text-muted hover:text-text",
            )}
          >
            {link.label}
            {active ? (
              <span className="absolute inset-x-4 -bottom-[13px] h-px bg-gradient-to-r from-transparent via-neon-cyan to-transparent shadow-[0_0_8px_var(--color-neon-cyan)]" />
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}
