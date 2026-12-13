import * as THREE from 'three';
import { MAT, GLASS, GEMS } from './materials.js';
import { makeRing, makeProductMesh, makeLabel } from './jewelry.js';

// —— Display island: white lacquer base + brass reveal + crystal glass + velvet tray ——
function makeIsland(w = 1.9, d = 0.95) {
  const g = new THREE.Group();
  const baseH = 0.86;
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, baseH - 0.04, d), MAT.lacquer);
  base.position.y = (baseH - 0.04) / 2;
  base.castShadow = true; base.receiveShadow = true;
  const reveal = new THREE.Mesh(new THREE.BoxGeometry(w - 0.03, 0.018, d - 0.03), MAT.brass);
  reveal.position.y = baseH - 0.032;
  const capTop = new THREE.Mesh(new THREE.BoxGeometry(w, 0.025, d), MAT.lacquer);
  capTop.position.y = baseH - 0.012;
  capTop.castShadow = true; capTop.receiveShadow = true;
  const kick = new THREE.Mesh(new THREE.BoxGeometry(w - 0.06, 0.05, d - 0.06), MAT.brass);
  kick.position.y = 0.025;
  const tray = new THREE.Mesh(new THREE.BoxGeometry(w - 0.16, 0.03, d - 0.16), MAT.velvet);
  tray.position.y = baseH + 0.015;
  tray.receiveShadow = true;
  const glassH = 0.42;
  const glassGeo = new THREE.BoxGeometry(w - 0.05, glassH, d - 0.05);
  const glass = new THREE.Mesh(glassGeo, GLASS);
  glass.position.y = baseH + 0.03 + glassH / 2;
  const edges = new THREE.LineSegments(
    new THREE.EdgesGeometry(glassGeo),
    new THREE.LineBasicMaterial({ color: 0xa9834f, transparent: true, opacity: 0.45 })
  );
  edges.position.copy(glass.position);
  g.add(base, reveal, capTop, kick, tray, glass, edges);
  return { group: g, topY: baseH + 0.03, w, d };
}

// —— Pedestal vitrine: travertine column + glass cylinder + illuminated brass cap ——
function makeVitrine() {
  const g = new THREE.Group();
  const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.04, 28), MAT.brass);
  plinth.position.y = 0.02;
  const col = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.23, 0.98, 28), MAT.stone);
  col.position.y = 0.51;
  col.castShadow = true; col.receiveShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.215, 0.008, 8, 40), MAT.brass);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = 1.0;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.19, 0.015, 28), MAT.lacquer);
  disc.position.y = 1.012;
  const glass = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.205, 0.52, 28, 1, true), GLASS);
  glass.position.y = 1.02 + 0.26;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.025, 28), MAT.brass);
  cap.position.y = 1.56;
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.12, 0.17, 28),
    new THREE.MeshBasicMaterial({ color: 0xfff0cf, side: THREE.DoubleSide })
  );
  halo.rotation.x = Math.PI / 2;
  halo.position.y = 1.546;
  g.add(plinth, col, rim, disc, glass, cap, halo);
  return { group: g, disc };
}

// —— Reception desk (south-east): fluted oak front + travertine top + brass lamp & props ——
function makeDesk() {
  const g = new THREE.Group();
  const counter = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.06, 0.62), MAT.stone);
  counter.position.y = 0.98;
  counter.castShadow = true; counter.receiveShadow = true;
  const body = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.92, 0.5), MAT.lacquer);
  body.position.y = 0.48;
  body.castShadow = true; body.receiveShadow = true;

  // Fluted oak front slats
  for (let i = -14; i <= 14; i++) {
    const slat = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.84, 0.024), MAT.oakPanel);
    slat.position.set(i * 0.054, 0.45, 0.256);
    slat.castShadow = true;
    g.add(slat);
  }

  const band = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.035, 0.52), MAT.brass);
  band.position.y = 0.91;

  // Sculpted brass mushroom desk lamp
  const lampBase = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.08, 0.02, 20), MAT.brass);
  lampBase.position.set(0.55, 1.02, 0.08);
  const lampStem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.24, 12), MAT.brass);
  lampStem.position.set(0.55, 1.14, 0.08);
  const lampDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.11, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.52),
    MAT.brass
  );
  lampDome.position.set(0.55, 1.24, 0.08);
  lampDome.castShadow = true;
  const lampGlow = new THREE.Mesh(
    new THREE.CircleGeometry(0.095, 16),
    new THREE.MeshBasicMaterial({ color: 0xffe8bd, side: THREE.DoubleSide })
  );
  lampGlow.rotation.x = Math.PI / 2;
  lampGlow.position.set(0.55, 1.235, 0.08);

  // Leather presentation pad & small ceramic vase
  const blotter = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.008, 0.28), MAT.velvetDark);
  blotter.position.set(-0.08, 1.014, 0.02);
  const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.045, 0.14, 16), MAT.lacquer);
  vase.position.set(-0.56, 1.08, 0.08);
  vase.castShadow = true;

  g.add(counter, body, band, lampBase, lampStem, lampDome, lampGlow, blotter, vase);
  return g;
}

