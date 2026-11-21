'use server';

import { revalidatePath } from 'next/cache';
import { desc, eq, sql } from 'drizzle-orm';

import { db } from '@/db';
import { journalEntries, notes, projects } from '@/db/schema';
import { requireUser } from '@/lib/auth/server';
import { today } from '@/lib/date';
import { extractHashtags } from '@/lib/tags';

export type CaptureKind = 'note' | 'journal' | 'idea';

export type CaptureState = {
  status: 'idle' | 'ok' | 'error';
  message: string;
  /** Zmienia się przy każdym zapisie — komponent wie, że ma pokazać toast. */
  at: number;
};

const MAX = 20_000;

/** Pierwsza linia jako tytuł (gdy krótka), reszta jako treść. */
function split(text: string, maxTitle: number): { title: string; rest: string } {
  const [first = '', ...more] = text.split('\n');
  const line = first.trim();
  if (line.length <= maxTitle) return { title: line, rest: more.join('\n').trim() };
  return { title: '', rest: text };
}

/** „Co masz w głowie?" — zapis jako notatka, wpis do dziennika albo pomysł na projekt. */
export async function quickCapture(_prev: CaptureState, formData: FormData): Promise<CaptureState> {
  await requireUser();
  const text = String(formData.get('text') ?? '').trim();
  const kind = String(formData.get('kind') ?? 'note') as CaptureKind;
  const at = Date.now();

  if (!text) return { status: 'error', message: 'Najpierw coś wpisz.', at };
  if (text.length > MAX) return { status: 'error', message: 'Za długi tekst (maks. 20 000 znaków).', at };

  try {
    if (kind === 'journal') {
      // Jeden dzień = jeden wpis: gdy dziś już coś jest, dopisujemy na końcu.
      const date = today();
      const [last] = await db
        .select({ id: journalEntries.id })
        .from(journalEntries)
        .where(eq(journalEntries.date, date))
        .orderBy(desc(journalEntries.createdAt))
        .limit(1);
      if (last) {
        await db
          .update(journalEntries)
          .set({ content: sql`${journalEntries.content} || ${'\n\n' + text}` })
          .where(eq(journalEntries.id, last.id));
      } else {
        await db.insert(journalEntries).values({ date, content: text });
      }
      revalidatePath('/dziennik');
      revalidatePath('/');
      return { status: 'ok', message: 'Zapisano w dzienniku', at };
    }

    if (kind === 'idea') {
      const { title, rest } = split(text, 120);
      await db.insert(projects).values({
        name: title || `${text.slice(0, 117)}…`,
        description: rest,
        status: 'pomysł',
      });
      revalidatePath('/projekty');
      revalidatePath('/');
      return { status: 'ok', message: 'Zapisano w pomysłach', at };
    }

    const { title, rest } = split(text, 120);
    await db.insert(notes).values({ title, content: rest, tags: extractHashtags(text) });
    revalidatePath('/notatki');
    revalidatePath('/');
    return { status: 'ok', message: 'Zapisano w notatkach', at };
  } catch (error) {
    console.error('quickCapture', error);
    return { status: 'error', message: 'Nie udało się zapisać. Spróbuj jeszcze raz.', at };
  }
}
