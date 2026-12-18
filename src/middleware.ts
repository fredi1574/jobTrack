import { getToken } from "next-auth/jwt";
import { NextResponse, type NextRequest } from "next/server";

const PROTECTED_ROUTES = ["/contacts", "/statistics", "/settings"];
const AUTH_ROUTES = ["/login", "/register"];

async function getSessionToken(request: NextRequest) {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret) {
    return undefined;
  }

  const hasSecureCookie =
    request.cookies.has("__Secure-next-auth.session-token") ||
    request.cookies.has("__Secure-next-auth.session-token.0");
  const hasPlainCookie =
    request.cookies.has("next-auth.session-token") ||
    request.cookies.has("next-auth.session-token.0");

  if (!hasSecureCookie && !hasPlainCookie) {
    return null;
  }

  const primary = await getToken({
    req: request,
    secret,
    secureCookie: hasSecureCookie,
  });
  if (primary) return primary;

  return getToken({
    req: request,
    secret,
    secureCookie: !hasSecureCookie,
  });
}

export async function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const token = await getSessionToken(request);

  // If NEXTAUTH_SECRET is missing in this runtime, fall back to Server Component
  // getServerAuthSession() checks instead of falsely rejecting valid sessions.
  if (token === undefined) {
    return NextResponse.next();
  }

  const isProtected = PROTECTED_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
  if (isProtected && !token) {
    const loginUrl = new URL("/login", request.url);
    loginUrl.searchParams.set("callbackUrl", `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  const isAuthRoute = AUTH_ROUTES.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`),
  );
  if (isAuthRoute && token) {
    return NextResponse.redirect(new URL("/", request.url));
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/contacts/:path*",
    "/statistics/:path*",
    "/settings/:path*",
    "/login",
    "/register",
  ],
};
