"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { Chip } from "@/components/casino/Chip";
import { SoundToggle } from "@/components/casino/SoundToggle";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { TokenAmount } from "@/components/ui/TokenAmount";
import { cn } from "@/lib/cn";
import { formatSignedTokens, formatTokens } from "@/lib/format";
import { playSound } from "@/lib/sound";
import { useMediaQuery } from "@/lib/use-media-query";
import { useGameSession } from "../../sdk/client/useGameSession";
import type { GameTableProps } from "../../sdk/types";
import { colorOf, type PocketColor } from "../engine/bets";
import { RULES } from "../engine/rules";
import type { RouletteView } from "../engine/types";
import { BettingBoard } from "./BettingBoard";
import { SPIN_SECONDS, Wheel } from "./Wheel";

const CHIPS = [10, 25, 100, 500, 1000] as const;

const POCKET_BG: Record<PocketColor, string> = {
  green: "bg-[#0f7a4f]",
  red: "bg-[#b3122e]",
  black: "bg-[#15161d] ring-1 ring-white/20",
};

function describe(n: number): string {
  if (n === 0) return "Zéro";
  const color = colorOf(n) === "red" ? "Rouge" : "Noir";
  return `${color} · ${n % 2 === 0 ? "Pair" : "Impair"} · ${n <= 18 ? "Manque" : "Passe"}`;
}

function NumberBadge({ n, size = "sm" }: { n: number; size?: "sm" | "lg" }) {
  return (
    <span
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-full font-display font-bold text-white tabular",
        POCKET_BG[colorOf(n)],
        size === "lg" ? "size-20 text-4xl shadow-glow-gold" : "size-8 text-sm",
      )}
    >
      {n}
    </span>
  );
}

