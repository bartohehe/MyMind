'use client';

import { useActionState, useEffect, useId, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';

import { useToast } from '@/components/toast';

import { saveProfileField, type FieldState } from './actions';

/**
 * Wiersz profilu: etykieta, wartość i „Edytuj"/„Dodaj". Edycja w miejscu,
 * zapis pojedynczego pola. `secret` — wartość zamaskowana z „Pokaż".
 */
export function InlineField({
  field,
  label,
  value,
  display,
  type = 'text',
  placeholder,
  help,
  secret = false,
  inputMode,
}: {
  field: string;
  label: string;
  value: string;
  display?: string;
  type?: 'text' | 'date';
  placeholder?: string;
  help?: string;
  secret?: boolean;
  inputMode?: 'text' | 'decimal' | 'numeric';
}) {
  const [editing, setEditing] = useState(false);
  // Pole kontrolowane: po błędzie walidacji wpisana wartość zostaje.
  const [draft, setDraft] = useState(value);
  const [revealed, setRevealed] = useState(false);
  const [state, action] = useActionState<FieldState, FormData>(saveProfileField, {
    status: 'idle',
    message: '',
    at: 0,
  });
  const toast = useToast();
  const handled = useRef(0);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (state.status === 'ok' && handled.current !== state.at) {
      handled.current = state.at;
      setEditing(false);
      toast(`${label}: zapisano`);
    }
  }, [state, toast, label]);

  const shown = display ?? value;
  const empty = !value;

  if (editing) {
    return (
      <div className="row row-edit">
        <dt>
          <label htmlFor={id}>{label}</label>
        </dt>
        <dd>
          <form action={action} className="inline-form">
            <input type="hidden" name="field" value={field} />
            <input
              id={id}
              name="value"
              type={type}
              className="input"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              placeholder={placeholder}
              inputMode={inputMode}
              autoFocus
              aria-invalid={state.status === 'error' || undefined}
              aria-describedby={`${id}-msg`}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setEditing(false);
                  requestAnimationFrame(() => button.current?.focus());
                }
              }}
            />
            <div className="inline-actions">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setEditing(false)}>
                Anuluj
              </button>
              <Save />
            </div>
            <span id={`${id}-msg`} className={state.status === 'error' ? 'field-error' : 'field-help'}>
              {state.status === 'error' ? state.message : help}
            </span>
          </form>
        </dd>
      </div>
    );
  }

  return (
    <div className="row">
      <dt>{label}</dt>
      <dd>
        {empty ? (
          <span className="muted">Nie uzupełniono</span>
        ) : secret && !revealed ? (
          <span>
            {'•'.repeat(Math.max(0, value.length - 3))}
            {value.slice(-3)}{' '}
            <button type="button" className="link-btn" onClick={() => setRevealed(true)}>
              Pokaż<span className="sr"> {label}</span>
            </button>
          </span>
        ) : (
          shown
        )}
      </dd>
      <dd className="row-action">
        <button ref={button} type="button" className="btn btn-secondary btn-sm" onClick={() => {
            setDraft(value);
            setEditing(true);
          }}>
          {empty ? 'Dodaj' : 'Edytuj'}
          <span className="sr"> — {label}</span>
        </button>
      </dd>
    </div>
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
