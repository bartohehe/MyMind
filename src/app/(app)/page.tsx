import Link from 'next/link';

import { CheckGlyph, JournalGlyph, NoteGlyph, ProjectGlyph, SearchGlyph } from '@/components/glyphs';
import { requireUser } from '@/lib/auth/server';
import { addDays, parseDate, startOfWeek, today } from '@/lib/date';
import { daysWithEntries, recentEntries } from '@/lib/data/journal';
import { getMedications, SLOT_LABEL } from '@/lib/data/meds';
import { recentNotes } from '@/lib/data/notes';
import { getProfile } from '@/lib/data/profile';
import { listProjects, recentProjects } from '@/lib/data/projects';
import { count, formatDay, formatWhen, WEEKDAYS_MIN } from '@/lib/format';
import {
  nextStep,
  projectColor,
  projectInitials,
  STATUS_LABEL,
  taskProgress,
} from '@/lib/projects';
import { noteExcerpt, noteTitle } from '@/lib/tags';

import { CaptureForm } from './capture-form';
import { MedsToday } from './meds-today';
import './today.css';

export const dynamic = 'force-dynamic';

type Recent = {
  key: string;
  kind: 'note' | 'journal' | 'project';
  label: string;
  title: string;
  excerpt: string;
  tags: string[];
  href: string;
  at: Date;
};

