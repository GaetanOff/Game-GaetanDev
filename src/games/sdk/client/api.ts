import type { ApiErrorBody, GameEnvelope, GameView } from "../types";

/** Erreur renvoyée par l'API de jeu (ou erreur réseau : code "NETWORK"). */
export class GameApiError extends Error {
  constructor(
    readonly code: string,
    message: string,
    readonly status: number,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "GameApiError";
  }
}

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(url, {
      ...init,
      headers: { "Content-Type": "application/json", ...init.headers },
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new GameApiError("NETWORK", "Connexion perdue. Vérifie ta connexion internet.", 0);
  }
  const data = (await res.json().catch(() => null)) as unknown;
  if (!res.ok) {
    const err = (data as ApiErrorBody | null)?.error;
    throw new GameApiError(err?.code ?? `HTTP_${res.status}`, err?.message ?? "Erreur du serveur.", res.status, err?.details);
  }
  return data as T;
}

/** UUID v4, y compris hors contexte sécurisé (crypto.randomUUID absent). */
export function newActionId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  const h = [...b].map((x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

export const gameApi = {
  start<V>(slug: string, params: unknown) {
    return request<GameEnvelope<V>>(`/api/games/${encodeURIComponent(slug)}/sessions`, {
      method: "POST",
      body: JSON.stringify({ params }),
    });
  },
  act<V>(slug: string, sessionId: string, body: { action: unknown; expectedVersion: number; actionId: string }) {
    return request<GameEnvelope<V>>(
      `/api/games/${encodeURIComponent(slug)}/sessions/${encodeURIComponent(sessionId)}/actions`,
      { method: "POST", body: JSON.stringify(body) },
    );
  },
  current<V>(slug: string) {
    return request<{ game: GameView<V> | null; balance: number }>(`/api/games/${encodeURIComponent(slug)}/sessions/current`);
  },
};
