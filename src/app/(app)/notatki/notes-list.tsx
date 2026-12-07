'use client';

import Link from 'next/link';
import { useMemo, useState } from 'react';

import { PinGlyph, SearchGlyph } from '@/components/glyphs';

export type ListNote = {
  id: number;
  title: string;
  excerpt: string;
  date: string;
  tags: string[];
  pinned: boolean;
  search: string;
};

/** Lista notatek z wyszukiwaniem i filtrem po tagu (filtruje w przeglądarce). */
export function NotesList({ notes, selectedId }: { notes: ListNote[]; selectedId?: number }) {
  const [q, setQ] = useState('');
  const [tag, setTag] = useState<string | null>(null);

  // Tagi od najczęstszych.
  const tags = useMemo(() => {
    const freq = new Map<string, number>();
    for (const n of notes) for (const t of n.tags) freq.set(t, (freq.get(t) ?? 0) + 1);
    return [...freq].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'pl')).map(([t]) => t);
  }, [notes]);

  const query = q.trim().toLowerCase();
  const visible = notes.filter(
    (n) => (!tag || n.tags.includes(tag)) && (!query || n.search.includes(query)),
  );

  return (
    <section aria-label="Lista notatek" className="notes-list">
      <div className="notes-search">
        <label htmlFor="nq" className="sr">
          Szukaj w notatkach
        </label>
        <span aria-hidden="true" className="notes-search-icon">
          <SearchGlyph />
        </span>
        <input
          id="nq"
          type="search"
          className="input"
          placeholder="Szukaj w notatkach"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
      </div>

      {tags.length > 0 ? (
        <div role="group" aria-label="Filtruj po tagu" className="notes-tags">
          <button
            type="button"
            className="chip chip-sm"
            aria-pressed={tag === null}
            onClick={() => setTag(null)}
            style={tag === null ? { background: 'var(--note)' } : undefined}
          >
            Wszystkie
          </button>
          {tags.map((t) => (
            <button
              key={t}
              type="button"
              className="chip chip-sm"
              aria-pressed={tag === t}
              onClick={() => setTag(tag === t ? null : t)}
              style={tag === t ? { background: 'var(--note)' } : undefined}
            >
              #{t}
            </button>
          ))}
        </div>
      ) : null}

      <ul className="notes-items">
        {visible.map((n) => (
          <li key={n.id}>
            <Link
              href={`/notatki?id=${n.id}`}
              className="note-row"
              aria-current={n.id === selectedId ? 'true' : undefined}
              scroll={false}
            >
              <span className="note-row-title">
                {n.pinned ? (
                  <>
                    <span className="note-row-pin" aria-hidden="true">
                      <PinGlyph size={16} />
                    </span>
                    <span className="sr">Przypięta: </span>
                    <span className="mk">{n.title}</span>
                  </>
                ) : (
                  <span>{n.title}</span>
                )}
              </span>
              {n.excerpt ? <span className="note-row-excerpt">{n.excerpt}</span> : null}
              <span className="note-row-meta">
                <span>{n.date}</span>
                {n.tags.slice(0, 3).map((t) => (
                  <span key={t} className="tag">
                    #{t}
                  </span>
                ))}
              </span>
            </Link>
          </li>
        ))}
      </ul>

      {notes.length > 0 && visible.length === 0 ? (
        <p className="notes-empty">Nic nie pasuje. Zmień szukaną frazę albo wybierz inny tag.</p>
      ) : null}
      {notes.length === 0 ? (
        <p className="notes-empty">Nie masz jeszcze notatek. Pierwszą zapiszesz obok.</p>
      ) : null}
    </section>
  );
}
