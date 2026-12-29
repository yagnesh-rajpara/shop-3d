// Merchandise that fills the shop: lit wall showcases and counter-top displays.
// Everything here is static, so it is baked into a handful of meshes.
import * as THREE from 'three';
import { MAT, GLASS, GEMS } from './materials.js';
import { atDistance, makeBust, makeNecklace, makeEarringDisplay, makeBracelet, makeRing, IVORY_LINEN, BUST_VELVET, shine } from './jewelry.js';
import { mergeGroup } from './fx/merge.js';
import { detailOnDemand } from './fx/detail.js';
import { COUNTER } from './layout.js';

const mesh = (geo, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
};
const box = (w, h, d, mat, x, y, z) => mesh(new THREE.BoxGeometry(w, h, d), mat, x, y, z);
const nicheBack = new THREE.MeshStandardMaterial({ color: 0x2f3138, roughness: 0.95, emissive: 0x14151a });
const petal = new THREE.MeshStandardMaterial({ color: 0xf6f1ea, roughness: 0.7, emissive: 0x2a2722 });
const stem = new THREE.MeshStandardMaterial({ color: 0x52683f, roughness: 0.8 });
const mirrorGlass = new THREE.MeshStandardMaterial({ color: 0xdde3e6, metalness: 1, roughness: 0.04 });

// A bust wearing one of the necklaces.
export function dressedBust(scale, style, material = BUST_VELVET) {
  const g = new THREE.Group();
  const bust = makeBust(1, material);
  g.add(bust, makeNecklace(style));
  g.scale.setScalar(scale);
  return g;
}

const place = (parent, object, x, y, z, scale) => {
  object.position.set(x, y, z);
  if (scale) object.scale.multiplyScalar(scale);
  parent.add(object);
  return object;
};

const earrings = (kind, gem, metal = 'yellow') => makeEarringDisplay({ kind, gem, metal });
const ring = (kind, gem, metal) => makeRing({ kind, gem, metal });

// Outline of a doorway-shaped arch, as points.
function arch(w, h) {
  const r = w / 2, pts = [new THREE.Vector3(-r, 0, 0)];
  for (let i = 0; i <= 24; i++) {
    const a = Math.PI - (i / 24) * Math.PI;
    pts.push(new THREE.Vector3(Math.cos(a) * r, h - r + Math.sin(a) * r, 0));
  }
  pts.push(new THREE.Vector3(r, 0, 0));
  return pts;
}

