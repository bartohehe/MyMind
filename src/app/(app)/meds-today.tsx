'use client';

import { useOptimistic, useTransition } from 'react';

import { toggleTaken } from './profil/meds-actions';

type Row = { id: number; slot: string; name: string; when: string; taken: boolean };

/** „Leki na dziś" — zwykłe checkboxy, zapis od razu po kliknięciu. */
export function MedsToday({ rows }: { rows: Row[] }) {
  const [, startTransition] = useTransition();
  const [optimistic, flip] = useOptimistic(rows, (state, key: string) =>
    state.map((r) => (`${r.id}:${r.slot}` === key ? { ...r, taken: !r.taken } : r)),
  );

  return (
    <ul>
      {optimistic.map((r) => {
        const key = `${r.id}:${r.slot}`;
        return (
          <li key={key}>
            <label className="med-check">
              <input
                type="checkbox"
                checked={r.taken}
                onChange={() =>
                  startTransition(async () => {
                    flip(key);
                    await toggleTaken(r.id, r.slot);
                  })
                }
              />
              <span>{r.name}</span>
              <span className="muted">{r.when}</span>
            </label>
          </li>
        );
      })}
    </ul>
  );
}