export default async function TodayPage() {
  const { user } = await requireUser();
  const day = today();
  const monday = startOfWeek(day);
  const sunday = addDays(monday, 6);

  const [profile, notes, entries, ideas, projects, written, meds] = await Promise.all([
    getProfile(),
    recentNotes(5),
    recentEntries(5),
    recentProjects(5),
    listProjects(),
    daysWithEntries(monday, sunday),
    getMedications(),
  ]);

  const name = profile.fullName.trim().split(/\s+/)[0] || user.username;
  const hour = new Date().getHours();
  const greeting = hour >= 18 || hour < 4 ? 'Dobry wieczór' : 'Dzień dobry';

  const recent: Recent[] = [
    ...notes.map((n) => ({
      key: `n${n.id}`,
      kind: 'note' as const,
      label: 'Notatka',
      title: noteTitle(n),
      excerpt: noteExcerpt(n),
      tags: n.tags,
      href: `/notatki?id=${n.id}`,
      at: n.updatedAt,
    })),
    ...entries.map((e) => ({
      key: `j${e.id}`,
      kind: 'journal' as const,
      label: 'Dziennik',
      title: formatDay(e.date),
      excerpt: e.content,
      tags: [],
      href: `/dziennik?m=${e.date.slice(0, 7)}#wpis-${e.id}`,
      at: e.updatedAt,
    })),
    ...ideas.map((p) => ({
      key: `p${p.id}`,
      kind: 'project' as const,
      label: p.status === 'pomysł' ? 'Pomysł' : 'Projekt',
      title: p.name,
      excerpt: p.description || STATUS_LABEL[p.status],
      tags: [],
      href: `/projekty?id=${p.id}`,
      at: p.updatedAt,
    })),
  ]
    .sort((a, b) => b.at.getTime() - a.at.getTime())
    .slice(0, 5);

  const doing = projects.filter((p) => p.status === 'w toku').slice(0, 5);

  const week = Array.from({ length: 7 }, (_, i) => {
    const date = addDays(monday, i);
    return {
      date,
      n: parseDate(date)!.getDate(),
      done: written.has(date),
      isToday: date === day,
      future: date > day,
    };
  });
  const weekCount = week.filter((d) => d.done).length;
  const wroteToday = written.has(day);
  const weekSummary =
    weekCount === 0
      ? 'Jeszcze żadnego wpisu w tym tygodniu.'
      : `${count(weekCount, 'wpis', 'wpisy', 'wpisów')}, ${wroteToday ? 'dzisiejszy też.' : 'dziś jeszcze nic.'}`;

  const medRows = profile.showMedsOnToday
    ? meds
        .filter((m) => m.active)
        .flatMap((m) =>
          m.slots.map((s) => ({
            id: m.id,
            slot: s.slot,
            name: m.name,
            when: SLOT_LABEL[s.slot],
            taken: s.taken,
          })),
        )
    : [];

  return (
    <div className="page today">
      <header className="today-head">
        <div>
          <p className="today-hello">
            {greeting}, {name}
          </p>
          <h1 className="today-date">
            {formatDay(day)}
            <svg aria-hidden="true" viewBox="0 0 600 24" preserveAspectRatio="none">
              <path
                d="M4 15 C 90 4, 170 22, 260 12 S 430 4, 520 13 S 580 10, 596 8"
                fill="none"
                stroke="var(--marker)"
                strokeWidth="10"
                strokeLinecap="round"
              />
            </svg>
          </h1>
        </div>
        <form action="/szukaj" role="search" className="today-search">
          <label htmlFor="q" className="sr">
            Szukaj
          </label>
          <span aria-hidden="true" className="today-search-icon">
            <SearchGlyph />
          </span>
          <input
            id="q"
            name="q"
            type="search"
            className="input"
            placeholder="Szukaj w notatkach, dzienniku i projektach"
          />
        </form>
      </header>

      <CaptureForm />

      <div className="today-grid">
        <section aria-labelledby="recent-h" className="sheet today-recent">
          <div className="sheet-head">
            <h2 id="recent-h" className="sheet-h">
              Ostatnio zapisane
            </h2>
            <Link href="/notatki">Wszystkie notatki</Link>
          </div>
          {recent.length === 0 ? (
            <p className="today-empty">
              Jeszcze nic tu nie ma. Zapisz pierwszą myśl w polu powyżej.
            </p>
          ) : (
            <ol>
              {recent.map((it) => (
                <li key={it.key} className="recent-item">
                  <span aria-hidden="true" className={`recent-icon recent-${it.kind}`}>
                    {it.kind === 'note' ? <NoteGlyph /> : it.kind === 'journal' ? <JournalGlyph /> : <ProjectGlyph />}
                  </span>
                  <div className="recent-body">
                    <div className="recent-top">
                      <Link href={it.href} className="recent-title">
                        {it.title}
                      </Link>
                      <span className="recent-when">
                        {it.label}, {formatWhen(it.at)}
                      </span>
                    </div>
                    {it.excerpt ? <p className="recent-excerpt">{it.excerpt}</p> : null}
                    {it.tags.length > 0 ? (
                      <div className="recent-tags">
                        {it.tags.map((t) => (
                          <span key={t} className="tag">
                            #{t}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </section>

        <aside aria-label="Na boku" className="today-side">
          <section aria-labelledby="proj-h" className="sheet today-projects">
            <div className="sheet-head">
              <h2 id="proj-h" className="sheet-h">
                Projekty w toku
              </h2>
              <Link href="/projekty">Wszystkie</Link>
            </div>
            {doing.length === 0 ? (
              <p className="today-empty">Żaden projekt nie jest teraz w toku.</p>
            ) : (
              <ul>
                {doing.map((p) => {
                  const prog = taskProgress(p.tasks);
                  const next = nextStep(p.tasks, p.status);
                  const color = projectColor(p.name, p.color);
                  return (
                    <li key={p.id} className="tp-item">
                      <span aria-hidden="true" className="pj-tile" style={{ background: color }}>
                        {projectInitials(p.name)}
                      </span>
                      <div className="tp-body">
                        <div className="tp-top">
                          <Link href={`/projekty?id=${p.id}`} className="tp-name">
                            {p.name}
                          </Link>
                          <span className="tp-progress">
                            {prog.total ? `${prog.done} z ${prog.total}` : 'bez zadań'}
                          </span>
                        </div>
                        <span aria-hidden="true" className="progress tp-bar">
                          <span style={{ width: `${prog.pct}%` }} />
                        </span>
                        <p className="tp-next">
                          {next
                            ? `Następny krok: ${next.text}`
                            : prog.total
                              ? 'Wszystkie zadania zrobione.'
                              : 'Dodaj pierwsze zadanie.'}
                        </p>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section aria-labelledby="week-h" className="today-week">
            <span aria-hidden="true" className="today-week-blob" />
            <div className="today-week-inner">
              <h2 id="week-h" className="sheet-h">
                Dziennik w tym tygodniu
              </h2>
              <p className="today-week-sum">{weekSummary}</p>
              <ol className="week-row">
                {week.map((d, i) => (
                  <li key={d.date}>
                    <span
                      className={`week-cell ${d.done ? 'is-done' : d.isToday ? 'is-today' : d.future ? 'is-later' : 'is-missed'}`}
                    >
                      {d.done ? <CheckGlyph size={18} /> : <span aria-hidden="true">{d.n}</span>}
                    </span>
                    <span aria-hidden="true">{WEEKDAYS_MIN[i]}</span>
                    <span className="sr">
                      {formatDay(d.date)}
                      {d.done ? ', wpis zapisany' : d.isToday ? ', dziś, bez wpisu' : ''}
                    </span>
                  </li>
                ))}
              </ol>
              {!wroteToday ? (
                <Link href="/dziennik#dzis" className="today-week-cta">
                  Napisz dzisiejszy wpis
                </Link>
              ) : null}
            </div>
          </section>

          {profile.showMedsOnToday && medRows.length > 0 ? (
            <section aria-labelledby="meds-h" className="today-meds">
              <h2 id="meds-h">Leki na dziś</h2>
              <MedsToday rows={medRows} />
              <Link href="/profil#leki" className="today-meds-link">
                Zmień w profilu
              </Link>
            </section>
          ) : null}
        </aside>
      </div>
    </div>
  );
}
