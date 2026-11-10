/**
 * Protection CSRF des routes API de la plateforme (les Server Actions et les
 * routes Better Auth ont déjà la leur).
 *
 * Une requête qui modifie un état est acceptée uniquement si :
 *  - l'en-tête `Origin` correspond exactement à l'URL de l'application, ou
 *  - à défaut d'Origin, `Sec-Fetch-Site` vaut `same-origin`.
 * Couplé aux cookies `SameSite=Lax` de Better Auth, cela bloque les
 * formulaires et `fetch` envoyés depuis un autre site.
 */
export function isSameOriginRequest(request: Request, appUrl: string): boolean {
  const method = request.method.toUpperCase();
  if (method === "GET" || method === "HEAD" || method === "OPTIONS") return true;

  const expected = new URL(appUrl).origin;
  const origin = request.headers.get("origin");
  if (origin !== null) return origin === expected;

  return request.headers.get("sec-fetch-site") === "same-origin";
}
