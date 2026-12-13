import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { MAT, makeOakMaps } from './materials.js';
import { rand } from './rng.js';

export const BOUNDS = { minX: -9.55, maxX: 9.55, minZ: -6.55, maxZ: 6.55 };
export const EYE = 1.62;

function rugMaps() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 320;
  const ctx = c.getContext('2d');

  const b = document.createElement('canvas');
  b.width = 512; b.height = 320;
  const bCtx = b.getContext('2d');

  ctx.fillStyle = '#e7decb';
  ctx.fillRect(0, 0, 512, 320);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 320);

  // Subtle woven bouclé rug texture
  for (let y = 0; y < 320; y += 2) {
    for (let x = 0; x < 512; x += 3) {
      const shade = rand() > 0.5 ? 'rgba(255,252,244,0.18)' : 'rgba(182,168,142,0.18)';
      ctx.fillStyle = shade;
      ctx.fillRect(x, y, 2, 1);
      bCtx.fillStyle = rand() > 0.5 ? '#9f9f9f' : '#656565';
      bCtx.fillRect(x, y, 2, 1);
    }
  }

  ctx.strokeStyle = '#d0c09f';
  ctx.lineWidth = 12;
  ctx.strokeRect(14, 14, 484, 292);
  ctx.strokeStyle = '#b49b6c';
  ctx.lineWidth = 3;
  ctx.strokeRect(32, 32, 448, 256);

  const map = new THREE.CanvasTexture(c);
  map.anisotropy = 8;
  map.colorSpace = THREE.SRGBColorSpace;
  const bumpMap = new THREE.CanvasTexture(b);
  bumpMap.anisotropy = 4;
  return { map, bumpMap };
}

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

