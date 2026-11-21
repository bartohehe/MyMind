import { Sidebar } from '@/components/sidebar';
import { ToastProvider } from '@/components/toast';
import { requestMeta, requireUser } from '@/lib/auth/server';

import { getProfile } from '@/lib/data/profile';

/** Chroniona część aplikacji: bez ważnej sesji w bazie — przekierowanie na /login. */
export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const { user } = await requireUser();
  const [profile, { host }] = await Promise.all([getProfile(), requestMeta()]);
  const name = profile.fullName.trim().split(/\s+/)[0] || user.username;

  return (
    <ToastProvider>
      <a className="skip-link" href="#tresc">
        Przejdź do treści
      </a>
      <div className="app">
        <Sidebar name={name} host={host.replace(/:\d+$/, '')} />
        <main id="tresc" className="main" tabIndex={-1}>
          {children}
        </main>
      </div>
    </ToastProvider>
  );
}
