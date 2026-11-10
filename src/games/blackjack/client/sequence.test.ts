import { describe, expect, it } from "vitest";
import { blackjackEngine as engine, dealInitial } from "../engine/engine";
import type { Card } from "../engine/types";
import { computeSequence, DEAL_STEP, handKey } from "./sequence";

const ctx = { rng: { int: () => 0 }, minBet: 10, maxBet: 10_000 };
const view = (s: ReturnType<typeof dealInitial>) => engine.toPublicState(s.state);

describe("séquence de distribution", () => {
  it("nouvelle partie : joueur, croupier, joueur, croupier", () => {
    const s = dealInitial(100, ["9S", "6H", "7D", "TC"] as Card[]);
    const seq = computeSequence(null, view(s), false);
    expect(seq.deal).toEqual({
      [handKey(0, 0, "9S")]: 0,
      d0: DEAL_STEP,
      [handKey(0, 1, "7D")]: DEAL_STEP * 2,
      d1: DEAL_STEP * 3,
    });
    expect(seq.flipAt).toBeNull();
  });

  it("fin de main : retournement puis tirages du croupier, dans l'ordre", () => {
    const s0 = dealInitial(100, ["TS", "TH", "7H", "6D", "9C"] as Card[]);
    const s1 = engine.applyAction(s0.state, { type: "stand" }, ctx);
    const seq = computeSequence(view(s0), engine.toPublicState(s1.state), true);
    expect(seq.flipAt).toBe(0);
    expect(seq.deal).toEqual({ d2: DEAL_STEP });
    expect(seq.end).toBeGreaterThan(DEAL_STEP);
  });

  it("split : la carte déplacée glisse, seule la nouvelle vient du sabot", () => {
    const s0 = dealInitial(100, ["8S", "6H", "8H", "TD", "3C", "TC"] as Card[]);
    const s1 = engine.applyAction(s0.state, { type: "split" }, ctx);
    const seq = computeSequence(view(s0), engine.toPublicState(s1.state), true);
    expect([...seq.moved]).toEqual([handKey(1, 0, "8H")]);
    expect(Object.keys(seq.deal)).toEqual([handKey(0, 1, "3C")]);
  });
});
