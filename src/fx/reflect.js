// Planar reflections: a blurred, Fresnel-weighted polished floor and one fitting mirror.
import * as THREE from 'three';
import { Reflector } from 'three/examples/jsm/objects/Reflector.js';
import { MAT } from '../materials.js';
import { Q } from './quality.js';

const FLOOR_SHADER = {
  name: 'BlurredFloorReflection',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, tRough: { value: null }, uStrength: { value: 1 } },
  vertexShader: /* glsl */`
    uniform mat4 textureMatrix; varying vec4 vProj; varying vec3 vWorld; varying vec2 vUv;
    void main() {
      vUv = uv;
      vProj = textureMatrix * vec4(position, 1.0);
      vWorld = (modelMatrix * vec4(position, 1.0)).xyz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }`,
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse, tRough; uniform vec3 color; uniform float uStrength;
    varying vec4 vProj; varying vec3 vWorld; varying vec2 vUv;
    void main() {
      float rough = texture2D(tRough, vUv).g;
      vec2 base = vProj.xy / vProj.w;
      float spread = 0.002 + rough * 0.018;
      vec3 sum = vec3(0.0); float total = 0.0;
      for (int i = 0; i < 16; i++) {
        float r = sqrt((float(i) + 0.5) / 16.0), a = float(i) * 2.39996;
        float w = 1.0 - r * 0.5;
        sum += texture2D(tDiffuse, base + vec2(cos(a), sin(a) * 1.8) * r * spread).rgb * w;
        total += w;
      }
      vec3 view = normalize(cameraPosition - vWorld);
      float fresnel = 0.07 + 0.55 * pow(1.0 - clamp(view.y, 0.0, 1.0), 3.0);
      gl_FragColor = vec4(sum / total, fresnel * (1.0 - rough) * uStrength);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};

// A reflection is a second drawing of the whole shop. While the viewer is not
// moving, the last one is good for a few frames.
function restWhenStill(reflector) {
  const redraw = reflector.onBeforeRender;
  const seen = new THREE.Matrix4();
  let age = 0;
  reflector.onBeforeRender = function (renderer, scene, camera, ...rest) {
    if (seen.equals(camera.matrixWorld) && ++age < 4) return;
    seen.copy(camera.matrixWorld);
    age = 0;
    redraw.call(this, renderer, scene, camera, ...rest);
  };
}

export function createReflections(scene, floorRough) {
  if (!Q.reflection) return { floor: null };
  const w = Math.round(innerWidth * Q.reflection), h = Math.round(innerHeight * Q.reflection);
  const floor = new Reflector(new THREE.PlaneGeometry(12, 19), { shader: FLOOR_SHADER, textureWidth: w, textureHeight: h, clipBias: 0.002, multisample: 0 });
  floor.material.uniforms.tRough.value = floorRough;
  floor.material.transparent = true;
  floor.material.depthWrite = false;
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0.0015;
  floor.userData.noAO = true;
  scene.add(floor);
  restWhenStill(floor);

  if (Q.mirror) {   // full-length mirror beside the sofas
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.2, 0.86), MAT.brass);
    frame.position.set(5.89, 1.14, 7.85);
    const glass = new Reflector(new THREE.PlaneGeometry(0.76, 2.1), { textureWidth: 512, textureHeight: 1024, color: 0xd9dedf });
    glass.position.set(5.855, 1.14, 7.85);
    glass.rotation.y = -Math.PI / 2;
    glass.userData.noAO = true;
    scene.add(frame, glass);
    restWhenStill(glass);
  }
  return { floor };
}
