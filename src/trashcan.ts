import * as THREE from 'three';
import type { TrashcanCue } from './trashcanSounds';
import { CAN_HEIGHT, CAN_RADIUS, FOOT_RADIUS, LID_RADIUS, makeTrashcanMesh } from './trashcanMesh';

type Sound = (cue: TrashcanCue, gain: number, rate: number) => (() => void) | undefined;
type World = { raycastGround(ray: THREE.Raycaster): THREE.Intersection[]; killY: number };
const clamp = THREE.MathUtils.clamp;
const down = new THREE.Vector3(0, -1, 0);
const ray = new THREE.Raycaster();

// All moving parts stay in the authored prop's local frame, including after the lid comes off.
export class Trashcan {
  readonly root = new THREE.Group();
  readonly parts = makeTrashcanMesh();
  private readonly rest = new Float32Array(this.parts.body.geometry.getAttribute('position').array);
  private readonly tip = new THREE.Vector3();
  private readonly axis = new THREE.Vector3();
  private readonly velocity = new THREE.Vector3();
  private readonly stops: (() => void)[] = [];
  private phase: 'ready' | 'moving' | 'settled' = 'ready';
  private age = 0;
  private strength = 0;
  private dentX = 0;
  private dentZ = 0;
  private dentY = 0;
  private squash = 0;
  private angle = 0;
  private angularSpeed = 0;
  private slide = 0;
  private slideSpeed = 0;
  private floorOffset = 0;
  private fallSpeed = 0;
  private bodyHit = false;
  private bodyRest = false;
  private lidHit = false;
  private lidRest = false;
  private lidWobble = 0;
  private landingTilt = 0;
  private lidRate = 1;
  private twist = 1;

  constructor(p: [number, number, number], size: number, yaw: number, private sound: Sound) {
    this.root.name = 'Crushable trashcan';
    this.root.position.set(...p);
    this.root.rotation.y = THREE.MathUtils.degToRad(yaw);
    this.root.scale.setScalar(clamp(size, .25, 4));
    this.parts.lid.rotation.order = 'YXZ';
    this.parts.lid.position.y = CAN_HEIGHT;
    this.root.add(this.parts.body, this.parts.lid);
  }

  /** Intersect the horizontal swept disc and the body-height interval at the same instant. */
  touch(from: THREE.Vector3, to: THREE.Vector3, half: {x:number;y:number;z:number}, heading: THREE.Vector3, dt: number): 'side' | 'top' | undefined {
    if (this.phase !== 'ready' || dt <= 0) return;
    const size = this.root.scale.x, centre = this.root.position;
    const dx = to.x - from.x, dy = to.y - from.y, dz = to.z - from.z;
    const x = from.x - centre.x, y = from.y - centre.y, z = from.z - centre.z;
    const radius = CAN_RADIUS * size + Math.min(half.x, half.z);
    if (Math.abs(x + dx * .5) > radius + Math.abs(dx) * .5 ||
        Math.abs(z + dz * .5) > radius + Math.abs(dz) * .5) return;
    const a = dx * dx + dz * dz, b = x * dx + z * dz, c = x * x + z * z - radius * radius;
    const speed = Math.sqrt(a) / dt, descent = Math.max(0, -dy / dt);
    if (Math.max(speed, descent) < .35) return;
    let enter = 0, leave = 1;
    if (a > 1e-12) {
      const disc = b * b - a * c;
      if (disc < 0) return;
      const root = Math.sqrt(disc);
      enter = Math.max(enter, (-b - root) / a);
      leave = Math.min(leave, (-b + root) / a);
    } else if (c > 0) return;
    const top = (CAN_HEIGHT + .07) * size, bottom = -2 * half.y;
    const topTime = dy < 0 ? (top - y) / dy : -Infinity;
    const throughLid = topTime >= enter - .0001 && topTime <= leave && topTime >= -.0001;
    if (dy !== 0) {
      const t1 = (bottom - y) / dy, t2 = (top - y) / dy;
      enter = Math.max(enter, Math.min(t1, t2));
      leave = Math.min(leave, Math.max(t1, t2));
    } else if (y > top || y < bottom) return;
    if (enter > leave) return;
    // An actor already touching the rim can move away without striking it again.
    if (!throughLid && c >= -radius * .1 && b >= 0 && enter === 0) return;

    const yaw = this.root.rotation.y, cs = Math.cos(yaw), sn = Math.sin(yaw);
    const hx = x + dx * enter, hz = z + dz * enter, length = Math.hypot(hx, hz);
    this.dentX = (hx * cs - hz * sn) / Math.max(.001, length);
    this.dentZ = (hx * sn + hz * cs) / Math.max(.001, length);
    this.dentY = throughLid ? .82 : clamp((y + dy * enter + half.y * .7) / size, .23, .91);
    const moveX = speed > .35 ? dx / Math.sqrt(a) : heading.x;
    const moveZ = speed > .35 ? dz / Math.sqrt(a) : heading.z;
    this.tip.set(moveX * cs - moveZ * sn - .50 * this.dentX, 0, moveX * sn + moveZ * cs - .50 * this.dentZ);
    if (this.tip.lengthSq() < .001) this.tip.set(0, 0, -1);
    this.tip.normalize();
    this.axis.set(this.tip.z, 0, -this.tip.x);
    this.twist = this.tip.x * this.dentZ - this.tip.z * this.dentX >= 0 ? 1 : -1;
    this.strength = clamp((throughLid ? descent : speed) / 14, .14, 1);
    this.squash = throughLid ? .40 + .23 * this.strength : .10 + .17 * this.strength;
    this.angularSpeed = (throughLid ? 1.9 : 2.6) + 2.4 * this.strength;
    this.slideSpeed = .6 + 1.5 * this.strength;
    this.velocity.copy(this.tip).multiplyScalar(1.4 + 1.6 * this.strength)
      .addScaledVector(this.axis, this.twist * (1.6 + this.strength));
    this.velocity.y = (throughLid ? 1.6 : 2.6) + this.strength;
    this.lidRate = 1.05 - .10 * this.strength;
    this.phase = 'moving';
    this.play('trashcanCrush', .72 + .26 * this.strength, (throughLid ? .79 : .88) + .09 * (1 - this.strength));
    return throughLid ? 'top' : 'side';
  }

