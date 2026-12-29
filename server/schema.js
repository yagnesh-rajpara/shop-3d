// The database's structure, as numbered steps. Never edit a step that has been
// released: add a new one below it, and it runs once on the next start.
import { DEFAULT_SETTINGS, DEFAULT_PRODUCTS } from '../src/defaults.js';

const STEPS = [
  [
    // every uploaded or built-in file, so that one file can serve many products
    `CREATE TABLE assets (
       id         bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
       kind       text NOT NULL CHECK (kind IN ('photo', 'model')),
       name       text NOT NULL,
       url        text NOT NULL UNIQUE,
       bytes      integer,
       triangles  integer,
       builtin    boolean NOT NULL DEFAULT false,
       created_at timestamptz NOT NULL DEFAULT now()
     )`,
    // a design; the physical pieces of a design will get their own table (tagging)
    `CREATE TABLE products (
       id          text PRIMARY KEY,
       name        text NOT NULL,
       category    text NOT NULL,
       sku         text NOT NULL DEFAULT '',
       price       integer NOT NULL CHECK (price > 0),
       metal       text NOT NULL DEFAULT '',
       gem         text NOT NULL DEFAULT '',
       setting     text NOT NULL DEFAULT '',
       description text NOT NULL DEFAULT '',
       photo_id    bigint REFERENCES assets(id) ON DELETE RESTRICT,
       model_id    bigint REFERENCES assets(id) ON DELETE RESTRICT,
       look        text,
       show        boolean NOT NULL DEFAULT true,
       on_counter  boolean NOT NULL DEFAULT true,
       position    bigint GENERATED ALWAYS AS IDENTITY,
       created_at  timestamptz NOT NULL DEFAULT now(),
       updated_at  timestamptz NOT NULL DEFAULT now()
     )`,
    `CREATE UNIQUE INDEX products_sku ON products (lower(sku)) WHERE sku <> ''`,
    `CREATE INDEX products_list ON products (category, position)`,
    `CREATE INDEX products_shop ON products (position) WHERE show`,
    `CREATE INDEX products_photo ON products (photo_id)`,
    `CREATE INDEX products_model ON products (model_id)`,
    `CREATE TABLE settings (key text PRIMARY KEY, value text NOT NULL)`,
  ],
  // photos taken all round a real piece, shown as a turning view; in shooting order
  [
    `CREATE TABLE product_frames (
       product_id text NOT NULL REFERENCES products(id) ON DELETE CASCADE,
       position   integer NOT NULL,
       url        text NOT NULL,
       PRIMARY KEY (product_id, position)
     )`,
  ],
  // the built-in 3D files were compressed
  [
    `UPDATE assets SET bytes = 537176 WHERE url = './models/rings/crossover.glb'`,
    `UPDATE assets SET bytes = 1712056 WHERE url = './models/necklaces/temple-haar.glb'`,
    `UPDATE assets SET bytes = 1401156 WHERE url = './models/necklaces/temple-choker.glb'`,
  ],
];

// files that ship with the site, and the pieces that use them
const BUILTIN = [
  ['model', 'Sangam Twist ring', './models/rings/crossover.glb', 537176, 68868, 'ring-infinity'],
  ['model', 'Devi Haar', './models/necklaces/temple-haar.glb', 1712056, 258888, 'neck-lakshmi-haar'],
  ['model', 'Chandra Choker', './models/necklaces/temple-choker.glb', 1401156, 214638, 'neck-vanki-choker'],
  ['photo', 'Sangam Twist photo', './photos/ring-infinity.png', 86439, null, 'ring-infinity'],
];

async function seed(db) {
  for (const p of DEFAULT_PRODUCTS) {
    await db.query(
      `INSERT INTO products (id, name, category, sku, price, metal, gem, setting, description)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) ON CONFLICT (id) DO NOTHING`,
      [p.id, p.name, p.cat, p.sku, p.price, p.metal, p.gem, p.setting, p.desc],
    );
  }
  for (const [kind, name, url, bytes, triangles, product] of BUILTIN) {
    await db.query(
      `INSERT INTO assets (kind, name, url, bytes, triangles, builtin) VALUES ($1,$2,$3,$4,$5,true) ON CONFLICT (url) DO NOTHING`,
      [kind, name, url, bytes, triangles],
    );
    const column = kind === 'model' ? 'model_id' : 'photo_id';
    await db.query(`UPDATE products SET ${column} = (SELECT id FROM assets WHERE url = $1) WHERE id = $2`, [url, product]);
  }
  for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
    await db.query('INSERT INTO settings (key, value) VALUES ($1,$2) ON CONFLICT (key) DO NOTHING', [key, value]);
  }
}

export async function migrate(db) {
  await db.query('CREATE TABLE IF NOT EXISTS schema_version (step integer PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
  const [{ done }] = await db.query('SELECT coalesce(max(step), 0)::int AS done FROM schema_version');
  for (let step = done; step < STEPS.length; step++) {
    for (const statement of STEPS[step]) await db.query(statement);
    if (step === 0) await seed(db);
    await db.query('INSERT INTO schema_version (step) VALUES ($1) ON CONFLICT DO NOTHING', [step + 1]);
  }
}
