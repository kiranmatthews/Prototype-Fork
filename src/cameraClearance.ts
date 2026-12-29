import * as THREE from 'three';
import type {Level} from './level';

const DEG = Math.PI / 180;
const UP = new THREE.Vector3(0, 1, 0);
const clamp = THREE.MathUtils.clamp;

/** Critically damped, including when the destination changes during a turn. */
class Follow {
  value = 0;
  private speed = 0;

  step(goal: number, dt: number, rate: number, snap: boolean, maxRate = Infinity): number {
    if (snap) { this.speed = 0; return this.value = goal; }
    const x = this.value - goal, e = Math.exp(-rate * dt), carry = (this.speed + rate * x) * dt;
    if (!dt) return this.value;
    this.speed = clamp((this.speed - rate * carry) * e, -maxRate, maxRate);
    const change = (x + carry) * e - x;
    return this.value += clamp(change, -maxRate * dt, maxRate * dt);
  }
}

/** Solve against the unadjusted shot, so clearing a wall never makes the
 * next frame see an empty path and start dropping straight back into it. */
export class CameraClearance {
  private readonly ray = new THREE.Raycaster();
  private readonly hits: THREE.Intersection[] = [];
  private readonly right = new THREE.Vector3();
  private readonly flat = new THREE.Vector3();
  private readonly eye = new THREE.Vector3();
  private readonly from = new THREE.Vector3();
  private readonly previous = new THREE.Vector3();
  private readonly travel = new THREE.Vector3();
  private readonly lift = new Follow();
  private readonly pull = new Follow();
  private yaw = 0;
  private hold = 0;
  private peak = 0;
  private room = Infinity;
  private anticipating = 0;
  /** (what he bursts through does not count when it looks ahead: he only gets behind it once it is gone) */
  private ahead = false;

  constructor() { this.ray.firstHitOnly = true; }

  private probe(level: Level, height: number, side = 0): number {
    const ray = this.ray, {origin, direction} = ray.ray;
    origin.copy(this.from).addScaledVector(this.right, side).y += height;
    direction.subVectors(this.eye, origin);
    const length = direction.length();
    direction.normalize();
    ray.near = .18;
    ray.far = length + .25;
    const near = level.parkSurfaces?.nearby((origin.x + this.eye.x) * .5, (origin.z + this.eye.z) * .5, .5 * length + .5);
    this.hits.length = 0;
    const hits = near ? ray.intersectObjects(near, false, this.hits) : level.raycastGround(ray);
    let distance = (this.ahead ? hits.find(hit => hit.object.userData.bursts !== true) : hits[0])?.distance ?? Infinity;
    const scenery = level.carlisleScenery;
    if (scenery?.meshes.length) {
      const fraction = scenery.cameraFraction(origin, this.eye, .025);
      if (fraction < 1) distance = Math.min(distance, fraction * length);
    }
    return distance;
  }

  /** A wall covers more than one height and has width. A single tube
   * through the rider, or a post beside him, can stay in the picture. */
  private roomAt(level: Level, angle: number, radius: number): number {
    this.eye.copy(this.from).addScaledVector(this.flat, radius * Math.cos(angle));
    this.eye.y += radius * Math.sin(angle);
    const mid = this.probe(level, 0);
    const low = this.probe(level, -.76);
    if (mid === Infinity && low === Infinity) return radius;
    if ((low === Infinity || mid === Infinity) && this.probe(level, mid === Infinity ? -.37 : .72) === Infinity) return radius;
    const y = mid === Infinity ? -.6 : 0;
    if (this.probe(level, y, .45) === Infinity && this.probe(level, y, -.45) === Infinity) return radius;
    return clamp(Math.min(mid, low) - .28, .9, radius);
  }

