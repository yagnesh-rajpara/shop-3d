import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { buildAnatomicalHuman } from './humanBuilder.js';
import { addFresnel, addScatter } from './fx/surface.js';
import { createFace, addMouthShadow } from './face.js';
import { SECTIONS, STAFF_CORNER, staffSpot, toWorld } from './layout.js';

const behindCounter = (section, u = 0) => {
  const at = staffSpot(section, u);
  const front = toWorld(section, u, 3);
  return { pos: new THREE.Vector3(at.x, 0, at.z), look: new THREE.Vector3(front.x, 1.3, front.z) };
};
const [rings, earrings, bangles, bridal, necklaces] = SECTIONS;

export const SALESPERSON_SPOTS = {
  entrance: behindCounter(earrings, 0.9),
  rings: behindCounter(rings),
  earrings: behindCounter(earrings),
  bangles: behindCounter(bangles),
  bridal: behindCounter(bridal),
  necklaces: behindCounter(necklaces, 0.27),   // between two busts
  lounge: behindCounter(rings, -1.6),
};

function lerpAngle(a, b, t) {
  const TWO_PI = Math.PI * 2;
  let d = (b - a) % TWO_PI;
  if (d > Math.PI) d -= TWO_PI;
  if (d < -Math.PI) d += TWO_PI;
  return a + d * t;
}

function damp(cur, target, lambda, dt) {
  return cur + (target - cur) * (1 - Math.exp(-lambda * dt));
}

// lets the welcome screen show how far the model has loaded
const tell = (type, detail) => window.dispatchEvent(new CustomEvent(type, { detail }));

