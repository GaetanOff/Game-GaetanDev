import { Logo } from "@/components/ui";

export function SiteFooter() {
  return (
    <footer className="mt-24 border-t border-white/[0.06]">
      <div className="mx-auto flex max-w-7xl flex-col items-center gap-4 px-4 py-10 text-center sm:flex-row sm:justify-between sm:text-left sm:px-6 lg:px-8">
        <Logo compact />
        <p className="max-w-xl text-xs leading-relaxed text-faint">
          Plateforme de divertissement. Les jetons sont une monnaie virtuelle gratuite, sans aucune valeur réelle : ils ne
          peuvent être ni achetés, ni échangés, ni retirés.
        </p>
      </div>
    </footer>
  );
}
