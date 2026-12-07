import { LOCKOUT_MS, MAX_FAILED_ATTEMPTS } from './constants';

export type Attempt = { success: boolean; createdAt: Date };

export type LockState =
  | { locked: true; lockedUntil: Date; remaining: 0 }
  | { locked: false; lockedUntil: null; remaining: number };

/**
 * Liczy blokadę z historii prób (chronologicznie, najstarsza pierwsza).
 *
 * - 5 nieudanych prób w ciągu 15 minut → blokada na 15 minut od ostatniej z nich.
 * - Udane logowanie zeruje licznik.
 * - Po końcu blokady licznik startuje od zera.
 * - Seria nieudanych prób „przedawnia się" 15 minut po pierwszej z nich.
 *
 * Czysta funkcja — testowana bez bazy.
 */
export function computeLock(attempts: readonly Attempt[], now: Date): LockState {
  let count = 0;
  let first: number | null = null;
  let lockedUntil: number | null = null;

  for (const attempt of attempts) {
    const t = attempt.createdAt.getTime();

    if (attempt.success) {
      count = 0;
      first = null;
      lockedUntil = null;
      continue;
    }

    if (lockedUntil !== null) {
      if (t < lockedUntil) continue; // w trakcie blokady prób nie liczymy
      lockedUntil = null;
      count = 0;
      first = null;
    }

    if (first !== null && t - first > LOCKOUT_MS) {
      count = 0;
      first = null;
    }

    if (count === 0) first = t;
    count += 1;

    if (count >= MAX_FAILED_ATTEMPTS) {
      lockedUntil = t + LOCKOUT_MS;
      count = 0;
      first = null;
    }
  }

  const n = now.getTime();
  if (lockedUntil !== null && n < lockedUntil) {
    return { locked: true, lockedUntil: new Date(lockedUntil), remaining: 0 };
  }
  if (first !== null && n - first > LOCKOUT_MS) count = 0;

  return { locked: false, lockedUntil: null, remaining: MAX_FAILED_ATTEMPTS - count };
}

/** „Zostały 4 próby" / „Została 1 próba" / „Zostało 5 prób". */
export function remainingLabel(n: number): string {
  if (n === 1) return 'Została 1 próba';
  const few = n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14);
  return few ? `Zostały ${n} próby` : `Zostało ${n} prób`;
}

export function minutesLeft(lockedUntil: Date, now: Date): number {
  return Math.max(1, Math.ceil((lockedUntil.getTime() - now.getTime()) / 60_000));
}

export function lockedMessage(lockedUntil: Date, now = new Date()): string {
  return `Za dużo nieudanych prób. Logowanie jest zablokowane jeszcze przez ${minutesLeft(lockedUntil, now)} min. Hasło możesz też zresetować z konsoli serwera.`;
}
