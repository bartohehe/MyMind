import type { Metadata, Viewport } from 'next';
import { Bricolage_Grotesque, Hanken_Grotesk, Newsreader, Spectral } from 'next/font/google';

import { APP_NAME } from '@/config/tabs';
import { themeInitScript } from '@/components/theme-toggle';
import { I18nProvider } from '@/i18n/client';
import { getI18n } from '@/i18n/server';

import './globals.css';
import './tokens.css';
import './ui.css';

// Fonty z designu. next/font pobiera je w trakcie builda i serwuje lokalnie,
// więc aplikacja na Pi działa bez dostępu do internetu.
// Hanken Grotesk jest fontem zmiennym — bez `weight` dostajemy pełen zakres.
const sans = Hanken_Grotesk({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-sans',
  display: 'swap',
});

const serif = Spectral({
  subsets: ['latin', 'latin-ext'],
  weight: ['400', '500', '600'],
  variable: '--font-serif',
  display: 'swap',
});

// Fonty redesignu: Bricolage Grotesque (interfejs) i Newsreader (treść).
const bricolage = Bricolage_Grotesque({
  subsets: ['latin', 'latin-ext'],
  axes: ['opsz'],
  variable: '--font-bricolage',
  display: 'swap',
});

const newsreader = Newsreader({
  subsets: ['latin', 'latin-ext'],
  style: ['normal', 'italic'],
  axes: ['opsz'],
  variable: '--font-newsreader',
  display: 'swap',
});

export async function generateMetadata(): Promise<Metadata> {
  const { t } = await getI18n();
  return {
    title: APP_NAME,
    description: `${APP_NAME} — ${t.app.tagline}.`,
  };
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const { locale } = await getI18n();

  return (
    // Skrypt inicjalizujący podmienia data-theme przed hydratacją — to zamierzona
    // różnica względem HTML-a z serwera, więc uciszamy ostrzeżenie Reacta.
    <html
      lang={locale}
      data-theme="light"
      className={`${sans.variable} ${serif.variable} ${bricolage.variable} ${newsreader.variable}`}
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <I18nProvider locale={locale}>
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
