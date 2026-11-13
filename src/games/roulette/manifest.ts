import { defineManifest } from "../sdk/manifest";
import { RouletteCover } from "./cover";
import { RULES } from "./engine/rules";

export const rouletteManifest = defineManifest({
  slug: "roulette",
  name: "Roulette",
  tagline: "Rouge, noir… ou zéro ?",
  description:
    "La roulette européenne à un seul zéro : mise sur un numéro, une couleur, une douzaine ou toute combinaison du tapis, et regarde la bille décider.",
  category: "table",
  minBet: RULES.minBet,
  maxBet: RULES.maxBet,
  isNew: true,
  rules: [
    "Roulette européenne : 37 cases, de 0 à 36, un seul zéro.",
    "Plein 35:1 · cheval 17:1 · transversale 11:1 · carré 8:1 · sixain 5:1.",
    "Douzaine et colonne 2:1 · rouge/noir, pair/impair, manque/passe 1:1.",
    "Sur le zéro, les chances simples sont perdues.",
    `Mise totale de ${RULES.minBet} à ${RULES.maxBet.toLocaleString("fr-FR")} jetons, ${RULES.maxPositions} emplacements maximum.`,
  ],
  footnote: "Clic droit sur une mise pour la retirer · Entrée pour lancer la bille.",
  Cover: RouletteCover,
});
