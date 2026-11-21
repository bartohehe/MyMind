'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';

import { useToast } from '@/components/toast';

import { quickCapture, type CaptureKind, type CaptureState } from './today-actions';

const KINDS: { id: CaptureKind; label: string; color: string }[] = [
  { id: 'note', label: 'Notatka', color: 'var(--note)' },
  { id: 'journal', label: 'Wpis do dziennika', color: 'var(--journal)' },
  { id: 'idea', label: 'Pomysł na projekt', color: 'var(--project)' },
];

/** „Co masz w głowie?" — szybki zapis ze strony Dziś (cel przycisku „Nowa myśl"). */
export function CaptureForm() {
  const [state, action] = useActionState<CaptureState, FormData>(quickCapture, {
    status: 'idle',
    message: '',
    at: 0,
  });
  const [kind, setKind] = useState<CaptureKind>('note');
  const [text, setText] = useState('');
  const toast = useToast();
  const area = useRef<HTMLTextAreaElement>(null);
  const form = useRef<HTMLFormElement>(null);

  // Po udanym zapisie: czyścimy pole i pokazujemy toast. Przy błędzie tekst zostaje.
  useEffect(() => {
    if (state.status === 'ok') {
      setText('');
      toast(state.message);
    }
  }, [state, toast]);

  // „Nowa myśl" prowadzi do /#capture — wtedy od razu kursor w polu.
  useEffect(() => {
    const focus = () => {
      if (window.location.hash === '#capture') area.current?.focus();
    };
    focus();
    window.addEventListener('hashchange', focus);
    return () => window.removeEventListener('hashchange', focus);
  }, []);

  return (
    <section id="capture" aria-labelledby="cap-l" className="sheet capture">
      <span aria-hidden="true" className="tape capture-tape-1" />
      <span aria-hidden="true" className="tape capture-tape-2" />
      <form ref={form} action={action}>
        <label id="cap-l" htmlFor="cap" className="capture-label">
          Co masz w głowie?
        </label>
        <textarea
          ref={area}
          id="cap"
          name="text"
          rows={3}
          className="capture-text"
          placeholder="Zapisz myśl, zanim ucieknie…"
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
              e.preventDefault();
              form.current?.requestSubmit();
            }
          }}
          aria-describedby="cap-hint"
        />
        <input type="hidden" name="kind" value={kind} />
        <div className="capture-foot">
          <fieldset className="capture-kinds">
            <legend>Zapisz jako</legend>
            {KINDS.map((k) => (
              <button
                key={k.id}
                type="button"
                className="chip"
                aria-pressed={kind === k.id}
                onClick={() => setKind(k.id)}
                style={kind === k.id ? { background: k.color } : undefined}
              >
                <span
                  aria-hidden="true"
                  className="capture-dot"
                  style={{ background: kind === k.id ? 'var(--ink)' : k.color }}
                />
                {k.label}
              </button>
            ))}
          </fieldset>
          <div className="capture-actions">
            <span id="cap-hint" role="status" className="status-err">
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
    <button type="submit" className="btn btn-primary capture-save" disabled={pending}>
      {pending ? 'Zapisuję…' : 'Zapisz'}
    </button>
  );
}
