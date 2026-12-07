'use client';

import { useActionState, useEffect, useState, useTransition } from 'react';
import { useFormStatus } from 'react-dom';

import { PinGlyph, TrashGlyph } from '@/components/glyphs';
import { useToast } from '@/components/toast';

import { deleteNote, saveNote, togglePin, type NoteState } from './actions';

type EditorNote = {
  id: number;
  title: string;
  content: string;
  tags: string[];
  pinned: boolean;
  edited: string;
};

const tagsText = (tags: string[]) => tags.map((t) => `#${t}`).join(' ');

/** Edytor notatki. `note = null` — nowa notatka. */
export function NoteEditor({ note }: { note: EditorNote | null }) {
  const [state, action] = useActionState<NoteState, FormData>(saveNote, {
    status: 'idle',
    message: '',
    at: 0,
  });
  const [title, setTitle] = useState(note?.title ?? '');
  const [content, setContent] = useState(note?.content ?? '');
  const [tags, setTags] = useState(tagsText(note?.tags ?? []));
  const [saved, setSaved] = useState({ title, content, tags });
  const [pending, startTransition] = useTransition();
  const toast = useToast();

  const dirty = title !== saved.title || content !== saved.content || tags !== saved.tags;

  useEffect(() => {
    if (state.status === 'ok') {
      setSaved({ title, content, tags });
      toast('Notatka zapisana');
    }
    // Zależymy tylko od wyniku akcji — nie od każdej zmiany pól.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [state]);

  // Ostrzeżenie przed zamknięciem karty z niezapisanymi zmianami.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  return (
    <article aria-labelledby="note-title-label" className="sheet note-editor">
      <span aria-hidden="true" className="tape note-tape" />
      <form
        action={action}
        onKeyDown={(e) => {
          // Ctrl/⌘+S zapisuje z dowolnego pola edytora.
          if (e.key.toLowerCase() === 's' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            e.currentTarget.requestSubmit();
          }
        }}
      >
        {note ? <input type="hidden" name="id" value={note.id} /> : null}

        <div className="note-bar">
          <p className="note-status" role="status">
            {note ? `Edytowano ${note.edited}. ` : 'Nowa notatka. '}
            {state.status === 'error' ? (
              <span className="status-err">{state.message}</span>
            ) : dirty ? (
              <span className="muted">Niezapisane zmiany</span>
            ) : note ? (
              <span className="status-ok">Zapisano</span>
            ) : null}
          </p>
          <div className="note-tools">
            {note ? (
              <>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  aria-pressed={note.pinned}
                  disabled={pending}
                  onClick={() => startTransition(() => togglePin(note.id))}
                >
                  <PinGlyph size={16} />
                  <span>{note.pinned ? 'Odepnij' : 'Przypnij'}</span>
                </button>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm note-delete"
                  aria-label="Usuń notatkę"
                  disabled={pending}
                  onClick={() => {
                    if (window.confirm('Usunąć tę notatkę? Tego nie da się cofnąć.')) {
                      startTransition(() => deleteNote(note.id));
                    }
                  }}
                >
                  <TrashGlyph size={18} />
                </button>
              </>
            ) : null}
            <SaveButton dirty={dirty || !note} />
          </div>
        </div>

        <div className="note-body">
          <label id="note-title-label" htmlFor="note-title" className="sr">
            Tytuł
          </label>
          <input
            id="note-title"
            name="title"
            type="text"
            className="note-title"
            placeholder="Tytuł"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus={!note}
          />
          <label htmlFor="note-tags" className="sr">
            Tagi
          </label>
          <input
            id="note-tags"
            name="tags"
            type="text"
            className="note-tags-input"
            placeholder="#tagi, oddzielone spacją"
            value={tags}
            onChange={(e) => setTags(e.target.value)}
            aria-describedby="note-tags-help"
          />
          <span id="note-tags-help" className="sr">
            Wpisz tagi oddzielone spacją albo przecinkiem, np. #homelab #pomysły
          </span>
          <label htmlFor="note-content" className="sr">
            Treść
          </label>
          <textarea
            id="note-content"
            name="content"
            className="note-content"
            placeholder="Pisz…"
            value={content}
            onChange={(e) => setContent(e.target.value)}
          />
        </div>
      </form>
    </article>
  );
}

function SaveButton({ dirty }: { dirty: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary btn-sm" disabled={pending || !dirty}>
      {pending ? 'Zapisuję…' : 'Zapisz'}
    </button>
  );
}
