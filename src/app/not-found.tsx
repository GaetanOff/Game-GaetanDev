import { ButtonLink, Logo } from "@/components/ui";

export default function NotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 px-4 text-center">
      <Logo />
      <p className="font-display text-7xl font-bold text-gold">404</p>
      <p className="max-w-sm text-text-soft">Cette table n&apos;existe pas. Le croupier te raccompagne vers le lobby.</p>
      <ButtonLink href="/" size="lg">
        Retour au lobby
      </ButtonLink>
    </main>
  );
}
