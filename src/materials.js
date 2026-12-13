import * as THREE from 'three';
import { rand } from './rng.js';

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  return [c, c.getContext('2d')];
}

function toTexture(canvas, { srgb = true, rx = 1, ry = 1, aniso = 8 } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  tex.anisotropy = aniso;
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// —— Procedural European White Oak PBR maps (color + bump + roughness) ——
export function makeOakMaps(rx = 5, ry = 4) {
  const [colC, col] = makeCanvas(1024, 1024);
  const [bmpC, bmp] = makeCanvas(1024, 1024);
  const [rghC, rgh] = makeCanvas(1024, 1024);

  col.fillStyle = '#cfba97';
  col.fillRect(0, 0, 1024, 1024);
  bmp.fillStyle = '#909090';
  bmp.fillRect(0, 0, 1024, 1024);
  rgh.fillStyle = '#8e8e8e';
  rgh.fillRect(0, 0, 1024, 1024);

  const plankH = 128;
  for (let row = 0; row < 8; row++) {
    const y = row * plankH;
    const off = (row % 2) * 290;
    for (let x = -300; x < 1024; x += 340) {
      const tone = Math.floor(rand() * 18) - 9;
      const r = 208 + tone, g = 184 + Math.floor(tone * 0.85), b = 148 + Math.floor(tone * 0.7);
      col.fillStyle = `rgb(${r},${g},${b})`;
      col.fillRect(x + off, y, 337, plankH - 3);

      const roughBase = 132 + Math.floor(rand() * 28);
      rgh.fillStyle = `rgb(${roughBase},${roughBase},${roughBase})`;
      rgh.fillRect(x + off, y, 337, plankH - 3);

      // Beveled plank groove
      col.strokeStyle = 'rgba(110,84,52,0.34)';
      col.lineWidth = 3;
      col.strokeRect(x + off + 1, y + 1, 335, plankH - 4);
      bmp.strokeStyle = '#303030';
      bmp.lineWidth = 3;
      bmp.strokeRect(x + off + 1, y + 1, 335, plankH - 4);
      rgh.strokeStyle = '#dcdcdc';
      rgh.lineWidth = 3;
      rgh.strokeRect(x + off + 1, y + 1, 335, plankH - 4);

      // Fine wood grain fibers + subtle cathedral curves
      for (let line = 0; line < 14; line++) {
        const gy = y + 8 + rand() * (plankH - 16);
        const alpha = 0.05 + rand() * 0.09;
        col.strokeStyle = line % 4 === 0 ? `rgba(128,96,58,${alpha})` : `rgba(235,216,184,${alpha * 0.75})`;
        col.lineWidth = 0.8 + rand() * 1.4;
        col.beginPath();
        col.moveTo(x + off + 4, gy);
        col.bezierCurveTo(
          x + off + 110, gy + (rand() - 0.5) * 14,
          x + off + 225, gy + (rand() - 0.5) * 14,
          x + off + 333, gy
        );
        col.stroke();

        bmp.strokeStyle = line % 3 === 0 ? 'rgba(95,95,95,0.28)' : 'rgba(165,165,165,0.22)';
        bmp.lineWidth = 1;
        bmp.beginPath();
        bmp.moveTo(x + off + 4, gy);
        bmp.lineTo(x + off + 333, gy);
        bmp.stroke();
      }
    }
  }

  return {
    map: toTexture(colC, { srgb: true, rx, ry }),
    bumpMap: toTexture(bmpC, { srgb: false, rx, ry }),
    roughnessMap: toTexture(rghC, { srgb: false, rx, ry }),
  };
}

// —— Procedural Travertine / Warm Marble PBR maps ——
function makeTravertineMaps() {
  const [colC, col] = makeCanvas(512, 512);
  const [bmpC, bmp] = makeCanvas(512, 512);
  const [rghC, rgh] = makeCanvas(512, 512);

  col.fillStyle = '#ddd4c5';
  col.fillRect(0, 0, 512, 512);
  bmp.fillStyle = '#888888';
  bmp.fillRect(0, 0, 512, 512);
  rgh.fillStyle = '#929292';
  rgh.fillRect(0, 0, 512, 512);

  // Horizontal sedimentary travertine veins
  for (let i = 0; i < 65; i++) {
    const y = rand() * 512;
    const h = 2 + rand() * 14;
    const dark = rand() > 0.45;
    col.fillStyle = dark ? `rgba(176,162,140,${0.08 + rand() * 0.14})` : `rgba(248,244,236,${0.12 + rand() * 0.18})`;
    col.fillRect(0, y, 512, h);

    bmp.fillStyle = dark ? 'rgba(105,105,105,0.2)' : 'rgba(155,155,155,0.16)';
    bmp.fillRect(0, y, 512, h);
    rgh.fillStyle = dark ? 'rgba(175,175,175,0.25)' : 'rgba(110,110,110,0.25)';
    rgh.fillRect(0, y, 512, h);
  }

  // Organic mineral streaks
  for (let i = 0; i < 24; i++) {
    const y0 = rand() * 512;
    col.strokeStyle = `rgba(152,135,112,${0.14 + rand() * 0.16})`;
    col.lineWidth = 0.8 + rand() * 1.8;
    col.beginPath();
    col.moveTo(0, y0);
    col.bezierCurveTo(170, y0 + (rand() - 0.5) * 26, 340, y0 + (rand() - 0.5) * 26, 512, y0);
    col.stroke();
  }

  return {
    map: toTexture(colC, { srgb: true, rx: 1.5, ry: 1.5 }),
    bumpMap: toTexture(bmpC, { srgb: false, rx: 1.5, ry: 1.5 }),
    roughnessMap: toTexture(rghC, { srgb: false, rx: 1.5, ry: 1.5 }),
  };
}

// —— Procedural Venetian Lime Plaster maps ——
function makePlasterMaps() {
  const [colC, col] = makeCanvas(512, 512);
  const [bmpC, bmp] = makeCanvas(512, 512);

  col.fillStyle = '#efeae0';
  col.fillRect(0, 0, 512, 512);
  bmp.fillStyle = '#808080';
  bmp.fillRect(0, 0, 512, 512);

  for (let i = 0; i < 420; i++) {
    const x = rand() * 512, y = rand() * 512, r = 8 + rand() * 28;
    const warm = rand() > 0.5;
    col.fillStyle = warm ? 'rgba(225,216,200,0.06)' : 'rgba(252,249,244,0.06)';
    col.beginPath(); col.arc(x, y, r, 0, Math.PI * 2); col.fill();
    bmp.fillStyle = warm ? 'rgba(115,115,115,0.08)' : 'rgba(142,142,142,0.08)';
    bmp.beginPath(); bmp.arc(x, y, r, 0, Math.PI * 2); bmp.fill();
  }

  return {
    map: toTexture(colC, { srgb: true, rx: 3, ry: 2, aniso: 4 }),
    bumpMap: toTexture(bmpC, { srgb: false, rx: 3, ry: 2, aniso: 4 }),
  };
}

// —— Procedural Cream Bouclé Fabric maps ——
function makeBoucleMaps() {
  const [colC, col] = makeCanvas(256, 256);
  const [bmpC, bmp] = makeCanvas(256, 256);

  col.fillStyle = '#ece5d8';
  col.fillRect(0, 0, 256, 256);
  bmp.fillStyle = '#808080';
  bmp.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 1800; i++) {
    const x = rand() * 256, y = rand() * 256, rad = 1 + rand() * 2.2;
    const light = rand() > 0.45;
    col.fillStyle = light ? 'rgba(255,252,245,0.35)' : 'rgba(198,186,166,0.28)';
    col.beginPath(); col.arc(x, y, rad, 0, Math.PI * 2); col.fill();
    bmp.fillStyle = light ? 'rgba(205,205,205,0.35)' : 'rgba(60,60,60,0.35)';
    bmp.beginPath(); bmp.arc(x, y, rad, 0, Math.PI * 2); bmp.fill();
  }

  return {
    map: toTexture(colC, { srgb: true, rx: 4, ry: 4, aniso: 4 }),
    bumpMap: toTexture(bmpC, { srgb: false, rx: 4, ry: 4, aniso: 4 }),
  };
}

