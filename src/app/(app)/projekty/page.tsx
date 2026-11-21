import Link from 'next/link';

import { LinkGlyph, PlusGlyph, ProjectGlyph } from '@/components/glyphs';
import { ScreenHeader } from '@/components/screen-header';
import { PROJECT_STATUSES } from '@/db/schema';
import { requireUser } from '@/lib/auth/server';
import { listProjects, type ProjectWithTasks } from '@/lib/data/projects';
import { count, formatDayShort } from '@/lib/format';
import {
  linkHost,
  linkHref,
  projectColor,
  projectInitials,
  STATUS_GROUP_LABEL,
  taskProgress,
} from '@/lib/projects';

import { ProjectForm } from './project-form';
import { ProjectTools } from './project-tools';
import { StatusSwitch } from './status-switch';
import { TaskList } from './task-list';
import './projects.css';

export const dynamic = 'force-dynamic';

export default async function ProjectsPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; nowy?: string; edytuj?: string }>;
}) {
  await requireUser();
  const params = await searchParams;
  const all = await listProjects();

  const groups = PROJECT_STATUSES.map((status) => ({
    status,
    items: all.filter((p) => p.status === status),
  }));
  // Kolejność grup: w toku, pomysły, zrobione.
  groups.sort((a, b) => order(a.status) - order(b.status));

  const creating = params.nowy !== undefined || all.length === 0;
  const selected = creating
    ? undefined
    : (all.find((p) => p.id === Number(params.id)) ??
      groups.find((g) => g.items.length > 0)?.items[0]);
  const editing = selected && params.edytuj !== undefined;

  const counts = Object.fromEntries(groups.map((g) => [g.status, g.items.length]));

  return (
    <div className="page projects-page">
      <ScreenHeader
        title="Projekty"
        sub={`${counts['w toku']} w toku, ${count(counts['pomysł'] ?? 0, 'pomysł', 'pomysły', 'pomysłów')}, ${counts['zrobione']} zrobione`}
        tile="var(--project)"
        icon={<ProjectGlyph size={28} />}
        action={
          <Link href="/projekty?nowy" className="btn btn-primary">
            <PlusGlyph size={18} />
            <span>Nowy projekt</span>
          </Link>
        }
      />

      <div className={`projects-layout${params.id || creating ? ' has-selection' : ''}`}>
        <nav aria-label="Lista projektów" className="projects-nav">
          {groups.map((g) => (
            <section key={g.status} aria-labelledby={`g-${order(g.status)}`} className="pg">
              <h2 id={`g-${order(g.status)}`}>
                {STATUS_GROUP_LABEL[g.status]} <span>{g.items.length}</span>
              </h2>
              {g.items.length === 0 ? (
                <p className="pg-empty">Pusto.</p>
              ) : (
                <ul>
                  {g.items.map((p) => (
                    <li key={p.id}>
                      <ProjectRow project={p} current={p.id === selected?.id} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ))}
        </nav>

        {creating ? (
          <article aria-labelledby="pj-new" className="sheet pj-detail pj-form-sheet">
            <h2 id="pj-new" className="pj-form-title">
              Nowy projekt
            </h2>
            <ProjectForm project={null} />
          </article>
        ) : selected ? (
          <ProjectDetail key={selected.id} project={selected} editing={Boolean(editing)} />
        ) : null}
      </div>
    </div>
  );
}

function order(status: string) {
  return status === 'w toku' ? 0 : status === 'pomysł' ? 1 : 2;
}

function ProjectRow({ project, current }: { project: ProjectWithTasks; current: boolean }) {
  const prog = taskProgress(project.tasks);
  return (
    <Link
      href={`/projekty?id=${project.id}`}
      className="pj-row"
      aria-current={current ? 'true' : undefined}
      scroll={false}
    >
      <span aria-hidden="true" className="pj-tile" style={{ background: projectColor(project.name, project.color) }}>
        {projectInitials(project.name)}
      </span>
      <span className="pj-row-body">
        <span className="pj-row-top">
          <span className="pj-row-name">{project.name}</span>
          <span className="pj-row-progress">{prog.total ? `${prog.done} z ${prog.total}` : 'bez zadań'}</span>
        </span>
        <span aria-hidden="true" className="progress pj-row-bar">
          <span style={{ width: `${prog.pct}%` }} />
        </span>
      </span>
    </Link>
  );
}

function ProjectDetail({ project, editing }: { project: ProjectWithTasks; editing: boolean }) {
  const color = projectColor(project.name, project.color);
  const prog = taskProgress(project.tasks);
  const firstLink = project.links[0];

  return (
    <article aria-labelledby="pj-name" className="sheet pj-detail">
      <div className="pj-hero" style={{ background: color }}>
        <span aria-hidden="true" className="pj-hero-blob" />
        <span aria-hidden="true" className="pj-hero-tile" style={{ color }}>
          {projectInitials(project.name)}
        </span>
        <h2 id="pj-name">{project.name}</h2>
      </div>

      <div className="pj-content">
        {editing ? (
          <ProjectForm
            project={{
              id: project.id,
              name: project.name,
              description: project.description,
              status: project.status,
              links: project.links,
              dueDate: project.dueDate,
              color: project.color,
            }}
          />
        ) : (
          <div className="pj-about">
            {project.description ? (
              <p className="pj-desc">{project.description}</p>
            ) : (
              <p className="pj-desc muted">Bez opisu.</p>
            )}
            <div className="pj-meta">
              <StatusSwitch id={project.id} status={project.status} />
              {firstLink ? (
                <a href={linkHref(firstLink)} className="pj-link" target="_blank" rel="noreferrer">
                  <LinkGlyph size={16} />
                  {linkHost(firstLink)}
                </a>
              ) : null}
              {project.dueDate ? (
                <span className="muted pj-due">Termin: {formatDayShort(project.dueDate)}</span>
              ) : null}
            </div>
            {project.links.length > 1 ? (
              <ul className="pj-links">
                {project.links.slice(1).map((l) => (
                  <li key={l}>
                    <a href={linkHref(l)} target="_blank" rel="noreferrer">
                      {linkHost(l)}
                    </a>
                  </li>
                ))}
              </ul>
            ) : null}
            <ProjectTools id={project.id} name={project.name} />
          </div>
        )}

        <TaskList
          projectId={project.id}
          projectDone={project.status === 'zrobione'}
          progressLabel={
            prog.total ? `${prog.done} z ${prog.total} ${prog.total === 1 ? 'zadania' : 'zadań'} zrobione` : ''
          }
          tasks={project.tasks.map((t) => ({ id: t.id, text: t.text, done: t.done, position: t.position }))}
        />
      </div>
    </article>
  );
}
