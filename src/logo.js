// The shop's logo: the name set as MANiKA with a ruby (manika) dotting the i.
// Where there is no room for the name, a gold M holding a ruby stands in.
// The letters are drawn shapes, so a new shop name needs a new drawing here.
import { SHOP } from './content.js';

const renamed = SHOP.name.trim().toUpperCase() !== 'MANIKA';
const GOLD = '#b58a46';
const RUBY = '#b3132f';

const M = 'M4 85Q13 84 13 76L16 24Q16 17 7 16V13H29L52 63L74 13H94V16Q86 17 87 24L90 76Q90 84 98 85V88H66V85Q76 84 76 76L73 29L47 89L21 30L19 76Q19 84 29 85V88H4Z';
const A = 'M102 88V85Q109 84 113 75L140 11H143L171 77Q174 84 181 85V88H149V85Q160 84 156 76L150 61H124L118 76Q115 84 126 85V88ZM126 56H148L137 29Z';
const NIK = 'M185 88V85Q194 84 194 76V24L184 13H205L251 67V25Q251 17 240 16V13H267V16Q257 17 257 25V90H254L200 31V76Q200 84 211 85V88ZM278 88V85Q288 84 288 77V36H302V77Q302 84 312 85V88ZM323 88V85Q332 84 332 77V24Q332 17 323 16V13H355V16Q346 17 346 24V52L376 22Q382 16 370 16V13H398V16Q390 16 381 25L359 47L388 78Q394 84 401 85V88H378L346 54V77Q346 84 355 85V88Z';
const BOX = { x: 4, y: 6, w: 486, h: 86 };
const DOT = { x: 295, y: 18, r: 10 };          // the ruby on the i
const LAST_A = 301;                            // how far the second A sits from the first

export const WORD_RATIO = BOX.h / BOX.w;
// Where the ruby sits, as fractions of the wordmark's width and height from its centre.
export const RUBY_DOT = { x: (DOT.x - BOX.x) / BOX.w - 0.5, y: 0.5 - (DOT.y - BOX.y) / BOX.h, r: DOT.r / BOX.w };

const svg = (viewBox, body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${viewBox}" aria-hidden="true">${body}</svg>`;

const nameSVG = () => svg(`0 0 ${BOX.w} ${BOX.h}`,
  `<text x="${BOX.w / 2}" y="${BOX.h * 0.8}" text-anchor="middle" font-family="Georgia, serif" font-size="${BOX.h * 0.92}" fill="currentColor"`
  + ` textLength="${Math.min(BOX.w, SHOP.name.length * 62)}" lengthAdjust="spacingAndGlyphs">${SHOP.name.toUpperCase()}</text>`);

export const wordmarkSVG = () => renamed ? nameSVG() : svg(`${BOX.x} ${BOX.y} ${BOX.w} ${BOX.h}`,
  `<g fill="currentColor" fill-rule="evenodd"><path d="${M}"/><path d="${A}"/><path d="${NIK}"/><path d="${A}" transform="translate(${LAST_A})"/></g>`
  + `<circle cx="${DOT.x}" cy="${DOT.y}" r="${DOT.r}" fill="${RUBY}"/>`);

export const logoSVG = () => svg('0 0 100 100', renamed
  ? `<text x="50" y="82" text-anchor="middle" font-family="Georgia, serif" font-size="92" fill="${GOLD}">${SHOP.name.trim().charAt(0).toUpperCase()}</text>`
  : `<path fill="${GOLD}" d="${M}"/><circle cx="51" cy="20" r="9" fill="${RUBY}"/>`);

export const logoURL = () => `data:image/svg+xml,${encodeURIComponent(logoSVG())}`;

// Draw the name on a canvas, `width` pixels wide. ruby: false leaves the dot to the caller.
export function drawWordmark(ctx, x, y, width, { color = GOLD, ruby = true } = {}) {
  if (renamed) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.font = `${Math.round(width * WORD_RATIO * 0.92)}px Georgia, serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(SHOP.name.toUpperCase(), x + width / 2, y + width * WORD_RATIO * 0.8, width);
    ctx.restore();
    return;
  }
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width / BOX.w, width / BOX.w);
  ctx.translate(-BOX.x, -BOX.y);
  ctx.fillStyle = color;
  for (const d of [M, A, NIK]) ctx.fill(new Path2D(d), 'evenodd');
  ctx.translate(LAST_A, 0);
  ctx.fill(new Path2D(A), 'evenodd');
  ctx.translate(-LAST_A, 0);
  if (ruby) {
    ctx.fillStyle = RUBY;
    ctx.beginPath();
    ctx.arc(DOT.x, DOT.y, DOT.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
