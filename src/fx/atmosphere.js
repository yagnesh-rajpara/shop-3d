// Light cones under the spotlights, drifting dust, baked-style contact shadows and gem glints.
import * as THREE from 'three';
import { NOISE_GLSL } from './noise.js';
import { Q, REDUCED_MOTION } from './quality.js';

export function createAtmosphere(scene, spots) {
  const time = { value: 0 };
  const group = new THREE.Group();
  if (Q.fog) {
    scene.fog = new THREE.Fog(0xf1eee8, 16, 48);      // a hint of depth towards the far wall
    const coneMat = new THREE.ShaderMaterial({
      uniforms: { uTime: time }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: /* glsl */`
        varying float vH; varying vec3 vN, vV, vW;
        void main() {
          vH = uv.y;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal); vV = -mv.xyz;
          vW = (modelMatrix * vec4(position, 1.0)).xyz;
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        uniform float uTime; varying float vH; varying vec3 vN, vV, vW;
        ${NOISE_GLSL}
        void main() {
          float facing = pow(abs(dot(normalize(vN), normalize(vV))), 2.5);
          float fall = smoothstep(0.0, 0.45, vH) * (1.0 - smoothstep(0.93, 1.0, vH));
          float dust = 0.6 + 0.8 * nFbm(vW.xz * 2.2 + vec2(uTime * 0.05, vW.y * 1.7 - uTime * 0.08));
          float near = smoothstep(0.3, 1.8, length(vV));
          gl_FragColor = vec4(vec3(1.0, 0.9, 0.7), facing * fall * dust * near * 0.045);
        }`,
    });
    for (const { from, to } of spots) {
      const dir = to.clone().sub(from);
      const len = dir.length();
      const geo = new THREE.ConeGeometry(len * 0.24, len, 40, 1, true);
      const cone = new THREE.Mesh(geo, coneMat);
      cone.position.copy(from).addScaledVector(dir, 0.5);
      cone.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir.normalize());
      cone.userData.noAO = true;
      group.add(cone);
    }
  }
  let dust = null;
  if (Q.dust) {
    const pos = new Float32Array(Q.dust * 3);
    for (let i = 0; i < Q.dust; i++) {
      pos.set([(Math.random() - 0.5) * 11, 0.6 + Math.random() * 2.8, (Math.random() - 0.5) * 18], i * 3);
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    dust = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xfff1d0, size: 0.008, transparent: true, opacity: 0.45, depthWrite: false }));
    group.add(dust);
  }
  scene.add(group);
  return {
    group,
    update(dt) {
      if (REDUCED_MOTION) return;
      time.value += dt;
      if (dust) {
        const p = dust.geometry.attributes.position;
        for (let i = 0; i < p.count; i++) {
          let y = p.getY(i) - dt * 0.025;
          if (y < 0.5) y = 3.4;
          p.setY(i, y);
          p.setX(i, p.getX(i) + Math.sin(time.value * 0.4 + i) * dt * 0.012);
        }
        p.needsUpdate = true;
      }
    },
  };
}

function radial() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.85)');
  g.addColorStop(0.55, 'rgba(0,0,0,0.4)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

// Soft darkening where things touch the floor, and where floor meets wall.
export function createContactShadows(scene, footprints) {
  const mat = new THREE.MeshBasicMaterial({ map: radial(), transparent: true, depthWrite: false, opacity: 0.5 });
  const plane = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2);
  const add = (x, z, w, d) => {
    const m = new THREE.Mesh(plane, mat);
    m.position.set(x, 0.004, z);
    m.scale.set(w, 1, d);
    m.userData.noAO = true;
    scene.add(m);
    return m;
  };
  for (const [x, z, w, d] of footprints) add(x, z, w, d);

  const c = document.createElement('canvas');
  c.width = 4; c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 64);
  g.addColorStop(0, 'rgba(0,0,0,0.5)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 64);
  const edge = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, opacity: 0.55 });
  for (const [x, z, len, ry] of [[0, -9.2, 12, 0], [5.72, 0, 19, -Math.PI / 2], [-5.72, 0, 19, Math.PI / 2], [0, 9.2, 12, Math.PI]]) {
    const strip = new THREE.Mesh(new THREE.PlaneGeometry(len, 0.42).rotateX(-Math.PI / 2), edge);
    strip.position.set(x, 0.0035, z);
    strip.rotation.y = ry;
    strip.userData.noAO = true;
    scene.add(strip);
  }
  return { follower: add(0, 0, 0.9, 0.9) };
}

// Star glints on gems that flash as the view angle changes.
export function createGlints(scene, points) {
  if (!Q.glints) return { update() {} };
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const ctx = c.getContext('2d');
  for (const [w, h] of [[62, 3], [3, 62], [8, 8]]) {
    const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 31);
    g.addColorStop(0, '#fff');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(32 - w / 2, 32 - h / 2, w, h);
  }
  const map = new THREE.CanvasTexture(c);
  const sprites = points.map((p, i) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({
      map, color: new THREE.Color(3.2, 3.2, 3.4), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    s.position.copy(p);
    s.userData.phase = i * 2.4;
    scene.add(s);
    return s;
  });
  return {
    update(camera, t) {
      for (const s of sprites) {
        const dx = camera.position.x - s.position.x, dz = camera.position.z - s.position.z;
        const angle = Math.atan2(dx, dz) * 9 + camera.position.y * 7 + (REDUCED_MOTION ? 0 : t * 0.9);
        const flash = Math.pow(Math.max(0, Math.sin(angle + s.userData.phase)), 24);
        s.visible = flash > 0.02 && dx * dx + dz * dz < 16;
        s.scale.setScalar(0.015 + flash * 0.05);
      }
    },
  };
}
