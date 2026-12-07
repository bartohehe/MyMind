import { hash, verify } from '@node-rs/argon2';

/**
 * Hasła: argon2id (domyślny algorytm @node-rs/argon2) z parametrami z zaleceń
 * OWASP — 19 MiB pamięci, 2 przebiegi. Na Raspberry Pi 5 to kilkadziesiąt ms.
 *
 * Te same parametry ma scripts/reset-password.mjs — zmieniasz tu, zmień i tam.
 * Stare hashe i tak dalej się weryfikują (parametry są zapisane w samym hashu).
 */
export const ARGON2_OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 } as const;

export function hashPassword(password: string): Promise<string> {
  return hash(password, ARGON2_OPTIONS);
}

export async function verifyPassword(passwordHash: string, password: string): Promise<boolean> {
  try {
    return await verify(passwordHash, password);
  } catch {
    // Uszkodzony hash w bazie traktujemy jak złe hasło, a nie jak błąd serwera.
    return false;
  }
}

let dummyHash: Promise<string> | undefined;

/**
 * Gdy login nie istnieje, i tak liczymy argon2 — odpowiedź trwa tyle samo,
 * więc po czasie nie da się zgadnąć, czy login jest poprawny.
 */
export async function burnPasswordCheck(password: string): Promise<false> {
  dummyHash ??= hashPassword('mymind-nieistniejace-konto');
  await verifyPassword(await dummyHash, password);
  return false;
}
