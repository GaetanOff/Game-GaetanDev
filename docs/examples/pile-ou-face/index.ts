import { defineGame } from "@/games/sdk/module";
import { pileOuFaceEngine } from "./engine";
import { pileOuFaceManifest } from "./manifest";
import { PileOuFaceTable } from "./Table";

/** Module complet : c'est cet objet qu'on ajoute au registre des jeux. */
export default defineGame({
  manifest: pileOuFaceManifest,
  engine: pileOuFaceEngine,
  Table: PileOuFaceTable,
});
