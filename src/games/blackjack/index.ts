import { defineGame } from "../sdk/module";
import { BlackjackTable } from "./client/BlackjackTable";
import { blackjackEngine } from "./engine/engine";
import { blackjackManifest } from "./manifest";
import { BlackjackSummary } from "./summary";

/** Module Blackjack : métadonnées + moteur serveur + table (client) + résumé d'historique. */
export default defineGame({
  manifest: blackjackManifest,
  engine: blackjackEngine,
  Table: BlackjackTable,
  Summary: BlackjackSummary,
});
