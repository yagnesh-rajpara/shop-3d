import * as THREE from 'three';
import { makeEnvironment } from './materials.js';
import { buildRoom } from './room.js';
import { buildFurniture } from './furniture.js';
import { Player } from './player.js';
import { initUI } from './ui.js';
import { PRODUCTS } from './products.js';
import { createSalesperson, SALESPERSON_SPOTS } from './salesperson.js';
import { createConcierge } from './concierge.js';

const app = document.getElementById('app');

let renderer;
try {
  renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
} catch (err) {
  document.querySelector('#enter .desc').textContent =
    'Your browser could not start WebGL, which the 3D boutique needs. Try a recent Chrome, Edge, Firefox or Safari.';
  throw err;
}
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 0.96;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xf4f1ea);
scene.environment = makeEnvironment(renderer);
scene.environmentIntensity = 0.55;

const camera = new THREE.PerspectiveCamera(62, innerWidth / innerHeight, 0.03, 80);

buildRoom(scene);
const { obstacles, clickables, spinners, inspectPoints } = buildFurniture(scene, PRODUCTS);
const salesperson = createSalesperson(scene);
const allClickables = [...clickables, salesperson.hitMesh];
const player = new Player(camera, renderer.domElement, obstacles);

const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const ZONES = {
  entrance: { x: 0, z: 5.4, yaw: 0, pitch: 0 },
  rings: { x: -3.1, z: 0.72, yaw: 0, pitch: -0.35 },
  island2: { x: 3.1, z: 0.72, yaw: 0, pitch: -0.35 },
  necklaces: { x: 6.7, z: -0.4, yaw: -Math.PI / 2, pitch: -0.12 },
  lounge: { x: -4.2, z: 2.4, yaw: 2.27, pitch: -0.1 },
};

// —— selection raycasting ——
const raycaster = new THREE.Raycaster();
function pickTarget(ndc) {
  raycaster.setFromCamera(ndc || player.getActiveNDC(), camera);
  const hits = raycaster.intersectObjects(allClickables, true);
  for (const h of hits) {
    let o = h.object;
    while (o) {
      if (o.userData.isSalesperson) return { type: 'salesperson' };
      if (o.userData.productId) return { type: 'product', id: o.userData.productId };
      o = o.parent;
    }
  }
  return null;
}

function guideToZone(zone, onArrive) {
  const z = ZONES[zone];
  const sp = SALESPERSON_SPOTS[zone];
  if (z) player.walkTo(z.x, z.z, z.yaw, z.pitch);
  ui.setActiveZone(zone);
  if (sp) salesperson.walkTo(sp.pos, sp.look, onArrive);
  else onArrive?.();
}

let concierge;

const ui = initUI({
  onEnter: () => {
    player.enabled = true;
    salesperson.wave();
    ui.showAriaReply(concierge.greet());
  },
  onReset: () => {
    player.reset();
    const sp = SALESPERSON_SPOTS.entrance;
    salesperson.walkTo(sp.pos, sp.look, () => salesperson.wave());
  },
  onRelock: () => renderer.domElement.requestPointerLock?.(),
  onZone: (zone) => guideToZone(zone),
  onInspectClose: () => player.endInspect(),
  onSelectById: (id) => selectProduct(id),
  onAriaQuery: (txt) => {
    salesperson.speak();
    ui.showAriaReply(concierge.answerQuery(txt));
  },
  onAriaAction: (act) => {
    salesperson.speak();
    ui.showAriaReply(concierge.handleAction(act));
  },
});

concierge = createConcierge({
  onGuideZone: (zone, onArrive) => {
    ui.closePanel(false);
    guideToZone(zone, onArrive);
  },
  onShowcasePiece: (id) => {
    const pt = inspectPoints[id];
    if (pt) {
      player.inspect(pt.cam, pt.target);
      salesperson.present(pt.target);
    }
  },
  onOpenFullPanel: (id) => selectProduct(id),
  onAddToBag: (product, variant) => ui.addToBag(product, variant),
});

function selectProduct(id) {
  if (!id) return;
  const p = PRODUCTS.find((x) => x.id === id);
  if (!p) return;
  concierge.setActivePiece(id);
  ui.openPanel(p);
  const pt = inspectPoints[id];
  if (pt) player.inspect(pt.cam, pt.target);
  const pZone = p.cat === 'Ring' ? 'rings' : p.cat === 'Necklace' ? 'necklaces' : 'island2';
  const sp = SALESPERSON_SPOTS[pZone];
  if (sp && salesperson.root.position.distanceTo(sp.pos) > 1.5) {
    salesperson.walkTo(sp.pos, pt?.target || sp.look);
  } else if (pt) {
    salesperson.present(pt.target);
  }
}

player.canSelectAt = (ndc) => pickTarget(ndc);
player.onSelect = (ndc) => {
  const hit = pickTarget(ndc);
  if (!hit) return;
  if (hit.type === 'salesperson') {
    salesperson.wave();
    ui.openConcierge();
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
  renderer.render(scene, camera);
}

renderer.setAnimationLoop(() => {
  const dt = Math.min(clock.getDelta(), 0.1);
  if (!paused) simT += dt;
  sample(simT);
  salesperson.update(dt, player.pos);
  player.frozen = ui.anyOverlayOpen();
  const hover = (!player.frozen || player._inspect?.active) ? pickTarget(player.getActiveNDC()) : null;
  ui.setHot(hover);
  if (player.enabled && !player.locked && (!player.frozen || player._inspect?.active)) {
    renderer.domElement.style.cursor = hover ? 'pointer' : 'grab';
  } else {
    renderer.domElement.style.cursor = '';
  }
  player.update(dt);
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
window.__test_select = () => player.onSelect?.(new THREE.Vector2(0, 0));
window.__player_pos = () => [player.pos.x, player.pos.y, player.pos.z];

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  if (paused) draw();
});

sample(0);
player.reset();
player.applyCamera();
draw();
const T_PARAM = new URLSearchParams(location.search).get('t');
if (T_PARAM !== null) window.__seek(T_PARAM);
window.__SCENE_READY__ = true;
