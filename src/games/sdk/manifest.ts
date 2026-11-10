import type { ComponentType } from "react";

/**
 * Métadonnées d'un jeu : tout ce que la plateforme (lobby, page du jeu,
 * historique, classement) a besoin de savoir, sans connaître ses règles.
 */
export type GameManifest = {
  /** Identifiant d'URL et de base de données : minuscules, chiffres, tirets. Ne jamais le changer. */
  slug: string;
  name: string;
  /** Accroche courte affichée sur la carte du lobby. */
  tagline: string;
  description: string;
  category: "cartes" | "table" | "machine" | "des" | "autre";
  /** Bornes de mise, appliquées par le serveur. */
  minBet: number;
  maxBet: number;
  /** Règles résumées, affichées à côté de la table. */
  rules: readonly string[];
  /** Note facultative sous les règles (ex. raccourcis clavier). */
  footnote?: string;
  /** Badge « Nouveau » dans le lobby. */
  isNew?: boolean;
  /** Visuel de la carte du lobby (composant serveur, purement décoratif). */
  Cover: ComponentType;
};

const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Déclare un manifeste en vérifiant sa cohérence dès le chargement. */
export function defineManifest<const M extends GameManifest>(manifest: M): M {
  if (!SLUG_REGEX.test(manifest.slug)) throw new Error(`Slug de jeu invalide : « ${manifest.slug} »`);
  if (!Number.isSafeInteger(manifest.minBet) || manifest.minBet <= 0) {
    throw new Error(`[${manifest.slug}] minBet doit être un entier positif`);
  }
  if (!Number.isSafeInteger(manifest.maxBet) || manifest.maxBet < manifest.minBet) {
    throw new Error(`[${manifest.slug}] maxBet doit être un entier ≥ minBet`);
  }
  return manifest;
}