// —— Curved Bouclé Loveseat Sofa (faces +Z) ——
function makeSofa() {
  const g = new THREE.Group();
  // Brass plinth frame + legs
  for (const [lx, lz] of [[-0.58, 0.28], [0.58, 0.28], [-0.58, -0.26], [0.58, -0.26]]) {
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.012, 0.18, 10), MAT.brass);
    leg.position.set(lx, 0.09, lz);
    leg.castShadow = true;
    g.add(leg);
  }
  const baseFrame = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.06, 0.68), MAT.brass);
  baseFrame.position.set(0, 0.2, 0);

  // Plush bouclé seat cushion
  const seat = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.18, 0.66), MAT.boucle);
  seat.position.set(0, 0.32, 0.02);
  seat.castShadow = true; seat.receiveShadow = true;

  // Curved wraparound bolster backrest & armrests
  const back = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.36, 0.16), MAT.boucle);
  back.position.set(0, 0.56, -0.26);
  back.castShadow = true; back.receiveShadow = true;

  for (const s of [-1, 1]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.28, 0.64), MAT.boucle);
    arm.position.set(s * 0.61, 0.52, -0.02);
    arm.castShadow = true;
    // Accent bolster pillow
    const pillow = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.24, 0.09), MAT.velvet);
    pillow.position.set(s * 0.44, 0.52, -0.1);
    pillow.rotation.set(-0.2, s * -0.35, s * 0.15);
    pillow.castShadow = true;
    g.add(arm, pillow);
  }

  g.add(baseFrame, seat, back);
  return g;
}

// —— Lounge chair (bouclé upholstery + brass pedestal) ——
function makeChair() {
  const g = new THREE.Group();
  const seat = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.28, 0.11, 24), MAT.boucle);
  seat.position.y = 0.42;
  const back = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.42, 24, 1, true, -Math.PI * 0.42, Math.PI * 0.84), MAT.boucle);
  back.position.y = 0.68;
  back.material.side = THREE.DoubleSide;
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, 0.38, 12), MAT.brass);
  leg.position.y = 0.19;
  const basePlate = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.015, 20), MAT.brass);
  basePlate.position.y = 0.008;
  seat.castShadow = back.castShadow = true;
  g.add(seat, back, leg, basePlate);
  return g;
}

// —— Small travertine lounge table with art books & vessel ——
function makeSideTable() {
  const g = new THREE.Group();
  const top = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.026, 28), MAT.stone);
  top.position.y = 0.5; top.castShadow = true; top.receiveShadow = true;
  const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.1, 0.49, 14), MAT.brass);
  leg.position.y = 0.245; leg.castShadow = true;

  // Stacked hardcover boutique lookbooks
  const book1 = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.024, 0.15), MAT.lacquer);
  book1.position.set(-0.04, 0.525, 0.03);
  book1.rotation.y = 0.25;
  book1.castShadow = true;
  const book2 = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.02, 0.14), MAT.velvet);
  book2.position.set(-0.04, 0.547, 0.03);
  book2.rotation.y = 0.12;
  book2.castShadow = true;

  // Sculpted brass/ceramic vessel
  const vessel = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.046, 0.11, 16), MAT.stone);
  vessel.position.set(0.1, 0.568, -0.05);
  vessel.castShadow = true;

  g.add(top, leg, book1, book2, vessel);
  return g;
}

