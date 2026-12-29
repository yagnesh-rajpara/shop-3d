// Product master: the list of pieces, and the form that adds or changes one.
import { api, addFile, uploadSpin } from './api.js';
import { createSpin } from '../spin.js';
import { el, field, size, toast } from './dom.js';
import { DEFAULT_PRODUCTS } from '../defaults.js';
import { CATEGORIES, SPIN_MIN, SPIN_MAX } from '../../server/validate.js';

const money = (n) => '₹' + n.toLocaleString('en-IN');
const COUNTER_ROOM = { Ring: 14, Earrings: 10, Bangles: 10, Bracelet: 10, Necklace: 12, Mangalsutra: 12, Bridal: 4 };
const GROUP = { Ring: 'ring', Earrings: 'earring', Bangles: 'wrist', Bracelet: 'wrist', Necklace: 'neck', Mangalsutra: 'neck', Bridal: 'bridal' };
const looksFor = (cat) => DEFAULT_PRODUCTS.filter((p) => GROUP[p.cat] === GROUP[cat]);

export function productsPage(state, redraw) {
  const search = el('input', { type: 'search', placeholder: 'Search by name or code', value: state.query, 'aria-label': 'Search products' });
  const category = el('select', { 'aria-label': 'Category' }, el('option', { value: '' }, 'All categories'), CATEGORIES.map((c) => el('option', { value: c }, c)));
  category.value = state.category;
  const table = el('div', { className: 'table' }, el('div', { className: 'empty' }, 'Loading…'));
  const summary = el('div', { className: 'muted' });
  const pager = el('div', { className: 'pager' });
  let asked = 0;

  // the database does the searching and hands over one page at a time
  async function list() {
    const mine = ++asked;
    let data;
    try {
      data = await api.products({ q: state.query.trim(), category: state.category, page: state.page });
    } catch (err) {
      table.replaceChildren(el('div', { className: 'empty error' }, err.message));
      return;
    }
    if (mine !== asked) return;                       // an older answer arriving late
    const pages = Math.max(1, Math.ceil(data.total / data.size));
    if (state.page > pages) { state.page = pages; return list(); }
    summary.textContent = `${data.total} pieces`;
    table.replaceChildren(
      el('div', { className: 'row header' }, ['', 'Piece', 'Category', 'Price', 'In shop', 'Counter', ''].map((t) => el('div', {}, t))),
      ...data.items.map(row),
      ...(data.items.length ? [] : [el('div', { className: 'empty' }, 'No pieces found.')]),
    );
    const step = (text, to) => el('button', { type: 'button', disabled: to < 1 || to > pages, onclick: () => { state.page = to; list(); } }, text);
    pager.replaceChildren(step('‹ Previous', state.page - 1), el('span', { className: 'muted' }, `Page ${state.page} of ${pages}`), step('Next ›', state.page + 1));
  }

  async function toggle(p, key, box) {
    box.disabled = true;
    try {
      Object.assign(p, (await api.saveProduct({ ...p, [key]: box.checked })).product);
      toast('Saved');
    } catch (err) {
      box.checked = !box.checked;
      toast(err.message);
    }
    box.disabled = false;
  }

  function row(p) {
    const tick = (key, label) => {
      const box = el('input', { type: 'checkbox', checked: p[key] !== false, 'aria-label': `${label}: ${p.name}` });
      box.addEventListener('change', () => toggle(p, key, box));
      return el('div', { className: 'wide-only' }, box);
    };
    return el('div', { className: 'row' },
      p.photo || p.spin ? el('img', { className: 'thumb', src: p.photo || p.spin[0], alt: '', loading: 'lazy' }) : el('div', { className: 'thumb' }, p.name.charAt(0)),
      el('div', {}, el('div', { className: 'name' }, p.name), el('div', { className: 'sub' }, [p.sku, p.metal].filter(Boolean).join(' · '))),
      el('div', { className: 'wide-only' }, p.cat),
      el('div', { className: 'wide-only' }, money(p.price)),
      tick('show', 'Show in shop'),
      tick('onCounter', 'Show on counter'),
      el('button', { type: 'button', onclick: () => editor(state, p, list) }, 'Edit'),
    );
  }

  let wait;
  search.addEventListener('input', () => {
    clearTimeout(wait);
    wait = setTimeout(() => { state.query = search.value; state.page = 1; list(); }, 250);
  });
  category.addEventListener('change', () => { state.category = category.value; state.page = 1; list(); });
  list();
  return [
    el('div', { className: 'head' },
      el('div', {}, el('h1', {}, 'Products'), summary),
      el('button', { type: 'button', className: 'primary', onclick: () => editor(state, null, list) }, '+ Add piece')),
    el('div', { className: 'filters' }, search, category),
    table,
    pager,
  ];
}

