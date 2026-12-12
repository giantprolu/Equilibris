import { NextResponse, type NextRequest } from "next/server";

/*
 * Back-office : redirection rapide vers la connexion quand il n'y a pas de cookie de session,
 * et en-têtes de protection. La vraie vérification (session en base) est faite par requireAdmin()
 * dans chaque page, action et route : ce filtre n'est qu'un premier rideau.
 */

const COOKIE = process.env.NODE_ENV === "production" ? "__Host-eq-admin" : "eq-admin";
const PUBLIC = ["/admin/connexion", "/admin/installation"];

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isPublic = PUBLIC.some((p) => pathname === p || pathname.startsWith(`${p}/`));

  const res =
    !isPublic && !request.cookies.has(COOKIE)
      ? NextResponse.redirect(new URL("/admin/connexion", request.url))
      : NextResponse.next();

  res.headers.set("X-Robots-Tag", "noindex, nofollow");
  res.headers.set("Cache-Control", "private, no-store");
  res.headers.set("X-Frame-Options", "DENY");
  res.headers.set("Referrer-Policy", "no-referrer");
  res.headers.set("X-Content-Type-Options", "nosniff");
  return res;
}

export const config = {
  matcher: ["/admin", "/admin/:path*"],
};
