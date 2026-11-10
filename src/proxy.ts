import { getSessionCookie } from "better-auth/cookies";
import { type NextRequest, NextResponse } from "next/server";

/**
 * Vérification « optimiste » : sans cookie de session, on redirige tout de
 * suite vers la connexion. La vraie vérification (session valide en base) est
 * faite dans chaque page et chaque route API via `getCurrentUser()`.
 */
export function proxy(request: NextRequest) {
  if (!getSessionCookie(request)) {
    const url = request.nextUrl.clone();
    url.pathname = "/connexion";
    url.search = `?retour=${encodeURIComponent(request.nextUrl.pathname + request.nextUrl.search)}`;
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
}

export const config = {
  // Pages réservées aux joueurs connectés (complété aux étapes suivantes).
  matcher: ["/profil/:path*", "/portefeuille/:path*", "/historique/:path*"],
};
