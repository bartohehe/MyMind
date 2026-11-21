/**
 * Stałe logowania. Ten plik importuje też middleware (runtime edge), więc
 * nie może sięgać do bazy ani do modułów Node.
 */
export const SESSION_COOKIE = 'mymind_session';

/** „Zapamiętaj to urządzenie" — sesja ważna 30 dni od zalogowania. */
export const REMEMBER_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * Bez „Zapamiętaj": ciasteczko sesyjne (znika z zamknięciem przeglądarki),
 * a w bazie sesja wygasa po 24 h bezczynności — na wypadek przeglądarki,
 * która przywraca karty razem z ciasteczkami sesyjnymi.
 */
export const BROWSER_SESSION_IDLE_MS = 24 * 60 * 60 * 1000;

/** Co ile najwyżej odświeżamy last_seen_at (żeby nie pisać do bazy przy każdym żądaniu). */
export const TOUCH_INTERVAL_MS = 5 * 60 * 1000;

export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_MS = 15 * 60 * 1000;

export const MIN_PASSWORD_LENGTH = 8;

/** Bezpieczny adres powrotu po zalogowaniu: tylko ścieżki tej aplikacji. */
export function safeNext(value: unknown): string {
  if (typeof value !== 'string') return '/';
  if (!value.startsWith('/') || value.startsWith('//') || value.startsWith('/\\')) return '/';
  if (value.startsWith('/login')) return '/';
  return value;
}
