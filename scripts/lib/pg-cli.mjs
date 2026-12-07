// Wspólne pomocniki skryptów bazodanowych (db:backup, db:counts, db:restore-test).
// Narzędzia Postgresa (pg_dump, pg_restore, psql) uruchamiamy WEWNĄTRZ kontenera
// bazy przez `docker exec` — na hoście (Windows, Pi) nie muszą być zainstalowane,
// a wersja klienta zawsze zgadza się z wersją serwera.
import { spawn } from 'node:child_process';

try {
  process.loadEnvFile();
} catch {
  // Brak .env — zostają zmienne środowiska albo domyślny lokalny adres.
}

export const DEFAULT_DATABASE_URL = 'postgres://mymind:mymind@localhost:5432/mymind';

/** Kontener z Postgresem (docker-compose.yml: container_name). */
export const DB_CONTAINER = process.env.MYMIND_DB_CONTAINER || 'mymind-db';

export function databaseUrl() {
  return process.env.DATABASE_URL || DEFAULT_DATABASE_URL;
}

/** Rozbija DATABASE_URL na części potrzebne narzędziom CLI. */
export function parseUrl(url = databaseUrl()) {
  const u = new URL(url);
  return {
    user: decodeURIComponent(u.username || 'postgres'),
    password: decodeURIComponent(u.password || ''),
    database: decodeURIComponent(u.pathname.replace(/^\//, '') || 'postgres'),
  };
}

/** Adres bez hasła — do logów. */
export function redact(url = databaseUrl()) {
  return url.replace(/:\/\/([^:@/]+):[^@/]*@/, '://$1:***@');
}

/**
 * `docker exec` z narzędziem Postgresa. stdin/stdout można podpiąć pod strumienie
 * (dump jest binarny, więc nie przechodzi przez stringi).
 */
export function dockerPg(args, { stdin, stdout, password, capture = false } = {}) {
  return new Promise((resolve, reject) => {
    const env = password ? ['-e', `PGPASSWORD=${password}`] : [];
    const child = spawn('docker', ['exec', '-i', ...env, DB_CONTAINER, ...args], {
      stdio: [stdin ? 'pipe' : 'ignore', stdout || capture ? 'pipe' : 'inherit', 'pipe'],
    });
    let out = '';
    let err = '';
    if (stdin) stdin.pipe(child.stdin);
    if (stdout) child.stdout.pipe(stdout);
    else if (capture) child.stdout.on('data', (chunk) => (out += chunk));
    child.stderr.on('data', (chunk) => (err += chunk));
    child.on('error', reject);
    child.on('close', (code) => {
      if (code === 0) resolve(out);
      else reject(new Error(`${args[0]} zakończył się kodem ${code}: ${err.trim()}`));
    });
  });
}
