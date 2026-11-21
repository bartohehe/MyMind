'use client';

import type { Mood } from '@/db/schema';

import { MOOD_LABEL, MOODS } from './moods';

/** Opcjonalny nastrój. Ponowne kliknięcie wybranego czyści wybór. */
export function MoodPicker({ value, onChange }: { value: Mood | null; onChange: (m: Mood | null) => void }) {
  return (
    <fieldset className="mood-picker">
      <legend>Nastrój (opcjonalnie)</legend>
      {MOODS.map((m) => (
        <button
          key={m}
          type="button"
          className="chip chip-sm"
          aria-pressed={value === m}
          onClick={() => onChange(value === m ? null : m)}
          style={value === m ? { background: 'var(--journal)' } : undefined}
        >
          {MOOD_LABEL[m]}
        </button>
      ))}
      <input type="hidden" name="mood" value={value ?? ''} />
    </fieldset>
  );
}
