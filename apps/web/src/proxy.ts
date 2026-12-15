import { type NextRequest, NextResponse } from 'next/server';

/**
 * The back office is for signed-in people: a page request without the refresh
 * cookie goes to the sign-in page. Deny by default: every page is covered
 * unless the matcher below leaves it out (sign-in, System status, the public
 * passport pages, the /api and /q rewrites, Next's own files). `passport/` keeps its
 * slash: the back office's /passports list stays signed-in only.
 *
 * This only checks that a session cookie is present, to avoid rendering a page that
 * would bounce. Whether the session is valid is the API's call, on every request.
 */
export function proxy(request: NextRequest) {
  if (request.cookies.has('refresh_token')) return NextResponse.next();
  return NextResponse.redirect(new URL('/login', request.url));
}

export const config = {
  matcher: [
    '/((?!api/|_next/static|_next/image|favicon\\.ico|robots\\.txt|login|status|passport/|q/).*)',
  ],
};
