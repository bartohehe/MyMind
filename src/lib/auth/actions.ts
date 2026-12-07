'use server';

import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';

import { db } from '@/db';
import { sessions } from '@/db/schema';

import { SESSION_COOKIE } from './constants';
import { hashToken } from './core';
import { clearSessionCookie } from './server';

/** „Wyloguj" — kasuje bieżącą sesję w bazie i ciasteczko. */
export async function logout(): Promise<void> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (token) await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  await clearSessionCookie();
  redirect('/login');
}
