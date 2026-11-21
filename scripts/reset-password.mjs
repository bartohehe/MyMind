// Ustawia nowe hasło (albo zakłada konto, jeśli go nie ma) i wylogowuje wszystkie urządzenia.
//
//   docker exec -it mymind npm run reset-password
//   kubectl exec -it deploy/mymind -- npm run reset-password
//   npm run reset-password                 (lokalnie, DATABASE_URL z .env)
//
// Bez terminala (np. w skrypcie) czyta login i dwa razy hasło z kolejnych linii stdin.
// Dodatkowo zeruje blokadę logowania (wpis „udane logowanie" w login_attempts).
import readline from 'node:readline';

import { hash } from '@node-rs/argon2';
import pg from 'pg';

try {
  process.loadEnvFile();
} catch {
  // Brak .env — w kontenerze DATABASE_URL przychodzi ze środowiska.
}

// Te same parametry co src/lib/auth/password.ts (argon2id jest domyślny).
const ARGON2_OPTIONS = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };
const MIN_PASSWORD_LENGTH = 8;

const url = process.env.DATABASE_URL || 'postgres://mymind:mymind@localhost:5432/mymind';
const interactive = Boolean(process.stdin.isTTY);

const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: interactive });
const lines = interactive ? null : rl[Symbol.asyncIterator]();

/** Pytanie; przy haśle w terminalu nie pokazujemy wpisywanych znaków. */
function ask(question, { hidden = false } = {}) {
  if (!interactive) {
    process.stdout.write(question + '\n');
    return lines.next().then((r) => (r.done ? '' : r.value));
  }
  return new Promise((resolve) => {
    if (hidden) {
      const write = rl._writeToOutput.bind(rl);
      rl._writeToOutput = (text) => write(text.startsWith(question) ? text : text.replace(/[^\r\n]/g, ''));
      rl.question(question, (answer) => {
        rl._writeToOutput = write;
        process.stdout.write('\n');
        resolve(answer);
      });
    } else {
      rl.question(question, resolve);
    }
  });
}

const client = new pg.Client({ connectionString: url });
await client.connect();

try {
  const { rows } = await client.query('SELECT id, username FROM users ORDER BY id LIMIT 1');
  const existing = rows[0];

  const typed = (await ask(existing ? `Login [${existing.username}]: ` : 'Login nowego konta: ')).trim();
  const username = typed || existing?.username;
  if (!username) throw new Error('Login nie może być pusty.');

  const password = await ask('Nowe hasło: ', { hidden: true });
  if (password.length < MIN_PASSWORD_LENGTH) {
    throw new Error(`Hasło musi mieć co najmniej ${MIN_PASSWORD_LENGTH} znaków.`);
  }
  const repeat = await ask('Powtórz hasło: ', { hidden: true });
  if (password !== repeat) throw new Error('Hasła nie są takie same.');

  const passwordHash = await hash(password, ARGON2_OPTIONS);

  await client.query('BEGIN');
  let userId;
  if (existing) {
    // MyMind ma jedno konto — zmieniamy je (łącznie z loginem, jeśli wpisano inny).
    await client.query(
      'UPDATE users SET username = $1, password_hash = $2, password_changed_at = now() WHERE id = $3',
      [username, passwordHash, existing.id],
    );
    userId = existing.id;
  } else {
    const inserted = await client.query(
      'INSERT INTO users (username, password_hash) VALUES ($1, $2) RETURNING id',
      [username, passwordHash],
    );
    userId = inserted.rows[0].id;
  }
  const ended = await client.query('DELETE FROM sessions WHERE user_id = $1', [userId]);
  await client.query(
    "INSERT INTO login_attempts (username, ip, success) VALUES ($1, 'reset-password', true)",
    [username],
  );
  await client.query('COMMIT');

  console.log(
    `${existing ? 'Hasło zmienione' : 'Konto utworzone'} dla „${username}". ` +
      `Wylogowane sesje: ${ended.rowCount}. Blokada logowania wyzerowana.`,
  );
} catch (error) {
  await client.query('ROLLBACK').catch(() => {});
  console.error(`Nie udało się: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
} finally {
  rl.close();
  await client.end();
}
