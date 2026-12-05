import { defineConfig } from 'drizzle-kit';

const url = process.env.DATABASE_URL ?? '';

export default defineConfig(
  url.startsWith('pglite:')
    ? { schema: './src/db/schema.ts', out: './drizzle', dialect: 'postgresql', driver: 'pglite', dbCredentials: { url: url.slice(7) } }
    : { schema: './src/db/schema.ts', out: './drizzle', dialect: 'postgresql', dbCredentials: { url } },
);
