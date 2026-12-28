// Seeded, tileable procedural noise. u and v run 0..1 and every function wraps at 1.
function hash(x, y, seed) {
  let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(seed, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function valueNoise(u, v, freq, seed = 1) {
  const x = u * freq, y = v * freq;
  const xi = Math.floor(x), yi = Math.floor(y);
  const xf = x - xi, yf = y - yi;
  const x0 = ((xi % freq) + freq) % freq, y0 = ((yi % freq) + freq) % freq;
  const x1 = (x0 + 1) % freq, y1 = (y0 + 1) % freq;
  const sx = xf * xf * (3 - 2 * xf), sy = yf * yf * (3 - 2 * yf);
  const a = hash(x0, y0, seed), b = hash(x1, y0, seed), c = hash(x0, y1, seed), d = hash(x1, y1, seed);
  return a + (b - a) * sx + (c - a) * sy + (a - b - c + d) * sx * sy;
}

export function fbm(u, v, freq = 4, octaves = 4, seed = 1, gain = 0.5) {
  let sum = 0, amp = 1, norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise(u, v, freq << i, seed + i * 17) * amp;
    norm += amp;
    amp *= gain;
  }
  return sum / norm;
}

// Cellular noise: distance to the nearest and second nearest feature point.
export function worley(u, v, freq, seed = 1) {
  const x = u * freq, y = v * freq;
  const xi = Math.floor(x), yi = Math.floor(y);
  let f1 = 9, f2 = 9;
  for (let j = -1; j <= 1; j++) {
    for (let i = -1; i <= 1; i++) {
      const cx = xi + i, cy = yi + j;
      const wx = ((cx % freq) + freq) % freq, wy = ((cy % freq) + freq) % freq;
      const d = Math.hypot(cx + hash(wx, wy, seed) - x, cy + hash(wx, wy, seed + 9) - y);
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) f2 = d;
    }
  }
  return [f1, f2];
}

// The same ideas for shaders.
export const NOISE_GLSL = /* glsl */`
  float nHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
  float nValue(vec2 p) {
    vec2 i = floor(p), f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    return mix(mix(nHash(i), nHash(i + vec2(1, 0)), f.x), mix(nHash(i + vec2(0, 1)), nHash(i + 1.0), f.x), f.y);
  }
  float nFbm(vec2 p) {
    float s = 0.0, a = 0.5;
    for (int i = 0; i < 4; i++) { s += a * nValue(p); p *= 2.02; a *= 0.5; }
    return s;
  }
  float nCaustic(vec2 p, float t) {
    float m = 1.0;
    vec2 i = floor(p), f = fract(p);
    for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) {
      vec2 g = vec2(float(x), float(y));
      vec2 o = vec2(nHash(i + g), nHash(i + g + 17.3));
      o = 0.5 + 0.45 * sin(t + 6.2831 * o);
      m = min(m, length(g + o - f));
    }
    return pow(m, 4.0);
  }
`;
