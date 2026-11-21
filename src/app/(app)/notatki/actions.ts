'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { eq, not } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db';
import { notes } from '@/db/schema';
import { requireUser } from '@/lib/auth/server';
import { parseTags } from '@/lib/tags';

export type NoteState = { status: 'idle' | 'ok' | 'error'; message: string; at: number };

const noteSchema = z.object({
  title: z.string().trim().max(200, 'Tytuł może mieć najwyżej 200 znaków.'),
  content: z.string().max(100_000, 'Notatka jest za długa (maks. 100 000 znaków).'),
  tags: z.string().max(1000),
});

function revalidate() {
  revalidatePath('/notatki');
  revalidatePath('/');
}

/** Zapis notatki: bez id — nowa (i przejście do niej), z id — edycja. */
export async function saveNote(_prev: NoteState, formData: FormData): Promise<NoteState> {
  await requireUser();
  const at = Date.now();
  const parsed = noteSchema.safeParse({
    title: formData.get('title') ?? '',
    content: formData.get('content') ?? '',
    tags: formData.get('tags') ?? '',
  });
  if (!parsed.success) return { status: 'error', message: parsed.error.issues[0]!.message, at };

  const { title, content } = parsed.data;
  if (!title && !content.trim()) {
    return { status: 'error', message: 'Pusta notatka — wpisz tytuł albo treść.', at };
  }
  const values = { title, content, tags: parseTags(parsed.data.tags) };
  const id = Number(formData.get('id'));

  let createdId: number | undefined;
  try {
    if (Number.isInteger(id) && id > 0) {
      await db.update(notes).set(values).where(eq(notes.id, id));
    } else {
      const [row] = await db.insert(notes).values(values).returning({ id: notes.id });
      createdId = row!.id;
    }
  } catch (error) {
    console.error('saveNote', error);
    return { status: 'error', message: 'Nie udało się zapisać notatki.', at };
  }

  revalidate();
  if (createdId) redirect(`/notatki?id=${createdId}`);
  return { status: 'ok', message: 'Zapisano', at };
}

export async function togglePin(id: number): Promise<void> {
  await requireUser();
  if (!Number.isInteger(id) || id <= 0) return;
  // updatedAt zostaje — przypięcie to nie edycja treści.
  const [row] = await db.select({ updatedAt: notes.updatedAt }).from(notes).where(eq(notes.id, id));
  if (!row) return;
  await db.update(notes).set({ pinned: not(notes.pinned), updatedAt: row.updatedAt }).where(eq(notes.id, id));
  revalidate();
}

export async function deleteNote(id: number): Promise<void> {
  await requireUser();
  if (!Number.isInteger(id) || id <= 0) return;
  await db.delete(notes).where(eq(notes.id, id));
  revalidate();
  redirect('/notatki');
}
