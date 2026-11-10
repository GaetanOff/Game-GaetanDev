import { getDb } from "@/server/db";
import { getActiveGame } from "@/server/games/runner";
import { apiRoute } from "@/server/http/api";

/** GET /api/games/:slug/sessions/current — partie en cours (reprise après déconnexion). */
export const GET = apiRoute<{ slug: string }>(
  { rateLimit: { name: "game-current", max: 60, windowMs: 60_000 } },
  async ({ params, userId }) => {
    const game = await getActiveGame(userId, params.slug);
    const user = await getDb().user.findUniqueOrThrow({ where: { id: userId }, select: { balance: true } });
    return { game, balance: user.balance };
  },
);
