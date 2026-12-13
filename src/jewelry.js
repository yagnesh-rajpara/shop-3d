import * as THREE from 'three';
import { MAT, GEMS } from './materials.js';
import { money } from './products.js';

const metalFor = (name) => name.includes('rose') ? MAT.roseGold
  : name.includes('white') ? MAT.whiteGold : MAT.gold;

// —— A faceted brilliant: flat table + crown, pointed pavilion ————————
export function makeBrilliant(r, mat) {
  const g = new THREE.Group();
  const crown = new THREE.Mesh(new THREE.CylinderGeometry(r, r * 1.18, r * 0.55, 8), mat);
  crown.position.y = r * 0.27;
  const pav = new THREE.Mesh(new THREE.CylinderGeometry(r * 1.18, r * 0.12, r * 1.1, 8), mat);
  pav.position.y = -r * 0.55;
  g.add(crown, pav);
  return g;
}

// —— Rings ————————————————————————————————————————————————
export function makeRing(style) {
  const g = new THREE.Group();
  const metal = style.metal === 'rose' ? MAT.roseGold : style.metal === 'white' ? MAT.whiteGold : MAT.gold;
  const shank = new THREE.Mesh(new THREE.TorusGeometry(0.0092, 0.0016, 12, 32), metal);
  g.add(shank);
  if (style.kind === 'signet') {
    const face = new THREE.Mesh(new THREE.CylinderGeometry(0.0068, 0.0068, 0.0022, 24), metal);
    face.position.y = 0.0092;
    const onyx = new THREE.Mesh(new THREE.CylinderGeometry(0.0052, 0.0052, 0.0012, 24), GEMS.onyx);
    onyx.position.y = 0.0106;
    g.add(face, onyx);
  } else if (style.kind === 'eternity') {
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      const d = makeBrilliant(0.0012, GEMS.diamond);
      d.position.set(Math.cos(a) * 0.0109, 0, Math.sin(a) * 0.0109);
      g.add(d);
    }
  } else {
    const head = new THREE.Mesh(new THREE.CylinderGeometry(0.0026, 0.0034, 0.0022, 12), metal);
    head.position.y = 0.0108;
    g.add(head);
    const gem = makeBrilliant(style.kind === 'emerald' ? 0.0042 : 0.0036, style.gem);
    gem.position.y = 0.0132;
    if (style.kind === 'emerald') gem.scale.y = 0.62; // cabochon-ish cut
    g.add(gem);
    if (style.kind === 'halo') {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        const d = makeBrilliant(0.0011, GEMS.diamond);
        d.position.set(Math.cos(a) * 0.0052, 0.0116, Math.sin(a) * 0.0052);
        g.add(d);
      }
    }
    if (style.kind === 'twist') {
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.0092, 0.0008, 8, 32, Math.PI * 1.4), MAT.roseGold);
      band.rotation.z = 0.6;
      g.add(band);
    }
  }
  return g;
}

// —— Bust for necklaces ————————————————————————————————————
export function makeBust(scale = 1) {
  const pts = [];
  const prof = [[0.001, 0], [0.052, 0], [0.056, 0.008], [0.04, 0.05], [0.028, 0.1], [0.034, 0.14], [0.03, 0.175], [0.012, 0.2], [0.001, 0.205]];
  for (const [x, y] of prof) pts.push(new THREE.Vector2(x * scale, y * scale));
  const bust = new THREE.Mesh(new THREE.LatheGeometry(pts, 28), MAT.velvetDark);
  bust.castShadow = true;
  return bust;
}

// —— Necklaces ————————————————————————————————————————————
// A strand draped around the bust: ellipse in plan, dipping at the front (+z).
// Sized so the ring of the strand sits just outside the bust surface.
function strandPoints(cy, r, drop, n = 30) {
  const pts = [];
  for (let i = 0; i <= n; i++) {
    const a = (i / n) * Math.PI * 2;
    const s = Math.max(0, Math.sin(a));           // 1 at the front
    pts.push(new THREE.Vector3(
      Math.cos(a) * r,
      cy - drop * Math.pow(s, 1.4),
      Math.sin(a) * r + 0.012
    ));
  }
  return pts;
}

export function makeNecklace(style) {
  const g = new THREE.Group();
  const metal = metalFor(style.metal || '');
  const cy = 0.16, r = 0.068, drop = 0.05;
  if (style.kind === 'pearls') {
    const pts = strandPoints(cy, r, drop, 26);
    for (const p of pts) {
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(0.0036, 10, 8), GEMS.pearl);
      pearl.position.copy(p);
      g.add(pearl);
    }
  } else {
    const curve = new THREE.CatmullRomCurve3(strandPoints(cy, r, drop));
    const chain = new THREE.Mesh(new THREE.TubeGeometry(curve, 48, 0.0013, 6), metal);
    g.add(chain);
    if (style.kind === 'pendant') {
      const front = new THREE.Vector3(0, cy - drop, r + 0.012);
      const bale = new THREE.Mesh(new THREE.TorusGeometry(0.0024, 0.0007, 6, 14), MAT.whiteGold);
      bale.position.copy(front);
      bale.position.y += 0.004;
      const dropGem = makeBrilliant(0.0046, style.gem || GEMS.sapphire);
      dropGem.position.copy(front);
      dropGem.position.y -= 0.012;
      dropGem.scale.y = 1.6;
      g.add(bale, dropGem);
    }
  }
  return g;
}