  private play(cue: TrashcanCue, gain: number, rate: number): void {
    const stop = this.sound(cue, gain, rate);
    if (stop) this.stops.push(stop);
  }

  private deform(amount: number): void {
    const geom = this.parts.body.geometry, pos = geom.getAttribute('position');
    for (let i = 0; i < this.rest.length; i += 3) {
      const x = this.rest[i], y = this.rest[i+1], z = this.rest[i+2];
      const r = Math.hypot(x, z), nx = x / (r || 1), nz = z / (r || 1);
      const band = Math.sin(Math.PI * clamp(y / 1.06, 0, 1));
      const facing = Math.max(0, nx * this.dentX + nz * this.dentZ);
      const crease = Math.exp(-Math.pow((y - this.dentY + .06 * (nx - nz)) / .22, 2));
      const fold = .17 * this.squash * band * Math.cos(y * 6 * Math.PI + .65 * nx - .35 * nz);
      const wrinkle = r < .03 ? 0 : amount * (fold - (.12 + this.strength * .15) * facing ** 3 * crease);
      pos.setXYZ(i / 3, x + nx * wrinkle, y * (1 - amount * this.squash) - .065 * amount * facing * band, z + nz * wrinkle);
    }
    pos.needsUpdate = true;
    geom.computeVertexNormals();
    geom.computeBoundingSphere();
  }

  private floor(world: World, x: number, z: number, ceiling: number): number {
    const p = this.root.position, s = this.root.scale.x, a = this.root.rotation.y;
    ray.ray.origin.set(p.x + s * (x * Math.cos(a) + z * Math.sin(a)), p.y + s * (ceiling + .08),
      p.z + s * (z * Math.cos(a) - x * Math.sin(a)));
    ray.ray.direction.copy(down);
    ray.far = Math.max(0, ray.ray.origin.y - world.killY);
    const hit = world.raycastGround(ray)[0];
    return hit ? (hit.point.y - p.y) / s : -Infinity;
  }

  update(dt: number, world: World): void {
    if (this.phase !== 'moving' || dt <= 0) return;
    const steps = Math.ceil(Math.min(dt, .15) * 60), h = Math.min(dt, .15) / steps;
    for (let i = 0; i < steps && !(this.bodyRest && this.lidRest); i++) {
      const wasCrushing = this.age < .19;
      this.age += h;
      if (wasCrushing) this.deform(1 - (1 - Math.min(1, this.age / .19)) ** 3);
      if (!this.bodyRest) this.tipBody(h, world);
      if (!this.lidRest) this.moveLid(h, world);
    }
    if (this.bodyRest && this.lidRest) this.phase = 'settled';
  }

