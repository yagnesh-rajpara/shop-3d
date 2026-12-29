// Composer: scene → ambient occlusion → bloom → ACES tone mapping → colour grade.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { Q } from './quality.js';

const GRADE = {
  uniforms: { tDiffuse: { value: null } },
  vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
  fragmentShader: /* glsl */`
    uniform sampler2D tDiffuse; varying vec2 vUv;
    void main() {
      vec3 c = texture2D(tDiffuse, vUv).rgb;
      c = mix(c, c * c * (3.0 - 2.0 * c), 0.12);                          // gentle contrast
      c *= mix(vec3(1.0), vec3(1.015, 1.0, 0.97), smoothstep(0.35, 0.9, c.g) * (1.0 - smoothstep(0.9, 1.0, c.g)));
      c *= 1.0 - 0.22 * pow(length(vUv - 0.5) * 1.25, 2.6);              // soft vignette
      gl_FragColor = vec4(c, 1.0);
    }`,
};

export const TONE_MAPPINGS = { Neutral: THREE.NeutralToneMapping, ACES: THREE.ACESFilmicToneMapping, AgX: THREE.AgXToneMapping };

export function createPost(renderer, scene, camera) {
  if (!Q.post) {
    return { render: () => renderer.render(scene, camera), setSize() {}, ao: null, bloom: null };
  }
  const size = renderer.getDrawingBufferSize(new THREE.Vector2());
  const target = new THREE.WebGLRenderTarget(size.x, size.y, { type: THREE.HalfFloatType, samples: Q.smooth });   // edge smoothing
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));

  let ao = null;
  if (Q.ao) {
    ao = new GTAOPass(scene, camera, size.x, size.y);
    ao.updateGtaoMaterial({ radius: 0.3, distanceExponent: 1.4, thickness: 0.6, scale: 1.1, samples: 10 });
    ao.blendIntensity = 0.85;
    // soft shadow needs no fine detail: working at half size costs a quarter as much
    const fullSize = ao.setSize.bind(ao);
    ao.setSize = (w, h) => fullSize(Math.ceil(w / 2), Math.ceil(h / 2));
    // glass, light cones and invisible click boxes must not cast occlusion
    const hide = ao._overrideVisibility.bind(ao);
    ao._overrideVisibility = () => {
      hide();
      scene.traverse((o) => {
        if (!o.isMesh || !o.visible || Array.isArray(o.material)) return;
        if (o.userData.noAO || o.material.transparent || o.material.visible === false) {
          o.visible = false;
          ao._visibilityCache.push(o);
        }
      });
    };
    composer.addPass(ao);                  // (this also applies the half size)
  }
  let bloom = null;
  if (Q.bloom) {
    // high threshold: only lamps, cove strips and glints glow, never white walls
    bloom = new UnrealBloomPass(size.clone().multiplyScalar(0.5), 0.32, 0.35, 1.7);
    composer.addPass(bloom);
  }
  composer.addPass(new OutputPass());
  composer.addPass(new ShaderPass(GRADE));

  return {
    ao, bloom,
    render: () => composer.render(),
    setSize: (w, h) => { composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(w, h); },
  };
}
