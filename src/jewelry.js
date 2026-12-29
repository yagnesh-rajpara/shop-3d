import * as THREE from 'three';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MAT, GEMS, JEWEL_METAL } from './materials.js';
import { copyModel, loadModels, modelReady } from './models.js';
import { PRODUCTS } from './content.js';
import { money } from './products.js';
import { addScatter } from './fx/surface.js';
import { mergeGroup } from './fx/merge.js';

addScatter(GEMS.pearl, { tint: 0xffb9a8, strength: 0.22 });

const V = (x, y, z) => new THREE.Vector3(x, y, z);

// Pieces seen only from a distance (shelves, trays) are built with far fewer triangles.
let detail = 1;
const seg = (n, min = 3) => Math.max(min, Math.round(n * detail));
export function atDistance(build) {
  const before = detail;
  detail = 0.35;
  try { return build(); } finally { detail = before; }
}
const metalFor = (name = '') => name.includes('rose') ? MAT.roseGold
  : name.includes('white') ? MAT.whiteGold : MAT.gold;
const at = (object, x, y, z) => { object.position.set(x, y, z); return object; };
const ball = (r, mat) => new THREE.Mesh(new THREE.SphereGeometry(r, seg(8, 6), seg(6, 4)), mat);

// —— Gem cuts, built facet by facet so each face catches the light on its own ——
function cutGeometry(shape, sides) {
  const tris = [];
  const ring = (radius, y, offset = 0) => Array.from({ length: sides }, (_, i) => {
    const a = ((i + offset) / sides) * Math.PI * 2;
    let x = Math.cos(a), z = Math.sin(a);
    if (shape === 'emerald') {           // cut-corner rectangle
      const k = 1 / Math.max(Math.abs(x), Math.abs(z), (Math.abs(x) + Math.abs(z)) / 1.62);
      x *= k * 0.86; z *= k * 1.12;
    } else if (shape === 'oval') { x *= 0.82; z *= 1.18; }
    return V(x * radius, y, z * radius);
  });
  const band = (a, b) => {
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      tris.push(a[i], a[j], b[i], a[j], b[j], b[i]);
    }
  };
  const cap = (points, apex, up) => {
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      if (up) tris.push(apex, points[j], points[i]);
      else tris.push(apex, points[i], points[j]);
    }
  };
  const table = ring(0.56, 0.36, 0.5);
  const star = ring(0.8, 0.24);
  const girdleTop = ring(1, 0.04, 0.5);
  const girdleLow = ring(1, -0.04, 0.5);
  const lower = ring(0.55, -0.45);
  cap(table, V(0, 0.36, 0), true);
  band(table, star);
  band(star, girdleTop);
  band(girdleTop, girdleLow);
  band(girdleLow, lower);
  cap(lower, V(0, -0.86, 0), false);
  const geo = new THREE.BufferGeometry().setFromPoints(tris);
  geo.computeVertexNormals();             // unshared vertices: flat facets
  geo.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(tris.length * 2), 2));
  const colors = new Float32Array(tris.length * 3);
  const tones = [1.45, 0.42, 0.95, 0.24, 1.2, 0.68, 1.6, 0.34, 0.85];
  for (let f = 0; f < tris.length / 3; f++) {
    const top = tris[f * 3].y >= 0.359 && tris[f * 3 + 1].y >= 0.359 && tris[f * 3 + 2].y >= 0.359;
    // the table is split into a star of light and dark wedges
    const tone = top ? (f % 2 ? 1.1 : 0.62) : tones[(f * 5 + 3) % tones.length];
    colors.fill(tone, f * 9, f * 9 + 9);
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  return geo;
}
const CUTS = {
  brilliant: cutGeometry('round', 16), small: cutGeometry('round', 8),
  emerald: cutGeometry('emerald', 12), oval: cutGeometry('oval', 16),
};

export function makeBrilliant(r, mat, cut = r < 0.0022 ? 'small' : 'brilliant') {
  const mesh = new THREE.Mesh(CUTS[detail < 1 ? 'small' : cut].clone(), mat);
  mesh.scale.setScalar(r);
  const g = new THREE.Group();
  g.add(mesh);
  return g;
}

// Granulation: a run of tiny gold beads along any path, the finishing touch of hand work.
function granules(g, count, size, mat, at) {
  if (detail < 1) return;
  const geo = new THREE.SphereGeometry(size, 7, 5);
  for (let i = 0; i < count; i++) {
    const bead = new THREE.Mesh(geo, mat);
    at(i / count, bead.position);
    g.add(bead);
  }
}
// ...in a circle facing forward
const beadedRing = (g, cx, cy, cz, rx, ry, count, size, mat = MAT.gold) =>
  granules(g, count, size, mat, (u, p) => p.set(cx + Math.cos(u * Math.PI * 2) * rx, cy + Math.sin(u * Math.PI * 2) * ry, cz));

// Claws that hold a stone of radius r whose girdle sits at height y.
function claws(g, r, y, metal, count = 6, scaleZ = 1) {
  if (detail < 1) return;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + Math.PI / count;
    const x = Math.cos(a) * r, z = Math.sin(a) * r * scaleZ;
    const curve = new THREE.CatmullRomCurve3([
      V(x * 0.62, y - r * 0.9, z * 0.62), V(x * 1.04, y - r * 0.2, z * 1.04), V(x * 0.95, y + r * 0.2, z * 0.95),
    ]);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, seg(6), r * 0.1, seg(6)), metal));
    g.add(at(ball(r * 0.14, metal), x * 0.94, y + r * 0.22, z * 0.94));
  }
}

// A circle of small stones, used for halos.
function stoneCircle(g, radius, y, size, count, metal, scaleZ = 1) {
  const rim = new THREE.Mesh(new THREE.TorusGeometry(radius, size * 0.75, seg(6), seg(40, 8)), metal);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = y - size * 0.5;
  rim.scale.y = scaleZ;
  g.add(rim);
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2;
    g.add(at(makeBrilliant(size, GEMS.diamond), Math.cos(a) * radius, y, Math.sin(a) * radius * scaleZ));
  }
}

// Stones set into the shoulders of a band (the band lies in the x-y plane).
function pave(g, bandR, tube, from, to, count, size) {
  for (let i = 0; i < count; i++) {
    const a = from + ((to - from) * i) / Math.max(1, count - 1);
    for (const side of [-1, 1]) {
      const angle = Math.PI / 2 + side * a;
      const stone = makeBrilliant(size, GEMS.diamond);
      stone.position.set(Math.cos(angle) * (bandR + tube * 0.75), Math.sin(angle) * (bandR + tube * 0.75), 0);
      stone.rotation.z = angle - Math.PI / 2;
      g.add(stone);
    }
  }
}

