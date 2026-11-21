import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

import { ensureInitialUser } from '@/lib/auth/core';

import { databaseUrl } from './config';
import * as schema from './schema';

/**
 * Po migracjach: jeśli nie ma jeszcze żadnego konta, zakłada je z
 * MYMIND_USERNAME / MYMIND_PASSWORD. Dzięki temu pierwsze wdrożenie z
 * logowaniem nie zamyka Cię za drzwiami. Istniejącego konta nie rusza.
 *
 * Własna, krótko żyjąca pula — tak jak w run-migrations.ts (bez 'server-only').
 */
export async function bootstrapAuth(log: (message: string) => void = console.log): Promise<void> {
  const pool = new Pool({ connectionString: databaseUrl(), max: 1 });
  try {
    await ensureInitialUser(
      drizzle({ client: pool, schema }),
      { username: process.env.MYMIND_USERNAME, password: process.env.MYMIND_PASSWORD },
      log,
    );
  } finally {
    await pool.end();
  }
}
