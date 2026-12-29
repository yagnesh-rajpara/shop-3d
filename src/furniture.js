import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { MAT, GLASS } from './materials.js';
import { oliveTree } from './fx/fractalTree.js';
import { valueNoise } from './fx/noise.js';
import { Q } from './fx/quality.js';
import { mergeGroup } from './fx/merge.js';
import { makeProductMesh, makeLabel, atDistance } from './jewelry.js';
import { detailOnDemand } from './fx/detail.js';
import { zoneOf, COUNTER_ROOM } from './products.js';
import { COUNTER, ARMS, SECTIONS, SEATS, SOFAS, toWorld } from './layout.js';

const lathe = (profile, segments = 48) => new THREE.LatheGeometry(profile.map(([x, y]) => new THREE.Vector2(x, y)), segments);

// —— Long service counter: fluted charcoal front, veined marble top, gold inlay, light lines ——
function makeCounter({ x, z, ry, length: w }) {
  const g = new THREE.Group();
  const { depth, height } = COUNTER;
  const add = (bw, bh, bd, mat, px, py, pz = 0) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
    mesh.position.set(px, py, pz);
    mesh.castShadow = true; mesh.receiveShadow = true;
    g.add(mesh);
  };
  const front = depth / 2 - 0.047;
  add(w, height - 0.06, depth - 0.1, MAT.charcoal, 0, (height - 0.06) / 2);
  add(w + 0.08, 0.045, depth, MAT.counterTop, 0, height - 0.0225);
  add(w + 0.09, 0.012, depth + 0.012, MAT.gold, 0, height - 0.051);
  add(w - 0.04, 0.012, 0.012, MAT.glow, 0, height - 0.07, front + 0.012);   // light under the lip
  add(w - 0.04, 0.01, 0.012, MAT.glow, 0, 0.074, front + 0.012);            // and along the plinth
  add(w + 0.02, 0.05, 0.02, MAT.gold, 0, 0.025, front + 0.025);
  add(w + 0.02, 0.016, 0.02, MAT.gold, 0, 0.705, front + 0.026);
  const bays = Math.round(w / 1.4);
  for (let i = 0; i <= bays; i++) {
    const px = -w / 2 + 0.02 + (i / bays) * (w - 0.04);
    add(0.03, height - 0.14, 0.014, MAT.gold, px, (height - 0.06) / 2, front + 0.036);
  }
  g.position.set(x, 0, z);
  g.rotation.y = ry;
  return mergeGroup(g);
}

// —— Glass showcase on the counter: velvet bed, gold frame and posts, hidden light ——
function makeShowcase(w, d, h) {
  const g = new THREE.Group();
  const add = (bw, bh, bd, mat, px, py, pz) => {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
    mesh.position.set(px, py, pz);
    mesh.receiveShadow = true;
    g.add(mesh);
  };
  add(w, 0.018, d, MAT.velvet, 0, 0.009, 0);
  for (const s of [-1, 1]) {
    add(w + 0.016, 0.022, 0.012, MAT.gold, 0, 0.011, s * (d / 2 + 0.002));
    add(0.012, 0.022, d + 0.016, MAT.gold, s * (w / 2 + 0.002), 0.011, 0);
    add(w, 0.008, 0.008, MAT.gold, 0, 0.02 + h, s * d / 2);
    add(0.008, 0.008, d, MAT.gold, s * w / 2, 0.02 + h, 0);
    for (const t of [-1, 1]) add(0.008, h, 0.008, MAT.gold, s * w / 2, 0.02 + h / 2, t * d / 2);
  }
  add(w - 0.06, 0.004, 0.008, MAT.glow, 0, 0.02 + h - 0.007, -d / 2 + 0.008);
  const glass = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), GLASS);
  glass.position.y = 0.02 + h / 2;
  g.add(glass);
  return mergeGroup(g);
}

