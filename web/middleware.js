import { NextResponse } from "next/server";

const PROTECTED_PREFIXES = ["/dashboard"];
const AUTH_REDIRECT_PATHS = ["/login"];
const REFRESH_COOKIE = "psf_refresh";

export function middleware(request) {
  const { pathname } = request.nextUrl;
  const hasRefresh = request.cookies.get(REFRESH_COOKIE);

  if (PROTECTED_PREFIXES.some((p) => pathname.startsWith(p))) {
    if (!hasRefresh) {
      const url = request.nextUrl.clone();
      url.pathname = "/login";
      url.searchParams.set("next", pathname);
      return NextResponse.redirect(url);
    }
  }

  if (
    AUTH_REDIRECT_PATHS.includes(pathname) &&
    hasRefresh &&
    pathname === "/login"
  ) {
    const url = request.nextUrl.clone();
    url.pathname = "/dashboard";
    return NextResponse.redirect(url);
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/login"],
};
