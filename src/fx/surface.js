// Fresnel rim light and cheap subsurface scattering, added to standard materials.
import * as THREE from 'three';

function patch(material, key, uniforms, header, body) {
  const before = material.onBeforeCompile;
  const oldKey = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    Object.assign(shader.uniforms, uniforms);
    shader.fragmentShader = header + shader.fragmentShader
      .replace('#include <opaque_fragment>', `#include <opaque_fragment>\n${body}`);
  };
  material.customProgramCacheKey = () => oldKey() + key;
  material.needsUpdate = true;
  return material;
}

export function addFresnel(material, { color = 0xffffff, power = 3, intensity = 0.3, alpha = 0 } = {}) {
  return patch(material, 'fresnel', {
    uRimColor: { value: new THREE.Color(color) }, uRimPower: { value: power },
    uRimGain: { value: intensity }, uRimAlpha: { value: alpha },
  }, 'uniform vec3 uRimColor; uniform float uRimPower, uRimGain, uRimAlpha;\n', /* glsl */`
    float rim = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), uRimPower);
    gl_FragColor.rgb += uRimColor * rim * uRimGain;
    gl_FragColor.a = min(1.0, gl_FragColor.a + rim * uRimAlpha);`);
}

// Light that seeps through: a tinted wrap term towards the edges. With skinOnly,
// only warm skin-coloured texels get it, so a suit or shirt is left alone.
export function addScatter(material, { tint = 0xff6a45, strength = 0.25, skinOnly = false } = {}) {
  return patch(material, skinOnly ? 'sss-skin' : 'sss', {
    uSssTint: { value: new THREE.Color(tint) }, uSssGain: { value: strength },
  }, 'uniform vec3 uSssTint; uniform float uSssGain;\n', /* glsl */`
    float wrap = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 1.6) * 0.8 + 0.2;
    ${skinOnly ? 'vec3 dc = diffuseColor.rgb; float mask = smoothstep(0.04, 0.14, dc.r - dc.b) * step(dc.b, dc.g) * step(dc.g, dc.r);' : 'float mask = 1.0;'}
    gl_FragColor.rgb += diffuseColor.rgb * uSssTint * wrap * uSssGain * mask;`);
}

// Gold rim on whatever is under the pointer.
export function createHighlighter() {
  const glowing = new Map();
  let current = null, swapped = [];
  const rimmed = (m) => {
    if (!m.isMeshStandardMaterial) return m;
    if (!glowing.has(m)) glowing.set(m, addFresnel(m.clone(), { color: 0xffc766, power: 3, intensity: 0.5 }));
    return glowing.get(m);
  };
  return (object) => {
    if (object === current) return;
    for (const [mesh, material] of swapped) mesh.material = material;
    swapped = [];
    current = object;
    object?.traverse((o) => {
      if (!o.isMesh || o.isSkinnedMesh || Array.isArray(o.material) || !o.material.visible) return;
      swapped.push([o, o.material]);
      o.material = rimmed(o.material);
    });
  };
}
