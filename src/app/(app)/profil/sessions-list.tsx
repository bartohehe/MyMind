'use client';

import { useTransition } from 'react';

import { endOtherSessions, endSession } from './actions';

type Item = { id: number; device: string; meta: string; current: boolean };

export function SessionsList({ sessions }: { sessions: Item[] }) {
  const [pending, startTransition] = useTransition();
  const others = sessions.filter((s) => !s.current).length;

  return (
    <>
      <ul className="sessions">
        {sessions.map((s) => (
          <li key={s.id} className="row">
            <span className="session-main">
              <span className="session-device">{s.device}</span>
              <span className="muted session-meta">{s.meta}</span>
            </span>
            {s.current ? (
              <span className="session-current">To urządzenie</span>
            ) : (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                disabled={pending}
                onClick={() => startTransition(() => endSession(s.id))}
              >
                Wyloguj<span className="sr"> — {s.device}</span>
              </button>
            )}
          </li>
        ))}
      </ul>
      {others > 0 ? (
        <button
          type="button"
          className="btn btn-danger btn-sm sessions-all"
          disabled={pending}
          onClick={() => {
            if (window.confirm('Wylogować wszystkie inne urządzenia?')) startTransition(() => endOtherSessions());
          }}
        >
          Wyloguj ze wszystkich innych urządzeń
        </button>
      ) : null}
    </>
  );
}