  private tipBody(dt: number, world: World): void {
    const body = this.parts.body;
    const restAngle = Math.atan2(1.05 * (1 - this.squash), .415 - FOOT_RADIUS);
    this.angularSpeed += 12 * Math.sin(Math.max(.12, this.angle)) * dt;
    this.angle += this.angularSpeed * dt;
    this.slide += this.slideSpeed * dt;
    this.slideSpeed *= Math.exp(-(this.bodyHit ? 7 : 2.8) * dt);
    const travel = this.slide + FOOT_RADIUS * (1 - Math.cos(Math.min(this.angle, restAngle)));
    body.position.copy(this.tip).multiplyScalar(travel);
    const floor = this.floor(world, body.position.x, body.position.z, this.floorOffset);
    this.fallSpeed -= 16 * dt;
    this.floorOffset += this.fallSpeed * dt;
    const supported = this.floorOffset <= floor;
    if (supported) { this.floorOffset = floor; this.fallSpeed = 0; }
    if (this.angle >= restAngle) {
      this.angle = restAngle;
      if (supported) {
        if (!this.bodyHit) {
          this.play('trashcanFall', .51 + .25 * this.strength, .91 + .10 * (1 - this.strength));
          this.bodyHit = true;
        }
        this.angularSpeed = this.angularSpeed > .58 ? -.22 * this.angularSpeed : 0;
        this.bodyRest = this.angularSpeed === 0 && this.slideSpeed < .04;
      } else this.angularSpeed = 0;
    }
    body.position.y = this.floorOffset + FOOT_RADIUS * Math.sin(this.angle);
    body.quaternion.setFromAxisAngle(this.axis, this.angle);
    if (this.root.position.y + body.position.y * this.root.scale.y < world.killY) {
      body.visible = false; this.bodyRest = true;
    }
  }

  private moveLid(dt: number, world: World): void {
    const lid = this.parts.lid, previousY = lid.position.y;
    lid.position.addScaledVector(this.velocity, dt);
    this.velocity.y -= 14 * dt;
    const tilt = this.lidWobble > 0 ? this.landingTilt * Math.max(0, 1 - this.lidWobble / 2.7) ** .8 :
      Math.min(1.18, this.age * (2.7 + this.strength));
    const clearance = LID_RADIUS * Math.sin(tilt) + .049 * Math.cos(tilt);
    const floor = this.floor(world, lid.position.x, lid.position.z, previousY);
    if (this.velocity.y <= 0 && lid.position.y - clearance <= floor + (this.lidHit ? .025 : 0)) {
      if (!this.lidHit) {
        this.play('trashcanLid', .32 + .13 * this.strength, this.lidRate);
        this.lidHit = true;
        this.landingTilt = tilt;
      }
      this.lidWobble += dt * this.lidRate;
      lid.position.y = floor + clearance;
      this.velocity.multiplyScalar(Math.exp(-3.7 * dt));
      this.velocity.y = 0;
      this.lidRest = this.lidWobble >= 2.7;
      if (this.lidRest) { lid.position.y = floor + .049; lid.rotation.x = 0; }
    }
    if (!this.lidRest) {
      lid.rotation.x = tilt;
      lid.rotation.y += this.twist * (8 + this.lidWobble * 5) * dt;
    }
    if (this.root.position.y + lid.position.y * this.root.scale.y < world.killY) {
      lid.visible = false; this.lidRest = true;
    }
  }

  stopSounds(): void {
    for (const stop of this.stops) stop();
    this.stops.length = 0;
  }

  reset(): void {
    if (this.phase === 'ready') return;
    this.stopSounds();
    this.phase = 'ready';
    this.age = this.angle = this.slide = this.floorOffset = this.fallSpeed = this.lidWobble = 0;
    this.bodyHit = this.lidHit = this.bodyRest = this.lidRest = false;
    this.parts.body.position.set(0, 0, 0);
    this.parts.body.quaternion.identity();
    this.parts.lid.position.set(0, CAN_HEIGHT, 0);
    this.parts.lid.rotation.set(0, 0, 0);
    this.parts.body.visible = this.parts.lid.visible = true;
    this.deform(0);
  }
}
