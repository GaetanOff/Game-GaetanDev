import { defineManifest } from "../sdk/manifest";
import { BlackjackCover } from "./cover";
import { RULES } from "./engine/rules";

export const blackjackManifest = defineManifest({
  slug: "blackjack",
  name: "Blackjack",
  tagline: "Approche-toi de 21 sans le dépasser.",
  description:
    "Le grand classique des casinos : bats le croupier en t'approchant de 21. Split, double et assurance, blackjack payé 3:2.",
  category: "cartes",
  minBet: RULES.minBet,
  maxBet: RULES.maxBet,
  isNew: true,
  rules: [
    "6 jeux de 52 cartes, remélangés à chaque main.",
    "Blackjack payé 3:2, victoire simple payée 1:1.",
    "Le croupier tire jusqu'à 16 et reste à partir de 17 (y compris 17 « soft »).",
    "Double autorisé sur les deux premières cartes, y compris après un split.",
    "Split jusqu'à 4 mains ; les As splittés reçoivent une seule carte.",
    "Assurance proposée quand le croupier montre un As (paie 2:1).",
  ],
  footnote: "Raccourcis : T tirer · R rester · D doubler · S séparer · Entrée distribuer.",
  Cover: BlackjackCover,
});
