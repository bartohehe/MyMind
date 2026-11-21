// Odtwarza kopię do BAZY TESTOWEJ: `npm run db:restore-test -- data/backups/plik.dump [nazwa_bazy]`
//
// Domyślna baza docelowa: mymind_test. Ze względów bezpieczeństwa skrypt odmawia
// pracy na bazie, której nazwa nie kończy się na `_test` — produkcyjnej `mymind`
// nie da się nim nadpisać. Baza testowa jest tworzona od nowa przy każdym uruchomieniu.
import { createReadStream, existsSync } from 'node:fs';

import { dockerPg, parseUrl } from './lib/pg-cli.mjs';

const [file, target = 'mymind_test'] = process.argv.slice(2);

if (!file || !existsSync(file)) {
  console.error('Podaj istniejący plik kopii: npm run db:restore-test -- data/backups/plik.dump');
  process.exit(1);
}
if (!/_test$/.test(target)) {
  console.error(`Odmawiam: „${target}" nie kończy się na _test. Ten skrypt nadpisuje bazę docelową.`);
  process.exit(1);
}

const { user, password } = parseUrl();

// Baza „postgres" służy tylko do zarządzania — w niej nie ma danych aplikacji.
await dockerPg(['dropdb', '-U', user, '--if-exists', target], { password });
await dockerPg(['createdb', '-U', user, target], { password });
await dockerPg(['pg_restore', '-U', user, '-d', target, '--no-owner', '--exit-on-error'], {
  stdin: createReadStream(file),
  password,
});

console.log(`Odtworzono ${file} → ${target}`);
console.log(`Użyj: DATABASE_URL=postgres://${user}:***@localhost:5432/${target}`);
