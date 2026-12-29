// The admin panel: sign in, then Products or Store Settings.
import './admin.css';
import { api } from './api.js';
import { el, field } from './dom.js';
import { productsPage } from './products.js';
import { settingsPage } from './settings.js';

const root = document.getElementById('admin');
const PAGES = [['products', 'Products', productsPage], ['settings', 'Store Settings', settingsPage]];
let state;

function login(message = '') {
  const password = el('input', { type: 'password', autocomplete: 'current-password', required: true });
  const problem = el('div', { className: 'error', role: 'alert' }, message);
  const button = el('button', { type: 'submit', className: 'primary' }, 'Sign in');
  const form = el('form', {}, el('h1', {}, 'Shop admin'), field('Password', password), problem, button);
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    button.disabled = true;
    problem.textContent = '';
    try {
      await api.login(password.value);
      await start();
    } catch (err) {
      problem.textContent = err.message;
      button.disabled = false;
    }
  });
  root.replaceChildren(el('div', { className: 'login' }, form));
  password.focus();
}

function draw() {
  const page = PAGES.find(([key]) => key === location.hash.slice(1)) ?? PAGES[0];
  const nav = PAGES.map(([key, label]) => el('button', {
    type: 'button', className: key === page[0] ? 'active' : '', onclick: () => { location.hash = key; },
  }, label));
  const notice = state.storage === 'file'
    && el('div', { className: 'notice' }, 'Working on this computer: changes are saved in data/store.json, not in the online database.');
  root.replaceChildren(el('div', { className: 'shell' },
    el('nav', { className: 'side' },
      el('div', { className: 'brand' }, state.settings.name), nav,
      el('div', { className: 'foot' },
        el('a', { href: '/', target: '_blank', rel: 'noopener' }, 'Open shop ↗'),
        el('button', { type: 'button', onclick: async () => { await api.logout(); state = null; login(); } }, 'Sign out'))),
    el('main', {}, notice, page[2](state, draw))));
}

async function start() {
  const data = await api.data();
  state = { ...data, query: '', category: '' };
  draw();
}

addEventListener('hashchange', () => state && draw());
start().catch((err) => login(err.status === 401 ? '' : err.message));