// —— Slim Brass Lounge Floor Lamp ——
function makeFloorLamp() {
  const g = new THREE.Group();
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.15, 0.025, 20), MAT.stone);
  base.position.y = 0.0125;
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 1.55, 10), MAT.brass);
  pole.position.y = 0.78; pole.castShadow = true;
  const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.34, 8), MAT.brass);
  arm.position.set(0.12, 1.56, 0);
  arm.rotation.z = -1.15;
  const globe = new THREE.Mesh(
    new THREE.SphereGeometry(0.095, 18, 14),
    new THREE.MeshBasicMaterial({ color: 0xfff0d4 })
  );
  globe.position.set(0.26, 1.52, 0);
  g.add(base, pole, arm, globe);
  return g;
}

// —— Potted Indoor Olive Tree in Travertine Planter ——
function makePlanter(scale = 1) {
  const g = new THREE.Group();
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.18, 0.42, 20), MAT.stone);
  pot.position.y = 0.21;
  pot.castShadow = true; pot.receiveShadow = true;
  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.228, 0.012, 8, 28), MAT.brass);
  rim.rotation.x = Math.PI / 2; rim.position.y = 0.415;
  const soil = new THREE.Mesh(
    new THREE.CylinderGeometry(0.215, 0.215, 0.02, 18),
    new THREE.MeshStandardMaterial({ color: 0x3b2f24, roughness: 0.95 })
  );
  soil.position.y = 0.405;

  const barkMat = new THREE.MeshStandardMaterial({ color: 0x5c4734, roughness: 0.92 });
  const leafMat1 = new THREE.MeshStandardMaterial({ color: 0x566b4c, roughness: 0.85 });
  const leafMat2 = new THREE.MeshStandardMaterial({ color: 0x6a7e5c, roughness: 0.82 });

  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.042, 0.85, 10), barkMat);
  trunk.position.y = 0.8; trunk.rotation.z = 0.06; trunk.castShadow = true;
  g.add(pot, rim, soil, trunk);

  const branches = [
    { x: -0.1, y: 1.15, z: 0.06, rz: 0.45, rx: 0.2, len: 0.42, r: 0.24 },
    { x: 0.14, y: 1.24, z: -0.05, rz: -0.4, rx: -0.18, len: 0.45, r: 0.26 },
    { x: 0.02, y: 1.42, z: 0.04, rz: 0.1, rx: 0.15, len: 0.36, r: 0.28 },
  ];
  branches.forEach((b, idx) => {
    const br = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.02, b.len, 8), barkMat);
    br.position.set(b.x * 0.5, b.y - 0.12, b.z * 0.5);
    br.rotation.set(b.rx, 0, b.rz);
    br.castShadow = true;
    g.add(br);

    for (let k = 0; k < 4; k++) {
      const puff = new THREE.Mesh(
        new THREE.DodecahedronGeometry(b.r * (0.62 - k * 0.06), 1),
        (idx + k) % 2 === 0 ? leafMat1 : leafMat2
      );
      puff.position.set(
        b.x + Math.cos(k * 1.6) * 0.14,
        b.y + 0.14 + (k % 2) * 0.12,
        b.z + Math.sin(k * 1.6) * 0.14
      );
      puff.scale.set(1.1, 0.8, 1.0);
      puff.castShadow = true; puff.receiveShadow = true;
      g.add(puff);
    }
  });

  g.scale.setScalar(scale);
  return g;
}

