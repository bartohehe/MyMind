'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import {
  JournalGlyph,
  LogoGlyph,
  NoteGlyph,
  PlusGlyph,
  ProfileGlyph,
  ProjectGlyph,
  SunGlyph,
} from '@/components/glyphs';
import { logout } from '@/lib/auth/actions';

/** Jedyne źródło prawdy o sekcjach w nawigacji. */
export const SECTIONS = [
  { href: '/', label: 'Dziś', tile: 'var(--marker)', Icon: SunGlyph },
  { href: '/notatki', label: 'Notatki', tile: 'var(--note)', Icon: NoteGlyph },
  { href: '/dziennik', label: 'Dziennik', tile: 'var(--journal)', Icon: JournalGlyph },
  { href: '/projekty', label: 'Projekty', tile: 'var(--project)', Icon: ProjectGlyph },
  { href: '/profil', label: 'Profil', tile: 'var(--marker)', Icon: ProfileGlyph },
] as const;

function isActive(pathname: string, href: string) {
  return href === '/' ? pathname === '/' : pathname === href || pathname.startsWith(`${href}/`);
}

export function Sidebar({ name, host }: { name: string; host: string }) {
  const pathname = usePathname();

  return (
    <aside className="side">
      <div className="side-top">
        <Link href="/" className="side-logo" aria-label="MyMind, strona główna">
          <span aria-hidden="true" className="side-logo-mark">
            <LogoGlyph />
          </span>
          MyMind
        </Link>
        <Link href="/#capture" className="btn btn-marker side-new">
          <PlusGlyph size={18} />
          <span>Nowa myśl</span>
        </Link>
      </div>

      <nav className="side-nav" aria-label="Sekcje">
        <ul>
          {SECTIONS.map(({ href, label, tile, Icon }) => (
            <li key={href}>
              <Link
                href={href}
                className="side-link"
                aria-current={isActive(pathname, href) ? 'page' : undefined}
              >
                <span aria-hidden="true" className="side-tile" style={{ background: tile }}>
                  <Icon size={17} />
                </span>
                <span>{label}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="side-user">
        <span aria-hidden="true" className="side-avatar">
          {(name[0] ?? '?').toUpperCase()}
        </span>
        <div className="side-user-text">
          <div className="side-user-name">{name}</div>
          <div className="side-user-host">{host}</div>
        </div>
        <form action={logout}>
          <button type="submit" className="side-logout">
            Wyloguj
          </button>
        </form>
      </div>
    </aside>
  );
}
