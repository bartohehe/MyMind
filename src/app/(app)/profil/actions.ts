'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';

import { db } from '@/db';
import { profile } from '@/db/schema';
import { changePassword, revokeOtherSessions, revokeSession } from '@/lib/auth/core';
import { requireUser } from '@/lib/auth/server';
import { PROFILE_ID } from '@/lib/data/profile';

export type FieldState = { status: 'idle' | 'ok' | 'error'; message: string; at: number };

type Parsed = { ok: true; value: unknown } | { ok: false; message: string };

const list = (v: string) =>
  v
    .split(/[,\n;]+/)
    .map((s) => s.trim())
    .filter(Boolean)
    .slice(0, 50);

const num = (v: string, min: number, max: number, integer: boolean): Parsed => {
  const t = v.replace(',', '.').replace(/\s/g, '');
  if (t === '') return { ok: true, value: null };
  const n = Number(t);
  if (!Number.isFinite(n) || n < min || n > max || (integer && !Number.isInteger(n))) {
    return { ok: false, message: `Podaj liczbę od ${min} do ${max}.` };
  }
  return { ok: true, value: n };
};

const text = (max: number) => (v: string): Parsed =>
  v.trim().length > max ? { ok: false, message: `Najwyżej ${max} znaków.` } : { ok: true, value: v.trim() };

/** Pola profilu edytowane pojedynczo (wiersz po wierszu, jak w makiecie). */
const FIELDS = {
  fullName: text(120),
  bloodType: text(16),
  insurance: text(120),
  allergies: (v: string): Parsed => ({ ok: true, value: list(v) }),
  chronicConditions: (v: string): Parsed => ({ ok: true, value: list(v) }),
  birthDate: (v: string): Parsed =>
    v === '' ? { ok: true, value: null } : /^\d{4}-\d{2}-\d{2}$/.test(v) ? { ok: true, value: v } : { ok: false, message: 'Zła data.' },
  weightKg: (v: string) => num(v, 1, 500, false),
  heightCm: (v: string) => num(v, 30, 260, true),
  pesel: (v: string): Parsed =>
    v.trim() === '' || /^\d{11}$/.test(v.trim())
      ? { ok: true, value: v.trim() }
      : { ok: false, message: 'PESEL ma 11 cyfr.' },
} satisfies Record<string, (v: string) => Parsed>;

export async function saveProfileField(_prev: FieldState, formData: FormData): Promise<FieldState> {
  await requireUser();
  const at = Date.now();
  const field = String(formData.get('field') ?? '');
  if (!Object.hasOwn(FIELDS, field)) return { status: 'error', message: 'Nieznane pole.', at };

  const parsed = FIELDS[field as keyof typeof FIELDS](String(formData.get('value') ?? ''));
  if (!parsed.ok) return { status: 'error', message: parsed.message, at };

  try {
    const set = { [field]: parsed.value, updatedAt: new Date() };
    await db
      .insert(profile)
      .values({ id: PROFILE_ID, ...set })
      .onConflictDoUpdate({ target: profile.id, set });
  } catch (error) {
    console.error('saveProfileField', error);
    return { status: 'error', message: 'Nie udało się zapisać.', at };
  }
  revalidatePath('/profil');
  revalidatePath('/');
  return { status: 'ok', message: 'Zapisano', at };
}

/* ------------------------------ Bezpieczeństwo ---------------------------- */

export type PasswordState = {
  status: 'idle' | 'ok' | 'error';
  message: string;
  field?: 'current' | 'next' | 'repeat';
  at: number;
};

export async function changePasswordAction(_prev: PasswordState, formData: FormData): Promise<PasswordState> {
  const { user, session } = await requireUser();
  const at = Date.now();
  const result = await changePassword(db, {
    user,
    keepSessionId: session.id,
    current: String(formData.get('current') ?? ''),
    next: String(formData.get('next') ?? ''),
    repeat: String(formData.get('repeat') ?? ''),
  });
  if (!result.ok) return { status: 'error', message: result.message, field: result.field, at };
  revalidatePath('/profil');
  return { status: 'ok', message: 'Hasło zmienione. Inne urządzenia zostały wylogowane.', at };
}

export async function endSession(id: number): Promise<void> {
  const { user, session } = await requireUser();
  if (!Number.isInteger(id) || id <= 0) return;
  await revokeSession(db, user.id, id);
  if (id === session.id) redirect('/login');
  revalidatePath('/profil');
}

export async function endOtherSessions(): Promise<void> {
  const { user, session } = await requireUser();
  await revokeOtherSessions(db, user.id, session.id);
  revalidatePath('/profil');
}
