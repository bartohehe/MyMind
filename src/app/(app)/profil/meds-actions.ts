'use server';

import { revalidatePath } from 'next/cache';
import { eq, sql } from 'drizzle-orm';
import { z } from 'zod';

import { db } from '@/db';
import { MED_SLOTS, medicationLogs, medications, profile } from '@/db/schema';
import { requireUser } from '@/lib/auth/server';
import { PROFILE_ID } from '@/lib/data/profile';
import { today } from '@/lib/date';

function revalidate() {
  revalidatePath('/profil');
  revalidatePath('/');
}

const toggleSchema = z.object({ id: z.coerce.number().int().positive(), slot: z.enum(MED_SLOTS) });

/**
 * Przełącza „wzięte dzisiaj" dla jednej pory — jednym atomowym upsertem na
 * (lek, dzisiejsza data, pora). Szybki podwójny klik nie rozjedzie stanu.
 */
export async function toggleTaken(id: number, slot: string): Promise<void> {
  await requireUser();
  const parsed = toggleSchema.safeParse({ id, slot });
  if (!parsed.success) return;

  await db
    .insert(medicationLogs)
    .values({ medicationId: parsed.data.id, date: today(), slot: parsed.data.slot, taken: true, takenAt: new Date() })
    .onConflictDoUpdate({
      target: [medicationLogs.medicationId, medicationLogs.date, medicationLogs.slot],
      set: {
        taken: sql`NOT ${medicationLogs.taken}`,
        takenAt: sql`CASE WHEN ${medicationLogs.taken} THEN NULL ELSE now() END`,
      },
    });
  revalidate();
}

/** „Przypominaj na stronie Dziś". */
export async function setShowMedsOnToday(show: boolean): Promise<void> {
  await requireUser();
  await db
    .insert(profile)
    .values({ id: PROFILE_ID, showMedsOnToday: show })
    .onConflictDoUpdate({ target: profile.id, set: { showMedsOnToday: show, updatedAt: new Date() } });
  revalidate();
}

export type MedState = { status: 'idle' | 'ok' | 'error'; message: string; at: number };

const medSchema = z.object({
  name: z.string().trim().min(1, 'Wpisz nazwę leku.').max(120, 'Za długa nazwa.'),
  dose: z.string().trim().max(60, 'Za długa dawka.'),
  schedule: z.string().trim().max(120, 'Za długa notatka.'),
});

function readSlots(formData: FormData) {
  const picked = formData.getAll('times').map(String);
  return MED_SLOTS.filter((slot) => picked.includes(slot));
}

/** Dodanie (bez id) albo edycja leku. */
export async function saveMedication(_prev: MedState, formData: FormData): Promise<MedState> {
  await requireUser();
  const at = Date.now();
  const parsed = medSchema.safeParse({
    name: formData.get('name') ?? '',
    dose: formData.get('dose') ?? '',
    schedule: formData.get('schedule') ?? '',
  });
  if (!parsed.success) return { status: 'error', message: parsed.error.issues[0]!.message, at };

  const times = readSlots(formData);
  if (times.length === 0) return { status: 'error', message: 'Zaznacz przynajmniej jedną porę.', at };

  const id = Number(formData.get('id'));
  try {
    if (Number.isInteger(id) && id > 0) {
      await db
        .update(medications)
        .set({ ...parsed.data, times, active: formData.get('active') === 'on' })
        .where(eq(medications.id, id));
    } else {
      await db.insert(medications).values({ ...parsed.data, times });
    }
  } catch (error) {
    console.error('saveMedication', error);
    return { status: 'error', message: 'Nie udało się zapisać leku.', at };
  }
  revalidate();
  return { status: 'ok', message: id > 0 ? 'Lek zapisany' : 'Lek dodany', at };
}

/** Usuwa lek razem z historią odhaczeń (kaskada) — UI pyta o potwierdzenie. */
export async function deleteMedication(id: number): Promise<void> {
  await requireUser();
  if (!Number.isInteger(id) || id <= 0) return;
  await db.delete(medications).where(eq(medications.id, id));
  revalidate();
}
