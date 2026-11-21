'use client';

import { useActionState, useEffect, useRef, useState, useTransition } from 'react';
import { useFormStatus } from 'react-dom';

import { useToast } from '@/components/toast';
import type { Mood } from '@/db/schema';

import { deleteEntry, saveEntry, type EntryState } from './actions';
import { MoodPicker } from './mood-picker';
import { MOOD_LABEL } from './moods';

type Entry = {
  id: number;
  date: string;
  content: string;
  mood: Mood | null;
  day: string;
  weekday: string;
  heading: string;
  time: string;
};

/** Wpis z „pieczątką" daty; „Edytuj" zamienia go w formularz. */
export function EntryItem({ entry }: { entry: Entry }) {
  const [editing, setEditing] = useState(false);
  const [pending, startTransition] = useTransition();

  return (
    <li id={`wpis-${entry.id}`} className="entry">
      <div aria-hidden="true" className="entry-stamp">
        <span>{entry.day}</span>
        <span>{entry.weekday}</span>
      </div>
      <article className="entry-body">
        <div className="entry-top">
          <h3>{entry.heading}</h3>
          <span className="muted entry-time">
            {entry.time}
            {entry.mood ? ` · ${MOOD_LABEL[entry.mood]}` : ''}
          </span>
        </div>
        {editing ? (
          <EntryEdit entry={entry} onDone={() => setEditing(false)} />
        ) : (
          <>
            <p className="entry-text">{entry.content}</p>
            <div className="entry-tools">
              <button type="button" className="link-btn" onClick={() => setEditing(true)}>
                Edytuj<span className="sr"> wpis z {entry.heading}</span>
              </button>
              <button
                type="button"
                className="link-btn entry-delete"
                disabled={pending}
                onClick={() => {
                  if (window.confirm(`Usunąć wpis z ${entry.heading}? Tego nie da się cofnąć.`)) {
                    startTransition(() => deleteEntry(entry.id));
                  }
                }}
              >
                Usuń<span className="sr"> wpis z {entry.heading}</span>
              </button>
            </div>
          </>
        )}
      </article>
    </li>
  );
}

function EntryEdit({ entry, onDone }: { entry: Entry; onDone: () => void }) {
  const [state, action] = useActionState<EntryState, FormData>(saveEntry, {
    status: 'idle',
    message: '',
    at: 0,
  });
  const [mood, setMood] = useState<Mood | null>(entry.mood);
  const toast = useToast();

  const handled = useRef(0);
  useEffect(() => {
    // Każdy wynik akcji obsługujemy raz (onDone zmienia się przy każdym renderze).
    if (state.status === 'ok' && handled.current !== state.at) {
      handled.current = state.at;
      toast('Wpis zapisany');
      onDone();
    }
  }, [state, toast, onDone]);

  return (
    <form action={action} className="entry-edit">
      <input type="hidden" name="id" value={entry.id} />
      <label htmlFor={`e-${entry.id}`} className="sr">
        Treść wpisu
      </label>
      <textarea
        id={`e-${entry.id}`}
        name="content"
        className="textarea textarea-serif"
        rows={6}
        defaultValue={entry.content}
        autoFocus
      />
      <div className="entry-edit-row">
        <label htmlFor={`d-${entry.id}`} className="field-label">
          Data
        </label>
        <input id={`d-${entry.id}`} name="date" type="date" className="input entry-date" defaultValue={entry.date} />
      </div>
      <MoodPicker value={mood} onChange={setMood} />
      <div className="entry-edit-actions">
        <span role="status" className="status-err">
          {state.status === 'error' ? state.message : ''}
        </span>
        <button type="button" className="btn btn-secondary btn-sm" onClick={onDone}>
          Anuluj
        </button>
        <Save />
      </div>
    </form>
  );
}

function Save() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
      {pending ? 'Zapisuję…' : 'Zapisz'}
    </button>
  );
}
