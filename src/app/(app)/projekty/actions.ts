'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { eq } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db';
import { PROJECT_STATUSES, projects, type ProjectStatus } from '@/db/schema';
import { requireUser } from '@/lib/auth/server';
import { PROJECT_PALETTE } from '@/lib/projects';
import { addTask, deleteTask, toggleTask } from '@/lib/tasks';

export type FormState = { status: 'idle' | 'ok' | 'error'; message: string; at: number };

function revalidate() {
  revalidatePath('/projekty');
  revalidatePath('/');
}

const projectSchema = z.object({
  name: z.string().trim().min(1, 'Wpisz nazwę projektu.').max(120, 'Nazwa może mieć najwyżej 120 znaków.'),
  description: z.string().trim().max(5000, 'Opis jest za długi.'),
  status: z.enum(PROJECT_STATUSES),
  links: z.string().max(5000),
  dueDate: z
    .string()
    .trim()
    .refine((v) => v === '' || /^\d{4}-\d{2}-\d{2}$/.test(v), 'Zła data.')
    .transform((v) => (v === '' ? null : v)),
  color: z
    .string()
    .trim()
    .transform((v) => ((PROJECT_PALETTE as readonly string[]).includes(v) ? v : null)),
});

const linesToArray = (v: string) =>
  v
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 20);

/** Nowy projekt (bez id) albo edycja (z id). */
export async function saveProject(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser();
  const at = Date.now();
  const parsed = projectSchema.safeParse({
    name: formData.get('name') ?? '',
    description: formData.get('description') ?? '',
    status: formData.get('status') ?? 'pomysł',
    links: formData.get('links') ?? '',
    dueDate: formData.get('dueDate') ?? '',
    color: formData.get('color') ?? '',
  });
  if (!parsed.success) return { status: 'error', message: parsed.error.issues[0]!.message, at };

  const values = { ...parsed.data, links: linesToArray(parsed.data.links) };
  const id = Number(formData.get('id'));
  let createdId: number | undefined;
  try {
    if (Number.isInteger(id) && id > 0) {
      await db.update(projects).set(values).where(eq(projects.id, id));
    } else {
      const [row] = await db.insert(projects).values(values).returning({ id: projects.id });
      createdId = row!.id;
    }
  } catch (error) {
    console.error('saveProject', error);
    return { status: 'error', message: 'Nie udało się zapisać projektu.', at };
  }
  revalidate();
  redirect(`/projekty?id=${createdId ?? id}`);
}

export async function setProjectStatus(id: number, status: ProjectStatus): Promise<void> {
  await requireUser();
  if (!Number.isInteger(id) || id <= 0 || !PROJECT_STATUSES.includes(status)) return;
  await db.update(projects).set({ status }).where(eq(projects.id, id));
  revalidate();
}

/** Usuwa projekt razem z zadaniami (kaskada) — UI pyta o potwierdzenie. */
export async function deleteProject(id: number): Promise<void> {
  await requireUser();
  if (!Number.isInteger(id) || id <= 0) return;
  await db.delete(projects).where(eq(projects.id, id));
  revalidate();
  redirect('/projekty');
}

/* --------------------------------- Zadania -------------------------------- */

export async function addTaskAction(_prev: FormState, formData: FormData): Promise<FormState> {
  await requireUser();
  const at = Date.now();
  const projectId = Number(formData.get('projectId'));
  const text = String(formData.get('text') ?? '');
  if (!text.trim()) return { status: 'error', message: 'Wpisz treść zadania.', at };
  const task = await addTask(db, projectId, text);
  if (!task) return { status: 'error', message: 'Nie udało się dodać zadania.', at };
  revalidate();
  return { status: 'ok', message: '', at };
}

export async function toggleTaskAction(id: number): Promise<void> {
  await requireUser();
  if (!Number.isInteger(id) || id <= 0) return;
  await toggleTask(db, id);
  revalidate();
}

export async function deleteTaskAction(id: number, projectId: number): Promise<void> {
  await requireUser();
  if (!Number.isInteger(id) || id <= 0) return;
  await deleteTask(db, id, projectId);
  revalidate();
}
