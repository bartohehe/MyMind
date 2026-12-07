'use client';

import { useActionState, useEffect, useState } from 'react';
import { useFormStatus } from 'react-dom';

import { useToast } from '@/components/toast';
import type { Mood } from '@/db/schema';
import { count } from '@/lib/format';

import { saveEntry, type EntryState } from './actions';
import { MoodPicker } from './mood-picker';

/** „Jak minął dzień?" — widoczne, dopóki dziś nie ma wpisu. */
export function TodayEntry({ heading }: { heading: string }) {
  const [state, action] = useActionState<EntryState, FormData>(saveEntry, {
    status: 'idle',
    message: '',
    at: 0,
  });
  const [text, setText] = useState('');
  const [mood, setMood] = useState<Mood | null>(null);
  const toast = useToast();

  useEffect(() => {
    if (state.status === 'ok') toast('Wpis zapisany');
  }, [state, toast]);

  const words = text.trim() ? text.trim().split(/\s+/).length : 0;

  return (
    <section id="dzis" aria-labelledby="today-h" className="sheet journal-today">
      <span aria-hidden="true" className="tape journal-tape" />
      <form action={action}>
        <h2 id="today-h">{heading}</h2>
        <label htmlFor="entry" className="journal-prompt">
          Jak minął dzień? Wystarczą trzy zdania.
        </label>
        <textarea
          id="entry"
          name="content"
          rows={7}
          className="journal-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <MoodPicker value={mood} onChange={setMood} />
        <div className="journal-foot">
          <span className="muted journal-words">
            {words === 0 ? 'Zapisuje się dopiero po kliknięciu.' : count(words, 'słowo', 'słowa', 'słów')}
          </span>
          <div className="journal-actions">
            <span role="status" className="status-err">
              {state.status === 'error' ? state.message : ''}
            </span>
            <Save />
          </div>
        </div>
      </form>
    </section>
  );
}

function Save() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary" disabled={pending}>
      {pending ? 'Zapisuję…' : 'Zapisz wpis'}
    </button>
  );
}
