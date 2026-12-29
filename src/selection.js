// What a seated customer sees: an arrow on each side to change the piece on the tray,
// and one small caption with its name, price and actions.
import { PRODUCTS, money, optionsFor, zoneOf } from './products.js';

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
};

const icon = (paths) => `<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;
const ICON_360 = icon('<ellipse cx="12" cy="13" rx="9.5" ry="4.5"/><path d="M12 3v7M16 15.5l-3 2 2 2.8"/>');
const ICON_INFO = icon('<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.5v.2"/>');

export function createSelection({ onPick, onInspect, onAdd, onStand, onClose }) {
  const root = el('section');
  root.id = 'tray';
  root.hidden = true;
  root.setAttribute('aria-label', 'Piece on the tray');
  const button = (text, className, onClick, label) => {
    const b = el('button', className, text);
    b.type = 'button';
    if (label) b.setAttribute('aria-label', label);
    b.addEventListener('click', onClick);
    return b;
  };

  // the only two ways from the tray to the full side panel
  const iconButton = (svg, text, label, part) => {
    const b = button('', 'tr-btn icon', () => pieces[index] && onInspect(pieces[index].id, part), label);
    b.innerHTML = `${svg}<span>${text}</span>`;
    b.title = label;
    return b;
  };

  let zone = null, pieces = [], index = 0;
  let closed = false;                  // put away by the customer, who stays seated
  const name = el('div', 'tr-name');
  const meta = el('div', 'tr-meta');

  function select(i) {
    if (!pieces.length) return;
    index = (i + pieces.length) % pieces.length;
    const p = pieces[index];
    name.textContent = `${p.name} · ${money(p.price)}`;
    meta.textContent = `${index + 1} of ${pieces.length} · ${p.metal}`;
    onPick(p.id);
  }

  const info = el('div', 'tr-info');
  info.append(name, meta);
  const caption = el('div', 'tr-caption');
  caption.append(
    info,
    iconButton(ICON_360, '360°', '360 degree view', 'view'),
    iconButton(ICON_INFO, 'Details', 'See details', 'details'),
    button('Add to bag', 'tr-btn main', () => pieces[index] && onAdd(pieces[index], optionsFor(pieces[index]).choices[0])),
    button('Stand up', 'tr-btn', onStand),
    button('✕', 'tr-x', () => close(), 'Close (Esc)'),
  );
  root.append(
    button('‹', 'tr-arrow left', () => select(index - 1), 'Previous piece'),
    button('›', 'tr-arrow right', () => select(index + 1), 'Next piece'),
    caption,
  );
  document.body.appendChild(root);

  // brings it all back after the ✕
  const reopen = button('Show jewellery', 'tr-open', () => { closed = false; select(index); });
  reopen.hidden = true;
  document.body.appendChild(reopen);

  function close() {
    closed = true;
    onClose();
  }

  // arrow keys do the same as the two buttons
  addEventListener('keydown', (e) => {
    if (root.hidden || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName)) return;
    if (e.key === 'ArrowLeft') select(index - 1);
    else if (e.key === 'ArrowRight') select(index + 1);
    else if (e.key === 'Escape') close();
  });

  // Sitting down at a section puts its first piece straight onto the tray.
  function show(next) {
    if (next === zone) return;
    zone = next;
    pieces = PRODUCTS.filter((p) => zoneOf(p) === zone);
    select(0);
  }

  return {
    show,
    get closed() { return closed; },
    open() { closed = false; },           // a piece asked for by name brings it back
    pick(id) {                            // a piece clicked in the case goes on the tray
      closed = false;
      const i = pieces.findIndex((p) => p.id === id);
      if (i >= 0) select(i);
    },
    setVisible(visible, seatZone) {
      // keep in step when the customer moves to another section by another route
      if (visible && seatZone && seatZone !== zone) show(seatZone);
      if (!seatZone) closed = false;                 // a fresh sitting starts open
      reopen.hidden = !(visible && closed);
      const open = visible && !closed;
      if (root.hidden !== !open) {
        root.hidden = !open;
        document.body.classList.toggle('shopping', open);
      }
    },
  };
}
