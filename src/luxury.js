// The showpieces: crystal chandeliers, a rotating bridal set under glass,
// a brass floor medallion and fluted pilasters with sconces.
import * as THREE from 'three';
import { MAT, GLASS, GEMS } from './materials.js';
import { IVORY_LINEN, BUST_VELVET } from './jewelry.js';
import { dressedBust } from './displays.js';
import { mergeGroup } from './fx/merge.js';
import { mulberry32 } from './rng.js';

const H = 3.6;
const HERO = { x: 1.9, z: 0.4 };
const crystal = new THREE.MeshPhysicalMaterial({
  color: 0xffffff, metalness: 0.15, roughness: 0.02, envMapIntensity: 2.6,
  emissive: 0xfff1d6, emissiveIntensity: 0.32, flatShading: true,
});

const mesh = (geo, mat, x = 0, y = 0, z = 0) => {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  return m;
};
const lathe = (profile, segments = 64) => new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), segments);

// Tiers of gold hoops hung with crystal drops (all drops are one instanced mesh).
function chandelier(x, z, size) {
  const g = new THREE.Group();
  const rand = mulberry32(Math.round(size * 977 + z * 31));
  const tiers = [[0.78, 0.42, 34], [0.56, 0.56, 46], [0.34, 0.7, 38]];   // radius, drop below ceiling, strands
  const drops = [];
  for (const [r0, down, strands] of tiers) {
    const r = r0 * size, y = H - down * size;
    g.add(mesh(new THREE.TorusGeometry(r, 0.014 * size, 10, 96), MAT.gold, 0, y, 0).rotateX(Math.PI / 2));
    g.add(mesh(new THREE.TorusGeometry(r - 0.035 * size, 0.008 * size, 6, 96), MAT.glow, 0, y, 0).rotateX(Math.PI / 2));
    for (let i = 0; i < strands; i++) {
      const a = (i / strands) * Math.PI * 2;
      const beads = 3 + (i % 3) * 2;
      for (let k = 0; k < beads; k++) {
        drops.push({ x: Math.cos(a) * r, y: y - (0.03 + k * 0.043) * size, z: Math.sin(a) * r, s: (k === beads - 1 ? 0.02 : 0.011) * size, turn: rand() * 3 });
      }
    }
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2 + 0.4;
      const low = new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r);
      const high = new THREE.Vector3(Math.cos(a) * 0.07, H - 0.06, Math.sin(a) * 0.07);
      const rod = mesh(new THREE.CylinderGeometry(0.004, 0.004, low.distanceTo(high), 8), MAT.gold);
      rod.position.addVectors(low, high).multiplyScalar(0.5);
      rod.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), high.sub(low).normalize());
      g.add(rod);
    }
  }
  g.add(mesh(lathe([[0.001, -0.095], [0.035, -0.09], [0.11, -0.065], [0.15, -0.035], [0.155, -0.012], [0.001, -0.01]]), MAT.gold, 0, H, 0));
  const beadGeo = new THREE.OctahedronGeometry(1, 0);
  const inst = new THREE.InstancedMesh(beadGeo, crystal, drops.length);
  const dummy = new THREE.Object3D();
  drops.forEach((d, i) => {
    dummy.position.set(d.x, d.y, d.z);
    dummy.rotation.set(0, d.turn, 0);
    dummy.scale.set(d.s, d.s * 1.7, d.s);
    dummy.updateMatrix();
    inst.setMatrixAt(i, dummy.matrix);
  });
  mergeGroup(g);
  g.add(inst);
  g.position.set(x, 0, z);
  g.traverse((o) => { o.userData.noAO = true; });
  return g;
}

// Bridal set turning under a glass dome on a fluted marble column.
function heroVitrine(scene, obstacles, spinners) {
  const g = new THREE.Group();
  g.add(mesh(lathe([[0.001, 0], [0.42, 0], [0.42, 0.04], [0.36, 0.06], [0.001, 0.06]]), MAT.gold));
  const column = new THREE.CylinderGeometry(0.29, 0.31, 0.82, 144, 1);
  const p = column.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z);
    if (r < 0.1) continue;
    const k = 1 - 0.07 * Math.sqrt(Math.abs(Math.sin(Math.atan2(z, x) * 12)));   // flutes
    p.setXYZ(i, x * k, p.getY(i), z * k);
  }
  column.computeVertexNormals();
  g.add(mesh(column, MAT.counterTop, 0, 0.47, 0));
  g.add(mesh(lathe([[0.001, 0], [0.33, 0], [0.37, 0.03], [0.37, 0.07], [0.001, 0.075]]), MAT.gold, 0, 0.88, 0));
  g.add(mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.02, 64), MAT.velvetDark, 0, 0.965, 0));
  g.add(mesh(new THREE.TorusGeometry(0.335, 0.008, 8, 96), MAT.glow, 0, 0.968, 0).rotateX(Math.PI / 2));
  mergeGroup(g);

  const dome = new THREE.Group();
  dome.add(mesh(new THREE.CylinderGeometry(0.33, 0.33, 0.42, 64, 1, true), GLASS, 0, 1.19, 0));
  dome.add(mesh(new THREE.SphereGeometry(0.33, 64, 20, 0, Math.PI * 2, 0, Math.PI / 2), GLASS, 0, 1.4, 0));
  dome.add(mesh(new THREE.SphereGeometry(0.028, 24, 16), MAT.gold, 0, 1.755, 0));
  dome.add(mesh(new THREE.TorusGeometry(0.33, 0.005, 8, 96), MAT.gold, 0, 1.4, 0).rotateX(Math.PI / 2));

  const set = dressedBust(1.75, { kind: 'collar', gem: GEMS.emerald, metal: 'yellow' }, BUST_VELVET);
  set.position.y = 0.975;
  mergeGroup(set);
  spinners.push({ obj: set, speed: 0.35, base: 0.6 });
  g.add(dome, set);
  g.position.set(HERO.x, 0, HERO.z);
  scene.add(g);
  obstacles.push({ minX: HERO.x - 0.42, maxX: HERO.x + 0.42, minZ: HERO.z - 0.42, maxZ: HERO.z + 0.42 });
}