// —— Rings ————————————————————————————————————————————————
function baseRing(style) {
  const g = new THREE.Group();
  const metal = style.metal === 'rose' ? MAT.roseGold : style.metal === 'white' ? MAT.whiteGold : MAT.gold;
  const R = 0.0092;
  const band = (tube, flat = 1) => {
    const m = new THREE.Mesh(new THREE.TorusGeometry(R, tube, seg(14), seg(56, 8)), metal);
    m.scale.z = flat;
    g.add(m);
  };

  if (style.kind === 'trilogy') {
    band(0.00135, 1.2);
    for (const [a, r] of [[0, 0.0045], [-0.55, 0.0032], [0.55, 0.0032]]) {
      const stone = new THREE.Group();
      stone.add(makeBrilliant(r, a ? GEMS.diamond : style.gem));
      claws(stone, r, 0, metal, 4);
      stone.position.set(Math.sin(a) * (R + 0.0044), Math.cos(a) * (R + 0.0044), 0);
      stone.rotation.z = -a;
      g.add(stone);
    }
  } else if (style.kind === 'cluster') {
    band(0.00125, 1.2);
    const y = R + 0.0034;
    g.add(at(makeBrilliant(0.0034, style.gem), 0, y + 0.001, 0));
    stoneCircle(g, 0.0054, y, 0.0022, 8, metal);
    pave(g, R, 0.00125, 0.55, 1.1, 5, 0.00085);
  } else if (style.kind === 'kundan') {
    band(0.0017, 1.4);
    const y = R + 0.003;
    const dish = new THREE.Mesh(new THREE.CylinderGeometry(0.0102, 0.006, 0.0036, seg(32, 10)), metal);
    dish.position.y = y;
    g.add(dish);
    const polki = (x, z, r, mat) => {
      const stone = makeBrilliant(r, mat, 'oval');
      stone.scale.y = 0.55;
      stone.position.set(x, y + 0.0026, z);
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.17, seg(6), seg(24, 8)), metal);
      bezel.rotation.x = Math.PI / 2;
      bezel.scale.set(0.84, 1.18, 1);
      bezel.position.set(x, y + 0.0022, z);
      g.add(stone, bezel);
    };
    polki(0, 0, 0.0042, style.gem);
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      polki(Math.cos(a) * 0.0072, Math.sin(a) * 0.0072, 0.0019, GEMS.diamond);
    }
  } else if (style.kind === 'milgrain') {
    band(0.0014, 2.4);
    for (const z of [-0.0031, 0.0031]) {
      for (let i = 0; i < seg(48, 16); i++) {
        const a = (i / seg(48, 16)) * Math.PI * 2;
        g.add(at(ball(0.00055, metal), Math.cos(a) * (R + 0.0006), Math.sin(a) * (R + 0.0006), z));
      }
    }
  } else if (style.kind === 'paveband') {
    band(0.0012, 2.2);
    for (const z of [-0.0012, 0.0012]) {
      for (let i = 0; i < 26; i++) {
        const a = (i / 26) * Math.PI * 2 + (z > 0 ? 0.12 : 0);
        const stone = makeBrilliant(0.00105, style.gem);
        stone.position.set(Math.cos(a) * (R + 0.0013), Math.sin(a) * (R + 0.0013), z);
        stone.rotation.z = a - Math.PI / 2;
        g.add(stone);
      }
    }
  } else if (style.kind === 'signet') {
    band(0.00185, 1.6);
    const shoulder = new THREE.Mesh(new THREE.CylinderGeometry(0.0072, 0.0038, 0.0042, seg(32)), metal);
    shoulder.position.y = R + 0.0008;
    shoulder.scale.z = 0.84;
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.0064, 0.001, seg(10), seg(40, 8)), metal);
    bezel.rotation.x = Math.PI / 2;
    bezel.position.y = R + 0.003;
    bezel.scale.y = 0.84;
    const stone = new THREE.Mesh(new THREE.CylinderGeometry(0.0054, 0.0058, 0.0016, seg(32)), GEMS.onyx);
    stone.position.y = R + 0.0033;
    stone.scale.z = 0.84;
    g.add(shoulder, bezel, stone);
    // gold initial inlaid in the onyx
    const bar = (x, z, turn, length) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.0007, 0.0004, length), MAT.gold);
      m.position.set(x, R + 0.0043, z);
      m.rotation.y = turn;
      g.add(m);
    };
    bar(-0.00125, 0, -0.42, 0.0062);
    bar(0.00125, 0, 0.42, 0.0062);
    bar(0, 0.0007, Math.PI / 2, 0.0024);
  } else if (style.kind === 'eternity') {
    band(0.0008, 1.6);
    const n = 22;                        // as the description promises
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const stone = new THREE.Group();
      stone.add(makeBrilliant(0.00165, GEMS.diamond, 'brilliant'));
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.00175, 0.0009, 0.0014, seg(10), 1, true), metal);
      cup.position.y = -0.0007;
      stone.add(cup);
      stone.position.set(Math.cos(a) * (R + 0.0021), Math.sin(a) * (R + 0.0021), 0);
      stone.rotation.z = a - Math.PI / 2;
      g.add(stone);
    }
  } else if (style.kind === 'twist') {
    for (const [phase, mat] of [[0, MAT.roseGold], [Math.PI, MAT.gold]]) {
      const points = Array.from({ length: 120 }, (_, i) => {
        const a = (i / 120) * Math.PI * 2;
        const w = a * 9 + phase;
        const r = R + Math.cos(w) * 0.0008;
        return V(Math.cos(a) * r, Math.sin(a) * r, Math.sin(w) * 0.0008);
      });
      g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), seg(180), 0.00078, seg(8), true), mat));
    }
    const y = R + 0.0046;
    g.add(at(makeBrilliant(0.005, style.gem, 'oval'), 0, y, 0));
    claws(g, 0.005, y, metal, 4, 1.18);
  } else {
    band(0.00135, 1.15);
    const emerald = style.kind === 'emerald';
    const r = emerald ? 0.0054 : style.kind === 'halo' ? 0.0043 : 0.0052;
    const y = R + (style.kind === 'solitaire' ? 0.0048 : 0.0044);
    g.add(at(makeBrilliant(r, style.gem, emerald ? 'emerald' : 'brilliant'), 0, y, 0));
    const basket = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.72, r * 0.26, r * 0.8, seg(16), 1, true), metal);
    basket.position.y = y - r * 0.85;
    g.add(basket);
    for (const z of [-0.0016, 0.0016]) {
      granules(g, 70, 0.00026, metal, (u, p) => p.set(Math.cos(u * Math.PI * 2) * (R + 0.0005), Math.sin(u * Math.PI * 2) * (R + 0.0005), z));
    }
    if (detail === 1) {
      // an open gallery of little arches under the stone
      for (let k = 0; k < 8; k++) {
        const loop = new THREE.Mesh(new THREE.TorusGeometry(r * 0.2, r * 0.045, 5, 12), metal);
        const a = (k / 8) * Math.PI * 2;
        loop.position.set(Math.cos(a) * r * 0.55, y - r * 0.82, Math.sin(a) * r * 0.55);
        loop.rotation.y = -a + Math.PI / 2;
        g.add(loop);
      }
    }
    if (emerald) {                      // bezel-set with an open gallery
      const bezel = new THREE.Mesh(new THREE.TorusGeometry(r * 0.93, r * 0.13, seg(8), seg(24, 8)), metal);
      bezel.rotation.x = Math.PI / 2;
      bezel.position.y = y;
      bezel.scale.set(0.95, 1.22, 1);
      g.add(bezel);
      pave(g, R, 0.00135, 0.4, 0.75, 3, 0.0009);
    } else if (style.kind === 'halo') {
      claws(g, r, y, metal, 4);
      stoneCircle(g, r + 0.00165, y - 0.0005, 0.00112, 18, metal);
      pave(g, R, 0.00135, 0.32, 1.25, 8, 0.0009);
    } else {
      claws(g, r, y, metal, 6);
      pave(g, R, 0.00135, 0.42, 0.9, 4, 0.0009);
    }
  }
  return g;
}

// —— Bust for necklaces: cross-sections [height, half-width, half-depth] ——
const BUST = [
  [0.000, 0.001, 0.001], [0.001, 0.050, 0.032], [0.012, 0.052, 0.034], [0.035, 0.046, 0.031],
  [0.062, 0.056, 0.034], [0.090, 0.074, 0.037], [0.108, 0.087, 0.036], [0.121, 0.089, 0.032],
  [0.133, 0.080, 0.028], [0.144, 0.055, 0.024], [0.154, 0.033, 0.022], [0.164, 0.024, 0.021],
  [0.184, 0.021, 0.020], [0.210, 0.022, 0.021], [0.218, 0.018, 0.017], [0.221, 0.001, 0.001],
];

function bustSection(y) {
  const i = Math.max(1, BUST.findIndex((row) => row[0] >= y));
  const [y0, w0, d0] = BUST[i - 1], [y1, w1, d1] = BUST[i];
  const t = Math.min(1, Math.max(0, (y - y0) / (y1 - y0)));
  return [w0 + (w1 - w0) * t, d0 + (d1 - d0) * t];
}
// the chest swells a little forward, like a dress form
const chestSwell = (y) => 1 + 0.16 * Math.exp(-(((y - 0.092) / 0.032) ** 2));

function bustGeometry(rowCount, around) {
  const curve = new THREE.CatmullRomCurve3(BUST.map(([y, w, d]) => V(w, y, d)), false, 'centripetal');
  const rows = curve.getPoints(rowCount);
  const geo = new THREE.LatheGeometry(rows.map((p) => new THREE.Vector2(1, p.y)), around);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const row = rows[i % rows.length];
    const x = pos.getX(i), z = pos.getZ(i), y = pos.getY(i);
    pos.setXYZ(i, x * row.x, y, z * row.z * (z > 0 ? chestSwell(y) : 1));
  }
  geo.deleteAttribute('normal');
  geo.deleteAttribute('uv');
  const smooth = mergeVertices(geo);
  smooth.computeVertexNormals();
  smooth.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(smooth.attributes.position.count * 2), 2));
  return smooth;
}
const BUST_GEOMETRY = bustGeometry(60, 48);
const BUST_GEOMETRY_FAR = bustGeometry(30, 24);

export const BUST_VELVET = new THREE.MeshPhysicalMaterial({
  color: 0x24252b, roughness: 0.85, sheen: 1, sheenRoughness: 0.45, sheenColor: new THREE.Color(0x8b8fa6),
});
export const IVORY_LINEN = new THREE.MeshPhysicalMaterial({
  color: 0xe4dccb, roughness: 0.9, sheen: 0.6, sheenRoughness: 0.6, sheenColor: new THREE.Color(0xfff6e6),
});

// A bust on a turned gold foot, standing from y = 0.
export const BUST_LIFT = 0.03;
export function makeBust(scale = 1, material = BUST_VELVET) {
  const g = new THREE.Group();
  const body = new THREE.Mesh((detail < 1 ? BUST_GEOMETRY_FAR : BUST_GEOMETRY).clone(), material);
  body.position.y = BUST_LIFT;
  body.castShadow = true;
  const profile = [[0.001, 0], [0.047, 0], [0.047, 0.005], [0.02, 0.01], [0.012, 0.018], [0.016, 0.028], [0.044, 0.031], [0.001, 0.032]];
  const foot = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), seg(32, 10)), MAT.gold);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.018, seg(20, 6), seg(8, 4), 0, Math.PI * 2, 0, Math.PI / 2), MAT.gold);
  cap.position.y = BUST_LIFT + 0.219;
  cap.scale.y = 0.55;
  g.add(body, foot, cap);
  g.scale.setScalar(scale);
  return g;
}

// —— Necklaces: a path around the neck that lies on the chest ——
function strandPoints(drop, offset = 0, n = 48) {
  return Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const front = Math.max(0, Math.sin(a));
    const y = 0.172 - offset - drop * Math.pow(front, 1.5);
    const x = Math.cos(a) * (0.0245 + 0.01 * front);
    const [w, d] = bustSection(y);
    const depth = d * chestSwell(y) * Math.sqrt(Math.max(0, 1 - (x / w) ** 2)) + 0.0028;
    return V(x, y + BUST_LIFT, depth * Math.max(-1, Math.min(1, Math.sin(a) * 3)));
  });
}
const strand = (drop, offset) => new THREE.CatmullRomCurve3(strandPoints(drop, offset), true);

// Interlocking links along a curve.
function chainLinks(g, curve, size, metal) {
  // far away a chain is just a smooth strand
  if (detail < 1) {
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 48, size * 0.55, 5, true), metal));
    return;
  }
  const count = Math.round(curve.getLength() / (size * 1.45));
  const link = new THREE.TorusGeometry(size, size * 0.3, seg(5), seg(10, 8));
  const up = V(0, 0, 1), tangent = V(0, 0, 0);
  for (let i = 0; i < count; i++) {
    const mesh = new THREE.Mesh(link, metal);
    curve.getPointAt(i / count, mesh.position);
    curve.getTangentAt(i / count, tangent).normalize();
    const flat = up.clone().addScaledVector(tangent, -up.dot(tangent)).normalize();
    const side = V(0, 0, 0).crossVectors(flat, tangent);
    const basis = new THREE.Matrix4().makeBasis(tangent, i % 2 ? flat : side, i % 2 ? side.clone().negate() : flat);
    mesh.quaternion.setFromRotationMatrix(basis);
    mesh.scale.x = 1.35;
    g.add(mesh);
  }
}

// coloured beads need their own material: the cut stones carry per-facet colours
const beadMaterial = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.12, metalness: 0.2, clearcoat: 1 });
const EMERALD_BEAD = beadMaterial(0x0f7a4a);
const RUBY_BEAD = beadMaterial(0x9c1030);

