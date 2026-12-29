import './page.js';
import * as THREE from 'three';
import { TEXT } from './content.js';
import { makeEnvironment } from './materials.js';
import { buildRoom } from './room.js';
import { buildFurniture } from './furniture.js';
import { Player } from './player.js';
import { initUI } from './ui.js';
import { PRODUCTS, zoneOf } from './products.js';
import { createSelection } from './selection.js';
import { createZoom } from './zoom.js';
import { updateDetail } from './fx/detail.js';
import { createSalesperson, SALESPERSON_SPOTS } from './salesperson.js';
import { createConcierge } from './concierge.js';
import { SEATS, START } from './layout.js';
import { createTray } from './tray.js';
import { createCatalogue } from './catalogue.js';
import { createWallShowcases, createCounterDisplays } from './displays.js';
import { createLuxury } from './luxury.js';
import { mergeLoose } from './fx/merge.js';
import { loadModels } from './models.js';
import { MODEL_FILES, FULL_MODEL_FILES } from './jewelry.js';
import { createEffects } from './fx/index.js';
import { Q, pixelRatio } from './fx/quality.js';

const app = document.getElementById('app');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: !Q.post, powerPreference: 'high-performance' });
} catch (err) {
  document.querySelector('#enter .desc').textContent =
    'Your browser could not start WebGL, which the 3D boutique needs. Try a recent Chrome, Edge, Firefox or Safari.';
  throw err;
}
renderer.setPixelRatio(pixelRatio());
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.NeutralToneMapping;
renderer.toneMappingExposure = 0.96;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf4f1ea);
scene.environment = makeEnvironment(renderer);
scene.environmentIntensity = 0.55;

const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.03, 80);

await loadModels(MODEL_FILES);
loadModels(FULL_MODEL_FILES);                 // not waited for: the light copies serve until they land

buildRoom(scene);
mergeLoose(scene, [...scene.children]);
createWallShowcases(scene);
createCounterDisplays(scene);
const { obstacles, clickables, spinners, inspectPoints } = buildFurniture(scene, PRODUCTS);
createLuxury(scene, obstacles, spinners);
const salesperson = createSalesperson(scene);
const tray = createTray(scene);
const allClickables = [...clickables, salesperson.hitMesh, tray.group];
const player = new Player(camera, renderer.domElement, obstacles);

const effects = createEffects({ renderer, scene, camera, salesperson, obstacles, clickables, inspectPoints });
allClickables.push(...clickables.filter((c) => !allClickables.includes(c)));

const zoom = createZoom(camera, renderer.domElement, player);

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const ZONES = {
  entrance: { ...START, pitch: 0 },
  lounge: { x: 2.4, z: 1.9, yaw: -Math.PI / 2, pitch: -0.22 },
};

// —— selection raycasting ——
const raycaster = new THREE.Raycaster();
raycaster.layers.enableAll();
function pickTarget(ndc) {
  raycaster.setFromCamera(ndc || player.getActiveNDC(), camera);
  const hits = raycaster.intersectObjects(allClickables, true);
  for (const h of hits) {
    let o = h.object;
    while (o) {
      if (o.userData.isSalesperson) return { type: 'salesperson' };
      // the outermost object carrying the same id is what lights up under the pointer
      const same = (key) => {
        let top = o;
        while (top.parent?.userData[key] === o.userData[key]) top = top.parent;
        return top;
      };
      if (o.userData.productId) return { type: 'product', id: o.userData.productId, object: same('productId') };
      if (o.userData.seatId) return { type: 'seat', id: o.userData.seatId, object: same('seatId') };
      o = o.parent;
    }
  }
  return null;
}

// A seated client gets the piece on a tray in front of them; a standing one looks into the case.
function viewPoint(id) {
  if (player.seat && player.seat.zone !== 'lounge') return tray.show(id, player.seat);
  return inspectPoints[id];
}

function guideToZone(zone, onArrive) {
  zoom.reset();
  const z = ZONES[zone];
  const sp = SALESPERSON_SPOTS[zone];
  if (z) player.walkTo(z.x, z.z, z.yaw, z.pitch);
  else if (player.seat?.zone !== zone) player.sit(SEATS.find((s) => s.zone === zone));
  ui.setActiveZone(zone);
  if (sp) salesperson.walkTo(sp.pos, sp.look, onArrive);
  else onArrive?.();
}

let concierge;

// Show Alex's line and let their face and hands say it.
function reply(answer) {
  ui.showAriaReply(answer);
  salesperson.say(answer?.text);
}

