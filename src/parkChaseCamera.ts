import * as THREE from 'three';
import {SkateChaseCamera} from './skateChaseCamera';
import {CameraLookOffset} from './cameraLook';
import {syncChaseArmToFreeOrbit} from './shopifySkate/camera';
import {PARK_SCALE, RIDER_SCALE} from './shopifySkate/riderScale';
import {CONST, TUNING} from './tuning';
import type {Player} from './player';
import type {Level} from './level';

/* The park camera BoneMan plays under in the Shopify skate park, for the main
 * game's park and competition levels.
 *
 * There it is three things. Shopify's own chase arm films him on the flat,
 * fed his feet, travel and heading. Shopify's orbit lets the right stick look
 * around him while he stands still. And on banks and vert air his own wall
 * frame (`SkateChaseCamera`) is blended over the two by how steep he stands.
 *
 * The arm and the orbit below are Shopify's (public/skate, its camera's arm
 * and free look), with the parts BoneMan never reaches left out: its client
 * predicts no landing for him, and he has no manuals, wind or spine camera
 * there, so the hop glide, held look, side shot and their kin never ran.
 * Both work in the park's own metres and Unity's left-handed axes, as the
 * originals do, with every length and rate of Shopify's unchanged.
 * `ParkChaseCamera` converts on the way in and out, as its adapter does. */

const DEG = Math.PI / 180, RAD = 180 / Math.PI;
const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);
const clamp01 = (value: number) => clamp(value, 0, 1);
const mix = (from: number, to: number, share: number) => from + (to - from) * clamp01(share);
const toward = (from: number, to: number, step: number) =>
  Math.abs(to - from) <= step ? to : from + (to - from >= 0 ? 1 : -1) * step;
const smooth = (value: number) => { const t = clamp01(value); return t * t * (3 - 2 * t); };
const ease = (rate: number, dt: number) => 1 - Math.exp(-rate * dt);
const UP = Object.freeze(new THREE.Vector3(0, 1, 0));
const AHEAD = Object.freeze(new THREE.Vector3(0, 0, 1));
const DOWN = Object.freeze(new THREE.Vector3(0, -1, 0));

/** Shopify's lens: 66.67 degrees tall. */
export const PARK_CAMERA_FOV = 66.67;

// The arm. Lengths in park metres, angles in degrees, rates per second.
const ARM = {
  distance: 2.95, speedDistance: .04, speedDistanceMost: .6,
  elevation: 28, uphillElevation: 12, downhillElevation: 8, downhillElevationMost: 32, slopeRate: 2.5,
  base: .4, look: 1, heightMost: 2.8,
  grindDistance: 2.5, grindElevation: 30, grindLook: .8, grindBlend: .5,
  moving: .5, facingSpeed: 1, travelSpeed: 3,
  swingRate: .9, swingRateMost: 3.5, swingSpeedMoving: 140, swingSpeedStill: 90,
  spinShare: .55, spinJump: 600, spinKeep: .9, spinSmooth: 10, spinPitch: 30,
  slackEnter: -.17, slackLeave: .17, passSide: 3.2, passRate: 5,
  riseTime: .1, fallTime: .3, airTime: .5, lowest: 15,
  roofReach: 4.4, roofClear: .6, roofLeast: .1, roofDown: 8, roofUp: 3,
  dropAhead: 1.5, dropAheadMost: 7, dropProbe: 2.5, dropFar: 8.5, dropNone: 6, dropLeast: 1,
  dropAngle: 15, dropAngleMost: 45, dropRate: 30, dropSamples: 5,
  castRadius: .25, reachLeast: .8, lead: .15, swingUp: 40, swingUpRate: 160,
  reachIn: 10, reachOut: 4, reachSlack: .2, reachPast: .1,
  turnRate: 14, trackTime: .25, aimOver: 3,
};

/** Where the arm stands for BoneMan (the adapter's `boneManArmFraming`). */
export interface ArmFraming { distance: number; height: number; look: number; elevation: number; clear: boolean }

interface ArmHit { point: THREE.Vector3; normal: THREE.Vector3; distance: number }
/** What the arm and the orbit ask of the level, in their own space. */
interface ArmWorld {
  raycast(origin: THREE.Vector3, direction: Readonly<THREE.Vector3>, far: number, hit: ArmHit): boolean;
  spherecast(origin: THREE.Vector3, direction: Readonly<THREE.Vector3>, far: number, radius: number): number | null;
}
interface ArmSubject {
  /** On a surface, climbing a box or walking a rail: not an air. */
  grounded: boolean;
  grinding: boolean;
  /** Grinding, or stalled on a coping. */
  tapping: boolean;
  feet: Readonly<THREE.Vector3>;
  velocity: Readonly<THREE.Vector3>;
  /** His flat heading. */
  forward: Readonly<THREE.Vector3>;
  world: ArmWorld;
}

