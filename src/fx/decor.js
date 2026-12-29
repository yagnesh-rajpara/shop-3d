// Alpha-masked gold work and displaced fluted panels.
import * as THREE from 'three';
import { MAT } from '../materials.js';
import { maskTexture, heightToNormal } from './textures.js';
import { Q } from './quality.js';
import { drawWordmark, WORD_RATIO, RUBY_DOT } from '../logo.js';
import { SHOP } from '../content.js';
import { COUNTER, ARMS } from '../layout.js';

function cutout(w, h, mask, base = MAT.brass) {
  const material = base.clone();
  Object.assign(material, { alphaMap: mask, alphaTest: 0.5, side: THREE.DoubleSide });
  material.alphaToCoverage = true;
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h), material);
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: mask, alphaTest: 0.5 });
  mesh.castShadow = true;
  mesh.userData.noAO = true;
  return mesh;
}

// Gold jali screen: interlocking circles and eight-point stars.
function jaliMask() {
  return maskTexture(512, 1024, (ctx, w, h) => {
    const s = 128;
    ctx.lineWidth = 7;
    for (let y = 0; y <= h; y += s) {
      for (let x = 0; x <= w; x += s) {
        ctx.beginPath(); ctx.arc(x, y, s / 2, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(x + s / 2, y + s / 2, s / 5, 0, Math.PI * 2); ctx.stroke();
        for (let k = 0; k < 8; k++) {
          const a = (k / 8) * Math.PI * 2;
          ctx.beginPath();
          ctx.moveTo(x + s / 2, y + s / 2);
          ctx.lineTo(x + s / 2 + Math.cos(a) * s * 0.42, y + s / 2 + Math.sin(a) * s * 0.42);
          ctx.stroke();
        }
      }
    }
    ctx.lineWidth = 34;
    ctx.strokeRect(0, 0, w, h);
  });
}

function addScreen(scene, obstacles) {
  const screen = cutout(1.6, 2.6, jaliMask());
  screen.position.set(-4.2, 1.34, 8.55);
  const foot = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.06, 0.2), MAT.brass);
  foot.position.set(-4.2, 0.03, 8.55);
  scene.add(screen, foot);
  obstacles.push({ minX: -5.05, maxX: -3.35, minZ: 8.45, maxZ: 8.65 });
}

// Cut-out gold lettering on the counter front.
function addLogo(scene) {
  // centred in one bay of the counter front, so no brass post runs through the name
  const arm = ARMS[1], bays = Math.round(arm.length / 1.4), bay = (arm.length - 0.04) / bays;
  const start = arm.x - arm.length / 2 + 0.02;
  const centre = start + (Math.floor((3.9 - start) / bay) + 0.5) * bay;
  const width = Math.min(1.15, bay - 0.16), height = width * WORD_RATIO;
  const px = Math.ceil(1024 * WORD_RATIO);
  const letters = maskTexture(1024, px, (ctx) => drawWordmark(ctx, 0, 0, 1024, { color: ctx.fillStyle, ruby: false }));
  const logo = cutout(width, height, letters, MAT.gold);
  logo.position.set(centre, 0.45, arm.z + COUNTER.depth / 2 + 0.06);   // in front of the gold inlay
  // the ruby on the i, in its own colour beside the gold lettering
  const ruby = new THREE.Mesh(new THREE.CircleGeometry(RUBY_DOT.r * width, 32), new THREE.MeshBasicMaterial({ color: 0xb3132f }));
  ruby.position.set(logo.position.x + RUBY_DOT.x * width, logo.position.y + RUBY_DOT.y * height, logo.position.z);
  ruby.userData.noAO = true;
  scene.add(logo);
  if (SHOP.name.trim().toUpperCase() === 'MANIKA') scene.add(ruby);
}

// Fluted panels: real geometry pushed out by a displacement map.
function addFlutes(scene) {
  if (!Q.displacement) return;
  const size = 256;
  const height = new Float32Array(size * size);
  const px = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const h = Math.sqrt(Math.abs(Math.sin((x / size) * Math.PI * 8)));
      height[y * size + x] = h;
      px.set([h * 255, h * 255, h * 255, 255], (y * size + x) * 4);
    }
  }
  const tex = (data) => {
    const t = new THREE.DataTexture(data, size, size);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.magFilter = t.minFilter = THREE.LinearFilter;
    t.needsUpdate = true;
    return t;
  };
  const disp = tex(px), normal = tex(heightToNormal(height, size, 3));
  const panel = (w, h, x, y, z, ry, color) => {
    const d = disp.clone(), n = normal.clone();
    d.repeat.x = n.repeat.x = w / 0.8;
    d.needsUpdate = n.needsUpdate = true;
    const material = new THREE.MeshStandardMaterial({ color, roughness: 0.55, displacementMap: d, displacementScale: 0.028, normalMap: n });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(w, h, Math.ceil(w * 60), 1), material);
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    mesh.receiveShadow = mesh.castShadow = true;
    mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, displacementMap: d, displacementScale: 0.028 });
    mesh.userData.noAO = true;
    scene.add(mesh);
  };
  // between the niches on the west wall
  for (const z of [-3.35, -0.85, 1.65]) panel(0.86, 3.1, -5.84, 1.75, z, Math.PI / 2, 0xe9e5de);
  // the customer face of both counter arms, below the gold line
  const front = COUNTER.depth / 2 - 0.047;
  panel(9.4, 0.6, ARMS[1].x, 0.39, ARMS[1].z + front, 0, 0x595c62);
  panel(14.0, 0.6, ARMS[0].x + front, 0.39, ARMS[0].z, Math.PI / 2, 0x595c62);
}

export function createDecor(scene, obstacles) {
  addScreen(scene, obstacles);
  addLogo(scene);
  addFlutes(scene);
}
