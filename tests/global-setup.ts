import { Client } from 'pg';

import { TEST_DATABASE_URL } from './db';

/** Świeża baza testowa z wszystkimi migracjami — produkcyjnej nigdy nie dotyka. */
export default async function setup() {
  const url = new URL(TEST_DATABASE_URL);
  const name = url.pathname.slice(1);
  if (!name.endsWith('_test')) {
    throw new Error(`Baza testowa musi kończyć się na _test (jest: ${name}).`);
  }

  const admin = new URL(TEST_DATABASE_URL);
  admin.pathname = '/postgres';
  const client = new Client({ connectionString: admin.toString() });
  await client.connect();
  try {
    await client.query(`DROP DATABASE IF EXISTS "${name}" WITH (FORCE)`);
    await client.query(`CREATE DATABASE "${name}"`);
  } finally {
    await client.end();
  }

  process.env.DATABASE_URL = TEST_DATABASE_URL;
  const { runMigrations } = await import('../src/db/run-migrations');
  await runMigrations({ attempts: 3, log: () => {} });
}
