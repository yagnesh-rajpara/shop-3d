// The shop's mark: a cut ruby (manika) standing inside a gold arch, like the showcases
// in the shop. One drawing, used both as SVG on the page and on the 3D signs.
const GOLD = '#b58a46';

const facet = (d, fill) => ({ d, fill });
const line = (d, width) => ({ d, stroke: GOLD, width });

const SHAPES = [
  line('M14 93 V46 C14 24 30 8 50 8 C70 8 86 24 86 46 V93', 3.4),
  line('M21.5 93 V47 C21.5 29 34 16 50 16 C66 16 78.5 29 78.5 47 V93', 1.2),
  line('M7 94 H93', 3.4),
  // the six side facets of the stone, lit from the upper left
  facet('M50 29 L69 43 L60 49 L50 41 Z', '#c4183a'),
  facet('M69 43 L69 65 L60 60 L60 49 Z', '#8d0e28'),
  facet('M69 65 L50 82 L50 68 L60 60 Z', '#740a20'),
  facet('M50 82 L31 65 L40 60 L50 68 Z', '#9d102d'),
  facet('M31 65 L31 43 L40 49 L40 60 Z', '#d42a4a'),
  facet('M31 43 L50 29 L50 41 L40 49 Z', '#ef5b72'),
  // the flat top, with a glint across it
  facet('M50 41 L60 49 L60 60 L50 68 L40 60 L40 49 Z', '#b31334'),
  facet('M50 41 L40 49 L40 57 L54 44.2 Z', '#f08597'),
  { d: 'M50 29 L69 43 L69 65 L50 82 L31 65 L31 43 Z', stroke: GOLD, width: 1.8 },
  facet('M50 17.5 L51.8 22.2 L56.5 24 L51.8 25.8 L50 30.5 L48.2 25.8 L43.5 24 L48.2 22.2 Z', GOLD),
];

export function logoSVG() {
  const paths = SHAPES.map((s) => (s.fill
    ? `<path d="${s.d}" fill="${s.fill}"/>`
    : `<path d="${s.d}" fill="none" stroke="${s.stroke}" stroke-width="${s.width}" stroke-linejoin="round"/>`));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" aria-hidden="true">${paths.join('')}</svg>`;
}

export const logoURL = () => `data:image/svg+xml,${encodeURIComponent(logoSVG())}`;

// Draw the mark on a canvas, `size` pixels square.
export function drawLogo(ctx, x, y, size) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 100, size / 100);
  ctx.lineJoin = 'round';
  for (const s of SHAPES) {
    const path = new Path2D(s.d);
    if (s.fill) {
      ctx.fillStyle = s.fill;
      ctx.fill(path);
    } else {
      ctx.strokeStyle = s.stroke;
      ctx.lineWidth = s.width;
      ctx.stroke(path);
    }
  }
  ctx.restore();
}
