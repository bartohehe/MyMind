import 'server-only';

import { asc, desc, eq } from 'drizzle-orm';

import { db } from '@/db';
import { MED_SLOTS, medicationLogs, medications, type Medication, type MedSlot } from '@/db/schema';
import { today } from '@/lib/date';

export const SLOT_LABEL: Record<MedSlot, string> = {
  morning: 'rano',
  noon: 'w południe',
  evening: 'wieczorem',
};

export type SlotState = { slot: MedSlot; taken: boolean };
export type MedicationToday = Medication & { slots: SlotState[] };

/** Pory zawsze w kolejności dnia, bez duplikatów i śmieci z bazy. */
export function normalizeSlots(times: readonly string[]): MedSlot[] {
  const valid = MED_SLOTS.filter((slot) => times.includes(slot));
  return valid.length > 0 ? valid : ['morning'];
}

/**
 * Leki ze stanem „wzięte dzisiaj" per pora. Stan liczy się z logów z dzisiejszą
 * datą — nowy dzień to brak wierszy, czyli checkboxy same wracają do pustych.
 */
export async function getMedications(): Promise<MedicationToday[]> {
  const [meds, logs] = await Promise.all([
    db.select().from(medications).orderBy(desc(medications.active), asc(medications.name)),
    db.select().from(medicationLogs).where(eq(medicationLogs.date, today())),
  ]);
  const byKey = new Map(logs.map((log) => [`${log.medicationId}:${log.slot}`, log.taken]));
  return meds.map((m) => ({
    ...m,
    slots: normalizeSlots(m.times).map((slot) => ({
      slot,
      taken: byKey.get(`${m.id}:${slot}`) ?? false,
    })),
  }));
}

/** „rano, wieczorem" */
export function slotsLabel(times: readonly string[]): string {
  return normalizeSlots(times)
    .map((s) => SLOT_LABEL[s])
    .join(', ');
}
