import * as THREE from 'three';
import { makeEnvironment, GEMS } from './materials.js';
import { makeProductMesh } from './jewelry.js';
import { disposeGeometries } from './fx/merge.js';

// Real transmission is expensive, so only the piece being inspected gets it.
const CLEAR = new Map(Object.entries(GEMS).filter(([name]) => name !== 'pearl' && name !== 'onyx').map(([, m]) => {
  const c = m.clone();
  Object.assign(c, { transmission: 0.25, thickness: 0.006, ior: 2.2, attenuationDistance: 0.003, dispersion: 3 });
  c.attenuationColor = m.color.clone();
  return [m, c];
}));

export function createInspector(canvas) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  } catch {
    return { show() {}, hide() {}, dispose() {} };
  }

  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.02;

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf6f2ea);
  scene.environment = makeEnvironment(renderer);
  scene.environmentIntensity = 0.95;

  scene.add(new THREE.HemisphereLight(0xfffaf0, 0xd8cdb8, 0.9));
  const key = new THREE.DirectionalLight(0xfff4df, 1.8);
  key.position.set(2.5, 4, 3);
  const rim = new THREE.DirectionalLight(0xffffff, 0.9);
  rim.position.set(-3, 2, -2.5);
  scene.add(key, rim);

  const camera = new THREE.PerspectiveCamera(36, 1, 0.01, 20);
  const pivot = new THREE.Group();
  scene.add(pivot);

  let baseDist = 0.12;
  let yaw = 0.45, pitch = 0.25, zoom = 1;
  let dragging = false, lastX = 0, lastY = 0;
  let active = false, raf = 0, lastTime = 0;

  function resize() {
    const w = canvas.clientWidth || 340;
    const h = canvas.clientHeight || 220;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
  }

  const ro = new ResizeObserver(resize);
  ro.observe(canvas);
  resize();

  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture?.(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    lastX = e.clientX;
    lastY = e.clientY;
    yaw -= dx * 0.012;
    pitch = Math.max(-1.3, Math.min(1.3, pitch + dy * 0.012));
  });
  const endDrag = () => { dragging = false; };
  canvas.addEventListener('pointerup', endDrag);
  canvas.addEventListener('pointercancel', endDrag);
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    zoom = Math.max(0.55, Math.min(1.9, zoom * (1 + e.deltaY * 0.001)));
  }, { passive: false });
  canvas.addEventListener('dblclick', () => { yaw = 0.45; pitch = 0.25; zoom = 1; });

  function tick(now) {
    if (!active) return;
    const dt = Math.min((now - (lastTime || now)) / 1000, 0.1);
    lastTime = now;
    if (!dragging) yaw += dt * 0.35;

    const d = baseDist * zoom;
    const cp = Math.cos(pitch);
    camera.position.set(
      Math.sin(yaw) * cp * d,
      Math.sin(pitch) * d,
      Math.cos(yaw) * cp * d
    );
    camera.lookAt(0, 0, 0);
    renderer.render(scene, camera);
    raf = requestAnimationFrame(tick);
  }

  function show(productId) {
    while (pivot.children.length) {
      disposeGeometries(pivot.children[0]);
      pivot.remove(pivot.children[0]);
    }
    const mesh = makeProductMesh(productId);
    mesh.traverse((o) => { if (CLEAR.has(o.material)) o.material = CLEAR.get(o.material); });
    const box = new THREE.Box3().setFromObject(mesh);
    const center = box.getCenter(new THREE.Vector3());
    const sphere = box.getBoundingSphere(new THREE.Sphere());
    mesh.position.sub(center);
    pivot.add(mesh);

    const r = Math.max(sphere.radius, 0.01);
    baseDist = (r / Math.sin(THREE.MathUtils.degToRad(camera.fov * 0.5))) * 1.38;
    yaw = 0.45;
    pitch = 0.24;
    zoom = 1;
    resize();

    if (!active) {
      active = true;
      lastTime = 0;
      raf = requestAnimationFrame(tick);
    }
  }

  function hide() {
    active = false;
    cancelAnimationFrame(raf);
  }

  return { show, hide };
}