const travel = new THREE.Vector3(), feet = new THREE.Vector3(), base = new THREE.Vector3(), aim = new THREE.Vector3();
const armDir = new THREE.Vector3(), wanted = new THREE.Vector3(), faced = new THREE.Vector3();
const across = new THREE.Vector3(), offset = new THREE.Vector3(), probe = new THREE.Vector3();
const goal = new THREE.Vector3(), sight = new THREE.Vector3(), lead = new THREE.Vector3();
const leadFrom = new THREE.Vector3(), leadDir = new THREE.Vector3(), lifted = new THREE.Vector3();
const desiredVel = new THREE.Vector3(), lag = new THREE.Vector3(), lagVel = new THREE.Vector3();
const lookDir = new THREE.Vector3(), lookRight = new THREE.Vector3(), lookUp = new THREE.Vector3();
const lookBasis = new THREE.Matrix4(), turned = new THREE.Quaternion();

/** Unity's LookRotation: the rotation whose +Z is `direction`. */
function lookRotation(direction: THREE.Vector3, out: THREE.Quaternion): THREE.Quaternion {
  if (direction.lengthSq() < 1e-12) return out.identity();
  lookDir.copy(direction).normalize();
  lookRight.crossVectors(UP, lookDir);
  if (lookRight.lengthSq() < 1e-12) lookRight.crossVectors(Math.abs(lookDir.y) < .99 ? UP : AHEAD, lookDir);
  lookRight.normalize();
  lookUp.crossVectors(lookDir, lookRight);
  return out.setFromRotationMatrix(lookBasis.makeBasis(lookRight, lookUp, lookDir));
}

class ChaseArm {
  readonly position = new THREE.Vector3();
  readonly rotation = new THREE.Quaternion();
  readonly lookPoint = new THREE.Vector3();
  /** The arm's foot: where the camera stands, on the flat. */
  readonly ground = new THREE.Vector3();
  framing: ArmFraming = {distance: 1, height: 1, look: 1, elevation: 0, clear: false};
  slack = false;
  standing = 0;
  lastWantYaw = NaN;
  readonly trk = new THREE.Vector3();
  readonly trkVel = new THREE.Vector3();
  readonly lastDesired = new THREE.Vector3();
  private height = 0;
  private heightVel = 0;
  private slopeElevation = ARM.elevation;
  private dropElevation = 0;
  private swingUp = 0;
  private wasSlack = false;
  private excess = 0;
  private roof = Infinity;
  private reach = -1;
  private grindBlend = 0;
  private passSign = 0;
  private spinRate = 0;
  private snap = true;
  private readonly hit: ArmHit = {point: new THREE.Vector3(), normal: new THREE.Vector3(), distance: 0};
  private readonly vel = new THREE.Vector3();

  reset(): void { this.snap = true; this.lastWantYaw = NaN; this.spinRate = 0; this.dropElevation = 0; }

