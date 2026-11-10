import "server-only";
import type { ApiErrorBody } from "@/games/sdk/types";
import { getAuth } from "../auth";
import { env } from "../env";
import { AppError, isAppError } from "../errors";
import { getRateLimiter, type RateLimitRule } from "../rate-limit";
import { isSameOriginRequest } from "./origin";

/**
 * Enveloppe commune des routes API de la plateforme :
 * origine (CSRF) → session → limitation de débit → handler → erreurs JSON.
 */
type HandlerContext<P> = { request: Request; params: P; userId: string };

type Options = { rateLimit: { name: string } & RateLimitRule };

const NO_STORE = { "Cache-Control": "no-store" };

export function errorResponse(error: unknown): Response {
  if (isAppError(error)) {
    const body: ApiErrorBody = { error: { code: error.code, message: error.message, details: error.details } };
    return Response.json(body, { status: error.status, headers: NO_STORE });
  }
  console.error("[api] erreur inattendue", error);
  const body: ApiErrorBody = { error: { code: "INTERNAL", message: "Une erreur inattendue est survenue." } };
  return Response.json(body, { status: 500, headers: NO_STORE });
}

export function apiRoute<P>(options: Options, handler: (ctx: HandlerContext<P>) => Promise<unknown>) {
  return async (request: Request, segment: { params: Promise<P> }): Promise<Response> => {
    try {
      if (!isSameOriginRequest(request, env().APP_URL)) throw new AppError("FORBIDDEN", "Origine de la requête refusée.");

      const session = await getAuth().api.getSession({ headers: request.headers });
      if (!session) throw new AppError("UNAUTHENTICATED", "Connecte-toi pour jouer.");
      const userId = session.user.id;

      const { name, ...rule } = options.rateLimit;
      const limit = getRateLimiter(name, rule).consume(userId);
      if (!limit.ok) {
        throw new AppError("RATE_LIMITED", "Doucement ! Trop de requêtes en peu de temps.", {
          retryAfterMs: limit.retryAfterMs,
        });
      }

      const result = await handler({ request, params: await segment.params, userId });
      return Response.json(result, { headers: NO_STORE });
    } catch (error) {
      return errorResponse(error);
    }
  };
}

/** Lit un corps JSON en bornant sa taille (protège la mémoire du serveur). */
export async function readJson(request: Request, maxBytes = 4_096): Promise<unknown> {
  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > maxBytes) throw new AppError("BAD_REQUEST", "Requête trop volumineuse.");
  const text = await request.text();
  if (text.length > maxBytes) throw new AppError("BAD_REQUEST", "Requête trop volumineuse.");
  try {
    return JSON.parse(text) as unknown;
  } catch {
    throw new AppError("BAD_REQUEST", "Corps JSON invalide.");
  }
}
