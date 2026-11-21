'use server';

import { redirect } from 'next/navigation';

import { db } from '@/db';
import { safeNext } from '@/lib/auth/constants';
import { attemptLogin } from '@/lib/auth/core';
import { lockedMessage, remainingLabel } from '@/lib/auth/lockout';
import { requestMeta, setSessionCookie } from '@/lib/auth/server';

export type LoginState = { error: string; username: string };

export async function login(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const username = String(formData.get('username') ?? '').trim();
  const password = String(formData.get('password') ?? '');
  const remember = formData.get('remember') === 'on';
  const next = safeNext(formData.get('next'));

  if (!username) return { error: 'Wpisz login, żeby się zalogować.', username };
  if (!password) return { error: 'Wpisz hasło, żeby się zalogować.', username };

  const { ip, userAgent } = await requestMeta();
  const result = await attemptLogin(db, { username, password, remember, ip, userAgent });

  if (!result.ok) {
    if (result.reason === 'locked') {
      return { error: lockedMessage(result.lockedUntil), username };
    }
    return {
      error: `Nieprawidłowy login lub hasło. ${remainingLabel(result.remaining)}, potem logowanie zablokuje się na 15 minut.`,
      username,
    };
  }

  await setSessionCookie(result.token, result.session);
  redirect(next);
}
