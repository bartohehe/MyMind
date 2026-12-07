import type { Metadata } from 'next';
import { redirect } from 'next/navigation';

import { LogoGlyph, NoteGlyph } from '@/components/glyphs';
import { db } from '@/db';
import { safeNext } from '@/lib/auth/constants';
import { getLockState } from '@/lib/auth/core';
import { lockedMessage } from '@/lib/auth/lockout';
import { getCurrentSession, requestMeta } from '@/lib/auth/server';

import { LoginForm } from './login-form';
import './login.css';

export const metadata: Metadata = { title: 'Zaloguj się · MyMind' };
export const dynamic = 'force-dynamic';

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const next = safeNext((await searchParams).next);
  if (await getCurrentSession()) redirect(next);

  const [{ host }, lock] = await Promise.all([requestMeta(), getLockState(db)]);
  const hostname = host.replace(/:\d+$/, '') || 'tym serwerze';

  return (
    <div className="login">
      <Collage />

      <div className="login-brand">
        <p className="login-logo">
          <span aria-hidden="true" className="login-logo-mark">
            <LogoGlyph size={30} />
          </span>
          MyMind
        </p>
        <p className="login-tagline">Twoje notatki, dziennik i projekty. Na Twoim serwerze.</p>
      </div>

      <main className="login-card">
        <h1>Zaloguj się</h1>
        <p className="login-sub">Prywatna instancja na {hostname}</p>
        <LoginForm next={next} initialError={lock.locked ? lockedMessage(lock.lockedUntil) : ''} />
      </main>

      <p className="login-help">
        Nie pamiętasz hasła? Ustawisz nowe z konsoli serwera:
        <br />
        <code>docker exec -it mymind npm run reset-password</code>
      </p>
    </div>
  );
}

/** Dekoracyjny kolaż kart (tylko szerokie ekrany). Przykładowe treści, nie Twoje dane. */
function Collage() {
  return (
    <div className="collage" aria-hidden="true">
      <div className="fl fl-note">
        <div className="fl-kind">
          <NoteGlyph size={16} />
          Notatka
        </div>
        <p className="fl-title">Ingress na k3s: Traefik czy nginx?</p>
        <span className="fl-tag">#homelab</span>
      </div>
      <div className="fl fl-journal">
        <div className="fl-stamp">
          <span>17</span>
          <span>wt.</span>
        </div>
        <p>Migracje wreszcie przechodzą na czysto. Jutro CRUD urządzeń.</p>
      </div>
      <div className="fl fl-project">
        <div className="fl-row">
          <span className="fl-name">Patchbay</span>
          <span className="fl-progress">2 z 6</span>
        </div>
        <span className="fl-bar">
          <span style={{ width: '33%' }} />
        </span>
        <div className="fl-task">
          <span className="fl-box" />
          <span className="mk">CRUD urządzeń w API</span>
        </div>
        <div className="fl-task fl-done">
          <span className="fl-box fl-box-on" />
          <s>Schemat bazy i migracje</s>
        </div>
      </div>
      <div className="fl fl-sticky">
        <p>Siatkówka w czwartek. Wziąć ochraniacze.</p>
      </div>
    </div>
  );
}