const ui = initUI({
  onEnter: () => {
    player.reset();
    player.enabled = true;
    effects.enter();
    salesperson.wave();
    const hello = concierge.greet();
    salesperson.say(hello.text);
    ui.showAriaReply(hello);
    if (innerWidth < 700) ui.closeConcierge();      // keep the shop visible on phones
  },
  onReset: () => {
    player.reset();
    const sp = SALESPERSON_SPOTS.entrance;
    salesperson.walkTo(sp.pos, sp.look, () => salesperson.wave());
  },
  onRelock: () => renderer.domElement.requestPointerLock?.(),
  onZone: (zone) => {
    guideToZone(zone);
    if (player.seat) shopAt(zone);
  },
  onInspectClose: () => player.endInspect(),
  onSelectById: (id) => selectProduct(id),
  onAriaQuery: (txt) => {
    reply(concierge.answerQuery(txt));
  },
  onAriaAction: (act) => {
    if (act.startsWith?.('piece:')) selection.open();
    reply(concierge.handleAction(act));
  },
});

concierge = createConcierge({
  onGuideZone: (zone, onArrive) => {
    ui.closePanel(false);
    // If the client stands up or moves on while Alex is still walking, do not pull the camera back.
    guideToZone(zone, () => { if (player.seat?.zone === zone) onArrive?.(); });
  },
  onShowcasePiece: (id) => {
    const pt = viewPoint(id);
    if (pt) {
      player.inspect(pt.cam, pt.target);
      salesperson.present(pt.target);
    }
  },
  onOpenFullPanel: (id) => selectProduct(id),
  onAddToBag: (product, variant) => ui.addToBag(product, variant),
});

const catalogue = createCatalogue({
  onView: (id) => {
    selection.open();
    showPiece(id);
    // arriving at a section lays out its first piece: put the one asked for there instead
    const zone = zoneOf(PRODUCTS.find((p) => p.id === id));
    if (player.seat?.zone === zone) {
      selection.show(zone);
      selection.pick(id);
    }
  },
  onAdd: (product, variant) => ui.addToBag(product, variant),
});

// Nobody walks in before the salesperson has arrived.
const enterButton = document.getElementById('enterButton');
const enterText = enterButton.querySelector('.label');
const openDoors = () => {
  enterButton.disabled = false;
  enterText.textContent = TEXT.enter;
};
enterButton.disabled = true;
enterText.textContent = TEXT.loading;
addEventListener('alex-progress', (e) => {
  if (!enterButton.disabled) return;
  const percent = Math.round(e.detail * 100);
  enterText.textContent = TEXT.loadingPercent(percent);
  enterButton.style.setProperty('--progress', `${percent}%`);
});
addEventListener('alex-ready', openDoors);
setTimeout(openDoors, 45000);          // never lock anyone out

function selectProduct(id) {
  if (!id) return;
  const p = PRODUCTS.find((x) => x.id === id);
  if (!p) return;
  concierge.setActivePiece(id);
  ui.openPanel(p);
  const pZone = zoneOf(p);
  // picking a piece from another section while seated moves the client to that section
  if (player.seat && player.seat.zone !== pZone) player.sit(SEATS.find((s) => s.zone === pZone));
  const pt = viewPoint(id);
  if (pt) player.inspect(pt.cam, pt.target);
  const sp = SALESPERSON_SPOTS[pZone];
  if (sp && salesperson.root.position.distanceTo(sp.pos) > 1.5) {
    salesperson.walkTo(sp.pos, pt?.target || sp.look);
  } else if (pt) {
    salesperson.present(pt.target);
  }
}

// Client takes a chair: Alex comes across and lays out that section's pieces one at a time.
function sitAt(seat) {
  zoom.reset();
  ui.closePanel(false);
  player.sit(seat);
  ui.setActiveZone(seat.zone);
  const sp = SALESPERSON_SPOTS[seat.zone];
  salesperson.walkTo(sp.pos, sp.look);
  if (seat.zone === 'lounge') reply(concierge.seated(seat.zone));
  else shopAt(seat.zone);
}

function shopAt(zone) {
  ui.closeConcierge();
  selection.show(zone);
}

// Put one piece on the tray (walking to its section first if need be).
function showPiece(id) {
  const answer = concierge.handleAction(`piece:${id}`);
  ui.closeConcierge();
  salesperson.say(answer.text);
  // the piece goes on the tray at once; Alex may still be on their way over
  const piece = PRODUCTS.find((p) => p.id === id);
  if (player.seat?.zone === zoneOf(piece)) {
    const pt = viewPoint(id);
    player.inspect(pt.cam, pt.target);
    salesperson.present(pt.target);
  }
}

const selection = createSelection({
  onPick: showPiece,
  onInspect: (id, part) => {
    selectProduct(id);
    const panel = document.getElementById('panel');
    // Details starts at the name, 360° at the turning view
    panel.scrollTop = part === 'details' ? document.getElementById('pCat').offsetTop - 60 : 0;
  },
  onAdd: (product, variant) => ui.addToBag(product, variant),
  onStand: () => player.stand(),
  onClose: () => tray.hide(),
});

