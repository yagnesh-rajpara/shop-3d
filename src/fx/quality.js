// One place that decides how heavy the graphics are. Override with ?quality=low|medium|high
// or the Graphics panel (remembered on this device).
const PRESETS = {
  low:    { maxPixels: 1.3e6, ao: false, bloom: false, post: false, reflection: 0,   mirror: false, fog: false, dust: 0,   displacement: false, texture: 512,  shadow: 1024, glints: false },
  medium: { maxPixels: 2.3e6, ao: false, bloom: true,  post: true,  reflection: 0,   mirror: false,  fog: true,  dust: 250, displacement: true,  texture: 512,  shadow: 2048, glints: true },
  high:   { maxPixels: 4.2e6, ao: true,  bloom: true,  post: true,  reflection: 0.5, mirror: true,  fog: true,  dust: 600, displacement: true,  texture: 1024, shadow: 2048, glints: true },
};

const KEY = 'aurelia-quality';
function pick() {
  const asked = new URLSearchParams(location.search).get('quality');
  if (PRESETS[asked]) return asked;
  try {
    const saved = localStorage.getItem(KEY);
    if (PRESETS[saved]) return saved;
  } catch { /* private mode */ }
  // everything on by default; phones start light, they cannot carry the full set
  return matchMedia('(pointer: coarse)').matches ? 'low' : 'high';
}

export const QUALITY_NAME = pick();
export const Q = { ...PRESETS[QUALITY_NAME] };
export const REDUCED_MOTION = matchMedia('(prefers-reduced-motion: reduce)').matches;

export function saveQuality(name) {
  try { localStorage.setItem(KEY, name); } catch { /* private mode */ }
  const url = new URL(location.href);
  url.searchParams.delete('quality');
  location.replace(url);
}

// Draw at the screen's own resolution, whatever the browser zoom, up to a pixel budget.
// (A fixed ratio looked blocky when zoomed in: the browser stretched a smaller picture.)
export const pixelRatio = () => Math.min(devicePixelRatio || 1, 3, Math.sqrt(Q.maxPixels / (innerWidth * innerHeight)));
