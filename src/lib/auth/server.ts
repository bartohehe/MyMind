import 'server-only';

import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { cache } from 'react';

import { db } from '@/db';
import type { Session, User } from '@/db/schema';

import { SESSION_COOKIE } from './constants';
import { validateSession } from './core';

/**
 * Warstwa Next.js nad ./core.ts: ciasteczka, nagłówki, przekierowania.
 *
 * Middleware sprawdza tylko, czy ciasteczko w ogóle jest (edge nie ma dostępu
 * do Postgresa). Pełna walidacja w bazie dzieje się tutaj — w layoucie
 * chronionej części, na każdej stronie i na początku każdej server action.
 */

/** Jedno zapytanie na żądanie, niezależnie od tego, ile miejsc pyta o sesję. */
export const getCurrentSession = cache(async (): Promise<{ session: Session; user: User } | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  return validateSession(db, token);
});

/** Zalogowany użytkownik albo przekierowanie na /login. */
export async function requireUser(): Promise<{ session: Session; user: User }> {
  const current = await getCurrentSession();
  if (!current) redirect('/login');
  return current;
}

/**
 * `secure` tylko przy HTTPS — w sieci domowej aplikacja często chodzi po
 * zwykłym HTTP, a ciasteczko secure by wtedy w ogóle nie wróciło.
 * MYMIND_SECURE_COOKIES=true|false wymusza ustawienie.
 */
async function isHttps(): Promise<boolean> {
  const forced = process.env.MYMIND_SECURE_COOKIES;
  if (forced === 'true') return true;
  if (forced === 'false') return false;
  const h = await headers();
  return (h.get('x-forwarded-proto') ?? '').split(',')[0]?.trim() === 'https';
}

export async function setSessionCookie(token: string, session: Session): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: 'lax',
    secure: await isHttps(),
    path: '/',
    // Bez „Zapamiętaj" brak expires = ciasteczko sesji przeglądarki.
    ...(session.remember ? { expires: session.expiresAt } : {}),
  });
}

export async function clearSessionCookie(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

export async function requestMeta(): Promise<{ ip: string; userAgent: string; host: string }> {
  const h = await headers();
  const ip = (h.get('x-forwarded-for') ?? '').split(',')[0]?.trim() || h.get('x-real-ip') || '';
  return { ip, userAgent: h.get('user-agent') ?? '', host: h.get('host') ?? '' };
}