function nearestSeat() {
  let best = null, bestDist = 1.3;
  for (const seat of SEATS) {
    const d = Math.hypot(player.pos.x - seat.x, player.pos.z - seat.z);
    if (d < bestDist) { best = seat; bestDist = d; }
  }
  return best;
}

function toggleSeat() {
  if (player.seat) { player.stand(); return; }
  const seat = nearestSeat();
  if (seat) sitAt(seat);
}
document.getElementById('seatBtn').addEventListener('click', toggleSeat);
addEventListener('keydown', (e) => {
  if (e.code !== 'KeyE' || !player.enabled || player.frozen) return;
  if (['INPUT', 'TEXTAREA', 'SELECT'].includes(e.target?.tagName)) return;
  toggleSeat();
});

player.canSelectAt = (ndc) => pickTarget(ndc);
player.onSelect = (ndc) => {
  const hit = pickTarget(ndc);
  if (!hit) return;
  if (hit.type === 'salesperson') {
    salesperson.wave();
    ui.openConcierge();
    return;
  }
  if (hit.type === 'seat') {
    if (player.seat?.id !== hit.id) sitAt(SEATS.find((s) => s.id === hit.id));
    return;
  }
  // Seated at its counter, a click only puts the piece on the tray; the side panel
  // opens from the 360° and Details buttons under it.
  const clicked = PRODUCTS.find((p) => p.id === hit.id);
  if (player.seat?.zone === zoneOf(clicked) && !document.getElementById('panel').classList.contains('open')) {
    selection.pick(hit.id);
    return;
  }
  selectProduct(hit.id);
};

// —— time model: platform rotation is a pure function of simT ——
function sample(t) {
  for (const s of spinners) s.obj.rotation.y = s.base + (reducedMotion ? 0 : t * s.speed);
}

const clock = new THREE.Clock();
let simT = 0, paused = false;

function draw() {
  player.applyCamera();
  renderer.info.reset();
  effects.render();
}
renderer.info.autoReset = false;

renderer.setAnimationLoop(() => {
  const rawDt = clock.getDelta();
  const dt = Math.min(rawDt, 0.1);
  if (!paused) simT += dt;
  sample(simT);
  salesperson.update(dt, player.pos);
  player.frozen = ui.anyOverlayOpen() || catalogue.isOpen();
  const hover = (!player.frozen || player._inspect?.active) ? pickTarget(player.getActiveNDC()) : null;
  ui.setHot(hover);
  effects.highlight(hover?.object || null);
  ui.setSeatButton(!player.enabled || player.frozen ? null : player.seat ? 'Stand up' : nearestSeat() ? 'Sit here' : null);
  if (player.enabled && !player.locked && (!player.frozen || player._inspect?.active)) {
    renderer.domElement.style.cursor = hover ? 'pointer' : 'grab';
  } else {
    renderer.domElement.style.cursor = '';
  }
  player.update(dt);
  if (!player.enabled) {
    player.pos.set(2.3, 1.78, 7.7);
    player.yaw = 0.46 + (reducedMotion ? 0 : Math.sin(simT * 0.12) * 0.14);
    player.pitch = -0.04;
  }
  zoom.update(dt);
  updateDetail(camera);
  if (!player.seat || selection.closed) tray.hide();   // Alex may arrive after the ✕
  // the selection tray shows while seated at a counter, unless something else is open
  selection.setVisible(!!player.seat && player.seat.zone !== 'lounge' && !player.frozen && !ui.conciergeOpen(), player.seat?.zone);
  document.body.classList.toggle('seated', !!player.seat);
  effects.update(dt, !!player.seat, rawDt);
  draw();
});

// —— capture / self-check hooks ——
window.__seek = (t) => {
  paused = true;
  simT = Number(t) || 0;
  sample(simT);
  draw();
};
window.__play = () => { paused = false; clock.getDelta(); };
window.__pose = (x, y, z, yaw, pitch) => {
  player.pos.set(x, y, z);
  player.yaw = yaw; player.pitch = pitch;
  draw();
};
window.__info = () => ({ calls: renderer.info.render.calls, triangles: renderer.info.render.triangles, geometries: renderer.info.memory.geometries });
window.__test_select = () => player.onSelect?.(new THREE.Vector2(0, 0));
window.__view = () => ({ yaw: player.yaw, fov: camera.fov, seated: player.seat?.id ?? null });
window.__player_pos = () => [player.pos.x, player.pos.y, player.pos.z];

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(pixelRatio());      // zooming changes the screen's pixel density
  renderer.setSize(innerWidth, innerHeight);
  effects.setSize(innerWidth, innerHeight);
  if (paused) draw();
});

sample(0);
player.reset();
player.applyCamera();
draw();
const T_PARAM = new URLSearchParams(location.search).get('t');
if (T_PARAM !== null) window.__seek(T_PARAM);
window.__SCENE_READY__ = true;
