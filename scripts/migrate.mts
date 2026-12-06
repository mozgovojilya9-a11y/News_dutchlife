import { drizzle } from 'drizzle-orm/postgres-js';
import { migrate } from 'drizzle-orm/postgres-js/migrator';
import postgres from 'postgres';

const url = process.env.DATABASE_URL ?? '';
if (!url) {
  console.error('DATABASE_URL is empty');
  process.exit(1);
}

let where = '(unparseable URL)';
try {
  const u = new URL(url);
  where = `${u.protocol}//${u.username}@${u.hostname}:${u.port}${u.pathname}`;
} catch {}
console.log(`Connecting to ${where}`);

const client = postgres(url, { max: 1, prepare: false, connect_timeout: 15 });
try {
  await migrate(drizzle(client), { migrationsFolder: 'drizzle' });
  console.log('✓ Migrations applied');
} catch (e) {
  const err = e as { message?: string; code?: string; cause?: { message?: string; code?: string } };
  console.error('✗ Migration failed:', err.code ?? '', err.message ?? String(e));
  if (err.cause) console.error('  cause:', err.cause.code ?? '', err.cause.message ?? '');
  process.exitCode = 1;
} finally {
  await client.end();
}