// —— Build the whole floor plan; returns obstacles + clickable meshes ————
export function buildFurniture(scene, products) {
  const obstacles = [];
  const clickables = [];
  const spinners = [];
  const inspectPoints = {};
  const byId = Object.fromEntries(products.map((p) => [p.id, p]));

  const tag = (obj, id) => {
    obj.traverse((o) => { o.userData.productId = id; });
    clickables.push(obj);
  };
  const solid = (x, z, hx, hz) => obstacles.push({ minX: x - hx, maxX: x + hx, minZ: z - hz, maxZ: z + hz });
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  const hitProxy = (w, h, d, id) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), proxyMat);
    m.userData.productId = id;
    clickables.push(m);
    return m;
  };

  // — Island 1 (west): six rings on a velvet tray ——
  const isl1 = makeIsland();
  isl1.group.position.set(-3.1, 0, -0.6);
  scene.add(isl1.group);
  solid(-3.1, -0.6, 1.05, 0.58);
  const ringIds = [
    'ring-solitaire', 'ring-sapphire', 'ring-emerald',
    'ring-rose', 'ring-onyx', 'ring-eternity',
  ];
  ringIds.forEach((id, i) => {
    const ring = makeProductMesh(id);
    ring.scale.setScalar(2.5);
    ring.rotation.x = -0.22;
    const col = i % 3, row = Math.floor(i / 3);
    const x = -0.55 + col * 0.55, z = -0.18 + row * 0.36;
    ring.position.set(x, isl1.topY + 0.028, z);
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.035, 0.05), MAT.velvetDark);
    pad.position.set(x, isl1.topY + 0.017, z + 0.048);
    const label = makeLabel(byId[id], 0.14);
    label.position.set(x, isl1.topY + 0.02, z + 0.135);
    label.rotation.x = -0.5;
    tag(ring, id);
    tag(label, id);
    const proxy = hitProxy(0.24, 0.16, 0.24, id);
    proxy.position.set(x, isl1.topY + 0.07, z + 0.04);
    isl1.group.add(pad, ring, label, proxy);
    inspectPoints[id] = {
      target: new THREE.Vector3(-3.1 + x, isl1.topY + 0.035, -0.6 + z + 0.03),
      cam: new THREE.Vector3(-3.1 + x, isl1.topY + 0.34, -0.6 + z + 0.44),
    };
  });

  // — Island 2 (east): earrings + bracelets ——
  const isl2 = makeIsland();
  isl2.group.position.set(3.1, 0, -0.6);
  scene.add(isl2.group);
  solid(3.1, -0.6, 1.05, 0.58);
  const ear1 = makeProductMesh('ear-studs');
  const ear2 = makeProductMesh('ear-drops');
  const br1 = makeProductMesh('brace-tennis');
  const br2 = makeProductMesh('brace-cuff');
  ear1.scale.setScalar(1.7); ear2.scale.setScalar(1.7);
  br1.scale.setScalar(1.4); br2.scale.setScalar(1.4);
  const isl2Items = [
    { id: 'ear-studs', obj: ear1, x: -0.62, z: -0.05, h: 0.24, py: 0.1 },
    { id: 'ear-drops', obj: ear2, x: -0.21, z: -0.05, h: 0.24, py: 0.1 },
    { id: 'brace-tennis', obj: br1, x: 0.21, z: -0.05, h: 0.22, py: 0.09 },
    { id: 'brace-cuff', obj: br2, x: 0.62, z: -0.05, h: 0.22, py: 0.09 },
  ];
  for (const item of isl2Items) {
    item.obj.position.set(item.x, isl2.topY, item.z);
    tag(item.obj, item.id);
    const px = hitProxy(0.26, item.h, 0.28, item.id);
    px.position.set(item.x, isl2.topY + item.py, item.z + 0.04);
    const label = makeLabel(byId[item.id], 0.14);
    label.position.set(item.x, isl2.topY + 0.02, 0.28);
    label.rotation.x = -0.5;
    tag(label, item.id);
    isl2.group.add(item.obj, px, label);
    inspectPoints[item.id] = {
      target: new THREE.Vector3(3.1 + item.x, isl2.topY + 0.1, -0.6 + item.z),
      cam: new THREE.Vector3(3.1 + item.x, isl2.topY + 0.45, -0.6 + item.z + 0.72),
    };
  }

  // — East wall vitrines: three necklaces on slow-spinning busts ——
  const vitIds = ['neck-pearl', 'neck-chain', 'neck-sapphire'];
  vitIds.forEach((id, i) => {
    const vz = -3.4 + i * 3.0;
    const v = makeVitrine();
    v.group.position.set(8.2, 0, vz);
    scene.add(v.group);
    solid(8.2, vz, 0.34, 0.34);
    const holder = makeProductMesh(id);
    holder.scale.setScalar(1.35);
    holder.position.y = 0.02;
    v.disc.add(holder);
    spinners.push({ obj: holder, speed: 0.35 + i * 0.08, base: i * 2.1 });
    tag(holder, id);
    const proxy = hitProxy(0.4, 0.62, 0.4, id);
    proxy.position.y = 1.32;
    v.group.add(proxy);
    const label = makeLabel(byId[id], 0.16);
    label.position.set(0, 0.92, 0.246);
    label.rotation.x = -0.35;
    tag(label, id);
    v.group.add(label);
    inspectPoints[id] = {
      target: new THREE.Vector3(8.2, 1.24, vz),
      cam: new THREE.Vector3(7.45, 1.42, vz + 0.28),
    };
  });

  // — West wall open travertine pedestals: accent groupings ——
  const openPed = (x, z) => {
    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.23, 0.23, 0.035, 24), MAT.brass);
    plinth.position.set(x, 0.0175, z);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.22, 0.93, 24), MAT.stone);
    col.position.set(x, 0.485, z);
    col.castShadow = true; col.receiveShadow = true;
    const top = new THREE.Mesh(new THREE.CylinderGeometry(0.21, 0.21, 0.02, 24), MAT.lacquer);
    top.position.set(x, 0.96, z);
    scene.add(plinth, col, top);
    solid(x, z, 0.32, 0.32);
    return 0.97;
  };
  const y1 = openPed(-8.2, -2.6);
  const trio = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const r = makeRing({ kind: 'halo', metal: i === 1 ? 'rose' : 'yellow', gem: i === 1 ? GEMS.morganite : GEMS.diamond });
    r.scale.setScalar(1.5);
    r.position.set((i - 1) * 0.1, 0.055, 0);
    trio.add(r);
  }
  trio.position.set(-8.2, y1 + 0.02, -2.6);
  scene.add(trio);

  const y2 = openPed(-8.2, 2.6);
  const cuffStack = new THREE.Group();
  for (let i = 0; i < 3; i++) {
    const b = new THREE.Mesh(
      new THREE.TorusGeometry(0.05 - i * 0.006, 0.003, 10, 32, Math.PI * 1.5),
      i === 1 ? MAT.roseGold : MAT.gold
    );
    b.rotation.x = -0.28;
    b.position.y = 0.035 + i * 0.022;
    cuffStack.add(b);
  }
  cuffStack.position.set(-8.2, y2 + 0.02, 2.6);
  scene.add(cuffStack);

  // — Reception desk (south-east) ——
  const desk = makeDesk();
  desk.position.set(5.6, 0, 4.9);
  desk.rotation.y = Math.PI;
  scene.add(desk);
  solid(5.6, 4.9, 0.95, 0.42);

  // — Luxury Lounge Corner (south-west): bouclé sofa + chair + travertine table + brass floor lamp ——
  const sofa = makeSofa();
  sofa.position.set(-6.9, 0, 4.55);
  sofa.rotation.y = Math.atan2(1.0, -0.95);
  scene.add(sofa);
  solid(-6.9, 4.55, 0.72, 0.52);

  const ch1 = makeChair();
  ch1.position.set(-5.1, 0, 4.6);
  ch1.rotation.y = 0.7;
  const tbl = makeSideTable();
  tbl.position.set(-5.85, 0, 3.7);
  const lamp = makeFloorLamp();
  lamp.position.set(-7.85, 0, 5.15);
  scene.add(ch1, tbl, lamp);
  solid(-5.1, 4.6, 0.34, 0.34);
  solid(-5.85, 3.7, 0.28, 0.28);
  solid(-7.85, 5.15, 0.24, 0.24);

  // — Botanical Olive Trees in Travertine Planters (showroom corners) ——
  const plants = [
    [-8.7, -5.7, 1.05],
    [8.7, -5.7, 1.0],
    [-8.8, 5.6, 0.92],
  ];
  for (const [px, pz, sc] of plants) {
    const p = makePlanter(sc);
    p.position.set(px, 0, pz);
    scene.add(p);
    solid(px, pz, 0.32 * sc, 0.32 * sc);
  }

  return { obstacles, clickables, spinners, inspectPoints };
}
