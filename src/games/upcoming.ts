/**
 * Emplacements « Bientôt disponible » du lobby. Purement décoratifs : quand un
 * de ces jeux est développé, on le retire d'ici et on l'ajoute au registre.
 */
export type UpcomingGame = { name: string; tagline: string; glyph: string; from: string; to: string };

export const UPCOMING_GAMES: readonly UpcomingGame[] = [
  { name: "Roulette", tagline: "Rouge, noir… ou zéro ?", glyph: "◎", from: "#7f1d1d", to: "#111218" },
  { name: "Machine à sous", tagline: "Trois symboles, un jackpot.", glyph: "7", from: "#6d28d9", to: "#1e1b4b" },
  { name: "Poker", tagline: "Bluffe face à la table.", glyph: "♠", from: "#0e7490", to: "#082f49" },
  { name: "Crash", tagline: "Encaisse avant l'explosion.", glyph: "↗", from: "#be185d", to: "#3b0a1f" },
];
