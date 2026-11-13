"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useToast } from "@/components/ui/Toast";
import { setLiveBalance } from "@/lib/live-balance";
import type { GameEnvelope, GameView } from "../types";
import { GameApiError, gameApi, newActionId } from "./api";

/**
 * Hook générique de partie, utilisable par TOUS les jeux :
 *  - démarrer une partie / jouer une action via l'API de la plateforme ;
 *  - verrou anti double-clic (une seule requête à la fois) ;
 *  - rejeu automatique de la même action en cas de coupure réseau (même
 *    `actionId` : le serveur ne la traite qu'une fois) ;
 *  - resynchronisation sur conflit (autre onglet, requête concurrente) et au
 *    retour de la connexion ;
 *  - solde de l'en-tête mis à jour en direct.
 */
export type GameSessionOptions = {
  /**
   * Jeux en un coup avec une animation de résultat (roue, rouleaux…) : le gain
   * n'apparaît dans le solde qu'à l'appel de `revealPayout()`, pour ne pas
   * dévoiler le résultat avant la fin de l'animation.
   */
  deferPayout?: boolean;
};

export function useGameSession<V>(
  slug: string,
  initialGame: GameView<V> | null,
  initialBalance: number,
  options: GameSessionOptions = {},
) {
  const toast = useToast();
  const [game, setGame] = useState<GameView<V> | null>(initialGame);
  const [previous, setPrevious] = useState<GameView<V> | null>(null);
  const [balance, setBalance] = useState(initialBalance);
  const [pending, setPending] = useState(false);
  const busy = useRef(false);
  const gameRef = useRef(game);
  const deferredBalance = useRef<number | null>(null);
  const deferPayout = options.deferPayout ?? false;

  const adopt = useCallback((next: GameView<V> | null, nextBalance?: number) => {
    setPrevious(gameRef.current);
    gameRef.current = next;
    setGame(next);
    if (nextBalance !== undefined) {
      setBalance(nextBalance);
      setLiveBalance(nextBalance);
    }
  }, []);

  const commit = useCallback(
    (env: GameEnvelope<V>) => {
      // Jeu à animation de résultat : on n'affiche que la mise débitée, le gain
      // sera ajouté par `revealPayout()` quand l'animation montre le résultat.
      if (deferPayout && env.game.status === "FINISHED" && env.game.totalPayout > 0) {
        deferredBalance.current = env.balance;
        adopt(env.game, env.balance - env.game.totalPayout);
      } else {
        deferredBalance.current = null;
        adopt(env.game, env.balance);
      }
    },
    [adopt, deferPayout],
  );

  const revealPayout = useCallback(() => {
    const b = deferredBalance.current;
    if (b === null) return;
    deferredBalance.current = null;
    setBalance(b);
    setLiveBalance(b);
  }, []);

  // Le joueur quitte la page pendant l'animation : le solde réel est affiché quand même.
  useEffect(() => revealPayout, [revealPayout]);

  const resync = useCallback(async () => {
    try {
      const current = await gameApi.current<V>(slug);
      // On garde l'affichage d'une partie terminée tant qu'aucune autre n'a commencé.
      if (current.game || gameRef.current?.status === "ACTIVE") adopt(current.game, current.balance);
      else {
        setBalance(current.balance);
        setLiveBalance(current.balance);
      }
    } catch {
      /* silencieux : nouvel essai au prochain retour de connexion */
    }
  }, [slug, adopt]);

  const handleError = useCallback(
    (error: unknown) => {
      if (!(error instanceof GameApiError)) {
        toast.error("Erreur inattendue", "Réessaie dans un instant.");
        return;
      }
      const serverGame = error.details?.game as GameView<V> | undefined;
      switch (error.code) {
        case "VERSION_CONFLICT":
        case "GAME_IN_PROGRESS":
        case "GAME_FINISHED":
          if (serverGame) adopt(serverGame);
          else void resync();
          toast.info("Partie resynchronisée", "L'état de la table a été mis à jour.");
          return;
        case "INSUFFICIENT_FUNDS":
          toast.error("Solde insuffisant", "Tu n'as pas assez de jetons pour cette action.");
          return;
        case "UNAUTHENTICATED":
          toast.error("Session expirée", "Reconnecte-toi pour continuer ta partie : elle est sauvegardée.");
          return;
        default:
          toast.error("Action refusée", error.message);
      }
    },
    [toast, adopt, resync],
  );

  /** Exécute une requête en garantissant qu'une seule est en vol. */
  const run = useCallback(async (fn: () => Promise<GameEnvelope<V>>) => {
    if (busy.current) return false;
    busy.current = true;
    setPending(true);
    try {
      commit(await fn());
      return true;
    } catch (error) {
      handleError(error);
      return false;
    } finally {
      busy.current = false;
      setPending(false);
    }
  }, [commit, handleError]);

  const start = useCallback((params: unknown) => run(() => gameApi.start<V>(slug, params)), [run, slug]);

  const act = useCallback(
    (action: unknown) => {
      const current = gameRef.current;
      if (!current || current.status !== "ACTIVE") return Promise.resolve(false);
      const body = { action, expectedVersion: current.version, actionId: newActionId() };
      return run(async () => {
        try {
          return await gameApi.act<V>(slug, current.sessionId, body);
        } catch (error) {
          // Coupure réseau : on renvoie EXACTEMENT la même action (idempotente côté serveur).
          if (error instanceof GameApiError && error.code === "NETWORK") {
            await new Promise((r) => setTimeout(r, 800));
            return gameApi.act<V>(slug, current.sessionId, body);
          }
          throw error;
        }
      });
    },
    [run, slug],
  );

  // Retour de connexion ou de l'onglet : on revérifie l'état auprès du serveur.
  useEffect(() => {
    const onOnline = () => void resync();
    const onVisible = () => document.visibilityState === "visible" && gameRef.current?.status === "ACTIVE" && void resync();
    window.addEventListener("online", onOnline);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("online", onOnline);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [resync]);

  return { game, previous, balance, pending, start, act, resync, revealPayout };
}
