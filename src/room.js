import * as THREE from 'three';
import { MAT } from './materials.js';
import { SHOP } from './content.js';
import { drawLogo } from './logo.js';
import { floorWear } from './fx/textures.js';
import { Q, QUALITY_NAME } from './fx/quality.js';

export const BOUNDS = { minX: -5.55, maxX: 5.55, minZ: -9.05, maxZ: 9.05 };
const DOOR_X = 0.75;
export const EYE = 1.62;

function artTexture(seed) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 340;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#f7f3ea';
  ctx.fillRect(0, 0, 256, 340);
  const r = mulberryFromSeed(seed);
  ctx.strokeStyle = 'rgba(169,131,79,.85)';
  for (let i = 0; i < 5; i++) {
    ctx.lineWidth = 1.5 + r() * 2;
    ctx.beginPath();
    ctx.arc(90 + r() * 76, 130 + r() * 80, 30 + r() * 70, r() * Math.PI, r() * Math.PI + Math.PI * (0.6 + r()));
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(169,131,79,.9)';
  ctx.beginPath();
  ctx.arc(128 + (r() - 0.5) * 60, 150 + (r() - 0.5) * 60, 4 + r() * 3, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function mulberryFromSeed(a) {
  return function () {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function wordTexture(word, { font = '500 96px Georgia, serif', color = '#3a332a' } = {}) {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 1024, 256);
  ctx.fillStyle = color;
  ctx.font = font;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const spaced = word.split('').join('  ');
  ctx.fillText(spaced, 512, 132);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 8;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Every aimed light in the shop: [aim x, y, z, lamp x, lamp z]. The visible fitting,
// the light itself and its beam are all built from this list, so nothing glows from nowhere.
const SPOT_TARGETS = [
  [-3.2, 0.95, 3.6, -2.3, 3.6], [-3.2, 0.95, -2.0, -2.3, -2.0], [1.0, 0.95, -6.3, 1.0, -5.3],
  [-5.9, 1.7, 0.4, -4.7, 0.4], [0.6, 1.7, -9.4, 0.6, -8.2], [5.8, 1.2, 1.9, 4.5, 1.9],
];
const CEILING = 3.6;
export const SPOTS = SPOT_TARGETS.map(([x, y, z, lx, lz]) => {
  const pivot = new THREE.Vector3(lx, CEILING - 0.15, lz);
  const to = new THREE.Vector3(x, y, z);
  const aim = to.clone().sub(pivot).normalize();
  return { pivot, aim, to, from: pivot.clone().addScaledVector(aim, 0.11) };   // from = mouth of the lamp
});

// Ceiling plate, stem and a lamp head turned towards what it lights.
function addSpotFitting(scene, { pivot, aim, from }) {
  const turn = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, -1, 0), aim);
  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.015, 24), MAT.brass);
  plate.position.set(pivot.x, CEILING - 0.008, pivot.z);
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.01, 0.13, 10), MAT.brass);
  stem.position.set(pivot.x, CEILING - 0.075, pivot.z);
  const head = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.075, 0.2, 24, 1, true), MAT.blackMetal);
  head.position.copy(pivot);
  head.quaternion.copy(turn);
  const back = new THREE.Mesh(new THREE.SphereGeometry(0.05, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), MAT.blackMetal);
  back.position.copy(pivot).addScaledVector(aim, -0.1);
  back.quaternion.copy(turn);
  const lens = new THREE.Mesh(new THREE.CircleGeometry(0.066, 24), MAT.glow);
  lens.position.copy(from).addScaledVector(aim, -0.012);
  lens.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), aim);
  scene.add(plate, stem, head, back, lens);
}

// The mark on a square sign.
function logoSign(size) {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  drawLogo(c.getContext('2d'), 0, 0, 512);
  const map = new THREE.CanvasTexture(c);
  map.anisotropy = 8;
  map.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map, transparent: true }));
}

