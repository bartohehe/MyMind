'use client';

import { useActionState, useEffect, useId, useOptimistic, useRef, useState, useTransition } from 'react';
import { useFormStatus } from 'react-dom';

import { PlusGlyph } from '@/components/glyphs';
import { useToast } from '@/components/toast';

import { deleteMedication, saveMedication, setShowMedsOnToday, type MedState } from './meds-actions';

type Med = {
  id: number;
  name: string;
  dose: string;
  schedule: string;
  times: string[];
  when: string;
  active: boolean;
};

const SLOTS = [
  { id: 'morning', label: 'Rano' },
  { id: 'noon', label: 'W południe' },
  { id: 'evening', label: 'Wieczorem' },
] as const;

/** „Leki i suplementy" w sekcji Zdrowie + przełącznik „Przypominaj na stronie Dziś". */
export function MedsSection({ meds, showOnToday }: { meds: Med[]; showOnToday: boolean }) {
  const [adding, setAdding] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [, startTransition] = useTransition();
  const [remind, setRemind] = useOptimistic(showOnToday);

  return (
    <div id="leki" className="meds">
      <div className="meds-head">
        <h3 className="ps-h3">Leki i suplementy</h3>
        {!adding ? (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAdding(true)}>
            <PlusGlyph size={16} />
            <span>Dodaj lek</span>
          </button>
        ) : null}
      </div>

      {adding ? <MedForm med={null} onDone={() => setAdding(false)} /> : null}

      {meds.length === 0 && !adding ? (
        <p className="muted meds-empty">Nie masz zapisanych leków ani suplementów.</p>
      ) : (
        <ul>
          {meds.map((m) =>
            editingId === m.id ? (
              <li key={m.id} className="med-edit">
                <MedForm med={m} onDone={() => setEditingId(null)} />
              </li>
            ) : (
              <li key={m.id} className={`med-row${m.active ? '' : ' is-inactive'}`}>
                <span className="med-name">
                  {m.name}
                  {m.active ? null : <span className="med-badge">zakończony</span>}
                </span>
                <span className="muted med-dose">{m.dose || '—'}</span>
                <span className="muted med-when">{m.when}</span>
                <button type="button" className="link-btn med-edit-btn" onClick={() => setEditingId(m.id)}>
                  Edytuj<span className="sr"> — {m.name}</span>
                </button>
              </li>
            ),
          )}
        </ul>
      )}

      <label className="meds-remind">
        <input
          type="checkbox"
          checked={remind}
          onChange={(e) => {
            const next = e.target.checked;
            startTransition(async () => {
              setRemind(next);
              await setShowMedsOnToday(next);
            });
          }}
        />
        <span>
          <strong>Przypominaj na stronie Dziś</strong>
          <br />
          <span className="muted">
            {remind
              ? 'Na stronie Dziś widać małą listę do odhaczenia.'
              : 'Lista jest ukryta. Leki zostają tutaj, w profilu.'}
          </span>
        </span>
      </label>
    </div>
  );
}

function MedForm({ med, onDone }: { med: Med | null; onDone: () => void }) {
  const [state, action] = useActionState<MedState, FormData>(saveMedication, {
    status: 'idle',
    message: '',
    at: 0,
  });
  const [pending, startTransition] = useTransition();
  const toast = useToast();
  const handled = useRef(0);
  const id = useId();

  useEffect(() => {
    if (state.status === 'ok' && handled.current !== state.at) {
      handled.current = state.at;
      toast(state.message);
      onDone();
    }
  }, [state, toast, onDone]);

  return (
    <form action={action} className="med-form" aria-label={med ? `Edycja: ${med.name}` : 'Nowy lek'}>
      {med ? <input type="hidden" name="id" value={med.id} /> : null}
      {state.status === 'error' ? (
        <p role="alert" className="alert-danger">
          {state.message}
        </p>
      ) : null}
      <div className="med-form-grid">
        <div>
          <label htmlFor={`${id}-n`} className="field-label">
            Nazwa
          </label>
          <input id={`${id}-n`} name="name" className="input" defaultValue={med?.name} required autoFocus />
        </div>
        <div>
          <label htmlFor={`${id}-d`} className="field-label">
            Dawka
          </label>
          <input id={`${id}-d`} name="dose" className="input" defaultValue={med?.dose} placeholder="np. 2000 IU" />
        </div>
      </div>
      <div>
        <label htmlFor={`${id}-s`} className="field-label">
          Notatka (opcjonalnie)
        </label>
        <input
          id={`${id}-s`}
          name="schedule"
          className="input"
          defaultValue={med?.schedule}
          placeholder="np. na czczo"
        />
      </div>
      <fieldset className="med-slots">
        <legend className="field-label">Kiedy</legend>
        {SLOTS.map((s) => (
          <label key={s.id} className="check-row">
            <input
              type="checkbox"
              name="times"
              value={s.id}
              defaultChecked={med ? med.times.includes(s.id) : s.id === 'morning'}
            />
            {s.label}
          </label>
        ))}
      </fieldset>
      {med ? (
        <label className="check-row">
          <input type="checkbox" name="active" defaultChecked={med.active} />
          Biorę teraz (odznacz, gdy skończysz — historia zostaje)
        </label>
      ) : null}
      <div className="med-form-actions">
        {med ? (
          <button
            type="button"
            className="link-btn med-delete"
            disabled={pending}
            onClick={() => {
              if (window.confirm(`Usunąć „${med.name}" razem z historią odhaczeń? Tego nie da się cofnąć.`)) {
                startTransition(() => deleteMedication(med.id));
              }
            }}
          >
            Usuń lek
          </button>
        ) : null}
        <span className="med-form-spacer" />
        <button type="button" className="btn btn-secondary btn-sm" onClick={onDone}>
          Anuluj
        </button>
        <Save label={med ? 'Zapisz' : 'Dodaj'} />
      </div>
    </form>
  );
}

function Save({ label }: { label: string }) {
  const { pending } = useFormStatus();
  return (
    <button type="submit" className="btn btn-primary btn-sm" disabled={pending}>
      {pending ? 'Zapisuję…' : label}
    </button>
  );
}
