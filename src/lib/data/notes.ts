import 'server-only';

import { desc, eq } from 'drizzle-orm';

import { db } from '@/db';
import { notes, type Note } from '@/db/schema';

/** Przypięte na górze, potem ostatnio edytowane. */
export async function listNotes(): Promise<Note[]> {
  return db.select().from(notes).orderBy(desc(notes.pinned), desc(notes.updatedAt), desc(notes.id));
}

export async function getNote(id: number): Promise<Note | undefined> {
  const [row] = await db.select().from(notes).where(eq(notes.id, id)).limit(1);
  return row;
}

export async function recentNotes(limit: number): Promise<Note[]> {
  return db.select().from(notes).orderBy(desc(notes.updatedAt)).limit(limit);
}
