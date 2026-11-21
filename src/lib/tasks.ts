import { and, asc, eq, sql } from 'drizzle-orm';

import { projectTasks, projects, type ProjectTask } from '@/db/schema';

import type { Db } from './auth/core';

/**
 * Zadania w projektach — logika bez Next.js (testowana na bazie testowej).
 * Kolejność: (position, id). Nowe zadanie trafia na koniec listy.
 * „Następny krok" nie jest zapisywany — liczy go nextStep() w lib/projects.ts.
 */

export const MAX_TASK_LENGTH = 500;

export async function listTasks(db: Db, projectId: number): Promise<ProjectTask[]> {
  return db
    .select()
    .from(projectTasks)
    .where(eq(projectTasks.projectId, projectId))
    .orderBy(asc(projectTasks.position), asc(projectTasks.id));
}

/** Dodaje zadanie na końcu. Zwraca null, gdy treść pusta albo projekt nie istnieje. */
export async function addTask(db: Db, projectId: number, rawText: string): Promise<ProjectTask | null> {
  const text = rawText.trim().slice(0, MAX_TASK_LENGTH);
  if (!text) return null;

  const [project] = await db.select({ id: projects.id }).from(projects).where(eq(projects.id, projectId));
  if (!project) return null;

  const [row] = await db
    .insert(projectTasks)
    .values({
      projectId,
      text,
      // Po największej pozycji w projekcie (stare zadania mają 0, więc nowe idą za nimi).
      position: sql`(SELECT COALESCE(MAX(${projectTasks.position}), 0) + 1 FROM ${projectTasks} WHERE ${projectTasks.projectId} = ${projectId})`,
    })
    .returning();
  await touchProject(db, projectId);
  return row ?? null;
}

/** Odhacza / odznacza. done_at = kiedy zrobione (null po odznaczeniu). */
export async function toggleTask(db: Db, taskId: number, now = new Date()): Promise<ProjectTask | null> {
  const [row] = await db
    .update(projectTasks)
    .set({
      done: sql`NOT ${projectTasks.done}`,
      doneAt: sql`CASE WHEN ${projectTasks.done} THEN NULL ELSE ${now.toISOString()}::timestamptz END`,
    })
    .where(eq(projectTasks.id, taskId))
    .returning();
  if (row) await touchProject(db, row.projectId);
  return row ?? null;
}

export async function deleteTask(db: Db, taskId: number, projectId?: number): Promise<void> {
  const where = projectId
    ? and(eq(projectTasks.id, taskId), eq(projectTasks.projectId, projectId))
    : eq(projectTasks.id, taskId);
  const [row] = await db.delete(projectTasks).where(where).returning({ projectId: projectTasks.projectId });
  if (row) await touchProject(db, row.projectId);
}

/** Praca nad zadaniami = projekt „ostatnio zmieniony" (sortowanie i „Ostatnio zapisane"). */
async function touchProject(db: Db, projectId: number) {
  await db.update(projects).set({ updatedAt: new Date() }).where(eq(projects.id, projectId));
}
