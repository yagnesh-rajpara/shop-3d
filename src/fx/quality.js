// One place that decides how heavy the graphics are. Override with ?quality=low|medium|high
// or the Graphics panel (remembered on this device).
const PRESETS = {
  low:    { maxPixels: 1.3e6, ao: false, bloom: false, post: false, reflection: 0,   mirror: false, fog: false, dust: 0,   displacement: false, texture: 512,  shadow: 1024, glints: false },
  medium: { smooth: 2, maxPixels: 2.3e6, ao: false, bloom: true,  post: true,  reflection: 0,   mirror: false,  fog: true,  dust: 250, displacement: true,  texture: 512,  shadow: 2048, glints: true },
  high:   { smooth: 4, maxPixels: 4.2e6, ao: true,  bloom: true,  post: true,  reflection: 0.5, mirror: true,  fog: true,  dust: 600, displacement: true,  texture: 1024, shadow: 2048, glints: true },
};

const KEY = 'aurelia-quality';
function pick() {
  const asked = new URLSearchParams(location.search).get('quality');
  if (PRESETS[asked]) return asked;
  try {
    const saved = localStorage.getItem(KEY);
    if (PRESETS[saved]) return saved;
  } catch { /* private mode */ }
  return forThisDevice();
}

// What the machine can carry when nobody has chosen: everything on a separate
// graphics card, less on the graphics built into a processor, least on phones.
function forThisDevice() {
  if (matchMedia('(pointer: coarse)').matches) return 'low';
  const gl = document.createElement('canvas').getContext('webgl2');
  const info = gl?.getExtension('WEBGL_debug_renderer_info');
  const gpu = info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : '';
  gl?.getExtension('WEBGL_lose_context')?.loseContext();
  if (/swiftshader|llvmpipe|basic render/i.test(gpu)) return 'low';
  const builtIn = /intel(?!.*\barc\b)|radeon(\(tm\))? (vega \d+ )?graphics|mali|adreno|powervr/i;
  return builtIn.test(gpu) ? 'medium' : 'high';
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
