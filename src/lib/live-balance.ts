"use client";

import { useSyncExternalStore } from "react";

/**
 * Solde « en direct » côté client : les jeux le mettent à jour après chaque
 * réponse du serveur, et l'en-tête l'affiche sans recharger la page.
 * `null` = pas de valeur plus récente que celle rendue par le serveur.
 */
let live: number | null = null;
const listeners = new Set<() => void>();

export function setLiveBalance(value: number | null) {
  if (live === value) return;
  live = value;
  for (const l of listeners) l();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function useLiveBalance(): number | null {
  return useSyncExternalStore(
    subscribe,
    () => live,
    () => null,
  );
}