export function RouletteTable({ slug, minBet, maxBet, initialBalance }: GameTableProps<RouletteView>) {
  const toast = useToast();
  const reduce = useReducedMotion();
  const vertical = !useMediaQuery("(min-width: 768px)");
  const { game, balance, pending, start, revealPayout } = useGameSession<RouletteView>(slug, null, initialBalance, {
    deferPayout: true,
  });

  const [bets, setBets] = useState<Record<string, number>>({});
  const [undo, setUndo] = useState<{ id: string; amount: number }[]>([]);
  const [chip, setChip] = useState<number>(25);
  const [settledKey, setSettledKey] = useState<string | null>(null);
  const [recent, setRecent] = useState<number[]>([]);

  const view = game?.state ?? null;
  const spinKey = game?.sessionId ?? null;
  const settled = !game || settledKey === spinKey;
  const locked = pending || !settled;
  const total = Object.values(bets).reduce((s, a) => s + a, 0);
  const positions = Object.keys(bets).length;
  // Le résultat précédent disparaît dès qu'un nouveau lancer est demandé.
  const shownResult = settled && view && !pending ? view.result : null;

  // ─── Mises ───
  const place = (id: string) => {
    if (locked) return;
    if (total + chip > maxBet) return toast.info("Mise maximale atteinte", `${formatTokens(maxBet)} jetons par lancer.`);
    if (total + chip > balance) return toast.error("Solde insuffisant", "Choisis un jeton plus petit ou retire une mise.");
    if (!bets[id] && positions >= RULES.maxPositions) return toast.info("Trop d'emplacements", `${RULES.maxPositions} maximum par lancer.`);
    playSound("chip");
    setBets((b) => ({ ...b, [id]: (b[id] ?? 0) + chip }));
    setUndo((u) => [...u, { id, amount: chip }]);
  };

  const remove = (id: string) => {
    if (locked || !bets[id]) return;
    playSound("click");
    setBets((b) => {
      const next = { ...b };
      delete next[id];
      return next;
    });
    setUndo((u) => u.filter((e) => e.id !== id));
  };

  const undoLast = () => {
    const last = undo[undo.length - 1];
    if (locked || !last) return;
    playSound("click");
    setUndo((u) => u.slice(0, -1));
    setBets((b) => {
      const next = { ...b, [last.id]: (b[last.id] ?? 0) - last.amount };
      if (next[last.id]! <= 0) delete next[last.id];
      return next;
    });
  };

  const clear = () => {
    if (locked) return;
    setBets({});
    setUndo([]);
  };

  const double = () => {
    if (locked || total === 0) return;
    if (total * 2 > Math.min(maxBet, balance)) return toast.info("Impossible de doubler", "Solde ou mise maximale dépassé.");
    playSound("chip");
    setBets((b) => Object.fromEntries(Object.entries(b).map(([id, a]) => [id, a * 2])));
    setUndo([]);
  };

  const canSpin = !locked && total >= minBet && total <= Math.min(maxBet, balance);

  const spin = useCallback(async () => {
    if (!canSpin) return;
    playSound("chip");
    await start({ bets: Object.entries(bets).map(([id, amount]) => ({ id, amount })) });
  }, [canSpin, start, bets]);

  // ─── Fin d'animation : la bille est dans sa case ───
  const onSettled = useCallback(
    (key: string) => {
      if (key !== spinKey || !view) return;
      setSettledKey(key);
      setRecent((r) => [view.result, ...r].slice(0, 14));
      playSound("ball");
      const net = view.totalPayout - view.totalBet;
      // Le gain arrive dans le solde avec l'affichage du résultat et son son.
      window.setTimeout(() => {
        revealPayout();
        playSound(net > 0 ? "win" : view.totalPayout > 0 ? "push" : "lose");
      }, 350);
    },
    [spinKey, view, revealPayout],
  );

  // Cliquetis de la bille, de plus en plus espacés.
  useEffect(() => {
    if (!spinKey || settled || reduce) return;
    const timers: number[] = [];
    const end = SPIN_SECONDS * 1000 * 0.86;
    for (let t = 0; t < end; ) {
      timers.push(window.setTimeout(() => playSound("tick"), t));
      t += 45 + 420 * (t / end) ** 2;
    }
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [spinKey, settled, reduce]);

  // Entrée = lancer.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Enter" && e.target === document.body && !e.repeat) {
        e.preventDefault();
        void spin();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [spin]);

  const net = view ? view.totalPayout - view.totalBet : 0;
  const winners = view?.bets.filter((b) => b.won) ?? [];

  return (
    <div className="flex flex-col gap-5">
      {/* ─── Roue et résultat ─── */}
      <section
        aria-label="Roue de la roulette"
        className="relative grid items-center gap-6 overflow-hidden rounded-[2rem] border border-gold-400/25 bg-[radial-gradient(ellipse_at_30%_30%,#18916a_0%,#0e4f3b_45%,#062219_100%)] p-5 shadow-[inset_0_0_80px_rgb(0_0_0/0.55)] sm:p-8 lg:grid-cols-[minmax(0,22rem)_1fr]"
      >
        <div className="absolute top-4 right-4 z-10">
          <SoundToggle />
        </div>

        <div className="mx-auto w-full max-w-[17rem] sm:max-w-[21rem]">
          <Wheel result={view?.result ?? null} spinKey={spinKey} settled={settled} onSettled={onSettled} />
        </div>

        <div className="flex min-h-48 flex-col items-center justify-center gap-4 text-center lg:items-start lg:text-left">
          <AnimatePresence mode="wait">
            {shownResult !== null && view ? (
              <motion.div
                key={spinKey}
                initial={{ opacity: 0, scale: 0.85, y: 8 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ type: "spring", stiffness: 360, damping: 22 }}
                className="flex flex-col items-center gap-3 lg:items-start"
                role="status"
              >
                <div className="flex items-center gap-4">
                  <NumberBadge n={shownResult} size="lg" />
                  <div>
                    <p className="text-sm font-semibold tracking-wide text-gold-50/90">{describe(shownResult)}</p>
                    <p
                      className={cn(
                        "font-display text-3xl font-bold tabular",
                        net > 0 ? "text-success" : net < 0 ? "text-[#ff8fa3]" : "text-text",
                      )}
                    >
                      {net > 0 ? `+${formatTokens(net)}` : net < 0 ? formatSignedTokens(net) : "Mise rendue"}
                    </p>
                  </div>
                </div>
                {winners.length > 0 ? (
                  <ul className="flex flex-wrap justify-center gap-1.5 lg:justify-start">
                    {winners.map((b) => (
                      <li key={b.id} className="rounded-full bg-gold-400/15 px-2.5 py-0.5 text-xs font-semibold text-gold-50">
                        {b.label} · +{formatTokens(b.payout - b.amount)}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-text-soft">Aucune mise gagnante sur ce numéro.</p>
                )}
              </motion.div>
            ) : (
              <motion.p
                key={spinKey ? "spinning" : "idle"}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="font-display text-xl font-bold text-gold-50/90"
              >
                {spinKey ? "Rien ne va plus…" : "Faites vos jeux !"}
              </motion.p>
            )}
          </AnimatePresence>

          <div className="flex w-full flex-col gap-2">
            <span className="text-[11px] font-semibold tracking-[0.2em] text-gold-200/70 uppercase">Derniers numéros</span>
            {recent.length === 0 ? (
              <span className="text-xs text-gold-50/50">Aucun lancer pour le moment.</span>
            ) : (
              <ol className="flex flex-wrap gap-1.5" aria-label="Derniers numéros sortis">
                {recent.map((n, i) => (
                  <motion.li key={`${recent.length - i}`} initial={i === 0 ? { scale: 0 } : false} animate={{ scale: 1 }}>
                    <NumberBadge n={n} />
                  </motion.li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </section>

      {/* ─── Tapis ─── */}
      <BettingBoard bets={bets} onPlace={place} onRemove={remove} disabled={locked} winning={shownResult} vertical={vertical} />

      {/* ─── Commandes ─── */}
      <div className="surface flex flex-col gap-4 rounded-2xl p-4 sm:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-baseline gap-2">
            <span className="text-xs tracking-wider text-muted uppercase">Mise totale</span>
            <span className="text-2xl font-bold text-gold-200 tabular">{formatTokens(total)}</span>
            <span className="text-xs text-faint">
              {positions} emplacement{positions > 1 ? "s" : ""}
            </span>
          </div>
          <div className="flex items-center gap-2 text-sm text-muted">
            Solde <TokenAmount value={balance} className="text-text" />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <span className="text-xs text-muted">Jeton :</span>
          {CHIPS.map((v) => (
            <button
              key={v}
              type="button"
              onClick={() => {
                setChip(v);
                playSound("click");
              }}
              aria-pressed={chip === v}
              aria-label={`Jeton de ${formatTokens(v)}`}
              className={cn(
                "cursor-pointer rounded-full transition-transform duration-150 hover:-translate-y-1",
                chip === v ? "-translate-y-1 ring-2 ring-neon-cyan ring-offset-2 ring-offset-ink-800" : "opacity-80",
              )}
            >
              <Chip value={v} className="size-11 sm:size-12" />
            </button>
          ))}
          <div className="ml-auto flex gap-1.5">
            <Button variant="ghost" size="sm" onClick={undoLast} disabled={locked || undo.length === 0}>
              Annuler
            </Button>
            <Button variant="ghost" size="sm" onClick={clear} disabled={locked || positions === 0}>
              Effacer
            </Button>
            <Button variant="ghost" size="sm" onClick={double} disabled={locked || total === 0}>
              ×2
            </Button>
          </div>
        </div>

        {balance < minBet ? (
          <p className="rounded-xl border border-danger/30 bg-danger/10 px-4 py-3 text-sm text-[#ffc2cd]">
            Solde insuffisant pour la mise minimum ({formatTokens(minBet)}).{" "}
            <Link href="/portefeuille" className="font-semibold underline">
              Récupère ton bonus quotidien
            </Link>
            .
          </p>
        ) : total > 0 && total < minBet ? (
          <p className="text-sm text-muted">Mise totale minimum : {formatTokens(minBet)} jetons.</p>
        ) : null}

        <Button size="lg" fullWidth onClick={spin} disabled={!canSpin} loading={pending}>
          {locked && !pending ? "La bille tourne…" : total > 0 ? `Lancer la bille · ${formatTokens(total)}` : "Place tes mises"}
        </Button>
      </div>
    </div>
  );
}
