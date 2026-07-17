import { NextResponse } from "next/server";

const PROTECTED_PREFIXES = ["/dashboard"];
const REFRESH_COOKIE = "psf_refresh";

export function middleware(request) {
  const { pathname, searchParams } = request.nextUrl;

  const cookie = request.cookies.get(REFRESH_COOKIE);
  // An empty-valued cookie is a cleared cookie — treat it as absent.
  const hasRefresh = Boolean(cookie && cookie.value);

  if (PROTECTED_PREFIXES.some((p) => pathname.startsWith(p))) {
    if (!hasRefresh) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }
  }

  if (pathname === "/login" && hasRefresh) {
    // `?next=` means the app just bounced us out of a protected page because
    // the session is dead. The cookie may still linger for a moment; sending
    // the user back to /dashboard here creates an infinite redirect loop.
    // Let them reach the login form.
    const kickedOut = searchParams.has("next");
    if (!kickedOut) {
      const url = request.nextUrl.clone();
      url.pathname = "/dashboard";
      return NextResponse.redirect(url);
    }
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/login"],
};
