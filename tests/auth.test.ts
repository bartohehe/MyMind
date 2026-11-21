import { eq } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { sessions, users } from '@/db/schema';
import { LOCKOUT_MS, REMEMBER_MS, safeNext } from '@/lib/auth/constants';
import {
  attemptLogin,
  changePassword,
  createSession,
  ensureInitialUser,
  hashToken,
  listSessions,
  revokeOtherSessions,
  validateSession,
} from '@/lib/auth/core';
import { computeLock, remainingLabel } from '@/lib/auth/lockout';
import { hashPassword, verifyPassword } from '@/lib/auth/password';

import { testDb, truncate } from './db';

const { db, pool } = testDb();
const T0 = new Date('2026-11-21T10:00:00Z');
const at = (ms: number) => new Date(T0.getTime() + ms);
const MIN = 60_000;

const login = (password: string, now: Date, extra: Partial<{ username: string; remember: boolean }> = {}) =>
  attemptLogin(db, {
    username: extra.username ?? 'bartek',
    password,
    remember: extra.remember ?? false,
    ip: '192.168.1.10',
    userAgent: 'vitest',
    now,
  });

beforeEach(async () => {
  await truncate(db, ['sessions', 'login_attempts', 'users']);
  await db.insert(users).values({ username: 'bartek', passwordHash: await hashPassword('dobre-haslo') });
});

afterAll(async () => {
  await pool.end();
});

describe('hasła', () => {
  it('hash to argon2id i weryfikuje się tylko poprawnym hasłem', async () => {
    const h = await hashPassword('tajne-haslo');
    expect(h.startsWith('$argon2id$')).toBe(true);
    expect(await verifyPassword(h, 'tajne-haslo')).toBe(true);
    expect(await verifyPassword(h, 'Tajne-haslo')).toBe(false);
    expect(await verifyPassword('to-nie-jest-hash', 'x')).toBe(false);
  });
});

