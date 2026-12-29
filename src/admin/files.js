// The 3D file library: every .glb, what it weighs, who uses it.
import { api, addFile } from './api.js';
import { el, size, toast } from './dom.js';

// heavier than this and a phone takes noticeably long over it
const HEAVY = 4e6;

async function show(asset) {
  const canvas = el('canvas', { className: 'viewer' });
  const note = el('div', { className: 'muted' }, 'Opening…');
  let stop = null, closed = false;
  const close = () => { closed = true; stop?.(); overlay.remove(); };
  const overlay = el('div', { className: 'overlay center', onclick: (e) => e.target === overlay && close() },
    el('div', { className: 'modal' },
      el('header', {}, el('h2', {}, asset.name), el('button', { type: 'button', onclick: close, 'aria-label': 'Close' }, '✕')),
      canvas, note));
  document.body.append(overlay);
  try {
    const { preview } = await import('./preview.js');
    stop = await preview(canvas, asset.url);
    if (closed) stop();
    note.textContent = '';
  } catch (err) { note.textContent = err.message; }
}

export function filesPage(state) {
  const table = el('div', { className: 'table files' }, el('div', { className: 'empty' }, 'Loading…'));
  const summary = el('div', { className: 'muted' });
  const picker = el('input', { type: 'file', accept: '.glb', multiple: true, hidden: true });
  const upload = el('button', { type: 'button', className: 'primary', onclick: () => picker.click() }, '+ Upload .glb');

  async function load() {
    const { items } = await api.assets('model');
    summary.textContent = `${items.length} files · ${size(items.reduce((s, a) => s + (a.bytes || 0), 0))}`;
    table.replaceChildren(
      el('div', { className: 'row header' }, ['File', 'Size', 'Triangles', 'Used by', ''].map((t) => el('div', {}, t))),
      ...items.map(row),
      ...(items.length ? [] : [el('div', { className: 'empty' }, 'No 3D files yet.')]),
    );
  }

  function row(a) {
    const remove = async () => {
      if (!confirm(`Delete the file "${a.name}"? This cannot be undone.`)) return;
      try { await api.deleteAsset(a.id); await load(); toast('File deleted'); } catch (err) { toast(err.message); }
    };
    return el('div', { className: 'row' },
      el('div', {}, el('div', { className: 'name' }, a.name), el('div', { className: 'sub' }, a.builtin ? 'Comes with the shop' : 'Uploaded')),
      el('div', { className: 'wide-only' }, size(a.bytes), a.bytes > HEAVY && el('div', { className: 'sub warn' }, 'Heavy for phones')),
      el('div', { className: 'wide-only' }, a.triangles ? a.triangles.toLocaleString('en-IN') : '—'),
      el('div', { className: 'wide-only', title: a.usedBy }, a.uses ? a.usedBy : el('span', { className: 'muted' }, 'Not used')),
      el('div', { className: 'actions' },
        el('button', { type: 'button', onclick: () => show(a) }, 'View'),
        !a.builtin && !a.uses && el('button', { type: 'button', className: 'danger', onclick: remove }, 'Delete')),
    );
  }

  picker.addEventListener('change', async () => {
    upload.disabled = true;
    for (const file of picker.files) {
      upload.textContent = `Uploading ${file.name}…`;
      try { await addFile('model', file, state.blob); toast(`${file.name} added`); } catch (err) { toast(`${file.name}: ${err.message}`); }
    }
    picker.value = '';
    upload.disabled = false;
    upload.textContent = '+ Upload .glb';
    await load();
  });

  load().catch((err) => table.replaceChildren(el('div', { className: 'empty error' }, err.message)));
  return [el('div', { className: 'head' }, el('div', {}, el('h1', {}, '3D Files'), summary), upload, picker), table];
}
