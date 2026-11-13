import { describe, expect, it } from "vitest";
import type { EngineContext } from "../../sdk/engine";
import { GameRuleError } from "../../sdk/engine";
import { netOf, seededRng } from "../../sdk/testing";
import { BETS, colorOf, insideId, returnFor, WHEEL_ORDER } from "./bets";
import { rouletteEngine as engine } from "./engine";

/** Contexte dont le générateur fait toujours sortir `n`. */
const landOn = (n: number): EngineContext => ({ rng: { int: () => n }, minBet: 10, maxBet: 10_000 });

const spin = (n: number, bets: { id: string; amount: number }[]) => {
  const step = engine.start({ bets }, landOn(n));
  return { step, view: engine.toPublicState(step.state), net: netOf([step]) };
};

describe("table des mises", () => {
  const count = (kind: string) => [...BETS.values()].filter((b) => b.kind === kind).length;

  it("contient exactement les emplacements d'un tapis européen", () => {
    expect(count("straight")).toBe(37);
    expect(count("split")).toBe(60); // 24 + 33 sur le tapis, 3 avec le zéro
    expect(count("street")).toBe(14); // 12 + trios 0-1-2 et 0-2-3
    expect(count("corner")).toBe(23); // 22 + premier carré 0-1-2-3
    expect(count("line")).toBe(11);
    expect(count("dozen")).toBe(3);
    expect(count("column")).toBe(3);
    expect(["red", "black", "even", "odd", "low", "high"].map(count)).toEqual([1, 1, 1, 1, 1, 1]);
  });

  it("paie 35, 17, 11, 8, 5, 2 et 1 contre 1", () => {
    expect(BETS.get(insideId([17]))!.payout).toBe(35);
    expect(BETS.get(insideId([17, 20]))!.payout).toBe(17);
    expect(BETS.get(insideId([13, 14, 15]))!.payout).toBe(11);
    expect(BETS.get(insideId([13, 14, 16, 17]))!.payout).toBe(8);
    expect(BETS.get(insideId([13, 14, 15, 16, 17, 18]))!.payout).toBe(5);
    expect(BETS.get("dozen:2")!.payout).toBe(2);
    expect(BETS.get("column:3")!.payout).toBe(2);
    expect(BETS.get("red")!.payout).toBe(1);
  });

  it("avantage de la maison exactement 1/37 sur CHAQUE mise", () => {
    for (const def of BETS.values()) {
      const totalReturn = WHEEL_ORDER.reduce((sum, n) => sum + returnFor(def, 1, n), 0);
      expect(totalReturn, def.id).toBe(36); // 36 rendu sur 37 misé
    }
  });

  it("couleurs, colonnes et chances simples correctes", () => {
    expect(colorOf(0)).toBe("green");
    expect([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36].every((n) => colorOf(n) === "red")).toBe(true);
    expect(BETS.get("red")!.numbers).toHaveLength(18);
    expect(BETS.get("black")!.numbers.every((n) => colorOf(n) === "black")).toBe(true);
    expect(BETS.get("column:1")!.numbers).toEqual([1, 4, 7, 10, 13, 16, 19, 22, 25, 28, 31, 34]);
    expect(BETS.get("column:3")!.numbers).toEqual([3, 6, 9, 12, 15, 18, 21, 24, 27, 30, 33, 36]);
    for (const id of ["red", "black", "even", "odd", "low", "high", "dozen:1", "column:1"]) {
      expect(BETS.get(id)!.numbers, id).not.toContain(0);
    }
  });

  it("les chevaux ne relient que des cases voisines", () => {
    expect(BETS.has(insideId([3, 4]))).toBe(false); // haut d'une colonne / bas de la suivante
    expect(BETS.has(insideId([1, 2]))).toBe(true);
    expect(BETS.has(insideId([34, 35]))).toBe(true);
    expect(BETS.has(insideId([0, 4]))).toBe(false);
  });

  it("la roue contient chaque numéro une seule fois", () => {
    expect([...WHEEL_ORDER].sort((a, b) => a - b)).toEqual(Array.from({ length: 37 }, (_, i) => i));
  });
});