function beads(g, curve, count, size, mat) {
  const geo = new THREE.SphereGeometry(size, seg(12, 6), seg(9, 4));
  for (let i = 0; i < count; i++) {
    const bead = new THREE.Mesh(geo, mat);
    curve.getPointAt(i / count, bead.position);
    g.add(bead);
  }
}

// A flat, bezel-set stone facing forward.
function polkiStone(g, p, r, mat, metal = MAT.gold) {
  const stone = makeBrilliant(r, mat, 'oval');
  stone.rotation.x = Math.PI / 2;
  stone.scale.y = 0.6;
  stone.position.copy(p);
  const bezel = new THREE.Mesh(new THREE.TorusGeometry(r, r * 0.2, seg(6), seg(20, 8)), metal);
  bezel.scale.set(0.84, 1.18, 1);
  bezel.position.copy(p);
  g.add(stone, bezel);
  beadedRing(g, p.x, p.y, p.z + r * 0.08, r * 1.04, r * 1.44, Math.max(10, Math.round(r * 3200)), r * 0.13, metal);
}

function baseNecklace(style) {
  const g = new THREE.Group();
  const metal = metalFor(style.metal);
  const front = V(0, 0, 0.0015);

  if (style.kind === 'choker') {
    const curve = strand(0.03);
    for (let i = 0; i < 30; i++) {
      const u = i / 30, near = Math.max(0, Math.sin(u * Math.PI * 2));
      const p = curve.getPointAt(u).add(front);
      polkiStone(g, p, 0.0032 + near * 0.0024, i % 2 ? style.gem : GEMS.diamond);
      if (near > 0.5) {
        const drop = p.clone();
        drop.y -= 0.009 + near * 0.004;
        g.add(at(ball(0.0026, GEMS.pearl), drop.x, drop.y, drop.z));
      }
    }
    beads(g, strand(0.022), 60, 0.0016, GEMS.pearl);
  } else if (style.kind === 'temple') {
    const curve = strand(0.062);
    g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, seg(96, 30), 0.0016, seg(6), true), MAT.gold));
    for (let i = 0; i < 36; i++) {
      const p = curve.getPointAt(i / 36);
      const coin = new THREE.Mesh(new THREE.CylinderGeometry(0.0052, 0.0052, 0.0012, seg(20, 8)), MAT.gold);
      coin.rotation.x = Math.PI / 2;
      coin.position.set(p.x, p.y - 0.004, p.z + 0.001);
      g.add(coin, at(ball(0.0014, MAT.gold), p.x, p.y - 0.004, p.z + 0.0024));
      beadedRing(g, p.x, p.y - 0.004, p.z + 0.0018, 0.0045, 0.0045, 14, 0.00055);
      beadedRing(g, p.x, p.y - 0.004, p.z + 0.002, 0.0024, 0.0024, 6, 0.0007);
    }
    const p = curve.getPoint(0.25);
    for (const [dx, dy, r] of [[0, -0.02, 0.0085], [-0.011, -0.014, 0.0048], [0.011, -0.014, 0.0048], [0, -0.034, 0.005]]) {
      polkiStone(g, V(p.x + dx, p.y + dy, p.z + 0.009), r, style.gem);
    }
    for (let i = -2; i <= 2; i++) g.add(at(ball(0.0024, GEMS.pearl), p.x + i * 0.006, p.y - 0.043 + Math.abs(i) * 0.002, p.z + 0.01));
  } else if (style.kind === 'ranihaar') {
    for (const [drop, size] of [[0.1, 0.0024], [0.122, 0.0028]]) beads(g, strand(drop), Math.round(drop * 1000), size, MAT.gold);
    beads(g, strand(0.111), 80, 0.0022, GEMS.pearl);
    const p = strand(0.122).getPoint(0.25);
    polkiStone(g, V(0, p.y - 0.017, p.z + 0.004), 0.012, style.gem);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      polkiStone(g, V(Math.cos(a) * 0.017, p.y - 0.017 + Math.sin(a) * 0.019, p.z + 0.004), 0.0033, GEMS.diamond);
    }
  } else if (style.kind === 'beads') {
    for (const [drop, size] of [[0.05, 0.0032], [0.075, 0.0038]]) beads(g, strand(drop), Math.round(drop * 650), size, EMERALD_BEAD);
    const p = strand(0.075).getPoint(0.25);
    polkiStone(g, V(0, p.y - 0.014, p.z + 0.004), 0.009, style.gem);
  } else if (style.kind === 'layered') {
    [0.035, 0.058, 0.082, 0.106].forEach((drop, i) => beads(g, strand(drop, i * 0.001), 52 + i * 14, 0.0028, GEMS.pearl));
    polkiStone(g, strand(0.035).getPoint(0.25).add(V(0, -0.006, 0.003)), 0.006, style.gem);
  } else if (style.kind === 'mangalsutra') {
    const curve = strand(0.088);
    beads(g, curve, 92, 0.0019, GEMS.onyx);
    for (let i = 0; i < 92; i += 7) g.add(at(ball(0.0024, MAT.gold), ...curve.getPointAt(((i + 3.5) / 92) % 1).toArray()));
    const p = curve.getPoint(0.25);
    if (style.pendant === 'solitaire') {
      const stone = new THREE.Group();
      stone.add(makeBrilliant(0.007, GEMS.diamond));
      stoneCircle(stone, 0.0086, 0, 0.0014, 14, MAT.gold);
      stone.rotation.x = Math.PI / 2;
      stone.position.set(0, p.y - 0.012, p.z + 0.004);
      g.add(stone);
    } else {
      for (const x of [-0.0065, 0.0065]) {
        const cup = new THREE.Mesh(new THREE.SphereGeometry(0.0062, seg(20, 8), seg(10, 5), 0, Math.PI * 2, 0, Math.PI / 2), MAT.gold);
        cup.rotation.x = Math.PI / 2;
        cup.position.set(x, p.y - 0.008, p.z + 0.001);
        g.add(cup);
      }
      g.add(at(ball(0.0028, GEMS.onyx), 0, p.y - 0.018, p.z + 0.004));
    }
  } else if (style.kind === 'pearls') {
    const curve = strand(0.075);
    const n = 41;                                     // forty-one Akoya pearls
    for (let i = 0; i < n; i++) {
      const u = i / n;
      const size = 0.0038 + 0.0024 * Math.pow(Math.max(0, Math.sin(u * Math.PI * 2)), 1.5);   // graduated
      const pearl = new THREE.Mesh(new THREE.SphereGeometry(size, seg(14, 6), seg(10, 4)), GEMS.pearl);
      curve.getPointAt(u, pearl.position);
      g.add(pearl);
    }
  } else if (style.kind === 'chain') {
    chainLinks(g, strand(0.066), 0.0033, metal);
  } else if (style.kind === 'collar') {
    // a bridal set: two rows of stones and hanging drops
    const gem = style.gem || GEMS.emerald;
    for (const [drop, offset, size, count] of [[0.035, 0, 0.0022, 40], [0.062, 0.006, 0.0027, 36]]) {
      const curve = strand(drop, offset);
      g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, seg(96), 0.0011, seg(6), true), metal));
      for (let i = 0; i < count; i++) {
        const stone = makeBrilliant(size, i % 4 === 0 ? gem : GEMS.diamond);
        curve.getPointAt(i / count, stone.position);
        stone.rotation.x = Math.PI / 2;
        stone.position.z += 0.0014;
        g.add(stone);
      }
    }
    const lower = strand(0.062, 0.006);
    for (let i = -3; i <= 3; i++) {
      const p = lower.getPointAt(0.25 + i * 0.028);
      const drop = makeBrilliant(0.0036 - Math.abs(i) * 0.0004, gem, 'oval');
      drop.position.set(p.x, p.y - 0.009 + Math.abs(i) * 0.001, p.z + 0.003);
      drop.rotation.x = Math.PI / 2;
      g.add(drop);
    }
  } else {
    const curve = strand(0.058);
    chainLinks(g, curve, 0.0022, metal);
    const front = curve.getPoint(0.25);
    const bale = new THREE.Mesh(new THREE.TorusGeometry(0.0036, 0.0012, seg(6), seg(14, 8)), MAT.whiteGold);
    bale.position.set(0, front.y - 0.004, front.z + 0.002);
    const pendant = new THREE.Group();
    pendant.add(makeBrilliant(0.0105, style.gem || GEMS.sapphire, 'oval'));
    stoneCircle(pendant, 0.0126, 0, 0.0019, 18, MAT.whiteGold, 1.22);
    pendant.rotation.x = Math.PI / 2;
    pendant.position.set(0, front.y - 0.024, front.z + 0.006);
    g.add(bale, pendant);
  }
  return g;
}

