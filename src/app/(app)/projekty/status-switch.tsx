'use client';

import { useOptimistic, useTransition } from 'react';

import type { ProjectStatus } from '@/db/schema';
import { STATUS_LABEL } from '@/lib/projects';

import { setProjectStatus } from './actions';

const ORDER: ProjectStatus[] = ['w toku', 'pomysł', 'zrobione'];

/** Status projektu jako trzy przyciski (aria-pressed). */
export function StatusSwitch({ id, status }: { id: number; status: ProjectStatus }) {
  const [, startTransition] = useTransition();
  const [current, setCurrent] = useOptimistic(status);

  return (
    <div role="group" aria-label="Status projektu" className="pj-status">
      {ORDER.map((s) => (
        <button
          key={s}
          type="button"
          className="chip"
          aria-pressed={current === s}
          style={current === s ? { background: 'var(--project)' } : undefined}
          onClick={() =>
            startTransition(async () => {
              setCurrent(s);
              await setProjectStatus(id, s);
            })
          }
        >
          {STATUS_LABEL[s]}
        </button>
      ))}
    </div>
  );
}