// One continuous padded band curving round the sitter, extruded from its outline seen from above.
function curvedBack() {
  const inner = 0.228, outer = 0.285, mid = (inner + outer) / 2, cap = (outer - inner) / 2;
  const half = Math.PI * 0.56, back = -Math.PI / 2;          // shape -y becomes the chair's +z
  const from = back - half, to = back + half;
  const shape = new THREE.Shape();
  shape.absarc(0, 0, outer, from, to, false);
  shape.absarc(Math.cos(to) * mid, Math.sin(to) * mid, cap, to, to + Math.PI, false);
  shape.absarc(0, 0, inner, to, from, true);
  shape.absarc(Math.cos(from) * mid, Math.sin(from) * mid, cap, from + Math.PI, from + Math.PI * 2, false);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.13, curveSegments: 40, bevelEnabled: true, bevelThickness: 0.028, bevelSize: 0.022, bevelSegments: 5,
  });
  geo.rotateX(-Math.PI / 2);
  // smooth the facets the extrusion leaves behind, so it reads as upholstery
  geo.deleteAttribute('normal');
  geo.deleteAttribute('uv');
  const soft = mergeVertices(geo, 1e-4);
  soft.computeVertexNormals();
  const count = soft.attributes.position.count, coords = new Float32Array(count * 2), pos = soft.attributes.position;
  for (let i = 0; i < count; i++) coords.set([Math.atan2(pos.getX(i), pos.getZ(i)) * 0.26, pos.getY(i)], i * 2);
  soft.setAttribute('uv', new THREE.BufferAttribute(coords, 2));
  return soft;
}

// —— Counter chair: round cushioned seat, curved padded back on black posts, gold feet ——
function makeCounterChair() {
  const g = new THREE.Group();
  const part = (geo, mat, x, y, z) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    g.add(mesh);
    return mesh;
  };
  const rod = (from, to, radius, mat) => {
    const dir = new THREE.Vector3().subVectors(to, from);
    const mesh = part(new THREE.CylinderGeometry(radius, radius, dir.length(), 16), mat, 0, 0, 0);
    mesh.position.addVectors(from, to).multiplyScalar(0.5);
    mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  };
  const V = (x, y, z) => new THREE.Vector3(x, y, z);

  // seat: a plump cushion on a dark base ring with a gold bead
  part(lathe([[0.001, 0], [0.21, 0], [0.245, 0.008], [0.25, 0.03], [0.001, 0.032]]), MAT.blackMetal, 0, 0.5, 0);
  part(lathe([[0.001, 0], [0.235, 0], [0.262, 0.02], [0.266, 0.05], [0.248, 0.082], [0.19, 0.098], [0.001, 0.104]]), MAT.boucle, 0, 0.53, 0);
  part(new THREE.TorusGeometry(0.253, 0.006, 10, 64), MAT.gold, 0, 0.53, 0).rotation.x = Math.PI / 2;

  // back: the padded band, with a gap above the seat
  part(curvedBack(), MAT.boucle, 0, 0.745, 0);

  // legs; the rear pair runs on up into the back, with a third post behind the spine
  for (const side of [-1, 1]) {
    rod(V(side * 0.215, 0.045, -0.19), V(side * 0.17, 0.52, -0.15), 0.017, MAT.blackMetal);
    rod(V(side * 0.245, 0.045, 0.205), V(side * 0.215, 0.52, 0.14), 0.017, MAT.blackMetal);
    rod(V(side * 0.215, 0.52, 0.14), V(side * 0.228, 0.77, 0.12), 0.016, MAT.blackMetal);
    for (const [x, z] of [[0.217, -0.193], [0.248, 0.21]]) {
      part(new THREE.CylinderGeometry(0.018, 0.013, 0.07, 16), MAT.gold, side * x, 0.035, z);
    }
  }
  rod(V(0, 0.52, 0.22), V(0, 0.77, 0.255), 0.016, MAT.blackMetal);
  part(new THREE.TorusGeometry(0.24, 0.008, 10, 64), MAT.gold, 0, 0.2, 0.01).rotation.x = Math.PI / 2;
  return mergeGroup(g);
}

// Rounded cushion whose surface is displaced a little by noise, so upholstery is not dead flat.
function cushion(w, h, d) {
  const geo = new RoundedBoxGeometry(w, h, d, 4, Math.min(w, h, d) * 0.3);
  if (!Q.displacement) return geo;
  const p = geo.attributes.position, n = geo.attributes.normal;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = (valueNoise((x + y * 0.7) * 0.9 + 0.5, (z + y * 0.4) * 0.9 + 0.5, 9, 5) - 0.5) * 0.016;
    p.setXYZ(i, x + n.getX(i) * k, y + n.getY(i) * k, z + n.getZ(i) * k);
  }
  return geo;
}

