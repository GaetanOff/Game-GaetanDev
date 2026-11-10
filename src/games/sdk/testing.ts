import type { EngineStep, Rng } from "./engine";

/** Générateur déterministe (mulberry32) pour des tests reproductibles. */
export function seededRng(seed: number): Rng {
  let a = seed >>> 0;
  const next = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { int: (max) => Math.floor(next() * max) };
}

/** Somme des mouvements de jetons d'une suite d'étapes (négatif = perte nette). */
export function netOf(steps: readonly EngineStep<unknown>[]): number {
  return steps.flatMap((s) => s.moves).reduce((sum, m) => sum + m.amount, 0);
}
