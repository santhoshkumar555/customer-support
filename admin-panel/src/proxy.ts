import { NextRequest, NextResponse } from 'next/server';
import { TOKEN_COOKIE } from '@/lib/config';

/**
 * Routes that require authentication.
 * The matcher below limits middleware execution to these paths only,
 * keeping it out of static assets, API routes, and the login page itself.
 */
const PROTECTED_PREFIXES = ['/dashboard'];

export function proxy(request: NextRequest): NextResponse {
  const { pathname } = request.nextUrl;

  const isProtected = PROTECTED_PREFIXES.some((prefix) =>
    pathname.startsWith(prefix),
  );

  if (!isProtected) {
    return NextResponse.next();
  }

  const token = request.cookies.get(TOKEN_COOKIE)?.value;

  if (!token) {
    // Preserve the originally requested URL so we can redirect back after login
    const loginUrl = new URL('/login', request.url);
    loginUrl.searchParams.set('next', pathname);
    return NextResponse.redirect(loginUrl);
  }

  return NextResponse.next();
}

/**
 * Only run middleware on routes that could be protected.
 * Excludes: Next.js internals, static files, images, and the login route.
 */
export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|login|api).*)',
  ],
};
