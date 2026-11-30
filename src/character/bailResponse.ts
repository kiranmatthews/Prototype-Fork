import { Box3, MathUtils, Vector3, type Quaternion } from 'three';
import { bailSurfaceHeight, type BailSurface } from './bailSurface';

const { clamp, smoothstep } = MathUtils;
const horizon = .30;

/** Incident memory from the gameplay collider. It can change rebound and
 * recovery, so it uses fixed-step motion and collision geometry exclusively. */
export class BailResponse {
  wall: Box3 | null = null;
  readonly wallNormal = new Vector3();
  wallTime = Infinity;
  floorTime = Infinity;
  guard = 0;
  airborneTime = 0;
  shock = 0;
  recoveryFace = 0; // positive when the chest faces the floor
  private floorKey: object | undefined;
  private floorLead = 0;
  private wallLead = 0;
  private nextWall: Box3 | null = null;
  private nextTime = Infinity;
  private readonly nextNormal = new Vector3();
  private readonly forward = new Vector3();

  reset(): void {
    this.wall = this.nextWall = null;
    this.wallTime = this.nextTime = this.floorTime = Infinity;
    this.floorKey = undefined;
    this.floorLead = this.wallLead = this.guard = this.airborneTime = this.shock = this.recoveryFace = 0;
  }

  step(dt: number, pos: Vector3, velocity: Vector3, gravity: number, floor: BailSurface | null, grounded: boolean): void {
    if (dt <= 0) return;
    this.shock *= Math.exp(-dt * (grounded ? 4 : 1.8));
    this.airborneTime = grounded ? 0 : this.airborneTime + dt;
    this.floorTime = Infinity;
    let key: object | undefined;
    if (!grounded && floor && !floor.lethal && !floor.outOfBounds && floor.normal.y > .3) {
      const n = floor.normal, clearance = Math.max(0, (pos.y - floor.y) * n.y);
      const closing = -velocity.dot(n);
      if (closing > .25) {
        // Positive root for clearance minus closing*t minus half the normal acceleration*t².
        const time = 2 * clearance / (closing + Math.sqrt(closing * closing + 2 * gravity * n.y * clearance));
        if (time <= horizon) {
          const dx = velocity.x * time, dz = velocity.z * time;
          const y = floor.y - (dx * n.x + dz * n.z) / n.y;
          if (Number.isFinite(bailSurfaceHeight(floor, pos.x + dx, y, pos.z + dz))) {
            key = floor.crate ?? floor.mesh;
            this.floorTime = time;
          }
        }
      }
    }
    this.floorLead = key ? Math.min(.2, (key === this.floorKey ? this.floorLead : 0) + dt) : 0;
    this.floorKey = key;
    const competingSurfaces = this.wall && Math.abs(this.floorTime - this.wallTime) < .09;
    const target = competingSurfaces ? 1 : Math.max(Math.min(1, this.shock),
      !grounded && this.floorTime === Infinity && !this.wall ? .72 * smoothstep(this.airborneTime, .14, .38) : 0);
    this.guard += (target - this.guard) * (1 - Math.exp(-dt * (target > this.guard ? 15 : 6)));
    if (target === 0 && this.guard < .002) this.guard = 0;
  }

  beginWallPass(): void {
    this.nextWall = null;
    this.nextTime = Infinity;
  }

  /** Piggybacks on the collision controller's pass over solid sides. The
   * projected body must actually overlap the face at the time it arrives. */
  considerWall(box: Box3, pos: Vector3, v: Vector3, half: { x: number; y: number; z: number }, gravity: number): void {
    const xmin = box.min.x - half.x, xmax = box.max.x + half.x;
    const zmin = box.min.z - half.z, zmax = box.max.z + half.z;
    const dx = v.x > 0 ? xmin - pos.x : xmax - pos.x;
    const dz = v.z > 0 ? zmin - pos.z : zmax - pos.z;
    const tx = Math.abs(v.x) > .01 ? dx / v.x : -Infinity;
    const tz = Math.abs(v.z) > .01 ? dz / v.z : -Infinity;
    const time = Math.max(tx, tz);
    if (time < 0 || time > horizon || time >= this.nextTime) return;
    const x = pos.x + v.x * time, z = pos.z + v.z * time;
    if (x < xmin - .001 || x > xmax + .001 || z < zmin - .001 || z > zmax + .001) return;
    const y = pos.y + v.y * time - .5 * gravity * time * time;
    if (y + .32 >= box.max.y || y + 2 * half.y <= box.min.y) return;
    const xFace = tx > tz;
    if (Math.abs(xFace ? v.x : v.z) < 1.5) return;
    this.nextWall = box;
    this.nextTime = time;
    this.nextNormal.set(xFace ? -Math.sign(v.x) : 0, 0, xFace ? 0 : -Math.sign(v.z));
  }

  endWallPass(dt: number): void {
    const sameFace = this.wall === this.nextWall && this.wallNormal.dot(this.nextNormal) > .95;
    this.wallLead = this.nextWall ? Math.min(.2, (sameFace ? this.wallLead : 0) + dt) : 0;
    this.wall = this.nextWall;
    this.wallTime = this.nextTime;
    this.wallNormal.copy(this.nextNormal);
  }

  /** A straight drop compresses the body. A prepared oblique landing sends
   * more of the existing slide into a shoulder roll. Neither can add energy. */
  landing(floor: BailSurface, into: number): number {
    const key = floor.crate ?? floor.mesh;
    if (!key || key !== this.floorKey || floor.slippy || floor.lethal || floor.outOfBounds) return 0;
    const amount = this.readiness(this.floorLead, into);
    this.floorKey = undefined;
    this.floorLead = 0;
    return amount;
  }

  wallContact(box: Box3 | undefined, normal: Vector3, into: number): number {
    if (!box || box !== this.wall || this.wallNormal.dot(normal) < .95) return 0;
    const amount = this.readiness(this.wallLead, into);
    this.wallLead = 0;
    this.wall = null;
    return amount;
  }

  private readiness(lead: number, into: number): number {
    return smoothstep(lead, .025, .15) * (1 - smoothstep(into, 16, 36)) / (1 + this.shock);
  }

  impact(into: number, preparation: number): void {
    this.shock = Math.min(1.5, this.shock + smoothstep(into, 5, 27) * (1 - .55 * preparation));
  }

  startRecovery(facing: Quaternion, normal: Vector3): void {
    // The skater's authored chest faces local +Z.
    this.recoveryFace = clamp(-this.forward.set(0, 0, 1).applyQuaternion(facing).dot(normal), -1, 1);
    this.guard = 0;
    this.beginWallPass();
    this.endWallPass(0);
    this.floorKey = undefined;
    this.floorTime = Infinity;
    this.floorLead = 0;
  }
}