const trav = makeTravertineMaps();
const plaster = makePlasterMaps();
const boucle = makeBoucleMaps();
const oakAccent = makeOakMaps(2, 2);

// Shared materials — one instance each, reused across the whole boutique.
export const MAT = {
  gold: new THREE.MeshStandardMaterial({ color: 0xd6b16b, metalness: 1, roughness: 0.2, envMapIntensity: 1.45 }),
  roseGold: new THREE.MeshStandardMaterial({ color: 0xd8977a, metalness: 1, roughness: 0.22, envMapIntensity: 1.4 }),
  whiteGold: new THREE.MeshStandardMaterial({ color: 0xeae6de, metalness: 1, roughness: 0.16, envMapIntensity: 1.45 }),
  brass: new THREE.MeshStandardMaterial({ color: 0xb18950, metalness: 0.94, roughness: 0.28, envMapIntensity: 1.25 }),
  silver: new THREE.MeshStandardMaterial({ color: 0xd9d9de, metalness: 1, roughness: 0.24 }),
  velvet: new THREE.MeshStandardMaterial({ color: 0x1e2b24, roughness: 0.92 }),
  velvetDark: new THREE.MeshStandardMaterial({ color: 0x1c221f, roughness: 0.92 }),
  lacquer: new THREE.MeshStandardMaterial({ color: 0xf7f4ee, roughness: 0.28, metalness: 0.04 }),
  stone: new THREE.MeshStandardMaterial({
    map: trav.map, bumpMap: trav.bumpMap, bumpScale: 0.006,
    roughnessMap: trav.roughnessMap, roughness: 0.62, metalness: 0.02,
  }),
  oakPanel: new THREE.MeshStandardMaterial({
    map: oakAccent.map, bumpMap: oakAccent.bumpMap, bumpScale: 0.008,
    roughnessMap: oakAccent.roughnessMap, roughness: 0.58, metalness: 0.03,
  }),
  boucle: new THREE.MeshStandardMaterial({
    map: boucle.map, bumpMap: boucle.bumpMap, bumpScale: 0.012,
    roughness: 0.92,
  }),
  mirror: new THREE.MeshStandardMaterial({ color: 0xcfd6d8, metalness: 1, roughness: 0.06 }),
  wall: new THREE.MeshStandardMaterial({
    map: plaster.map, bumpMap: plaster.bumpMap, bumpScale: 0.004,
    roughness: 0.9,
  }),
  ceiling: new THREE.MeshStandardMaterial({ color: 0xf6f3ec, roughness: 0.95 }),
};

