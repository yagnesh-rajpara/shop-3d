// Store settings: the things about the shop itself.
import { api } from './api.js';
import { el, field, toast } from './dom.js';

const FIELDS = [
  ['name', 'Shop name', { maxLength: 24 }, 'On the walls, the counter and every screen.'],
  ['tagline', 'Tagline', { maxLength: 40 }],
  ['since', 'Since (year)', { maxLength: 8 }],
  ['helper', 'Salesperson name', { maxLength: 20 }],
  ['whatsapp', 'WhatsApp number', { inputMode: 'numeric', maxLength: 15, placeholder: '919876543210' }, 'Country code first, digits only.'],
  ['welcomeLine', 'Welcome line', { maxLength: 140 }, null, true],
  ['panelNote', 'Delivery and service note', { maxLength: 200 }, 'Shown under every piece.', true],
];

export function settingsPage(state) {
  const problem = el('div', { className: 'error', role: 'alert' });
  const save = el('button', { type: 'submit', className: 'primary' }, 'Save settings');
  const form = el('form', { className: 'settings' },
    el('div', { className: 'fields' },
      FIELDS.map(([name, label, props, hint, wide]) => field(label, el('input', { name, value: state.settings[name] ?? '', ...props }), { hint, wide })),
      el('div', { className: 'field wide' }, problem)),
    el('footer', {}, save));
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    save.disabled = true;
    problem.textContent = '';
    try {
      state.settings = (await api.saveSettings(Object.fromEntries(new FormData(form)))).settings;
      toast('Saved. Refresh the shop to see it.');
    } catch (err) { problem.textContent = err.message; }
    save.disabled = false;
  });
  return [el('div', { className: 'head' }, el('h1', {}, 'Store Settings')), form];
}
