"use client";

import { type CSSProperties, type ReactNode, useState } from "react";
import { Chip, chipLabel } from "@/components/casino/Chip";
import { cn } from "@/lib/cn";
import { formatTokens } from "@/lib/format";
import { BETS, colorOf, insideId } from "../engine/bets";

type Side = "left" | "right" | "top" | "bottom";
/** Directions logiques sur le tapis, indépendantes de l'orientation. */
type Dir = "next" | "up" | "back" | "down";

/**
 * Horizontal (ordinateur) : n+3 est à droite, n+1 au-dessus, le zéro à gauche.
 * Vertical (mobile)       : n+3 est en dessous, n+1 à droite, le zéro en haut.
 */
const SIDE: Record<"h" | "v", Record<Dir, Side>> = {
  h: { next: "right", up: "top", back: "left", down: "bottom" },
  v: { next: "bottom", up: "right", back: "top", down: "left" },
};

function spotStyle(sides: Side[]): CSSProperties {
  const s: CSSProperties = {};
  let tx = "-50%";
  let ty = "-50%";
  if (sides.includes("left")) s.left = 0;
  else if (sides.includes("right")) {
    s.right = 0;
    tx = "50%";
  } else s.left = "50%";
  if (sides.includes("top")) s.top = 0;
  else if (sides.includes("bottom")) {
    s.bottom = 0;
    ty = "50%";
  } else s.top = "50%";
  s.transform = `translate(${tx}, ${ty})`;
  return s;
}

/** Zones de mises « à cheval » rattachées à la case n (chevaux, carrés, transversales, sixains, zéro). */
function hotspotsFor(n: number): { id: string; dirs: Dir[] }[] {
  const spots: { id: string; dirs: Dir[] }[] = [];
  const inStreetTop = n % 3 === 0;
  if (n <= 33) spots.push({ id: insideId([n, n + 3]), dirs: ["next"] });
  if (!inStreetTop) spots.push({ id: insideId([n, n + 1]), dirs: ["up"] });
  if (!inStreetTop && n <= 32) spots.push({ id: insideId([n, n + 1, n + 3, n + 4]), dirs: ["next", "up"] });
  if (n % 3 === 1) {
    spots.push({ id: insideId([n, n + 1, n + 2]), dirs: ["down"] });
    if (n <= 31) spots.push({ id: insideId([n, n + 1, n + 2, n + 3, n + 4, n + 5]), dirs: ["next", "down"] });
  }
  if (n <= 3) spots.push({ id: insideId([0, n]), dirs: ["back"] });
  if (n === 1) {
    spots.push({ id: insideId([0, 1, 2]), dirs: ["back", "up"] });
    spots.push({ id: insideId([0, 1, 2, 3]), dirs: ["back", "down"] });
  }
  if (n === 2) spots.push({ id: insideId([0, 2, 3]), dirs: ["back", "up"] });
  return spots;
}

const DOZEN_LABEL = ["1re 12", "2e 12", "3e 12"];

const OUTSIDE_EVEN: { id: string; label: ReactNode }[] = [
  { id: "low", label: "1-18" },
  { id: "even", label: "Pair" },
  { id: "red", label: <span className="inline-block size-4 rotate-45 rounded-[3px] bg-[#c41e3a] shadow" aria-label="Rouge" /> },
  { id: "black", label: <span className="inline-block size-4 rotate-45 rounded-[3px] bg-[#14151c] ring-1 ring-white/30" aria-label="Noir" /> },
  { id: "odd", label: "Impair" },
  { id: "high", label: "19-36" },
];

type BoardProps = {
  bets: Readonly<Record<string, number>>;
  onPlace: (id: string) => void;
  onRemove: (id: string) => void;
  disabled: boolean;
  /** Numéro sorti (affiché une fois la bille arrêtée). */
  winning: number | null;
  vertical: boolean;
};

