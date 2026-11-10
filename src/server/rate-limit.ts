import "server-only";

/**
 * Limiteur de requêtes à fenêtre glissante, en mémoire.
 *
 * Suffisant pour une seule instance de l'application (notre déploiement).
 * Pour plusieurs instances, implémenter `RateLimiter` avec Redis : le reste du
 * code ne dépend que de l'interface.
 */
export type RateLimitResult = { ok: true } | { ok: false; retryAfterMs: number };

export interface RateLimiter {
  consume(key: string): RateLimitResult;
}

export type RateLimitRule = { max: number; windowMs: number };

export class MemoryRateLimiter implements RateLimiter {
  private readonly hits = new Map<string, number[]>();
  private lastSweep = 0;

  constructor(
    private readonly rule: RateLimitRule,
    private readonly now: () => number = Date.now,
  ) {}

  consume(key: string): RateLimitResult {
    const t = this.now();
    this.sweep(t);
    const windowStart = t - this.rule.windowMs;
    const recent = (this.hits.get(key) ?? []).filter((ts) => ts > windowStart);

    if (recent.length >= this.rule.max) {
      this.hits.set(key, recent);
      const oldest = recent[0]!;
      return { ok: false, retryAfterMs: Math.max(0, oldest + this.rule.windowMs - t) };
    }
    recent.push(t);
    this.hits.set(key, recent);
    return { ok: true };
  }

  /** Purge périodique des clés inactives pour borner la mémoire. */
  private sweep(t: number) {
    if (t - this.lastSweep < this.rule.windowMs) return;
    this.lastSweep = t;
    const windowStart = t - this.rule.windowMs;
    for (const [key, list] of this.hits) {
      if (list.length === 0 || list[list.length - 1]! <= windowStart) this.hits.delete(key);
    }
  }
}

// Limiteurs partagés de la plateforme (survivent au rechargement à chaud en dev).
const g = globalThis as unknown as { __rateLimiters?: Map<string, RateLimiter> };
const registry = (g.__rateLimiters ??= new Map());

/** Récupère (ou crée) un limiteur nommé, partagé par toute l'application. */
export function getRateLimiter(name: string, rule: RateLimitRule): RateLimiter {
  let limiter = registry.get(name);
  if (!limiter) {
    limiter = new MemoryRateLimiter(rule);
    registry.set(name, limiter);
  }
  return limiter;
}