  update(dt: number, subject: ArmSubject): void {
    const n = Math.max(dt, 1e-4), snap = this.snap;
    const air = !subject.grounded && !subject.tapping;
    const vel = this.vel.copy(subject.velocity);
    travel.set(vel.x, 0, vel.z);
    const speed = travel.length();
    if (speed > 1e-6) travel.divideScalar(speed);
    const moving = speed > ARM.moving;
    feet.copy(subject.feet);
    this.grindBlend = snap ? Number(subject.grinding)
      : toward(this.grindBlend, Number(subject.grinding), n / ARM.grindBlend);
    const grind = smooth(this.grindBlend), framing = this.framing;
    const distance = mix(ARM.distance + Math.min(Math.max(0, speed - 6) * ARM.speedDistance, ARM.speedDistanceMost),
      ARM.grindDistance, grind) * framing.distance;
    const elevation = mix(ARM.elevation, ARM.grindElevation, grind) + framing.elevation;
    base.copy(feet); base.y += ARM.base;
    aim.copy(feet); aim.y += mix(ARM.look, ARM.grindLook, grind) * framing.look;
    if (snap) {
      faced.copy(subject.forward).setY(0);
      if (faced.lengthSq() < 1e-6) faced.set(0, 0, 1);
      faced.normalize();
      this.ground.copy(base).addScaledVector(speed > ARM.travelSpeed ? travel : faced, -distance);
      this.slack = false;
    }
    armDir.subVectors(base, this.ground).setY(0);
    let out = armDir.length();
    if (out > 1e-4) armDir.divideScalar(out);
    else {
      armDir.copy(moving ? travel : UP).setY(0);
      if (armDir.lengthSq() < 1e-6) armDir.set(0, 0, 1);
      armDir.normalize(); out = 0;
    }
    this.updateSlope(vel, speed, air, elevation, n, snap);
    this.updateDrop(subject.world, speed, air, subject.grinding, n, snap);
    const tilt = clamp(Math.max(this.slopeElevation, this.dropElevation) + this.swingUp, -10, 75);
    const flat = distance * Math.cos(tilt * DEG);
    // Travelling at the camera, the arm goes slack and lets him pass beside it.
    const away = moving ? armDir.dot(travel) : 1;
    if (!this.slack && moving && away < ARM.slackEnter && out <= flat * 1.4) { this.slack = true; this.passSign = 0; }
    else if (this.slack && (!moving || away > ARM.slackLeave || out > flat * 1.4)) this.slack = false;
    if (this.slack) {
      this.lastWantYaw = NaN;
      across.set(travel.z, 0, -travel.x);
      offset.subVectors(this.ground, base).setY(0);
      const ahead = offset.dot(travel), beside = offset.dot(across);
      if (this.passSign === 0) this.passSign = beside >= 0 ? 1 : -1;
      if (ahead > 0 && Math.abs(beside) < ARM.passSide)
        this.ground.addScaledVector(across, mix(beside, this.passSign * ARM.passSide, ease(ARM.passRate, n)) - beside);
      this.ground.setY(0);
    } else {
      let heading: THREE.Vector3 | null = null, level = 1;
      if (!air && speed >= ARM.travelSpeed) { heading = wanted.copy(travel); this.standing = 0; }
      else if (!air) {
        this.standing = moving ? 0 : this.standing + n;
        if (moving || this.standing > .05) {
          wanted.copy(subject.forward).setY(0);
          if (wanted.lengthSq() > 1e-6) {
            level = wanted.length(); wanted.normalize();
            const share = clamp01((speed - ARM.facingSpeed) / 2);
            if (share > 0) wanted.lerp(travel, share);
            if (wanted.lengthSq() > 1e-6) heading = wanted.normalize();
          }
        }
      }
      if (heading) { this.followSpin(armDir, heading, speed, level, moving, n); this.swing(armDir, heading, moving, n); }
      else this.lastWantYaw = NaN;
      if (this.wasSlack) this.excess = Math.max(this.excess, out - flat);
      this.excess *= Math.exp(-2.5 * n);
      const most = flat + this.excess;
      out = out >= most ? most : most - (most - out) * Math.exp(-5 * n);
      this.ground.copy(base).addScaledVector(armDir, -out).setY(0);
    }
    const span = Math.max(.5, Math.hypot(base.x - this.ground.x, base.z - this.ground.z));
    let want = base.y + Math.min(ARM.heightMost * framing.height, Math.max(.4, span * Math.tan(tilt * DEG)));
    const roof = this.roofOver(subject.world) ?? Infinity;
    if (roof === Infinity) this.roof = Infinity;
    else if (snap) this.roof = roof;
    else {
      if (this.roof === Infinity) this.roof = Math.max(roof, this.height);
      this.roof += (roof - this.roof) * ease(roof < this.roof ? ARM.roofDown : ARM.roofUp, n);
    }
    const ceiling = this.roof === Infinity ? null : this.roof;
    if (ceiling !== null) want = Math.min(want, ceiling);
    if (snap) { this.height = want; this.heightVel = 0; }
    else this.smoothHeight(want, want > this.height ? (air ? ARM.airTime : ARM.riseTime)
      : subject.grinding ? ARM.riseTime : ARM.fallTime, n);
    const least = Math.max(aim.y, feet.y + .58) - Math.tan(ARM.lowest * DEG) * span;
    if (this.height < least) { this.height = least; this.heightVel = Math.max(this.heightVel, 0); }
    const most = Math.min(aim.y + ARM.heightMost * framing.height, ceiling ?? Infinity);
    if (this.height > most) { this.height = most; this.heightVel = Math.min(this.heightVel, 0); }
    goal.set(this.ground.x, this.height, this.ground.z);
    this.lookPoint.copy(aim);
    this.track(goal, n, snap);
    this.collide(subject.world, aim, this.trk, n, snap);
    sight.subVectors(aim, this.position);
    sight.y += Math.tan(ARM.aimOver * DEG) * Math.hypot(sight.x, sight.z);
    lookRotation(sight, turned);
    if (snap) this.rotation.copy(turned); else this.rotation.slerp(turned, ease(ARM.turnRate, n));
    this.wasSlack = this.slack;
    this.snap = false;
  }

  /** A board pivoted on the spot takes the camera round with it. */
  private followSpin(arm: THREE.Vector3, heading: THREE.Vector3, speed: number, level: number, moving: boolean, dt: number): void {
    const yaw = Math.atan2(heading.x, heading.z), last = this.lastWantYaw;
    this.lastWantYaw = yaw;
    if (Number.isNaN(last)) { this.spinRate = 0; return; }
    let turn = yaw - last;
    if (turn > Math.PI) turn -= 2 * Math.PI; else if (turn < -Math.PI) turn += 2 * Math.PI;
    if (Math.abs(turn) * RAD > ARM.spinJump * Math.max(dt, 1 / 60)) return;
    this.spinRate += (Math.abs(turn) * RAD / dt - this.spinRate) * ease(ARM.spinSmooth, dt);
    const keep = 1 - ARM.spinKeep * (moving ? ARM.swingSpeedMoving : ARM.swingSpeedStill) / Math.max(this.spinRate, 1e-6);
    const share = Math.max(ARM.spinShare, keep) * (1 - clamp01((speed - ARM.facingSpeed) / 2)) *
      (1 - smooth((Math.acos(clamp01(level)) * RAD - ARM.spinPitch) / 30));
    if (share <= 0) return;
    const to = Math.atan2(arm.x, arm.z) + turn * share;
    arm.set(Math.sin(to), 0, Math.cos(to));
  }

