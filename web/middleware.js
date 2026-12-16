import { NextResponse } from "next/server";

const PROTECTED_PREFIXES = ["/dashboard"];
const SESSION_COOKIE = "psf_session";

// GUIDE-031: behind nginx, request.nextUrl carries the INTERNAL address (http://localhost:3000), so a redirect built
// from it sent people to https://localhost:3000/… . Build redirects from the address the browser actually used.
function publicUrl(request, pathname, params) {
  const h = request.headers;
  const host = (h.get("x-forwarded-host") || h.get("host") || request.nextUrl.host).split(",")[0].trim();
  const local = /^(localhost|127\.|\[::1\])/.test(host);
  const proto = (h.get("x-forwarded-proto") || (local ? "http" : "https")).split(",")[0].trim();
  const url = new URL(pathname, `${proto}://${host}`);
  for (const [k, v] of Object.entries(params || {})) url.searchParams.set(k, v);
  return url;
}

export function middleware(request) {
  const { pathname, searchParams } = request.nextUrl;

  const cookie = request.cookies.get(SESSION_COOKIE);
  // An empty-valued cookie is a cleared cookie — treat it as absent.
  const hasRefresh = Boolean(cookie && cookie.value);

  if (PROTECTED_PREFIXES.some((p) => pathname.startsWith(p))) {
    if (!hasRefresh) {
      return NextResponse.redirect(publicUrl(request, "/login", { next: pathname }));
    }
  }

  if (pathname === "/login" && hasRefresh) {
    // `?next=` means the app just bounced us out of a protected page because
    // the session is dead. The cookie may still linger for a moment; sending
    // the user back to /dashboard here creates an infinite redirect loop.
    // Let them reach the login form.
    const kickedOut = searchParams.has("next");
    if (!kickedOut) {
      return NextResponse.redirect(publicUrl(request, "/dashboard"));
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/login"],
};
