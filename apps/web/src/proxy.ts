import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/session-cookie";

const AUTH_PAGES = ["/login", "/signup"];

/**
 * Optimistic redirects based on the presence of the session cookie only.
 * Pages still verify the session with the API (see lib/session.ts).
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hasSession = request.cookies.has(SESSION_COOKIE);

  if (!hasSession && !AUTH_PAGES.includes(pathname)) {
    const url = new URL("/login", request.url);
    if (pathname !== "/") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  if (hasSession && (AUTH_PAGES.includes(pathname) || pathname === "/")) {
    return NextResponse.redirect(new URL("/overview", request.url));
  }
  return NextResponse.next();
}

export const config = {
  // Everything except public pages, Next internals and static files.
  matcher: ["/((?!_next/|invite/|book/|rdv/|logout|status|favicon.ico|.*\\.[a-z0-9]+$).*)"],
};
