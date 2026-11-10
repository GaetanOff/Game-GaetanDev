import { z } from "zod";
import { AppError } from "@/server/errors";
import { startGame } from "@/server/games/runner";
import { apiRoute, readJson } from "@/server/http/api";

const bodySchema = z.object({ params: z.unknown() });

/** POST /api/games/:slug/sessions — démarre une partie. Corps : { params }. */
export const POST = apiRoute<{ slug: string }>(
  { rateLimit: { name: "game-start", max: 30, windowMs: 60_000 } },
  async ({ request, params, userId }) => {
    const body = bodySchema.safeParse(await readJson(request));
    if (!body.success) throw new AppError("BAD_REQUEST", "Corps de requête invalide.");
    return startGame(userId, params.slug, body.data.params);
  },
);