// —— Earrings on a velvet card in a gold frame ——
function baseEarring(style, metal) {
  const ear = new THREE.Group();
  const post = ball(0.0022, metal);
  ear.add(post);
  if (style.kind === 'chandbali') {
    const top = new THREE.Group();
    top.add(makeBrilliant(0.0068, style.gem));
    stoneCircle(top, 0.0082, 0, 0.0014, 12, metal);
    top.rotation.x = Math.PI / 2;
    top.position.set(0, -0.003, 0.006);
    const moon = new THREE.Mesh(new THREE.TorusGeometry(0.0155, 0.0034, seg(8), seg(32, 12), Math.PI * 1.35), MAT.gold);
    moon.rotation.z = Math.PI * 0.825;
    moon.position.set(0, -0.031, 0.008);
    ear.add(top, moon);
    for (const [r, n, size] of [[0.0182, 30, 0.0008], [0.0124, 22, 0.00075]]) {
      granules(ear, n, size, MAT.gold, (u, p) => {
        const a = Math.PI * (0.825 + 1.35 * u);
        p.set(Math.cos(a) * r, -0.031 + Math.sin(a) * r, 0.0105);
      });
    }
    if (detail === 1) {
      const wire = new THREE.Mesh(new THREE.TorusGeometry(0.0104, 0.00065, 6, 32, Math.PI * 1.35), MAT.gold);
      wire.rotation.z = Math.PI * 0.825;
      wire.position.set(0, -0.031, 0.009);
      ear.add(wire);
    }
    beadedRing(ear, 0, -0.003, 0.0062, 0.0102, 0.0102, 22, 0.001);
    for (let i = 0; i <= 8; i++) {
      const a = Math.PI * (0.825 + 1.35 * (i / 8));
      ear.add(at(ball(0.0028, GEMS.pearl), Math.cos(a) * 0.0205, -0.031 + Math.sin(a) * 0.0205, 0.008));
    }
    polkiStone(ear, V(0, -0.029, 0.009), 0.0058, style.gem, metal);
  } else if (style.kind === 'hoop') {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.0165, 0.0028, seg(10), seg(48, 16)), metal);
    hoop.position.set(0, -0.019, 0.006);
    ear.add(hoop);
    if (style.gem) {
      for (let i = 0; i < 16; i++) {
        const a = Math.PI + (i / 15) * Math.PI;
        const stone = makeBrilliant(0.0021, style.gem);
        stone.rotation.x = Math.PI / 2;
        stone.position.set(Math.cos(a) * 0.0165, -0.019 + Math.sin(a) * 0.0165, 0.0092);
        ear.add(stone);
      }
    }
  } else if (style.kind === 'kundan') {
    polkiStone(ear, V(0, -0.006, 0.007), 0.008, GEMS.diamond, metal);
    polkiStone(ear, V(0, -0.025, 0.007), 0.0105, style.gem, metal);
    for (let i = -2; i <= 2; i++) ear.add(at(ball(0.0027, GEMS.pearl), i * 0.0056, -0.043 + Math.abs(i) * 0.002, 0.007));
  } else if (style.kind === 'studs') {
    const head = new THREE.Group();
    head.add(makeBrilliant(0.0125, style.gem, 'brilliant'));
    claws(head, 0.0125, 0, metal, 4);
    head.rotation.x = Math.PI / 2;
    head.position.set(0, -0.009, 0.01);
    ear.add(head);
  } else if (style.kind === 'jhumka') {
    const top = new THREE.Group();
    top.add(makeBrilliant(0.0062, style.gem));
    stoneCircle(top, 0.0078, 0, 0.0014, 12, metal);
    top.rotation.x = Math.PI / 2;
    top.position.set(0, -0.004, 0.006);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.0012, 0.0012, 0.012, 6), MAT.gold);
    stem.position.set(0, -0.016, 0.006);
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.016, seg(24, 8), seg(12, 5), 0, Math.PI * 2, 0, Math.PI / 2), MAT.gold);
    bell.position.set(0, -0.037, 0.012);
    const lip = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.0016, seg(6), seg(32, 10)), MAT.gold);
    lip.rotation.x = Math.PI / 2;
    lip.position.copy(bell.position);
    ear.add(top, stem, bell, lip);
    if (detail === 1) {
      // wire bands round the dome, ribs down it, and two rows of granules
      for (const h of [0.35, 0.65]) {
        const band = new THREE.Mesh(new THREE.TorusGeometry(0.016 * Math.cos(Math.asin(h)), 0.00055, 6, 32), MAT.gold);
        band.rotation.x = Math.PI / 2;
        band.position.set(0, -0.037 + 0.016 * h, 0.012);
        ear.add(band);
      }
      for (let k = 0; k < 10; k++) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.0163, 0.0005, 5, 16, Math.PI / 2), MAT.gold);
        rib.rotation.y = (k / 10) * Math.PI * 2;
        rib.position.set(0, -0.037, 0.012);
        ear.add(rib);
      }
      for (const [h, n] of [[0.18, 26], [0.5, 20]]) {
        const r = 0.0165 * Math.cos(Math.asin(h));
        granules(ear, n, 0.0009, MAT.gold, (u, p) => p.set(Math.cos(u * Math.PI * 2) * r, -0.037 + 0.0165 * h, 0.012 + Math.sin(u * Math.PI * 2) * r));
      }
      beadedRing(ear, 0, -0.004, 0.0062, 0.0098, 0.0098, 20, 0.001);
    }
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      ear.add(at(new THREE.Mesh(new THREE.SphereGeometry(0.0026, seg(10, 6), seg(8, 4)), GEMS.pearl),
        Math.cos(a) * 0.016, -0.043, 0.012 + Math.sin(a) * 0.016));
    }
  } else {
    let y = -0.008;
    for (let i = 0; i < 3; i++) {
      const size = 0.0058 + i * 0.0021;
      y -= i ? size * 1.9 : size * 0.4;
      const bead = makeBrilliant(size, style.gem, i === 2 ? 'oval' : 'brilliant');
      bead.rotation.x = Math.PI / 2;
      bead.position.set(0, y, 0.008);
      const setting = new THREE.Mesh(new THREE.TorusGeometry(size * 1.06, 0.0011, seg(6), seg(24, 8)), metal);
      setting.position.copy(bead.position);
      if (i === 2) setting.scale.set(0.82, 1.18, 1);
      ear.add(bead, setting);
    }
  }
  return ear;
}

export function makeEarringDisplay(style) {
  const g = new THREE.Group();
  const metal = metalFor(style.metal);
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.01, seg(40, 12)), MAT.stone);
  plinth.position.y = 0.005;
  const card = new THREE.Group();
  card.position.set(0, 0.066, -0.004);
  card.rotation.x = -0.12;
  card.add(new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.108, 0.006), MAT.velvetDark));
  for (const [w, h, x, y] of [[0.1, 0.003, 0, 0.055], [0.1, 0.003, 0, -0.055], [0.003, 0.11, 0.0495, 0], [0.003, 0.11, -0.0495, 0]]) {
    card.add(at(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.008), MAT.gold), x, y, 0));
  }
  for (const s of [-1, 1]) card.add(at(makeEarring(style, metal), s * 0.023, 0.032, 0.006));
  g.add(plinth, card);
  return g;
}

// —— Bracelets on a linen wrist stand ——
function baseBracelet(style) {
  const g = new THREE.Group();
  const metal = metalFor(style.metal);
  const profile = [[0.001, 0], [0.036, 0], [0.036, 0.008], [0.022, 0.016], [0.0235, 0.07], [0.0275, 0.098], [0.022, 0.108], [0.001, 0.11]];
  const stand = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), 32), BUST_VELVET);
  stand.castShadow = true;
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.0014, seg(8), seg(48, 8)), MAT.gold);
  collar.rotation.x = Math.PI / 2;
  collar.position.y = 0.007;
  g.add(stand, collar);

  if (style.kind === 'bangles') {
    const mats = [MAT.gold, style.bead === 'ruby' ? RUBY_BEAD : MAT.roseGold];
    for (let i = 0; i < 7; i++) {
      const bangle = new THREE.Mesh(new THREE.TorusGeometry(0.03, i % 2 ? 0.0028 : 0.0021, seg(10), seg(48, 16)), mats[i % 2]);
      bangle.rotation.set(Math.PI / 2 + 0.06 * Math.sin(i * 2.3), 0.05 * Math.cos(i * 1.7), 0);
      bangle.position.y = 0.038 + i * 0.0085;
      g.add(bangle);
      if (i % 2 === 0) {
        for (let k = 0; k < 24; k++) {
          const a = (k / 24) * Math.PI * 2;
          g.add(at(ball(0.0013, MAT.gold), Math.cos(a) * 0.0322, bangle.position.y, Math.sin(a) * 0.0322));
        }
      }
    }
    return g;
  }
  if (style.kind === 'kada') {
    const wall = [[0.0285, -0.012], [0.0335, -0.012], [0.0348, -0.009], [0.0325, 0], [0.0348, 0.009], [0.0335, 0.012], [0.0285, 0.012], [0.0285, -0.012]];
    const kada = new THREE.Mesh(new THREE.LatheGeometry(wall.map(([x, y]) => new THREE.Vector2(x, y)), seg(64, 24)), metal);
    kada.position.y = 0.072;
    g.add(kada);
    for (const y of [-0.0105, 0.0105]) {
      for (let k = 0; k < 40; k++) {
        const a = (k / 40) * Math.PI * 2;
        g.add(at(ball(0.0016, metal), Math.cos(a) * 0.0348, 0.072 + y, Math.sin(a) * 0.0348));
      }
    }
    if (detail === 1) {
      for (const edge of [-0.0075, 0.0075]) {
        for (const phase of [0, Math.PI]) {
          const points = Array.from({ length: 140 }, (_, i) => {
            const a = (i / 140) * Math.PI * 2, w = a * 34 + phase;
            const r = 0.0338 + Math.cos(w) * 0.0008;
            return V(Math.cos(a) * r, 0.072 + edge + Math.sin(w) * 0.0009, Math.sin(a) * r);
          });
          g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), 260, 0.0005, 5, true), metal));
        }
      }
    }
    for (let k = 0; k < 14; k++) {
      const a = (k / 14) * Math.PI * 2;
      const stone = makeBrilliant(0.0044, k % 2 ? style.gem : GEMS.diamond, 'oval');
      stone.position.set(Math.cos(a) * 0.0335, 0.072, Math.sin(a) * 0.0335);
      stone.quaternion.setFromUnitVectors(V(0, 1, 0), V(Math.cos(a), 0, Math.sin(a)));
      stone.scale.y = 0.7;
      g.add(stone);
    }
    return g;
  }

  const loop = new THREE.Group();
  loop.position.y = 0.075;
  loop.rotation.x = 0.26;               // tipped towards the viewer
  const R = 0.031;
  if (style.kind === 'charm') {
    const curve = new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => {
      const a = (i / 24) * Math.PI * 2;
      return V(Math.cos(a) * R, 0, Math.sin(a) * R);
    }), true);
    chainLinks(loop, curve, 0.0028, metal);
    for (let k = 0; k < 9; k++) {
      const p = curve.getPointAt(k / 9);
      p.y -= 0.009;
      if (k % 3 === 0) {
        const stone = makeBrilliant(0.0048, style.gem);
        stone.position.copy(p);
        loop.add(stone);
      } else loop.add(at(ball(k % 3 === 1 ? 0.0044 : 0.0036, k % 3 === 1 ? GEMS.pearl : metal), p.x, p.y, p.z));
    }
  } else if (style.kind === 'tennis') {
    const n = 34;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const size = 0.0027 + 0.0016 * Math.max(0, Math.sin(a));   // graduated towards the front
      const out = V(Math.cos(a), 0, Math.sin(a));
      const stone = new THREE.Group();
      stone.add(makeBrilliant(size, GEMS.diamond, 'brilliant'));
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(size * 1.08, size * 0.6, size, seg(8), 1, true), MAT.whiteGold);
      cup.position.y = -size * 0.45;
      stone.add(cup);
      stone.position.copy(out).multiplyScalar(R + 0.0025);
      stone.quaternion.setFromUnitVectors(V(0, 1, 0), out);
      loop.add(stone);
    }
    const rail = new THREE.Mesh(new THREE.TorusGeometry(R, 0.0012, seg(6), seg(64, 16)), MAT.whiteGold);
    rail.rotation.x = Math.PI / 2;
    loop.add(rail);
  } else {
    // open cuff with a hand-hammered surface and ball ends
    const arc = Math.PI * 1.65, gap = Math.PI * 2 - arc;
    const geo = new THREE.TorusGeometry(R, 0.0052, seg(14), seg(96, 8), arc);
    const p = geo.attributes.position, n = geo.attributes.normal;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
      const k = Math.sin(x * 900) * Math.sin(y * 870 + 2) * Math.sin(z * 1500 + 1) * 0.0006;
      p.setXYZ(i, x + n.getX(i) * k, y + n.getY(i) * k, z + n.getZ(i) * k);
    }
    geo.computeVertexNormals();
    const cuff = new THREE.Group();
    cuff.add(new THREE.Mesh(geo, metal));
    for (const a of [0, arc]) cuff.add(at(ball(0.0068, metal), Math.cos(a) * R, Math.sin(a) * R, 0));
    cuff.rotation.set(Math.PI / 2, 0, -Math.PI / 2 + gap / 2);   // opening at the back
    loop.add(cuff);
  }
  g.add(loop);
  return g;
}

