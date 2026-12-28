// Texture factory: every material gets a matched albedo, normal and roughness map built in code.
import * as THREE from 'three';
import { fbm, worley, valueNoise } from './noise.js';
import { Q } from './quality.js';

function canvasTexture(size, pixels, srgb, repeat) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  c.getContext('2d').putImageData(new ImageData(pixels, size, size), 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 8;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Sobel filter over a wrapping height field (OpenGL green channel).
export function heightToNormal(height, size, strength) {
  const out = new Uint8ClampedArray(size * size * 4);
  const h = (x, y) => height[((y + size) % size) * size + ((x + size) % size)];
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = h(x + 1, y - 1) + 2 * h(x + 1, y) + h(x + 1, y + 1) - h(x - 1, y - 1) - 2 * h(x - 1, y) - h(x - 1, y + 1);
      const dy = h(x - 1, y + 1) + 2 * h(x, y + 1) + h(x + 1, y + 1) - h(x - 1, y - 1) - 2 * h(x, y - 1) - h(x + 1, y - 1);
      const nx = -dx * strength, ny = dy * strength, len = Math.hypot(nx, ny, 1);
      const i = (y * size + x) * 4;
      out[i] = (nx / len) * 127 + 128;
      out[i + 1] = (ny / len) * 127 + 128;
      out[i + 2] = (1 / len) * 127 + 128;
      out[i + 3] = 255;
    }
  }
  return out;
}

// fn(u, v) returns [r, g, b, height 0..1, roughness 0..1]
function build(size, repeat, strength, fn) {
  const albedo = new Uint8ClampedArray(size * size * 4), rough = new Uint8ClampedArray(size * size * 4);
  const height = new Float32Array(size * size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const [r, g, b, h, ro] = fn(x / size, y / size);
      const i = y * size + x, p = i * 4;
      albedo[p] = r; albedo[p + 1] = g; albedo[p + 2] = b; albedo[p + 3] = 255;
      height[i] = h;
      rough[p] = rough[p + 1] = rough[p + 2] = ro * 255; rough[p + 3] = 255;
    }
  }
  return {
    map: canvasTexture(size, albedo, true, repeat),
    normalMap: canvasTexture(size, heightToNormal(height, size, strength), false, repeat),
    roughnessMap: canvasTexture(size, rough, false, repeat),
  };
}

const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x) => Math.max(0, Math.min(1, x));

// Grey veined marble tiles: domain-warped veins and grout lines.
export const marble = () => build(Q.texture, [4, 6], 1.2, (u, v) => {
  const wu = u + (fbm(u, v, 3, 4, 5) - 0.5) * 0.35, wv = v + (fbm(u, v, 3, 4, 9) - 0.5) * 0.35;
  const vein = Math.pow(1 - Math.abs(fbm(wu, wv, 4, 5, 21) * 2 - 1), 14);
  const white = Math.pow(1 - Math.abs(fbm(wv, wu, 3, 4, 33) * 2 - 1), 22);
  const cloud = fbm(u, v, 5, 4, 2) - 0.5;
  const grout = Math.min((u * 2) % 1, (v * 2) % 1) < 2.2 / Q.texture * 2 ? 1 : 0;
  const base = 186 + cloud * 22 - vein * 36 + white * 30 - grout * 50;
  return [base + 3, base, base - 4, 0.5 - grout * 0.4, clamp(0.55 + cloud * 0.3 + grout * 0.4)];
});

// White Venetian lime plaster: trowel clouds and fine grain.
export const plaster = () => build(512, [3, 2], 0.9, (u, v) => {
  const cloud = fbm(u, v, 4, 5, 41), grain = valueNoise(u, v, 180, 7);
  const c = 232 + (cloud - 0.5) * 22 + (grain - 0.5) * 5;
  return [c + 3, c + 1, c - 4, cloud * 0.8 + grain * 0.2, 0.86 + (cloud - 0.5) * 0.2];
});

// Cream bouclé: tight little loops from cellular noise.
export const boucle = () => build(512, [3, 3], 2.6, (u, v) => {
  const [f1] = worley(u, v, 72, 3);
  const loop = clamp(1 - f1 * 1.15), tone = fbm(u, v, 10, 3, 13) - 0.5;
  const c = 214 + loop * 30 + tone * 16;
  return [c + 4, c, c - 11, loop, 0.94];
});

export const velvet = () => build(512, [6, 6], 1.1, (u, v) => {
  const n = fbm(u, v, 90, 3, 51), crush = fbm(u, v, 6, 3, 53);
  const c = 225 + (crush - 0.5) * 60;
  return [c, c, c, n, 0.95 - crush * 0.15];
});

// Brushed gold: long streaks in roughness and relief.
export const brushed = () => build(512, [2, 2], 0.5, (u, v) => {
  const s = valueNoise(u * 0.08, v, 420, 61) * 0.6 + valueNoise(u * 0.2, v, 160, 67) * 0.4;
  return [255, 255, 255, s, clamp(0.72 + s * 0.45)];
});

export const travertine = () => build(512, [1.5, 1.5], 1.4, (u, v) => {
  const warp = v + (fbm(u, v, 4, 4, 71) - 0.5) * 0.12;
  const band = fbm(u * 0.25, warp, 16, 4, 73);
  const pit = worley(u, v, 40, 77)[0] < 0.14 && fbm(u, v, 6, 2, 79) > 0.55 ? 1 : 0;
  const c = 214 + (band - 0.5) * 70 - pit * 40;
  return [c + 6, c - 2, c - 17, band * 0.4 - pit * 0.4, 0.62 + pit * 0.3];
});

// Room-sized roughness for the floor: polished, dulled where customers walk, plus smudges.
export function floorWear() {
  const size = 512, W = 12, D = 19;
  const paths = [[[0.75, 9.4], [-1.9, 5.2]], [[-1.9, 5.2], [-2, -2]], [[-2, -2], [1, -5.1]], [[0.75, 9.4], [4, 1.9]]];
  const px = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const u = x / size, v = y / size, wx = (u - 0.5) * W, wz = (v - 0.5) * D;
      let near = 9;
      for (const [[ax, az], [bx, bz]] of paths) {
        const dx = bx - ax, dz = bz - az;
        const t = clamp(((wx - ax) * dx + (wz - az) * dz) / (dx * dx + dz * dz));
        near = Math.min(near, Math.hypot(wx - ax - dx * t, wz - az - dz * t));
      }
      const wear = clamp(1 - near / 0.9) * mix(0.3, 1, fbm(u, v, 24, 4, 81));
      const smudge = Math.pow(fbm(u, v, 14, 3, 83), 3);
      const i = (y * size + x) * 4;
      px[i] = px[i + 1] = px[i + 2] = (0.14 + wear * 0.22 + smudge * 0.2) * 255;
      px[i + 3] = 255;
    }
  }
  return canvasTexture(size, px, false, [1, 1]);
}

// A grey canvas drawn with 2D calls, for alpha masks.
export function maskTexture(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000';
  ctx.fillRect(0, 0, w, h);
  ctx.fillStyle = ctx.strokeStyle = '#fff';
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  return tex;
}
