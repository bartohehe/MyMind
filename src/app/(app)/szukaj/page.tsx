import Link from 'next/link';
import { desc, ilike, or } from 'drizzle-orm';

import { JournalGlyph, NoteGlyph, ProjectGlyph, SearchGlyph } from '@/components/glyphs';
import { ScreenHeader } from '@/components/screen-header';
import { db } from '@/db';
import { journalEntries, notes, projects } from '@/db/schema';
import { requireUser } from '@/lib/auth/server';
import { count, formatDay, formatWhen } from '@/lib/format';
import { STATUS_LABEL } from '@/lib/projects';
import { noteExcerpt, noteTitle } from '@/lib/tags';

import './search.css';

export const dynamic = 'force-dynamic';

const LIMIT = 30;

/** Wzorzec ILIKE z tekstu użytkownika — %, _ i \ traktujemy dosłownie. */
const like = (q: string) => `%${q.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;

/** Fragment tekstu wokół pierwszego trafienia. */
function snippet(text: string, q: string): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  const i = flat.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return flat.slice(0, 180);
  const start = Math.max(0, i - 60);
  return `${start > 0 ? '…' : ''}${flat.slice(start, start + 180)}${start + 180 < flat.length ? '…' : ''}`;
}

export default async function SearchPage({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await requireUser();
  const q = ((await searchParams).q ?? '').trim().slice(0, 200);

  const [n, j, p] = q
    ? await Promise.all([
        db
          .select()
          .from(notes)
          .where(or(ilike(notes.title, like(q)), ilike(notes.content, like(q))))
          .orderBy(desc(notes.updatedAt))
          .limit(LIMIT),
        db
          .select()
          .from(journalEntries)
          .where(ilike(journalEntries.content, like(q)))
          .orderBy(desc(journalEntries.date))
          .limit(LIMIT),
        db
          .select()
          .from(projects)
          .where(or(ilike(projects.name, like(q)), ilike(projects.description, like(q))))
          .orderBy(desc(projects.updatedAt))
          .limit(LIMIT),
      ])
    : [[], [], []];

  const total = n.length + j.length + p.length;

  return (
    <div className="page page-narrow search-page">
      <ScreenHeader
        title="Szukaj"
        sub={q ? `${count(total, 'wynik', 'wyniki', 'wyników')} dla „${q}"` : 'W notatkach, dzienniku i projektach'}
        tile="var(--note)"
        icon={<SearchGlyph size={28} />}
      />

      <form action="/szukaj" role="search" className="search-form">
        <label htmlFor="sq" className="sr">
          Szukaj
        </label>
        <input id="sq" name="q" type="search" className="input" defaultValue={q} autoFocus={!q} />
        <button type="submit" className="btn btn-primary">
          Szukaj
        </button>
      </form>

      {q && total === 0 ? (
        <p className="sheet search-empty">Nic nie znaleziono. Spróbuj krótszego słowa.</p>
      ) : null}

      {n.length > 0 ? (
        <Group title="Notatki" icon={<NoteGlyph />} kind="note">
          {n.map((x) => (
            <Hit
              key={x.id}
              href={`/notatki?id=${x.id}`}
              title={noteTitle(x)}
              meta={formatWhen(x.updatedAt)}
              text={snippet(noteExcerpt(x) || x.content, q)}
            />
          ))}
        </Group>
      ) : null}
      {j.length > 0 ? (
        <Group title="Dziennik" icon={<JournalGlyph />} kind="journal">
          {j.map((x) => (
            <Hit
              key={x.id}
              href={`/dziennik?m=${x.date.slice(0, 7)}#wpis-${x.id}`}
              title={formatDay(x.date)}
              meta="Dziennik"
              text={snippet(x.content, q)}
            />
          ))}
        </Group>
      ) : null}
      {p.length > 0 ? (
        <Group title="Projekty" icon={<ProjectGlyph />} kind="project">
          {p.map((x) => (
            <Hit
              key={x.id}
              href={`/projekty?id=${x.id}`}
              title={x.name}
              meta={STATUS_LABEL[x.status]}
              text={snippet(x.description, q)}
            />
          ))}
        </Group>
      ) : null}
    </div>
  );
}

function Group({
  title,
  icon,
  kind,
  children,
}: {
  title: string;
  icon: React.ReactNode;
  kind: string;
  children: React.ReactNode;
}) {
  return (
    <section aria-label={title} className="sheet search-group">
      <h2 className="sheet-h search-group-h">
        <span aria-hidden="true" className={`search-icon search-${kind}`}>
          {icon}
        </span>
        {title}
      </h2>
      <ul>{children}</ul>
    </section>
  );
}

function Hit({ href, title, meta, text }: { href: string; title: string; meta: string; text: string }) {
  return (
    <li className="search-hit">
      <div className="search-hit-top">
        <Link href={href}>{title}</Link>
        <span className="muted">{meta}</span>
      </div>
      {text ? <p>{text}</p> : null}
    </li>
  );
}
