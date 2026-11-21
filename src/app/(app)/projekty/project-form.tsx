'use client';

import Link from 'next/link';
import { useActionState, useState } from 'react';
import { useFormStatus } from 'react-dom';

import type { ProjectStatus } from '@/db/schema';
import { PROJECT_PALETTE, projectColor, STATUS_LABEL } from '@/lib/projects';

import { saveProject, type FormState } from './actions';

type Editable = {
  id: number;
  name: string;
  description: string;
  status: ProjectStatus;
  links: string[];
  dueDate: string | null;
  color: string | null;
};

/** Tworzenie (project = null) i edycja projektu. */
export function ProjectForm({ project }: { project: Editable | null }) {
  const [state, action] = useActionState<FormState, FormData>(saveProject, {
    status: 'idle',
    message: '',
    at: 0,
  });
  const [name, setName] = useState(project?.name ?? '');
  const [color, setColor] = useState(project?.color ?? '');
  const auto = projectColor(name || 'Projekt', null);

  return (
    <form action={action} className="pj-form">
      {project ? <input type="hidden" name="id" value={project.id} /> : null}
      {state.status === 'error' ? (
        <p role="alert" className="alert-danger">
          {state.message}
        </p>
      ) : null}

      <div>
        <label htmlFor="pj-f-name" className="field-label">
          Nazwa
        </label>
        <input
          id="pj-f-name"
          name="name"
          className="input"
          required
          maxLength={120}
          value={name}
          onChange={(e) => setName(e.target.value)}
          autoFocus
        />
      </div>

      <div>
        <label htmlFor="pj-f-desc" className="field-label">
          Opis
        </label>
        <textarea
          id="pj-f-desc"
          name="description"
          className="textarea textarea-serif"
          rows={3}
          defaultValue={project?.description ?? ''}
        />
      </div>

      <div className="pj-form-row">
        <div>
          <label htmlFor="pj-f-status" className="field-label">
            Status
          </label>
          <select id="pj-f-status" name="status" className="select" defaultValue={project?.status ?? 'pomysł'}>
            {(['w toku', 'pomysł', 'zrobione'] as const).map((s) => (
              <option key={s} value={s}>
                {STATUS_LABEL[s]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="pj-f-due" className="field-label">
            Termin (opcjonalnie)
          </label>
          <input id="pj-f-due" name="dueDate" type="date" className="input" defaultValue={project?.dueDate ?? ''} />
        </div>
      </div>

      <div>
        <label htmlFor="pj-f-links" className="field-label">
          Linki
        </label>
        <textarea
          id="pj-f-links"
          name="links"
          className="textarea"
          rows={2}
          defaultValue={(project?.links ?? []).join('\n')}
          aria-describedby="pj-f-links-help"
        />
        <span id="pj-f-links-help" className="field-help">
          Jeden link w linii. Pierwszy pokazuje się przy statusie.
        </span>
      </div>

      <fieldset className="pj-colors">
        <legend className="field-label">Kolor kafelka</legend>
        <label className="pj-color">
          <input type="radio" name="color" value="" checked={color === ''} onChange={() => setColor('')} />
          <span aria-hidden="true" className="pj-swatch" style={{ background: auto }} />
          <span>Automatyczny</span>
        </label>
        {PROJECT_PALETTE.map((c) => (
          <label key={c} className="pj-color">
            <input type="radio" name="color" value={c} checked={color === c} onChange={() => setColor(c)} />
            <span aria-hidden="true" className="pj-swatch" style={{ background: c }} />
            <span className="sr">Kolor {c}</span>
          </label>
        ))}
      </fieldset>

      <div className="pj-form-actions">
        <Link href={project ? `/projekty?id=${project.id}` : '/projekty'} className="btn btn-secondary">
          Anuluj
        </Link>
        <Save label={project ? 'Zapisz projekt' : 'Utwórz projekt'} />
      </div>
    </form>
  );
}

function Save({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary" disabled={pending}>
      {pending ? 'Zapisuję…' : label}
    </button>
  );
}