export function buildRoom(scene) {
  const W = 12, D = 19, H = 3.6;

  // Polished grey marble floor, duller where customers walk
  MAT.floor.roughnessMap = floorWear();
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), MAT.floor);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  // Ceiling with subtle coffered recess border
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(W, D), MAT.ceiling);
  ceil.rotation.x = Math.PI / 2;
  ceil.position.y = H;
  scene.add(ceil);

  // Cove perimeter molding
  const coveMolds = [
    [0, -D / 2 + 0.14, W, 0.08],
    [0, D / 2 - 0.14, W, 0.08],
  ];
  for (const [x, z, len, d] of coveMolds) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(len, 0.08, d), MAT.lacquer);
    m.position.set(x, H - 0.04, z);
    scene.add(m);
  }
  for (const x of [-W / 2 + 0.14, W / 2 - 0.14]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, D), MAT.lacquer);
    m.position.set(x, H - 0.04, 0);
    scene.add(m);
  }

  // Walls (Venetian plaster PBR)
  const wallGeoSide = new THREE.BoxGeometry(0.15, H, D);
  const wallN = new THREE.Mesh(new THREE.BoxGeometry(W, H, 0.15), MAT.wall);
  wallN.position.set(0, H / 2, -D / 2);
  const piece = (from, to, h, y) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(to - from, h, 0.15), MAT.wall);
    m.position.set((from + to) / 2, y, D / 2);
    return m;
  };
  const wallS1 = piece(-W / 2, DOOR_X - 1.1, H, H / 2);
  const wallS2 = piece(DOOR_X + 1.1, W / 2, H, H / 2);
  const wallS3 = piece(DOOR_X - 1.1, DOOR_X + 1.1, H - 2.6, 2.6 + (H - 2.6) / 2);
  const wallW = new THREE.Mesh(wallGeoSide, MAT.wall);
  wallW.position.set(-W / 2, H / 2, 0);
  const wallE = new THREE.Mesh(wallGeoSide, MAT.wall);
  wallE.position.set(W / 2, H / 2, 0);
  for (const m of [wallN, wallS1, wallS2, wallS3, wallW, wallE]) {
    m.receiveShadow = true; scene.add(m);
  }

  // Architectural wall molding frames (gives Parisian boutique depth)
  const addWallMolding = (x, y, z, w, h, ry) => {
    const g = new THREE.Group();
    const t = 0.03;
    const top = new THREE.Mesh(new THREE.BoxGeometry(w, t, 0.025), MAT.lacquer);
    top.position.y = h / 2;
    const bot = top.clone(); bot.position.y = -h / 2;
    const left = new THREE.Mesh(new THREE.BoxGeometry(t, h, 0.025), MAT.lacquer);
    left.position.x = -w / 2;
    const right = left.clone(); right.position.x = w / 2;
    g.add(top, bot, left, right);
    g.position.set(x, y, z);
    g.rotation.y = ry;
    scene.add(g);
  };
  addWallMolding(W / 2 - 0.09, 1.45, -1.6, 2.6, 2.1, -Math.PI / 2);
  addWallMolding(W / 2 - 0.09, 1.45, 5.4, 2.6, 2.1, -Math.PI / 2);

  // Brass skirting
  for (const [x, z, len] of [[0, -D / 2 + 0.1, W], [0, D / 2 - 0.1, W]]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(len, 0.07, 0.012), MAT.brass);
    s.position.set(x, 0.035, z);
    scene.add(s);
  }
  for (const x of [-W / 2 + 0.1, W / 2 - 0.1]) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.07, D), MAT.brass);
    s.position.set(x, 0.035, 0);
    scene.add(s);
  }

  const box = (w, h, d, mat, x, y, z) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    mesh.position.set(x, y, z);
    scene.add(mesh);
    return mesh;
  };
  // West wall (the long arm): lit vertical niches behind the staff, a credenza and the brand panel
  const west = -W / 2 + 0.08;
  box(0.45, 0.85, 13.4, MAT.charcoal, west + 0.2, 0.425, 1.1);
  box(0.5, 0.05, 13.46, MAT.lacquer, west + 0.22, 0.875, 1.1);
  box(0.08, 3.3, 3.4, MAT.charcoal, west, 1.75, 6.0);
  for (const [word, y, w, h, font] of [
    [SHOP.name, 2.35, 3.0, 0.75, '500 110px Georgia, serif'],
    [SHOP.tagline.toUpperCase(), 1.92, 2.2, 0.3, '400 56px Georgia, serif'],
  ]) {
    const sign = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new THREE.MeshBasicMaterial({ map: wordTexture(word, { font, color: '#e3c27c' }), transparent: true })
    );
    sign.position.set(west + 0.05, y, 6.0);
    sign.rotation.y = Math.PI / 2;
    scene.add(sign);
  }

  const mark = logoSign(0.78);                 // above the name on the brand panel
  mark.position.set(-W / 2 + 0.135, 2.9, 6.0);
  mark.rotation.y = Math.PI / 2;
  const doorMark = logoSign(0.3);
  doorMark.position.set(DOOR_X, 3.4, D / 2 - 0.12);
  doorMark.rotation.y = Math.PI;
  scene.add(mark, doorMark);

  // Entrance: brass-framed glass double doors (south, centre)
  for (const s of [-1, 1]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.5, 0.08), MAT.brass);
    frame.position.set(DOOR_X + s * 1.12, 1.25, D / 2 - 0.06);
    scene.add(frame);
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(1.06, 2.44, 0.03),
      new THREE.MeshPhysicalMaterial({ color: 0xe6eff2, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false })
    );
    door.position.set(DOOR_X + s * 0.56, 1.24, D / 2 - 0.06);
    scene.add(door);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.5, 8), MAT.brass);
    bar.position.set(DOOR_X + s * 0.14, 1.15, D / 2 - 0.16);
    scene.add(bar);
  }
  const header = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.08, 0.08), MAT.brass);
  header.position.set(DOOR_X, 2.54, D / 2 - 0.06);
  scene.add(header);

  // Signage above the door (interior)
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 0.85),
    new THREE.MeshBasicMaterial({ map: wordTexture(SHOP.name, { font: '500 110px Georgia, serif' }), transparent: true })
  );
  sign.position.set(DOOR_X, 3.05, D / 2 - 0.12);
  sign.rotation.y = Math.PI;
  scene.add(sign);
  const signSub = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 0.22),
    new THREE.MeshBasicMaterial({ map: wordTexture(SHOP.tagline.toUpperCase(), { font: '300 52px Georgia, serif', color: '#8a6a3c' }), transparent: true })
  );
  signSub.position.set(DOOR_X, 2.62, D / 2 - 0.12);
  signSub.rotation.y = Math.PI;
  scene.add(signSub);

  // Ceiling: L-shaped gold coves that follow the counter, plus black spot heads
  for (const [xW, zN] of [[-1.9, -5.0], [-4.5, -7.6]]) {
    const zS = 8.4, xE = 5.4;
    box(0.12, 0.05, zS - zN, MAT.brass, xW, H - 0.03, (zN + zS) / 2);
    box(0.045, 0.02, zS - zN - 0.1, MAT.glow, xW, H - 0.065, (zN + zS) / 2);
    box(xE - xW, 0.05, 0.12, MAT.brass, (xW + xE) / 2, H - 0.03, zN);
    box(xE - xW - 0.1, 0.02, 0.045, MAT.glow, (xW + xE) / 2, H - 0.065, zN);
  }
  for (const spot of SPOTS) addSpotFitting(scene, spot);

  const lens = new THREE.CircleGeometry(0.085, 20);
  const downlightTrim = new THREE.TorusGeometry(0.098, 0.014, 8, 32);
  for (const x of [-5.2, -3.2, -0.6, 2.0, 4.6]) {
    for (let z = -8.4; z <= 8.4; z += 2.1) {
      const d = new THREE.Mesh(lens, MAT.glow);
      d.rotation.x = Math.PI / 2;
      d.position.set(x, H - 0.005, z);
      // a brass trim, so each one reads as a recessed fitting
      const trim = new THREE.Mesh(downlightTrim, MAT.brass);
      trim.rotation.x = Math.PI / 2;
      trim.position.set(x, H - 0.008, z);
      scene.add(d, trim);
    }
  }
  // Framed line-art panels
  const frameArt = (x, y, z, ry, seed) => {
    const fr = new THREE.Group();
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.95, 0.03), MAT.brass);
    frame.castShadow = true;
    const art = new THREE.Mesh(
      new THREE.PlaneGeometry(0.62, 0.85),
      new THREE.MeshStandardMaterial({ map: artTexture(seed), roughness: 0.9 })
    );
    art.position.z = 0.017;
    fr.add(frame, art);
    fr.position.set(x, y, z);
    fr.rotation.y = ry;
    scene.add(fr);
  };
  for (const [z, seed] of [[-1.6, 11], [5.4, 47]]) frameArt(W / 2 - 0.1, 2.0, z, -Math.PI / 2, seed);

  // —— Studio Lighting & Soft Shadows ——
  scene.add(new THREE.HemisphereLight(0xffffff, 0xcfcac3, 1.0));

  const sun = new THREE.DirectionalLight(0xfff4e2, 1.35);
  sun.position.set(1.2, 14, 2.0);          // nearly straight down, like ceiling light
  sun.target.position.set(0, 0, 0);
  sun.castShadow = true;
  sun.shadow.mapSize.set(Q.shadow, Q.shadow);
  sun.shadow.camera.left = -14; sun.shadow.camera.right = 14;
  sun.shadow.camera.top = 14; sun.shadow.camera.bottom = -14;
  sun.shadow.camera.far = 40;
  sun.shadow.bias = -0.00035;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);

  for (const { from, to } of QUALITY_NAME === 'low' ? [] : SPOTS) {
    const sp = new THREE.SpotLight(0xffe9c0, 10, 8.0, Math.PI / 6, 0.7, 1.5);
    sp.position.copy(from);
    sp.target.position.copy(to);
    scene.add(sp, sp.target);
  }
}
