/**
 * Daty dzienne trzymamy jako tekst 'YYYY-MM-DD' liczony w LOKALNEJ strefie
 * serwera (na Pi ustaw TZ w docker-compose.yml). Dzięki temu „dzisiaj" zmienia
 * się o lokalnej północy — na tym opiera się automatyczny reset „Leków na dziś".
 * Formatowanie dla ludzi: lib/format.ts.
 */

export function toDateString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/** Dzisiejsza data lokalna jako 'YYYY-MM-DD'. */
export function today(): string {
  return toDateString(new Date());
}

/** 'YYYY-MM-DD' -> Date o lokalnej północy (bez przesunięć strefowych). */
export function parseDate(value: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return null;
  const date = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]));
  return Number.isNaN(date.getTime()) ? null : date;
}

export function addDays(value: string, days: number): string {
  const date = parseDate(value) ?? new Date();
  date.setDate(date.getDate() + days);
  return toDateString(date);
}

/** Poniedziałek tygodnia, w którym leży data. */
export function startOfWeek(value: string): string {
  const date = parseDate(value) ?? new Date();
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return toDateString(date);
}

/** Pełne lata od daty urodzenia; null, gdy daty brak albo jest z przyszłości. */
export function ageFrom(birthDate: string): number | null {
  const birth = parseDate(birthDate);
  if (!birth) return null;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const beforeBirthday =
    now.getMonth() < birth.getMonth() ||
    (now.getMonth() === birth.getMonth() && now.getDate() < birth.getDate());
  if (beforeBirthday) age -= 1;
  return age >= 0 ? age : null;
}
