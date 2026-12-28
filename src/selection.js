// What a seated customer sees: an arrow on each side to change the piece on the tray,
// and one small caption with its name, price and actions.
import { PRODUCTS, money, optionsFor, zoneOf } from './products.js';

const el = (tag, className, text) => {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text) node.textContent = text;
  return node;
};

export function createSelection({ onPick, onInspect, onAdd, onStand }) {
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

  let zone = null, pieces = [], index = 0;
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
    button('360°', 'tr-btn', () => pieces[index] && onInspect(pieces[index].id), '360 degree view'),
    button('Add to bag', 'tr-btn main', () => pieces[index] && onAdd(pieces[index], optionsFor(pieces[index]).choices[0])),
    button('Stand up', 'tr-btn', onStand),
  );
  root.append(
    button('‹', 'tr-arrow left', () => select(index - 1), 'Previous piece'),
    button('›', 'tr-arrow right', () => select(index + 1), 'Next piece'),
    caption,
  );
  document.body.appendChild(root);

  // arrow keys do the same as the two buttons
  addEventListener('keydown', (e) => {
    if (root.hidden || ['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName)) return;
    if (e.key === 'ArrowLeft') select(index - 1);
    else if (e.key === 'ArrowRight') select(index + 1);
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
    setVisible(visible, seatZone) {
      // keep in step when the customer moves to another section by another route
      if (visible && seatZone && seatZone !== zone) show(seatZone);
      if (root.hidden !== !visible) {
        root.hidden = !visible;
        document.body.classList.toggle('shopping', visible);
      }
    },
  };
}
