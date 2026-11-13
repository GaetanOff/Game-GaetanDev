import { defineGame } from "../sdk/module";
import { RouletteTable } from "./client/RouletteTable";
import { rouletteEngine } from "./engine/engine";
import { rouletteManifest } from "./manifest";
import { RouletteSummary } from "./summary";

/** Module Roulette européenne : métadonnées + moteur serveur + table (client) + résumé d'historique. */
export default defineGame({
  manifest: rouletteManifest,
  engine: rouletteEngine,
  Table: RouletteTable,
  Summary: RouletteSummary,
});
