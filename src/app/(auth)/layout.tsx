import Link from "next/link";
import type { ReactNode } from "react";
import { Logo } from "@/components/ui";

export default function AuthLayout({ children }: { children: ReactNode }) {
  return (
    <div className="relative flex min-h-dvh flex-col overflow-hidden">
      {/* Halos lumineux décoratifs */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <div className="absolute -top-32 left-1/2 h-96 w-[42rem] -translate-x-1/2 rounded-full bg-gold-400/10 blur-3xl" />
        <div className="absolute top-1/3 -right-40 size-96 rounded-full bg-neon-magenta/10 blur-3xl animate-pulse-glow" />
        <div className="absolute -bottom-40 -left-32 size-96 rounded-full bg-neon-cyan/10 blur-3xl animate-pulse-glow" />
      </div>

      <header className="relative z-10 flex justify-center px-4 pt-10 pb-6 sm:pt-14">
        <Link href="/" aria-label="Retour à l'accueil" className="rounded-lg">
          <Logo />
        </Link>
      </header>

      <main className="relative z-10 flex flex-1 items-start justify-center px-4 pb-16">
        <div className="w-full max-w-md">{children}</div>
      </main>

      <footer className="relative z-10 px-4 pb-8 text-center text-xs text-faint">
        Monnaie virtuelle sans valeur réelle · Aucun achat ni retrait
      </footer>
    </div>
  );
}
