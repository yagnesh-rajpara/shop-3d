// The whole API, as a function from a web Request to a Response. Vercel runs it
// through api/index.js; `npm run dev` runs it through vite.config.js.
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { database, NoDatabase } from './db.js';
import * as repo from './repo.js';
import { configured, passwordMatches, sessionCookie, signedIn } from './auth.js';
import * as check from './validate.js';

const json = (body, status = 200, headers = {}) => Response.json(body, { status, headers: { 'cache-control': 'no-store', ...headers } });
const fail = (message, status) => json({ error: message }, status);

const UPLOADS = {
  photo: { ext: /\.(jpe?g|png|webp)$/i, max: 5e6, types: ['image/jpeg', 'image/png', 'image/webp'] },
  model: { ext: /\.glb$/i, max: 15e6, types: ['model/gltf-binary', 'application/octet-stream'] },
};

async function upload(request, url) {
  // online: hand the browser a short-lived permit to send the file to Vercel Blob itself
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const { handleUpload } = await import('@vercel/blob/client');
    const reply = await handleUpload({
      request,
      body: await request.json(),
      onBeforeGenerateToken: async (pathname) => {
        if (!signedIn(request)) throw new check.Invalid('Please sign in again.');
        const rule = Object.values(UPLOADS).find((r) => r.ext.test(pathname));
        if (!rule) throw new check.Invalid('Only JPG, PNG, WEBP or GLB files can be uploaded.');
        return { allowedContentTypes: rule.types, maximumSizeInBytes: rule.max, addRandomSuffix: true };
      },
    });
    return json(reply);
  }
  if (process.env.VERCEL) return fail('File storage is not connected yet. Add Vercel Blob to this project.', 503);
  // on this computer: keep the file in public/uploads
  if (!signedIn(request)) return fail('Please sign in again.', 401);
  const name = (url.searchParams.get('name') || '').toLowerCase().replace(/[^a-z0-9.]+/g, '-').slice(-60);
  const rule = Object.values(UPLOADS).find((r) => r.ext.test(name));
  if (!rule) return fail('Only JPG, PNG, WEBP or GLB files can be uploaded.', 400);
  const bytes = Buffer.from(await request.arrayBuffer());
  if (/\.glb$/.test(name) && bytes.toString('latin1', 0, 4) !== 'glTF') return fail('That is not a valid .glb file.', 400);
  if (bytes.length > rule.max) return fail(`That file is larger than ${rule.max / 1e6} MB.`, 413);
  const stored = `${Date.now().toString(36)}-${name}`;
  await mkdir(new URL('../public/uploads/', import.meta.url), { recursive: true });
  await writeFile(new URL(`../public/uploads/${stored}`, import.meta.url), bytes);
  return json({ url: `./uploads/${stored}` });
}

// take the file itself off the disk or out of Blob once the library forgets it
async function removeFile(url) {
  if (url.startsWith('https://') && process.env.BLOB_READ_WRITE_TOKEN) {
    const { del } = await import('@vercel/blob');
    await del(url);
  } else if (/^\.\/uploads\/[\w.-]+$/.test(url)) {
    await unlink(new URL(`../public/${url.slice(2)}`, import.meta.url)).catch(() => {});
  }
}

async function route(request) {
  const url = new URL(request.url);
  const path = (url.searchParams.get('path') ?? url.pathname.replace(/^\/api\/?/, '')).replace(/\/$/, '');
  const method = request.method;

  // what the shop itself reads
  if (path === 'store' && method === 'GET') {
    const [settings, products] = await Promise.all([repo.settings(), repo.shopProducts()]);
    // Vercel's edge answers most visitors from its own copy for a few seconds; browsers
    // always ask again, so that an admin change is there on the next refresh
    return json({ settings, products }, 200, { 'cache-control': 'public, max-age=0, must-revalidate', 'vercel-cdn-cache-control': 's-maxage=10' });
  }

  // changes must come from our own pages
  const origin = request.headers.get('origin');
  if (method !== 'GET' && origin && new URL(origin).host !== url.host) return fail('Not allowed.', 403);

  if (path === 'admin/login' && method === 'POST') {
    if (!configured()) return fail('Set ADMIN_PASSWORD in the project settings first.', 503);
    const { password } = await request.json().catch(() => ({}));
    if (!passwordMatches(password)) {
      await new Promise((r) => setTimeout(r, 800));     // slow down guessing
      return fail('Wrong password.', 401);
    }
    return json({ ok: true }, 200, { 'set-cookie': sessionCookie(request) });
  }
  if (path === 'admin/logout' && method === 'POST') return json({ ok: true }, 200, { 'set-cookie': sessionCookie(request, { end: true }) });

  if (path === 'admin/upload') return method === 'POST' || method === 'PUT' ? upload(request, url) : fail('Not found.', 404);

  if (!signedIn(request)) return fail('Please sign in.', 401);
  const query = (key) => url.searchParams.get(key) ?? '';

  if (path === 'admin/me' && method === 'GET') {
    const db = await database();
    return json({ storage: db.kind, blob: Boolean(process.env.BLOB_READ_WRITE_TOKEN), settings: await repo.settings() });
  }
  if (path === 'admin/products' && method === 'GET') {
    return json(await repo.listProducts({
      search: query('q').slice(0, 60), category: query('category'),
      page: Math.max(1, Number(query('page')) || 1), size: Math.min(100, Number(query('size')) || 25),
    }));
  }
  if (path === 'admin/products' && method === 'POST') {
    const input = await request.json();
    const existing = input.id ? await repo.findProduct(input.id) : null;
    if (input.id && !existing) return fail('That piece no longer exists.', 404);
    const { product, dropped } = await repo.saveProduct(check.product(input, existing));
    await Promise.all(dropped.map(removeFile));
    return json({ product });
  }
  if (path === 'admin/products' && method === 'DELETE') {
    await Promise.all((await repo.deleteProduct(query('id'))).map(removeFile));
    return json({ ok: true });
  }
  if (path === 'admin/assets' && method === 'GET') return json({ items: await repo.listAssets(query('kind') || 'model') });
  if (path === 'admin/assets' && method === 'POST') return json({ asset: await repo.addAsset(check.asset(await request.json())) });
  if (path === 'admin/assets' && method === 'DELETE') {
    const gone = await repo.removeAsset(Number(query('id')) || 0);
    if (gone) await removeFile(gone);
    return json({ ok: true });
  }
  if (path === 'admin/settings' && method === 'POST') {
    const saved = check.settings(await request.json());
    await repo.saveSettings(saved);
    return json({ settings: saved });
  }
  return fail('Not found.', 404);
}

export async function handle(request) {
  try {
    return await route(request);
  } catch (err) {
    if (err instanceof check.Invalid) return fail(err.message, 400);
    if (err instanceof NoDatabase) return fail(err.message, 503);
    console.error(err);
    return fail('Something went wrong on the server.', 500);
  }
}
