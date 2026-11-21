// Spójna kopia bazy: `npm run db:backup`
//
// pg_dump robi snapshot w jednej transakcji (REPEATABLE READ), więc kopia jest
// spójna nawet wtedy, gdy aplikacja w tym czasie zapisuje — nie trzeba niczego
// zatrzymywać. Format custom (-Fc) jest skompresowany i odtwarza się pg_restore.
//
// Po zapisie skrypt od razu sprawdza, czy plik się otwiera (`pg_restore --list`)
// i ile obiektów zawiera. Plik: data/backups/mymind-RRRRMMDD-GGMM.dump
import { createWriteStream, createReadStream, mkdirSync, statSync, unlinkSync } from 'node:fs';
import path from 'node:path';
import { finished } from 'node:stream/promises';

import { DB_CONTAINER, dockerPg, parseUrl, redact } from './lib/pg-cli.mjs';

const pad = (n) => String(n).padStart(2, '0');
const now = new Date();
const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}`;

const dir = path.resolve('data/backups');
mkdirSync(dir, { recursive: true });
const file = process.argv[2] ? path.resolve(process.argv[2]) : path.join(dir, `mymind-${stamp}.dump`);

const { user, password, database } = parseUrl();
console.log(`Kopia ${redact()} (kontener ${DB_CONTAINER}) → ${path.relative(process.cwd(), file)}`);

const out = createWriteStream(file, { flags: 'wx' }); // wx: nigdy nie nadpisuj istniejącej kopii
try {
  await dockerPg(['pg_dump', '-U', user, '-d', database, '--format=custom', '--no-owner'], {
    stdout: out,
    password,
  });
  await finished(out);
} catch (error) {
  out.destroy();
  try {
    unlinkSync(file); // niepełny plik nie może udawać kopii
  } catch {}
  console.error(`Kopia NIE powstała: ${error.message}`);
  process.exit(1);
}

// Weryfikacja: czy pg_restore potrafi przeczytać spis treści kopii.
const toc = await dockerPg(['pg_restore', '--list'], { stdin: createReadStream(file), capture: true });
const tables = toc.split('\n').filter((line) => / TABLE DATA public /.test(line)).length;
const size = statSync(file).size;

console.log(`OK: ${(size / 1024).toFixed(1)} KB, tabel z danymi w kopii: ${tables}`);
console.log(`Odtworzenie na bazę testową: npm run db:restore-test -- ${path.relative(process.cwd(), file)}`);
