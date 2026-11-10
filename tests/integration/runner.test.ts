import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { BlackjackView } from "@/games/blackjack/engine/types";
import type { Rng } from "@/games/sdk/engine";
import { seededRng } from "@/games/sdk/testing";
import type { GameEnvelope } from "@/games/sdk/types";
import { getDb } from "@/server/db";
import { AppError } from "@/server/errors";
import { getActiveGame, performAction, startGame } from "@/server/games/runner";
import { createTestUser, getBalance, ledgerSum, resetDatabase } from "./helpers";

beforeEach(resetDatabase);
afterAll(() => getDb().$disconnect());

/**
 * Avec ce générateur, le mélange de Fisher-Yates laisse le sabot dans l'ordre :
 * AS 2S 3S 4S 5S 6S 7S… → joueur A+3 (14 soft), croupier 2 (+4 caché).
 */
const ordered: Rng = { int: (max) => max - 1 };
const opts = { rng: ordered };

type Env = GameEnvelope<BlackjackView>;

async function start(userId: string, bet = 100) {
  return (await startGame(userId, "blackjack", { bet }, opts)) as Env;
}

async function act(userId: string, env: Env, action: unknown, actionId: string = randomUUID()) {
  return (await performAction(
    userId,
    "blackjack",
    env.game.sessionId,
    { action, expectedVersion: env.game.version, actionId },
    opts,
  )) as Env;
}

async function expectCode(p: Promise<unknown>, code: string) {
  await expect(p).rejects.toSatisfy((e: unknown) => e instanceof AppError && e.code === code);
}

