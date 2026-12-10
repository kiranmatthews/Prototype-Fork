import * as THREE from 'three';
import {CONST} from '../tuning';
import type {Level} from '../level';

const DOWN = new THREE.Vector3(0, -1, 0);
const FOOTPRINT = {across: .19, along: .4, above: .56, reach: 1.04};
const DEFAULT_FEET_OFFSET = .21;
const DEFAULT_HORIZON = 3;
const DEFAULT_LOOK_EVERY = .04;

export interface PredictedLanding {
  time: number;
  point: THREE.Vector3;
  normal: THREE.Vector3;
  velocity: THREE.Vector3;
  lethal: boolean;
}

export interface AirProjectionOptions {
  horizon?: number;
  lookEvery?: number;
  minNormalY?: number;
  sea?: (x: number, z: number) => number | null;
  footprint?: boolean;
  feetOffset?: number;
  skipBefore?: number;
  headingHint?: {x: number; z: number};
}

/** What a ray meets, nearest first: a Shopify park's own surfaces near
 * `x, z`, or the ground the main game's levels are built of. */
function surfacesHit(level: Level, ray: THREE.Raycaster, x: number, z: number, reach: number): THREE.Intersection[] {
  const park = level.parkSurfaces;
  if (park) return ray.intersectObjects(park.nearby(x, z, reach), false);
  return typeof level.raycastGround === 'function' ? level.raycastGround(ray) : ray.intersectObjects(level.groundMeshes, false);
}

/** Clamped cubic smoothstep `0..1`. */
export function smoothS(t: number): number {
  const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x);
}

/** Shopify's smoothed total flight time tracker (`Sx` in `World-CZoNt2LH.js`). */
export function shopifyBlendTime(total: number, elapsed: number, remaining: number, dt: number, tau = .15): number {
  const next = elapsed + Math.max(0, remaining);
  if (tau <= 0 || !(dt > 0)) return next;
  return total + (next - total) * (1 - Math.exp(-dt / tau));
}

/** Shopify's eased turn progress `0..1` (`yx(p, 1, easeWeight) / 360` in `World-CZoNt2LH.js`). */
export function shopifyEaseTurn(progress: number, easeWeight = .5): number {
  const r = Math.min(1, Math.max(0, progress));
  const s = r * r * (3 - 2 * r);
  const a = Math.min(1, Math.max(0, easeWeight));
  return (1 - a) * r + a * s;
}

/** Shared Shopify-style ballistic landing projector for BoneMan's skatepark airs.
 * Steps BoneMan's exact fixed-step trajectory against `level.parkSurfaces`, filters
 * out back-faces, ceilings, head-on walls, hazards and sea, and averages the landing
 * surface normal across the board's footprint. */
export class AirProjector {
  private readonly ray = new THREE.Raycaster();
  private readonly from = new THREE.Vector3();
  private readonly to = new THREE.Vector3();
  private readonly axis = new THREE.Vector3();
  private readonly heading = new THREE.Vector3(0, 0, -1);
  private readonly across = new THREE.Vector3(1, 0, 0);
  private readonly faceN = new THREE.Vector3();
  private readonly sum = new THREE.Vector3();
  private readonly sampleOrigin = new THREE.Vector3();