  /** The arm comes round behind his heading. */
  private swing(arm: THREE.Vector3, heading: THREE.Vector3, moving: boolean, dt: number): void {
    const from = Math.atan2(arm.x, arm.z);
    let turn = Math.atan2(heading.x, heading.z) - from;
    if (turn > Math.PI) turn -= 2 * Math.PI; else if (turn < -Math.PI) turn += 2 * Math.PI;
    const off = Math.abs(turn) * RAD;
    if (off < .001) return;
    let rate = mix(ARM.swingRate, ARM.swingRateMost, off / 45);
    if (!moving) rate *= .4;
    const step = Math.min(off * ease(rate, dt), (moving ? ARM.swingSpeedMoving : ARM.swingSpeedStill) * dt) * DEG;
    const to = from + Math.sign(turn) * step;
    arm.set(Math.sin(to), 0, Math.cos(to));
  }

  /** Lower behind a climb, higher over a descent. */
  private updateSlope(vel: THREE.Vector3, speed: number, air: boolean, elevation: number, dt: number, snap: boolean): void {
    if (air && !snap) return;
    const climb = vel.lengthSq() > 1 ? Math.atan2(vel.y, Math.max(speed, 1e-4)) * RAD : 0;
    let want = elevation;
    if (!this.slack) want = climb >= 0 ? mix(elevation, ARM.uphillElevation, climb / 60)
      : Math.max(elevation, Math.min(-climb, ARM.downhillElevationMost) + ARM.downhillElevation);
    this.slopeElevation = snap ? want : mix(this.slopeElevation, want, ease(ARM.slopeRate, dt));
  }

  /** Rise to see over a drop he is rolling toward. */
  private updateDrop(world: ArmWorld, speed: number, air: boolean, grinding: boolean, dt: number, snap: boolean): void {
    let want = 0;
    if (grinding) want = 0;
    else if (air) want = this.dropElevation;
    else if (speed > 1 && !this.slack) {
      const ahead = Math.min(speed * ARM.dropAhead, ARM.dropAheadMost);
      let steepest = 0;
      for (let k = 1; k <= ARM.dropSamples; k++) {
        const at = ahead * k / ARM.dropSamples;
        probe.copy(feet).addScaledVector(travel, at); probe.y += ARM.dropProbe;
        const fall = world.raycast(probe, DOWN, ARM.dropFar, this.hit) ? Math.max(0, feet.y - this.hit.point.y) : ARM.dropNone;
        if (fall >= ARM.dropLeast) steepest = Math.max(steepest, Math.atan2(fall, at) * RAD);
      }
      if (steepest >= ARM.dropAngle) want = Math.min(steepest, ARM.dropAngleMost);
    }
    if (snap) this.dropElevation = want;
    else this.dropElevation = toward(this.dropElevation, want,
      (want > this.dropElevation || grinding ? ARM.dropRate : ARM.dropRate / 2) * dt);
  }

  private roofOver(world: ArmWorld): number | null {
    if (!world.raycast(aim, UP, ARM.roofReach, this.hit) || this.hit.distance < .01) return null;
    return aim.y + Math.max(ARM.roofLeast, this.hit.distance - ARM.roofClear);
  }

  private smoothHeight(to: number, time: number, dt: number): void {
    const omega = 2 / time, x = omega * dt, decay = 1 / (1 + x + .48 * x * x + .235 * x * x * x);
    const off = this.height - to, carry = (this.heightVel + omega * off) * dt;
    this.heightVel = (this.heightVel - omega * carry) * decay;
    this.height = to + (off + carry) * decay;
  }

  /** A critically damped follow of where the arm wants the camera. */
  private track(desired: THREE.Vector3, dt: number, snap: boolean): void {
    if (snap) { this.trk.copy(desired); this.trkVel.set(0, 0, 0); this.lastDesired.copy(desired); return; }
    desiredVel.subVectors(desired, this.lastDesired).divideScalar(dt);
    lag.subVectors(this.trk, this.lastDesired);
    lagVel.subVectors(this.trkVel, desiredVel);
    const omega = 2 / ARM.trackTime, decay = Math.exp(-8 * dt);
    for (const axis of ['x', 'y', 'z'] as const) {
      const away = lag[axis], rate = lagVel[axis], pull = rate + omega * away;
      lag[axis] = (away + pull * dt) * decay;
      lagVel[axis] = (rate - pull * omega * dt) * decay;
    }
    this.trk.copy(desired).add(lag);
    this.trkVel.copy(desiredVel).add(lagVel);
    this.lastDesired.copy(desired);
  }

