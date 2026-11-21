import { createHash, randomBytes } from 'node:crypto';

import { and, asc, eq, gt, lt, ne, sql } from 'drizzle-orm';
import type { NodePgDatabase } from 'drizzle-orm/node-postgres';

import * as schema from '@/db/schema';
import { loginAttempts, sessions, users, type Session, type User } from '@/db/schema';

import {
  BROWSER_SESSION_IDLE_MS,
  MIN_PASSWORD_LENGTH,
  REMEMBER_MS,
  TOUCH_INTERVAL_MS,
} from './constants';
import { computeLock, type LockState } from './lockout';
import { burnPasswordCheck, hashPassword, verifyPassword } from './password';

/**
 * Logika logowania niezależna od Next.js (bez cookies() i headers()) —
 * dzięki temu testy wołają ją bezpośrednio na bazie testowej.
 * Warstwa z ciasteczkami siedzi w ./server.ts.
 */
export type Db = NodePgDatabase<typeof schema>;

/* --------------------------------- Tokeny --------------------------------- */

/** 32 losowe bajty — trafia do ciasteczka i nigdzie więcej. */
export function newToken(): string {
  return randomBytes(32).toString('base64url');
}

/** W bazie trzymamy wyłącznie SHA-256 tokenu. */
export function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex');
}

/* -------------------------------- Blokada --------------------------------- */

export async function getLockState(db: Db, now = new Date()): Promise<LockState> {
  // Jedno konto → blokada globalna. Starsze próby i tak nie wpływają na wynik.
  const since = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const rows = await db
    .select({ success: loginAttempts.success, createdAt: loginAttempts.createdAt })
    .from(loginAttempts)
    .where(gt(loginAttempts.createdAt, since))
    .orderBy(asc(loginAttempts.createdAt), asc(loginAttempts.id));
  return computeLock(rows, now);
}

/* -------------------------------- Sesje ----------------------------------- */

export async function createSession(
  db: Db,
  userId: number,
  { remember, userAgent, now = new Date() }: { remember: boolean; userAgent: string; now?: Date },
): Promise<{ token: string; session: Session }> {
  const token = newToken();
  const expiresAt = new Date(now.getTime() + (remember ? REMEMBER_MS : BROWSER_SESSION_IDLE_MS));
  const [session] = await db
    .insert(sessions)
    .values({
      userId,
      tokenHash: hashToken(token),
      userAgent: userAgent.slice(0, 400),
      remember,
      createdAt: now,
      lastSeenAt: now,
      expiresAt,
    })
    .returning();
  return { token, session: session! };
}

/**
 * Sesja z tokenu z ciasteczka albo null (nie ma, wygasła). Ważną sesję „dotyka":
 * odświeża last_seen_at, a sesji bez „Zapamiętaj" przesuwa wygaśnięcie (24 h bezczynności).
 */
export async function validateSession(
  db: Db,
  token: string | undefined,
  now = new Date(),
): Promise<{ session: Session; user: User } | null> {
  if (!token) return null;

  const [row] = await db
    .select({ session: sessions, user: users })
    .from(sessions)
    .innerJoin(users, eq(users.id, sessions.userId))
    .where(eq(sessions.tokenHash, hashToken(token)))
    .limit(1);

  if (!row) return null;
  if (row.session.expiresAt.getTime() <= now.getTime()) return null;

  if (now.getTime() - row.session.lastSeenAt.getTime() > TOUCH_INTERVAL_MS) {
    const expiresAt = row.session.remember
      ? row.session.expiresAt
      : new Date(now.getTime() + BROWSER_SESSION_IDLE_MS);
    await db
      .update(sessions)
      .set({ lastSeenAt: now, expiresAt })
      .where(eq(sessions.id, row.session.id));
    row.session = { ...row.session, lastSeenAt: now, expiresAt };
  }

  return row;
}

export async function listSessions(db: Db, userId: number, now = new Date()): Promise<Session[]> {
  return db
    .select()
    .from(sessions)
    .where(and(eq(sessions.userId, userId), gt(sessions.expiresAt, now)))
    .orderBy(sql`${sessions.lastSeenAt} DESC`);
}

export async function revokeSession(db: Db, userId: number, sessionId: number): Promise<void> {
  await db.delete(sessions).where(and(eq(sessions.id, sessionId), eq(sessions.userId, userId)));
}