// —— Channel-tufted sofa of any width (faces +Z) on a gold plinth ——
function makeSofa(width = 2.4) {
  const g = new THREE.Group();
  const put = (geo, mat, x, y, z) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true; mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  };
  put(new RoundedBoxGeometry(width - 0.08, 0.05, 0.74, 2, 0.02), MAT.gold, 0, 0.1, 0);
  put(cushion(width, 0.2, 0.82), MAT.boucle, 0, 0.24, 0);
  const inner = width - 0.34;
  const seats = Math.max(2, Math.round(width / 0.9));
  for (let i = 0; i < seats; i++) {
    const sw = inner / seats;
    put(cushion(sw - 0.012, 0.15, 0.62), MAT.boucle, -inner / 2 + sw * (i + 0.5), 0.4, 0.07);
  }
  const channels = Math.round(inner / 0.17);
  for (let i = 0; i < channels; i++) {
    const cw = inner / channels;
    const roll = put(new THREE.CapsuleGeometry(cw * 0.52, 0.34, 6, 14), MAT.boucle, -inner / 2 + cw * (i + 0.5), 0.6, -0.29);
    roll.rotation.x = -0.09;
  }
  for (const s of [-1, 1]) {
    put(cushion(0.17, 0.3, 0.8), MAT.boucle, s * (width / 2 - 0.085), 0.42, 0);
    put(new THREE.CapsuleGeometry(0.098, 0.62, 8, 18), MAT.boucle, s * (width / 2 - 0.085), 0.6, 0).rotation.x = Math.PI / 2;
    const pillow = put(cushion(0.34, 0.3, 0.1), MAT.velvet, s * (width / 2 - 0.39), 0.64, -0.13);
    pillow.rotation.set(-0.2, s * -0.32, s * 0.12);
    for (const z of [-0.32, 0.32]) put(new THREE.CylinderGeometry(0.03, 0.018, 0.08, 14), MAT.gold, s * (width / 2 - 0.12), 0.04, z);
  }
  return mergeGroup(g);
}

// —— Marble-topped drum table on a fluted gold base ——
function makeSideTable() {
  const g = new THREE.Group();
  const put = (geo, mat, x, y, z) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true; mesh.receiveShadow = true;
    g.add(mesh);
    return mesh;
  };
  put(lathe([[0.001, 0], [0.285, 0], [0.29, 0.012], [0.285, 0.028], [0.001, 0.03]]), MAT.counterTop, 0, 0.47, 0);
  put(new THREE.TorusGeometry(0.288, 0.006, 8, 64), MAT.gold, 0, 0.47, 0).rotation.x = Math.PI / 2;
  put(lathe([[0.001, 0], [0.17, 0], [0.17, 0.014], [0.09, 0.03], [0.07, 0.25], [0.11, 0.455], [0.001, 0.47]]), MAT.blackMetal, 0, 0, 0);
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2;
    const rod = put(new THREE.CylinderGeometry(0.007, 0.007, 0.43, 8), MAT.gold, Math.cos(a) * 0.105, 0.245, Math.sin(a) * 0.105);
    rod.rotation.set(Math.sin(a) * 0.09, 0, -Math.cos(a) * 0.09);
  }
  const book = (w, h, d, mat, y, turn) => { put(new THREE.BoxGeometry(w, h, d), mat, -0.06, y, 0.04).rotation.y = turn; };
  book(0.2, 0.022, 0.15, MAT.lacquer, 0.511, 0.25);
  book(0.18, 0.02, 0.14, MAT.velvet, 0.532, 0.12);
  put(lathe([[0.001, 0], [0.03, 0], [0.05, 0.05], [0.022, 0.11], [0.03, 0.135]]), MAT.gold, 0.11, 0.5, -0.06);
  return mergeGroup(g);
}

