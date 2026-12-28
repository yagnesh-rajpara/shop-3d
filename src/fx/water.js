// Water caustics: a gold-rimmed water feature by the entrance, and "diamond fire" on the tray.
import * as THREE from 'three';
import { MAT } from '../materials.js';
import { NOISE_GLSL } from './noise.js';
import { REDUCED_MOTION } from './quality.js';

export const waterTime = { value: 0 };
const VERT = 'varying vec2 vUv; varying vec3 vW; void main() { vUv = uv; vW = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }';

export function causticMaterial({ color = 0xbfe9ff, scale = 6, gain = 1, round = false } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: { uTime: waterTime, uColor: { value: new THREE.Color(color) }, uScale: { value: scale }, uGain: { value: gain }, uRound: { value: round ? 1 : 0 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: VERT,
    fragmentShader: /* glsl */`
      uniform float uTime, uScale, uGain, uRound; uniform vec3 uColor; varying vec2 vUv;
      ${NOISE_GLSL}
      void main() {
        float c = nCaustic(vUv * uScale + nValue(vUv * 3.0 + uTime * 0.2), uTime * 1.4)
                + nCaustic(vUv * uScale * 1.7 - uTime * 0.11, uTime * 1.1) * 0.6;
        float edge = mix(1.0, smoothstep(0.5, 0.15, length(vUv - 0.5)), uRound);
        float soft = smoothstep(0.0, 0.12, vUv.x) * smoothstep(1.0, 0.88, vUv.x) * smoothstep(0.0, 0.12, vUv.y) * smoothstep(1.0, 0.7, vUv.y);
        gl_FragColor = vec4(uColor, clamp(c, 0.0, 1.0) * uGain * edge * mix(soft, 1.0, uRound));
      }`,
  });
}

export function createWaterFeature(scene, obstacles) {
  const x = 3.7, z = 8.85, w = 1.5, d = 0.55;
  const g = new THREE.Group();
  const box = (bw, bh, bd, mat, px, py, pz) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), mat);
    m.position.set(px, py, pz);
    m.castShadow = true;
    g.add(m);
  };
  box(w, 0.08, d, MAT.charcoal, 0, 0.3, 0);
  box(w - 0.3, 0.3, d - 0.2, MAT.charcoal, 0, 0.13, 0);
  for (const s of [-1, 1]) {
    box(w, 0.14, 0.04, MAT.brass, 0, 0.41, s * (d / 2 - 0.02));
    box(0.04, 0.14, d, MAT.brass, s * (w / 2 - 0.02), 0.41, 0);
  }
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.08, d - 0.08), new THREE.MeshStandardMaterial({ color: 0x2f5560, roughness: 0.6 }));
  bed.rotation.x = -Math.PI / 2;
  bed.position.y = 0.345;
  const light = new THREE.Mesh(bed.geometry, causticMaterial({ scale: 7, gain: 1.1 }));
  light.rotation.x = -Math.PI / 2;
  light.position.y = 0.347;

  const water = new THREE.Mesh(
    new THREE.PlaneGeometry(w - 0.08, d - 0.08),
    new THREE.ShaderMaterial({
      uniforms: { uTime: waterTime }, transparent: true, depthWrite: false, vertexShader: VERT,
      fragmentShader: /* glsl */`
        uniform float uTime; varying vec3 vW;
        ${NOISE_GLSL}
        float h(vec2 p) { return nFbm(p * 5.0 + uTime * vec2(0.25, 0.18)) + nFbm(p * 9.0 - uTime * vec2(0.2, 0.3)) * 0.5; }
        void main() {
          vec2 p = vW.xz;
          vec3 n = normalize(vec3(h(p) - h(p + vec2(0.02, 0.0)), 0.09, h(p) - h(p + vec2(0.0, 0.02))));
          vec3 v = normalize(cameraPosition - vW);
          float fres = pow(1.0 - clamp(dot(n, v), 0.0, 1.0), 4.0);
          float spark = pow(max(dot(reflect(-normalize(vec3(0.3, 1.0, -0.4)), n), v), 0.0), 60.0);
          vec3 col = mix(vec3(0.35, 0.62, 0.68), vec3(0.95, 0.97, 1.0), fres) + spark * 2.5;
          gl_FragColor = vec4(col, 0.22 + fres * 0.6 + spark);
        }`,
    })
  );
  water.rotation.x = -Math.PI / 2;
  water.position.y = 0.43;

  // light thrown up onto the wall behind the basin
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.5), causticMaterial({ scale: 5, gain: 0.55, color: 0x9fdcff }));
  wall.position.set(0, 1.25, 9.41 - z);
  wall.rotation.y = Math.PI;
  for (const m of [light, water, wall]) m.userData.noAO = true;
  g.add(bed, light, water, wall);
  g.position.set(x, 0, z);
  scene.add(g);
  obstacles.push({ minX: x - w / 2, maxX: x + w / 2, minZ: z - d / 2, maxZ: 9.5 });
}

export function tickWater(dt) {
  if (!REDUCED_MOTION) waterTime.value += dt;
}