export async function revokeOtherSessions(db: Db, userId: number, keepId: number): Promise<void> {
  await db.delete(sessions).where(and(eq(sessions.userId, userId), ne(sessions.id, keepId)));
}

/* ------------------------------- Logowanie -------------------------------- */

export type LoginResult =
  | { ok: true; token: string; session: Session }
  | { ok: false; reason: 'invalid'; remaining: number }
  | { ok: false; reason: 'locked'; lockedUntil: Date };

export async function attemptLogin(
  db: Db,
  input: {
    username: string;
    password: string;
    remember: boolean;
    ip: string;
    userAgent: string;
    now?: Date;
  },
): Promise<LoginResult> {
  const now = input.now ?? new Date();
  const username = input.username.trim();

  const lock = await getLockState(db, now);
  if (lock.locked) return { ok: false, reason: 'locked', lockedUntil: lock.lockedUntil };

  const [user] = await db
    .select()
    .from(users)
    .where(sql`lower(${users.username}) = lower(${username})`)
    .limit(1);

  const valid = user
    ? await verifyPassword(user.passwordHash, input.password)
    : await burnPasswordCheck(input.password);

  await db.insert(loginAttempts).values({
    username: username.slice(0, 120),
    ip: input.ip.slice(0, 64),
    success: valid,
    createdAt: now,
  });

  if (!valid || !user) {
    const after = await getLockState(db, now);
    return after.locked
      ? { ok: false, reason: 'locked', lockedUntil: after.lockedUntil }
      : { ok: false, reason: 'invalid', remaining: after.remaining };
  }

  // Sprzątanie: wygasłe sesje nie są nikomu potrzebne.
  await db.delete(sessions).where(lt(sessions.expiresAt, now));

  const { token, session } = await createSession(db, user.id, {
    remember: input.remember,
    userAgent: input.userAgent,
    now,
  });
  return { ok: true, token, session };
}

/* ---------------------------------- Hasło --------------------------------- */

export type ChangePasswordResult =
  | { ok: true }
  | { ok: false; field: 'current' | 'next' | 'repeat'; message: string };

/** Zmiana hasła z profilu. Wylogowuje wszystkie inne urządzenia. */
export async function changePassword(
  db: Db,
  {
    user,
    keepSessionId,
    current,
    next,
    repeat,
  }: { user: User; keepSessionId: number; current: string; next: string; repeat: string },
): Promise<ChangePasswordResult> {
  if (!(await verifyPassword(user.passwordHash, current))) {
    return { ok: false, field: 'current', message: 'Obecne hasło się nie zgadza.' };
  }
  if (next.length < MIN_PASSWORD_LENGTH) {
    return {
      ok: false,
      field: 'next',
      message: `Nowe hasło musi mieć co najmniej ${MIN_PASSWORD_LENGTH} znaków.`,
    };
  }
  if (next !== repeat) {
    return { ok: false, field: 'repeat', message: 'Hasła nie są takie same.' };
  }

  await db
    .update(users)
    .set({ passwordHash: await hashPassword(next), passwordChangedAt: new Date() })
    .where(eq(users.id, user.id));
  await revokeOtherSessions(db, user.id, keepSessionId);
  return { ok: true };
}

/* ------------------------------ Pierwsze konto ---------------------------- */

/**
 * Gdy tabela users jest pusta, zakłada konto z MYMIND_USERNAME / MYMIND_PASSWORD.
 * Istniejącego konta nigdy nie zmienia — od tego jest `npm run reset-password`.
 */
export async function ensureInitialUser(
  db: Db,
  env: { username?: string; password?: string },
  log: (message: string) => void = console.log,
): Promise<'exists' | 'created' | 'missing-env'> {
  const [{ count }] = (await db.select({ count: sql<number>`count(*)::int` }).from(users)) as [
    { count: number },
  ];
  if (count > 0) return 'exists';

  const username = env.username?.trim();
  const password = env.password;
  if (!username || !password) {
    log(
      '[auth] UWAGA: brak konta, a MYMIND_USERNAME / MYMIND_PASSWORD nie są ustawione. ' +
        'Ustaw je albo załóż konto: docker exec -it mymind npm run reset-password',
    );
    return 'missing-env';
  }

  await db
    .insert(users)
    .values({ username, passwordHash: await hashPassword(password) })
    .onConflictDoNothing();
  log(`[auth] Utworzono konto „${username}" ze zmiennych środowiska.`);
  return 'created';
}