// —— Bridal pieces: maang tikka, nath and payal ——
function velvetCard() {
  const g = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.056, 0.01, seg(40, 12)), MAT.stone);
  plinth.position.y = 0.005;
  const card = new THREE.Group();
  card.position.set(0, 0.066, -0.004);
  card.rotation.x = -0.12;
  card.add(new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.108, 0.006), MAT.velvetDark));
  for (const [w, h, x, y] of [[0.1, 0.003, 0, 0.055], [0.1, 0.003, 0, -0.055], [0.003, 0.11, 0.0495, 0], [0.003, 0.11, -0.0495, 0]]) {
    card.add(at(new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.008), MAT.gold), x, y, 0));
  }
  g.add(plinth, card);
  return { g, card };
}

function baseAccessory(style) {
  const z = 0.008;
  if (style.kind === 'payal') {
    const g = new THREE.Group();
    const pad = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.08, 0.016, seg(48, 16)), MAT.velvetDark);
    pad.position.y = 0.008;
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.0765, 0.0018, seg(6), seg(64, 16)), MAT.gold);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.016;
    g.add(pad, rim);
    for (const r of [0.058, 0.038]) {
      const curve = new THREE.CatmullRomCurve3(Array.from({ length: 24 }, (_, i) => {
        const a = (i / 24) * Math.PI * 2;
        return V(Math.cos(a) * r, 0.019, Math.sin(a) * r * 0.86);
      }), true);
      chainLinks(g, curve, 0.0027, MAT.whiteGold);
      for (let k = 0; k < 26; k++) {
        const p = curve.getPointAt(k / 26);
        g.add(at(ball(0.0031, MAT.whiteGold), p.x * 1.1, 0.019, p.z * 1.1));
      }
    }
    return g;
  }

  const { g, card } = velvetCard();
  if (style.kind === 'tikka') {
    for (let i = 0; i < 9; i++) card.add(at(ball(0.0024, MAT.gold), 0, 0.048 - i * 0.0062, z));
    polkiStone(card, V(0, -0.017, z + 0.001), 0.0135, style.gem);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      polkiStone(card, V(Math.cos(a) * 0.0185, -0.017 + Math.sin(a) * 0.0215, z), 0.0032, GEMS.diamond);
    }
    for (let i = -2; i <= 2; i++) card.add(at(ball(0.0031, GEMS.pearl), i * 0.0064, -0.046 + Math.abs(i) * 0.0025, z));
  } else {                                 // nath
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(0.026, 0.0022, seg(8), seg(56, 18), Math.PI * 1.75), MAT.gold);
    hoop.rotation.z = Math.PI * 0.62;
    hoop.position.set(-0.008, -0.01, z);
    card.add(hoop);
    for (let i = 0; i < 9; i++) {
      const a = Math.PI * (1.15 + i * 0.07);
      card.add(at(ball(0.0034, i % 3 === 1 ? RUBY_BEAD : GEMS.pearl), -0.008 + Math.cos(a) * 0.026, -0.01 + Math.sin(a) * 0.026, z + 0.002));
    }
    polkiStone(card, V(-0.008, -0.04, z + 0.003), 0.0072, style.gem);
    for (let i = 0; i < 12; i++) {
      const u = i / 11;
      card.add(at(ball(0.0019, MAT.gold), 0.012 + u * 0.03, 0.006 + u * 0.038 - Math.sin(u * Math.PI) * 0.01, z));
    }
  }
  return g;
}


// ————————————————————————————————————————————————————————————
// Workmanship: petals, leaves, rosettes, enamel (meenakari), twisted wire and
// granulation. Added only to full-detail models.
// ————————————————————————————————————————————————————————————
const enamel = (color) => new THREE.MeshPhysicalMaterial({ color, roughness: 0.08, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.05 });
const MEENA_GREEN = enamel(0x0c6b45);
const MEENA_RED = enamel(0xa3122b);
const MEENA_BLUE = enamel(0x173f8f);

// a pointed petal, unit length along +y
const PETAL = (() => {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.quadraticCurveTo(0.42, 0.42, 0, 1);
  shape.quadraticCurveTo(-0.42, 0.42, 0, 0);
  return new THREE.ExtrudeGeometry(shape, { depth: 0.08, bevelEnabled: true, bevelSize: 0.05, bevelThickness: 0.06, bevelSegments: 1, curveSegments: 8 });
})();

function petal(g, x, y, z, angle, length, mat, inlay) {
  const leaf = new THREE.Mesh(PETAL, mat);
  leaf.position.set(x, y, z);
  leaf.rotation.z = angle - Math.PI / 2;
  leaf.scale.set(length, length, length * 0.6);
  g.add(leaf);
  if (inlay) {                          // coloured enamel set into the petal
    const fill = new THREE.Mesh(PETAL, inlay);
    fill.position.set(x + Math.cos(angle) * length * 0.18, y + Math.sin(angle) * length * 0.18, z + length * 0.06);
    fill.rotation.z = leaf.rotation.z;
    fill.scale.set(length * 0.55, length * 0.62, length * 0.45);
    g.add(fill);
  }
}

// A flower: enamelled gold petals, a ring of granules and a stone at the heart.
function rosette(g, x, y, z, r, { gem = GEMS.diamond, inlay = null, petals = 8, metal = MAT.gold } = {}) {
  for (let i = 0; i < petals; i++) {
    const a = (i / petals) * Math.PI * 2 + Math.PI / 2;
    petal(g, x + Math.cos(a) * r * 0.35, y + Math.sin(a) * r * 0.35, z, a, r * 0.85, metal, inlay);
  }
  beadedRing(g, x, y, z + r * 0.12, r * 0.52, r * 0.52, 12, r * 0.09, metal);
  const stone = makeBrilliant(r * 0.42, gem);
  stone.rotation.x = Math.PI / 2;
  stone.position.set(x, y, z + r * 0.18);
  g.add(stone);
}

// Two wires twisted together along a circle in the x-z plane.
function ropeRing(g, radius, y, wire, turns, mat, segments = 200) {
  for (const phase of [0, Math.PI]) {
    const points = Array.from({ length: 160 }, (_, i) => {
      const a = (i / 160) * Math.PI * 2, w = a * turns + phase;
      const r = radius + Math.cos(w) * wire;
      return V(Math.cos(a) * r, y + Math.sin(w) * wire, Math.sin(a) * r);
    });
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points, true), segments, wire * 0.75, 5, true), mat));
  }
}

// A little drop on a gold thread: pearl or bead with a cap.
function dangle(g, x, y, z, length, size, mat = GEMS.pearl) {
  g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(size * 0.12, size * 0.12, length, 5), MAT.gold), x, y - length / 2, z));
  g.add(at(new THREE.Mesh(new THREE.ConeGeometry(size * 0.75, size * 0.8, 10, 1, true), MAT.gold), x, y - length, z));
  g.add(at(ball(size, mat), x, y - length - size * 0.85, z));
}

