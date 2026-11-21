import { sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';

import * as schema from '@/db/schema';

/**
 * Osobna, jednorazowa baza na testy. Nazwa MUSI kończyć się na _test —
 * global-setup.ts kasuje ją i zakłada od nowa przed każdym uruchomieniem.
 */
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL || 'postgres://mymind:mymind@localhost:5432/mymind_vitest_test';

export function testDb() {
  const pool = new Pool({ connectionString: TEST_DATABASE_URL, max: 2 });
  return { db: drizzle({ client: pool, schema }), pool };
}

export async function truncate(db: ReturnType<typeof testDb>['db'], tables: string[]) {
  await db.execute(sql.raw(`TRUNCATE ${tables.map((t) => `"${t}"`).join(', ')} RESTART IDENTITY CASCADE`));
}
