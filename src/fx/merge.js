// Draw-call reduction: meshes that never move relative to each other and share a
// material are baked into one. Also frees geometry that is thrown away.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const mergeable = (o) => o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && !o.isReflector
  && !Array.isArray(o.material) && !o.material.transparent && o.material.visible && !o.material.isShaderMaterial
  && !o.customDepthMaterial && o.visible && o.children.length === 0;

// Merge the given meshes (all below `root`) into one mesh per material, added to `root`.
function bake(root, meshes) {
  root.updateMatrixWorld(true);
  const toRoot = root.matrixWorld.clone().invert();
  const groups = new Map();
  for (const m of meshes) {
    const key = [m.material.uuid, m.castShadow, m.receiveShadow, m.layers.mask, !!m.userData.noAO].join();
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(m);
  }
  for (const list of groups.values()) {
    if (list.length < 2) continue;
    const parts = list.map((m) => {
      const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const name of Object.keys(g.attributes)) {
        if (name !== 'position' && name !== 'normal' && name !== 'uv' && !(name === 'color' && m.material.vertexColors)) g.deleteAttribute(name);
      }
      g.clearGroups();
      return g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(toRoot, m.matrixWorld));
    });
    // merging needs the same attributes on every part: keep only those they all have
    for (const name of new Set(parts.flatMap((g) => Object.keys(g.attributes)))) {
      if (!parts.every((g) => g.attributes[name])) for (const g of parts) g.deleteAttribute(name);
    }
    const geometry = mergeGeometries(parts);
    for (const g of parts) g.dispose();
    if (!geometry) continue;
    const [first] = list;
    const merged = new THREE.Mesh(geometry, first.material);
    Object.assign(merged.userData, first.userData);
    merged.castShadow = first.castShadow;
    merged.receiveShadow = first.receiveShadow;
    merged.layers.mask = first.layers.mask;
    for (const m of list) m.removeFromParent();
    root.add(merged);
  }
  return root;
}

// Everything inside a group, at any depth (a chair, a ring, a necklace on its bust).
export function mergeGroup(group) {
  const meshes = [];
  group.traverse((o) => { if (o !== group && mergeable(o)) meshes.push(o); });
  return bake(group, meshes);
}

// Loose meshes placed straight into the scene (walls, coves, lamps, trim).
export function mergeLoose(scene, meshes) {
  bake(scene, meshes.filter((m) => m.parent === scene && mergeable(m)));
}

export function disposeGeometries(object) {
  object.traverse((o) => {
    if (!o.isMesh || o.isSprite) return;
    o.geometry.dispose();
    // label plates carry their own engraved texture
    for (const m of Array.isArray(o.material) ? o.material : []) {
      if (m.userData.own) { m.map?.dispose(); m.dispose(); }
    }
  });
}
