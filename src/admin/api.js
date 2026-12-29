// Talking to the server.
async function call(path, { method = 'GET', body, raw, query = '' } = {}) {
  const reply = await fetch(`/api/admin/${path}${query}`, {
    method,
    headers: body ? { 'content-type': 'application/json' } : raw ? { 'content-type': raw.type || 'application/octet-stream' } : {},
    body: body ? JSON.stringify(body) : raw,
  });
  const data = await reply.json().catch(() => ({}));
  if (!reply.ok) throw Object.assign(new Error(data.error || 'The server did not answer.'), { status: reply.status });
  return data;
}

export const api = {
  me: () => call('me'),
  products: (filter) => call('products', { query: `?${new URLSearchParams(filter)}` }),
  assets: (kind) => call('assets', { query: `?kind=${kind}` }),
  addAsset: (a) => call('assets', { method: 'POST', body: a }),
  deleteAsset: (id) => call('assets', { method: 'DELETE', query: `?id=${id}` }),
  login: (password) => call('login', { method: 'POST', body: { password } }),
  logout: () => call('logout', { method: 'POST' }),
  saveProduct: (p) => call('products', { method: 'POST', body: p }),
  deleteProduct: (id) => call('products', { method: 'DELETE', query: `?id=${encodeURIComponent(id)}` }),
  saveSettings: (s) => call('settings', { method: 'POST', body: s }),
  async upload(file, useBlob) {
    if (useBlob) {
      const { upload } = await import('@vercel/blob/client');
      const sent = await upload(file.name, file, { access: 'public', handleUploadUrl: '/api/admin/upload' });
      return sent.url;
    }
    return (await call('upload', { method: 'PUT', raw: file, query: `?name=${encodeURIComponent(file.name)}` })).url;
  },
};

// The photos of a 360° view, in the order of their names (IMG_2 before IMG_10).
export async function uploadSpin(files, useBlob, progress) {
  const sorted = [...files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));
  const urls = [];
  for (const [i, file] of sorted.entries()) {
    progress(i + 1, sorted.length);
    urls.push(await api.upload(await shrinkPhoto(file, 1000), useBlob));
  }
  return urls;
}

// Send a file and put it in the library.
export async function addFile(kind, file, useBlob) {
  const ready = kind === 'photo' ? await shrinkPhoto(file) : file;
  const triangles = kind === 'model' ? await countTriangles(ready) : null;
  const url = await api.upload(ready, useBlob);
  return (await api.addAsset({ kind, url, name: file.name.replace(/\.\w+$/, ''), bytes: ready.size, triangles })).asset;
}

// How heavy a .glb is, read from the list of parts at its start. Also refuses a
// file that is not really a .glb.
async function countTriangles(file) {
  const head = new DataView(await file.slice(0, 20).arrayBuffer());
  if (head.byteLength < 20 || head.getUint32(0, true) !== 0x46546c67) throw new Error('That is not a valid .glb file.');
  const info = JSON.parse(await file.slice(20, 20 + head.getUint32(12, true)).text());
  let total = 0;
  for (const node of info.nodes ?? []) {
    for (const part of info.meshes?.[node.mesh]?.primitives ?? []) {
      total += info.accessors[part.indices ?? part.attributes.POSITION].count / 3;
    }
  }
  return Math.round(total);
}

// Phone photos are far larger than the shop needs: shrink before sending.
export async function shrinkPhoto(file, longest = 1400) {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, longest / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise((done) => canvas.toBlob(done, 'image/webp', 0.86));
  return new File([blob], `${file.name.replace(/\.\w+$/, '')}.webp`, { type: blob.type });
}
