"use client";

import { motion } from "motion/react";
import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { TokenAmount } from "@/components/ui/TokenAmount";
import { useGameSession } from "@/games/sdk/client/useGameSession";
import type { GameTableProps } from "@/games/sdk/types";
import { formatTokens } from "@/lib/format";
import { playSound } from "@/lib/sound";
import type { PileOuFaceView, Side } from "./engine";

/**
 * Table du pile ou face. Tout passe par `useGameSession` (fourni par la
 * plateforme) : appel API, anti double-clic, solde de l'en-tête, erreurs.
 * Le composant ne fait QU'AFFICHER ce que le serveur a décidé.
 */
export function PileOuFaceTable({ slug, minBet, maxBet, initialBalance }: GameTableProps<PileOuFaceView>) {
  const { game, balance, pending, start } = useGameSession<PileOuFaceView>(slug, null, initialBalance);
  const [choice, setChoice] = useState<Side>("PILE");
  const [bet, setBet] = useState(minBet * 10);
  const [revealed, setRevealed] = useState<string | null>(null);

  const view = game?.state;
  const showResult = !!game && revealed === game.sessionId;

  return (
    <div className="surface flex flex-col items-center gap-8 rounded-3xl p-8">
      {/* La pièce : plusieurs tours, puis elle s'arrête sur le côté tiré par le serveur. */}
      <div className="[perspective:800px]">
        <motion.div
          key={game?.sessionId ?? "idle"}
          initial={{ rotateY: 0 }}
          animate={{ rotateY: view ? 1800 + (view.result === "FACE" ? 180 : 0) : 0 }}
          transition={{ duration: view ? 1.4 : 0, ease: [0.2, 0.7, 0.2, 1] }}
          onAnimationComplete={() => {
            if (!game || !view) return;
            setRevealed(game.sessionId);
            playSound(view.won ? "win" : "lose");
          }}
          className="relative size-36 [transform-style:preserve-3d]"
        >
          <span className="absolute inset-0 flex items-center justify-center rounded-full border-4 border-gold-200 bg-[radial-gradient(circle_at_35%_30%,#fff2c7,#e6b450_55%,#8a5f14)] font-display text-2xl font-bold text-[#5c3f0b] [backface-visibility:hidden]">
            PILE
          </span>
          <span className="absolute inset-0 flex items-center justify-center rounded-full border-4 border-gold-200 bg-[radial-gradient(circle_at_35%_30%,#fff2c7,#e6b450_55%,#8a5f14)] font-display text-2xl font-bold text-[#5c3f0b] [backface-visibility:hidden] [transform:rotateY(180deg)]">
            FACE
          </span>
        </motion.div>
      </div>

      <p className="h-8 text-center font-display text-2xl font-bold" role="status">
        {showResult && view ? (view.won ? <span className="text-success">Gagné ! +{formatTokens(view.bet)}</span> : <span className="text-[#ff8fa3]">Perdu</span>) : null}
      </p>

      <div className="flex gap-3">
        {(["PILE", "FACE"] as const).map((side) => (
          <Button key={side} variant={choice === side ? "primary" : "secondary"} onClick={() => setChoice(side)}>
            {side === "PILE" ? "Pile" : "Face"}
          </Button>
        ))}
      </div>

      <label className="flex items-center gap-3 text-sm text-text-soft">
        Mise
        <input
          type="number"
          min={minBet}
          max={Math.min(maxBet, balance)}
          step={minBet}
          value={bet}
          onChange={(e) => setBet(Number(e.target.value))}
          className="h-10 w-28 rounded-xl border border-white/10 bg-ink-950/60 px-3 text-text tabular"
        />
        <span>
          Solde <TokenAmount value={balance} className="text-gold-200" />
        </span>
      </label>

      <Button
        size="lg"
        loading={pending}
        disabled={bet < minBet || bet > Math.min(maxBet, balance)}
        onClick={() => {
          playSound("chip");
          void start({ bet, choice });
        }}
      >
        Lancer la pièce
      </Button>
    </div>
  );
}
