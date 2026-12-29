// One way to run SQL, wherever the shop is: Neon Postgres when DATABASE_URL is set,
// PGlite (Postgres that runs inside Node) on a developer's computer. Same SQL both ways.
import { mkdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { migrate } from './schema.js';

export class NoDatabase extends Error {}

async function connect() {
  if (process.env.DATABASE_URL) {
    const { neon } = await import('@neondatabase/serverless');
    const sql = neon(process.env.DATABASE_URL);
    return { kind: 'neon', query: (text, params = []) => sql.query(text, params) };
  }
  if (process.env.VERCEL) throw new NoDatabase('No database is connected yet. Add Neon to this project in Vercel.');
  const { PGlite } = await import('@electric-sql/pglite');
  const dir = fileURLToPath(new URL('../data/pg/', import.meta.url));
  await mkdir(dir, { recursive: true });
  const pg = new PGlite(dir);
  return { kind: 'local', query: async (text, params = []) => (await pg.query(text, params)).rows };
}

// kept on globalThis so that the dev server's reloads do not open a second copy of the files
export function database() {
  globalThis.manikaDb ??= connect()
    .then(async (db) => { await migrate(db); return db; })
    .catch((err) => { globalThis.manikaDb = null; throw err; });
  return globalThis.manikaDb;
}
