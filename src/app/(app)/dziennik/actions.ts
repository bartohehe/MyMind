'use server';

import { revalidatePath } from 'next/cache';
import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db';
import { journalEntries, type Mood } from '@/db/schema';
import { requireUser } from '@/lib/auth/server';
import { today } from '@/lib/date';

export type EntryState = { status: 'idle' | 'ok' | 'error'; message: string; at: number };

const entrySchema = z.object({
  content: z.string().trim().min(1, 'Wpis jest pusty.').max(50_000, 'Wpis jest za długi.'),
  mood: z
    .string()
    .optional()
    .transform((v) => (v && /^[1-5]$/.test(v) ? (Number(v) as Mood) : null)),
  date: z
    .string()
    .optional()
    .refine((v) => !v || /^\d{4}-\d{2}-\d{2}$/.test(v), 'Zła data.'),
});

function revalidate() {
  revalidatePath('/dziennik');
  revalidatePath('/');
}

/** Nowy wpis (domyślnie na dziś) albo edycja istniejącego (z `id`). */
export async function saveEntry(_prev: EntryState, formData: FormData): Promise<EntryState> {
  await requireUser();
  const at = Date.now();
  const parsed = entrySchema.safeParse({
    content: formData.get('content') ?? '',
    mood: formData.get('mood') ?? undefined,
    date: formData.get('date') ?? undefined,
  });
  if (!parsed.success) return { status: 'error', message: parsed.error.issues[0]!.message, at };

  const { content, mood, date } = parsed.data;
  const id = Number(formData.get('id'));
  try {
    if (Number.isInteger(id) && id > 0) {
      await db
        .update(journalEntries)
        .set({ content, mood, ...(date ? { date } : {}) })
        .where(eq(journalEntries.id, id));
    } else {
      await db.insert(journalEntries).values({ content, mood, date: date || today() });
    }
  } catch (error) {
    console.error('saveEntry', error);
    return { status: 'error', message: 'Nie udało się zapisać wpisu.', at };
  }
  revalidate();
  return { status: 'ok', message: id > 0 ? 'Wpis zapisany' : 'Wpis zapisany', at };
}

export async function deleteEntry(id: number): Promise<void> {
  await requireUser();
  if (!Number.isInteger(id) || id <= 0) return;
  await db.delete(journalEntries).where(eq(journalEntries.id, id));
  revalidate();
}
