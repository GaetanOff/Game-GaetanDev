/**
 * Galerie d'avatars prédéfinis. En base, `user.image` ne contient qu'un de ces
 * identifiants : on n'affiche jamais une URL fournie par un utilisateur.
 */
export type AvatarDef = {
  id: string;
  label: string;
  glyph: string;
  /** Dégradé de fond (deux couleurs) et couleur du symbole. */
  from: string;
  to: string;
  ink: string;
};

export const AVATARS = [
  { id: "spade-gold", label: "Pique doré", glyph: "♠", from: "#f7d98b", to: "#a87a1f", ink: "#1a1305" },
  { id: "heart-ruby", label: "Cœur rubis", glyph: "♥", from: "#ff6b8b", to: "#8f1239", ink: "#fff1f4" },
  { id: "diamond-ice", label: "Carreau glacé", glyph: "♦", from: "#7ff3ff", to: "#0e7490", ink: "#03222a" },
  { id: "club-jade", label: "Trèfle jade", glyph: "♣", from: "#6ee7b7", to: "#065f46", ink: "#02261c" },
  { id: "crown", label: "Couronne", glyph: "♛", from: "#fde68a", to: "#b45309", ink: "#2a1500" },
  { id: "ace", label: "As", glyph: "A", from: "#f4f1ea", to: "#9a9aa8", ink: "#111218" },
  { id: "king", label: "Roi", glyph: "K", from: "#c4b5fd", to: "#5b21b6", ink: "#f5f3ff" },
  { id: "queen", label: "Dame", glyph: "Q", from: "#f9a8d4", to: "#9d174d", ink: "#fff0f7" },
  { id: "jack", label: "Valet", glyph: "J", from: "#93c5fd", to: "#1e40af", ink: "#eff6ff" },
  { id: "seven", label: "Sept chanceux", glyph: "7", from: "#fca5a5", to: "#b91c1c", ink: "#fff5f5" },
  { id: "star-neon", label: "Étoile néon", glyph: "★", from: "#ff3dbb", to: "#6d28d9", ink: "#fff" },
  { id: "bolt", label: "Éclair", glyph: "ϟ", from: "#22e3ff", to: "#4338ca", ink: "#fff" },
  { id: "moon", label: "Lune", glyph: "☾", from: "#a5b4fc", to: "#1e1b4b", ink: "#eef2ff" },
  { id: "gem", label: "Gemme", glyph: "◆", from: "#5eead4", to: "#7e22ce", ink: "#fff" },
  { id: "dice", label: "Dé", glyph: "⚄", from: "#fdba74", to: "#9a3412", ink: "#fff7ed" },
  { id: "infinity", label: "Infini", glyph: "∞", from: "#e6b450", to: "#ff3dbb", ink: "#1a0b14" },
] as const satisfies readonly AvatarDef[];

export type AvatarId = (typeof AVATARS)[number]["id"];

export const AVATAR_IDS = AVATARS.map((a) => a.id) as [AvatarId, ...AvatarId[]];
export const DEFAULT_AVATAR: AvatarId = "spade-gold";

const byId = new Map<string, AvatarDef>(AVATARS.map((a) => [a.id, a]));

export function isAvatarId(value: unknown): value is AvatarId {
  return typeof value === "string" && byId.has(value);
}

/** Retourne l'avatar correspondant, ou l'avatar par défaut si l'id est inconnu. */
export function getAvatar(id: string | null | undefined): AvatarDef {
  return (id && byId.get(id)) || byId.get(DEFAULT_AVATAR)!;
}

export function randomAvatarId(random: () => number = Math.random): AvatarId {
  return AVATARS[Math.floor(random() * AVATARS.length)]!.id;
}