export function buildRoom(scene) {
  const W = 20, D = 14, H = 3.6;

  // PBR European Oak plank floor
  const oak = makeOakMaps(5, 4);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(W, D),
    new THREE.MeshStandardMaterial({
      map: oak.map,
      bumpMap: oak.bumpMap,
      bumpScale: 0.008,
      roughnessMap: oak.roughnessMap,
      roughness: 0.55,
      metalness: 0.04,
    })
  );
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
  const wallS1 = new THREE.Mesh(new THREE.BoxGeometry(6.6, H, 0.15), MAT.wall);
  wallS1.position.set(-6.7, H / 2, D / 2);
  const wallS2 = wallS1.clone();
  wallS2.position.x = 6.7;
  const wallS3 = new THREE.Mesh(new THREE.BoxGeometry(2.2, H - 2.6, 0.15), MAT.wall);
  wallS3.position.set(0, 2.6 + (H - 2.6) / 2, D / 2);
  const wallW = new THREE.Mesh(wallGeoSide, MAT.wall);
  wallW.position.set(-W / 2, H / 2, 0);
  const wallE = new THREE.Mesh(wallGeoSide, MAT.wall);
  wallE.position.set(W / 2, H / 2, 0);
  for (const m of [wallN, wallS1, wallS2, wallS3, wallW, wallE]) {
    m.receiveShadow = true; m.castShadow = true; scene.add(m);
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
  addWallMolding(-9.91, 1.45, -4.6, 2.2, 2.1, Math.PI / 2);
  addWallMolding(-9.91, 1.45, 4.2, 2.2, 2.1, Math.PI / 2);
  addWallMolding(9.91, 1.45, -3.4, 2.2, 2.1, -Math.PI / 2);
  addWallMolding(9.91, 1.45, -0.4, 2.2, 2.1, -Math.PI / 2);
  addWallMolding(9.91, 1.45, 2.6, 2.2, 2.1, -Math.PI / 2);
  addWallMolding(-7.4, 1.45, 6.91, 2.2, 2.1, Math.PI);
  addWallMolding(7.4, 1.45, 6.91, 2.2, 2.1, Math.PI);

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

  // Hero North Feature Wall: fluted oak centerpiece + brass frame + backlit branding below ribbon window
  const featGroup = new THREE.Group();
  featGroup.position.set(0, 1.18, -D / 2 + 0.11);
  const oakBack = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.15, 0.05), MAT.oakPanel);
  oakBack.receiveShadow = true; oakBack.castShadow = true;
  featGroup.add(oakBack);
  for (let i = -24; i <= 24; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.038, 2.1, 0.025), MAT.oakPanel);
    slat.position.set(i * 0.1, 0, 0.03);
    slat.castShadow = true; slat.receiveShadow = true;
    featGroup.add(slat);
  }
  const brassPlaque = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.68, 0.02), MAT.lacquer);
  brassPlaque.position.set(0, 0.12, 0.048);
  const plaqueRim = new THREE.Mesh(new THREE.BoxGeometry(2.66, 0.74, 0.014), MAT.brass);
  plaqueRim.position.set(0, 0.12, 0.044);
  const northSign = new THREE.Mesh(
    new THREE.PlaneGeometry(2.4, 0.56),
    new THREE.MeshBasicMaterial({ map: wordTexture('AURELIA', { font: '500 108px Georgia, serif', color: '#2b241c' }), transparent: true })
  );
  northSign.position.set(0, 0.17, 0.06);
  const northSub = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 0.18),
    new THREE.MeshBasicMaterial({ map: wordTexture('HAUTE JOAILLERIE', { font: '400 44px Georgia, serif', color: '#8a6a3c' }), transparent: true })
  );
  northSub.position.set(0, -0.05, 0.06);
  const coveStrip = new THREE.Mesh(
    new THREE.PlaneGeometry(5.1, 0.04),
    new THREE.MeshBasicMaterial({ color: 0xffecc9 })
  );
  coveStrip.position.set(0, 1.1, 0.035);
  featGroup.add(plaqueRim, brassPlaque, northSign, northSub, coveStrip);
  scene.add(featGroup);

  // Ribbon window (north, high) — frosted daylight band
  const winFrame = new THREE.Mesh(new THREE.BoxGeometry(11, 0.95, 0.1), MAT.lacquer);
  winFrame.position.set(0, 2.85, -D / 2 + 0.02);
  const winGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(10.7, 0.72),
    new THREE.MeshBasicMaterial({ color: 0xfff6e2 })
  );
  winGlow.position.set(0, 2.85, -D / 2 + 0.08);
  scene.add(winFrame, winGlow);
  for (let i = -2; i <= 2; i++) {
    const mull = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.8, 0.12), MAT.lacquer);
    mull.position.set(i * 2.14, 2.85, -D / 2 + 0.03);
    scene.add(mull);
  }

  // Entrance: brass-framed glass double doors (south, centre)
  for (const s of [-1, 1]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.5, 0.08), MAT.brass);
    frame.position.set(s * 1.12, 1.25, D / 2 - 0.06);
    scene.add(frame);
    const door = new THREE.Mesh(
      new THREE.BoxGeometry(1.06, 2.44, 0.03),
      new THREE.MeshPhysicalMaterial({ color: 0xe6eff2, roughness: 0.03, metalness: 0, transparent: true, opacity: 0.22, depthWrite: false })
    );
    door.position.set(s * 0.56, 1.24, D / 2 - 0.06);
    scene.add(door);
    const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 1.5, 8), MAT.brass);
    bar.position.set(s * 0.14, 1.15, D / 2 - 0.16);
    scene.add(bar);
  }
  const header = new THREE.Mesh(new THREE.BoxGeometry(2.34, 0.08, 0.08), MAT.brass);
  header.position.set(0, 2.54, D / 2 - 0.06);
  scene.add(header);

  // Signage above the door (interior)
  const sign = new THREE.Mesh(
    new THREE.PlaneGeometry(3.4, 0.85),
    new THREE.MeshBasicMaterial({ map: wordTexture('AURELIA', { font: '500 110px Georgia, serif' }), transparent: true })
  );
  sign.position.set(0, 3.05, D / 2 - 0.12);
  sign.rotation.y = Math.PI;
  scene.add(sign);
  const signSub = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 0.22),
    new THREE.MeshBasicMaterial({ map: wordTexture('FINE JEWELRY', { font: '300 52px Georgia, serif', color: '#8a6a3c' }), transparent: true })
  );
  signSub.position.set(0, 2.62, D / 2 - 0.12);
  signSub.rotation.y = Math.PI;
  scene.add(signSub);

  // Tall mirrors leaning on the west wall with REAL-TIME planar reflections
  for (const z of [-0.4, 1.4]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.3, 0.72), MAT.brass);
    frame.position.set(-W / 2 + 0.19, 1.16, z);
    frame.rotation.z = 0.03;
    frame.castShadow = true;
    const mirror = new Reflector(new THREE.PlaneGeometry(0.62, 2.14), {
      clipBias: 0.003,
      textureWidth: 512,
      textureHeight: 1024,
      color: 0xd6dcde,
    });
    mirror.position.set(-W / 2 + 0.22, 1.17, z);
    mirror.rotation.y = Math.PI / 2;
    mirror.rotation.z = 0.03;
    scene.add(frame, mirror);
  }

  // Ceiling light tracks: brass rails with warm spotlight heads
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffe7bd });
  for (const x of [-3.1, 3.1]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.04, 4.4), MAT.brass);
    rail.position.set(x, H - 0.03, -0.6);
    scene.add(rail);
    for (let i = 0; i < 4; i++) {
      const head = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.09, 12), MAT.brass);
      head.position.set(x, H - 0.09, -2.3 + i * 1.15);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.035, 12), glowMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(x, H - 0.14, -2.3 + i * 1.15);
      scene.add(head, lens);
    }
  }

  // Centre woven bouclé rug under display islands
  const rug = rugMaps();
  const rugMesh = new THREE.Mesh(
    new THREE.BoxGeometry(9.6, 0.014, 4.8),
    new THREE.MeshStandardMaterial({ map: rug.map, bumpMap: rug.bumpMap, bumpScale: 0.008, roughness: 0.96 })
  );
  rugMesh.position.set(0, 0.007, -0.3);
  rugMesh.receiveShadow = true;
  scene.add(rugMesh);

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
  frameArt(-9.9, 2.0, -4.6, Math.PI / 2, 11);
  frameArt(-9.9, 2.0, 4.2, Math.PI / 2, 47);
  frameArt(-7.4, 2.0, 6.9, Math.PI, 23);
  frameArt(7.4, 2.0, 6.9, Math.PI, 88);

  // —— Studio Lighting & Soft Shadows ——
  scene.add(new THREE.HemisphereLight(0xfff8ec, 0xc4b59b, 0.82));

  const sun = new THREE.DirectionalLight(0xfff0d4, 2.35);
  sun.position.set(2.5, 5.6, -8.8);
  sun.target.position.set(0, 0, 1.8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -12; sun.shadow.camera.right = 12;
  sun.shadow.camera.top = 12; sun.shadow.camera.bottom = -12;
  sun.shadow.camera.far = 30;
  sun.shadow.bias = -0.00035;
  sun.shadow.radius = 3;
  scene.add(sun, sun.target);

  const spotTargets = [
    [-3.1, 0.95, -0.6], [3.1, 0.95, -0.6],
    [8.2, 1.2, -3.4], [8.2, 1.2, -0.4], [8.2, 1.2, 2.6],
    [0, 1.4, -6.5],
  ];
  for (const [x, y, z] of spotTargets) {
    const sp = new THREE.SpotLight(0xffe9c0, 12, 8.0, Math.PI / 5.5, 0.65, 1.5);
    sp.position.set(x, H - 0.12, z + (z < -5 ? 1.2 : 0));
    sp.target.position.set(x, y, z);
    scene.add(sp, sp.target);
  }
}
