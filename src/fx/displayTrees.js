// The three fractal trees of the showroom: jewellery tree, and gold wall art (olive trees live in furniture.js).
import * as THREE from 'three';
import { MAT } from '../materials.js';
import { makeProductMesh } from '../jewelry.js';
import { growSkeleton, branchMesh } from './fractalTree.js';
import { disposeGeometries } from './merge.js';
import { COUNTER } from '../layout.js';
import { REDUCED_MOTION } from './quality.js';

const HUNG = ['ring-solitaire', 'ring-sapphire', 'ring-rose', 'ring-emerald', 'ear-studs', 'ring-eternity', 'ring-onyx'];

export function createTrees(scene, clickables) {
  // 1. jewellery tree on the north counter
  const jewels = new THREE.Group();
  jewels.position.set(4.2, COUNTER.height, -6.32);
  scene.add(jewels);
  const base = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.03, 32), MAT.stone);
  base.position.set(4.2, COUNTER.height + 0.015, -6.32);
  scene.add(base);
  clickables.push(jewels);

  function hang(seed) {
    disposeGeometries(jewels);
    jewels.clear();
    const { segments, tips, rand } = growSkeleton({ seed, depth: 4, spread: 0.75, length: 0.17, radius: 0.013, gravity: 0.08 });
    jewels.add(branchMesh(segments, MAT.gold));
    for (let i = 0; i < HUNG.length && tips.length; i++) {
      const [tip] = tips.splice(Math.floor(rand() * tips.length), 1);
      const piece = makeProductMesh(HUNG[i]);
      const earring = HUNG[i].startsWith('ear');
      piece.scale.setScalar(earring ? 0.8 : 2);
      piece.position.copy(tip.pos);
      piece.position.y -= earring ? 0.085 : 0.018;
      piece.rotation.y = rand() * 1.2 - 0.6;
      piece.traverse((o) => { o.userData.productId = HUNG[i]; });
      jewels.add(piece);
    }
  }

  // 3. backlit gold tree on the wall above the middle sofa
  const art = new THREE.Group();
  art.position.set(5.82, 0.98, 1.9);
  art.rotation.y = -Math.PI / 2;
  scene.add(art);
  const halo = new THREE.Mesh(new THREE.CircleGeometry(1.0, 64), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.86, 0.79, 0.66) }));
  halo.position.set(0, 1.25, -0.04);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.02, 0.03, 12, 96), MAT.brass);
  ring.position.copy(halo.position);
  art.add(halo, ring);
  let branches = null, total = 0, growth = 1;

  function paint(seed) {
    if (branches) { art.remove(branches); branches.geometry.dispose(); branches.dispose(); }
    const { segments } = growSkeleton({ seed, depth: 7, branches: 2, spread: 0.55, length: 0.52, lengthFalloff: 0.78, radius: 0.05, radiusFalloff: 0.68, gravity: 0, flat: true });
    branches = branchMesh(segments, MAT.gold);
    branches.position.y = 0.2;
    total = segments.length;
    branches.count = Math.ceil(total * growth);
    art.add(branches);
  }

  hang(31);
  paint(35);
  return {
    regrow(seed) { hang(seed); paint(seed + 4); },
    startGrowth() { if (!REDUCED_MOTION) { growth = 0; branches.count = 1; } },
    update(dt) {
      if (growth >= 1) return;
      growth = Math.min(1, growth + dt / 6);
      branches.count = Math.max(1, Math.ceil(total * growth * growth));
    },
  };
}
