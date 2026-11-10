"use client";

import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import Link from "next/link";
import { type CSSProperties, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { TokenAmount } from "@/components/ui/TokenAmount";
import { cn } from "@/lib/cn";
import { formatTokens } from "@/lib/format";
import { playSound, setSoundEnabled, useSoundEnabled } from "@/lib/sound";
import { useGameSession } from "../../sdk/client/useGameSession";
import type { GameTableProps, GameView } from "../../sdk/types";
import type { BlackjackAction, BlackjackView, PublicHand } from "../engine/types";
import { Chip, CHIP_VALUES } from "./Chip";
import { PlayingCard } from "./PlayingCard";
import { computeSequence, type DealSequence, handKey } from "./sequence";

// ─── Petits composants ──────────────────────────────────────────────────────

function TotalBadge({ total, soft, status, delay }: { total: number; soft: boolean; status?: PublicHand["status"]; delay: number }) {
  const bust = status === "BUST" || total > 21;
  const bj = status === "BLACKJACK";
  return (
    <motion.span
      key={`${total}-${status}`}
      initial={{ opacity: 0, scale: 0.6 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay, type: "spring", stiffness: 500, damping: 25 }}
      className={cn(
        "inline-flex h-7 min-w-9 items-center justify-center rounded-full border px-2.5 text-sm font-bold tabular backdrop-blur",
        bust
          ? "border-danger/60 bg-danger/20 text-[#ffc2cd]"
          : bj
            ? "border-gold-200 bg-gold-400/25 text-gold-50 shadow-glow-gold"
            : "border-white/20 bg-ink-950/60 text-text",
      )}
    >
      {bj ? "BJ" : bust ? `${total} · Sauté` : soft && total < 21 ? `${total - 10}/${total}` : total}
    </motion.span>
  );
}

const RESULT_STYLE: Record<NonNullable<PublicHand["result"]>, { label: string; cls: string }> = {
  BLACKJACK: { label: "Blackjack !", cls: "bg-gold-400 text-[#1a1305] shadow-glow-gold" },
  WIN: { label: "Gagné", cls: "bg-success text-[#03251a] shadow-[0_0_20px_-4px_var(--color-success)]" },
  PUSH: { label: "Égalité", cls: "bg-white/85 text-ink-900" },
  LOSS: { label: "Perdu", cls: "bg-danger/90 text-white" },
};

function HandView({
  hand,
  index,
  active,
  seq,
  settled,
  showResult,
}: {
  hand: PublicHand;
  index: number;
  active: boolean;
  seq: DealSequence;
  settled: boolean;
  showResult: boolean;
}) {
  const keys = hand.cards.map((c, ci) => handKey(index, ci, c));
  const lastDelay = Math.max(0, ...keys.map((k) => seq.deal[k] ?? 0));
  const result = showResult && hand.result ? RESULT_STYLE[hand.result] : null;

  return (
    <div
      className={cn(
        "relative flex flex-col items-center gap-2 rounded-2xl px-2 pt-6 pb-2 transition-[background-color,box-shadow] duration-300",
        active && settled ? "bg-neon-cyan/[0.08] shadow-glow-cyan ring-1 ring-neon-cyan/70" : "",
      )}
    >
      <AnimatePresence>
        {result ? (
          <motion.span
            initial={{ opacity: 0, y: 10, scale: 0.8 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 420, damping: 22 }}
            className={cn("absolute -top-1 z-10 rounded-full px-3 py-1 text-xs font-extrabold tracking-wider uppercase", result.cls)}
          >
            {result.label}
            {hand.payout > hand.bet ? ` +${formatTokens(hand.payout - hand.bet)}` : ""}
          </motion.span>
        ) : null}
      </AnimatePresence>

      <div className="flex pl-[calc(var(--card-w)*0.12)]">
        {hand.cards.map((c, ci) => {
          const k = keys[ci]!;
          return (
            <PlayingCard
              key={k}
              card={c}
              dealDelay={seq.deal[k] ?? 0}
              from={seq.moved.has(k) ? "slide" : k in seq.deal ? "shoe" : "none"}
              className={ci > 0 ? "-ml-[calc(var(--card-w)*0.62)]" : ""}
            />
          );
        })}
      </div>

      <div className="flex items-center gap-2">
        <TotalBadge total={hand.total} soft={hand.soft} status={hand.status} delay={lastDelay + 0.15} />
        <span className="flex items-center gap-1.5 rounded-full bg-ink-950/50 py-0.5 pr-2.5 pl-0.5 text-xs font-bold text-gold-200 tabular">
          <Chip value={hand.bet} className="size-6" label="" />
          {formatTokens(hand.bet)}
          {hand.doubled ? <span className="text-neon-cyan">×2</span> : null}
        </span>
      </div>
    </div>
  );
}

function SoundToggle() {
  const on = useSoundEnabled();
  return (
    <button
      type="button"
      onClick={() => {
        setSoundEnabled(!on);
        if (!on) playSound("click");
      }}
      aria-pressed={on}
      aria-label={on ? "Couper le son" : "Activer le son"}
      title={on ? "Couper le son" : "Activer le son"}
      className="flex size-10 cursor-pointer items-center justify-center rounded-full border border-white/15 bg-ink-950/50 text-text-soft backdrop-blur transition-colors hover:border-neon-cyan/60 hover:text-neon-cyan"
    >
      <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
        <path d="M4 9v6h4l5 4V5L8 9H4Z" fill="currentColor" fillOpacity="0.15" />
        {on ? (
          <path d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" strokeLinecap="round" />
        ) : (
          <path d="m17 9 5 6m0-6-5 6" strokeLinecap="round" />
        )}
      </svg>
    </button>
  );
}

function Shoe({ remaining }: { remaining: number | null }) {
  return (
    <div className="flex flex-col items-center gap-1" aria-hidden="true">
      <div className="relative h-12 w-10 sm:h-14 sm:w-12">
        {[0, 1, 2].map((i) => (
          <span
            key={i}
            className="absolute inset-0 rounded-md border border-gold-400/40 bg-[repeating-linear-gradient(45deg,rgb(230_180_80/0.2)_0_2px,transparent_2px_7px),linear-gradient(160deg,#5b1636,#1d0a17)]"
            style={{ transform: `translate(${i * 3}px, ${-i * 3}px)` }}
          />
        ))}
      </div>
      {remaining !== null ? <span className="text-[10px] text-gold-200/60 tabular">{remaining} cartes</span> : null}
    </div>
  );
}

// ─── Table ──────────────────────────────────────────────────────────────────

function resultSound(game: GameView<BlackjackView>) {
  if (game.state.hands.some((h) => h.result === "BLACKJACK") && game.net > 0) return "blackjack" as const;
  if (game.net > 0) return "win" as const;
  if (game.net < 0) return "lose" as const;
  return "push" as const;
}

export function BlackjackTable({ slug, minBet, maxBet, initialGame, initialBalance }: GameTableProps<BlackjackView>) {
  const toast = useToast();
  const reduce = useReducedMotion();
  const { game, previous, balance, pending, start, act } = useGameSession<BlackjackView>(slug, initialGame, initialBalance);
  const [bet, setBet] = useState(() => Math.min(Math.max(minBet, 100), maxBet));
  const [settledKey, setSettledKey] = useState<string | null>(null);

  const view = game?.state ?? null;
  const key = game ? `${game.sessionId}:${game.version}` : "none";
  const sameSession = !!previous && !!game && previous.sessionId === game.sessionId;
  const seq = useMemo(
    () => computeSequence(sameSession ? (previous?.state ?? null) : null, view, sameSession),
    [previous, view, sameSession],
  );
  const settled = !game || settledKey === key;
  const active = game?.status === "ACTIVE";
  const scale = reduce ? 0 : 1;

  // Sons synchronisés avec les animations, puis affichage des résultats.
  useEffect(() => {
    if (!game) return;
    const timers: number[] = [];
    for (const t of seq.dealSounds) timers.push(window.setTimeout(() => playSound("deal"), t * 1000 * scale));
    if (seq.flipAt !== null) timers.push(window.setTimeout(() => playSound("flip"), seq.flipAt * 1000 * scale));
    timers.push(
      window.setTimeout(() => {
        setSettledKey(key);
        if (game.status === "FINISHED" && seq.end > 0) playSound(resultSound(game));
      }, seq.end * 1000 * scale),
    );
    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [key, game, seq, scale]);

  // Annonce une partie reprise (après rechargement ou déconnexion), une seule fois.
  const announced = useRef(false);
  useEffect(() => {
    if (announced.current || initialGame?.status !== "ACTIVE") return;
    announced.current = true;
    toast.info("Partie reprise", "Ta main t'attendait, elle est sauvegardée.");
  }, [initialGame, toast]);

  const maxAffordable = Math.min(maxBet, balance);
  const canDeal = !pending && settled && !active && bet >= minBet && bet <= maxAffordable;

  const deal = useCallback(async () => {
    if (!canDeal) return;
    playSound("chip");
    await start({ bet });
  }, [canDeal, start, bet]);

  const play = useCallback(
    (action: BlackjackAction) => {
      if (pending || !settled || !active) return;
      playSound(action.type === "double" || action.type === "split" || (action.type === "insurance" && action.accept) ? "chip" : "click");
      void act(action);
    },
    [pending, settled, active, act],
  );

  const addChip = (value: number) => {
    if (bet + value > maxAffordable) return;
    playSound("chip");
    setBet((b) => b + value);
  };

  // Raccourcis clavier : T tirer · R rester · D doubler · S séparer · Entrée distribuer.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.repeat || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
      const k = e.key.toLowerCase();
      if (active && view) {
        if (view.allowed.insurance) {
          if (k === "o") play({ type: "insurance", accept: true });
          if (k === "n") play({ type: "insurance", accept: false });
          return;
        }
        if (k === "t" && view.allowed.hit) play({ type: "hit" });
        if (k === "r" && view.allowed.stand) play({ type: "stand" });
        if (k === "d" && view.allowed.double) play({ type: "double" });
        if (k === "s" && view.allowed.split) play({ type: "split" });
      } else if (k === "enter" && e.target === document.body) {
        e.preventDefault();
        void deal();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [active, view, play, deal]);

  const finished = game?.status === "FINISHED";
  const showResults = finished && settled;
  const handCount = view?.hands.length ?? 1;
  const tableStyle = {
    "--card-w": handCount > 2 ? "clamp(44px, 9vw, 72px)" : "clamp(58px, 13vw, 96px)",
  } as CSSProperties;

  let headline: { title: string; sub?: string; tone: "gold" | "success" | "danger" | "neutral" } | null = null;
  if (showResults && game) {
    const bj = game.state.hands.some((h) => h.result === "BLACKJACK");
    if (game.net > 0) headline = { title: bj ? "Blackjack !" : "Gagné !", sub: `+${formatTokens(game.net)} jetons`, tone: bj ? "gold" : "success" };
    else if (game.net < 0) headline = { title: game.state.dealer.blackjack ? "Blackjack du croupier" : "Perdu", sub: `−${formatTokens(-game.net)} jetons`, tone: "danger" };
    else headline = { title: "Égalité", sub: "Mise rendue", tone: "neutral" };
  }

  const dealerTotalDelay = Math.max(0, ...Object.entries(seq.deal).filter(([k]) => k.startsWith("d")).map(([, d]) => d), seq.flipAt ?? 0) + 0.2;

  return (
    <div className="flex flex-col gap-4" style={tableStyle}>
      {/* ─── Tapis ─── */}
      <section
        aria-label="Table de blackjack"
        className="relative isolate flex min-h-[30rem] flex-col justify-between overflow-hidden rounded-[2rem] border border-gold-400/30 bg-[radial-gradient(ellipse_at_50%_25%,#18916a_0%,#0e4f3b_45%,#062219_100%)] px-3 py-4 shadow-[inset_0_0_80px_rgb(0_0_0/0.55),0_30px_60px_-30px_rgb(0_0_0/0.9)] sm:min-h-[34rem] sm:rounded-[3rem] sm:px-8 sm:py-6"
      >
        {/* Décor : arc, texture et texte du tapis */}
        <div aria-hidden="true" className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute inset-0 opacity-[0.07] [background-image:radial-gradient(#fff_0.5px,transparent_0.5px)] [background-size:4px_4px]" />
          <div className="absolute top-[38%] left-1/2 h-[70%] w-[118%] -translate-x-1/2 rounded-[50%] border-2 border-gold-400/25" />
        </div>

        {/* Barre du haut : sabot + son */}
        <div className="absolute top-3 right-3 flex items-start gap-3 sm:top-5 sm:right-6">
          <SoundToggle />
          <Shoe remaining={view?.shoeRemaining ?? null} />
        </div>

        {/* Croupier */}
        <div className="flex min-h-[calc(var(--card-w)*1.4+3rem)] flex-col items-center gap-2 pt-2">
          <span className="text-[11px] font-semibold tracking-[0.3em] text-gold-200/70 uppercase">Croupier</span>
          {view ? (
            <>
              <div className="flex pl-[calc(var(--card-w)*0.12)]">
                {view.dealer.cards.map((c, i) => (
                  <PlayingCard
                    key={`d${i}`}
                    card={c}
                    dealDelay={seq.deal[`d${i}`] ?? 0}
                    flipDelay={i === 1 && seq.flipAt !== null ? seq.flipAt : null}
                    from={`d${i}` in seq.deal ? "shoe" : "none"}
                    className={i > 0 ? "-ml-[calc(var(--card-w)*0.62)]" : ""}
                  />
                ))}
              </div>
              <TotalBadge
                total={view.dealer.total}
                soft={view.dealer.soft && view.dealer.revealed}
                status={view.dealer.blackjack ? "BLACKJACK" : undefined}
                delay={dealerTotalDelay}
              />
            </>
          ) : null}
        </div>

        {/* Centre : inscription du tapis + messages */}
        <div className="flex min-h-32 flex-col items-center justify-center gap-3 py-2">
          <div aria-hidden="true" className="text-center">
            <p className="font-display text-[11px] tracking-[0.3em] text-gold-200/45 sm:text-sm">BLACKJACK PAIE 3 À 2</p>
            <p className="mt-1 text-[9px] tracking-[0.25em] text-gold-200/35 sm:text-[11px]">
              LE CROUPIER RESTE SUR 17 · ASSURANCE PAIE 2 À 1
            </p>
          </div>
          <AnimatePresence mode="wait">
            {headline ? (
              <motion.div
                key={`r-${key}`}
                initial={{ opacity: 0, scale: 0.7, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.9 }}
                transition={{ type: "spring", stiffness: 380, damping: 20 }}
                className="flex flex-col items-center gap-1 text-center"
                role="status"
              >
                <span
                  className={cn(
                    "font-display text-3xl font-bold tracking-wide drop-shadow-[0_4px_12px_rgb(0_0_0/0.6)] sm:text-5xl",
                    headline.tone === "gold" && "text-gold",
                    headline.tone === "success" && "text-success",
                    headline.tone === "danger" && "text-[#ff8fa3]",
                    headline.tone === "neutral" && "text-text",
                  )}
                >
                  {headline.title}
                </span>
                {headline.sub ? <span className="text-sm font-bold text-text-soft tabular sm:text-base">{headline.sub}</span> : null}
                {game?.state.insurance.result === "WON" ? <span className="text-xs text-gold-200">Assurance gagnée</span> : null}
              </motion.div>
            ) : view && active && settled && view.allowed.insurance ? (
              <motion.div
                key="insurance"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="surface flex max-w-sm flex-col items-center gap-3 rounded-2xl p-4 text-center"
              >
                <p className="text-sm text-text-soft">
                  Le croupier montre un As. Prendre l&apos;assurance pour{" "}
                  <span className="font-bold text-gold-200 tabular">{formatTokens(view.insuranceCost)}</span> jetons ?
                </p>
                <div className="flex gap-2">
                  <Button size="sm" onClick={() => play({ type: "insurance", accept: true })} disabled={pending || view.insuranceCost > balance}>
                    Oui (O)
                  </Button>
                  <Button size="sm" variant="secondary" onClick={() => play({ type: "insurance", accept: false })} disabled={pending}>
                    Non (N)
                  </Button>
                </div>
              </motion.div>
            ) : view && active && settled ? (
              <motion.p key={`turn-${view.activeHand}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-sm font-semibold tracking-wide text-gold-50/90">
                {view.hands.length > 1 ? `Main ${view.activeHand + 1} sur ${view.hands.length}` : "À toi de jouer"}
              </motion.p>
            ) : !view ? (
              <motion.p key="welcome" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-sm text-gold-50/80">
                Place ta mise pour commencer
              </motion.p>
            ) : null}
          </AnimatePresence>
        </div>

        {/* Joueur */}
        <div className="flex min-h-[calc(var(--card-w)*1.4+4rem)] flex-wrap items-end justify-center gap-2 sm:gap-4">
          {view ? (
            view.hands.map((h, i) => (
              <HandView
                key={i}
                hand={h}
                index={i}
                active={active && view.phase === "PLAYER" && i === view.activeHand && h.status === "PLAYING"}
                seq={seq}
                settled={settled}
                showResult={showResults}
              />
            ))
          ) : (
            <div className="flex flex-col items-center gap-2 pb-4">
              <div className="flex size-24 items-center justify-center rounded-full border-2 border-dashed border-gold-200/40">
                <AnimatePresence mode="popLayout">
                  <motion.span key={bet} initial={{ y: -30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ opacity: 0 }}>
                    <Chip value={bet} label={formatTokens(bet)} className="size-16" />
                  </motion.span>
                </AnimatePresence>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* ─── Commandes ─── */}
      <div className="surface flex flex-col gap-4 rounded-2xl p-4 sm:p-5">
        {active ? (
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
            <Button variant="neon" size="lg" onClick={() => play({ type: "hit" })} disabled={!view?.allowed.hit || !settled} loading={pending}>
              Tirer <kbd className="hidden text-[10px] opacity-60 sm:inline">T</kbd>
            </Button>
            <Button variant="secondary" size="lg" onClick={() => play({ type: "stand" })} disabled={!view?.allowed.stand || !settled || pending}>
              Rester <kbd className="hidden text-[10px] opacity-60 sm:inline">R</kbd>
            </Button>
            <Button
              size="lg"
              onClick={() => play({ type: "double" })}
              disabled={!view?.allowed.double || !settled || pending || (view?.hands[view.activeHand]?.bet ?? Infinity) > balance}
            >
              Doubler <kbd className="hidden text-[10px] opacity-60 sm:inline">D</kbd>
            </Button>
            <Button
              variant="secondary"
              size="lg"
              onClick={() => play({ type: "split" })}
              disabled={!view?.allowed.split || !settled || pending || (view?.hands[view.activeHand]?.bet ?? Infinity) > balance}
            >
              Séparer <kbd className="hidden text-[10px] opacity-60 sm:inline">S</kbd>
            </Button>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-baseline gap-2">
                <span className="text-xs tracking-wider text-muted uppercase">Mise</span>
                <span className="text-2xl font-bold text-gold-200 tabular">{formatTokens(bet)}</span>
              </div>
              <div className="flex items-center gap-2 text-sm text-muted">
                Solde <TokenAmount value={balance} className="text-text" />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-center gap-2 sm:justify-start sm:gap-3">
              {CHIP_VALUES.map((v) => (
                <button
                  key={v}
                  type="button"
                  onClick={() => addChip(v)}
                  disabled={pending || !settled || bet + v > maxAffordable}
                  className="cursor-pointer rounded-full transition-transform duration-150 hover:-translate-y-1 active:scale-90 disabled:cursor-not-allowed disabled:opacity-30 disabled:hover:translate-y-0"
                  aria-label={`Ajouter ${formatTokens(v)} à la mise`}
                >
                  <Chip value={v} className="size-12 sm:size-14" />
                </button>
              ))}
              <div className="ml-auto flex gap-2">
                <Button variant="ghost" size="sm" onClick={() => setBet(minBet)} disabled={pending}>
                  Min
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setBet((b) => Math.max(minBet, Math.floor(b / 2)))} disabled={pending}>
                  ½
                </Button>
                <Button variant="ghost" size="sm" onClick={() => setBet((b) => Math.min(maxAffordable, b * 2))} disabled={pending || bet * 2 > maxAffordable}>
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
            ) : bet > balance ? (
              <p className="text-sm text-[#ffc2cd]">Ta mise dépasse ton solde.</p>
            ) : null}

            <Button size="lg" fullWidth onClick={deal} disabled={!canDeal} loading={pending}>
              {finished ? `Rejouer · ${formatTokens(bet)}` : `Distribuer · ${formatTokens(bet)}`}
            </Button>
          </>
        )}
      </div>
    </div>
  );
}
