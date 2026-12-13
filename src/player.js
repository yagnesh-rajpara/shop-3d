import * as THREE from 'three';
import { BOUNDS, EYE } from './room.js';

const RADIUS = 0.34;
const SPEED = 2.1;

function lerpAngle(a, b, t) {
  const TWO_PI = Math.PI * 2;
  let d = (b - a) % TWO_PI;
  if (d > Math.PI) d -= TWO_PI;
  if (d < -Math.PI) d += TWO_PI;
  return a + d * t;
}

export class Player {
  constructor(camera, dom, obstacles) {
    this.camera = camera;
    this.dom = dom;
    this.obstacles = obstacles;
    this.yaw = 0;
    this.pitch = 0;
    this.pos = new THREE.Vector3(0, EYE, 5.4);
    this.keys = new Set();
    this.locked = false;
    this.frozen = false;
    this.dragLook = false;
    this.enabled = false;
    this.onSelect = null;         // (ndc: THREE.Vector2) => void
    this.canSelectAt = null;      // (ndc: THREE.Vector2) => string | null
    this.pointerNDC = new THREE.Vector2(0, 0);

    this._look = null;
    this._stick = null;
    this._glide = null;
    this._inspect = null;         // { active, target, baseDist, baseYaw, basePitch, orbitYaw, orbitPitch, orbitZoom, curPos, curQuat, blend }
    this._tmpMat = new THREE.Matrix4();
    this._tmpVec = new THREE.Vector3();
    this._tmpQuat = new THREE.Quaternion();
    this._standQuat = new THREE.Quaternion();
    this._standEuler = new THREE.Euler(0, 0, 0, 'YXZ');
    camera.rotation.order = 'YXZ';

    addEventListener('keydown', (e) => {
      if (e.target && (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA' || e.target.tagName === 'SELECT')) return;
      this.keys.add(e.code);
      if (['KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) {
        if (this._glide) this._glide = null;
        if (!this.frozen && this._inspect?.active) this.endInspect();
      }
    });
    addEventListener('keyup', (e) => this.keys.delete(e.code));
    addEventListener('blur', () => this.keys.clear());

    document.addEventListener('pointerlockchange', () => {
      this.locked = document.pointerLockElement === dom;
      if (this.locked) {
        this.pointerNDC.set(0, 0);
        dom.style.cursor = '';
      }
    });
    document.addEventListener('pointerlockerror', () => { this.dragLook = true; });

    document.addEventListener('mousemove', (e) => {
      if (!this.enabled) return;
      if (this.locked) {
        this._turn(e.movementX, e.movementY);
        return;
      }
      const rect = dom.getBoundingClientRect();
      this.pointerNDC.set(
        ((e.clientX - rect.left) / rect.width) * 2 - 1,
        -((e.clientY - rect.top) / rect.height) * 2 + 1
      );
      if (this._look) {
        const dx = e.clientX - this._look.x;
        const dy = e.clientY - this._look.y;
        this._look.moved += Math.abs(dx) + Math.abs(dy);
        if (this._look.moved > 5) {
          if (this._inspect?.active) {
            this._inspect.orbitYaw -= dx * 0.007;
            this._inspect.orbitPitch = Math.max(-0.35, Math.min(0.85, this._inspect.orbitPitch + dy * 0.005));
          } else if (!this.frozen) {
            this._turn(dx, dy);
          }
        }
        this._look.x = e.clientX;
        this._look.y = e.clientY;
      }
    });

    dom.addEventListener('mousedown', (e) => {
      if (!this.enabled || this._isTouch) return;
      if (this.locked && e.button === 0) {
        this.onSelect?.(new THREE.Vector2(0, 0));
        return;
      }
      if (!this.locked && e.button === 0 && (!this.frozen || this._inspect?.active)) {
        this._look = { x: e.clientX, y: e.clientY, moved: 0 };
      }
    });

    dom.addEventListener('wheel', (e) => {
      if (!this.enabled || !this._inspect?.active) return;
      e.preventDefault();
      this._inspect.orbitZoom = Math.max(0.55, Math.min(1.5, this._inspect.orbitZoom * (1 + e.deltaY * 0.0009)));
    }, { passive: false });

    addEventListener('mouseup', (e) => {
      if (!this.enabled || this._isTouch || this.locked) { this._look = null; return; }
      if (this._look && this._look.moved <= 5 && e.target === dom) {
        const rect = dom.getBoundingClientRect();
        const ndc = new THREE.Vector2(
          ((e.clientX - rect.left) / rect.width) * 2 - 1,
          -((e.clientY - rect.top) / rect.height) * 2 + 1
        );
        if (this.canSelectAt?.(ndc)) {
          this.onSelect?.(ndc);
        } else if (!this.frozen && !this.dragLook) {
          dom.requestPointerLock?.()?.catch?.(() => {});
        }
      }
      this._look = null;
    });

    // —— touch: left joystick to move, right side drag to look, tap to select ——
    this._isTouch = false;
    const stickEl = document.getElementById('stick');
    const nub = stickEl?.querySelector('.nub');
    dom.addEventListener('touchstart', (e) => {
      this._isTouch = true;
      if (!this.enabled) return;
      for (const t of e.changedTouches) {
        if (t.clientX < innerWidth * 0.45 && !this._stick && !this.frozen) {
          this._stick = { id: t.identifier, ox: t.clientX, oy: t.clientY, dx: 0, dy: 0 };
          if (stickEl) {
            stickEl.style.display = 'block';
            stickEl.style.left = (t.clientX - 56) + 'px';
            stickEl.style.top = (t.clientY - 56) + 'px';
          }
        } else if (!this._look) {
          this._look = { id: t.identifier, x: t.clientX, y: t.clientY, t0: performance.now(), moved: 0 };
        }
      }
      e.preventDefault();
    }, { passive: false });
    dom.addEventListener('touchmove', (e) => {
      if (!this.enabled) return;
      for (const t of e.changedTouches) {
        if (this._stick && t.identifier === this._stick.id) {
          const dx = t.clientX - this._stick.ox, dy = t.clientY - this._stick.oy;
          const len = Math.hypot(dx, dy) || 1;
          const cl = Math.min(len, 44);
          this._stick.dx = (dx / len) * (cl / 44);
          this._stick.dy = (dy / len) * (cl / 44);
          if (nub) nub.style.transform = `translate(${(dx / len) * cl}px, ${(dy / len) * cl}px)`;
        } else if (this._look && t.identifier === this._look.id) {
          const mx = t.clientX - this._look.x, my = t.clientY - this._look.y;
          this._look.moved += Math.abs(mx) + Math.abs(my);
          if (this._inspect?.active) {
            this._inspect.orbitYaw -= mx * 0.01;
            this._inspect.orbitPitch = Math.max(-0.35, Math.min(0.85, this._inspect.orbitPitch + my * 0.008));
          } else if (!this.frozen) {
            this._turn(mx * 2.2, my * 2.2);
          }
          this._look.x = t.clientX; this._look.y = t.clientY;
        }
      }
      e.preventDefault();
    }, { passive: false });
    dom.addEventListener('touchend', (e) => {
      for (const t of e.changedTouches) {
        if (this._stick && t.identifier === this._stick.id) {
          this._stick = null;
          if (stickEl) stickEl.style.display = 'none';
          if (nub) nub.style.transform = '';
        } else if (this._look && t.identifier === this._look.id) {
          if (performance.now() - this._look.t0 < 260 && this._look.moved < 14) {
            const rect = dom.getBoundingClientRect();
            const ndc = new THREE.Vector2(
              ((t.clientX - rect.left) / rect.width) * 2 - 1,
              -((t.clientY - rect.top) / rect.height) * 2 + 1
            );
            this.onSelect?.(ndc);
          }
          this._look = null;
        }
      }
    });
  }

  _turn(dx, dy) {
    this._glide = null;
    this.yaw -= dx * 0.0023;
    this.pitch = Math.max(-1.35, Math.min(1.35, this.pitch - dy * 0.0023));
  }

  reset() {
    this._glide = null;
    this._inspect = null;
    this.pos.set(0, EYE, 5.4);
    this.yaw = 0; this.pitch = 0;
  }

  walkTo(x, z, yaw, pitch = 0) {
    this._inspect = null;
    this._glide = {
      fromPos: this.pos.clone(),
      toPos: new THREE.Vector3(x, EYE, z),
      fromYaw: this.yaw,
      toYaw: yaw,
      fromPitch: this.pitch,
      toPitch: pitch,
      t: 0,
      dur: 0.72,
    };
  }

  inspect(camPos, lookTarget) {
    this._glide = null;
    const off = camPos.clone().sub(lookTarget);
    const dist = Math.max(off.length(), 0.1);
    const baseYaw = Math.atan2(off.x, off.z);
    const basePitch = Math.asin(Math.max(-0.95, Math.min(0.95, off.y / dist)));
    const prev = this._inspect;

    this._inspect = {
      active: true,
      target: lookTarget.clone(),
      baseDist: dist,
      baseYaw,
      basePitch,
      orbitYaw: 0,
      orbitPitch: 0,
      orbitZoom: 1,
      curTarget: prev ? prev.curTarget.clone() : lookTarget.clone(),
      curPos: prev ? prev.curPos.clone() : camPos.clone(),
      curQuat: prev ? prev.curQuat.clone() : this.camera.quaternion.clone(),
      blend: prev ? prev.blend : 0,
    };
  }

  endInspect() {
    if (this._inspect) this._inspect.active = false;
  }

  getActiveNDC() {
    return this.locked ? new THREE.Vector2(0, 0) : this.pointerNDC;
  }

  update(dt) {
    if (!this.enabled) return;

    if (this._inspect) {
      const ins = this._inspect;
      const rate = 5.5 * dt;
      if (ins.active) {
        ins.blend = Math.min(1, ins.blend + rate);
      } else {
        ins.blend = Math.max(0, ins.blend - rate);
        if (ins.blend === 0) this._inspect = null;
      }

      if (this._inspect) {
        const d = ins.baseDist * ins.orbitZoom;
        const pitch = Math.max(-0.2, Math.min(1.25, ins.basePitch + ins.orbitPitch));
        const yaw = ins.baseYaw + ins.orbitYaw;
        const cp = Math.cos(pitch);
        this._tmpVec.set(
          ins.target.x + Math.sin(yaw) * cp * d,
          ins.target.y + Math.sin(pitch) * d,
          ins.target.z + Math.cos(yaw) * cp * d
        );
        const smooth = 1 - Math.exp(-10 * dt);
        ins.curTarget.lerp(ins.target, smooth);
        ins.curPos.lerp(this._tmpVec, smooth);
        this._tmpMat.lookAt(ins.curPos, ins.curTarget, new THREE.Vector3(0, 1, 0));
        this._tmpQuat.setFromRotationMatrix(this._tmpMat);
        ins.curQuat.slerp(this._tmpQuat, smooth);
      }
    }

    if (this.frozen) { this.applyCamera(); return; }

    if (this._glide) {
      this._glide.t = Math.min(1, this._glide.t + dt / this._glide.dur);
      const u = this._glide.t * this._glide.t * (3 - 2 * this._glide.t);
      this.pos.lerpVectors(this._glide.fromPos, this._glide.toPos, u);
      this.yaw = lerpAngle(this._glide.fromYaw, this._glide.toYaw, u);
      this.pitch = this._glide.fromPitch + (this._glide.toPitch - this._glide.fromPitch) * u;
      if (this._glide.t >= 1) this._glide = null;
      this.applyCamera();
      return;
    }

    const fwd = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0)
      - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0)
      - (this._stick ? this._stick.dy : 0);
    const strafe = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0)
      - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0)
      + (this._stick ? this._stick.dx : 0);
    const len = Math.hypot(fwd, strafe);
    if (len > 0.01) {
      const s = (SPEED * Math.min(len, 1) * dt) / (len || 1);
      const sin = Math.sin(this.yaw), cos = Math.cos(this.yaw);
      this.pos.x += (-sin * fwd + cos * strafe) * s;
      this.pos.z += (-cos * fwd - sin * strafe) * s;
    }
    for (let pass = 0; pass < 2; pass++) {
      for (const o of this.obstacles) {
        const nx = Math.max(o.minX, Math.min(this.pos.x, o.maxX));
        const nz = Math.max(o.minZ, Math.min(this.pos.z, o.maxZ));
        const dx = this.pos.x - nx, dz = this.pos.z - nz;
        const d2 = dx * dx + dz * dz;
        if (d2 < RADIUS * RADIUS) {
          if (d2 > 1e-9) {
            const d = Math.sqrt(d2), push = (RADIUS - d) / d;
            this.pos.x += dx * push;
            this.pos.z += dz * push;
          } else {
            const pl = this.pos.x - o.minX, pr = o.maxX - this.pos.x;
            const pb = this.pos.z - o.minZ, pf = o.maxZ - this.pos.z;
            const m = Math.min(pl, pr, pb, pf);
            if (m === pl) this.pos.x = o.minX - RADIUS;
            else if (m === pr) this.pos.x = o.maxX + RADIUS;
            else if (m === pb) this.pos.z = o.minZ - RADIUS;
            else this.pos.z = o.maxZ + RADIUS;
          }
        }
      }
    }
    this.pos.x = Math.max(BOUNDS.minX, Math.min(BOUNDS.maxX, this.pos.x));
    this.pos.z = Math.max(BOUNDS.minZ, Math.min(BOUNDS.maxZ, this.pos.z));
    this.applyCamera();
  }

  applyCamera() {
    this._standEuler.set(this.pitch, this.yaw, 0, 'YXZ');
    this._standQuat.setFromEuler(this._standEuler);
    if (this._inspect && this._inspect.blend > 0) {
      const b = this._inspect.blend;
      const u = b * b * (3 - 2 * b);
      this.camera.position.lerpVectors(this.pos, this._inspect.curPos, u);
      this.camera.quaternion.copy(this._standQuat).slerp(this._inspect.curQuat, u);
    } else {
      this.camera.position.copy(this.pos);
      this.camera.quaternion.copy(this._standQuat);
    }
  }
}
