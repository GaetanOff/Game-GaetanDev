import { defineManifest } from "@/games/sdk/manifest";
import { PileOuFaceCover } from "./cover";
import { RULES } from "./engine";

export const pileOuFaceManifest = defineManifest({
  slug: "pile-ou-face", // URL : /jeux/pile-ou-face — ne plus jamais le changer
  name: "Pile ou face",
  tagline: "Un lancer, une chance sur deux.",
  description: "Choisis pile ou face, mise, et laisse la pièce décider. Gagné : mise doublée.",
  category: "autre",
  minBet: RULES.minBet,
  maxBet: RULES.maxBet,
  isNew: true,
  rules: ["Choisis un côté et ta mise.", "Bonne réponse : ta mise est doublée.", "Mauvaise réponse : ta mise est perdue."],
  Cover: PileOuFaceCover,
});
