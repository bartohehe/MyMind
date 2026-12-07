'use client';

import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';

import { AlertGlyph, EyeGlyph, EyeOffGlyph } from '@/components/glyphs';

import { login, type LoginState } from './actions';

export function LoginForm({ next, initialError }: { next: string; initialError: string }) {
  const [state, action] = useActionState<LoginState, FormData>(login, {
    error: initialError,
    username: '',
  });
  const [show, setShow] = useState(false);

  return (
    <form action={action} noValidate>
      <input type="hidden" name="next" value={next} />

      {state.error ? (
        <div role="alert" className="alert-danger">
          <AlertGlyph size={20} />
          <span>{state.error}</span>
        </div>
      ) : null}

      <div className="login-fields">
        <div>
          <label htmlFor="login" className="field-label">
            Login
          </label>
          <input
            id="login"
            name="username"
            type="text"
            className="input"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            defaultValue={state.username}
            key={state.username}
            autoFocus
          />
        </div>

        <div>
          <label htmlFor="pw" className="field-label">
            Hasło
          </label>
          <div className="pw-wrap">
            <input
              id="pw"
              name="password"
              type={show ? 'text' : 'password'}
              className="input"
              autoComplete="current-password"
            />
            <button
              type="button"
              className="pw-toggle"
              onClick={() => setShow((v) => !v)}
              aria-label={show ? 'Ukryj hasło' : 'Pokaż hasło'}
              aria-pressed={show}
            >
              {show ? <EyeOffGlyph /> : <EyeGlyph />}
            </button>
          </div>
        </div>

        <label className="check-row">
          <input type="checkbox" name="remember" defaultChecked />
          Zapamiętaj to urządzenie przez 30 dni
        </label>

        <Submit />
      </div>
    </form>
  );
}

function Submit() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary btn-block" disabled={pending}>
      {pending ? 'Logowanie…' : 'Zaloguj się'}
    </button>
  );
}