// —— Earring display: a slim bar stand holding a pair ————————
export function makeEarringDisplay(style) {
  const g = new THREE.Group();
  const metal = metalFor(style.metal || '');
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.03, 0.006, 24), MAT.lacquer);
  base.position.y = 0.003;
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.0014, 0.0014, 0.1, 8), MAT.brass);
  rod.position.y = 0.056;
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.0014, 0.0014, 0.11, 8), MAT.brass);
  bar.rotation.z = Math.PI / 2;
  bar.position.y = 0.104;
  g.add(base, rod, bar);
  for (const s of [-1, 1]) {
    const ear = new THREE.Group();
    const hook = new THREE.Mesh(new THREE.TorusGeometry(0.006, 0.001, 6, 16, Math.PI), metal);
    hook.position.y = -0.005;
    ear.add(hook);
    if (style.kind === 'studs') {
      const gem = makeBrilliant(0.005, style.gem);
      gem.position.y = -0.016;
      ear.add(gem);
    } else {
      for (let i = 0; i < 3; i++) {
        const bead = makeBrilliant(0.0042 - i * 0.0007, style.gem);
        bead.position.y = -0.015 - i * 0.011;
        ear.add(bead);
      }
    }
    ear.position.set(s * 0.036, 0.104, 0);
    g.add(ear);
  }
  return g;
}

// —— Bracelets ————————————————————————————————————————————
export function makeBracelet(style) {
  const g = new THREE.Group();
  const metal = metalFor(style.metal || '');
  // upright display cone
  const cone = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.034, 0.1, 20), MAT.velvetDark);
  cone.position.y = 0.05;
  cone.castShadow = true;
  g.add(cone);
  if (style.kind === 'tennis') {
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.002, 8, 40), MAT.whiteGold);
    band.rotation.x = Math.PI / 2 - 0.25;
    band.position.y = 0.088;
    g.add(band);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      const d = makeBrilliant(0.002, GEMS.diamond);
      d.position.set(Math.cos(a) * 0.0335, 0.088 + Math.sin(a) * 0.0335 * 0.25, Math.sin(a) * 0.0325);
      g.add(d);
    }
  } else {
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.0026, 10, 36, Math.PI * 1.55), metal);
    cuff.rotation.x = Math.PI / 2 - 0.25;
    cuff.rotation.z = Math.PI * 0.22;
    cuff.position.y = 0.088;
    g.add(cuff);
  }
  return g;
}

// —— Brass label plate with engraved name + price ———————————
export function makeLabel(product, width = 0.15) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#9c7642';
  ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = 'rgba(255,244,220,.35)';
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 1004, 236);
  ctx.fillStyle = '#fff9ee';
  ctx.textAlign = 'center';
  ctx.font = '500 84px Georgia, serif';
  ctx.fillText(product.name, 512, 110);
  ctx.font = '400 66px Georgia, serif';
  ctx.fillText(money(product.price), 512, 198);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(width, width / 4, 0.004),
    [MAT.brass, MAT.brass, MAT.brass, MAT.brass,
      new THREE.MeshStandardMaterial({ map: tex, metalness: 0.45, roughness: 0.38 }),
      MAT.brass]
  );
  return plate;
}

// —— Single source of truth for every product's 3D model ———————
export const PRODUCT_STYLES = {
  'ring-solitaire': { type: 'ring', kind: 'solitaire', metal: 'yellow', gem: GEMS.diamond },
  'ring-sapphire': { type: 'ring', kind: 'halo', metal: 'white', gem: GEMS.sapphire },
  'ring-emerald': { type: 'ring', kind: 'emerald', metal: 'yellow', gem: GEMS.emerald },
  'ring-rose': { type: 'ring', kind: 'twist', metal: 'rose', gem: GEMS.morganite },
  'ring-onyx': { type: 'ring', kind: 'signet', metal: 'yellow', gem: GEMS.onyx },
  'ring-eternity': { type: 'ring', kind: 'eternity', metal: 'white', gem: GEMS.diamond },
  'ear-studs': { type: 'earring', kind: 'studs', metal: 'white', gem: GEMS.diamond },
  'ear-drops': { type: 'earring', kind: 'drops', metal: 'yellow', gem: GEMS.topaz },
  'brace-tennis': { type: 'bracelet', kind: 'tennis', metal: 'white' },
  'brace-cuff': { type: 'bracelet', kind: 'cuff', metal: 'yellow' },
  'neck-pearl': { type: 'necklace', kind: 'pearls' },
  'neck-chain': { type: 'necklace', kind: 'chain', metal: 'yellow' },
  'neck-sapphire': { type: 'necklace', kind: 'pendant', metal: 'white', gem: GEMS.sapphire },
};

export function makeProductMesh(id) {
  const s = PRODUCT_STYLES[id];
  if (!s) return new THREE.Group();
  if (s.type === 'ring') return makeRing(s);
  if (s.type === 'earring') return makeEarringDisplay(s);
  if (s.type === 'bracelet') return makeBracelet(s);
  if (s.type === 'necklace') {
    const g = new THREE.Group();
    g.add(makeBust(1.9), makeNecklace(s));
    return g;
  }
  return new THREE.Group();
}
