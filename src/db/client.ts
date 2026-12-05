import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import * as schema from './schema';

export type Db = PgDatabase<PgQueryResultHKT, typeof schema>;

let db: Db | undefined;

/**
 * Production: any Postgres (Supabase pooler / Neon) via postgres-js (DATABASE_URL=postgres://...).
 * prepare:false keeps it compatible with Supabase's transaction pooler (port 6543).
 * Local development without an account: DATABASE_URL=pglite:./.data/dev (run `npm run db:migrate` first).
 */
export function getDb(): Db {
  if (!db) {
    const url = process.env.DATABASE_URL;
    if (!url) throw new Error('DATABASE_URL is not set');
    if (url.startsWith('pglite:')) {
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { PGlite } = require('@electric-sql/pglite') as typeof import('@electric-sql/pglite');
      // eslint-disable-next-line @typescript-eslint/no-require-imports
      const { drizzle: drizzlePglite } = require('drizzle-orm/pglite') as typeof import('drizzle-orm/pglite');
      db = drizzlePglite(new PGlite(url.slice('pglite:'.length)), { schema }) as unknown as Db;
    } else {
      db = drizzle(postgres(url, { prepare: false, max: 1 }), { schema }) as unknown as Db;
    }
  }
  return db;
}