// ---- rings ----
function embellishRing(g, style) {
  const metal = style.metal === 'rose' ? MAT.roseGold : style.metal === 'white' ? MAT.whiteGold : MAT.gold;
  const R = 0.0092;
  const onBand = (a, r = R) => [Math.sin(a) * r, Math.cos(a) * r];       // angle from the top
  const shoulderLeaves = (inlay) => {
    for (const side of [-1, 1]) {
      for (let k = 0; k < 3; k++) {
        const a = side * (0.62 + k * 0.3);
        const [x, y] = onBand(a, R + 0.0009);
        for (const z of [-0.0011, 0.0011]) {
          petal(g, x, y, z, Math.PI / 2 - a - side * Math.PI / 2 + (z > 0 ? 0.35 : -0.35) * side, 0.0022 - k * 0.0003, metal, inlay);
        }
      }
    }
  };
  // two curved arms that rise from the band to hold the head
  const cathedral = (top) => {
    for (const side of [-1, 1]) {
      for (const z of [-0.0012, 0.0012]) {
        const [x0, y0] = onBand(side * 0.85);
        const curve = new THREE.QuadraticBezierCurve3(V(x0, y0, z * 0.5), V(side * 0.0036, R + 0.0012, z), V(side * 0.0022, R + top, z * 1.6));
        g.add(new THREE.Mesh(new THREE.TubeGeometry(curve, 14, 0.00042, 6), metal));
      }
    }
  };
  if (['solitaire', 'halo', 'trilogy'].includes(style.kind)) {
    cathedral(style.kind === 'trilogy' ? 0.003 : 0.0035);
    shoulderLeaves(null);
  }
  if (style.kind === 'emerald') shoulderLeaves(MEENA_GREEN);
  if (style.kind === 'cluster') {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + 0.39;
      const leaf = new THREE.Group();
      petal(leaf, 0, 0, 0, Math.PI / 2, 0.0038, metal, MEENA_RED);
      leaf.rotation.set(Math.PI / 2, 0, a);
      leaf.position.set(Math.cos(a) * 0.0042, R + 0.0026, Math.sin(a) * 0.0042);
      g.add(leaf);
    }
    shoulderLeaves(null);
  }
  if (style.kind === 'kundan') {
    ropeRing(g, 0.0104, R + 0.0048, 0.00034, 30, MAT.gold, 140);
    for (let i = 0; i < 20; i++) {                        // enamel round the side of the dish
      const a = (i / 20) * Math.PI * 2;
      g.add(at(ball(0.00085, i % 2 ? MEENA_GREEN : MEENA_RED), Math.cos(a) * 0.0088, R + 0.0026, Math.sin(a) * 0.0088));
    }
    shoulderLeaves(MEENA_GREEN);
  }
  if (style.kind === 'milgrain') {
    for (let i = 0; i < 16; i++) {                        // a chased vine round the band
      const a = (i / 16) * Math.PI * 2;
      for (const z of [-1, 1]) {
        const [x, y] = onBand(a + z * 0.08, R + 0.00125);
        petal(g, x, y, z * 0.0011, Math.PI / 2 - a - Math.PI / 2 + z * 0.6, 0.0021, MAT.roseGold);
      }
      const [bx, by] = onBand(a + 0.2, R + 0.0014);
      g.add(at(ball(0.00045, MAT.whiteGold), bx, by, 0));
    }
  }
  if (style.kind === 'signet') {
    for (let i = 0; i < 40; i++) {
      const a = (i / 40) * Math.PI * 2;
      g.add(at(ball(0.00045, metal), Math.cos(a) * 0.0072, R + 0.0027, Math.sin(a) * 0.0061));
    }
    shoulderLeaves(null);
  }
  if (style.kind === 'twist') {
    for (let i = 0; i < 22; i++) {
      const a = (i / 22) * 4.6 - 2.3;
      const [x, y] = onBand(a, R + 0.0011);
      const stone = makeBrilliant(0.0006, GEMS.diamond);
      stone.position.set(x, y, 0.0008);
      stone.rotation.x = Math.PI / 2;
      g.add(stone);
    }
  }
  if (style.kind === 'eternity' || style.kind === 'paveband') {
    for (const z of [-0.0026, 0.0026]) {
      granules(g, 90, 0.00026, metal, (u, q) => q.set(Math.cos(u * Math.PI * 2) * (R + 0.0008), Math.sin(u * Math.PI * 2) * (R + 0.0008), z));
    }
  }
}

export function makeRing(style) {
  const g = baseRing(style);
  if (detail === 1) embellishRing(g, style);
  return g;
}

// ---- necklaces ----
const onBust = (drop, offset = 0) => strand(drop, offset);

function embellishNecklace(g, style) {
  const gem = style.gem || GEMS.diamond;
  const front = (curve, u, lift = 0.002) => curve.getPoint(((u % 1) + 1) % 1).add(V(0, 0, lift));
  const clasp = (curve) => {                              // at the back of the neck
    const p = curve.getPointAt(0.75);
    g.add(at(new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, 0.009, 12), MAT.gold), p.x, p.y, p.z).rotateZ(Math.PI / 2));
  };

  if (style.kind === 'choker') {
    const curve = onBust(0.03);
    for (let k = -3; k <= 3; k++) {
      const q = front(curve, 0.25 + k * 0.055, 0.004);
      rosette(g, q.x, q.y + 0.001, q.z, 0.0058 - Math.abs(k) * 0.0004, { gem: k % 2 ? GEMS.ruby : gem, inlay: MEENA_GREEN, petals: 6 });
      if (Math.abs(k) < 3) {
        dangle(g, q.x, q.y - 0.013, q.z + 0.002, 0.004, 0.0024, GEMS.pearl);
        const drop = makeBrilliant(0.0026, GEMS.emerald, 'oval');
        drop.position.set(q.x + 0.0055, q.y - 0.014, q.z + 0.001);
        drop.rotation.x = Math.PI / 2;
        g.add(drop);
      }
    }
    clasp(curve);
  } else if (style.kind === 'temple') {
    const curve = onBust(0.062);
    const c = curve.getPoint(0.25);
    for (let i = 0; i < 9; i++) {                         // a fanned peacock tail behind the pendant
      const a = Math.PI * (0.12 + 0.76 * (i / 8));
      petal(g, c.x, c.y - 0.02, c.z + 0.006, a, 0.019 - Math.abs(i - 4) * 0.0012, MAT.gold, i % 2 ? MEENA_GREEN : MEENA_BLUE);
    }
    rosette(g, c.x, c.y - 0.022, c.z + 0.011, 0.0085, { gem, inlay: MEENA_RED });
    for (let i = -4; i <= 4; i++) dangle(g, c.x + i * 0.0042, c.y - 0.032 + Math.abs(i) * 0.0014, c.z + 0.01, 0.005, 0.0019);
    for (const u of [0.13, 0.37]) { const q = front(curve, u, 0.004); rosette(g, q.x, q.y, q.z, 0.0062, { gem, inlay: MEENA_GREEN, petals: 6 }); }
    clasp(curve);
  } else if (style.kind === 'ranihaar') {
    const curve = onBust(0.111);
    for (const u of [0.1, 0.155, 0.345, 0.4]) { const q = front(curve, u, 0.004); rosette(g, q.x, q.y, q.z, 0.0075, { gem, inlay: MEENA_GREEN }); }
    const c = onBust(0.122).getPoint(0.25);
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      petal(g, c.x + Math.cos(a) * 0.0175, c.y - 0.017 + Math.sin(a) * 0.019, c.z + 0.002, a, 0.006, MAT.gold, i % 2 ? MEENA_RED : MEENA_GREEN);
    }
    beadedRing(g, c.x, c.y - 0.017, c.z + 0.006, 0.0135, 0.0152, 34, 0.001);
    for (let i = -3; i <= 3; i++) dangle(g, c.x + i * 0.0055, c.y - 0.043 + Math.abs(i) * 0.0022, c.z + 0.008, 0.006, 0.0024);
    clasp(curve);
  } else if (style.kind === 'beads') {
    for (const [drop, count] of [[0.05, 16], [0.075, 24]]) {
      const curve = onBust(drop);
      for (let i = 0; i < count; i++) {
        const q = curve.getPointAt((i + 0.5) / count), tangent = curve.getTangentAt((i + 0.5) / count);
        const spacer = new THREE.Mesh(new THREE.TorusGeometry(0.0024, 0.0011, 7, 14), MAT.gold);
        spacer.position.copy(q);
        spacer.quaternion.setFromUnitVectors(V(0, 0, 1), tangent.normalize());
        g.add(spacer);
      }
    }
    const c = onBust(0.075).getPoint(0.25);
    rosette(g, 0, c.y - 0.014, c.z + 0.007, 0.0135, { gem, inlay: MEENA_GREEN, petals: 10 });
    for (let i = -3; i <= 3; i++) dangle(g, i * 0.0032, c.y - 0.027 + Math.abs(i) * 0.001, c.z + 0.006, 0.011 - Math.abs(i) * 0.001, 0.0017, EMERALD_BEAD);
  } else if (style.kind === 'layered') {
    for (const u of [0.06, 0.44]) {
      const q = front(onBust(0.07), u, 0.006);
      rosette(g, q.x, q.y, q.z, 0.009, { gem, inlay: MEENA_BLUE, metal: MAT.gold });
    }
    const c = onBust(0.106, 0.003).getPoint(0.25);
    dangle(g, 0, c.y - 0.003, c.z + 0.003, 0.008, 0.0052);
    clasp(onBust(0.106));
  } else if (style.kind === 'mangalsutra') {
    const c = onBust(0.088).getPoint(0.25);
    if (style.pendant === 'solitaire') {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2;
        petal(g, c.x + Math.cos(a) * 0.0092, c.y - 0.012 + Math.sin(a) * 0.0092, c.z + 0.002, a, 0.0052, MAT.gold);
      }
      dangle(g, 0, c.y - 0.026, c.z + 0.005, 0.005, 0.0024);
    } else {
      for (const x of [-0.0065, 0.0065]) {
        beadedRing(g, x, c.y - 0.008, c.z + 0.0035, 0.0064, 0.0064, 18, 0.0008);
        beadedRing(g, x, c.y - 0.008, c.z + 0.0066, 0.0033, 0.0033, 10, 0.0007);
        g.add(at(ball(0.0013, MEENA_RED), x, c.y - 0.008, c.z + 0.0082));
        dangle(g, x, c.y - 0.015, c.z + 0.004, 0.004, 0.0017);
      }
    }
    for (const u of [0.18, 0.32]) { const q = front(onBust(0.088), u, 0.003); rosette(g, q.x, q.y, q.z, 0.0042, { gem: GEMS.ruby, petals: 6 }); }
    clasp(onBust(0.088));
  } else if (style.kind === 'pearls') {
    clasp(onBust(0.075));
    const c = onBust(0.075).getPoint(0.25);
    beadedRing(g, 0, c.y, c.z + 0.006, 0.0062, 0.0062, 14, 0.0008, MAT.whiteGold);
  } else if (style.kind === 'chain') {
    clasp(onBust(0.066));
  } else if (style.kind === 'pendant') {
    const c = onBust(0.058).getPoint(0.25);
    for (const a of [2.2, 0.94]) petal(g, Math.cos(a) * 0.004, c.y - 0.01, c.z + 0.006, a, 0.008, MAT.whiteGold);
    for (let i = 0; i < 18; i++) {
      const a = (i / 18) * Math.PI * 2;
      g.add(at(ball(0.00075, MAT.whiteGold), Math.cos(a) * 0.0152, c.y - 0.024 + Math.sin(a) * 0.0182, c.z + 0.006));
    }
    clasp(onBust(0.058));
  }
}

export function makeNecklace(style) {
  const g = baseNecklace(style);
  if (detail === 1) embellishNecklace(g, style);
  return g;
}