// Brass sunburst set into the marble around the hero vitrine.
function medallion(scene) {
  const g = new THREE.Group();
  const flat = (geo) => mesh(geo.rotateX(-Math.PI / 2), MAT.gold);
  for (const [a, b] of [[0.62, 0.65], [1.18, 1.2], [1.3, 1.36]]) g.add(flat(new THREE.RingGeometry(a, b, 96)));
  for (let i = 0; i < 24; i++) {
    const long = i % 2 === 0;
    const shape = new THREE.Shape([new THREE.Vector2(0.67, -0.03), new THREE.Vector2(long ? 1.17 : 0.95, 0), new THREE.Vector2(0.67, 0.03)]);
    const ray = flat(new THREE.ShapeGeometry(shape));
    ray.rotation.y = (i / 24) * Math.PI * 2;
    g.add(ray);
  }
  for (const m of g.children) { m.receiveShadow = true; m.userData.noAO = true; }
  g.position.set(HERO.x, 0.003, HERO.z);
  scene.add(mergeGroup(g));
}

// Soft pool of light on a surface near a lamp.
function washMaterial() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 2, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,214,150,0.75)');
  g.addColorStop(1, 'rgba(255,214,150,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 });
}

// Fluted pilaster with a gold base, capital and a two-way sconce (faces +z).
function pilaster() {
  const g = new THREE.Group();
  g.add(mesh(new THREE.BoxGeometry(0.34, 3.3, 0.04), MAT.charcoal, 0, 1.65, 0.02));
  for (let i = -3; i <= 3; i++) g.add(mesh(new THREE.CylinderGeometry(0.018, 0.018, 3.0, 8), MAT.stone, i * 0.043, 1.65, 0.04));
  for (const [y, h] of [[0.08, 0.16], [3.22, 0.1], [3.33, 0.04]]) g.add(mesh(new THREE.BoxGeometry(0.4, h, 0.09), MAT.gold, 0, y, 0.045));
  g.add(mesh(lathe([[0.001, 0], [0.035, 0], [0.075, 0.09], [0.07, 0.1]], 32), MAT.gold, 0, 2.02, 0.13));
  g.add(mesh(lathe([[0.07, -0.1], [0.075, -0.09], [0.035, 0], [0.001, 0]], 32), MAT.gold, 0, 1.98, 0.13));
  g.add(mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.1, 10), MAT.gold, 0, 2.0, 0.08).rotateX(Math.PI / 2));
  const wash = washMaterial();
  for (const y of [2.42, 1.58]) {
    const pool = mesh(new THREE.PlaneGeometry(0.75, 0.75), wash, 0, y, 0.062);
    pool.userData.noAO = true;
    g.add(pool);
  }
  for (const y of [2.115, 1.885]) g.add(mesh(new THREE.CircleGeometry(0.058, 24), MAT.glow, 0, y, 0.13).rotateX(y > 2 ? -Math.PI / 2 : Math.PI / 2));
  return g;
}

export function createLuxury(scene, obstacles, spinners) {
  heroVitrine(scene, obstacles, spinners);
  medallion(scene);
  scene.add(chandelier(HERO.x, HERO.z, 1.05), chandelier(0.6, -3.7, 0.72), chandelier(0.9, 5.2, 0.72));

  const g = new THREE.Group();
  const add = (x, z, ry) => {
    const p = pilaster();
    p.position.set(x, 0, z);
    p.rotation.y = ry;
    g.add(p);
  };
  for (const z of [-3.95, 0.12, 3.62, 7.02]) add(5.91, z, -Math.PI / 2);
  for (const x of [-2.6, -0.75, 2.25]) add(x, 9.41, Math.PI);
  g.updateMatrixWorld(true);
  scene.add(mergeGroup(g));
}
