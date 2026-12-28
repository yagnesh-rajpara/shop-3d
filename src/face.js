// Alex's face: blinking, lip movement while speaking, smile and eyebrows,
// driven through the morph targets stored in salesperson.glb.
export function createFace(mesh) {
  const index = mesh.morphTargetDictionary;
  const set = (name, value) => {
    if (name in index) mesh.morphTargetInfluences[index[name]] = value;
  };
  const ease = (from, to, rate, dt) => from + (to - from) * (1 - Math.exp(-rate * dt));

  let t = 0, nextBlink = 1.5, blinkAt = -1, talkLeft = 0;
  let mouth = 0, smile = 0.3, brow = 0;

  return {
    say(text) {
      talkLeft = Math.min(7, 0.6 + (text?.length || 20) * 0.045);
    },
    // returns how much Alex is talking right now (0..1)
    update(dt, state) {
      t += dt;
      // blink every few seconds, now and then twice in a row
      if (t > nextBlink) {
        blinkAt = t;
        nextBlink = t + (Math.random() < 0.15 ? 0.3 : 2 + Math.random() * 3.5);
      }
      const since = (t - blinkAt) / 0.17;
      set('blink', blinkAt >= 0 && since < 1 ? Math.sin(since * Math.PI) : 0);

      talkLeft = Math.max(0, talkLeft - dt);
      const talking = talkLeft > 0 ? Math.min(1, talkLeft * 3) : 0;
      // uneven syllables with short pauses between words
      const syllable = Math.abs(Math.sin(t * 9.1) * 0.6 + Math.sin(t * 14.7) * 0.4);
      const word = Math.sin(t * 2.3) + Math.sin(t * 3.7) > -0.9 ? 1 : 0.1;
      mouth = ease(mouth, talking * syllable * word, 22, dt);
      set('mouthOpen', mouth);

      smile = ease(smile, state === 'wave' ? 0.95 : talking ? 0.4 : 0.28 + Math.sin(t * 0.3) * 0.08, 4, dt);
      set('smile', smile);
      brow = ease(brow, state === 'wave' ? 0.7 : talking * Math.max(0, Math.sin(t * 1.9)) * 0.55, 5, dt);
      set('browUp', brow);
      return talking;
    },
  };
}

// Stretched lips alone look odd: shade the gap between them as the mouth opens.
export function addMouthShadow(material, mesh) {
  const open = { value: 0 };
  const before = material.onBeforeCompile;
  const oldKey = material.customProgramCacheKey.bind(material);
  material.onBeforeCompile = (shader, renderer) => {
    before.call(material, shader, renderer);
    shader.uniforms.uMouth = open;
    shader.vertexShader = 'varying vec3 vRest;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vRest = position;');
    shader.fragmentShader = 'uniform float uMouth; varying vec3 vRest;\n' + shader.fragmentShader
      .replace('#include <map_fragment>', `#include <map_fragment>
  float gap = (1.0 - smoothstep(0.0006, 0.0021, abs(vRest.y - 0.7513))) * (1.0 - smoothstep(0.018, 0.029, abs(vRest.x))) * step(0.055, vRest.z);
  diffuseColor.rgb *= 1.0 - 0.85 * gap * smoothstep(0.02, 0.5, uMouth);`);
  };
  material.customProgramCacheKey = () => oldKey() + 'mouth';
  material.needsUpdate = true;
  const slot = mesh.morphTargetDictionary.mouthOpen;
  mesh.onBeforeRender = () => { open.value = mesh.morphTargetInfluences[slot]; };
}
