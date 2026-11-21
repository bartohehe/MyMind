// Próba generalna migracji na kopii: `npm run db:verify-migration -- data/backups/plik.dump`
//
// 1. odtwarza kopię do bazy mymind_verify_test (nigdy do produkcyjnej),
// 2. zapisuje liczby wierszy „przed",
// 3. stosuje wszystkie brakujące migracje z ./drizzle,
// 4. porównuje liczby wierszy — kod wyjścia 1, jeśli którakolwiek stara tabela się zmieniła.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

import { databaseUrl } from './lib/pg-cli.mjs';

const file = process.argv[2];
const target = 'mymind_verify_test';
if (!file || !existsSync(file)) {
  console.error('Podaj plik kopii: npm run db:verify-migration -- data/backups/plik.dump');
  process.exit(1);
}

const url = new URL(databaseUrl());
url.pathname = `/${target}`;
const env = { ...process.env, DATABASE_URL: url.toString() };
const before = path.join('data', 'backups', `counts-before-${path.basename(file, '.dump')}.json`);

function run(label, cmd, args, opts = {}) {
  console.log(`\n=== ${label}`);
  const r = spawnSync(cmd, args, { stdio: 'inherit', ...opts });
  if (r.status !== 0) {
    console.error(`\n✗ ${label} — przerwane (kod ${r.status}).`);
    process.exit(r.status ?? 1);
  }
}

run('Odtwarzanie kopii do ' + target, process.execPath, ['scripts/db-restore-test.mjs', file, target]);
run('Liczby wierszy PRZED migracją', process.execPath, ['scripts/db-counts.mjs', '--save', before], { env });
run('Migracje', process.execPath, ['--import', 'tsx', 'src/db/migrate.ts'], { env });
run('Porównanie PO migracji', process.execPath, ['scripts/db-counts.mjs', '--compare', before], { env });
console.log(`\n✓ Migracja na kopii przeszła, dane nietknięte. Baza próbna: ${target}`);
