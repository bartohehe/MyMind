import type { Mood } from '@/db/schema';

/** Nastrój wpisu (opcjonalny) — 1 „źle" … 5 „świetnie". */
export const MOOD_LABEL: Record<Mood, string> = {
  1: 'Źle',
  2: 'Słabo',
  3: 'Neutralnie',
  4: 'Dobrze',
  5: 'Świetnie',
};

export const MOODS = [1, 2, 3, 4, 5] as const satisfies readonly Mood[];
