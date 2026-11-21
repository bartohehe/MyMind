'use client';

import { useActionState, useEffect, useOptimistic, useRef, useState, useTransition } from 'react';
import { useFormStatus } from 'react-dom';

import { ChevronGlyph, CloseGlyph } from '@/components/glyphs';
import { nextStep } from '@/lib/projects';

import { addTaskAction, deleteTaskAction, toggleTaskAction, type FormState } from './actions';

type Task = { id: number; text: string; done: boolean; position: number };

type Change = { type: 'toggle' | 'remove'; id: number };

export function TaskList({
  projectId,
  projectDone,
  progressLabel,
  tasks,
}: {
  projectId: number;
  projectDone: boolean;
  progressLabel: string;
  tasks: Task[];
}) {
  const [state, action] = useActionState<FormState, FormData>(addTaskAction, {
    status: 'idle',
    message: '',
    at: 0,
  });
  const [draft, setDraft] = useState('');
  const [showDone, setShowDone] = useState(false);
  const [, startTransition] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  const [list, apply] = useOptimistic(tasks, (state: Task[], change: Change) =>
    change.type === 'toggle'
      ? state.map((t) => (t.id === change.id ? { ...t, done: !t.done } : t))
      : state.filter((t) => t.id !== change.id),
  );

  // Po dodaniu zadania: puste pole i kursor z powrotem w nim.
  useEffect(() => {
    if (state.status === 'ok') {
      setDraft('');
      input.current?.focus();
    }
  }, [state]);

  const next = nextStep(list, projectDone ? 'zrobione' : undefined);
  const open = list.filter((t) => !t.done);
  const done = list.filter((t) => t.done);

  const toggle = (id: number) =>
    startTransition(async () => {
      apply({ type: 'toggle', id });
      await toggleTaskAction(id);
    });
  const remove = (id: number) =>
    startTransition(async () => {
      apply({ type: 'remove', id });
      await deleteTaskAction(id, projectId);
    });

  const row = (t: Task) => (
    <li key={t.id} className={`task${t.done ? ' is-done' : ''}`}>
      <input id={`task-${t.id}`} type="checkbox" checked={t.done} onChange={() => toggle(t.id)} />
      <label htmlFor={`task-${t.id}`}>
        {next?.id === t.id ? (
          <>
            <span className="mk task-next">{t.text}</span>
            <span className="task-next-label">Następny krok</span>
          </>
        ) : (
          <span>{t.text}</span>
        )}
      </label>
      <button
        type="button"
        className="icon-btn icon-btn-danger"
        aria-label={`Usuń zadanie: ${t.text}`}
        onClick={() => remove(t.id)}
      >
        <CloseGlyph size={18} />
      </button>
    </li>
  );

  return (
    <section aria-labelledby="tasks-h" className="tasks">
      <div className="tasks-head">
        <h3 id="tasks-h">Zadania</h3>
        <span className="muted">{progressLabel}</span>
      </div>

      <form action={action} className="tasks-add">
        <input type="hidden" name="projectId" value={projectId} />
        <label htmlFor="new-task" className="sr">
          Nowe zadanie
        </label>
        <input
          ref={input}
          id="new-task"
          name="text"
          type="text"
          className="input"
          placeholder="Co trzeba zrobić?"
          maxLength={500}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          aria-describedby="task-hint"
        />
        <AddButton />
      </form>
      <p id="task-hint" role="status" className="status-err tasks-hint">
        {state.status === 'error' ? state.message : ''}
      </p>

      {list.length === 0 ? (
        <p className="empty-box tasks-empty">
          Ten projekt nie ma jeszcze zadań. Wpisz pierwsze, nawet małe: wtedy wiadomo, od czego zacząć.
        </p>
      ) : null}

      {open.length > 0 ? <ul className="task-list">{open.map(row)}</ul> : null}

      {list.length > 0 && open.length === 0 && !projectDone ? (
        <p className="tasks-all-done">Wszystko zrobione. Możesz oznaczyć projekt jako zrobiony.</p>
      ) : null}

      {done.length > 0 ? (
        <>
          <button
            type="button"
            className="tasks-toggle"
            aria-expanded={showDone}
            aria-controls="done-tasks"
            onClick={() => setShowDone((v) => !v)}
          >
            <ChevronGlyph size={18} dir={showDone ? 'up' : 'down'} />
            <span>
              {showDone ? 'Ukryj zrobione' : 'Pokaż zrobione'} ({done.length})
            </span>
          </button>
          {showDone ? (
            <ul id="done-tasks" className="task-list">
              {done.map(row)}
            </ul>
          ) : null}
        </>
      ) : null}
    </section>
  );
}

function AddButton() {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary" disabled={pending}>
      Dodaj zadanie
    </button>
  );
}