// ---- earrings (local origin is the post; the piece hangs below, facing +z) ----
function embellishEarring(ear, style, metal) {
  const gem = style.gem || GEMS.diamond;
  if (style.kind === 'studs') {
    beadedRing(ear, 0, -0.009, 0.0095, 0.0146, 0.0146, 30, 0.0009, metal);
  } else if (style.kind === 'jhumka') {
    rosette(ear, 0, -0.004, 0.0048, 0.0104, { gem, inlay: MEENA_GREEN, petals: 8 });
    for (let i = 0; i < 16; i++) {                        // enamel petals round the bell
      const a = (i / 16) * Math.PI * 2;
      const leaf = new THREE.Group();
      petal(leaf, 0, 0, 0, -Math.PI / 2, 0.0075, MAT.gold, i % 2 ? MEENA_RED : MEENA_GREEN);
      leaf.position.set(Math.sin(a) * 0.0145, -0.029, 0.012 + Math.cos(a) * 0.0145);
      leaf.rotation.y = a;
      ear.add(leaf);
    }
    dangle(ear, 0, -0.026, 0.012, 0.022, 0.0028);
    ropeRing(ear.add(new THREE.Group()).children.at(-1), 0.0168, 0, 0.00045, 34, MAT.gold, 150);
    ear.children.at(-1).position.set(0, -0.037, 0.012);
  } else if (style.kind === 'chandbali') {
    rosette(ear, 0, -0.003, 0.0048, 0.0108, { gem, inlay: MEENA_RED });
    for (let i = 0; i <= 6; i++) {
      const a = Math.PI * (1.08 + 0.84 * (i / 6));
      petal(ear, Math.cos(a) * 0.0195, -0.031 + Math.sin(a) * 0.0195, 0.006, a, 0.0068, MAT.gold, i % 2 ? MEENA_GREEN : MEENA_RED);
      dangle(ear, Math.cos(a) * 0.0255, -0.031 + Math.sin(a) * 0.0255, 0.008, 0.0035, 0.0018);
    }
  } else if (style.kind === 'kundan') {
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      petal(ear, Math.cos(a) * 0.0098, -0.025 + Math.sin(a) * 0.0138, 0.0045, a, 0.0056, MAT.gold, MEENA_GREEN);
    }
    rosette(ear, 0, -0.006, 0.0042, 0.0106, { gem: GEMS.diamond, petals: 8 });
  } else if (style.kind === 'hoop') {
    const wire = new THREE.Group();
    ropeRing(wire, 0.0165, 0, 0.0009, 26, metal, 170);
    wire.rotation.x = Math.PI / 2;
    wire.position.set(0, -0.019, style.gem ? 0.0035 : 0.0088);
    ear.add(wire);
    dangle(ear, 0, -0.037, 0.006, 0.004, 0.0028, style.gem ? GEMS.diamond : GEMS.pearl);
    rosette(ear, 0, 0.0005, 0.004, 0.0055, { gem, petals: 6, metal });
  } else if (style.kind === 'drops') {
    rosette(ear, 0, 0.001, 0.004, 0.0062, { gem, petals: 6, metal });
    let y = -0.008;
    for (let i = 0; i < 3; i++) {
      const size = 0.0058 + i * 0.0021;
      y -= i ? size * 1.9 : size * 0.4;
      beadedRing(ear, 0, y, 0.0092, size * (i === 2 ? 1.0 : 1.2), size * (i === 2 ? 1.4 : 1.2), 16 + i * 4, 0.00065, metal);
    }
  }
}

function makeEarring(style, metal) {
  const ear = baseEarring(style, metal);
  if (detail === 1) embellishEarring(ear, style, metal);
  return ear;
}

// ---- bracelets and bangles ----
function embellishBracelet(g, style) {
  const metal = metalFor(style.metal);
  if (style.kind === 'bangles') {
    const inlay = style.bead === 'ruby' ? MEENA_GREEN : MEENA_RED;
    for (let i = 0; i < 7; i++) {
      const y = 0.038 + i * 0.0085;
      if (i % 2) ropeRing(g, 0.0327, y, 0.00055, 46, MAT.gold);
      else for (let k = 0; k < 18; k++) {
        const a = (k / 18) * Math.PI * 2 + i * 0.12;
        const stud = makeBrilliant(0.0014, k % 2 ? GEMS.diamond : GEMS.ruby);
        stud.position.set(Math.cos(a) * 0.0326, y, Math.sin(a) * 0.0326);
        stud.quaternion.setFromUnitVectors(V(0, 1, 0), V(Math.cos(a), 0, Math.sin(a)));
        g.add(stud);
      }
    }
    for (let k = 0; k < 12; k++) {
      const a = (k / 12) * Math.PI * 2;
      g.add(at(ball(0.0015, inlay), Math.cos(a) * 0.0325, 0.0635, Math.sin(a) * 0.0325));
    }
  } else if (style.kind === 'kada') {
    for (let k = 0; k < 4; k++) {                          // four flowers round the kada
      const a = (k / 4) * Math.PI * 2 + Math.PI / 2;
      const flower = new THREE.Group();
      rosette(flower, 0, 0, 0, 0.0105, { gem: style.gem, inlay: k % 2 ? MEENA_RED : MEENA_GREEN, metal });
      flower.position.set(Math.cos(a) * 0.035, 0.072, Math.sin(a) * 0.035);
      flower.rotation.y = -a + Math.PI / 2;
      g.add(flower);
    }
  } else {
    const loop = new THREE.Group();
    loop.position.y = 0.075;
    loop.rotation.x = 0.26;
    const R = 0.031;
    if (style.kind === 'cuff') {
      for (let k = 0; k < 30; k++) {                       // an engraved vine along the cuff
        const a = (k / 30) * Math.PI * 2;
        const leaf = new THREE.Group();
        petal(leaf, 0, 0, 0, (k % 2 ? 0.7 : -0.7), 0.0062, MAT.gold);
        leaf.position.set(Math.cos(a) * (R + 0.0048), 0, Math.sin(a) * (R + 0.0048));
        leaf.rotation.y = -a + Math.PI / 2;
        if (Math.sin(a) > -0.82) loop.add(leaf);
      }
      for (const y of [-0.0046, 0.0046]) ropeRing(loop, R + 0.0026, y, 0.0005, 50, MAT.roseGold);
    } else if (style.kind === 'tennis') {
      for (let k = 0; k < 34; k++) {
        for (const side of [-1, 1]) {
          const a = ((k + 0.5) / 34) * Math.PI * 2;
          loop.add(at(ball(0.0009, MAT.whiteGold), Math.cos(a) * (R + 0.0036), side * 0.0022, Math.sin(a) * (R + 0.0036)));
        }
      }
    } else if (style.kind === 'charm') {
      for (let k = 0; k < 9; k++) {
        const a = ((k + 0.5) / 9) * Math.PI * 2;
        const x = Math.cos(a) * R, z = Math.sin(a) * R;
        if (k % 2) dangle(loop, x, -0.002, z, 0.008, 0.0022, k % 4 === 1 ? GEMS.pearl : RUBY_BEAD);
        else {
          const heart = new THREE.Group();
          petal(heart, 0, 0, 0, Math.PI / 2 - 0.55, 0.0075, metal, MEENA_RED);
          petal(heart, 0, 0, 0, Math.PI / 2 + 0.55, 0.0075, metal, MEENA_RED);
          heart.position.set(x, -0.012, z);
          heart.rotation.y = -a + Math.PI / 2;
          loop.add(heart);
        }
      }
    }
    g.add(loop);
  }
}

export function makeBracelet(style) {
  const g = baseBracelet(style);
  if (detail === 1) embellishBracelet(g, style);
  return g;
}

// ---- bridal pieces ----
function embellishAccessory(g, style) {
  const z = 0.008;
  if (style.kind === 'payal') {
    for (let k = 0; k < 14; k++) {                        // flower links with bell clusters
      const a = (k / 14) * Math.PI * 2;
      const flower = new THREE.Group();
      rosette(flower, 0, 0, 0, 0.0062, { gem: k % 2 ? GEMS.ruby : GEMS.emerald, inlay: k % 2 ? MEENA_GREEN : MEENA_RED, petals: 6, metal: MAT.whiteGold });
      flower.rotation.x = -Math.PI / 2;
      flower.position.set(Math.cos(a) * 0.048, 0.021, Math.sin(a) * 0.048 * 0.86);
      g.add(flower);
    }
    return;
  }
  const card = g.children.at(-1);                          // pieces are mounted on the card
  if (style.kind === 'tikka') {
    for (const side of [-1, 1]) {
      const curve = new THREE.QuadraticBezierCurve3(V(0, 0.048, z), V(side * 0.022, 0.03, z), V(side * 0.043, 0.04, z));
      for (let i = 1; i <= 11; i++) card.add(at(ball(0.0016, i % 3 ? MAT.gold : GEMS.pearl), ...curve.getPoint(i / 11).toArray()));
      dangle(card, side * 0.024, 0.033, z + 0.001, 0.006, 0.0021, RUBY_BEAD);
    }
    for (let i = 0; i < 14; i++) {
      const a = (i / 14) * Math.PI * 2;
      petal(card, Math.cos(a) * 0.0225, -0.017 + Math.sin(a) * 0.0258, z - 0.002, a, 0.0068, MAT.gold, i % 2 ? MEENA_GREEN : MEENA_RED);
    }
    rosette(card, 0, 0.012, z, 0.0062, { gem: GEMS.emerald, petals: 6 });
  } else {                                                 // nath
    for (let i = 1; i < 8; i++) {
      const a = Math.PI * (1.15 + i * 0.075);
      petal(card, -0.008 + Math.cos(a) * 0.029, -0.01 + Math.sin(a) * 0.029, z, a, 0.007, MAT.gold, i % 2 ? MEENA_GREEN : MEENA_RED);
      if (i % 2) dangle(card, -0.008 + Math.cos(a) * 0.035, -0.01 + Math.sin(a) * 0.035, z + 0.001, 0.003, 0.0018);
    }
    rosette(card, -0.022, 0.006, z + 0.001, 0.0082, { gem: GEMS.ruby, inlay: MEENA_GREEN });
    const rim = new THREE.Group();
    ropeRing(rim, 0.026, 0, 0.0006, 40, MAT.gold, 160);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(-0.008, -0.01, z - 0.0015);
    card.add(rim);
  }
}

