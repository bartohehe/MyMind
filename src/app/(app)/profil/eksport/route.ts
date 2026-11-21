import { getTableName, type Table } from 'drizzle-orm';

import { db } from '@/db';
import * as schema from '@/db/schema';
import { requireUser } from '@/lib/auth/server';
import { today } from '@/lib/date';

export const dynamic = 'force-dynamic';

/**
 * Eksport wszystkich danych jako JSON — także tabel, których interfejs już nie
 * używa (aktywność, kalendarz, to-do). Bez haseł, sesji i prób logowania.
 */
const TABLES: Table[] = [
  schema.profile,
  schema.notes,
  schema.journalEntries,
  schema.projects,
  schema.projectTasks,
  schema.medications,
  schema.medicationLogs,
  schema.todos,
  schema.events,
  schema.activityDays,
  schema.workouts,
];

export async function GET() {
  const { user } = await requireUser();

  const data: Record<string, unknown[]> = {};
  for (const table of TABLES) {
    data[getTableName(table)] = await db.select().from(table);
  }

  const body = JSON.stringify(
    {
      app: 'MyMind',
      exportedAt: new Date().toISOString(),
      account: { username: user.username, createdAt: user.createdAt },
      tables: data,
    },
    null,
    2,
  );

  return new Response(body, {
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Content-Disposition': `attachment; filename="mymind-eksport-${today()}.json"`,
      'Cache-Control': 'no-store',
    },
  });
}