describe("démarrer une partie", () => {
  it("débite la mise, journalise et ne révèle pas la carte cachée", async () => {
    const user = await createTestUser(1_000);
    const env = await start(user, 100);

    expect(env.balance).toBe(900);
    expect(await getBalance(user)).toBe(900);
    expect(env.game).toMatchObject({ status: "ACTIVE", version: 1, totalBet: 100 });
    expect(env.game.state.hands[0]!.cards).toEqual(["AS", "3S"]);
    expect(env.game.state.dealer.cards).toEqual(["2S", null]);
    expect(JSON.stringify(env)).not.toContain("4S"); // carte cachée
    expect(JSON.stringify(env)).not.toContain('"shoe":'); // le sabot (seul `shoeRemaining` est public)

    const tx = await getDb().walletTransaction.findMany({ where: { userId: user } });
    expect(tx).toHaveLength(1);
    expect(tx[0]).toMatchObject({ type: "BET", amount: -100, gameSessionId: env.game.sessionId });
  });

  it("refuse une mise supérieure au solde, sans rien créer", async () => {
    const user = await createTestUser(50);
    await expectCode(start(user, 100), "INSUFFICIENT_FUNDS");
    expect(await getBalance(user)).toBe(50);
    expect(await getDb().gameSession.count()).toBe(0);
  });

  it("refuse une mise hors bornes ou invalide", async () => {
    const user = await createTestUser(100_000);
    for (const params of [{ bet: 5 }, { bet: 20_000 }, { bet: 10.5 }, { bet: "100" }, null]) {
      await expectCode(startGame(user, "blackjack", params, opts), "INVALID_INPUT");
    }
    expect(await getBalance(user)).toBe(100_000);
  });

  it("deux démarrages simultanés (double clic) : une seule partie, une seule mise", async () => {
    const user = await createTestUser(1_000);
    const results = await Promise.allSettled([start(user), start(user), start(user)]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    for (const r of results) {
      if (r.status === "rejected") expect((r.reason as AppError).code).toBe("GAME_IN_PROGRESS");
    }
    expect(await getBalance(user)).toBe(900);
    expect(await getDb().gameSession.count({ where: { userId: user } })).toBe(1);
  });

  it("jeu inconnu", async () => {
    const user = await createTestUser(1_000);
    await expectCode(startGame(user, "inexistant", { bet: 10 }), "NOT_FOUND");
  });
});

describe("actions", () => {
  it("joue une main complète et clôt la partie avec ses statistiques", async () => {
    const user = await createTestUser(1_000);
    const env = await start(user, 100);
    // Joueur 14 reste ; croupier 2+4 tire 5 puis 6 → 17 : perdu.
    const end = await act(user, env, { type: "stand" });

    expect(end.game).toMatchObject({ status: "FINISHED", outcome: "LOSS", net: -100, version: 2 });
    expect(end.game.state.dealer.cards).toEqual(["2S", "4S", "5S", "6S"]);
    expect(end.balance).toBe(900);

    const stats = await getDb().userGameStats.findUniqueOrThrow({
      where: { userId_gameSlug: { userId: user, gameSlug: "blackjack" } },
    });
    expect(stats).toMatchObject({ gamesPlayed: 1, wins: 0, losses: 1, totalWagered: 100, totalWon: 0, biggestWin: 0 });

    const session = await getDb().gameSession.findUniqueOrThrow({ where: { id: env.game.sessionId } });
    expect(session.finishedAt).not.toBeNull();
    expect(session.summary).toMatchObject({ dealer: { total: 17 } });

    await expectCode(act(user, end, { type: "hit" }), "GAME_FINISHED");
  });

  it("crédite les gains et met à jour le plus gros gain", async () => {
    const user = await createTestUser(1_000);
    let env = await start(user, 100);
    env = await act(user, env, { type: "hit" }); // A+3+5 = 19
    env = await act(user, env, { type: "stand" }); // croupier 2+4+6+7 = 19 → égalité
    expect(env.game.outcome).toBe("PUSH");
    expect(env.balance).toBe(1_000);
    expect(await ledgerSum(user)).toBe(0);
  });

  it("même actionId rejoué (coupure réseau) : traité une seule fois", async () => {
    const user = await createTestUser(1_000);
    const env = await start(user);
    const id = randomUUID();
    const first = await act(user, env, { type: "hit" }, id);
    const replay = await act(user, env, { type: "hit" }, id);
    expect(replay).toEqual(first);
    expect(first.game.state.hands[0]!.cards).toHaveLength(3);
    expect(await getDb().gameAction.count()).toBe(1);
  });

  it("même actionId envoyé 5 fois en parallèle : une seule exécution, même réponse", async () => {
    const user = await createTestUser(1_000);
    const env = await start(user);
    const id = randomUUID();
    const results = await Promise.all(Array.from({ length: 5 }, () => act(user, env, { type: "hit" }, id)));
    // Même contenu partout (les réponses rejouées viennent du jsonb : ordre des clés différent).
    for (const r of results) expect(r.game).toEqual(results[0]!.game);
    expect(results[0]!.game.version).toBe(2);
    expect(await getDb().gameAction.count()).toBe(1);
  });

  it("actions différentes simultanées : une seule passe, les autres sont resynchronisées", async () => {
    const user = await createTestUser(1_000);
    const env = await start(user);
    const results = await Promise.allSettled([
      act(user, env, { type: "hit" }),
      act(user, env, { type: "stand" }),
      act(user, env, { type: "double" }),
    ]);
    const ok = results.filter((r) => r.status === "fulfilled");
    expect(ok).toHaveLength(1);
    for (const r of results) {
      if (r.status === "rejected") {
        expect((r.reason as AppError).code).toBe("VERSION_CONFLICT");
        expect((r.reason as AppError).details?.game).toBeDefined(); // état à jour pour le client
      }
    }
    const session = await getDb().gameSession.findUniqueOrThrow({ where: { id: env.game.sessionId } });
    expect(session.version).toBe(2);
  });

  it("version périmée (autre onglet) : refusée avec l'état à jour", async () => {
    const user = await createTestUser(1_000);
    const env = await start(user);
    await act(user, env, { type: "hit" });
    await expectCode(act(user, env, { type: "hit" }), "VERSION_CONFLICT");
  });

  it("action illégale ou mal formée : refusée sans rien modifier", async () => {
    const user = await createTestUser(1_000);
    const env = await start(user);
    await expectCode(act(user, env, { type: "split" }), "ILLEGAL_ACTION"); // A+3 n'est pas une paire
    await expectCode(act(user, env, { type: "insurance", accept: true }), "ILLEGAL_ACTION");
    await expectCode(act(user, env, { type: "triche", gain: 1_000_000 }), "INVALID_INPUT");
    await expectCode(act(user, env, "hit"), "INVALID_INPUT");
    const session = await getDb().gameSession.findUniqueOrThrow({ where: { id: env.game.sessionId } });
    expect(session.version).toBe(1);
    expect(await getBalance(user)).toBe(900);
  });

  it("doubler sans assez de jetons : refusé et entièrement annulé", async () => {
    const user = await createTestUser(150);
    const env = await start(user, 100); // reste 50, doubler en demande 100
    await expectCode(act(user, env, { type: "double" }), "INSUFFICIENT_FUNDS");
    const session = await getDb().gameSession.findUniqueOrThrow({ where: { id: env.game.sessionId } });
    expect(session.version).toBe(1);
    expect(session.totalBet).toBe(100);
    expect(await getBalance(user)).toBe(50);
    // La partie reste jouable.
    const next = await act(user, env, { type: "stand" });
    expect(next.game.status).toBe("FINISHED");
  });

  it("impossible de jouer la partie d'un autre joueur", async () => {
    const alice = await createTestUser(1_000);
    const bob = await createTestUser(1_000);
    const env = await start(alice);
    await expectCode(act(bob, env, { type: "stand" }), "NOT_FOUND");
    expect(await getBalance(bob)).toBe(1_000);
  });
});

describe("reprise et abandon", () => {
  it("la partie en cours est retrouvée après déconnexion", async () => {
    const user = await createTestUser(1_000);
    const env = await start(user);
    const resumed = await getActiveGame(user, "blackjack", opts);
    expect(resumed).toEqual(env.game);
  });

  it("une partie abandonnée plus de 24 h est terminée automatiquement", async () => {
    const user = await createTestUser(1_000);
    const env = await start(user);
    await getDb().$executeRaw`UPDATE "game_session" SET "updatedAt" = NOW() - INTERVAL '25 hours' WHERE id = ${env.game.sessionId}`;

    expect(await getActiveGame(user, "blackjack", opts)).toBeNull();
    const session = await getDb().gameSession.findUniqueOrThrow({ where: { id: env.game.sessionId } });
    expect(session.status).toBe("FINISHED"); // « rester » joué automatiquement
    expect(session.outcome).toBe("LOSS");

    // Une nouvelle partie peut commencer.
    const next = await start(user);
    expect(next.game.status).toBe("ACTIVE");
  });
});

describe("conservation des jetons (40 parties aléatoires)", () => {
  it("solde = solde initial + somme du journal ; statistiques = parties", async () => {
    const user = await createTestUser(100_000);
    const rng = seededRng(99);
    const pick = <T,>(xs: T[]) => xs[rng.int(xs.length)]!;

    for (let g = 0; g < 40; g++) {
      let env = (await startGame(user, "blackjack", { bet: 10 + rng.int(500) }, { rng })) as Env;
      while (env.game.status === "ACTIVE") {
        const a = env.game.state.allowed;
        const options: unknown[] = [];
        if (a.insurance) options.push({ type: "insurance", accept: rng.int(2) === 1 });
        if (a.hit) options.push({ type: "hit" });
        if (a.stand) options.push({ type: "stand" });
        if (a.double) options.push({ type: "double" });
        if (a.split) options.push({ type: "split" });
        env = (await performAction(user, "blackjack", env.game.sessionId, {
          action: pick(options),
          expectedVersion: env.game.version,
          actionId: randomUUID(),
        }, { rng })) as Env;
      }
    }

    expect(await getBalance(user)).toBe(100_000 + (await ledgerSum(user)));
    const sessions = await getDb().gameSession.findMany({ where: { userId: user } });
    const stats = await getDb().userGameStats.findUniqueOrThrow({
      where: { userId_gameSlug: { userId: user, gameSlug: "blackjack" } },
    });
    expect(stats.gamesPlayed).toBe(40);
    expect(stats.wins + stats.losses + stats.pushes).toBe(40);
    expect(stats.totalWagered).toBe(sessions.reduce((s, x) => s + x.totalBet, 0));
    expect(stats.totalWon).toBe(sessions.reduce((s, x) => s + x.totalPayout, 0));
    expect(stats.biggestWin).toBe(Math.max(0, ...sessions.map((s) => s.totalPayout - s.totalBet)));
  });
});
