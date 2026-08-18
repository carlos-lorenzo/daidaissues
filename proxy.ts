import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { SESSION_COOKIE_NAME, verifySessionToken } from "@/lib/auth/session";

// Next.js 16 renamed "middleware" to "proxy" (same underlying feature).
// This is the single line of defense for the shared-password gate: every
// request except the ones excluded by `matcher` below must carry a valid
// `lab_session` cookie.
export async function proxy(request: NextRequest) {
  const token = request.cookies.get(SESSION_COOKIE_NAME)?.value;
  const isAuthenticated = await verifySessionToken(token);

  if (isAuthenticated) {
    return NextResponse.next();
  }

  if (request.nextUrl.pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "No autenticado." }, { status: 401 });
  }

  const loginUrl = new URL("/login", request.url);
  loginUrl.searchParams.set("next", request.nextUrl.pathname);
  return NextResponse.redirect(loginUrl);
}

export const config = {
  matcher: [
    // Exclude the login page, the login/logout API routes, and Next.js internals/static assets.
    "/((?!login|api/auth/login|api/auth/logout|_next/static|_next/image|favicon.ico).*)",
  ],
};
