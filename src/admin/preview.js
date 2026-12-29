// A turning view of one .glb file, loaded only when somebody asks to see it.
import * as THREE from 'three';
import { loadModels, copyModel } from '../models.js';
import { makeEnvironment } from '../materials.js';

export async function preview(canvas, url) {
  await loadModels([url]);
  const model = copyModel(url);
  if (!model) throw new Error('This file could not be opened.');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setSize(canvas.clientWidth, canvas.clientHeight, false);
  renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x6e5546);
  scene.environment = makeEnvironment(renderer);
  const light = new THREE.DirectionalLight(0xfff2d8, 1.5);
  light.position.set(-1, 2, 2);

  const box = new THREE.Box3().setFromObject(model);
  const radius = box.getBoundingSphere(new THREE.Sphere()).radius || 0.05;
  model.position.sub(box.getCenter(new THREE.Vector3()));
  const turn = new THREE.Group().add(model);
  scene.add(light, turn);
  const camera = new THREE.PerspectiveCamera(30, canvas.clientWidth / canvas.clientHeight, radius / 20, radius * 40);
  camera.position.set(0, radius * 0.6, radius * 3.9);
  camera.lookAt(0, 0, 0);
  renderer.setAnimationLoop((t) => { turn.rotation.y = Math.sin(t / 1600) * 1.2; renderer.render(scene, camera); });
  return () => { renderer.setAnimationLoop(null); renderer.dispose(); renderer.forceContextLoss(); };
}
