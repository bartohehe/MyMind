import Link from 'next/link';

import { NoteGlyph, PlusGlyph } from '@/components/glyphs';
import { ScreenHeader } from '@/components/screen-header';
import { requireUser } from '@/lib/auth/server';
import { listNotes } from '@/lib/data/notes';
import { count, formatWhen } from '@/lib/format';
import { noteExcerpt, noteTitle } from '@/lib/tags';

import { NoteEditor } from './note-editor';
import { NotesList, type ListNote } from './notes-list';
import './notes.css';

export const dynamic = 'force-dynamic';

export default async function NotesPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; nowa?: string }>;
}) {
  await requireUser();
  const params = await searchParams;
  const notes = await listNotes();

  const creating = params.nowa !== undefined || notes.length === 0;
  const selectedId = Number(params.id);
  const selected = creating ? undefined : (notes.find((n) => n.id === selectedId) ?? notes[0]);

  const list: ListNote[] = notes.map((n) => ({
    id: n.id,
    title: noteTitle(n),
    excerpt: noteExcerpt(n),
    date: formatWhen(n.updatedAt),
    tags: n.tags,
    pinned: n.pinned,
    search: `${n.title}\n${n.content}\n${n.tags.join(' ')}`.toLowerCase(),
  }));

  const pinned = notes.filter((n) => n.pinned).length;

  return (
    <div className="page notes-page">
      <ScreenHeader
        title="Notatki"
        sub={`${count(notes.length, 'notatka', 'notatki', 'notatek')}, ${count(pinned, 'przypięta', 'przypięte', 'przypiętych')}`}
        tile="var(--note)"
        icon={<NoteGlyph size={28} />}
        action={
          <Link href="/notatki?nowa" className="btn btn-primary">
            <PlusGlyph size={18} />
            <span>Nowa notatka</span>
          </Link>
        }
      />

      <div className={`notes-layout${params.id || creating ? ' has-selection' : ''}`}>
        <NotesList notes={list} selectedId={selected?.id} />
        <NoteEditor
          key={selected?.id ?? 'nowa'}
          note={
            selected
              ? {
                  id: selected.id,
                  title: selected.title,
                  content: selected.content,
                  tags: selected.tags,
                  pinned: selected.pinned,
                  edited: formatWhen(selected.updatedAt),
                }
              : null
          }
        />
      </div>
    </div>
  );
}
