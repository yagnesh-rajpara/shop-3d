// Where products and settings are kept: Neon Postgres when DATABASE_URL is set,
// otherwise a JSON file on this computer (for working on the shop locally).
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { DEFAULT_SETTINGS, DEFAULT_PRODUCTS } from '../src/defaults.js';

const FILE = new URL('../data/store.json', import.meta.url);
const fresh = () => ({ settings: { ...DEFAULT_SETTINGS }, products: DEFAULT_PRODUCTS.map((p) => ({ ...p })) });

export class NoDatabase extends Error {}

async function neonStore(url) {
  const { neon } = await import('@neondatabase/serverless');
  const sql = neon(url);
  await sql`CREATE TABLE IF NOT EXISTS shop_products (id text PRIMARY KEY, position serial, data jsonb NOT NULL)`;
  await sql`CREATE TABLE IF NOT EXISTS shop_settings (id int PRIMARY KEY, data jsonb NOT NULL)`;
  // The settings row doubles as the mark that the database has been filled, so a
  // shop whose owner deletes every piece stays empty.
  const [filled] = await sql`SELECT 1 FROM shop_settings WHERE id = 1`;
  if (!filled) {
    for (const p of DEFAULT_PRODUCTS) {
      await sql`INSERT INTO shop_products (id, data) VALUES (${p.id}, ${JSON.stringify(p)}) ON CONFLICT (id) DO NOTHING`;
    }
    await sql`INSERT INTO shop_settings (id, data) VALUES (1, ${JSON.stringify(DEFAULT_SETTINGS)}) ON CONFLICT (id) DO NOTHING`;
  }
  return {
    kind: 'database',
    async read() {
      const rows = await sql`SELECT data FROM shop_products ORDER BY position`;
      const [settings] = await sql`SELECT data FROM shop_settings WHERE id = 1`;
      return { settings: { ...DEFAULT_SETTINGS, ...settings?.data }, products: rows.map((r) => r.data) };
    },
    async saveProduct(p) {
      await sql`INSERT INTO shop_products (id, data) VALUES (${p.id}, ${JSON.stringify(p)})
                ON CONFLICT (id) DO UPDATE SET data = EXCLUDED.data`;
    },
    async deleteProduct(id) {
      await sql`DELETE FROM shop_products WHERE id = ${id}`;
    },
    async saveSettings(s) {
      await sql`UPDATE shop_settings SET data = ${JSON.stringify(s)} WHERE id = 1`;
    },
  };
}

function fileStore() {
  const read = async () => {
    try { return JSON.parse(await readFile(FILE, 'utf8')); } catch (err) {
      if (err.code === 'ENOENT') return fresh();
      throw err;
    }
  };
  const write = async (change) => {
    const data = await read();
    change(data);
    await mkdir(new URL('./', FILE), { recursive: true });
    await writeFile(FILE, JSON.stringify(data, null, 2));
  };
  return {
    kind: 'file',
    read,
    saveProduct: (p) => write((d) => {
      const i = d.products.findIndex((x) => x.id === p.id);
      if (i < 0) d.products.push(p); else d.products[i] = p;
    }),
    deleteProduct: (id) => write((d) => { d.products = d.products.filter((p) => p.id !== id); }),
    saveSettings: (s) => write((d) => { d.settings = s; }),
  };
}

// On Vercel without a database the shop can still be read, but nothing can be saved.
function readOnlyStore() {
  const refuse = () => { throw new NoDatabase('No database is connected yet. Add Neon to this project in Vercel.'); };
  return { kind: 'none', read: async () => fresh(), saveProduct: refuse, deleteProduct: refuse, saveSettings: refuse };
}

let ready;
export function getStore() {
  ready ??= (async () => {
    if (process.env.DATABASE_URL) return neonStore(process.env.DATABASE_URL);
    return process.env.VERCEL ? readOnlyStore() : fileStore();
  })().catch((err) => { ready = null; throw err; });
  return ready;
}