// Arched niche with two glass shelves and a full set on display (faces +z, base at y = 0).
function archedNiche(variant) {
  const g = new THREE.Group();
  const w = 1.36, h = 2.34;
  const pts = arch(w, h);
  const shape = new THREE.Shape(pts.map((p) => new THREE.Vector2(p.x, p.y)));
  g.add(mesh(new THREE.ShapeGeometry(shape), nicheBack, 0, 0, 0.005));
  const path = new THREE.CurvePath();
  for (let i = 1; i < pts.length; i++) path.add(new THREE.LineCurve3(pts[i - 1], pts[i]));
  g.add(mesh(new THREE.TubeGeometry(path, 160, 0.028, 10), MAT.gold, 0, 0, 0.3));
  g.add(mesh(new THREE.TubeGeometry(path, 160, 0.009, 6), MAT.glow, 0, 0, 0.04));
  // reveal: the sides of the niche
  for (const x of [-w / 2, w / 2]) g.add(box(0.03, h - w / 2, 0.3, MAT.lacquer, x, (h - w / 2) / 2, 0.15));

  for (const [y, sw] of [[0.62, 1.3], [1.3, 1.3]]) {
    g.add(box(sw, 0.016, 0.26, MAT.lacquer, 0, y, 0.15));
    g.add(box(sw, 0.022, 0.012, MAT.gold, 0, y, 0.285));
    g.add(box(sw * 0.86, 0.008, 0.02, MAT.glow, 0, y - 0.016, 0.24));
  }
  g.add(box(1.36, 0.05, 0.32, MAT.stone, 0, 0.025, 0.16));

  const gems = [GEMS.emerald, GEMS.sapphire, GEMS.morganite, GEMS.diamond];
  const gem = gems[variant % 4];
  // bottom: the set
  place(g, dressedBust(1.9, { kind: 'collar', gem, metal: 'yellow' }, variant % 2 ? IVORY_LINEN : BUST_VELVET), 0, 0.05, 0.16);
  place(g, earrings('jhumka', gem), -0.44, 0.05, 0.17, 2.2);
  place(g, earrings('drops', gem, 'white'), 0.44, 0.05, 0.17, 2.2);
  // middle shelf
  place(g, makeBracelet({ kind: variant % 2 ? 'cuff' : 'tennis', metal: variant % 2 ? 'yellow' : 'white' }), -0.42, 0.63, 0.16, 2);
  place(g, dressedBust(1.35, { kind: variant % 2 ? 'pearls' : 'pendant', gem, metal: 'white' }, variant % 2 ? BUST_VELVET : IVORY_LINEN), 0, 0.63, 0.15);
  place(g, makeBracelet({ kind: 'cuff', metal: 'yellow' }), 0.42, 0.63, 0.16, 2);
  // top shelf: rings on little marble drums
  for (const [i, x] of [-0.26, 0, 0.26].entries()) {
    const height = i === 1 ? 0.14 : 0.08;
    g.add(mesh(new THREE.CylinderGeometry(0.055, 0.06, height, 32), MAT.stone, x, 1.31 + height / 2, 0.15));
    g.add(mesh(new THREE.TorusGeometry(0.056, 0.004, 8, 40), MAT.gold, x, 1.31 + height, 0.15).rotateX(Math.PI / 2));
    place(g, ring(i === 1 ? 'halo' : 'solitaire', gems[(variant + i) % 4], i === 1 ? 'white' : 'yellow'), x, 1.31 + height + 0.034, 0.15, 3.4);
  }
  return g;
}

// Deep rounded shadow box with a gold frame (faces +z, centred).
function shadowBox(variant) {
  const g = new THREE.Group();
  const rounded = (w, h, r, path = new THREE.Shape()) => {
    const x = -w / 2, y = -h / 2;
    path.moveTo(x + r, y);
    path.lineTo(x + w - r, y);
    path.quadraticCurveTo(x + w, y, x + w, y + r);
    path.lineTo(x + w, y + h - r);
    path.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    path.lineTo(x + r, y + h);
    path.quadraticCurveTo(x, y + h, x, y + h - r);
    path.lineTo(x, y + r);
    path.quadraticCurveTo(x, y, x + r, y);
    return path;
  };
  const frame = rounded(2.3, 1.3, 0.32);
  frame.holes.push(rounded(2.1, 1.1, 0.24, new THREE.Path()));
  g.add(mesh(new THREE.ExtrudeGeometry(frame, { depth: 0.3, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 2 }), MAT.lacquer));
  const trim = rounded(2.13, 1.13, 0.25);
  trim.holes.push(rounded(2.09, 1.09, 0.23, new THREE.Path()));
  g.add(mesh(new THREE.ExtrudeGeometry(trim, { depth: 0.02, bevelEnabled: false }), MAT.gold, 0, 0, 0.3));
  g.add(mesh(new THREE.ShapeGeometry(rounded(2.1, 1.1, 0.24)), nicheBack, 0, 0, 0.01));
  g.add(box(1.7, 0.01, 0.02, MAT.glow, 0, 0.52, 0.22));
  g.add(box(1.86, 0.03, 0.27, MAT.stone, 0, -0.4, 0.14));

  const gem = [GEMS.sapphire, GEMS.emerald, GEMS.morganite][variant % 3];
  place(g, dressedBust(2.1, { kind: 'collar', gem, metal: variant === 1 ? 'yellow' : 'white' }, variant === 1 ? IVORY_LINEN : BUST_VELVET), 0, -0.385, 0.15);
  for (const s of [-1, 1]) {
    place(g, dressedBust(1.45, { kind: s < 0 ? 'pearls' : 'chain', metal: 'yellow' }, variant === 1 ? BUST_VELVET : IVORY_LINEN), s * 0.66, -0.385, 0.12);
    place(g, earrings(s < 0 ? 'jhumka' : 'studs', gem), s * 0.37, -0.385, 0.2, 1.9);
  }
  return g;
}

