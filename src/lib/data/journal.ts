import 'server-only';

import { and, asc, desc, eq, gte, lte } from 'drizzle-orm';

import { db } from '@/db';
import { journalEntries, type JournalEntry } from '@/db/schema';

/** Wpisy z zakresu dat (włącznie), najnowsze pierwsze. */
export async function entriesBetween(from: string, to: string): Promise<JournalEntry[]> {
  return db
    .select()
    .from(journalEntries)
    .where(and(gte(journalEntries.date, from), lte(journalEntries.date, to)))
    .orderBy(desc(journalEntries.date), desc(journalEntries.createdAt));
}

export async function entriesOn(date: string): Promise<JournalEntry[]> {
  return db
    .select()
    .from(journalEntries)
    .where(eq(journalEntries.date, date))
    .orderBy(asc(journalEntries.createdAt));
}

/** Dni (YYYY-MM-DD), w których jest choć jeden wpis. */
export async function daysWithEntries(from: string, to: string): Promise<Set<string>> {
  const rows = await db
    .selectDistinct({ date: journalEntries.date })
    .from(journalEntries)
    .where(and(gte(journalEntries.date, from), lte(journalEntries.date, to)));
  return new Set(rows.map((r) => r.date));
}

export async function recentEntries(limit: number): Promise<JournalEntry[]> {
  return db.select().from(journalEntries).orderBy(desc(journalEntries.updatedAt)).limit(limit);
}
