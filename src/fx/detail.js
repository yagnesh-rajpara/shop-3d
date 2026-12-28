// Level of detail that follows what the eye can actually see. Stock is built light;
// a piece (or a whole wall niche) switches to its full model when the camera is near
// enough, or zoomed in enough, for the difference to show.
import * as THREE from 'three';
import { disposeGeometries } from './merge.js';

const items = [];
const forward = new THREE.Vector3(), to = new THREE.Vector3();

// holder: a group already placed in the scene, containing only the light model.
export function detailOnDemand(holder, buildFull, { reach = 1.8, size = 0.1 } = {}) {
  items.push({ holder, light: holder.children[0], full: null, buildFull, reach, size });
}

export function updateDetail(camera) {
  camera.getWorldDirection(forward);
  // how far away something would have to be to look this big without any zoom
  const zoom = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) / Math.tan(THREE.MathUtils.degToRad(31));
  const halfView = Math.atan(Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * Math.hypot(1, camera.aspect));
  let built = false;
  for (const item of items) {
    item.centre ??= new THREE.Box3().setFromObject(item.holder).getCenter(new THREE.Vector3());
    to.subVectors(item.centre, camera.position);
    const distance = to.length();
    const inView = to.angleTo(forward) < halfView + Math.atan(item.size / Math.max(distance, 0.1));
    const wanted = inView && distance * zoom < item.reach;
    if (wanted && !item.full) {
      if (built) continue;                 // one new model per frame, so nothing stutters
      built = true;
      item.full = item.buildFull();
      item.full.traverse((o) => { Object.assign(o.userData, item.holder.userData); });
      item.holder.add(item.full);
    }
    if (item.full) {
      item.full.visible = wanted;
      item.light.visible = !wanted;
    }
  }
}

// exported for completeness when a section is rebuilt
export function forgetDetail(holder) {
  const i = items.findIndex((item) => item.holder === holder);
  if (i < 0) return;
  if (items[i].full) disposeGeometries(items[i].full);
  items.splice(i, 1);
}
