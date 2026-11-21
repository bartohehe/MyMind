// Liczba wierszy w każdej tabeli: `npm run db:counts`
//
//   npm run db:counts                         — wypisz
//   npm run db:counts -- --save before.json   — wypisz i zapisz do pliku
//   npm run db:counts -- --compare before.json
//       — porównaj z zapisanym wynikiem; kod wyjścia 1, jeśli którakolwiek
//         tabela z pliku ma teraz inną liczbę wierszy albo zniknęła.
//         Nowe tabele (z migracji) są tylko wypisywane.
import { readFileSync, writeFileSync } from 'node:fs';

import pg from 'pg';

import { databaseUrl, redact } from './lib/pg-cli.mjs';

const args = process.argv.slice(2);
const saveTo = args.includes('--save') ? args[args.indexOf('--save') + 1] : undefined;
const compareWith = args.includes('--compare') ? args[args.indexOf('--compare') + 1] : undefined;

const client = new pg.Client({ connectionString: databaseUrl() });
await client.connect();

const counts = {};
try {
  const { rows: tables } = await client.query(
    "SELECT tablename FROM pg_tables WHERE schemaname = 'public' ORDER BY tablename",
  );
  for (const { tablename } of tables) {
    const { rows } = await client.query(`SELECT COUNT(*)::int AS n FROM "${tablename}"`);
    counts[tablename] = rows[0].n;
  }
  counts['drizzle.__drizzle_migrations'] = await client
    .query('SELECT COUNT(*)::int AS n FROM drizzle.__drizzle_migrations')
    .then((r) => r.rows[0].n)
    .catch(() => 0);
} finally {
  await client.end();
}

console.log(`Baza: ${redact()}`);
for (const [table, n] of Object.entries(counts)) console.log(`  ${table.padEnd(30)} ${n}`);

if (saveTo) {
  writeFileSync(saveTo, JSON.stringify({ at: new Date().toISOString(), counts }, null, 2) + '\n');
  console.log(`Zapisano: ${saveTo}`);
}

if (compareWith) {
  const before = JSON.parse(readFileSync(compareWith, 'utf8')).counts;
  let ok = true;
  console.log(`\nPorównanie z ${compareWith}:`);
  for (const [table, n] of Object.entries(before)) {
    if (table.startsWith('drizzle.')) continue; // liczba migracji ma rosnąć
    const after = counts[table];
    const same = after === n;
    if (!same) ok = false;
    console.log(`  ${same ? 'OK ' : 'ŹLE'} ${table.padEnd(30)} przed ${n}, teraz ${after ?? 'BRAK TABELI'}`);
  }
  for (const table of Object.keys(counts)) {
    if (!(table in before)) console.log(`  NOWA ${table.padEnd(29)} ${counts[table]}`);
  }
  console.log(ok ? '\nWszystkie stare tabele mają tyle samo wierszy.' : '\nUWAGA: liczby wierszy się różnią!');
  if (!ok) process.exitCode = 1;
}
