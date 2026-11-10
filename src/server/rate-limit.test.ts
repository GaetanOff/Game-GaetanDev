import { describe, expect, it } from "vitest";
import { MemoryRateLimiter } from "./rate-limit";

describe("MemoryRateLimiter", () => {
  it("bloque au-delà du maximum puis libère après la fenêtre", () => {
    let now = 1_000;
    const limiter = new MemoryRateLimiter({ max: 3, windowMs: 1_000 }, () => now);

    expect(limiter.consume("u1").ok).toBe(true);
    expect(limiter.consume("u1").ok).toBe(true);
    expect(limiter.consume("u1").ok).toBe(true);

    const blocked = limiter.consume("u1");
    expect(blocked.ok).toBe(false);
    if (!blocked.ok) expect(blocked.retryAfterMs).toBe(1_000);

    now += 1_001;
    expect(limiter.consume("u1").ok).toBe(true);
  });

  it("isole les clés", () => {
    const limiter = new MemoryRateLimiter({ max: 1, windowMs: 1_000 }, () => 0);
    expect(limiter.consume("a").ok).toBe(true);
    expect(limiter.consume("a").ok).toBe(false);
    expect(limiter.consume("b").ok).toBe(true);
  });

  it("fenêtre glissante : seules les requêtes récentes comptent", () => {
    let now = 0;
    const limiter = new MemoryRateLimiter({ max: 2, windowMs: 1_000 }, () => now);
    limiter.consume("k"); // t=0
    now = 600;
    limiter.consume("k"); // t=600
    now = 1_001; // la requête de t=0 sort de la fenêtre
    expect(limiter.consume("k").ok).toBe(true);
    expect(limiter.consume("k").ok).toBe(false);
  });
});
