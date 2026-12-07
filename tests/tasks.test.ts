import { afterAll, beforeEach, describe, expect, it } from 'vitest';

import { projectTasks, projects } from '@/db/schema';
import { nextStep, projectColor, projectInitials, PROJECT_PALETTE, taskProgress } from '@/lib/projects';
import { addTask, deleteTask, listTasks, toggleTask } from '@/lib/tasks';

import { testDb, truncate } from './db';

const { db, pool } = testDb();
let projectId: number;

beforeEach(async () => {
  await truncate(db, ['project_tasks', 'projects']);
  const [p] = await db.insert(projects).values({ name: 'Patchbay', status: 'w toku' }).returning();
  projectId = p!.id;
});

afterAll(async () => {
  await pool.end();
});

describe('zadania w projektach', () => {
  it('dodaje na końcu i trzyma kolejność', async () => {
    await addTask(db, projectId, 'Schemat bazy');
    await addTask(db, projectId, '  CRUD urządzeń  ');
    await addTask(db, projectId, 'Formularz');
    const tasks = await listTasks(db, projectId);
    expect(tasks.map((t) => t.text)).toEqual(['Schemat bazy', 'CRUD urządzeń', 'Formularz']);
    expect(tasks.map((t) => t.position)).toEqual([1, 2, 3]);
    expect(tasks.every((t) => !t.done && t.doneAt === null)).toBe(true);
  });

  it('nie dodaje pustego zadania ani do nieistniejącego projektu', async () => {
    expect(await addTask(db, projectId, '   ')).toBeNull();
    expect(await addTask(db, 999_999, 'x')).toBeNull();
    expect(await listTasks(db, projectId)).toHaveLength(0);
  });

  it('stare zadania (position = 0) zostają przed nowymi, w kolejności id', async () => {
    await db.insert(projectTasks).values([
      { projectId, text: 'stare 1' },
      { projectId, text: 'stare 2' },
    ]);
    await addTask(db, projectId, 'nowe');
    expect((await listTasks(db, projectId)).map((t) => t.text)).toEqual(['stare 1', 'stare 2', 'nowe']);
  });

  it('odhaczanie ustawia done_at, odznaczanie je czyści', async () => {
    const t = (await addTask(db, projectId, 'Zrobić'))!;
    const now = new Date('2026-11-21T12:00:00Z');
    const done = (await toggleTask(db, t.id, now))!;
    expect(done.done).toBe(true);
    expect(done.doneAt?.toISOString()).toBe(now.toISOString());
    const undone = (await toggleTask(db, t.id))!;
    expect(undone.done).toBe(false);
    expect(undone.doneAt).toBeNull();
  });

  it('usuwa tylko wskazane zadanie (i tylko z podanego projektu)', async () => {
    const a = (await addTask(db, projectId, 'a'))!;
    await addTask(db, projectId, 'b');
    const [other] = await db.insert(projects).values({ name: 'Inny' }).returning();
    await deleteTask(db, a.id, other!.id); // zły projekt — nic
    expect(await listTasks(db, projectId)).toHaveLength(2);
    await deleteTask(db, a.id, projectId);
    expect((await listTasks(db, projectId)).map((t) => t.text)).toEqual(['b']);
  });

  it('następny krok = pierwsze niezrobione według kolejności', async () => {
    const a = (await addTask(db, projectId, 'a'))!;
    await addTask(db, projectId, 'b');
    await addTask(db, projectId, 'c');
    await toggleTask(db, a.id);
    const tasks = await listTasks(db, projectId);
    expect(nextStep(tasks)?.text).toBe('b');
    expect(nextStep(tasks, 'zrobione')).toBeNull();
    expect(taskProgress(tasks)).toEqual({ done: 1, total: 3, pct: 33 });
    expect(nextStep([])).toBeNull();
  });
});

describe('kolory i inicjały projektów', () => {
  it('kolor z nazwy jest deterministyczny i z palety; zapisany ma pierwszeństwo', () => {
    const c = projectColor('Patchbay');
    expect(PROJECT_PALETTE).toContain(c);
    expect(projectColor('Patchbay')).toBe(c);
    expect(projectColor('Patchbay', '#123ABC')).toBe('#123ABC');
    expect(projectColor('Patchbay', 'zły')).toBe(c);
  });

  it('inicjały: dwie litery z nazwy', () => {
    expect(projectInitials('Menedżer baz danych')).toBe('MB');
    expect(projectInitials('LogiQ')).toBe('LQ');
    expect(projectInitials('MyMind')).toBe('MM');
    expect(projectInitials('patchbay')).toBe('PA');
    expect(projectInitials('Łódź')).toBe('ŁÓ');
  });
});
