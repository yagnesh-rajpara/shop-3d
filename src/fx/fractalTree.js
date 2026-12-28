// Seeded recursive (L-system style) trees drawn with instanced branches and leaves.
import * as THREE from 'three';
import { mulberry32 } from '../rng.js';
import { maskTexture } from './textures.js';
import { REDUCED_MOTION } from './quality.js';

export const wind = { value: 0 };

export function growSkeleton({
  seed = 1, depth = 5, spread = 0.6, branches = 3, length = 0.4, lengthFalloff = 0.74,
  radius = 0.035, radiusFalloff = 0.66, twist = 2.4, gravity = 0.06, flat = false,
}) {
  const rand = mulberry32(seed);
  const segments = [], tips = [];
  let level = [{ pos: new THREE.Vector3(), dir: new THREE.Vector3(0, 1, 0), length, radius, spin: rand() * 6.28 }];
  // breadth first, so revealing instances in order looks like growth
  for (let d = 0; d < depth; d++) {
    const next = [];
    for (const b of level) {
      const end = b.pos.clone().addScaledVector(b.dir, b.length);
      segments.push({ from: b.pos, dir: b.dir, length: b.length, radius: b.radius });
      if (d === depth - 1) { tips.push({ pos: end, dir: b.dir }); continue; }
      const side = new THREE.Vector3(0, 0, 1).cross(b.dir);
      if (side.lengthSq() < 1e-4) side.set(1, 0, 0);
      side.normalize();
      for (let i = 0; i < branches; i++) {
        const bend = spread * (0.7 + rand() * 0.6);
        let dir;
        if (flat) {
          const a = (i / Math.max(1, branches - 1) - 0.5) * 2 * bend + (rand() - 0.5) * 0.25;
          dir = b.dir.clone().applyAxisAngle(new THREE.Vector3(0, 0, 1), a);
        } else {
          const axis = side.clone().applyAxisAngle(b.dir, b.spin + (i / branches) * 6.283 + twist * d);
          dir = b.dir.clone().applyAxisAngle(axis, bend);
        }
        dir.y -= gravity * d;
        next.push({
          pos: end, dir: dir.normalize(), radius: b.radius * radiusFalloff,
          length: b.length * lengthFalloff * (0.85 + rand() * 0.3), spin: rand() * 6.28,
        });
      }
    }
    level = next;
  }
  return { segments, tips, rand };
}

export function branchMesh(segments, material) {
  const geo = new THREE.CylinderGeometry(0.66, 1, 1, 6, 1, true);
  geo.translate(0, 0.5, 0);
  const mesh = new THREE.InstancedMesh(geo, material, segments.length);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), s = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  segments.forEach((b, i) => {
    q.setFromUnitVectors(up, b.dir);
    mesh.setMatrixAt(i, m.compose(b.from, q, s.set(b.radius, b.length * 1.04, b.radius)));
  });
  mesh.castShadow = true;
  return mesh;
}

let leafMaterial = null, leafDepth = null;
function leafMaterials() {
  if (leafMaterial) return;
  // pointed olive leaf with a midrib, as an alpha mask
  const mask = maskTexture(64, 128, (ctx) => {
    ctx.beginPath();
    ctx.moveTo(32, 2);
    ctx.quadraticCurveTo(62, 64, 32, 126);
    ctx.quadraticCurveTo(2, 64, 32, 2);
    ctx.fill();
  });
  const sway = (shader) => {
    shader.uniforms.uWind = wind;
    shader.vertexShader = 'uniform float uWind;\n' + shader.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>
      float phase = instanceMatrix[3].x * 7.0 + instanceMatrix[3].z * 5.0 + instanceMatrix[3].y * 3.0;
      transformed.x += sin(uWind * 1.7 + phase) * 0.14 * (position.y + 0.5);
      transformed.z += cos(uWind * 1.3 + phase) * 0.10 * (position.y + 0.5);`);
  };
  leafMaterial = new THREE.MeshStandardMaterial({
    alphaMap: mask, alphaTest: 0.2, side: THREE.DoubleSide, roughness: 0.75,
    emissive: 0x1b2a12, emissiveIntensity: 0.3,   // light passing through the leaf
  });
  leafMaterial.alphaToCoverage = true;
  leafMaterial.onBeforeCompile = sway;
  leafDepth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, alphaMap: mask, alphaTest: 0.2 });
  leafDepth.onBeforeCompile = sway;
}

export function oliveTree(seed, barkMaterial) {
  leafMaterials();
  const { segments, tips, rand } = growSkeleton({ seed, depth: 5, spread: 0.52, length: 0.4, lengthFalloff: 0.76, radius: 0.05, radiusFalloff: 0.66, gravity: 0.025 });
  const group = new THREE.Group();
  group.add(branchMesh(segments, barkMaterial));

  // sprigs all along the two outer generations, plus a dense cluster at every tip
  const spots = [];
  const scatter = (centre, count, radius) => {
    for (let i = 0; i < count; i++) {
      // uniform inside a ball, so the crown has volume rather than shells
      const r = radius * Math.cbrt(rand()), a = rand() * 6.283, b = Math.acos(2 * rand() - 1);
      spots.push(new THREE.Vector3(
        centre.x + r * Math.sin(b) * Math.cos(a),
        centre.y + r * Math.cos(b) * 0.8,
        centre.z + r * Math.sin(b) * Math.sin(a),
      ));
    }
  };
  for (const segment of segments.slice(-108)) {
    scatter(segment.from.clone().addScaledVector(segment.dir, segment.length * 0.6), 14, 0.1);
  }
  for (const tip of tips) scatter(tip.pos, 30, 0.13);

  const leaves = new THREE.InstancedMesh(new THREE.PlaneGeometry(0.032, 0.085), leafMaterial, spots.length);
  const dummy = new THREE.Object3D(), colour = new THREE.Color();
  spots.forEach((p, i) => {
    dummy.position.copy(p);
    dummy.rotation.set((rand() - 0.5) * 2.2, rand() * 6.283, (rand() - 0.5) * 2.2);
    dummy.scale.setScalar(0.75 + rand() * 0.5);
    dummy.updateMatrix();
    leaves.setMatrixAt(i, dummy.matrix);
    // olive: deep green with a few silvery undersides
    const silver = rand() < 0.18;
    leaves.setColorAt(i, colour.setHSL(0.22 + rand() * 0.05, silver ? 0.14 : 0.32, silver ? 0.5 : 0.17 + rand() * 0.17));
  });
  leaves.castShadow = true;
  leaves.customDepthMaterial = leafDepth;
  group.add(leaves);
  return group;
}

export function tickWind(dt) {
  if (!REDUCED_MOTION) wind.value += dt;
}
