// Puts every effect together. main.js only calls update() and render().
import * as THREE from 'three';
import { Q, QUALITY_NAME, REDUCED_MOTION } from './quality.js';
import { createPost, TONE_MAPPINGS } from './post.js';
import { createReflections } from './reflect.js';
import { createAtmosphere, createContactShadows, createGlints } from './atmosphere.js';
import { createWaterFeature, tickWater } from './water.js';
import { createDecor } from './decor.js';
import { createTrees } from './displayTrees.js';
import { tickWind } from './fractalTree.js';
import { addFresnel, createHighlighter } from './surface.js';
import { createPanel } from './panel.js';
import { floorWear } from './textures.js';
import { GLASS } from '../materials.js';
import { SPOTS } from '../room.js';
import { SEATS } from '../layout.js';

export function createEffects({ renderer, scene, camera, salesperson, obstacles, clickables, inspectPoints }) {
  addFresnel(GLASS, { color: 0xdfeaf2, power: 4, intensity: 0.4, alpha: 0.16 });
  createDecor(scene, obstacles);
  createWaterFeature(scene, obstacles);
  const trees = createTrees(scene, clickables);
  const reflections = createReflections(scene, floorWear());
  const atmosphere = createAtmosphere(scene, SPOTS);
  const contacts = createContactShadows(scene, [
    ...SEATS.filter((s) => s.zone !== 'lounge').map((s) => [s.x, s.z, 0.85, 0.85]),
    ...SEATS.filter((s) => s.zone === 'lounge').map((s) => [5.4, s.z, 1.6, 3.6]),
    [5.3, -4.5, 1.1, 1.1], [5.3, 8.7, 1.0, 1.0], [3.7, 8.85, 2.1, 1.1], [1.9, 0.4, 1.3, 1.3],
  ]);
  const glints = createGlints(scene, Object.entries(inspectPoints)
    .filter(([id]) => id.startsWith('ring') || id.startsWith('ear') || id === 'brace-tennis')
    .map(([, p]) => p.target.clone().add(new THREE.Vector3(0, 0.035, 0))));

  // small things are left out of the floor reflection: they cost draws and cannot be seen in it
  camera.layers.enable(1);
  camera.layers.enable(2);
  const sphere = new THREE.Sphere();
  scene.traverse((o) => {
    if (!o.isMesh || o.isInstancedMesh || o.isSkinnedMesh) return;
    o.geometry.computeBoundingSphere();
    sphere.copy(o.geometry.boundingSphere).applyMatrix4(o.matrixWorld);
    if (o.geometry.boundingSphere.radius * Math.max(o.scale.x, o.scale.y, o.scale.z) < 0.07) o.layers.set(1);
  });

  const post = createPost(renderer, scene, camera);
  const highlight = createHighlighter();

  // soft shadows are only redrawn a few times a second unless someone is walking
  const sun = scene.getObjectByProperty('isDirectionalLight', true);
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
  sun.shadow.normalBias = 0.02;
  let frame = 0, t = 0, slow = 0, frames = 0;
  const last = new THREE.Vector3();

  const panel = createPanel({
    toneMappings: TONE_MAPPINGS,
    onTone: (mapping) => { renderer.toneMapping = mapping; },
    onSeed: (seed) => { trees.regrow(seed); sun.shadow.needsUpdate = true; },
    toggles: [
      ...(post.bloom ? [['Bloom', (on) => { post.bloom.enabled = on; }]] : []),
      ...(post.ao ? [['Ambient occlusion', (on) => { post.ao.enabled = on; }]] : []),
      ...(reflections.floor ? [['Floor reflection', (on) => { reflections.floor.visible = on; }]] : []),
      ...(Q.fog ? [['Light beams & dust', (on) => { atmosphere.group.visible = on; }]] : []),
    ],
  });

  // if frames stay slow, give up the costliest effects one at a time
  const relief = [
    ['Ambient occlusion', post.ao], ['Floor reflection', reflections.floor],
    ['Light beams & dust', atmosphere.group], ['Bloom', post.bloom],
  ].filter(([, effect]) => effect && QUALITY_NAME !== 'high');
  let sluggish = 0;

  return {
    highlight,
    enter: () => trees.startGrowth(),
    update(dt, seated, rawDt) {
      t += dt;
      tickWater(dt);
      tickWind(dt);
      atmosphere.update(dt);
      trees.update(dt);
      glints.update(camera, t);
      contacts.follower.position.set(salesperson.root.position.x, 0.004, salesperson.root.position.z);
      const walking = last.distanceToSquared(salesperson.root.position) > 1e-7;
      last.copy(salesperson.root.position);
      if (walking || ++frame % 10 === 0) sun.shadow.needsUpdate = true;
      // eyes adjust a little when leaning in over the tray
      const exposure = seated ? 0.9 : 0.96;
      renderer.toneMappingExposure += (exposure - renderer.toneMappingExposure) * Math.min(1, dt * 2);
      // frame time read-out (throttled background tabs are ignored)
      if (rawDt < 0.2) { slow += rawDt; frames++; }
      if (frames >= 30) {
        const ms = slow / frames * 1000;
        panel.fps(`${ms.toFixed(1)} ms per frame`);
        sluggish = ms > 45 && !document.hidden ? sluggish + 1 : 0;
        if (sluggish >= 4 && relief.length) {
          const [name, effect] = relief.shift();
          panel.uncheck(name);   // the panel shows what was switched off, and can turn it back on
          if ('enabled' in effect) effect.enabled = false; else effect.visible = false;
          sluggish = 0;
        }
        slow = frames = 0;
      }
    },
    render: () => post.render(),
    setSize: (w, h) => post.setSize(w, h),
    reducedMotion: REDUCED_MOTION,
  };
}