// Gems — high-clarity faceted physical materials for sharp sparkle.
function gem(color, opts = {}) {
  return new THREE.MeshPhysicalMaterial({
    color, metalness: 0.05, roughness: 0.01,
    ior: 2.3, reflectivity: 1.0,
    clearcoat: 1, clearcoatRoughness: 0.01,
    envMapIntensity: 2.2,
    ...opts,
  });
}
export const GEMS = {
  diamond: gem(0xffffff, { color: 0xf9fbff, envMapIntensity: 2.6 }),
  sapphire: gem(0x1638b5, { envMapIntensity: 2.0 }),
  emerald: gem(0x14945a, { envMapIntensity: 2.0 }),
  morganite: gem(0xf09eb2, { envMapIntensity: 2.0 }),
  onyx: new THREE.MeshPhysicalMaterial({ color: 0x0d0d12, metalness: 0.25, roughness: 0.08, clearcoat: 1, envMapIntensity: 1.6 }),
  topaz: gem(0xdbeefa, { envMapIntensity: 2.2 }),
  pearl: new THREE.MeshPhysicalMaterial({ color: 0xf6f1e7, metalness: 0, roughness: 0.14, clearcoat: 1, clearcoatRoughness: 0.18, iridescence: 0.65 }),
};

// Crystal-clear architectural glass (avoids Three.js transmission mipmap blur and harsh glare).
export const GLASS = new THREE.MeshPhysicalMaterial({
  color: 0xffffff, metalness: 0, roughness: 0.04,
  transparent: true, opacity: 0.06, depthWrite: false,
  reflectivity: 0.35, clearcoat: 0.15, clearcoatRoughness: 0.06,
  envMapIntensity: 0.25, side: THREE.FrontSide,
});

// Architectural studio environment for metallic & gemstone reflections.
export function makeEnvironment(renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xeae3d5);

  const floorBounce = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 24),
    new THREE.MeshBasicMaterial({ color: 0xb5a387 })
  );
  floorBounce.rotation.x = -Math.PI / 2;
  floorBounce.position.y = -3;
  scene.add(floorBounce);

  const skylight = new THREE.Mesh(
    new THREE.PlaneGeometry(14, 4),
    new THREE.MeshBasicMaterial({ color: 0xffffff })
  );
  skylight.position.set(0, 6, -6);
  skylight.lookAt(0, 0, 0);
  scene.add(skylight);

  for (const x of [-4.5, 4.5]) {
    const track = new THREE.Mesh(
      new THREE.PlaneGeometry(1.5, 8),
      new THREE.MeshBasicMaterial({ color: 0xfff1d4 })
    );
    track.rotation.x = Math.PI / 2;
    track.position.set(x, 6, 0);
    scene.add(track);
  }

  const warmSide = new THREE.Mesh(
    new THREE.PlaneGeometry(8, 5),
    new THREE.MeshBasicMaterial({ color: 0xffe4bd })
  );
  warmSide.position.set(-7, 3, 4);
  warmSide.lookAt(0, 1, 0);
  scene.add(warmSide);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(scene, 0.05).texture;
  pmrem.dispose();
  return env;
}
