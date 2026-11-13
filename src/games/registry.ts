import "server-only";
import blackjack from "./blackjack";
import roulette from "./roulette";
import type { GameManifest } from "./sdk/manifest";
import type { GameModule } from "./sdk/module";

/**
 * ═══════════════════════════════════════════════════════════════════════════
 *  REGISTRE DES JEUX — pour ajouter un jeu : importer son module et l'ajouter
 *  à cette liste. Aucune autre modification de la plateforme n'est nécessaire.
 * ═══════════════════════════════════════════════════════════════════════════
 */
const MODULES: readonly GameModule[] = [blackjack, roulette];

const bySlug = new Map<string, GameModule>();
for (const game of MODULES) {
  if (bySlug.has(game.manifest.slug)) throw new Error(`Slug de jeu en double : ${game.manifest.slug}`);
  bySlug.set(game.manifest.slug, game);
}

export function listGames(): readonly GameModule[] {
  return MODULES;
}

export function getGame(slug: string): GameModule | undefined {
  return bySlug.get(slug);
}

/** Nom affichable d'un jeu (historique, classement…), même s'il a été retiré. */
export function gameName(slug: string): string {
  return bySlug.get(slug)?.manifest.name ?? slug;
}

export function gameNames(): Record<string, string> {
  return Object.fromEntries(MODULES.map((g) => [g.manifest.slug, g.manifest.name]));
}

export type { GameManifest, GameModule };