  /** Keep the level out from between the camera and him. */
  private collide(world: ArmWorld, from: THREE.Vector3, to: THREE.Vector3, dt: number, snap: boolean): void {
    sight.subVectors(to, from);
    const span = sight.length();
    if (span < .001) {
      this.position.copy(to); this.swingUp = toward(this.swingUp, 0, ARM.swingUpRate * .25 * dt); this.reach = -1;
      return;
    }
    sight.divideScalar(span);
    const clear = this.framing.clear;
    const cast = (origin: THREE.Vector3, direction: THREE.Vector3, far: number) =>
      clear ? null : world.spherecast(origin, direction, far, ARM.castRadius);
    const room = (direction: THREE.Vector3) => {
      const touch = cast(from, direction, span);
      return touch === null ? span : Math.max(ARM.reachLeast, touch - .05);
    };
    const straight = room(sight);
    let open = straight;
    // Where he will be in a moment: what comes between by then pulls it in now.
    lead.set(this.vel.x, 0, this.vel.z);
    let ahead = lead.length() * ARM.lead;
    if (ahead > .15) {
      lead.normalize();
      const touch = cast(from, lead, ahead);
      if (touch !== null) ahead = Math.max(0, touch - .05);
    }
    if (ahead > .15) {
      leadFrom.copy(from).addScaledVector(lead, ahead);
      leadDir.copy(to).addScaledVector(lead, ahead).sub(leadFrom);
      const far = leadDir.length();
      if (far > .001) {
        leadDir.divideScalar(far);
        const touch = cast(leadFrom, leadDir, far);
        if (touch !== null) open = Math.min(open, Math.max(ARM.reachLeast, touch - .05));
      }
    }
    // Pulled in close, it goes up over what is behind him if there is room above.
    let lift = 0;
    if (open < Math.min(2.5, span) - .05) {
      const level = Math.hypot(sight.x, sight.z), pitch = Math.atan2(sight.y, Math.max(level, 1e-4)) * RAD;
      const up = Math.min(85, pitch + ARM.swingUp) * DEG, unit = level > 1e-4 ? 1 / level : 0;
      lifted.set(sight.x * unit * Math.cos(up), Math.sin(up), sight.z * unit * Math.cos(up));
      if (room(lifted) > open + .5) lift = ARM.swingUp * (1 - open / 2.5);
    }
    this.swingUp = snap ? lift : toward(this.swingUp, lift, (lift > this.swingUp ? ARM.swingUpRate : ARM.swingUpRate * .25) * dt);
    if (snap || this.reach < 0) this.reach = open;
    else if (open < this.reach - ARM.reachSlack) this.reach += (open - ARM.reachSlack * .5 - this.reach) * ease(ARM.reachIn, dt);
    else if (open > this.reach) this.reach = toward(this.reach, open, ARM.reachOut * dt);
    if (straight < span) this.reach = Math.min(this.reach, straight + ARM.reachPast);
    this.position.copy(from).addScaledVector(sight, Math.min(this.reach, span));
  }
}

// The orbit: the right stick looks around him while he stands still.
const ORBIT = {
  perUnit: .3, pitchLeast: -10, pitchMost: 80, radiusLeast: 1.5, radiusMost: 6,
  follow: .07, release: .9, startSpeed: .5, endSpeed: 1, wheel: .001, reachLeast: .4,
  /** Shopify turns its pad's right stick into this many look units a second. */
  stick: 600,
};
const wrapDegrees = (angle: number) => ((angle + 180) % 360 + 360) % 360 - 180;
const yawOf = (v: THREE.Vector3) => Math.atan2(v.x, v.z) * RAD;
const pitchOf = (v: THREE.Vector3) => Math.atan2(v.y, Math.hypot(v.x, v.z)) * RAD;
const orbitArm = new THREE.Vector3(), orbitOut = new THREE.Vector3(), orbitAim = new THREE.Vector3(), orbitBack = new THREE.Vector3();

interface OrbitInput {
  pivot: THREE.Vector3; armPosition: THREE.Vector3; armRotation: THREE.Quaternion; world: ArmWorld;
  dx: number; dy: number; wheel: number;
  allowed: boolean; grounded: boolean; speed: number; driving: boolean;
}

class FreeOrbit {
  readonly position = new THREE.Vector3();
  readonly rotation = new THREE.Quaternion();
  active = false;
  returning = false;
  yaw = 0;
  private weight = 0;
  private swingYaw = NaN;
  private aimYaw = 0;
  private aimPitch = 0;
  private pitch = 0;
  private wantYaw = 0;
  private wantPitch = 0;
  private wantRadius = 3;
  private radius = 3;
  private reach = 3;

  reset(): void { this.active = false; this.weight = 0; this.returning = false; this.swingYaw = NaN; }

