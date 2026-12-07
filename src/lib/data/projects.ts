import 'server-only';

import { asc, desc } from 'drizzle-orm';

import { db } from '@/db';
import { projectTasks, projects, type Project, type ProjectTask } from '@/db/schema';
import { sortTasks } from '@/lib/projects';

export type ProjectWithTasks = Project & { tasks: ProjectTask[] };

/** Wszystkie projekty z zadaniami (zadania w kolejności position, id). */
export async function listProjects(): Promise<ProjectWithTasks[]> {
  const [rows, tasks] = await Promise.all([
    db.select().from(projects).orderBy(desc(projects.updatedAt), desc(projects.id)),
    db.select().from(projectTasks).orderBy(asc(projectTasks.position), asc(projectTasks.id)),
  ]);
  const byProject = new Map<number, ProjectTask[]>();
  for (const task of tasks) {
    const list = byProject.get(task.projectId) ?? [];
    list.push(task);
    byProject.set(task.projectId, list);
  }
  return rows.map((p) => ({ ...p, tasks: sortTasks(byProject.get(p.id) ?? []) }));
}

export async function recentProjects(limit: number): Promise<Project[]> {
  return db.select().from(projects).orderBy(desc(projects.updatedAt)).limit(limit);
}
