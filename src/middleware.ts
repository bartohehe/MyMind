import { NextResponse, type NextRequest } from 'next/server';

import { SESSION_COOKIE } from '@/lib/auth/constants';

/**
 * Pierwsza linia obrony: bez ciasteczka sesji od razu na /login.
 * Middleware działa w runtime edge, gdzie nie ma sterownika Postgresa —
 * dlatego NIE sprawdza, czy sesja jest ważna. To robi requireUser()
 * (src/lib/auth/server.ts) w layoucie, stronach i server actions.
 */
export function middleware(request: NextRequest) {
  if (request.cookies.has(SESSION_COOKIE)) return NextResponse.next();

  const url = request.nextUrl.clone();
  const next = request.nextUrl.pathname + request.nextUrl.search;
  url.pathname = '/login';
  url.search = next === '/' ? '' : `?next=${encodeURIComponent(next)}`;
  return NextResponse.redirect(url);
}

export const config = {
  // Wszystko poza stroną logowania i plikami statycznymi.
  matcher: ['/((?!login|_next/static|_next/image|favicon\\.ico|icon\\.svg|apple-icon\\.png|robots\\.txt).*)'],
};