  update(dt: number, input: OrbitInput): void {
    const looking = input.dx !== 0 || input.dy !== 0 || input.wheel !== 0;
    const may = input.allowed && input.grounded && input.speed < ORBIT.startSpeed && !input.driving;
    const leave = !input.allowed || !input.grounded || input.speed > ORBIT.endSpeed || input.driving;
    if (may && looking) {
      if (!this.active || this.weight < 1)
        this.takeUp(this.active ? this.position : input.armPosition, this.active ? this.rotation : input.armRotation, input.pivot);
      this.active = true; this.returning = false; this.weight = 1;
      this.wantYaw += input.dx * ORBIT.perUnit;
      this.wantPitch = clamp(this.wantPitch + input.dy * ORBIT.perUnit, ORBIT.pitchLeast, ORBIT.pitchMost);
      if (input.wheel !== 0)
        this.wantRadius = clamp(this.wantRadius * Math.exp(input.wheel * ORBIT.wheel), ORBIT.radiusLeast, ORBIT.radiusMost);
    }
    if (!this.active) { this.position.copy(input.armPosition); this.rotation.copy(input.armRotation); return; }
    const follow = 1 - Math.exp(-dt / ORBIT.follow);
    this.yaw += (this.wantYaw - this.yaw) * follow;
    this.pitch += (this.wantPitch - this.pitch) * follow;
    this.radius += (this.wantRadius - this.radius) * follow;
    if (leave) this.returning = true;
    if (this.returning) this.weight = Math.max(0, this.weight - dt / ORBIT.release);
    this.place(orbitOut, this.yaw, this.pitch);
    const room = this.room(input.world, input.pivot, orbitOut, this.radius);
    this.reach = room < this.reach ? room : Math.min(room, this.reach + (room - this.reach) * (1 - Math.exp(-6 * dt)));
    let yaw = this.yaw, pitch = this.pitch, reach = this.reach, aimYaw = this.aimYaw, aimPitch = this.aimPitch;
    const share = smooth(this.weight);
    if (share < 1) {
      // Handing back: ease from the orbit to wherever the arm stands now.
      orbitArm.subVectors(input.armPosition, input.pivot);
      const armReach = orbitArm.length(), armYaw = yawOf(orbitArm), armPitch = pitchOf(orbitArm);
      if (Number.isNaN(this.swingYaw)) this.swingYaw = wrapDegrees(yaw - armYaw);
      yaw = armYaw + this.swingYaw * share;
      pitch = armPitch + (pitch - armPitch) * share;
      reach = armReach + (reach - armReach) * share;
      this.place(orbitOut, yaw, pitch);
      reach = Math.min(reach, this.room(input.world, input.pivot, orbitOut, reach));
      orbitAim.copy(AHEAD).applyQuaternion(input.armRotation);
      orbitBack.copy(orbitArm).negate();
      const yawOff = wrapDegrees(yawOf(orbitAim) - yawOf(orbitBack)), pitchOff = pitchOf(orbitAim) - pitchOf(orbitBack);
      aimYaw = yawOff + wrapDegrees(aimYaw - yawOff) * share;
      aimPitch = pitchOff + (aimPitch - pitchOff) * share;
    }
    this.position.copy(input.pivot).addScaledVector(orbitOut, reach);
    orbitBack.subVectors(input.pivot, this.position);
    this.place(orbitAim, yawOf(orbitBack) + aimYaw, clamp(pitchOf(orbitBack) + aimPitch, -89, 89));
    lookRotation(orbitAim, this.rotation);
    if (this.weight <= 0) { this.active = false; this.returning = false; this.swingYaw = NaN; }
  }

  private takeUp(position: THREE.Vector3, rotation: THREE.Quaternion, pivot: THREE.Vector3): void {
    orbitArm.subVectors(position, pivot);
    const reach = orbitArm.length();
    this.yaw = yawOf(orbitArm);
    this.pitch = clamp(pitchOf(orbitArm), ORBIT.pitchLeast, ORBIT.pitchMost);
    this.wantYaw = this.yaw; this.wantPitch = this.pitch;
    this.radius = clamp(reach, ORBIT.radiusLeast, ORBIT.radiusMost);
    this.wantRadius = this.radius;
    this.reach = reach;
    this.swingYaw = NaN;
    orbitAim.copy(AHEAD).applyQuaternion(rotation);
    orbitBack.copy(orbitArm).negate();
    this.aimYaw = wrapDegrees(yawOf(orbitAim) - yawOf(orbitBack));
    this.aimPitch = pitchOf(orbitAim) - pitchOf(orbitBack);
  }

  private place(out: THREE.Vector3, yaw: number, pitch: number): void {
    const a = yaw * DEG, b = pitch * DEG;
    out.set(Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b));
  }

  private room(world: ArmWorld, pivot: THREE.Vector3, direction: THREE.Vector3, far: number): number {
    const touch = world.spherecast(pivot, direction, far, ARM.castRadius);
    return touch === null ? far : Math.max(ORBIT.reachLeast, touch - .05);
  }
}

/** The level as the arm asks of it. The arm thinks in park metres and Unity
 * axes; the level is BoneMan's, `PARK_SCALE` larger and right-handed. A swept
 * sphere is five rays: its centre line, and its rim on four sides. */
class LevelArmWorld implements ArmWorld {
  level: Level | null = null;
  private readonly ray = new THREE.Raycaster();
  private readonly origin = new THREE.Vector3();
  private readonly direction = new THREE.Vector3();
  private readonly side = new THREE.Vector3();
  private readonly over = new THREE.Vector3();
  private readonly start = new THREE.Vector3();
  private readonly normal = new THREE.Vector3();

  constructor() { (this.ray as unknown as {firstHitOnly: boolean}).firstHitOnly = true; }

  private first(origin: THREE.Vector3, direction: THREE.Vector3, far: number): THREE.Intersection | null {
    if (!this.level || far <= 0) return null;
    this.ray.set(origin, direction); this.ray.near = 0; this.ray.far = far;
    return this.level.raycastGround(this.ray)[0] ?? null;
  }

  raycast(origin: THREE.Vector3, direction: Readonly<THREE.Vector3>, far: number, hit: ArmHit): boolean {
    this.origin.set(origin.x, origin.y, -origin.z).multiplyScalar(PARK_SCALE);
    this.direction.set(direction.x, direction.y, -direction.z);
    const found = this.first(this.origin, this.direction, far * PARK_SCALE);
    if (!found) return false;
    hit.point.set(found.point.x, found.point.y, -found.point.z).multiplyScalar(RIDER_SCALE);
    if (found.face) {
      this.normal.copy(found.face.normal).transformDirection(found.object.matrixWorld);
      hit.normal.set(this.normal.x, this.normal.y, -this.normal.z);
    } else hit.normal.copy(UP);
    hit.distance = found.distance * RIDER_SCALE;
    return true;
  }

