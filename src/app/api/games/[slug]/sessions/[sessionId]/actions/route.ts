import { z } from "zod";
import { AppError } from "@/server/errors";
import { performAction } from "@/server/games/runner";
import { apiRoute, readJson } from "@/server/http/api";

const bodySchema = z.object({
  action: z.unknown(),
  expectedVersion: z.number().int().min(0),
  actionId: z.uuid(),
});

/**
 * POST /api/games/:slug/sessions/:sessionId/actions — joue une action.
 * Corps : { action, expectedVersion, actionId } (actionId = UUID généré côté
 * client, rejouable sans risque en cas de coupure réseau).
 */
export const POST = apiRoute<{ slug: string; sessionId: string }>(
  { rateLimit: { name: "game-action", max: 40, windowMs: 10_000 } },
  async ({ request, params, userId }) => {
    const body = bodySchema.safeParse(await readJson(request));
    if (!body.success) throw new AppError("BAD_REQUEST", "Corps de requête invalide.");
    if (params.sessionId.length > 64) throw new AppError("NOT_FOUND", "Partie introuvable.");
    return performAction(userId, params.slug, params.sessionId, body.data);
  },
);