export function createWallShowcases(scene) {
  const add = (make, variant, x, y, z, ry) => {
    const holder = new THREE.Group();
    holder.position.set(x, y, z);
    holder.rotation.y = ry;
    holder.add(atDistance(() => mergeGroup(shine(make(variant)))));
    scene.add(holder);
    detailOnDemand(holder, () => mergeGroup(shine(make(variant))), { reach: 3.0, size: 1.2 });
  };
  [-4.6, -2.1, 0.4, 2.9].forEach((z, i) => add(archedNiche, i, -5.9, 0.9, z, Math.PI / 2));
  [-2.4, 0.6, 3.6].forEach((x, i) => add(shadowBox, i, x, 1.75, -9.4, 0));
}

// —— Things that sit on the counter ——
function vanityMirror() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.CylinderGeometry(0.085, 0.095, 0.014, 40), MAT.stone, 0, 0.007, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.14, 12), MAT.gold, 0, 0.082, 0));
  const head = new THREE.Group();
  head.add(mesh(new THREE.TorusGeometry(0.115, 0.008, 12, 64), MAT.gold));
  head.add(mesh(new THREE.CircleGeometry(0.112, 48), mirrorGlass, 0, 0, 0.001));
  head.add(mesh(new THREE.CircleGeometry(0.112, 48), MAT.brass, 0, 0, -0.001).rotateY(Math.PI));
  head.position.y = 0.268;
  head.rotation.x = -0.08;
  g.add(head);
  return g;
}

function flowers(seed) {
  const g = new THREE.Group();
  const profile = [[0.001, 0], [0.05, 0], [0.072, 0.05], [0.06, 0.12], [0.028, 0.17], [0.038, 0.2]];
  g.add(mesh(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 36), MAT.stone));
  g.add(mesh(new THREE.TorusGeometry(0.038, 0.004, 8, 32), MAT.gold, 0, 0.2, 0).rotateX(Math.PI / 2));
  for (let i = 0; i < 11; i++) {
    const a = i * 2.4 + seed, r = 0.02 + (i % 4) * 0.028;
    const tip = new THREE.Vector3(Math.cos(a) * r, 0.34 - r * 0.6 + (i % 3) * 0.022, Math.sin(a) * r);
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0.16, 0), new THREE.Vector3(tip.x * 0.3, tip.y, tip.z * 0.3), tip);
    g.add(mesh(new THREE.TubeGeometry(curve, 8, 0.0022, 5), stem));
    for (let k = 0; k < 6; k++) {
      const b = (k / 6) * Math.PI * 2;
      const leaf = mesh(new THREE.SphereGeometry(0.018, 8, 6), petal, tip.x + Math.cos(b) * 0.017, tip.y, tip.z + Math.sin(b) * 0.017);
      leaf.scale.set(1, 0.42, 0.7);
      leaf.rotation.y = -b;
      g.add(leaf);
    }
    g.add(mesh(new THREE.SphereGeometry(0.007, 8, 6), MAT.gold, tip.x, tip.y + 0.006, tip.z));
  }
  return g;
}

export function createCounterDisplays(scene) {
  atDistance(() => counterDisplays(scene));
}

function counterDisplays(scene) {
  const g = new THREE.Group();
  const top = COUNTER.height;
  // one mirror between neighbouring sections, and flowers at the far end; nothing else
  // that could be mistaken for stock
  for (const [z, ry] of [[3.25, 1.7], [-0.05, 1.4], [-3.3, 1.7]]) {
    const m = vanityMirror();
    m.rotation.y = ry;
    place(g, m, -3.2, top, z);
  }
  place(g, flowers(2.6), -3.2, top, 7.4);
  g.updateMatrixWorld(true);
  scene.add(mergeGroup(g));
}