  spherecast(origin: THREE.Vector3, direction: Readonly<THREE.Vector3>, far: number, radius: number): number | null {
    const reach = far * PARK_SCALE, rim = radius * PARK_SCALE;
    this.origin.set(origin.x, origin.y, -origin.z).multiplyScalar(PARK_SCALE);
    const along = this.direction.set(direction.x, direction.y, -direction.z);
    this.side.crossVectors(along, UP);
    if (this.side.lengthSq() < 1e-6) this.side.set(1, 0, 0);
    this.side.normalize();
    this.over.crossVectors(this.side, along).normalize();
    let touch = Infinity;
    const centre = this.first(this.origin, along, reach + rim);
    if (centre) {
      // The sphere meets a face its centre line strikes before the line does.
      let facing = 1;
      if (centre.face) facing = Math.abs(this.normal.copy(centre.face.normal).transformDirection(centre.object.matrixWorld).dot(along));
      touch = Math.max(0, centre.distance - rim / Math.max(facing, .25));
    }
    for (let k = 0; k < 4; k++) {
      this.start.copy(this.origin).addScaledVector(k < 2 ? this.side : this.over, k % 2 ? -rim : rim);
      const edge = this.first(this.start, along, Math.min(reach, touch));
      if (edge) touch = Math.min(touch, edge.distance);
    }
    return touch <= reach ? touch * RIDER_SCALE : null;
  }
}

export interface ParkCameraControls {
  readonly lookX: number; readonly lookY: number;
  readonly moveX: number; readonly moveY: number;
  readonly grabHeld: boolean; readonly inventoryHeld: boolean;
}

const wrapRadians = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

export class ParkChaseCamera {
  /** The flat way the stick's "up" points: the screen's, or on a standing
   * board and a steep wall his own damped travel frame. */
  readonly heading = new THREE.Vector3(0, 0, -1);
  /** The camera has drawn him since he was last placed. */
  ready = false;
  /** He is going over a rail: the arm sees through what is between it and him. */
  clear = false;
  /** He is climbing a box: not an air, to the arm. */
  climbing = false;
  /** A spine crossing keeps the wall he left until he lands. */
  vertNormal: THREE.Vector3 | null = null;

  private readonly arm = new ChaseArm();
  private readonly free = new FreeOrbit();
  private readonly world = new LevelArmWorld();
  private readonly rig = new SkateChaseCamera();
  private readonly lens = new THREE.PerspectiveCamera();
  private readonly look = new CameraLookOffset();
  private readonly direction = new THREE.Vector3();
  private readonly feet = new THREE.Vector3();
  private readonly forward = new THREE.Vector3();
  private readonly armVelocity = new THREE.Vector3();
  private readonly stepOrigin = new THREE.Vector3();
  private readonly velocity = new THREE.Vector3();
  private stepSnap = -1;
  private previousYaw = 0;
  private currentYaw = 0;
  private grounded = true;
  private grinding = false;
  private tapping = false;
  private snap = -1;
  private level: Level | null = null;
  private swing = 0;
  private trackingBoard = false;

  reset(): void {
    this.ready = this.trackingBoard = false;
    this.snap = -1; this.swing = 0; this.level = null;
    this.look.reset();
    this.arm.reset(); this.free.reset();
  }

  /** Call around each simulation step: the arm follows one tick of his real
   * travel and the heading he ended it with. */
  beforeStep(player: Player): void {
    this.stepOrigin.copy(player.pos);
    this.stepSnap = player.renderSnapVersion;
  }

  afterStep(player: Player): void {
    const p = player as unknown as {state: string; grounded: boolean; lipStallT: number};
    const rules = player.rideRulesView;
    this.clear = rules?.clear ?? false;
    this.climbing = rules?.climbing ?? false;
    this.vertNormal = rules?.crossingNormal ?? null;
    const placed = player.renderSnapVersion !== this.stepSnap;
    if (placed) this.velocity.set(0, 0, 0);
    else this.velocity.subVectors(player.pos, this.stepOrigin).divideScalar(CONST.fixedStep);
    this.previousYaw = this.currentYaw;
    const heading = player.skateCameraHeading;
    if (heading.x * heading.x + heading.z * heading.z >= 1e-8) this.currentYaw = Math.atan2(heading.x, heading.z);
    if (placed) this.previousYaw = this.currentYaw;
    this.grinding = p.state === 'grind';
    this.grounded = !this.grinding && (p.grounded || this.climbing || player.tightropeWalking);
    this.tapping = this.grinding || p.lipStallT > 0;
  }