export function createSalesperson(scene) {
  const root = new THREE.Group();
  root.position.copy(SALESPERSON_SPOTS.entrance.pos);
  scene.add(root);

  const { group: body, bones: B } = buildAnatomicalHuman();
  root.add(body);

  const hitMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.32, 0.32, 1.82, 12),
    new THREE.MeshBasicMaterial({ visible: false })
  );
  hitMesh.position.y = 0.91;
  hitMesh.userData.isSalesperson = true;
  root.add(hitMesh);

  let state = 'idle'; // 'idle' | 'wave' | 'walk' | 'present' | 'speak'
  let stateTime = 0;
  let walkCycle = 0;
  let queue = [];
  let targetLook = SALESPERSON_SPOTS.entrance.look.clone();
  let onArriveCb = null;
  const WALK_SPEED = 1.85;

  let glbModel = null, glbBaseY = 0, glbBaseScale = 1;
  let glbBones = null;
  let glbHipsBaseY = 0.95;
  let glbMixer = null, glbActions = {}, activeGlbAction = null;
  let glbNeck = null, glbHead = null;
  let face = null, headYaw = 0, clock = 0;

  function playGlbState(name) {
    if (!glbMixer) return;
    const next = glbActions[name] || glbActions.idle;
    if (!next || next === activeGlbAction) return;
    next.reset().fadeIn(0.25).play();
    activeGlbAction?.fadeOut(0.25);
    activeGlbAction = next;
  }

  fetch('./models/manifest.json')
    .then((r) => (r.ok ? r.json() : null))
    .then((cfg) => {
      if (!cfg?.url) { tell('alex-ready'); return; }
      body.visible = false;
      const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
      loader.load(cfg.url, (gltf) => {
        const model = gltf.scene;
        const box = new THREE.Box3().setFromObject(model);
        const h = Math.max(box.max.y - box.min.y, 0.01);
        const scale = 1.78 / h;
        model.scale.setScalar(scale);
        const yOff = -box.min.y * scale;
        model.position.y = yOff;

        const boneMap = {};
        model.traverse((o) => {
          if (o.isBone) boneMap[o.name] = o;
          if (o.isMesh) {
            o.castShadow = true;
            o.receiveShadow = true;
            o.layers.set(2);          // skips the reflection renders
            if (o.material) {
              o.material.envMapIntensity = 0.42;
              addScatter(o.material, { skinOnly: true, strength: 0.3 });
              addFresnel(o.material, { color: 0xbfd4ff, power: 3.5, intensity: 0.12 });
              if (o.material.map) o.material.map.anisotropy = 8;
              if (o.morphTargetDictionary) {
                face = createFace(o);
                addMouthShadow(o.material, o);
              }
            }
          }
        });

        glbModel = model;
        glbBaseY = yOff;
        glbBaseScale = scale;
        root.add(model);

        const hasMixamoRig = !!(boneMap.Hips && boneMap.LeftArm && boneMap.RightArm && boneMap.LeftUpLeg && boneMap.RightUpLeg);
        const hasFullAnims = gltf.animations?.some((c) => c.name.toLowerCase().includes('walk'));

        if (hasMixamoRig && !hasFullAnims) {
          // Drive full 27-bone Mixamo-named skeleton procedurally (relaxes A-pose, walks, waves, presents)
          glbBones = boneMap;
          glbHipsBaseY = boneMap.Hips.position.y;
          // Immediately relax A-pose arms before first frame
          boneMap.LeftArm.rotation.z = -0.54;
          boneMap.RightArm.rotation.z = 0.54;
        } else if (gltf.animations?.length) {
          glbMixer = new THREE.AnimationMixer(model);
          glbNeck = boneMap.Neck || null;
          glbHead = boneMap.Head || null;
          for (const clip of gltf.animations) {
            const n = clip.name.toLowerCase();
            if (n.includes('walk') || n.includes('run')) glbActions.walk = glbMixer.clipAction(clip);
            else if (n.includes('wave') || n.includes('greet')) glbActions.wave = glbMixer.clipAction(clip);
            else if (n.includes('talk')) glbActions.speak = glbMixer.clipAction(clip);
            else if (n.includes('point') || n.includes('present')) glbActions.present = glbMixer.clipAction(clip);
            else if (n.includes('idle') || !glbActions.idle) glbActions.idle = glbMixer.clipAction(clip);
          }
          playGlbState(state);
        }
        // Skinned bounds are cached from the rest pose; a raised arm must not get the mesh culled.
        model.traverse((o) => { if (o.isSkinnedMesh) o.frustumCulled = false; });
        tell('alex-ready');
      }, (e) => { if (e.total) tell('alex-progress', e.loaded / e.total); },
      () => { body.visible = true; tell('alex-ready'); });
    })
    .catch(() => { body.visible = true; tell('alex-ready'); });

  root.rotation.y = Math.atan2(targetLook.x - root.position.x, targetLook.z - root.position.z);

  function wave() {
    if (state !== 'walk') { state = 'wave'; stateTime = 0; playGlbState('wave'); }
  }

  function speak() {
    if (state !== 'walk' && state !== 'wave') { state = 'speak'; stateTime = 0; playGlbState(glbActions.speak ? 'speak' : 'present'); }
  }

  function present(lookAtPos) {
    if (lookAtPos) targetLook.copy(lookAtPos);
    if (state !== 'walk') { state = 'present'; stateTime = 0; playGlbState('present'); }
  }

  function walkTo(destPos, lookAtPos, onArrive) {
    targetLook.copy(lookAtPos || destPos);
    onArriveCb = onArrive || null;

    const cur = root.position;
    if (cur.distanceTo(destPos) < 0.15) {
      state = 'present'; stateTime = 0;
      playGlbState('present');
      onArriveCb?.(); onArriveCb = null;
      return;
    }

    queue = [destPos.clone().setY(0)];
    // moving between the two arms of the L goes round the corner, not through the counter
    const onNorth = (v) => v.z < STAFF_CORNER.z + 0.4;
    if (onNorth(cur) !== onNorth(destPos)) queue.unshift(new THREE.Vector3(STAFF_CORNER.x, 0, STAFF_CORNER.z));
    state = 'walk'; stateTime = 0;
    playGlbState('walk');
  }

  // —— Animate character_rigged.glb (A-pose rest, Left = +X, Right = -X) ——
  function animateRiggedGlb(dt, playerPos) {
    const g = glbBones;
    const ARM_RELAX = 0.54; // drops A-pose arms naturally down to sides

    if (state === 'walk') {
      walkCycle += dt * 7.0;
      const s = Math.sin(walkCycle), c = Math.cos(walkCycle);

      g.Hips.position.y = glbHipsBaseY - 0.01 + Math.abs(s) * 0.016;
      g.Hips.rotation.y = damp(g.Hips.rotation.y, s * 0.065, 12, dt);
      g.Hips.rotation.z = damp(g.Hips.rotation.z, c * 0.025, 12, dt);
      if (g.Spine) g.Spine.rotation.x = damp(g.Spine.rotation.x, 0.03, 10, dt);
      if (g.Spine1) g.Spine1.rotation.y = damp(g.Spine1.rotation.y, -s * 0.04, 12, dt);
      if (g.Spine2) {
        g.Spine2.rotation.y = damp(g.Spine2.rotation.y, -s * 0.05, 12, dt);
        g.Spine2.scale.set(1, 1, 1);
      }

      g.LeftUpLeg.rotation.x = s * 0.40;
      g.RightUpLeg.rotation.x = -s * 0.40;
      g.LeftLeg.rotation.x = Math.max(0, -c * 0.52 + 0.12);
      g.RightLeg.rotation.x = Math.max(0, c * 0.52 + 0.12);
      if (g.LeftFoot) g.LeftFoot.rotation.x = c * 0.20;
      if (g.RightFoot) g.RightFoot.rotation.x = -c * 0.20;
      if (g.LeftToeBase) g.LeftToeBase.rotation.x = Math.max(0, -c * 0.28);
      if (g.RightToeBase) g.RightToeBase.rotation.x = Math.max(0, c * 0.28);

      if (g.LeftShoulder) g.LeftShoulder.rotation.z = damp(g.LeftShoulder.rotation.z, 0, 10, dt);
      if (g.RightShoulder) g.RightShoulder.rotation.z = damp(g.RightShoulder.rotation.z, 0, 10, dt);
      g.LeftArm.rotation.x = -s * 0.32;
      g.RightArm.rotation.x = s * 0.32;
      g.LeftArm.rotation.z = damp(g.LeftArm.rotation.z, -ARM_RELAX, 10, dt);
      g.RightArm.rotation.z = damp(g.RightArm.rotation.z, ARM_RELAX, 10, dt);
      if (g.LeftForeArm) {
        g.LeftForeArm.rotation.x = -0.22 - Math.max(0, s * 0.20);
        g.LeftForeArm.rotation.z = damp(g.LeftForeArm.rotation.z, 0, 10, dt);
      }
      if (g.RightForeArm) {
        g.RightForeArm.rotation.x = -0.22 - Math.max(0, -s * 0.20);
        g.RightForeArm.rotation.z = damp(g.RightForeArm.rotation.z, 0, 10, dt);
      }
      if (g.Neck) g.Neck.rotation.y = damp(g.Neck.rotation.y, 0, 8, dt);
      if (g.Head) { g.Head.rotation.y = damp(g.Head.rotation.y, 0, 8, dt); g.Head.rotation.x = damp(g.Head.rotation.x, 0, 8, dt); }
      return;
    }

    const sway = Math.sin(stateTime * 0.75);
    g.Hips.position.y = damp(g.Hips.position.y, glbHipsBaseY, 10, dt);
    g.Hips.rotation.y = damp(g.Hips.rotation.y, 0.04 + sway * 0.025, 6, dt);
    g.Hips.rotation.z = damp(g.Hips.rotation.z, sway * 0.015, 6, dt);
    if (g.Spine) g.Spine.rotation.x = damp(g.Spine.rotation.x, 0, 8, dt);
    if (g.Spine1) g.Spine1.rotation.y = damp(g.Spine1.rotation.y, -sway * 0.015, 6, dt);
    if (g.Spine2) g.Spine2.rotation.y = damp(g.Spine2.rotation.y, -0.02, 8, dt);
    g.LeftUpLeg.rotation.x = damp(g.LeftUpLeg.rotation.x, 0.02, 10, dt);
    g.RightUpLeg.rotation.x = damp(g.RightUpLeg.rotation.x, -0.02, 10, dt);
    g.LeftLeg.rotation.x = damp(g.LeftLeg.rotation.x, 0.02, 10, dt);
    g.RightLeg.rotation.x = damp(g.RightLeg.rotation.x, 0.02, 10, dt);
    if (g.LeftFoot) g.LeftFoot.rotation.x = damp(g.LeftFoot.rotation.x, 0, 10, dt);
    if (g.RightFoot) g.RightFoot.rotation.x = damp(g.RightFoot.rotation.x, 0, 10, dt);
    if (g.LeftToeBase) g.LeftToeBase.rotation.x = damp(g.LeftToeBase.rotation.x, 0, 10, dt);
    if (g.RightToeBase) g.RightToeBase.rotation.x = damp(g.RightToeBase.rotation.x, 0, 10, dt);

    const breath = (Math.sin(stateTime * 2.0) + 1) * 0.5;
    if (g.Spine2) g.Spine2.scale.set(1 + breath * 0.008, 1, 1 + breath * 0.014);

    let headRel = 0;
    if (playerPos) {
      const toPlayerYaw = Math.atan2(playerPos.x - root.position.x, playerPos.z - root.position.z);
      let rel = (toPlayerYaw - root.rotation.y) % (Math.PI * 2);
      if (rel > Math.PI) rel -= Math.PI * 2;
      if (rel < -Math.PI) rel += Math.PI * 2;
      headRel = Math.max(-0.65, Math.min(0.65, rel));
    }
    if (g.Neck) g.Neck.rotation.y = damp(g.Neck.rotation.y, headRel * 0.4, 6, dt);
    if (g.Head) g.Head.rotation.y = damp(g.Head.rotation.y, headRel * 0.6, 6, dt);

    if (state === 'wave') {
      // RightArm is on -X side: negative Z raises outward/up, negative ForeArm Z bends forearm up beside head
      if (g.RightShoulder) g.RightShoulder.rotation.z = damp(g.RightShoulder.rotation.z, -0.14, 10, dt);
      g.RightArm.rotation.x = damp(g.RightArm.rotation.x, -0.45, 10, dt);
      g.RightArm.rotation.z = damp(g.RightArm.rotation.z, -0.68, 10, dt);
      if (g.RightForeArm) {
        g.RightForeArm.rotation.x = damp(g.RightForeArm.rotation.x, -0.35, 10, dt);
        g.RightForeArm.rotation.z = damp(g.RightForeArm.rotation.z, -1.12 + Math.sin(stateTime * 7.2) * 0.22, 14, dt);
      }
      if (g.RightHand) g.RightHand.rotation.z = Math.sin(stateTime * 7.2) * 0.14;
      if (g.Head) g.Head.rotation.x = damp(g.Head.rotation.x, -0.05, 8, dt);

      if (g.LeftShoulder) g.LeftShoulder.rotation.z = damp(g.LeftShoulder.rotation.z, breath * 0.02, 8, dt);
      g.LeftArm.rotation.x = damp(g.LeftArm.rotation.x, 0.03, 8, dt);
      g.LeftArm.rotation.z = damp(g.LeftArm.rotation.z, -ARM_RELAX, 8, dt);
      if (g.LeftForeArm) {
        g.LeftForeArm.rotation.x = damp(g.LeftForeArm.rotation.x, -0.18, 8, dt);
        g.LeftForeArm.rotation.z = damp(g.LeftForeArm.rotation.z, 0, 8, dt);
      }
      if (stateTime > 3.2) state = 'idle';
    } else if (state === 'present') {
      if (g.RightShoulder) g.RightShoulder.rotation.z = damp(g.RightShoulder.rotation.z, -0.05, 8, dt);
      g.RightArm.rotation.x = damp(g.RightArm.rotation.x, -0.68, 8, dt);
      g.RightArm.rotation.z = damp(g.RightArm.rotation.z, 0.28, 8, dt);
      if (g.RightForeArm) {
        g.RightForeArm.rotation.x = damp(g.RightForeArm.rotation.x, -0.42, 8, dt);
        g.RightForeArm.rotation.z = damp(g.RightForeArm.rotation.z, 0, 8, dt);
      }
      if (g.Head) g.Head.rotation.x = damp(g.Head.rotation.x, 0.06, 6, dt);

      if (g.LeftShoulder) g.LeftShoulder.rotation.z = damp(g.LeftShoulder.rotation.z, breath * 0.02, 8, dt);
      g.LeftArm.rotation.x = damp(g.LeftArm.rotation.x, -0.04, 8, dt);
      g.LeftArm.rotation.z = damp(g.LeftArm.rotation.z, -ARM_RELAX, 8, dt);
      if (g.LeftForeArm) {
        g.LeftForeArm.rotation.x = damp(g.LeftForeArm.rotation.x, -0.22, 8, dt);
        g.LeftForeArm.rotation.z = damp(g.LeftForeArm.rotation.z, 0, 8, dt);
      }
      if (stateTime > 4.0) state = 'idle';
    } else if (state === 'speak') {
      const w = Math.sin(stateTime * 4.5);
      g.RightArm.rotation.x = damp(g.RightArm.rotation.x, -0.42 + w * 0.08, 10, dt);
      g.RightArm.rotation.z = damp(g.RightArm.rotation.z, ARM_RELAX - 0.12, 10, dt);
      if (g.RightForeArm) {
        g.RightForeArm.rotation.x = damp(g.RightForeArm.rotation.x, -0.58 - w * 0.12, 10, dt);
        g.RightForeArm.rotation.z = damp(g.RightForeArm.rotation.z, -0.10, 10, dt);
      }
      g.LeftArm.rotation.x = damp(g.LeftArm.rotation.x, -0.25 - w * 0.05, 10, dt);
      g.LeftArm.rotation.z = damp(g.LeftArm.rotation.z, -ARM_RELAX + 0.08, 10, dt);
      if (g.LeftForeArm) {
        g.LeftForeArm.rotation.x = damp(g.LeftForeArm.rotation.x, -0.42 + w * 0.08, 10, dt);
        g.LeftForeArm.rotation.z = damp(g.LeftForeArm.rotation.z, 0.08, 10, dt);
      }
      if (g.Head) g.Head.rotation.x = damp(g.Head.rotation.x, Math.sin(stateTime * 3.2) * 0.05, 8, dt);
      if (stateTime > 2.4) state = 'idle';
    } else {
      if (g.LeftShoulder) g.LeftShoulder.rotation.z = damp(g.LeftShoulder.rotation.z, breath * 0.025, 6, dt);
      if (g.RightShoulder) g.RightShoulder.rotation.z = damp(g.RightShoulder.rotation.z, -breath * 0.025, 6, dt);
      g.LeftArm.rotation.x = damp(g.LeftArm.rotation.x, 0.02, 8, dt);
      g.RightArm.rotation.x = damp(g.RightArm.rotation.x, 0.02, 8, dt);
      g.LeftArm.rotation.z = damp(g.LeftArm.rotation.z, -ARM_RELAX, 8, dt);
      g.RightArm.rotation.z = damp(g.RightArm.rotation.z, ARM_RELAX, 8, dt);
      if (g.LeftForeArm) {
        g.LeftForeArm.rotation.x = damp(g.LeftForeArm.rotation.x, -0.18, 8, dt);
        g.LeftForeArm.rotation.z = damp(g.LeftForeArm.rotation.z, 0, 8, dt);
      }
      if (g.RightForeArm) {
        g.RightForeArm.rotation.x = damp(g.RightForeArm.rotation.x, -0.18, 8, dt);
        g.RightForeArm.rotation.z = damp(g.RightForeArm.rotation.z, 0, 8, dt);
      }
      if (g.RightHand) g.RightHand.rotation.z = damp(g.RightHand.rotation.z, 0, 8, dt);
      if (g.Head) g.Head.rotation.x = damp(g.Head.rotation.x, 0, 6, dt);
    }
  }

  function animateHuman(dt, playerPos) {
    if (state === 'walk') {
      walkCycle += dt * 7.0;
      const s = Math.sin(walkCycle), c = Math.cos(walkCycle);

      B.hips.position.y = 0.91 + Math.abs(s) * 0.016;
      B.hips.rotation.y = damp(B.hips.rotation.y, s * 0.065, 12, dt);
      B.hips.rotation.z = damp(B.hips.rotation.z, c * 0.028, 12, dt);
      B.spine.rotation.x = damp(B.spine.rotation.x, 0.03, 10, dt);
      B.spine.rotation.y = damp(B.spine.rotation.y, -s * 0.03, 12, dt);
      B.chest.rotation.y = damp(B.chest.rotation.y, -s * 0.04, 12, dt);
      B.upperChest.rotation.y = damp(B.upperChest.rotation.y, -s * 0.04, 12, dt);
      B.upperChest.scale.set(1, 1, 1);

      B.thighL.rotation.x = s * 0.42;
      B.thighR.rotation.x = -s * 0.42;
      B.shinL.rotation.x = Math.max(0, -c * 0.55 + 0.12);
      B.shinR.rotation.x = Math.max(0, c * 0.55 + 0.12);
      B.footL.rotation.x = c * 0.22;
      B.footR.rotation.x = -c * 0.22;
      B.toeL.rotation.x = Math.max(0, -c * 0.35);
      B.toeR.rotation.x = Math.max(0, c * 0.35);

      B.clavicleL.rotation.z = damp(B.clavicleL.rotation.z, 0, 10, dt);
      B.clavicleR.rotation.z = damp(B.clavicleR.rotation.z, 0, 10, dt);
      B.upperArmL.rotation.x = -s * 0.34;
      B.upperArmR.rotation.x = s * 0.34;
      B.upperArmL.rotation.z = damp(B.upperArmL.rotation.z, -0.04, 10, dt);
      B.upperArmR.rotation.z = damp(B.upperArmR.rotation.z, 0.04, 10, dt);
      B.foreArmL.rotation.x = -0.24 - Math.max(0, s * 0.22);
      B.foreArmR.rotation.x = -0.24 - Math.max(0, -s * 0.22);
      B.handL.rotation.z = damp(B.handL.rotation.z, 0, 10, dt);
      B.handR.rotation.z = damp(B.handR.rotation.z, 0, 10, dt);
      B.fingersL.rotation.z = damp(B.fingersL.rotation.z, 0.34, 10, dt);
      B.fingersR.rotation.z = damp(B.fingersR.rotation.z, -0.34, 10, dt);
      B.thumbL.rotation.z = damp(B.thumbL.rotation.z, 0.16, 10, dt);
      B.thumbR.rotation.z = damp(B.thumbR.rotation.z, -0.16, 10, dt);

      B.neck.rotation.y = damp(B.neck.rotation.y, 0, 8, dt);
      B.head.rotation.y = damp(B.head.rotation.y, 0, 8, dt);
      B.head.rotation.x = damp(B.head.rotation.x, 0, 8, dt);
      return;
    }

    const sway = Math.sin(stateTime * 0.75);
    B.hips.position.y = damp(B.hips.position.y, 0.92, 10, dt);
    B.hips.rotation.y = damp(B.hips.rotation.y, 0.04 + sway * 0.025, 6, dt);
    B.hips.rotation.z = damp(B.hips.rotation.z, sway * 0.015, 6, dt);
    B.spine.rotation.x = damp(B.spine.rotation.x, 0, 8, dt);
    B.spine.rotation.y = damp(B.spine.rotation.y, -sway * 0.015, 6, dt);
    B.chest.rotation.y = damp(B.chest.rotation.y, -0.02, 8, dt);
    B.upperChest.rotation.y = damp(B.upperChest.rotation.y, -0.02, 8, dt);
    B.thighL.rotation.x = damp(B.thighL.rotation.x, 0.02, 10, dt);
    B.thighR.rotation.x = damp(B.thighR.rotation.x, -0.02, 10, dt);
    B.shinL.rotation.x = damp(B.shinL.rotation.x, 0.02, 10, dt);
    B.shinR.rotation.x = damp(B.shinR.rotation.x, 0.02, 10, dt);
    B.footL.rotation.x = damp(B.footL.rotation.x, 0, 10, dt);
    B.footR.rotation.x = damp(B.footR.rotation.x, 0, 10, dt);
    B.toeL.rotation.x = damp(B.toeL.rotation.x, 0, 10, dt);
    B.toeR.rotation.x = damp(B.toeR.rotation.x, 0, 10, dt);

    const breath = (Math.sin(stateTime * 2.0) + 1) * 0.5;
    B.upperChest.scale.set(1 + breath * 0.008, 1, 1 + breath * 0.015);

    let headRel = 0;
    if (playerPos) {
      const toPlayerYaw = Math.atan2(playerPos.x - root.position.x, playerPos.z - root.position.z);
      let rel = (toPlayerYaw - root.rotation.y) % (Math.PI * 2);
      if (rel > Math.PI) rel -= Math.PI * 2;
      if (rel < -Math.PI) rel += Math.PI * 2;
      headRel = Math.max(-0.65, Math.min(0.65, rel));
    }
    B.neck.rotation.y = damp(B.neck.rotation.y, headRel * 0.4, 6, dt);
    B.head.rotation.y = damp(B.head.rotation.y, headRel * 0.6, 6, dt);

    if (state === 'wave') {
      B.clavicleR.rotation.z = damp(B.clavicleR.rotation.z, 0.18, 10, dt);
      B.upperArmR.rotation.x = damp(B.upperArmR.rotation.x, -0.45, 10, dt);
      B.upperArmR.rotation.z = damp(B.upperArmR.rotation.z, 1.18, 10, dt);
      B.foreArmR.rotation.x = damp(B.foreArmR.rotation.x, -0.35, 10, dt);
      B.foreArmR.rotation.z = damp(B.foreArmR.rotation.z, 1.18 + Math.sin(stateTime * 7.2) * 0.24, 14, dt);
      B.handR.rotation.z = Math.sin(stateTime * 7.2) * 0.15;
      B.fingersR.rotation.z = damp(B.fingersR.rotation.z, -0.06, 12, dt);
      B.thumbR.rotation.z = damp(B.thumbR.rotation.z, -0.05, 12, dt);
      B.head.rotation.x = damp(B.head.rotation.x, -0.05, 8, dt);

      B.clavicleL.rotation.z = damp(B.clavicleL.rotation.z, -breath * 0.02, 8, dt);
      B.upperArmL.rotation.x = damp(B.upperArmL.rotation.x, 0.03, 8, dt);
      B.upperArmL.rotation.z = damp(B.upperArmL.rotation.z, -0.04, 8, dt);
      B.foreArmL.rotation.x = damp(B.foreArmL.rotation.x, -0.2, 8, dt);
      B.foreArmL.rotation.z = damp(B.foreArmL.rotation.z, 0, 8, dt);
      B.fingersL.rotation.z = damp(B.fingersL.rotation.z, 0.35, 8, dt);
      if (stateTime > 3.2) { state = 'idle'; playGlbState('idle'); }
    } else if (state === 'present') {
      B.clavicleR.rotation.z = damp(B.clavicleR.rotation.z, 0.06, 8, dt);
      B.upperArmR.rotation.x = damp(B.upperArmR.rotation.x, -0.68, 8, dt);
      B.upperArmR.rotation.z = damp(B.upperArmR.rotation.z, 0.24, 8, dt);
      B.foreArmR.rotation.x = damp(B.foreArmR.rotation.x, -0.45, 8, dt);
      B.foreArmR.rotation.z = damp(B.foreArmR.rotation.z, 0, 8, dt);
      B.handR.rotation.z = damp(B.handR.rotation.z, -0.15, 8, dt);
      B.fingersR.rotation.z = damp(B.fingersR.rotation.z, -0.08, 10, dt);
      B.thumbR.rotation.z = damp(B.thumbR.rotation.z, -0.06, 10, dt);
      B.head.rotation.x = damp(B.head.rotation.x, 0.06, 6, dt);

      B.clavicleL.rotation.z = damp(B.clavicleL.rotation.z, -breath * 0.02, 8, dt);
      B.upperArmL.rotation.x = damp(B.upperArmL.rotation.x, -0.04, 8, dt);
      B.upperArmL.rotation.z = damp(B.upperArmL.rotation.z, -0.04, 8, dt);
      B.foreArmL.rotation.x = damp(B.foreArmL.rotation.x, -0.24, 8, dt);
      B.foreArmL.rotation.z = damp(B.foreArmL.rotation.z, 0, 8, dt);
      B.fingersL.rotation.z = damp(B.fingersL.rotation.z, 0.35, 8, dt);
      if (stateTime > 4.0) { state = 'idle'; playGlbState('idle'); }
    } else if (state === 'speak') {
      const g = Math.sin(stateTime * 4.5);
      B.upperArmR.rotation.x = damp(B.upperArmR.rotation.x, -0.42 + g * 0.08, 10, dt);
      B.upperArmR.rotation.z = damp(B.upperArmR.rotation.z, 0.14, 10, dt);
      B.foreArmR.rotation.x = damp(B.foreArmR.rotation.x, -0.62 - g * 0.12, 10, dt);
      B.foreArmR.rotation.z = damp(B.foreArmR.rotation.z, 0.12, 10, dt);
      B.fingersR.rotation.z = damp(B.fingersR.rotation.z, -0.14, 10, dt);
      B.upperArmL.rotation.x = damp(B.upperArmL.rotation.x, -0.25 - g * 0.05, 10, dt);
      B.foreArmL.rotation.x = damp(B.foreArmL.rotation.x, -0.45 + g * 0.08, 10, dt);
      B.foreArmL.rotation.z = damp(B.foreArmL.rotation.z, -0.08, 10, dt);
      B.fingersL.rotation.z = damp(B.fingersL.rotation.z, 0.18, 10, dt);
      B.head.rotation.x = damp(B.head.rotation.x, Math.sin(stateTime * 3.2) * 0.05, 8, dt);
      if (stateTime > 2.4) { state = 'idle'; playGlbState('idle'); }
    } else {
      B.clavicleL.rotation.z = damp(B.clavicleL.rotation.z, -breath * 0.025, 6, dt);
      B.clavicleR.rotation.z = damp(B.clavicleR.rotation.z, breath * 0.025, 6, dt);
      B.upperArmL.rotation.x = damp(B.upperArmL.rotation.x, 0.02, 8, dt);
      B.upperArmR.rotation.x = damp(B.upperArmR.rotation.x, 0.02, 8, dt);
      B.upperArmL.rotation.z = damp(B.upperArmL.rotation.z, -0.04, 8, dt);
      B.upperArmR.rotation.z = damp(B.upperArmR.rotation.z, 0.04, 8, dt);
      B.foreArmL.rotation.x = damp(B.foreArmL.rotation.x, -0.20, 8, dt);
      B.foreArmR.rotation.x = damp(B.foreArmR.rotation.x, -0.20, 8, dt);
      B.foreArmL.rotation.z = damp(B.foreArmL.rotation.z, 0, 8, dt);
      B.foreArmR.rotation.z = damp(B.foreArmR.rotation.z, 0, 8, dt);
      B.handL.rotation.z = damp(B.handL.rotation.z, 0, 8, dt);
      B.handR.rotation.z = damp(B.handR.rotation.z, 0, 8, dt);
      B.fingersL.rotation.z = damp(B.fingersL.rotation.z, 0.36, 8, dt);
      B.fingersR.rotation.z = damp(B.fingersR.rotation.z, -0.36, 8, dt);
      B.thumbL.rotation.z = damp(B.thumbL.rotation.z, 0.18, 8, dt);
      B.thumbR.rotation.z = damp(B.thumbR.rotation.z, -0.18, 8, dt);
      B.head.rotation.x = damp(B.head.rotation.x, 0, 6, dt);
    }
  }

  // Clip-driven model: end timed gestures, and turn the head (the clips leave Neck and Head free).
  function updateClipModel(dt, playerPos) {
    glbMixer.update(dt);
    const duration = { wave: 3.2, present: 4.0, speak: 2.4 }[state];
    if (duration && stateTime > duration) { state = 'idle'; playGlbState('idle'); }

    let headRel = 0;
    if (playerPos && state !== 'walk') {
      const toPlayerYaw = Math.atan2(playerPos.x - root.position.x, playerPos.z - root.position.z);
      const rel = lerpAngle(0, toPlayerYaw - root.rotation.y, 1);
      headRel = Math.max(-0.65, Math.min(0.65, rel));
    }
    clock += dt;
    headYaw = damp(headYaw, headRel, 6, dt);
    const talk = face ? face.update(dt, state) : 0;
    // the head is never perfectly still: it drifts, and nods along while speaking
    const drift = Math.sin(clock * 0.63) * 0.035 + Math.sin(clock * 1.7) * 0.012;
    const nod = talk * Math.sin(clock * 5.3) * 0.045;
    if (glbNeck) glbNeck.rotation.set(nod * 0.4, headYaw * 0.4 + drift * 0.4, 0);
    if (glbHead) glbHead.rotation.set(nod * 0.6 + Math.sin(clock * 0.9) * 0.012, headYaw * 0.6 + drift * 0.6, Math.sin(clock * 0.47) * 0.025);
  }

  function update(dt, playerPos) {
    stateTime += dt;
    if (glbMixer) updateClipModel(dt, playerPos);

    if (state === 'walk' && queue.length) {
      const wp = queue[0];
      const dx = wp.x - root.position.x, dz = wp.z - root.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 0.08) {
        root.position.x = wp.x;
        root.position.z = wp.z;
        queue.shift();
        if (!queue.length) {
          state = 'present'; stateTime = 0;
          playGlbState('present');
          onArriveCb?.(); onArriveCb = null;
        }
      } else {
        const step = Math.min(dist, WALK_SPEED * dt);
        root.position.x += (dx / dist) * step;
        root.position.z += (dz / dist) * step;
        const moveYaw = Math.atan2(dx, dz);
        root.rotation.y = lerpAngle(root.rotation.y, moveYaw, Math.min(1, 10 * dt));
      }

      if (glbBones) {
        animateRiggedGlb(dt, playerPos);
      } else if (glbModel && !glbMixer) {
        walkCycle += dt * 7.2;
        const s = Math.sin(walkCycle);
        glbModel.position.y = glbBaseY + Math.abs(s) * 0.022;
        glbModel.rotation.z = s * 0.022;
        glbModel.rotation.x = 0.045;
      } else if (body.visible) {
        animateHuman(dt, playerPos);
      }
      return;
    }

    let desiredYaw = Math.atan2(targetLook.x - root.position.x, targetLook.z - root.position.z);
    if (glbModel && playerPos && (state === 'idle' || state === 'wave' || state === 'speak')) {
      desiredYaw = Math.atan2(playerPos.x - root.position.x, playerPos.z - root.position.z);
    }
    root.rotation.y = lerpAngle(root.rotation.y, desiredYaw, Math.min(1, 5.5 * dt));

    if (glbBones) {
      animateRiggedGlb(dt, playerPos);
      return;
    }

    if (glbModel && !glbMixer) {
      const breath = 1 + Math.sin(stateTime * 2.1) * 0.004;
      glbModel.scale.set(glbBaseScale, glbBaseScale * breath, glbBaseScale);
      glbModel.position.y = glbBaseY;
      glbModel.rotation.z += (Math.sin(stateTime * 1.1) * 0.008 - glbModel.rotation.z) * 0.1;
      if (state === 'wave') {
        const nod = Math.sin(Math.min(stateTime, 1.4) * Math.PI * 1.4) * 0.06;
        glbModel.rotation.x += (nod - glbModel.rotation.x) * 0.15;
        if (stateTime > 2.4) state = 'idle';
      } else if (state === 'present') {
        glbModel.rotation.x += (0.045 - glbModel.rotation.x) * 0.12;
        if (stateTime > 3.5) state = 'idle';
      } else {
        glbModel.rotation.x += (0 - glbModel.rotation.x) * 0.1;
      }
      return;
    }

    if (body.visible) animateHuman(dt, playerPos);
  }

  // Move the mouth for as long as a line of this length takes to say.
  function say(text) {
    face?.say(text);
    speak();
  }

  return { root, hitMesh, wave, speak, say, present, walkTo, update };
}