export function makeAccessory(style) {
  const g = baseAccessory(style);
  if (detail === 1) embellishAccessory(g, style);
  return g;
}

// —— Ivory label plate with engraved name + price ———————————
export function makeLabel(product, width = 0.15) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#efe7d6';
  ctx.fillRect(0, 0, 1024, 256);
  ctx.strokeStyle = '#a9834f';
  ctx.lineWidth = 10;
  ctx.strokeRect(12, 12, 1000, 232);
  ctx.fillStyle = '#2b241b';
  ctx.textAlign = 'center';
  ctx.font = '600 88px Georgia, serif';
  ctx.fillText(product.name, 512, 112);
  ctx.fillStyle = '#7d5c2e';
  ctx.font = '400 72px Georgia, serif';
  ctx.fillText(money(product.price), 512, 204);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  const plate = new THREE.Mesh(
    new THREE.PlaneGeometry(width, width / 4),
    Object.assign(new THREE.MeshStandardMaterial({ map: tex, roughness: 0.6 }), { userData: { own: true } })
  );
  return plate;
}

// —— Single source of truth for every product's 3D model ———————
export const PRODUCT_STYLES = {
  'ring-solitaire': { type: 'ring', kind: 'solitaire', metal: 'yellow', gem: GEMS.diamond },
  'ring-sapphire': { type: 'ring', kind: 'halo', metal: 'white', gem: GEMS.sapphire },
  'ring-infinity': { type: 'ring', kind: 'paveband', metal: 'yellow', gem: GEMS.diamond, model: './models/rings/crossover.glb' },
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
  'ring-trilogy': { type: 'ring', kind: 'trilogy', metal: 'white', gem: GEMS.diamond },
  'ring-bloom': { type: 'ring', kind: 'cluster', metal: 'rose', gem: GEMS.morganite },
  'ring-polki': { type: 'ring', kind: 'kundan', metal: 'yellow', gem: GEMS.ruby },
  'ring-milgrain': { type: 'ring', kind: 'milgrain', metal: 'yellow' },
  'ring-ruby': { type: 'ring', kind: 'halo', metal: 'yellow', gem: GEMS.ruby },
  'ring-paveband': { type: 'ring', kind: 'paveband', metal: 'rose', gem: GEMS.diamond },
  'neck-lakshmi-haar': { type: 'necklace', kind: 'temple', metal: 'yellow', gem: GEMS.ruby,
    model: './models/necklaces/temple-haar.glb', lite: './models/necklaces/temple-haar-lite.glb', fit: { scale: 0.46, top: 0.19 } },
  'neck-vanki-choker': { type: 'necklace', kind: 'choker', metal: 'yellow', gem: GEMS.emerald,
    model: './models/necklaces/temple-choker.glb', lite: './models/necklaces/temple-choker-lite.glb', fit: { scale: 0.45, top: 0.188 } },
  'neck-choker': { type: 'necklace', kind: 'choker', metal: 'yellow', gem: GEMS.emerald },
  'neck-temple': { type: 'necklace', kind: 'temple', metal: 'yellow', gem: GEMS.ruby },
  'neck-ranihaar': { type: 'necklace', kind: 'ranihaar', metal: 'yellow', gem: GEMS.ruby },
  'neck-emerald': { type: 'necklace', kind: 'beads', metal: 'yellow', gem: GEMS.diamond },
  'neck-satlada': { type: 'necklace', kind: 'layered', gem: GEMS.sapphire },
  'neck-mangal': { type: 'necklace', kind: 'mangalsutra', metal: 'yellow' },
  'neck-mangal-solo': { type: 'necklace', kind: 'mangalsutra', pendant: 'solitaire', metal: 'yellow' },
  'ear-jhumka': { type: 'earring', kind: 'jhumka', metal: 'yellow', gem: GEMS.ruby },
  'ear-jhumka-emerald': { type: 'earring', kind: 'jhumka', metal: 'yellow', gem: GEMS.emerald },
  'ear-chandbali': { type: 'earring', kind: 'chandbali', metal: 'yellow', gem: GEMS.emerald },
  'ear-kundan': { type: 'earring', kind: 'kundan', metal: 'yellow', gem: GEMS.ruby },
  'ear-hoops': { type: 'earring', kind: 'hoop', metal: 'yellow' },
  'ear-bali': { type: 'earring', kind: 'hoop', metal: 'white', gem: GEMS.diamond },
  'brace-bangles': { type: 'bracelet', kind: 'bangles', metal: 'yellow' },
  'brace-ruby-bangles': { type: 'bracelet', kind: 'bangles', metal: 'yellow', bead: 'ruby' },
  'brace-kada': { type: 'bracelet', kind: 'kada', metal: 'yellow', gem: GEMS.emerald },
  'brace-kada-rose': { type: 'bracelet', kind: 'kada', metal: 'rose', gem: GEMS.sapphire },
  'brace-charm': { type: 'bracelet', kind: 'charm', metal: 'rose', gem: GEMS.morganite },
  'bridal-tikka': { type: 'accessory', kind: 'tikka', gem: GEMS.ruby },
  'bridal-nath': { type: 'accessory', kind: 'nath', gem: GEMS.emerald },
  'bridal-payal': { type: 'accessory', kind: 'payal' },
};

// Pieces added in the admin panel borrow the 3D shape of a built-in one (`look`),
// or bring their own .glb file (`model`).
const BUILTIN = { ...PRODUCT_STYLES };
const FIRST_LOOK = { Ring: 'ring-solitaire', Earrings: 'ear-studs', Bangles: 'brace-bangles', Bracelet: 'brace-tennis', Necklace: 'neck-chain', Mangalsutra: 'neck-mangal', Bridal: 'bridal-tikka' };
for (const p of PRODUCTS) {
  const base = BUILTIN[p.look] ?? BUILTIN[p.id] ?? BUILTIN[FIRST_LOOK[p.cat]];
  // the shop's own model keeps its light copy and fit; only a different file replaces them
  PRODUCT_STYLES[p.id] = p.model && p.model !== base.model
    ? { type: base.type, kind: base.kind, metal: base.metal, gem: base.gem, model: p.model, uploaded: true }
    : base;
}

// An uploaded model may be drawn in the wrong units or off centre: bring it to a
// believable size. Necklaces are fitted to the bust by drape() instead.
const WIDTH = { ring: 0.021, earring: 0.05, bracelet: 0.072, accessory: 0.06 };
function normalise(model, type) {
  const box = new THREE.Box3().setFromObject(model);
  const size = box.getSize(new THREE.Vector3()), widest = Math.max(size.x, size.y, size.z) || 1;
  const centre = box.getCenter(new THREE.Vector3());
  const scale = WIDTH[type] && (widest > WIDTH[type] * 2 || widest < WIDTH[type] / 2) ? WIDTH[type] / widest : 1;
  model.traverse((o) => {
    if (!o.isMesh) return;
    o.updateWorldMatrix(true, false);
    o.geometry.applyMatrix4(o.matrixWorld);
  });
  model.traverse((o) => { o.position.set(0, 0, 0); o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); });
  model.traverse((o) => { if (o.isMesh) o.geometry.translate(-centre.x, -centre.y, -centre.z).scale(scale, scale, scale); });
  return model;
}

// The .glb files the styles above ask for. The shop is built once the first set is
// in; a large full-detail file that has a light copy waits until somebody looks closely.
const WITH_MODEL = Object.values(PRODUCT_STYLES).filter((s) => s.model);
export const MODEL_FILES = WITH_MODEL.map((s) => s.lite ?? s.model);

// The full file of a piece, if it has not been fetched yet: resolves once it has.
export function fetchFull(id) {
  const s = PRODUCT_STYLES[id];
  return s?.lite && !modelReady(s.model) ? loadModels([s.model]) : null;
}

// Lay a flat necklace model onto the bust: shrink it to fit and bend it round the
// neck and chest. `top` is the height on the bust where its highest point sits.
function drape(model, { scale, top }) {
  const peak = new THREE.Box3().setFromObject(model).max.y;
  model.traverse((o) => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i) * scale;
      const y = top - (peak - p.getY(i)) * scale;
      const [w, d] = bustSection(y);
      const surface = d * chestSwell(y) * Math.sqrt(Math.max(0, 1 - (x / w) ** 2)) + 0.0026;
      p.setXYZ(i, x, y + BUST_LIFT, surface + p.getZ(i) * scale);
    }
    o.geometry.computeVertexNormals();
    o.geometry.computeBoundingSphere();
    o.geometry.computeBoundingBox();
  });
  return model;
}

// One mesh per material: a pearl strand is one draw call, not forty.
export function makeProductMesh(id) {
  return mergeGroup(shine(buildProduct(id)));
}

// Swap the fittings' brushed metal for the jeweller's polish.
export function shine(piece) {
  piece.traverse((o) => { if (JEWEL_METAL.has(o.material)) o.material = JEWEL_METAL.get(o.material); });
  return piece;
}

function buildProduct(id) {
  const s = PRODUCT_STYLES[id];
  if (!s) return new THREE.Group();
  const model = s.model && (copyModel(detail < 1 && s.lite ? s.lite : s.model) || (s.lite && copyModel(s.lite)));
  if (model && s.uploaded) normalise(model, s.type);
  if (model && s.type !== 'necklace') return new THREE.Group().add(model);
  if (model) {
    const wide = new THREE.Box3().setFromObject(model).getSize(new THREE.Vector3()).x || 1;
    const worn = drape(model, s.fit ?? { scale: 0.085 / wide, top: 0.188 });
    worn.scale.setScalar(1.5);
    return new THREE.Group().add(makeBust(1.5), worn);
  }
  if (s.type === 'ring') return makeRing(s);
  if (s.type === 'earring') return makeEarringDisplay(s);
  if (s.type === 'bracelet') return makeBracelet(s);
  if (s.type === 'accessory') return makeAccessory(s);
  const g = new THREE.Group();
  const neck = makeNecklace(s);
  neck.scale.setScalar(1.5);
  g.add(makeBust(1.5), neck);
  return g;
}
