import * as THREE from 'three';
import { MAT, GEMS } from './materials.js';
import { causticMaterial } from './fx/water.js';
import { makeProductMesh, PRODUCT_STYLES } from './jewelry.js';
import { disposeGeometries } from './fx/merge.js';
import { COUNTER, SECTIONS, toWorld } from './layout.js';

// Where the tray rests at each section (on top of the showcase glass, if there is one),
// and how far along the counter it can go.
const REST = {
  rings: { lift: 0.19, reach: 0.6 },
  earrings: { lift: 0.27, reach: 0.6 },
  bangles: { lift: 0.27, reach: 0.6 },
  bridal: { lift: 0.27, reach: 0.5 },
  necklaces: { lift: 0.0, reach: 1.6, v: 0.22 },   // between two busts
};
const SCALE = { ring: 4.2, ear: 1.7, brace: 1.6, neck: 0.85, bridal: 1.6 };

// The velvet tray the salesperson puts in front of a seated client.
export function createTray(scene) {
  const group = new THREE.Group();
  const pad = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.018, 0.24), MAT.velvetDark);
  pad.position.y = 0.009;
  pad.receiveShadow = true;
  const rim = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.008, 0.26), MAT.brass);
  rim.position.y = 0.004;
  const holder = new THREE.Group();
  holder.position.y = 0.018;
  // "diamond fire": faint moving light under the chosen stone, tinted by it
  const fire = new THREE.Mesh(new THREE.PlaneGeometry(0.3, 0.22), causticMaterial({ color: 0xffffff, scale: 6, gain: 0.55, round: true }));
  fire.rotation.x = -Math.PI / 2;
  fire.position.y = 0.0195;
  fire.userData.noAO = true;
  group.add(rim, pad, fire, holder);
  group.visible = false;
  group.position.y = -10;          // parked out of reach of clicks until used
  scene.add(group);

  let shownId = null;

  function show(id, seat) {
    const section = SECTIONS.find((s) => s.zone === seat.zone);
    const { lift, reach, shift = 0, v = 0.16 } = REST[seat.zone];
    const u = Math.max(-reach, Math.min(reach, seat.u)) + shift;
    const at = toWorld(section, u, v);
    const y = COUNTER.height + lift;
    if (id !== shownId) {
      disposeGeometries(holder);
      holder.clear();
      const piece = makeProductMesh(id);
      const kind = id.split('-')[0];
      piece.scale.setScalar(SCALE[kind] || 1);
      if (kind === 'ring') piece.position.y = 0.045;
      holder.add(piece);
      shownId = id;
      const gem = PRODUCT_STYLES[id]?.gem;
      fire.material.uniforms.uColor.value.copy(gem ? gem.color : GEMS.diamond.color).lerp(new THREE.Color(0xffffff), 0.3);
    }
    group.position.set(at.x, y, at.z);
    group.rotation.y = section.ry;
    group.traverse((o) => { o.userData.productId = id; });
    group.visible = true;

    const up = id.startsWith('neck') ? 0.17 : 0.08;
    const cam = toWorld(section, u, v + 0.72);
    return {
      target: new THREE.Vector3(at.x, y + up - 0.03, at.z),   // the piece sits above the selection tray
      cam: new THREE.Vector3(cam.x, y + up + 0.3, cam.z),
    };
  }

  function hide() {
    group.visible = false;
    group.position.y = -10;
  }

  return { group, show, hide };
}
