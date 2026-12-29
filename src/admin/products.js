// Product master: the list of pieces, and the form that adds or changes one.
import { api, shrinkPhoto } from './api.js';
import { el, field, toast } from './dom.js';
import { DEFAULT_PRODUCTS } from '../defaults.js';
import { CATEGORIES } from '../../server/validate.js';

const money = (n) => '₹' + n.toLocaleString('en-IN');
const COUNTER_ROOM = { Ring: 14, Earrings: 10, Bangles: 10, Bracelet: 10, Necklace: 12, Mangalsutra: 12, Bridal: 4 };
const GROUP = { Ring: 'ring', Earrings: 'earring', Bangles: 'wrist', Bracelet: 'wrist', Necklace: 'neck', Mangalsutra: 'neck', Bridal: 'bridal' };
const looksFor = (cat) => DEFAULT_PRODUCTS.filter((p) => GROUP[p.cat] === GROUP[cat]);

export function productsPage(state, redraw) {
  const search = el('input', { type: 'search', placeholder: 'Search by name or code', value: state.query, 'aria-label': 'Search products' });
  const category = el('select', { 'aria-label': 'Category' }, el('option', { value: '' }, 'All categories'), CATEGORIES.map((c) => el('option', { value: c }, c)));
  category.value = state.category;
  const table = el('div', { className: 'table' });

  function list() {
    const q = state.query.trim().toLowerCase();
    const found = state.products.filter((p) =>
      (!state.category || p.cat === state.category) && (!q || `${p.name} ${p.sku}`.toLowerCase().includes(q)));
    table.replaceChildren(
      el('div', { className: 'row header' }, ['', 'Piece', 'Category', 'Price', 'In shop', 'Counter', ''].map((t) => el('div', {}, t))),
      ...found.map(row),
      ...(found.length ? [] : [el('div', { className: 'empty' }, 'No pieces found.')]),
    );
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
      p.photo ? el('img', { className: 'thumb', src: p.photo, alt: '' }) : el('div', { className: 'thumb' }, p.name.charAt(0)),
      el('div', {}, el('div', { className: 'name' }, p.name), el('div', { className: 'sub' }, [p.sku, p.metal].filter(Boolean).join(' · '))),
      el('div', { className: 'wide-only' }, p.cat),
      el('div', { className: 'wide-only' }, money(p.price)),
      tick('show', 'Show in shop'),
      tick('onCounter', 'Show on counter'),
      el('button', { type: 'button', onclick: () => editor(state, p, redraw) }, 'Edit'),
    );
  }

  search.addEventListener('input', () => { state.query = search.value; list(); });
  category.addEventListener('change', () => { state.category = category.value; list(); });
  list();
  return [
    el('div', { className: 'head' },
      el('div', {}, el('h1', {}, 'Products'), el('div', { className: 'muted' }, `${state.products.length} pieces`)),
      el('button', { type: 'button', className: 'primary', onclick: () => editor(state, null, redraw) }, '+ Add piece')),
    el('div', { className: 'filters' }, search, category),
    table,
  ];
}

function editor(state, piece, redraw) {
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
    const used = state.products.filter((x) => x.id !== p.id && x.show !== false && x.onCounter !== false && COUNTER_ROOM[x.cat] === COUNTER_ROOM[cat.value] && GROUP[x.cat] === GROUP[cat.value]).length;
    room.textContent = used >= COUNTER_ROOM[cat.value]
      ? `This counter is full (${COUNTER_ROOM[cat.value]}). The piece will still be in All Jewellery and on the tray.`
      : `${used} of ${COUNTER_ROOM[cat.value]} places on this counter are used.`;
  };
  cat.addEventListener('change', fillLooks);

  // a file is sent as soon as it is chosen; saving the form keeps its address
  const files = { photo: p.photo ?? '', model: p.model ?? '' };
  let sending = 0;
  const save = el('button', { type: 'submit', className: 'primary' }, 'Save');
  const problem = el('div', { className: 'error', role: 'alert' });
  const filePicker = (key, accept, prepare) => {
    const status = el('small', { className: 'muted' });
    const preview = el('img', { className: 'thumb', alt: '' });
    const picker = el('input', { type: 'file', accept });
    const clear = el('button', { type: 'button' }, 'Remove');
    const paint = () => {
      preview.hidden = !(key === 'photo' && files.photo);
      if (files.photo && key === 'photo') preview.src = files.photo;
      clear.hidden = !files[key];
      status.textContent = files[key] ? 'File added.' : '';
    };
    clear.addEventListener('click', () => { files[key] = ''; picker.value = ''; paint(); });
    picker.addEventListener('change', async () => {
      const file = picker.files[0];
      if (!file) return;
      sending++;
      save.disabled = true;
      status.textContent = 'Uploading…';
      problem.textContent = '';
      try {
        files[key] = await api.upload(await prepare(file), state.blob);
        paint();
      } catch (err) {
        status.textContent = '';
        problem.textContent = err.message;
      }
      save.disabled = --sending > 0;
    });
    paint();
    return el('div', {}, el('div', { className: 'file' }, preview, picker, clear), status);
  };

  const close = () => { overlay.remove(); removeEventListener('keydown', onKey); };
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
      el('div', { className: 'field wide' }, el('span', {}, 'Photo'), filePicker('photo', 'image/jpeg,image/png,image/webp', shrinkPhoto)),
      field('3D shape in the shop', look, { wide: true, hint: 'Used when there is no 3D file of its own.' }),
      el('div', { className: 'field wide' }, el('span', {}, '3D file (.glb, optional)'), filePicker('model', '.glb', async (f) => f)),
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
      state.products = state.products.filter((x) => x.id !== piece.id);
      close();
      redraw();
      toast('Deleted');
    } catch (err) { problem.textContent = err.message; }
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form));
    save.disabled = true;
    problem.textContent = '';
    try {
      const { product } = await api.saveProduct({
        ...data, ...files, id: piece?.id,
        show: form.elements.show.checked, onCounter: form.elements.onCounter.checked,
      });
      const i = state.products.findIndex((x) => x.id === product.id);
      if (i < 0) state.products.push(product); else state.products[i] = product;
      close();
      redraw();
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