describe('logowanie', () => {
  it('złe hasło: odmowa i licznik pozostałych prób', async () => {
    const r = await login('zle-haslo', T0);
    expect(r).toEqual({ ok: false, reason: 'invalid', remaining: 4 });
    expect(await db.select().from(sessions)).toHaveLength(0);
  });

  it('nieistniejący login wygląda tak samo jak złe hasło', async () => {
    const r = await login('dobre-haslo', T0, { username: 'ktos-inny' });
    expect(r).toEqual({ ok: false, reason: 'invalid', remaining: 4 });
  });

  it('dobre hasło: sesja, w bazie tylko hash tokenu', async () => {
    const r = await login('dobre-haslo', T0, { username: 'BARTEK' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const [row] = await db.select().from(sessions);
    expect(row!.tokenHash).toBe(hashToken(r.token));
    expect(row!.tokenHash).not.toContain(r.token);
    expect(r.token.length).toBeGreaterThanOrEqual(40);
  });

  it('5 nieudanych prób blokuje na 15 minut — nawet dobre hasło', async () => {
    for (let i = 0; i < 4; i++) {
      const r = await login('zle', at(i * MIN));
      expect(r).toMatchObject({ reason: 'invalid', remaining: 4 - i });
    }
    const fifth = await login('zle', at(4 * MIN));
    expect(fifth).toMatchObject({ ok: false, reason: 'locked' });

    const during = await login('dobre-haslo', at(10 * MIN));
    expect(during).toMatchObject({ ok: false, reason: 'locked' });
    if (!during.ok && during.reason === 'locked') {
      expect(during.lockedUntil.getTime()).toBe(at(4 * MIN + LOCKOUT_MS).getTime());
    }

    const after = await login('dobre-haslo', at(4 * MIN + LOCKOUT_MS + 1000));
    expect(after.ok).toBe(true);
  });

  it('udane logowanie zeruje licznik', async () => {
    await login('zle', at(0));
    await login('zle', at(MIN));
    expect((await login('dobre-haslo', at(2 * MIN))).ok).toBe(true);
    expect(await login('zle', at(3 * MIN))).toMatchObject({ remaining: 4 });
  });
});

describe('sesje', () => {
  it('wygasła sesja jest odrzucana', async () => {
    const { token, session } = await createSession(db, 1, { remember: true, userAgent: 'x', now: T0 });
    expect(session.expiresAt.getTime()).toBe(T0.getTime() + REMEMBER_MS);
    expect(await validateSession(db, token, at(REMEMBER_MS - MIN))).not.toBeNull();
    expect(await validateSession(db, token, at(REMEMBER_MS + 1))).toBeNull();
  });

  it('sesja bez „Zapamiętaj" wygasa po 24 h bezczynności, a aktywność ją przedłuża', async () => {
    const day = 24 * 60 * MIN;
    const idle = await createSession(db, 1, { remember: false, userAgent: 'x', now: T0 });
    expect(await validateSession(db, idle.token, at(day + MIN))).toBeNull();

    const { token } = await createSession(db, 1, { remember: false, userAgent: 'x', now: T0 });
    expect(await validateSession(db, token, at(20 * 60 * MIN))).not.toBeNull(); // przedłuża do 44 h
    expect(await validateSession(db, token, at(day + MIN))).not.toBeNull(); // bez przerwy > 24 h — OK
    // ostatnia aktywność o 25 h → ważna do 49 h
    expect(await validateSession(db, token, at(day + MIN + day + MIN))).toBeNull();
  });

  it('zły albo pusty token nie daje sesji', async () => {
    await createSession(db, 1, { remember: true, userAgent: 'x', now: T0 });
    expect(await validateSession(db, 'falszywy', T0)).toBeNull();
    expect(await validateSession(db, undefined, T0)).toBeNull();
  });

  it('„wyloguj ze wszystkich innych" zostawia tylko bieżącą', async () => {
    const a = await createSession(db, 1, { remember: true, userAgent: 'a', now: T0 });
    await createSession(db, 1, { remember: true, userAgent: 'b', now: T0 });
    await createSession(db, 1, { remember: false, userAgent: 'c', now: T0 });
    await revokeOtherSessions(db, 1, a.session.id);
    const left = await listSessions(db, 1, T0);
    expect(left.map((s) => s.id)).toEqual([a.session.id]);
  });

  it('zmiana hasła wymaga obecnego i wylogowuje inne urządzenia', async () => {
    const [user] = await db.select().from(users).where(eq(users.username, 'bartek'));
    const keep = await createSession(db, user!.id, { remember: true, userAgent: 'a', now: new Date() });
    await createSession(db, user!.id, { remember: true, userAgent: 'b', now: new Date() });

    const wrong = await changePassword(db, {
      user: user!,
      keepSessionId: keep.session.id,
      current: 'zle',
      next: 'nowe-haslo-1',
      repeat: 'nowe-haslo-1',
    });
    expect(wrong).toMatchObject({ ok: false, field: 'current' });

    const ok = await changePassword(db, {
      user: user!,
      keepSessionId: keep.session.id,
      current: 'dobre-haslo',
      next: 'nowe-haslo-1',
      repeat: 'nowe-haslo-1',
    });
    expect(ok).toEqual({ ok: true });
    expect((await db.select().from(sessions)).map((s) => s.id)).toEqual([keep.session.id]);
    expect((await login('nowe-haslo-1', new Date())).ok).toBe(true);
  });
});

describe('pierwsze konto', () => {
  it('zakłada konto z env tylko przy pustej tabeli', async () => {
    await truncate(db, ['users']);
    const log = () => {};
    expect(await ensureInitialUser(db, {}, log)).toBe('missing-env');
    expect(await ensureInitialUser(db, { username: 'ja', password: 'haslo-z-env' }, log)).toBe('created');
    expect(await ensureInitialUser(db, { username: 'ja', password: 'inne-haslo' }, log)).toBe('exists');
    const [u] = await db.select().from(users);
    expect(await verifyPassword(u!.passwordHash, 'haslo-z-env')).toBe(true);
  });
});

describe('czyste funkcje', () => {
  it('computeLock: seria przedawnia się po 15 minutach', () => {
    const fails = [0, 1, 2, 3].map((m) => ({ success: false, createdAt: at(m * MIN) }));
    expect(computeLock(fails, at(5 * MIN)).remaining).toBe(1);
    expect(computeLock(fails, at(16 * MIN)).remaining).toBe(5);
  });

  it('odmiana „próba"', () => {
    expect(remainingLabel(4)).toBe('Zostały 4 próby');
    expect(remainingLabel(1)).toBe('Została 1 próba');
    expect(remainingLabel(5)).toBe('Zostało 5 prób');
  });

  it('safeNext nie przepuszcza przekierowań poza aplikację', () => {
    expect(safeNext('/notatki?id=3')).toBe('/notatki?id=3');
    expect(safeNext('//evil.example')).toBe('/');
    expect(safeNext('https://evil.example')).toBe('/');
    expect(safeNext('/\\evil')).toBe('/');
    expect(safeNext(undefined)).toBe('/');
  });
});