async function editor(state, piece, reload) {
  // the library and the counter's free places, fresh each time the form opens
  let models, onCounter;
  try {
    [{ items: models }, { onCounter }] = await Promise.all([api.assets('model'), api.products({ size: 1 })]);
  } catch (err) { return toast(err.message); }
  const p = piece ?? { cat: state.category || 'Ring', show: true, onCounter: true };
  const input = (name, props = {}) => el('input', { name, value: p[name] ?? '', ...props });
  const select = (name, options, value) => {
    const node = el('select', { name }, options.map(([v, text]) => el('option', { value: v }, text)));
    node.value = value;
    return node;
  };
  const cat = select('cat', CATEGORIES.map((c) => [c, c]), p.cat);
  const look = el('select', { name: 'look' });
  const room = el('small', { className: 'muted' });
  const fillLooks = () => {
    const options = looksFor(cat.value);
    look.replaceChildren(...options.map((o) => el('option', { value: o.id }, o.name)));
    const wanted = p.look ?? p.id;
    look.value = options.some((o) => o.id === wanted) ? wanted : options[0].id;
    const taken = CATEGORIES.filter((c) => GROUP[c] === GROUP[cat.value]).reduce((n, c) => n + (onCounter[c] || 0), 0);
    const counted = piece && p.show !== false && p.onCounter !== false && GROUP[p.cat] === GROUP[cat.value];
    const used = taken - (counted ? 1 : 0);
    room.textContent = used >= COUNTER_ROOM[cat.value]
      ? `This counter is full (${COUNTER_ROOM[cat.value]}). The piece will still be in All Jewellery and on the tray.`
      : `${used} of ${COUNTER_ROOM[cat.value]} places on this counter are used.`;
  };
  cat.addEventListener('change', fillLooks);

  // a file is sent as soon as it is chosen; saving the form keeps its number in the library
  const files = { photoId: p.photoId ?? null, modelId: p.modelId ?? null, spin: p.spin ?? [] };
  let sending = 0;
  const save = el('button', { type: 'submit', className: 'primary' }, 'Save');
  const problem = el('div', { className: 'error', role: 'alert' });
  async function sendFile(kind, picker, status) {
    const file = picker.files[0];
    if (!file) return null;
    sending++;
    save.disabled = true;
    status.textContent = 'Uploading…';
    problem.textContent = '';
    let asset = null;
    try {
      asset = await addFile(kind, file, state.blob);
      status.textContent = 'File added.';
    } catch (err) {
      status.textContent = '';
      problem.textContent = err.message;
    }
    picker.value = '';
    save.disabled = --sending > 0;
    return asset;
  }

  const photoStatus = el('small', { className: 'muted' });
  const preview = el('img', { className: 'thumb', alt: '', hidden: !p.photo });
  if (p.photo) preview.src = p.photo;
  const photoPicker = el('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp' });
  const photoClear = el('button', { type: 'button', hidden: !p.photo }, 'Remove');
  const setPhoto = (id, url) => { files.photoId = id; preview.hidden = photoClear.hidden = !url; if (url) preview.src = url; };
  photoClear.addEventListener('click', () => { setPhoto(null); photoStatus.textContent = ''; });
  photoPicker.addEventListener('change', async () => {
    const asset = await sendFile('photo', photoPicker, photoStatus);
    if (asset) setPhoto(asset.id, asset.url);
  });

  const spinBox = el('div', { className: 'spin-preview' });
  const spin = createSpin(spinBox);
  const spinStatus = el('small', { className: 'muted' });
  const spinPicker = el('input', { type: 'file', multiple: true, accept: 'image/jpeg,image/png,image/webp', 'aria-label': '360° photos' });
  const spinClear = el('button', { type: 'button' }, 'Remove all');
  const paintSpin = () => {
    spinBox.hidden = spinClear.hidden = !files.spin.length;
    if (files.spin.length) spin.open(files.spin); else spin.close();
    spinStatus.textContent = files.spin.length ? `${files.spin.length} photos. Drag the picture to check the order.` : '';
  };
  spinClear.addEventListener('click', () => { files.spin = []; paintSpin(); });
  spinPicker.addEventListener('change', async () => {
    const chosen = spinPicker.files;
    if (!chosen.length) return;
    problem.textContent = '';
    if (chosen.length < SPIN_MIN || chosen.length > SPIN_MAX) {
      problem.textContent = `Choose ${SPIN_MIN} to ${SPIN_MAX} photos at once (24 to 36 looks smooth).`;
      spinPicker.value = '';
      return;
    }
    sending++;
    save.disabled = true;
    try {
      files.spin = await uploadSpin(chosen, state.blob, (n, of) => { spinStatus.textContent = `Uploading ${n} of ${of}…`; });
      paintSpin();
    } catch (err) {
      problem.textContent = err.message;
      spinStatus.textContent = '';
    }
    spinPicker.value = '';
    save.disabled = --sending > 0;
  });
  paintSpin();

  const model = el('select', { 'aria-label': '3D file' });
  const fillModels = () => {
    model.replaceChildren(el('option', { value: '' }, 'None: use the 3D shape above'),
      ...models.map((a) => el('option', { value: a.id }, `${a.name} (${size(a.bytes)})`)));
    model.value = files.modelId ?? '';
  };
  model.addEventListener('change', () => { files.modelId = Number(model.value) || null; });
  const modelStatus = el('small', { className: 'muted' });
  const modelPicker = el('input', { type: 'file', accept: '.glb', 'aria-label': 'Upload a new 3D file' });
  modelPicker.addEventListener('change', async () => {
    const asset = await sendFile('model', modelPicker, modelStatus);
    if (!asset) return;
    models.unshift(asset);
    files.modelId = asset.id;
    fillModels();
  });
  fillModels();

  const close = () => { spin.close(); overlay.remove(); removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const form = el('form', { className: 'sheet', novalidate: true },
    el('header', {}, el('h2', {}, piece ? 'Edit piece' : 'Add piece'), el('button', { type: 'button', onclick: close, 'aria-label': 'Close' }, '✕')),
    el('div', { className: 'fields' },
      field('Name', input('name', { required: true, maxLength: 60 }), { wide: true }),
      field('Category', cat),
      field('Price (₹)', input('price', { type: 'number', min: 1, inputMode: 'numeric' })),
      field('Code (SKU)', input('sku', { maxLength: 24 })),
      field('Metal', input('metal', { maxLength: 40, placeholder: '22k yellow gold' })),
      field('Stone', input('gem', { maxLength: 60, placeholder: 'Ruby, diamond…' })),
      field('Style', input('setting', { maxLength: 60, placeholder: 'Temple work' })),
      field('Description', el('textarea', { name: 'desc', rows: 3, maxLength: 400, value: p.desc ?? '' }), { wide: true }),
      el('div', { className: 'field wide' }, el('span', {}, 'Photo'), el('div', { className: 'file' }, preview, photoPicker, photoClear), photoStatus),
      el('div', { className: 'field wide' }, el('span', {}, '360° photos of the real piece (optional)'),
        spinBox, el('div', { className: 'file' }, spinPicker, spinClear), spinStatus,
        el('small', {}, `Put the piece on a turning plate, keep the camera still, and take ${SPIN_MIN} to ${SPIN_MAX} photos in one full turn.`)),
      field('3D shape in the shop', look, { wide: true, hint: 'Used when there is no 3D file of its own.' }),
      el('div', { className: 'field wide' }, el('span', {}, '3D file (.glb, optional)'), model, el('div', { className: 'file' }, modelPicker), modelStatus),
      el('label', { className: 'check' }, el('input', { type: 'checkbox', name: 'show', checked: p.show !== false }), 'Show in shop'),
      el('label', { className: 'check' }, el('input', { type: 'checkbox', name: 'onCounter', checked: p.onCounter !== false }), el('div', {}, 'Show on the counter', el('br'), room)),
      el('div', { className: 'field wide' }, problem),
    ),
    el('footer', {},
      piece ? el('button', { type: 'button', className: 'danger', onclick: remove }, 'Delete') : el('span'),
      save),
  );

  async function remove() {
    if (!confirm(`Delete "${piece.name}"? This cannot be undone. To only hide it, untick "Show in shop".`)) return;
    try {
      await api.deleteProduct(piece.id);
      close();
      reload();
      toast('Deleted');
    } catch (err) { problem.textContent = err.message; }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    save.disabled = true;
    problem.textContent = '';
    try {
      await api.saveProduct({
        ...data, ...files, id: piece?.id,
        show: form.elements.show.checked, onCounter: form.elements.onCounter.checked,
      });
      close();
      reload();
      toast('Saved. Refresh the shop to see it.');
    } catch (err) {
      problem.textContent = err.message;
      save.disabled = false;
    }
  });

  const overlay = el('div', { className: 'overlay' }, form);
  addEventListener('keydown', onKey);
  document.body.append(overlay);
  fillLooks();
  form.elements.name.focus();
}