describe("lancer", () => {
  it("plein gagnant : 35 contre 1", () => {
    const r = spin(17, [{ id: insideId([17]), amount: 10 }]);
    expect(r.step.finished).toBe(true);
    expect(r.view).toMatchObject({ result: 17, color: "black", totalBet: 10, totalPayout: 360 });
    expect(r.net).toBe(350);
  });

  it("plusieurs mises : seules les gagnantes sont payées, en un seul crédit", () => {
    const r = spin(14, [
      { id: "red", amount: 100 },
      { id: "dozen:2", amount: 50 },
      { id: "even", amount: 20 },
      { id: insideId([0]), amount: 10 },
    ]);
    expect(r.view.bets.map((b) => [b.id, b.won, b.payout])).toEqual([
      ["red", true, 200],
      ["dozen:2", true, 150],
      ["even", true, 40],
      ["i:0", false, 0],
    ]);
    expect(r.step.moves).toEqual([
      { amount: -180, reason: "Mises (4)" },
      { amount: 390, reason: "Numéro 14" },
    ]);
  });

  it("zéro : les chances simples sont perdues", () => {
    const r = spin(0, [
      { id: "red", amount: 100 },
      { id: "black", amount: 100 },
      { id: "even", amount: 100 },
      { id: "low", amount: 100 },
    ]);
    expect(r.view.totalPayout).toBe(0);
    expect(r.step.moves).toHaveLength(1);
    expect(r.net).toBe(-400);
  });

  it("premier carré et trio avec le zéro", () => {
    expect(spin(0, [{ id: insideId([0, 1, 2, 3]), amount: 10 }]).net).toBe(80);
    expect(spin(2, [{ id: insideId([0, 2, 3]), amount: 10 }]).net).toBe(110);
  });

  it("aucune action après le lancer", () => {
    const { step } = spin(5, [{ id: "odd", amount: 10 }]);
    expect(() => engine.applyAction(step.state, undefined as never, landOn(5))).toThrow(GameRuleError);
    expect(engine.autoAction(step.state)).toBeNull();
  });
});

describe("validation des mises", () => {
  const ok = (bets: unknown) => engine.startSchema.safeParse({ bets }).success;

  it("refuse les mises inconnues, en double ou mal formées", () => {
    expect(ok([{ id: "i:3-4", amount: 10 }])).toBe(false);
    expect(ok([{ id: "vert", amount: 10 }])).toBe(false);
    expect(ok([{ id: "red", amount: 10 }, { id: "red", amount: 10 }])).toBe(false);
    expect(ok([{ id: "red", amount: 10.5 }])).toBe(false);
    expect(ok([{ id: "red", amount: -10 }])).toBe(false);
    expect(ok([])).toBe(false);
  });

  it("borne la mise totale et le nombre d'emplacements", () => {
    expect(ok([{ id: "red", amount: 9 }])).toBe(false);
    expect(ok([{ id: "red", amount: 5 }, { id: "black", amount: 5 }])).toBe(true);
    expect(ok([{ id: "red", amount: 6_000 }, { id: "black", amount: 5_000 }])).toBe(false);
    const many = [...BETS.keys()].slice(0, 61).map((id) => ({ id, amount: 1 }));
    expect(ok(many)).toBe(false);
    expect(ok(many.slice(0, 60))).toBe(true);
  });
});

describe("équité (37 000 lancers)", () => {
  it("chaque numéro sort environ 1 fois sur 37", () => {
    const rng = seededRng(37);
    const counts = new Array<number>(37).fill(0);
    for (let i = 0; i < 37_000; i++) {
      const { state } = engine.start({ bets: [{ id: "red", amount: 10 }] }, { ...landOn(0), rng });
      counts[state.result]!++;
    }
    for (const c of counts) {
      expect(c).toBeGreaterThan(800);
      expect(c).toBeLessThan(1_200);
    }
  });
});
