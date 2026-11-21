import { sql } from 'drizzle-orm';

import { JournalGlyph, NoteGlyph, ProfileGlyph, ProjectGlyph } from '@/components/glyphs';
import { ScreenHeader } from '@/components/screen-header';
import { db } from '@/db';
import { listSessions } from '@/lib/auth/core';
import { requireUser } from '@/lib/auth/server';
import { ageFrom } from '@/lib/date';
import { getMedications, slotsLabel } from '@/lib/data/meds';
import { getProfile } from '@/lib/data/profile';
import { count, formatAgo, formatBytes, formatDateFull, formatNumber, formatWhen } from '@/lib/format';
import { describeDevice } from '@/lib/user-agent';

import { InlineField } from './inline-field';
import { MedsSection } from './meds-section';
import { PasswordRow } from './password-row';
import { SessionsList } from './sessions-list';
import './profile.css';

export const dynamic = 'force-dynamic';

async function databaseInfo(): Promise<{ version: string; size: string }> {
  try {
    const res = await db.execute<{ version: string; size: string }>(
      sql`SELECT current_setting('server_version') AS version, pg_database_size(current_database())::text AS size`,
    );
    const row = res.rows[0]!;
    return { version: row.version.split(' ')[0]!, size: formatBytes(Number(row.size)) };
  } catch {
    return { version: '?', size: '?' };
  }
}

export default async function ProfilePage() {
  const { user, session } = await requireUser();
  const [profile, meds, sessions, dbInfo] = await Promise.all([
    getProfile(),
    getMedications(),
    listSessions(db, user.id),
    databaseInfo(),
  ]);

  const age = profile.birthDate ? ageFrom(profile.birthDate) : null;
  const timezone = process.env.TZ || Intl.DateTimeFormat().resolvedOptions().timeZone;

  return (
    <div className="page page-narrow profile-page">
      <ScreenHeader
        title="Profil"
        sub="Konto, zdrowie i Twoje dane"
        tile="var(--marker)"
        icon={<ProfileGlyph size={28} />}
      />

      <div className="sheet profile-sheet">
        {/* ----------------------------------- Ty ----------------------------------- */}
        <section aria-labelledby="s-you" className="ps">
          <SectionHead id="s-you" title="Ty" tile="var(--marker)" icon={<ProfileGlyph size={18} />} />
          <dl className="ps-body">
            <InlineField field="fullName" label="Imię i nazwisko" value={profile.fullName} />
            <div className="row">
              <dt>Login</dt>
              <dd>{user.username}</dd>
            </div>
            <div className="row">
              <dt>Strefa czasowa</dt>
              <dd>{timezone}</dd>
            </div>
          </dl>
        </section>

        {/* --------------------------------- Zdrowie -------------------------------- */}
        <section aria-labelledby="s-health" className="ps">
          <SectionHead
            id="s-health"
            title="Zdrowie"
            tile="var(--journal)"
            icon={<JournalGlyph size={18} />}
            help="Podstawowe informacje, gdy będą potrzebne u lekarza. Widzisz je tylko Ty."
          />
          <div className="ps-body">
            <dl>
              <InlineField field="bloodType" label="Grupa krwi" value={profile.bloodType} placeholder="np. A Rh+" />
              <InlineField
                field="allergies"
                label="Alergie"
                value={profile.allergies.join(', ')}
                help="Oddziel przecinkami."
              />
              <InlineField
                field="chronicConditions"
                label="Choroby przewlekłe"
                value={profile.chronicConditions.join(', ')}
                help="Oddziel przecinkami."
              />
              <InlineField
                field="birthDate"
                label="Data urodzenia"
                type="date"
                value={profile.birthDate ?? ''}
                display={
                  profile.birthDate
                    ? `${formatDateFull(profile.birthDate)}${age !== null ? ` (${count(age, 'rok', 'lata', 'lat')})` : ''}`
                    : ''
                }
              />
              <InlineField
                field="weightKg"
                label="Waga"
                value={profile.weightKg !== null ? String(profile.weightKg).replace('.', ',') : ''}
                display={profile.weightKg !== null ? `${formatNumber(profile.weightKg, 1)} kg` : ''}
                inputMode="decimal"
              />
              <InlineField
                field="heightCm"
                label="Wzrost"
                value={profile.heightCm !== null ? String(profile.heightCm) : ''}
                display={profile.heightCm !== null ? `${profile.heightCm} cm` : ''}
                inputMode="numeric"
              />
              <InlineField field="insurance" label="Ubezpieczenie" value={profile.insurance} />
              <InlineField field="pesel" label="PESEL" value={profile.pesel} secret inputMode="numeric" />
            </dl>

            <MedsSection
              showOnToday={profile.showMedsOnToday}
              meds={meds.map((m) => ({
                id: m.id,
                name: m.name,
                dose: m.dose,
                schedule: m.schedule,
                times: m.times,
                when: slotsLabel(m.times),
                active: m.active,
              }))}
            />
          </div>
        </section>

        {/* -------------------------- Logowanie i bezpieczeństwo -------------------- */}
        <section aria-labelledby="s-sec" className="ps">
          <SectionHead
            id="s-sec"
            title="Logowanie i bezpieczeństwo"
            tile="var(--note)"
            icon={<NoteGlyph size={18} />}
            help="MyMind ma jedno konto. Tu zmieniasz hasło i sprawdzasz, gdzie jesteś zalogowany."
          />
          <div className="ps-body">
            <PasswordRow changed={`Zmienione ${formatAgo(user.passwordChangedAt)}`} />
            <h3 className="ps-h3">Aktywne sesje</h3>
            <SessionsList
              sessions={sessions.map((s) => ({
                id: s.id,
                device: describeDevice(s.userAgent),
                meta:
                  s.id === session.id
                    ? 'Aktywna teraz'
                    : `Ostatnio ${formatWhen(s.lastSeenAt)}${s.remember ? '' : ' · do zamknięcia przeglądarki'}`,
                current: s.id === session.id,
              }))}
            />
          </div>
        </section>

        {/* ----------------------------------- Dane --------------------------------- */}
        <section aria-labelledby="s-data" className="ps">
          <SectionHead
            id="s-data"
            title="Dane"
            tile="var(--project)"
            icon={<ProjectGlyph size={18} />}
            help="Wszystko leży w bazie PostgreSQL na Twoim serwerze."
          />
          <div className="ps-body">
            <dl>
              <div className="row">
                <dt>Baza</dt>
                <dd>
                  PostgreSQL {dbInfo.version} <span className="muted">{dbInfo.size}</span>
                </dd>
              </div>
              <div className="row">
                <dt>Kopia zapasowa</dt>
                <dd>
                  Robisz ją na serwerze:{' '}
                  <code className="ps-code">npm run db:backup</code>
                  <span className="field-help">
                    albo <code className="ps-code">docker compose exec -T db pg_dump …</code> — szczegóły w README.
                  </span>
                </dd>
              </div>
            </dl>
            <div className="ps-actions">
              <a href="/profil/eksport" className="btn btn-secondary btn-sm" download>
                Pobierz eksport (JSON)
              </a>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}

function SectionHead({
  id,
  title,
  tile,
  icon,
  help,
}: {
  id: string;
  title: string;
  tile: string;
  icon: React.ReactNode;
  help?: string;
}) {
  return (
    <div className="ps-head">
      <div className="ps-title">
        <span aria-hidden="true" className="ps-tile" style={{ background: tile }}>
          {icon}
        </span>
        <h2 id={id}>{title}</h2>
      </div>
      {help ? <p className="ps-help">{help}</p> : null}
    </div>
  );
}