  /** Film this frame. `subject` is his feet as drawn; `alpha` is how far this
   * frame stands between the last two steps. */
  update(camera: THREE.PerspectiveCamera, dt: number, subject: Readonly<THREE.Vector3>, player: Player, level: Level,
    controls: ParkCameraControls, alpha: number): void {
    const snap = this.snap !== player.renderSnapVersion || this.level !== level;
    this.snap = player.renderSnapVersion; this.level = level; this.world.level = level;
    if (snap) {
      this.arm.reset(); this.free.reset();
      const heading = player.skateCameraHeading;
      if (heading.x * heading.x + heading.z * heading.z >= 1e-8) this.previousYaw = this.currentYaw = Math.atan2(heading.x, heading.z);
      if (this.stepSnap !== player.renderSnapVersion) this.velocity.set(0, 0, 0);
    }
    // The arm stands as far from him as his own park camera does.
    const rig = level.cameraRig;
    const back = (rig?.camDist ?? TUNING.parkCamDist) * RIDER_SCALE, eye = (rig?.camHeight ?? TUNING.parkCamHeight) * RIDER_SCALE;
    const framing = this.arm.framing;
    framing.distance = framing.height = Math.hypot(back, eye - ARM.base) / ARM.distance;
    framing.clear = this.clear;
    const yaw = this.previousYaw + wrapRadians(this.currentYaw - this.previousYaw) * clamp01(alpha);
    this.forward.set(Math.sin(yaw), 0, -Math.cos(yaw));
    this.feet.set(subject.x, subject.y, -subject.z).multiplyScalar(RIDER_SCALE);
    this.armVelocity.set(this.velocity.x, this.velocity.y, -this.velocity.z).multiplyScalar(RIDER_SCALE);
    // Looked round at a standstill, the chase starts from where he is looking.
    syncChaseArmToFreeOrbit(this);
    this.arm.update(dt, {grounded: this.grounded, grinding: this.grinding, tapping: this.tapping,
      feet: this.feet, velocity: this.armVelocity, forward: this.forward, world: this.world});
    const lookRate = ORBIT.stick * Math.min(.1, dt);
    this.free.update(dt, {pivot: this.arm.lookPoint, armPosition: this.arm.position, armRotation: this.arm.rotation,
      world: this.world, dx: controls.lookX * lookRate, dy: -controls.lookY * lookRate, wheel: 0,
      allowed: true, grounded: this.grounded, speed: Math.hypot(this.armVelocity.x, this.armVelocity.z),
      driving: controls.moveX !== 0 || Math.abs(controls.moveY) > .12 || controls.grabHeld || controls.inventoryHeld});
    const at = this.free.position, turn = this.free.rotation;
    camera.position.set(at.x, at.y, -at.z).multiplyScalar(PARK_SCALE);
    camera.quaternion.set(-turn.x, -turn.y, turn.z, turn.w);
    camera.up.copy(UP);
    if (Math.abs(camera.fov - PARK_CAMERA_FOV) > .01) { camera.fov = PARK_CAMERA_FOV; camera.updateProjectionMatrix(); }

    // Banks and vert air: his own wall frame, by how steep he stands.
    const p = player as unknown as {vertAir: boolean; grounded: boolean; vVel: number};
    const wanted = player.parkVertCameraWeight;
    if (snap) { this.swing = wanted; this.trackingBoard = false; this.look.reset(); }
    else this.swing = THREE.MathUtils.lerp(this.swing, wanted, 1 - Math.exp(-(wanted > this.swing ? 16 : 7) * Math.min(dt, .1)));
    if (this.swing < .001 && wanted === 0) this.swing = 0;
    this.look.step(controls.lookX, controls.lookY, dt);
    const tracking = player.boardRolling || this.swing > 0;
    if (tracking) {
      this.lens.aspect = camera.aspect;
      // A low air off a rounded coping has only a fraction of a second
      // to show the landing. Advance the wall swing slightly during that air.
      const swingStep = p.vertAir && !p.grounded ? dt * 1.12 : dt;
      this.rig.update(this.lens, {position: subject, heading: player.skateCameraHeading, up: player.skateCameraUp,
        vertAir: p.vertAir, vertNormal: this.vertNormal ?? player.vertNormal, verticalSpeed: p.vVel, speed: player.cameraSkateSpeed,
        grounded: player.skateCameraSupported, bailing: player.skateCameraBailing}, swingStep, !this.trackingBoard,
        this.swing > 0 ? level.parkSurfaces?.nearby(subject.x, subject.z, 30) ?? level.groundMeshes : []);
    }
    if (this.swing > 0) {
      this.look.apply(this.lens, this.rig.aim);
      camera.position.lerp(this.lens.position, this.swing);
      camera.quaternion.slerp(this.lens.quaternion, this.swing);
    }
    camera.updateMatrixWorld();
    this.trackingBoard = tracking;
    // Preserve BoneMan's damped travel frame through curved vert/bank faces.
    // On flat ground, read the live rendered camera direction so board carving
    // and pull-back braking always match what is on screen.
    if (player.parkBoardStanding) this.direction.copy(player.skateCameraHeading);
    else if (this.swing > .25) this.direction.copy(this.rig.forward);
    else camera.getWorldDirection(this.direction);
    this.direction.y = 0;
    if (this.direction.lengthSq() > .0025) this.heading.copy(this.direction).normalize();
    else if (!this.ready) this.heading.copy(player.camDir);
    this.ready = true;
  }
}
