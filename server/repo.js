// Every query the shop and the admin panel make.
import { database } from './db.js';
import { DEFAULT_SETTINGS } from '../src/defaults.js';
import { Invalid } from './validate.js';

const PRODUCT = `p.id, p.name, p.category AS cat, p.price, p.sku, p.metal, p.gem, p.setting, p.description AS "desc",
  p.look, p.show, p.on_counter AS "onCounter", p.photo_id::int AS "photoId", p.model_id::int AS "modelId",
  ph.url AS photo, md.url AS model,
  (SELECT json_agg(f.url ORDER BY f.position) FROM product_frames f WHERE f.product_id = p.id) AS spin`;
const FROM = 'FROM products p LEFT JOIN assets ph ON ph.id = p.photo_id LEFT JOIN assets md ON md.id = p.model_id';
// leave out what is empty, as the shop expects
const tidy = (row) => Object.fromEntries(Object.entries(row).filter(([, v]) => v !== null));

export async function settings() {
  const db = await database();
  const rows = await db.query('SELECT key, value FROM settings');
  return { ...DEFAULT_SETTINGS, ...Object.fromEntries(rows.map((r) => [r.key, r.value])) };
}

export async function saveSettings(values) {
  const db = await database();
  const entries = Object.entries(values);
  const slots = entries.map((_, i) => `($${i * 2 + 1}, $${i * 2 + 2})`).join(',');
  await db.query(`INSERT INTO settings (key, value) VALUES ${slots} ON CONFLICT (key) DO UPDATE SET value = EXCLUDED.value`, entries.flat());
}

export async function shopProducts() {
  const db = await database();
  return (await db.query(`SELECT ${PRODUCT} ${FROM} WHERE p.show ORDER BY p.position`)).map(tidy);
}

// One page of the product master, filtered in the database.
export async function listProducts({ search = '', category = '', page = 1, size = 25 }) {
  const db = await database();
  const where = [], params = [];
  if (search) {
    params.push(`%${search.replace(/[\\%_]/g, '\\$&')}%`);
    where.push(`(p.name ILIKE $${params.length} OR p.sku ILIKE $${params.length})`);
  }
  if (category) {
    params.push(category);
    where.push(`p.category = $${params.length}`);
  }
  const filter = where.length ? `WHERE ${where.join(' AND ')}` : '';
  const [{ total }] = await db.query(`SELECT count(*)::int AS total FROM products p ${filter}`, params);
  const rows = await db.query(
    `SELECT ${PRODUCT} ${FROM} ${filter} ORDER BY p.position LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
    [...params, size, (page - 1) * size],
  );
  const counts = await db.query('SELECT category, count(*)::int AS n FROM products WHERE show AND on_counter GROUP BY category');
  return { items: rows.map(tidy), total, page, size, onCounter: Object.fromEntries(counts.map((c) => [c.category, c.n])) };
}

export async function findProduct(id) {
  const db = await database();
  const [row] = await db.query(`SELECT ${PRODUCT} ${FROM} WHERE p.id = $1`, [id]);
  return row ? tidy(row) : null;
}

export async function saveProduct(p) {
  const db = await database();
  for (const [id, kind] of [[p.photoId, 'photo'], [p.modelId, 'model']]) {
    if (id && !(await db.query('SELECT 1 FROM assets WHERE id = $1 AND kind = $2', [id, kind])).length) {
      throw new Invalid('That file is no longer in the library.');
    }
  }
  if (p.sku && (await db.query('SELECT 1 FROM products WHERE lower(sku) = lower($1) AND id <> $2', [p.sku, p.id])).length) {
    throw new Invalid(`Another piece already has the code ${p.sku}.`);
  }
  await db.query(
    `INSERT INTO products (id, name, category, sku, price, metal, gem, setting, description, photo_id, model_id, look, show, on_counter)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14)
     ON CONFLICT (id) DO UPDATE SET name=$2, category=$3, sku=$4, price=$5, metal=$6, gem=$7, setting=$8, description=$9,
       photo_id=$10, model_id=$11, look=$12, show=$13, on_counter=$14, updated_at=now()`,
    [p.id, p.name, p.cat, p.sku, p.price, p.metal, p.gem, p.setting, p.desc, p.photoId, p.modelId, p.look ?? null, p.show, p.onCounter],
  );
  // one statement, so the old set is never left half replaced
  const dropped = (await db.query('SELECT url FROM product_frames WHERE product_id = $1', [p.id]))
    .map((r) => r.url).filter((url) => !p.spin.includes(url));
  await db.query(
    `WITH fresh AS (SELECT value AS url, ordinality::int AS position FROM json_array_elements_text($2::json) WITH ORDINALITY),
          extra AS (DELETE FROM product_frames WHERE product_id = $1 AND position > (SELECT count(*) FROM fresh))
     INSERT INTO product_frames (product_id, position, url) SELECT $1, position, url FROM fresh
     ON CONFLICT (product_id, position) DO UPDATE SET url = EXCLUDED.url`,
    [p.id, JSON.stringify(p.spin)],
  );
  return { product: await findProduct(p.id), dropped };
}

// Returns the 360° photos that are now nobody's, so that their files can be removed.
export async function deleteProduct(id) {
  const db = await database();
  const frames = await db.query('SELECT url FROM product_frames WHERE product_id = $1', [id]);
  await db.query('DELETE FROM products WHERE id = $1', [id]);
  return frames.map((r) => r.url);
}

// The file library, with how many pieces use each file.
export async function listAssets(kind) {
  const db = await database();
  return db.query(
    `SELECT a.id::int AS id, a.kind, a.name, a.url, a.bytes, a.triangles, a.builtin, count(p.id)::int AS uses,
            coalesce(string_agg(p.name, ', ' ORDER BY p.position), '') AS "usedBy"
     FROM assets a LEFT JOIN products p ON p.photo_id = a.id OR p.model_id = a.id
     WHERE a.kind = $1 GROUP BY a.id ORDER BY a.created_at DESC, a.id DESC`,
    [kind],
  );
}

export async function addAsset(a) {
  const db = await database();
  const [row] = await db.query(
    `INSERT INTO assets (kind, name, url, bytes, triangles) VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (url) DO UPDATE SET name = EXCLUDED.name
     RETURNING id::int AS id, kind, name, url, bytes, triangles, builtin`,
    [a.kind, a.name, a.url, a.bytes, a.triangles],
  );
  return row;
}

export async function removeAsset(id) {
  const db = await database();
  const [asset] = await db.query(
    `SELECT url, builtin, (SELECT count(*)::int FROM products WHERE photo_id = $1 OR model_id = $1) AS uses FROM assets WHERE id = $1`, [id]);
  if (!asset) return null;
  if (asset.builtin) throw new Invalid('This file is part of the shop and cannot be deleted.');
  if (asset.uses) throw new Invalid('A piece is still using this file. Change that piece first.');
  await db.query('DELETE FROM assets WHERE id = $1', [id]);
  return asset.url;
}
