import { LangSwitch } from '@/components/lang-switch';
import { MobileNav, Sidebar, TopbarTitle } from '@/components/nav';
import { ThemeToggle } from '@/components/theme-toggle';
import { requireUser } from '@/lib/auth/server';

/** Chroniona część aplikacji: bez ważnej sesji w bazie — przekierowanie na /login. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireUser();

  return (
    <div className="app">
      <Sidebar />

      <div className="shell">
        <header className="topbar">
          <div className="topbar-title">
            <span className="topbar-mark">M</span>
            <TopbarTitle />
          </div>
          <div className="topbar-actions">
            <LangSwitch />
            <ThemeToggle />
          </div>
        </header>

        <main className="main">
          <div className="content">{children}</div>
          <div className="mobile-pad" />
        </main>
      </div>

      <MobileNav />
    </div>
  );
}
