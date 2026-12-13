import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';

/** Real Postgres running inside Node, for tests and for local development without Neon. */
export async function localDb(directory) {
  const pg = new PGlite(directory);
  await pg.exec(await readFile(new URL('../db/schema.sql', import.meta.url), 'utf8'));
  return { query: async (text, params) => (await pg.query(text, params)).rows, close: () => pg.close() };
}
