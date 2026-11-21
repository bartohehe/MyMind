import { parseDate, toDateString } from './date';

/**
 * Formatowanie po polsku — interfejs jest tylko polski.
 * Wszystko liczone w strefie serwera (TZ w docker-compose.yml).
 */

const WEEKDAYS = ['niedziela', 'poniedziałek', 'wtorek', 'środa', 'czwartek', 'piątek', 'sobota'];
const WEEKDAYS_SHORT = ['niedz.', 'pon.', 'wt.', 'śr.', 'czw.', 'pt.', 'sob.'];
export const WEEKDAYS_MIN = ['Pn', 'Wt', 'Śr', 'Cz', 'Pt', 'So', 'Nd'];
const MONTHS_GEN = [
  'stycznia', 'lutego', 'marca', 'kwietnia', 'maja', 'czerwca',
  'lipca', 'sierpnia', 'września', 'października', 'listopada', 'grudnia',
];
const MONTHS_NOM = [
  'Styczeń', 'Luty', 'Marzec', 'Kwiecień', 'Maj', 'Czerwiec',
  'Lipiec', 'Sierpień', 'Wrzesień', 'Październik', 'Listopad', 'Grudzień',
];

export const capitalize = (s: string) => (s ? s[0]!.toUpperCase() + s.slice(1) : s);

const pad = (n: number) => String(n).padStart(2, '0');

export function weekdayShort(day: string): string {
  const d = parseDate(day);
  return d ? WEEKDAYS_SHORT[d.getDay()]! : '';
}

/** 'YYYY-MM-DD' → „Środa, 18 listopada" (rok tylko, gdy inny niż bieżący). */
export function formatDay(day: string, now = new Date()): string {
  const d = parseDate(day);
  if (!d) return day;
  const year = d.getFullYear() === now.getFullYear() ? '' : ` ${d.getFullYear()}`;
  return `${capitalize(WEEKDAYS[d.getDay()]!)}, ${d.getDate()} ${MONTHS_GEN[d.getMonth()]}${year}`;
}

/** „18 listopada" (+ rok, gdy inny niż bieżący). */
export function formatDayShort(day: string, now = new Date()): string {
  const d = parseDate(day);
  if (!d) return day;
  const year = d.getFullYear() === now.getFullYear() ? '' : ` ${d.getFullYear()}`;
  return `${d.getDate()} ${MONTHS_GEN[d.getMonth()]}${year}`;
}

/** „12 kwietnia 1995" — zawsze z rokiem. */
export function formatDateFull(day: string): string {
  const d = parseDate(day);
  return d ? `${d.getDate()} ${MONTHS_GEN[d.getMonth()]} ${d.getFullYear()}` : day;
}

/** „Listopad 2026". */
export function formatMonth(year: number, monthIndex: number): string {
  return `${MONTHS_NOM[monthIndex]} ${year}`;
}

export function formatTime(date: Date): string {
  return `${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

/**
 * Kiedy coś zapisano, po ludzku: „dziś, 07:12", „wczoraj, 22:14",
 * „pon., 19:40" (ostatni tydzień), „12 listopada".
 */
export function formatWhen(date: Date, now = new Date()): string {
  const day = toDateString(date);
  const today = toDateString(now);
  const diffDays = Math.round(
    (parseDate(today)!.getTime() - parseDate(day)!.getTime()) / 86_400_000,
  );
  if (diffDays === 0) return `dziś, ${formatTime(date)}`;
  if (diffDays === 1) return `wczoraj, ${formatTime(date)}`;
  if (diffDays > 1 && diffDays < 7) return `${WEEKDAYS_SHORT[date.getDay()]}, ${formatTime(date)}`;
  return formatDayShort(day, now);
}

/** „przed chwilą", „5 minut temu", „2 dni temu", „12 listopada". */
export function formatAgo(date: Date, now = new Date()): string {
  const minutes = Math.floor((now.getTime() - date.getTime()) / 60_000);
  if (minutes < 2) return 'przed chwilą';
  if (minutes < 60) return `${minutes} ${plural(minutes, 'minutę', 'minuty', 'minut')} temu`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} ${plural(hours, 'godzinę', 'godziny', 'godzin')} temu`;
  const days = Math.floor(hours / 24);
  if (days < 30) return days === 1 ? 'wczoraj' : `${days} dni temu`;
  return formatDayShort(toDateString(date), now);
}

/** Polska odmiana liczebników: 1 notatka, 2 notatki, 5 notatek. */
export function plural(n: number, one: string, few: string, many: string): string {
  if (n === 1) return one;
  const d = n % 10;
  const h = n % 100;
  return d >= 2 && d <= 4 && (h < 12 || h > 14) ? few : many;
}

export function count(n: number, one: string, few: string, many: string): string {
  return `${n} ${plural(n, one, few, many)}`;
}

export function formatNumber(value: number, fractionDigits = 0): string {
  return new Intl.NumberFormat('pl-PL', { maximumFractionDigits: fractionDigits }).format(value);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${formatNumber(bytes / 1024, 0)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${formatNumber(bytes / 1024 / 1024, 1)} MB`;
  return `${formatNumber(bytes / 1024 / 1024 / 1024, 2)} GB`;
}