export function BettingBoard({ bets, onPlace, onRemove, disabled, winning, vertical }: BoardProps) {
  const [hovered, setHovered] = useState<string | null>(null);
  const covered = new Set(hovered ? (BETS.get(hovered)?.numbers ?? []) : []);
  const o = vertical ? "v" : "h";

  const renderChip = (id: string, small = false) => {
    const amount = bets[id];
    if (!amount) return null;
    const won = winning !== null && BETS.get(id)!.numbers.includes(winning);
    return (
      <span
        className={cn(
          "pointer-events-none absolute top-1/2 left-1/2 z-20 -translate-x-1/2 -translate-y-1/2 rounded-full",
          won && "shadow-[0_0_14px_4px_rgb(247_217_139/0.85)]",
        )}
      >
        <Chip value={amount} label={chipLabel(amount)} className={small ? "size-6" : "size-7 sm:size-8"} />
      </span>
    );
  };

  const interactions = (id: string) => ({
    onClick: () => onPlace(id),
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
      onRemove(id);
    },
    onMouseEnter: () => setHovered(id),
    onMouseLeave: () => setHovered((h) => (h === id ? null : h)),
    onFocus: () => setHovered(id),
    onBlur: () => setHovered((h) => (h === id ? null : h)),
    disabled,
    "aria-label": `${BETS.get(id)!.label}${bets[id] ? ` (${formatTokens(bets[id]!)} misés)` : ""}`,
  });

  const cellBase =
    "relative flex items-center justify-center border border-gold-200/35 font-display font-bold text-white transition-[box-shadow,filter] duration-150 select-none disabled:cursor-not-allowed cursor-pointer";

  const numberCell = (n: number) => {
    const color = colorOf(n);
    const isWin = winning === n;
    const pos: CSSProperties = vertical
      ? { gridRow: 2 + Math.floor((n - 1) / 3), gridColumn: 3 + ((n - 1) % 3) }
      : { gridRow: 3 - ((n - 1) % 3), gridColumn: 2 + Math.floor((n - 1) / 3) };
    return (
      <div key={n} style={pos} className="relative">
        <button
          type="button"
          {...interactions(insideId([n]))}
          className={cn(
            cellBase,
            "size-full text-sm sm:text-base",
            color === "red" ? "bg-[#a3132b]" : "bg-[#121318]",
            covered.has(n) && "brightness-150 shadow-[inset_0_0_0_2px_rgb(34_227_255/0.9)]",
            isWin && "z-10 shadow-[0_0_0_3px_#f7d98b,0_0_24px_6px_rgb(247_217_139/0.7)]",
          )}
        >
          <span>{n}</span>
          {renderChip(insideId([n]))}
        </button>
        {hotspotsFor(n).map(({ id, dirs }) => (
          <button
            key={id}
            type="button"
            {...interactions(id)}
            style={spotStyle(dirs.map((d) => SIDE[o][d]))}
            className={cn(
              "absolute z-30 size-5 cursor-pointer rounded-full transition-[background-color,box-shadow] md:size-[18px]",
              "hover:bg-neon-cyan/50 hover:shadow-[0_0_0_2px_rgb(34_227_255/0.8)] focus-visible:bg-neon-cyan/50 disabled:cursor-not-allowed",
              hovered === id && "bg-neon-cyan/50",
            )}
          >
            {renderChip(id, true)}
          </button>
        ))}
      </div>
    );
  };

  const outsideCell = (id: string, label: ReactNode, pos: CSSProperties, extra?: string, rotate = false) => {
    const nums = BETS.get(id)!.numbers;
    const isWin = winning !== null && nums.includes(winning);
    return (
      <button
        key={id}
        type="button"
        {...interactions(id)}
        style={pos}
        className={cn(
          cellBase,
          "bg-felt-700/60 text-[11px] tracking-wide hover:bg-felt-500/70 sm:text-sm",
          isWin && "bg-gold-400/25 shadow-[inset_0_0_0_2px_#f7d98b]",
          extra,
        )}
      >
        <span className={cn(rotate && "-rotate-90 whitespace-nowrap")}>{label}</span>
        {renderChip(id)}
      </button>
    );
  };

  const zeroWin = winning === 0;
  const zero = (
    <div key="zero" className="relative" style={vertical ? { gridRow: 1, gridColumn: "3 / 6" } : { gridRow: "1 / 4", gridColumn: 1 }}>
      <button
        type="button"
        {...interactions(insideId([0]))}
        className={cn(
          cellBase,
          "size-full bg-[#0f7a4f] text-lg",
          vertical ? "rounded-t-[2rem]" : "rounded-l-[2.5rem]",
          covered.has(0) && "brightness-150 shadow-[inset_0_0_0_2px_rgb(34_227_255/0.9)]",
          zeroWin && "z-10 shadow-[0_0_0_3px_#f7d98b,0_0_24px_6px_rgb(247_217_139/0.7)]",
        )}
      >
        0
        {renderChip(insideId([0]))}
      </button>
    </div>
  );

  // ─── Disposition ───
  const cells: ReactNode[] = [zero];
  for (let n = 1; n <= 36; n++) cells.push(numberCell(n));

  [1, 2, 3].forEach((c) => {
    cells.push(
      outsideCell(
        `column:${c}`,
        "2:1",
        vertical ? { gridRow: 14, gridColumn: 2 + c } : { gridRow: 4 - c, gridColumn: 14 },
        vertical ? "" : "rounded-r-md",
      ),
    );
  });
  [1, 2, 3].forEach((d) => {
    cells.push(
      outsideCell(
        `dozen:${d}`,
        DOZEN_LABEL[d - 1],
        vertical ? { gridRow: `${2 + (d - 1) * 4} / span 4`, gridColumn: 2 } : { gridRow: 4, gridColumn: `${2 + (d - 1) * 4} / span 4` },
        undefined,
        vertical,
      ),
    );
  });
  OUTSIDE_EVEN.forEach(({ id, label }, i) => {
    cells.push(
      outsideCell(
        id,
        label,
        vertical ? { gridRow: `${2 + i * 2} / span 2`, gridColumn: 1 } : { gridRow: 5, gridColumn: `${2 + i * 2} / span 2` },
        undefined,
        vertical,
      ),
    );
  });

  return (
    <div
      role="group"
      aria-label="Tapis de mises"
      className={cn("rounded-2xl border border-gold-400/25 bg-felt-900/80 p-2 sm:p-3", disabled && "opacity-90")}
    >
      <div
        className="grid"
        style={
          vertical
            ? { gridTemplateColumns: "2.2rem 2.6rem repeat(3, minmax(0, 1fr))", gridTemplateRows: "3rem repeat(12, 2.6rem) 2.4rem" }
            : { gridTemplateColumns: "minmax(2.4rem, 1.1fr) repeat(12, minmax(0, 1fr)) minmax(2.4rem, 1fr)", gridTemplateRows: "repeat(3, 3.4rem) 2.6rem 2.6rem" }
        }
      >
        {cells}
      </div>
      <p className="mt-2 text-center text-[11px] text-gold-200/60">
        Clic sur une case ou une ligne pour miser · clic droit pour retirer · les zones à cheval sont sur les bords et les coins
      </p>
    </div>
  );
}
