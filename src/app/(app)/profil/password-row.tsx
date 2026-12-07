'use client';

import { useActionState, useEffect, useRef, useState } from 'react';
import { useFormStatus } from 'react-dom';

import { useToast } from '@/components/toast';
import { MIN_PASSWORD_LENGTH } from '@/lib/auth/constants';

import { changePasswordAction, type PasswordState } from './actions';

/** „Hasło — Zmienione 2 dni temu — Zmień hasło" z formularzem w miejscu. */
export function PasswordRow({ changed }: { changed: string }) {
  const [open, setOpen] = useState(false);
  const [state, action] = useActionState<PasswordState, FormData>(changePasswordAction, {
    status: 'idle',
    message: '',
    at: 0,
  });
  const toast = useToast();
  const handled = useRef(0);

  useEffect(() => {
    if (state.status === 'ok' && handled.current !== state.at) {
      handled.current = state.at;
      setOpen(false);
      toast(state.message);
    }
  }, [state, toast]);

  const err = (f: PasswordState['field']) => (state.status === 'error' && state.field === f ? state.message : '');

  return (
    <>
      <dl>
        <div className="row">
          <dt>Hasło</dt>
          <dd>{changed}</dd>
          {!open ? (
            <dd className="row-action">
              <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen(true)}>
                Zmień hasło
              </button>
            </dd>
          ) : null}
        </div>
      </dl>
      {open ? (
        <form action={action} className="pw-form">
          <PwField name="current" label="Obecne hasło" autoComplete="current-password" error={err('current')} autoFocus />
          <PwField
            name="next"
            label="Nowe hasło"
            autoComplete="new-password"
            error={err('next')}
            help={`Co najmniej ${MIN_PASSWORD_LENGTH} znaków.`}
          />
          <PwField name="repeat" label="Powtórz nowe hasło" autoComplete="new-password" error={err('repeat')} />
          <p className="field-help">Po zmianie inne urządzenia zostaną wylogowane.</p>
          <div className="inline-actions">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setOpen(false)}>
              Anuluj
            </button>
            <Save />
          </div>
        </form>
      ) : null}
    </>
  );
}

function PwField({
  name,
  label,
  autoComplete,
  error,
  help,
  autoFocus,
}: {
  name: string;
  label: string;
  autoComplete: string;
  error: string;
  help?: string;
  autoFocus?: boolean;
}) {
  const id = `pw-${name}`;
  return (
    <div>
      <label htmlFor={id} className="field-label">
        {label}
      </label>
      <input
        id={id}
        name={name}
        type="password"
        className="input"
        autoComplete={autoComplete}
        autoFocus={autoFocus}
        aria-invalid={error ? true : undefined}
        aria-describedby={`${id}-msg`}
      />
      <span id={`${id}-msg`} className={error ? 'field-error' : 'field-help'}>
        {error || help}
      </span>
    </div>
  );
}

function Save() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
      {pending ? 'Zmieniam…' : 'Zmień hasło'}
    </button>
  );
}
