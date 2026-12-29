// The "Collection" drawer: every piece with a rendered photo, filters, price sorting,
// and a button that takes the client to it in the store.
import * as THREE from 'three';
import { PRODUCTS, money, optionsFor } from './products.js';
import { makeProductMesh } from './jewelry.js';
import { makeEnvironment } from './materials.js';
import { disposeGeometries } from './fx/merge.js';

// Photograph each piece once, with a throwaway renderer.
let taken = null;
export const photos = () => (taken ??= photograph());

export function photograph(ids = null, width = 480, height = 360) {
  const shots = {};
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch {
    return shots;
  }
  renderer.setSize(width, height);        // crisp on high-density screens
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  scene.environment = makeEnvironment(renderer);
  const key = new THREE.DirectionalLight(0xfff4df, 2);
  key.position.set(2, 4, 3);
  scene.add(key, new THREE.HemisphereLight(0xffffff, 0xd8cdb8, 0.8));
  const camera = new THREE.PerspectiveCamera(30, width / height, 0.01, 20);
  for (const p of ids ? PRODUCTS.filter((x) => ids.includes(x.id)) : PRODUCTS) {
    const mesh = makeProductMesh(p.id);
    const sphere = new THREE.Box3().setFromObject(mesh).getBoundingSphere(new THREE.Sphere());
    mesh.position.sub(sphere.center);
    scene.add(mesh);
    const dist = (sphere.radius / Math.sin(THREE.MathUtils.degToRad(15))) * 1.02;
    camera.position.set(dist * 0.35, dist * 0.3, dist * 0.89);
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
    shots[p.id] = renderer.domElement.toDataURL();
    scene.remove(mesh);
    disposeGeometries(mesh);
  }
  renderer.dispose();
  renderer.forceContextLoss();
  return shots;
}

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
};

export function createCatalogue({ onView, onAdd }) {
  const drawer = el('aside', 'drawer');
  drawer.id = 'catalogue';
  drawer.setAttribute('role', 'dialog');
  drawer.setAttribute('aria-label', 'Collection');
  const close = el('button', 'close-x', '✕');
  close.setAttribute('aria-label', 'Close collection');
  const filters = el('div', 'cat-filters');
  const sort = el('select', 'cat-sort');
  sort.setAttribute('aria-label', 'Sort by price');
  for (const [value, text] of [['', 'Featured'], ['up', 'Price: low to high'], ['down', 'Price: high to low']]) {
    const option = el('option', '', text);
    option.value = value;
    sort.appendChild(option);
  }
  const grid = el('div', 'cat-grid');
  drawer.append(close, el('h3', '', 'Our Collection'), filters, sort, grid);
  document.body.appendChild(drawer);

  let shots = null, category = 'All';
  const isOpen = () => drawer.classList.contains('open');
  const hide = () => drawer.classList.remove('open');

  function draw() {
    const list = PRODUCTS.filter((p) => category === 'All' || p.cat === category);
    if (sort.value) list.sort((a, b) => (sort.value === 'up' ? a.price - b.price : b.price - a.price));
    grid.replaceChildren(...list.map((p) => {
      const card = el('article', 'cat-card');
      const img = el('img');
      img.alt = p.name;
      const real = p.photo || p.spin?.[0];                           // a real photo wins over the 3D render
      if (real || shots[p.id]) img.src = real || shots[p.id];
      const view = el('button', 'pnav-btn', 'See in store');
      view.addEventListener('click', () => { hide(); onView(p.id); });
      const add = el('button', 'pnav-btn', 'Add to bag');
      add.addEventListener('click', () => onAdd(p, optionsFor(p).choices[0]));
      const actions = el('div', 'cat-actions');
      actions.append(view, add);
      card.append(img, el('strong', '', p.name), el('span', '', money(p.price)), actions);
      return card;
    }));
  }

  for (const name of ['All', ...new Set(PRODUCTS.map((p) => p.cat))]) {
    const chip = el('button', 'vchip' + (name === 'All' ? ' active' : ''), name);
    chip.addEventListener('click', () => {
      category = name;
      for (const other of filters.children) other.classList.toggle('active', other === chip);
      draw();
    });
    filters.appendChild(chip);
  }
  sort.addEventListener('change', draw);
  close.addEventListener('click', hide);
  addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
  // the other drawers take its place
  for (const id of ['wishBtnTop', 'bagBtnTop', 'restartBtn']) document.getElementById(id)?.addEventListener('click', hide);
  for (const zone of document.querySelectorAll('.zone-btn')) zone.addEventListener('click', hide);

  document.getElementById('catBtn').addEventListener('click', () => {
    if (isOpen()) { hide(); return; }
    for (const id of ['drawerClose', 'bagClose', 'closePanel']) document.getElementById(id)?.click();
    document.exitPointerLock?.();
    shots ??= photos();
    draw();
    drawer.classList.add('open');
  });
  return { isOpen };
}