  /** Average surface normal across the board's footprint at `at`, centre weighted twice. */
  footprintNormal(
    level: Level,
    at: THREE.Vector3,
    centreNormal: THREE.Vector3,
    heading: {x: number; z: number},
    minNormalY: number,
    out: THREE.Vector3,
  ): THREE.Vector3 {
    const hl = Math.hypot(heading.x, heading.z);
    if (hl > 1e-5) this.heading.set(heading.x / hl, 0, heading.z / hl);
    this.across.set(this.heading.z, 0, -this.heading.x);
    this.sum.copy(centreNormal).multiplyScalar(2);
    for (const [a, b] of [[FOOTPRINT.across, 0], [-FOOTPRINT.across, 0], [0, FOOTPRINT.along], [0, -FOOTPRINT.along]]) {
      const ox = this.across.x * a + this.heading.x * b;
      const oz = this.across.z * a + this.heading.z * b;
      this.sampleOrigin.set(at.x + ox, at.y + FOOTPRINT.above, at.z + oz);
      this.ray.set(this.sampleOrigin, DOWN);
      this.ray.far = FOOTPRINT.reach;
      const hit = surfacesHit(level, this.ray, this.sampleOrigin.x, this.sampleOrigin.z, 1)[0];
      if (!hit?.face) continue;
      this.faceN.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).normalize();
      if (this.faceN.y >= minNormalY) this.sum.add(this.faceN);
    }
    if (this.sum.lengthSq() < 1e-8) return out.copy(centreNormal).normalize();
    return out.copy(this.sum).normalize();
  }

  /** Project a ballistic flight from `startPos` with velocity `vel` under `gravityAt(vy, t)`. */
  predict(
    level: Level,
    startPos: {x: number; y: number; z: number},
    vel: {x: number; y: number; z: number},
    gravityAt: (vy: number, t: number) => number,
    options: AirProjectionOptions = {},
    out?: PredictedLanding,
  ): PredictedLanding | null {
    const dt = CONST.fixedStep;
    const horizon = options.horizon ?? DEFAULT_HORIZON;
    const lookEvery = options.lookEvery ?? DEFAULT_LOOK_EVERY;
    const minNormalY = options.minNormalY ?? .2;
    const feetOffset = options.feetOffset ?? DEFAULT_FEET_OFFSET;
    const skipBefore = options.skipBefore ?? 0;
    const sea = options.sea;
    const killY = (level as any).killY ?? -Infinity;

    const vx = vel.x, vz = vel.z;
    let vy = vel.y, x = startPos.x, y = startPos.y, z = startPos.z;
    let t = 0, lookedAt = 0;
    const speedXZ = Math.hypot(vx, vz);
    if (speedXZ > 1e-4) this.heading.set(vx / speedXZ, 0, vz / speedXZ);
    else if (options.headingHint && Math.hypot(options.headingHint.x, options.headingHint.z) > 1e-4) {
      const l = Math.hypot(options.headingHint.x, options.headingHint.z);
      this.heading.set(options.headingHint.x / l, 0, options.headingHint.z / l);
    }

    this.from.set(x, y + feetOffset, z);
    while (t < horizon) {
      const g = gravityAt(vy, t);
      vy -= g * dt;
      if (CONST.maxFallSpeed) vy = Math.max(vy, -CONST.maxFallSpeed);
      x += vx * dt;
      y += vy * dt;
      z += vz * dt;
      t += dt;
      const chordDt = t - lookedAt;
      if (chordDt < lookEvery && t < horizon) continue;
      lookedAt = t;
      this.to.set(x, y + feetOffset, z);
      const length = this.to.distanceTo(this.from);
      if (length > 1e-4) {
        this.axis.subVectors(this.to, this.from).divideScalar(length);
        this.ray.set(this.from, this.axis);
        this.ray.far = length;
        const hits = surfacesHit(level, this.ray, this.from.x, this.from.z, length + 1);
        for (const hit of hits) {
          if (!hit.face) continue;
          this.faceN.copy(hit.face.normal).transformDirection(hit.object.matrixWorld).normalize();
          const into = this.faceN.dot(this.axis);
          if (into >= 0) continue; // back-face or surface being left
          const hitTime = Math.max(0, t - chordDt * (1 - hit.distance / length));
          if (hitTime < skipBefore) continue;
          const data = hit.object.userData;
          const seaY = sea ? sea(hit.point.x, hit.point.z) : null;
          if (
            this.faceN.y < -.3 ||
            (this.faceN.y < minNormalY && into < -.6) ||
            data.lethal ||
            data.outOfBounds ||
            hit.point.y < killY + 1 ||
            (seaY !== null && hit.point.y < seaY)
          ) {
            return null;
          }
          if (this.faceN.y < minNormalY) continue;
          const res: PredictedLanding = out ?? {
            time: 0,
            point: new THREE.Vector3(),
            normal: new THREE.Vector3(),
            velocity: new THREE.Vector3(),
            lethal: false,
          };
          res.time = hitTime;
          res.point.copy(hit.point);
          res.velocity.set(vx, vy, vz);
          res.lethal = false;
          if (options.footprint === false) res.normal.copy(this.faceN);
          else this.footprintNormal(level, hit.point, this.faceN, this.heading, minNormalY, res.normal);
          return res;
        }
      }
      this.from.copy(this.to);
    }
    return null;
  }
}
