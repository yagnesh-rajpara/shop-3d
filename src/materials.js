import * as THREE from 'three';
import * as sets from './fx/textures.js';

const marbleSet = sets.marble();
const plasterSet = sets.plaster();
const boucleSet = sets.boucle();
const velvetSet = sets.velvet();
const brushedSet = sets.brushed();
const travertineSet = sets.travertine();

const std = (set, opts, normal = 1) => new THREE.MeshStandardMaterial({
  ...set, ...opts, normalScale: new THREE.Vector2(normal, normal),
});
// relief and roughness only: the material keeps its own flat colour
const detail = ({ normalMap, roughnessMap }) => ({ normalMap, roughnessMap });

// Shared materials — one instance each, reused across the whole boutique.
export const MAT = {
  gold: std(detail(brushedSet), { color: 0xd6b16b, metalness: 1, roughness: 0.24, envMapIntensity: 1.45 }, 0.25),
  roseGold: std(detail(brushedSet), { color: 0xd8977a, metalness: 1, roughness: 0.26, envMapIntensity: 1.4 }, 0.25),
  whiteGold: std(detail(brushedSet), { color: 0xeae6de, metalness: 1, roughness: 0.2, envMapIntensity: 1.45 }, 0.2),
  brass: std(detail(brushedSet), { color: 0xb18950, metalness: 0.94, roughness: 0.34, envMapIntensity: 1.25 }, 0.4),
  silver: new THREE.MeshStandardMaterial({ color: 0xd9d9de, metalness: 1, roughness: 0.24 }),
  velvet: std(velvetSet, { color: 0x1e2b24, roughness: 1 }, 0.6),
  velvetDark: std(velvetSet, { color: 0x1c221f, roughness: 1 }, 0.6),
  lacquer: std(detail(plasterSet), { color: 0xf7f4ee, roughness: 0.32, metalness: 0.04 }, 0.12),
  stone: std(travertineSet, { roughness: 1, metalness: 0.02 }, 0.7),
  boucle: std(boucleSet, { roughness: 1 }, 1.3),
  wall: std(plasterSet, { roughness: 1, emissive: 0x2c2c2c }, 0.35),
  // the same veined marble as the floor, lighter and polished, for counter and table tops
  counterTop: new THREE.MeshStandardMaterial({
    // the map is shared with the floor but stretched to suit long, narrow tops
    map: Object.assign(marbleSet.map.clone(), { repeat: new THREE.Vector2(6, 0.35) }),
    color: 0xffffff, emissive: 0x1c1b1a, roughness: 0.14, envMapIntensity: 1.3,
  }),
  floor: std({ map: marbleSet.map, normalMap: marbleSet.normalMap }, { roughness: 1, metalness: 0.1, envMapIntensity: 1.2 }, 0.2),
  ceiling: new THREE.MeshStandardMaterial({ color: 0xf6f3ec, roughness: 0.95, emissive: 0x8d8c89 }),
  charcoal: std(detail(plasterSet), { color: 0x63666c, roughness: 0.75 }, 0.4),
  blackMetal: new THREE.MeshStandardMaterial({ color: 0x17161a, metalness: 0.6, roughness: 0.35 }),
  // brighter than white so the bloom pass picks up lamps and coves
  glow: new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffe9bf).multiplyScalar(3) }),
};

// A studio of small bright lamps on a dim backdrop: what makes a cut stone flash.
// It is a plain canvas, so the store and the close-up viewers can all share it.
function sparkleMap() {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, 256);
  sky.addColorStop(0, '#f4f7ff');
  sky.addColorStop(0.45, '#57545e');
  sky.addColorStop(1, '#e4d6bc');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 512, 256);
  for (let i = 0; i < 90; i++) {
    const x = (i * 137.5) % 512, y = 14 + ((i * 61) % 190), r = 2 + (i % 5) * 2.2;
    ctx.fillStyle = i % 4 === 0 ? '#1d1c22' : i % 7 === 0 ? '#ffe2b0' : '#ffffff';
    ctx.fillRect(x, y, r * 2, r);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const SPARKLE = sparkleMap();

// A jeweller's light box, reflected only by the jewellery. Polished metal shows its
// surroundings, so it needs bright lamps beside deep shadow to look like it shines.
function jewelMap() {
  const c = document.createElement('canvas');
  c.width = 1024; c.height = 512;
  const ctx = c.getContext('2d');
  const sky = ctx.createLinearGradient(0, 0, 0, 512);
  for (const [at, color] of [[0, '#ffffff'], [0.3, '#fff6e2'], [0.46, '#b9a68a'], [0.54, '#4a3a28'], [0.7, '#e9d9bc'], [1, '#fff2d8']]) sky.addColorStop(at, color);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, 1024, 512);
  // tall soft boxes with a dark edge each side: the long highlights that run along a band
  for (const [x, w] of [[60, 70], [300, 34], [520, 90], [800, 46]]) {
    ctx.fillStyle = '#2e2418';
    ctx.fillRect(x - 34, 110, w + 68, 300);
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(x, 90, w, 340);
  }
  for (let i = 0; i < 46; i++) {                       // pin lamps
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc((i * 223) % 1024, 40 + ((i * 97) % 260), 3 + (i % 4) * 2, 0, Math.PI * 2);
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const JEWEL = jewelMap();

const polished = (color, envMapIntensity) => new THREE.MeshStandardMaterial({
  color, metalness: 1, roughness: 0.11, envMap: JEWEL, envMapIntensity,
});
// Jewellery wears these in place of the fittings' brushed metal (see makeProductMesh).
export const JEWEL_METAL = new Map([
  [MAT.gold, polished(0xffd27a, 1.25)],
  [MAT.roseGold, polished(0xf7b49a, 1.25)],
  [MAT.whiteGold, polished(0xf6f5f2, 1.3)],
  [MAT.silver, polished(0xf1f2f5, 1.3)],
]);

// Gems — high-clarity faceted physical materials for sharp sparkle.
function gem(color, opts = {}) {
  return new THREE.MeshPhysicalMaterial({
    color, metalness: 0.05, roughness: 0.01,
    ior: 2.3, reflectivity: 1.0,
    clearcoat: 1, clearcoatRoughness: 0.01,
    envMap: SPARKLE,
    vertexColors: true,     // per-facet light and dark, see jewelry.js
    envMapIntensity: 2.2,
    ...opts,
  });
}
export const GEMS = {
  diamond: gem(0xffffff, { color: 0xf4f8ff, envMapIntensity: 2.8, metalness: 0.75, roughness: 0.02, clearcoat: 0.3 }),
  sapphire: gem(0x1638b5, { envMapIntensity: 2.3, metalness: 0.55, roughness: 0.04, clearcoat: 0.25 }),
  emerald: gem(0x14945a, { envMapIntensity: 2.3, metalness: 0.55, roughness: 0.04, clearcoat: 0.25 }),
  ruby: gem(0xa3102f, { envMapIntensity: 2.3, metalness: 0.55, roughness: 0.04, clearcoat: 0.25 }),
  morganite: gem(0xf09eb2, { envMapIntensity: 2.3, metalness: 0.55, roughness: 0.04, clearcoat: 0.25 }),
  onyx: new THREE.MeshPhysicalMaterial({ color: 0x060608, metalness: 0, roughness: 0.12, clearcoat: 0.4, envMapIntensity: 0.35 }),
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
