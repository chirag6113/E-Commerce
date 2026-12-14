import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/server/auth";

/**
 * Optimistic gate only: sends visitors without a session cookie to the login page.
 * Every admin page and server action still verifies the session itself (requireAdmin).
 */
export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (pathname.startsWith("/admin/login")) return NextResponse.next();
  if (!request.cookies.has(SESSION_COOKIE)) {
    return NextResponse.redirect(new URL("/admin/login", request.url));
  }
  return NextResponse.next();
}

export const config = { matcher: ["/admin/:path*"] };
