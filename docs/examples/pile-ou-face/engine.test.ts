import { describe, expect, it } from "vitest";
import type { EngineContext } from "@/games/sdk/engine";
import { netOf, seededRng } from "@/games/sdk/testing";
import { pileOuFaceEngine as engine } from "./engine";

const ctx = (side: 0 | 1): EngineContext => ({ rng: { int: () => side }, minBet: 10, maxBet: 5_000 });

describe("pile ou face", () => {
  it("bon choix : mise doublée", () => {
    const step = engine.start({ bet: 100, choice: "PILE" }, ctx(0));
    expect(step.finished).toBe(true);
    expect(engine.toPublicState(step.state)).toMatchObject({ result: "PILE", won: true, payout: 200 });
    expect(netOf([step])).toBe(100);
  });

  it("mauvais choix : mise perdue", () => {
    const step = engine.start({ bet: 100, choice: "PILE" }, ctx(1));
    expect(engine.toPublicState(step.state)).toMatchObject({ result: "FACE", won: false, payout: 0 });
    expect(netOf([step])).toBe(-100);
  });

  it("valide la mise et le choix", () => {
    expect(engine.startSchema.safeParse({ bet: 5, choice: "PILE" }).success).toBe(false);
    expect(engine.startSchema.safeParse({ bet: 100, choice: "TRANCHE" }).success).toBe(false);
    expect(engine.startSchema.safeParse({ bet: 100, choice: "FACE" }).success).toBe(true);
  });

  it("aucune action possible après le lancer", () => {
    const step = engine.start({ bet: 100, choice: "PILE" }, ctx(0));
    expect(() => engine.applyAction(step.state, undefined as never, ctx(0))).toThrow();
    expect(engine.autoAction(step.state)).toBeNull();
  });

  it("équilibré : environ 50 % de victoires sur 10 000 lancers", () => {
    const rng = seededRng(3);
    let wins = 0;
    for (let i = 0; i < 10_000; i++) {
      if (engine.toPublicState(engine.start({ bet: 10, choice: "PILE" }, { ...ctx(0), rng }).state).won) wins++;
    }
    expect(wins / 10_000).toBeGreaterThan(0.48);
    expect(wins / 10_000).toBeLessThan(0.52);
  });
});
