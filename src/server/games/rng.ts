import "server-only";
import { randomInt } from "node:crypto";
import type { Rng } from "@/games/sdk/engine";

/** Générateur cryptographique (imprévisible, uniforme) utilisé en production. */
export const cryptoRng: Rng = {
  int(maxExclusive) {
    return maxExclusive <= 1 ? 0 : randomInt(maxExclusive);
  },
};
