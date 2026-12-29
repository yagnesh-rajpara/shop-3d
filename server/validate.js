// Everything saved from the admin panel passes through here first.
export const CATEGORIES = ['Ring', 'Earrings', 'Bangles', 'Bracelet', 'Necklace', 'Mangalsutra', 'Bridal'];
const PREFIX = { Ring: 'ring', Earrings: 'ear', Bangles: 'brace', Bracelet: 'brace', Necklace: 'neck', Mangalsutra: 'neck', Bridal: 'bridal' };

export class Invalid extends Error {}

// plain text only: the shop puts some of these straight into the page
const text = (value, max) => String(value ?? '').replace(/[<>]/g, '').trim().slice(0, max);
const fileUrl = (value) => {
  const url = String(value ?? '').trim();
  if (!url) return undefined;
  if (!/^(https:\/\/[^\s"'<>]+|\.?\/(uploads|photos|models)\/[\w./-]+)$/.test(url)) throw new Invalid('That file address is not allowed.');
  return url;
};

const assetId = (value) => (Number.isSafeInteger(Number(value)) && Number(value) > 0 ? Number(value) : null);
const count = (value) => (Number(value) > 0 ? Math.min(Math.round(Number(value)), 2e9) : null);

// a file that has just been uploaded, on its way into the library
export function asset(input) {
  const url = fileUrl(input.url);
  if (!url || !['photo', 'model'].includes(input.kind)) throw new Invalid('That is not a photo or 3D file.');
  return { kind: input.kind, url, name: text(input.name, 80) || 'Untitled', bytes: count(input.bytes), triangles: count(input.triangles) };
}

export const SPIN_MIN = 8, SPIN_MAX = 72;
function frames(list) {
  if (!Array.isArray(list) || !list.length) return [];
  if (list.length < SPIN_MIN || list.length > SPIN_MAX) throw new Invalid(`A 360° view needs ${SPIN_MIN} to ${SPIN_MAX} photos.`);
  return list.map(fileUrl).filter(Boolean);
}

export function product(input, existing) {
  const name = text(input.name, 60);
  const cat = CATEGORIES.includes(input.cat) ? input.cat : null;
  const price = Math.round(Number(input.price));
  if (!name) throw new Invalid('Give the piece a name.');
  if (!cat) throw new Invalid('Choose a category.');
  if (!(price > 0 && price < 1e9)) throw new Invalid('Enter a price in rupees.');
  const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 30);
  return {
    // the start of the id says what kind of jewellery it is; the shop relies on that
    id: existing?.id ?? `${PREFIX[cat]}-${slug || 'piece'}-${Date.now().toString(36).slice(-4)}`,
    name, cat, price,
    sku: text(input.sku, 24),
    metal: text(input.metal, 40),
    gem: text(input.gem, 60),
    setting: text(input.setting, 60),
    desc: text(input.desc, 400),
    photoId: assetId(input.photoId),
    spin: frames(input.spin),
    modelId: assetId(input.modelId),
    look: /^[\w-]{1,60}$/.test(input.look ?? '') ? input.look : undefined,
    show: input.show !== false,
    onCounter: input.onCounter !== false,
  };
}

export function settings(input) {
  const out = {
    name: text(input.name, 24),
    tagline: text(input.tagline, 40),
    since: text(input.since, 8),
    helper: text(input.helper, 20),
    whatsapp: String(input.whatsapp ?? '').replace(/\D/g, '').slice(0, 15),
    welcomeLine: text(input.welcomeLine, 140),
    panelNote: text(input.panelNote, 200),
  };
  if (!out.name) throw new Invalid('The shop needs a name.');
  if (!out.helper) throw new Invalid('Give the salesperson a name.');
  return out;
}
