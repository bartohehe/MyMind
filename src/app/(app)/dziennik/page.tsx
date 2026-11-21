import Link from 'next/link';

import { ChevronGlyph, JournalGlyph } from '@/components/glyphs';
import { ScreenHeader } from '@/components/screen-header';
import { requireUser } from '@/lib/auth/server';
import { addDays, toDateString, today } from '@/lib/date';
import { entriesBetween } from '@/lib/data/journal';
import { count, formatDay, formatMonth, formatTime, weekdayShort, WEEKDAYS_MIN } from '@/lib/format';

import { EntryItem } from './entry-item';
import { TodayEntry } from './today-entry';
import './journal.css';

export const dynamic = 'force-dynamic';

/** 'YYYY-MM' z parametru albo bieżący miesiąc. */
function readMonth(value: string | undefined, now: Date): { year: number; month: number } {
  const m = /^(\d{4})-(\d{2})$/.exec(value ?? '');
  if (m) {
    const year = Number(m[1]);
    const month = Number(m[2]) - 1;
    if (year > 1900 && year < 3000 && month >= 0 && month < 12) return { year, month };
  }
  return { year: now.getFullYear(), month: now.getMonth() };
}

const monthParam = (year: number, month: number) => {
  const d = new Date(year, month, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

export default async function JournalPage({
  searchParams,
}: {
  searchParams: Promise<{ m?: string }>;
}) {
  await requireUser();
  const now = new Date();
  const todayStr = today();
  const { year, month } = readMonth((await searchParams).m, now);

  const first = toDateString(new Date(year, month, 1));
  const last = toDateString(new Date(year, month + 1, 0));
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const isCurrentMonth = year === now.getFullYear() && month === now.getMonth();

  const [entries, todays] = await Promise.all([
    entriesBetween(first, last),
    isCurrentMonth ? Promise.resolve(null) : entriesBetween(todayStr, todayStr),
  ]);
  const todayEntries = (todays ?? entries).filter((e) => e.date === todayStr);

  // Pierwszy wpis każdego dnia — cel kliknięcia w kalendarzu.
  const firstOfDay = new Map<string, number>();
  for (const e of [...entries].reverse()) if (!firstOfDay.has(e.date)) firstOfDay.set(e.date, e.id);

  const leading = (new Date(year, month, 1).getDay() + 6) % 7; // poniedziałek = 0
  const cells = [
    ...Array.from({ length: leading }, () => null),
    ...Array.from({ length: daysInMonth }, (_, i) => addDays(first, i)),
  ];

  return (
    <div className="page journal-page">
      <ScreenHeader
        title="Dziennik"
        sub={`${count(firstOfDay.size, 'dzień', 'dni', 'dni')} z wpisem ${isCurrentMonth ? 'w tym miesiącu' : `w miesiącu ${formatMonth(year, month).toLowerCase()}`}`}
        tile="var(--journal)"
        icon={<JournalGlyph size={28} />}
      />

      <div className="journal-layout">
        <aside aria-labelledby="cal-h" className="sheet journal-cal">
          <div className="cal-head">
            <Link
              href={`/dziennik?m=${monthParam(year, month - 1)}`}
              className="icon-btn"
              aria-label="Poprzedni miesiąc"
            >
              <ChevronGlyph dir="left" />
            </Link>
            <h2 id="cal-h">{formatMonth(year, month)}</h2>
            <Link
              href={`/dziennik?m=${monthParam(year, month + 1)}`}
              className="icon-btn"
              aria-label="Następny miesiąc"
            >
              <ChevronGlyph dir="right" />
            </Link>
          </div>
          <div aria-hidden="true" className="cal-dow">
            {WEEKDAYS_MIN.map((d) => (
              <span key={d}>{d}</span>
            ))}
          </div>
          <ol className="cal-grid">
            {cells.map((date, i) => {
              if (!date) return <li key={`b${i}`} aria-hidden="true" />;
              const n = Number(date.slice(8));
              const id = firstOfDay.get(date);
              const isToday = date === todayStr;
              const label = `${formatDay(date)}${id ? ', jest wpis' : isToday ? ', dziś, bez wpisu' : ''}`;
              const cls = `cal-day${id ? ' has' : ''}${isToday ? ' today' : ''}`;
              return (
                <li key={date}>
                  {id ? (
                    <a href={`#wpis-${id}`} className={cls}>
                      <span aria-hidden="true">{n}</span>
                      <span className="sr">{label}</span>
                    </a>
                  ) : isToday ? (
                    <a href="#dzis" className={cls}>
                      <span aria-hidden="true">{n}</span>
                      <span className="sr">{label}</span>
                    </a>
                  ) : (
                    <span className={cls}>
                      <span aria-hidden="true">{n}</span>
                      <span className="sr">{label}</span>
                    </span>
                  )}
                </li>
              );
            })}
          </ol>
          <div className="cal-legend">
            <span>
              <span aria-hidden="true" className="cal-key has" />
              Jest wpis
            </span>
            <span>
              <span aria-hidden="true" className="cal-key today" />
              Dziś
            </span>
          </div>
          {!isCurrentMonth ? (
            <Link href="/dziennik" className="cal-back">
              Wróć do bieżącego miesiąca
            </Link>
          ) : null}
        </aside>

        <div className="journal-main">
          {todayEntries.length === 0 ? <TodayEntry heading={formatDay(todayStr)} /> : null}

          <section aria-labelledby="prev-h" className="sheet journal-list">
            <h2 id="prev-h" className="sr">
              Wpisy — {formatMonth(year, month)}
            </h2>
            {entries.length === 0 ? (
              <p className="journal-empty">
                {isCurrentMonth
                  ? 'W tym miesiącu nie ma jeszcze wpisów.'
                  : 'W tym miesiącu nie ma wpisów. Wybierz inny miesiąc strzałkami w kalendarzu.'}
              </p>
            ) : (
              <ol>
                {entries.map((e) => (
                  <EntryItem
                    key={e.id}
                    entry={{
                      id: e.id,
                      date: e.date,
                      content: e.content,
                      mood: e.mood,
                      day: String(Number(e.date.slice(8))),
                      weekday: weekdayShort(e.date),
                      heading: formatDay(e.date),
                      time: formatTime(e.createdAt),
                    }}
                  />
                ))}
              </ol>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}