// —— Arched brass floor lamp; light falls from inside the shade onto the floor ——
function makeFloorLamp() {
  const g = new THREE.Group();
  const put = (geo, mat, x, y, z) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    g.add(mesh);
    return mesh;
  };
  put(lathe([[0.001, 0], [0.17, 0], [0.17, 0.03], [0.05, 0.05], [0.001, 0.055]]), MAT.counterTop, 0, 0, 0);
  const arc = new THREE.CatmullRomCurve3([
    [0, 0.04], [0, 0.9], [0.03, 1.55], [0.2, 1.86], [0.44, 1.87], [0.58, 1.72],
  ].map(([x, y]) => new THREE.Vector3(x, y, 0)));
  put(new THREE.TubeGeometry(arc, 64, 0.016, 12), MAT.brass, 0, 0, 0);
  const shade = put(new THREE.SphereGeometry(0.17, 40, 16, 0, Math.PI * 2, 0, Math.PI / 2), MAT.brass, 0.58, 1.56, 0);
  shade.material = MAT.brass.clone();
  shade.material.side = THREE.DoubleSide;
  put(new THREE.TorusGeometry(0.17, 0.008, 8, 48), MAT.brass, 0.58, 1.56, 0).rotation.x = Math.PI / 2;
  put(new THREE.SphereGeometry(0.022, 16, 10), MAT.brass, 0.58, 1.735, 0);
  const bulb = put(new THREE.CircleGeometry(0.13, 32), MAT.glow, 0.58, 1.6, 0);
  bulb.rotation.x = Math.PI / 2;
  bulb.castShadow = false;

  // warm pool of light on the floor under the shade
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
  grad.addColorStop(0, 'rgba(255,205,130,0.6)');
  grad.addColorStop(1, 'rgba(255,205,130,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const pool = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 1.1), new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  pool.rotation.x = -Math.PI / 2;
  pool.position.set(0.58, 0.006, 0);
  pool.userData.noAO = true;
  g.add(pool);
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

  const bark = new THREE.MeshStandardMaterial({ color: 0x5c4734, roughness: 0.92, normalMap: MAT.stone.normalMap });
  const tree = oliveTree(Math.round(scale * 100), bark);
  tree.position.y = 0.4;
  g.add(pot, rim, soil, tree);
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

  // — L-shaped service counter; the client cannot step behind it ——
  for (const arm of ARMS) scene.add(makeCounter(arm));
  obstacles.push({ minX: -6, maxX: -2.85, minZ: -9.5, maxZ: 8.2 });
  obstacles.push({ minX: -6, maxX: 6, minZ: -9.5, maxZ: -5.95 });

  const top = COUNTER.height;
  // u runs along the counter, v towards the customer
  const place = (section, id, scale, u, v, lift, labelV, proxyH) => {
    const at = toWorld(section, u, v);
    const piece = new THREE.Group();                       // light model now, full model up close
    piece.add(atDistance(() => makeProductMesh(id)));
    piece.scale.setScalar(scale);
    piece.position.set(at.x, top + lift, at.z);
    piece.rotation.y = section.ry;
    const label = makeLabel(byId[id], 0.14);
    const l = toWorld(section, u, labelV);
    label.position.set(l.x, top + 0.045, l.z);
    label.rotation.set(-0.75, section.ry, 0, 'YXZ');
    tag(piece, id);
    tag(label, id);
    const proxy = hitProxy(0.2, proxyH, 0.18, id);
    proxy.position.set(at.x, top + proxyH / 2, at.z);
    scene.add(piece, label, proxy);
    detailOnDemand(piece, () => makeProductMesh(id), { reach: 1.9, size: 0.2 });
    const y = top + proxyH * 0.4;
    const cam = toWorld(section, u, v + 0.46);
    inspectPoints[id] = {
      target: new THREE.Vector3(at.x, y, at.z),
      cam: new THREE.Vector3(cam.x, y + 0.3, cam.z),
    };
  };
  const showcase = (section, w, h) => {
    const show = makeShowcase(w, 0.52, h);
    const at = toWorld(section, 0, -0.02);
    show.position.set(at.x, top, at.z);
    show.rotation.y = section.ry;
    scene.add(show);
  };

  // the section's name on the counter front, facing the customer
  function nameplate(section) {
    const c = document.createElement('canvas');
    c.width = 1024; c.height = 160;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#211d18';
    ctx.fillRect(0, 0, 1024, 160);
    ctx.strokeStyle = '#c9a46a';
    ctx.lineWidth = 8;
    ctx.strokeRect(10, 10, 1004, 140);
    ctx.fillStyle = '#e9cd94';
    ctx.font = '600 66px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(section.title, 512, 84, 960);
    const map = new THREE.CanvasTexture(c);
    map.colorSpace = THREE.SRGBColorSpace;
    map.anisotropy = 8;
    const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.15, 0.18), new THREE.MeshBasicMaterial({ map }));
    const at = toWorld(section, 0, COUNTER.depth / 2 + 0.02);
    plate.position.set(at.x, 0.56, at.z);
    plate.rotation.y = section.ry;
    scene.add(plate);
  }

  for (const section of SECTIONS) {
    // the counter holds only so many; every piece is still on the tray and in All Jewellery
    const ids = products.filter((p) => zoneOf(p) === section.zone && p.onCounter !== false)
      .slice(0, COUNTER_ROOM[section.zone]).map((p) => p.id);
    nameplate(section);
    if (section.zone === 'necklaces') {
      // one long row of busts
      ids.forEach((id, i) => place(section, id, 1.0, -2.75 + i * 0.5, -0.1, 0.0, 0.21, 0.4));
      continue;
    }
    // every other category: its own showcase, two evenly spaced rows
    const perRow = Math.ceil(ids.length / 2);
    const rings = section.zone === 'rings';
    const width = section.zone === 'bridal' ? 1.5 : 2.5;
    showcase(section, width, rings ? 0.16 : 0.24);
    const rows = ids.length > 3 ? 2 : 1;
    const inRow = rows === 2 ? perRow : ids.length;
    const gap = (width - 0.34) / Math.max(1, inRow - 1);
    ids.forEach((id, i) => {
      const row = rows === 2 ? Math.floor(i / perRow) : 1;
      const u = -(gap * (inRow - 1)) / 2 + (i % inRow) * gap;
      const v = rows === 1 ? -0.04 : row === 0 ? -0.17 : 0.07;
      const scale = rings ? 3.2 : id.startsWith('bridal-payal') ? 0.9 : 1.2;
      place(section, id, scale, u, v, rings ? 0.05 : 0.02, v + 0.11, rings ? 0.14 : 0.2);
    });
  }

  // — Chairs along the customer side ——
  for (const seat of SEATS.filter((s) => s.zone !== 'lounge')) {
    const chair = makeCounterChair();
    chair.position.set(seat.x, 0, seat.z);
    chair.rotation.y = seat.ry;
    chair.traverse((o) => { o.userData.seatId = seat.id; });
    scene.add(chair);
    clickables.push(chair);
    solid(seat.x, seat.z, 0.26, 0.26);
  }

  // — Sofas along the west and south walls (the walls without a counter) ——
  const sofa = (x, z, ry, width) => {
    const s = makeSofa(width);
    s.position.set(x, 0, z);
    s.rotation.y = ry;
    scene.add(s);
    const sideways = Math.abs(Math.sin(ry)) > 0.5;
    solid(x, z, sideways ? 0.45 : width / 2, sideways ? width / 2 : 0.45);
    return s;
  };
  const table = (x, z) => {
    const t = makeSideTable();
    t.position.set(x, 0, z);
    scene.add(t);
    solid(x, z, 0.28, 0.28);
  };
  // the entrance wall and the counter walls stay clear: sofas go on the east wall only
  SOFAS.forEach((z, i) => {
    const s = sofa(5.45, z, -Math.PI / 2, 2.9);
    s.traverse((o) => { o.userData.seatId = `lounge-${i}`; });
    clickables.push(s);
  });
  for (const z of [0.15, 3.65, 7.3]) table(5.45, z);
  for (const z of SOFAS) table(4.25, z);

  const lamp = makeFloorLamp();
  lamp.position.set(5.5, 0, -3.5);
  lamp.rotation.y = Math.PI;
  scene.add(lamp);
  solid(5.5, -3.5, 0.24, 0.24);

  // — Olive trees in the free corners ——
  for (const [px, pz, sc] of [[5.3, -4.5, 1.0], [5.3, 8.7, 0.95]]) {
    const p = makePlanter(sc);
    p.position.set(px, 0, pz);
    scene.add(p);
    solid(px, pz, 0.32 * sc, 0.32 * sc);
  }

  return { obstacles, clickables, spinners, inspectPoints };
}
