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
  data: () => call('data'),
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
