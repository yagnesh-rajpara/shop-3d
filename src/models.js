// Jewellery made outside the shop's code, as .glb files in public/models/.
// Draw each one at real size in metres, standing as the built-in rings do: the
// band in the x-y plane with its head towards +y. Name its materials from the
// list below so that it shines like everything else.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MAT, GEMS, JEWEL_METAL } from './materials.js';

const stone = (color) => Object.assign(GEMS.diamond.clone(), { vertexColors: false, color });
const bright = stone(GEMS.diamond.color.clone());
const shaded = stone(GEMS.diamond.color.clone().multiplyScalar(0.55));   // darker facets give depth

// the deeper, softer yellow of temple jewellery
const antique = Object.assign(JEWEL_METAL.get(MAT.gold).clone(), { roughness: 0.24 });
antique.color.set(0xf2b64c);
const oxidised = Object.assign(antique.clone(), { roughness: 0.42 });
oxidised.color.set(0x8a5418);

const MATERIALS = {
  'Yellow gold': JEWEL_METAL.get(MAT.gold),
  'Antique gold': antique,
  'Oxidised gold': oxidised,
  'Rose gold': JEWEL_METAL.get(MAT.roseGold),
  'White gold': JEWEL_METAL.get(MAT.whiteGold),
  Brilliant: bright,
  Facet: shaded,
  Ruby: Object.assign(GEMS.ruby.clone(), { vertexColors: false }),
  Emerald: Object.assign(GEMS.emerald.clone(), { vertexColors: false }),
  'White enamel': new THREE.MeshPhysicalMaterial({ color: 0xf2ecdc, roughness: 0.18, clearcoat: 1 }),
};

const loaded = new Map();

export async function loadModels(files) {
  const loader = new GLTFLoader();
  await Promise.all(files.map(async (file) => {
    try {
      const { scene } = await loader.loadAsync(file);
      scene.traverse((o) => { if (o.isMesh) o.material = MATERIALS[o.material.name] ?? o.material; });
      loaded.set(file, scene);
    } catch (err) {
      console.warn(`Could not load ${file}`, err);   // the piece falls back to its built-in shape
    }
  }));
}

// A fresh copy with its own geometry, since viewers dispose of what they show.
export function copyModel(file) {
  const copy = loaded.get(file)?.clone(true);
  copy?.traverse((o) => { if (o.isMesh) o.geometry = o.geometry.clone(); });
  return copy;
}
