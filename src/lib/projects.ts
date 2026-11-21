import type { ProjectStatus } from '@/db/schema';

/** Paleta kafelków projektów (kolejność ma znaczenie — od niej zależy kolor z nazwy). */
export const PROJECT_PALETTE = [
  '#FFC25C',
  '#FF8F84',
  '#7CC4FF',
  '#C8D0FF',
  '#FFC9B5',
  '#D9C6FF',
  '#FFE36E',
  '#BDEFD3',
] as const;

/** Kolor projektu: zapisany albo deterministycznie z nazwy (ten sam projekt = zawsze ten sam kolor). */
export function projectColor(name: string, color?: string | null): string {
  if (color && /^#[0-9a-f]{6}$/i.test(color)) return color;
  let h = 0;
  for (const ch of name.trim().toLowerCase()) h = (h * 31 + ch.codePointAt(0)!) >>> 0;
  return PROJECT_PALETTE[h % PROJECT_PALETTE.length]!;
}

/** Dwie litery z nazwy: „Patchbay" → „PA", „Menedżer baz danych" → „MB", „LogiQ" → „LQ". */
export function projectInitials(name: string): string {
  const words = name.trim().split(/[\s\-_/]+/).filter(Boolean);
  if (words.length === 0) return '?';
  if (words.length >= 2) return (first(words[0]!) + first(words[1]!)).toUpperCase();
  const word = words[0]!;
  // Jedno słowo z wielką literą w środku (LogiQ, MyMind) → pierwsza i ta wielka.
  const inner = [...word.slice(1)].find((ch) => ch !== ch.toLowerCase());
  return (first(word) + (inner ?? [...word][1] ?? '')).toUpperCase();
}

const first = (word: string) => [...word][0] ?? '';

export type TaskLike = { id: number; done: boolean; position: number; text: string };

/** Kolejność zadań: position, potem id (stare zadania mają position = 0). */
export function sortTasks<T extends TaskLike>(tasks: readonly T[]): T[] {
  return [...tasks].sort((a, b) => a.position - b.position || a.id - b.id);
}

/**
 * „Następny krok" = pierwsze niezrobione zadanie w kolejności. Nie jest nigdzie
 * zapisywany. Projekt „zrobione" nie ma następnego kroku.
 */
export function nextStep<T extends TaskLike>(tasks: readonly T[], status?: ProjectStatus): T | null {
  if (status === 'zrobione') return null;
  return sortTasks(tasks).find((t) => !t.done) ?? null;
}

export function taskProgress(tasks: readonly { done: boolean }[]) {
  const total = tasks.length;
  const done = tasks.filter((t) => t.done).length;
  return { done, total, pct: total === 0 ? 0 : Math.round((100 * done) / total) };
}

export const STATUS_LABEL: Record<ProjectStatus, string> = {
  'w toku': 'W toku',
  pomysł: 'Pomysł',
  zrobione: 'Zrobione',
};

export const STATUS_GROUP_LABEL: Record<ProjectStatus, string> = {
  'w toku': 'W toku',
  pomysł: 'Pomysły',
  zrobione: 'Zrobione',
};

/** Host z pierwszego linku, np. „patchbay.home.arpa". */
export function linkHost(url: string): string {
  try {
    return new URL(/^[a-z]+:\/\//i.test(url) ? url : `https://${url}`).host;
  } catch {
    return url;
  }
}

export function linkHref(url: string): string {
  return /^[a-z]+:\/\//i.test(url) ? url : `https://${url}`;
}
