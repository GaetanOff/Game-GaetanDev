/**
 * Table de toutes les mises possibles à la roulette européenne (un seul zéro).
 *
 * Code PUR, partagé par le serveur (validation, paiement) et le client
 * (affichage du tapis) : aucune information secrète ici.
 *
 * Paiement d'une mise couvrant n numéros : 36/n − 1 contre 1
 * (plein 35, cheval 17, transversale 11, carré 8, sixain 5, douzaine/colonne 2,
 * chances simples 1). L'avantage de la maison vient uniquement du zéro (1/37).
 */

export const NUMBERS = Array.from({ length: 37 }, (_, i) => i);

/** Ordre des cases sur une roue européenne, dans le sens horaire depuis le zéro. */
export const WHEEL_ORDER: readonly number[] = [
  0, 32, 15, 19, 4, 21, 2, 25, 17, 34, 6, 27, 13, 36, 11, 30, 8, 23, 10, 5, 24, 16, 33, 1, 20, 14, 31, 9, 22, 18, 29, 7, 28, 12,
  35, 3, 26,
];

const RED = new Set([1, 3, 5, 7, 9, 12, 14, 16, 18, 19, 21, 23, 25, 27, 30, 32, 34, 36]);

export type PocketColor = "green" | "red" | "black";

export function colorOf(n: number): PocketColor {
  if (n === 0) return "green";
  return RED.has(n) ? "red" : "black";
}

export type BetKind =
  | "straight" // plein (1 numéro)
  | "split" // cheval (2)
  | "street" // transversale (3), dont les trios avec le zéro
  | "corner" // carré (4), dont le « premier carré » 0-1-2-3
  | "line" // sixain (6)
  | "dozen"
  | "column"
  | "red"
  | "black"
  | "even"
  | "odd"
  | "low" // manque 1-18
  | "high"; // passe 19-36

export type BetDef = {
  id: string;
  kind: BetKind;
  numbers: readonly number[];
  /** Gain pour 1 misé, en plus de la mise rendue. */
  payout: number;
  label: string;
};

/** Identifiant d'une mise intérieure : ses numéros triés, ex. « i:13-14-16-17 ». */
export function insideId(numbers: readonly number[]): string {
  return `i:${[...numbers].sort((a, b) => a - b).join("-")}`;
}

const KIND_LABEL: Record<BetKind, string> = {
  straight: "Plein",
  split: "Cheval",
  street: "Transversale",
  corner: "Carré",
  line: "Sixain",
  dozen: "Douzaine",
  column: "Colonne",
  red: "Rouge",
  black: "Noir",
  even: "Pair",
  odd: "Impair",
  low: "Manque",
  high: "Passe",
};

function build(): Map<string, BetDef> {
  const table = new Map<string, BetDef>();
  const add = (kind: BetKind, numbers: number[], id = insideId(numbers), label?: string) => {
    if (table.has(id)) throw new Error(`Mise en double : ${id}`);
    const sorted = [...numbers].sort((a, b) => a - b);
    table.set(id, {
      id,
      kind,
      numbers: sorted,
      payout: 36 / sorted.length - 1,
      label: label ?? `${KIND_LABEL[kind]} ${sorted.join("-")}`,
    });
  };

  // Pleins
  for (const n of NUMBERS) add("straight", [n], insideId([n]), `Plein ${n}`);
  // Chevaux : dans une transversale (n, n+1), entre transversales (n, n+3), avec le zéro.
  for (let n = 1; n <= 36; n++) if (n % 3 !== 0) add("split", [n, n + 1]);
  for (let n = 1; n <= 33; n++) add("split", [n, n + 3]);
  for (const n of [1, 2, 3]) add("split", [0, n]);
  // Transversales et trios avec le zéro.
  for (let n = 1; n <= 34; n += 3) add("street", [n, n + 1, n + 2]);
  add("street", [0, 1, 2]);
  add("street", [0, 2, 3]);
  // Carrés et premier carré.
  for (let n = 1; n <= 32; n++) if (n % 3 !== 0) add("corner", [n, n + 1, n + 3, n + 4]);
  add("corner", [0, 1, 2, 3]);
  // Sixains.
  for (let n = 1; n <= 31; n += 3) add("line", [n, n + 1, n + 2, n + 3, n + 4, n + 5]);

  // Mises extérieures.
  const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, i) => from + i);
  add("dozen", range(1, 12), "dozen:1", "1re douzaine (1-12)");
  add("dozen", range(13, 24), "dozen:2", "2e douzaine (13-24)");
  add("dozen", range(25, 36), "dozen:3", "3e douzaine (25-36)");
  for (const c of [1, 2, 3]) {
    add("column", range(1, 36).filter((n) => n % 3 === c % 3), `column:${c}`, `Colonne ${c}`);
  }
  const all = range(1, 36);
  add("red", all.filter((n) => RED.has(n)), "red", "Rouge");
  add("black", all.filter((n) => !RED.has(n)), "black", "Noir");
  add("even", all.filter((n) => n % 2 === 0), "even", "Pair");
  add("odd", all.filter((n) => n % 2 === 1), "odd", "Impair");
  add("low", range(1, 18), "low", "Manque (1-18)");
  add("high", range(19, 36), "high", "Passe (19-36)");
  return table;
}

export const BETS: ReadonlyMap<string, BetDef> = build();

export function getBet(id: string): BetDef | undefined {
  return BETS.get(id);
}

/** Gain total (mise rendue comprise) d'une mise si `result` sort. */
export function returnFor(def: BetDef, amount: number, result: number): number {
  return def.numbers.includes(result) ? amount * (def.payout + 1) : 0;
}