  /** Prefer keeping the arm at full length. A ceiling may leave only a
   * narrow band of usable angles, so search from the lowest pitch up. */
  private solve(level: Level, yaw: number, pitch: number, radius: number): number {
    this.flat.set(Math.sin(yaw), 0, Math.cos(yaw));
    this.right.crossVectors(UP, this.flat);
    let best = this.roomAt(level, pitch, radius);
    const limit = Math.max(0, 78 * DEG - pitch);
    let lift = 0;
    for (let lo = 0; lo < limit && best < radius; lo += 8 * DEG) {
      let hi = Math.min(lo + 8 * DEG, limit);
      const room = this.roomAt(level, pitch + hi, radius);
      if (room <= best) continue;
      if (room === radius) {
        for (let i = 0; i < 3; i++) {
          const mid = (lo + hi) * .5;
          if (this.roomAt(level, pitch + mid, radius) === radius) hi = mid;
          else lo = mid;
        }
        // Clearance for his feet and the far end of the board as the
        // camera eases into the turn. Never add it through a ceiling.
        const above = Math.min(hi + clamp(hi * .46, 2 * DEG, 6 * DEG), limit);
        if (this.roomAt(level, pitch + above, radius) === radius) hi = above;
      }
      lift = hi;
      best = room;
    }
    this.room = best;
    return lift;
  }

  apply(camera: THREE.PerspectiveCamera, pivot: THREE.Vector3, level: Level, dt: number, snap: boolean): void {
    const offset = this.eye.subVectors(camera.position, pivot);
    const radius = offset.length();
    if (radius < .5) return;
    const pitch = Math.asin(clamp(offset.y / radius, -1, 1));
    const yaw = Math.atan2(offset.x, offset.z);
    dt = clamp(dt, 0, .1);
    let target = 0;
    // Include the eye's arc. At rest a manual look can sweep through
    // several metres of scenery without the rider taking a single step.
    if (!snap && dt > 0) {
      this.travel.subVectors(pivot, this.previous).divideScalar(dt).clampLength(0, 18);
      this.travel.y = Math.max(0, this.travel.y);
      const rate = clamp(Math.atan2(Math.sin(yaw - this.yaw), Math.cos(yaw - this.yaw)) / dt, -3.5, 3.5);
      if (this.travel.lengthSq() > .25 || Math.abs(rate) > .12) {
        this.ahead = true;
        for (const time of [.16, .34]) {
          this.from.copy(pivot).addScaledVector(this.travel, time);
          const ahead = yaw + rate * time;
          this.right.set(Math.cos(ahead), 0, -Math.sin(ahead));
          this.eye.set(Math.sin(ahead), Math.tan(pitch), Math.cos(ahead)).setLength(radius).add(this.from);
          // A prediction must actually reach the surface. Counting the
          // lens margin here causes a false rise just before a crossing.
          const mid = this.probe(level, 0);
          if (mid > radius || mid < 1) continue;
          const lift = this.solve(level, ahead, pitch, radius);
          if (this.room === radius) target = Math.max(target, lift);
        }
        this.ahead = false;
      }
    }
    this.yaw = yaw;
    this.previous.copy(pivot);
    this.from.copy(pivot);
    const needed = this.solve(level, yaw, pitch, radius);
    // (a toon park has bridges and roofs over its ways: it does not rise for something ahead into one that is over him now)
    if (level.toonPark && target > needed) { const room = this.room; if (this.roomAt(level, Math.min(pitch + target, 78 * DEG), radius) < radius) target = 0; this.room = room; }
    // Require consecutive predictions. A lone slow frame on impact can
    // extrapolate a sharp turn the skater never actually makes.
    this.anticipating = target ? this.anticipating + Math.min(dt, 1 / 30) : 0;
    target = Math.max(needed, this.anticipating >= .045 ? target : 0);
    // Bridge gaps between wall sections and let the camera settle slowly.
    this.hold -= dt;
    if (snap || target >= this.peak || this.hold <= 0 || this.room < radius) {
      this.peak = target;
      this.hold = .15;
    }
    const lift = clamp(this.lift.step(this.peak, dt, this.peak > this.lift.value ? 15 : 8, snap, 135 * DEG), 0, Math.max(0, 78 * DEG - pitch));
    const pull = this.pull.step(radius - this.room, dt, this.room < radius ? 22 : 7, snap);
    if (lift < .00001 && pull < .0001) return;
    // Rotate position and view together, preserving the intended aim
    // offset, lens, heading and distance throughout the move.
    camera.position.sub(pivot).setLength(Math.max(.9, radius - pull)).applyAxisAngle(this.right, -lift).add(pivot);
    camera.rotateX(-lift);
    camera.updateMatrixWorld();
  }
}
