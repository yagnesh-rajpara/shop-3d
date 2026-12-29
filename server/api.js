// The whole API, as a function from a web Request to a Response. Vercel runs it
// through api/index.js; `npm run dev` runs it through vite.config.js.
import { mkdir, writeFile } from 'node:fs/promises';
import { getStore, NoDatabase } from './store.js';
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
  if (bytes.length > rule.max) return fail(`That file is larger than ${rule.max / 1e6} MB.`, 413);
  const stored = `${Date.now().toString(36)}-${name}`;
  await mkdir(new URL('../public/uploads/', import.meta.url), { recursive: true });
  await writeFile(new URL(`../public/uploads/${stored}`, import.meta.url), bytes);
  return json({ url: `./uploads/${stored}` });
}

async function route(request) {
  const url = new URL(request.url);
  const path = (url.searchParams.get('path') ?? url.pathname.replace(/^\/api\/?/, '')).replace(/\/$/, '');
  const method = request.method;

  // what the shop itself reads
  if (path === 'store' && method === 'GET') {
    const data = await (await getStore()).read();
    return json({ settings: data.settings, products: data.products.filter((p) => p.show !== false) });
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
  const store = await getStore();

  if (path === 'admin/data' && method === 'GET') {
    return json({ ...(await store.read()), storage: store.kind, blob: Boolean(process.env.BLOB_READ_WRITE_TOKEN) });
  }
  if (path === 'admin/products' && method === 'POST') {
    const input = await request.json();
    const existing = input.id ? (await store.read()).products.find((p) => p.id === input.id) : null;
    if (input.id && !existing) return fail('That piece no longer exists.', 404);
    const saved = check.product(input, existing);
    await store.saveProduct(saved);
    return json({ product: saved });
  }
  if (path === 'admin/products' && method === 'DELETE') {
    await store.deleteProduct(url.searchParams.get('id') || '');
    return json({ ok: true });
  }
  if (path === 'admin/settings' && method === 'POST') {
    const saved = check.settings(await request.json());
    await store.saveSettings(saved);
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
