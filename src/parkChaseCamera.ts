import * as THREE from 'three';
import {SkateChaseCamera} from './skateChaseCamera';
import {CameraLookOffset} from './cameraLook';
import {syncChaseArmToFreeOrbit} from './shopifySkate/camera';
import {PARK_SCALE, RIDER_SCALE} from './shopifySkate/riderScale';
import {CONST, TUNING} from './tuning';
import {legacySkateMotionReplay} from './boardRulesPolicy';
import type {Player} from './player';
import type {Level} from './level';

/* The park camera BoneMan plays under in the Shopify skate park: the main
 * game's one chase camera. It films the park and competition levels, every
 * level while the tuner's chase camera is on, and the skate surfaces of the
 * course levels (a bowl, a waterslide's vert, Carlisle's rocks), where it
 * stands in for the course camera and the stick keeps the course's frame.
 *
 * There it is three things. Shopify's own chase arm films him on the flat,
 * fed his feet, travel and heading. Shopify's orbit lets the right stick, or
 * a mouse drag, look around him: at a standstill, as on Shopify's page, and
 * while he moves too with Park Look While Moving on. And on banks and vert
 * air his own wall frame (`SkateChaseCamera`) is blended over the two by how
 * steep he stands.
 *
 * The arm and the orbit below are Shopify's (public/skate, its camera's arm
 * and free look), with the parts BoneMan never reaches left out: its client
 * predicts no landing for him, and he has no manuals, wind or spine camera
 * there, so the hop glide, held look, side shot and their kin never ran.
 * Both work in the park's own metres and Unity's left-handed axes, as the
 * originals do. The tuner's SKATE PARK · CAMERA rows set their lens, the
 * arm's angle, aim and tilt, its follow, turn and swing, the look's speed and
 * hand-back and the wall frame; at their defaults every length and rate is
 * Shopify's. `ParkChaseCamera` converts on the way in and out, as its
 * adapter does. */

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
/** One of Shopify's park metres in BoneMan's: its rider is 2.72 m to his 1.70. */
const PARK_METRE = 2.72 / 1.70;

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
  castRadius: .25, reachLeast: .8, lead: .15, swingUp: 55, swingUpRate: 240, swingDownRate: 40,
  reachIn: 10, reachOut: 4, reachSlack: .2, reachPast: .1,
  turnRate: 14, trackTime: .25, aimOver: 3,
};

/** Where the arm stands for BoneMan (the adapter's `boneManArmFraming`), and
 * how it follows him: Shopify's `aimOver`, `trackTime` and `turnRate`, and a
 * share of its swing rates, as the tuner's rows set them. */
export interface ArmFraming {
  distance: number; height: number; look: number; elevation: number; clear: boolean;
  over: number; trackTime: number; turnRate: number; swing: number;
}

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
  /** Keep the arm's bearing: he is strafing on foot under Strafe Holds Camera. */
  hold: boolean;
  world: ArmWorld;
}

const travel = new THREE.Vector3(), feet = new THREE.Vector3(), base = new THREE.Vector3(), aim = new THREE.Vector3();
const armDir = new THREE.Vector3(), wanted = new THREE.Vector3(), faced = new THREE.Vector3();
const across = new THREE.Vector3(), offset = new THREE.Vector3(), probe = new THREE.Vector3();
const goal = new THREE.Vector3(), sight = new THREE.Vector3(), lead = new THREE.Vector3();
const leadFrom = new THREE.Vector3();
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

/** Lift a blocked sightline over a bank before shortening it. Always probe
 * from the requested pitch: probing from last frame's lifted eye makes the
 * bank disappear, lowers the eye again and repeats the close-up. */
class ArmClearance {
  lift = 0;
  private readonly raised = new THREE.Vector3();

  /** Adjust the direction in place, preserving yaw. Return the available
   * distance on the resulting ray, including the camera's clearance. */
  resolve(world: ArmWorld, from: THREE.Vector3, direction: THREE.Vector3, span: number,
    dt: number, snap: boolean, ahead?: THREE.Vector3): number {
    if (snap) this.lift = 0;
    const cast = (origin: THREE.Vector3, ray: THREE.Vector3) => {
      const hit = world.spherecast(origin, ray, span, ARM.castRadius);
      return hit === null ? span : Math.max(0, hit - .05);
    };
    const straight = cast(from, direction);
    // Anticipate a bank by lifting early. Only a real obstruction can
    // shorten the arm: the projected path can graze a wall we never cross.
    const origin = straight < span || !ahead ? from : ahead;
    const room = origin === from ? straight : cast(origin, direction);
    if (room === span && !this.lift) return span;

    const flat = Math.hypot(direction.x, direction.z);
    const pitch = Math.atan2(direction.y, flat) * RAD;
    const maxLift = clamp(75 - pitch, 0, ARM.swingUp);
    if (flat < 1e-4 || !maxLift) { this.lift = 0; return straight; }
    const raise = (angle: number) => {
      const a = (pitch + angle) * DEG, scale = Math.cos(a) / flat;
      return this.raised.set(direction.x * scale, Math.sin(a), direction.z * scale);
    };
    // Use the shallowest clear angle. Against a taller wall keep the
    // extra room a partial lift buys, even if the full span won't fit.
    let required = 0, best = room;
    for (let low = 0; low < maxLift && best < span; low += 10) {
      let high = Math.min(low + 10, maxLift);
      const available = cast(origin, raise(high));
      if (available <= best) continue;
      if (available === span) {
        for (let i = 0; i < 2; i++) {
          const mid = (low + high) / 2;
          if (cast(origin, raise(mid)) === span) high = mid;
          else low = mid;
        }
      }
      required = high;
      best = available;
    }
    if (best < span && best < room + .5) required = 0;
    const rate = required > this.lift ? ARM.swingUpRate : ARM.swingDownRate;
    this.lift = Math.min(maxLift, snap ? required : toward(this.lift, required, rate * dt));
    // Finish a small correction now instead of cutting in for its last frame.
    if (straight < span && required > this.lift && required - this.lift <= rate * dt) this.lift = required;
    if (!this.lift) return straight;
    const raised = raise(this.lift), available = cast(from, raised);
    if (available < straight) { this.lift = 0; return straight; }
    direction.copy(raised);
    return available;
  }

  reset(): void { this.lift = 0; }
}

class ChaseArm {
  readonly position = new THREE.Vector3();
  readonly rotation = new THREE.Quaternion();
  readonly lookPoint = new THREE.Vector3();
  /** The arm's foot: where the camera stands, on the flat. */
  readonly ground = new THREE.Vector3();
  framing: ArmFraming = {distance: 1, height: 1, look: 1, elevation: 0, clear: false,
    over: ARM.aimOver, trackTime: ARM.trackTime, turnRate: ARM.turnRate, swing: 1};
  slack = false;
  standing = 0;
  lastWantYaw = NaN;
  steering = 1;
  readonly trk = new THREE.Vector3();
  readonly trkVel = new THREE.Vector3();
  readonly lastDesired = new THREE.Vector3();
  private height = 0;
  private heightVel = 0;
  private slopeElevation = ARM.elevation;
  private dropElevation = 0;
  private readonly clearance = new ArmClearance();
  get lift(): number { return this.clearance.lift; }
  private wasSlack = false;
  private excess = 0;
  private roof = Infinity;
  private reach = -1;
  private grindBlend = 0;
  private passSign = 0;
  private spinRate = 0;
  private snap = true;
  private holding = false;
  private readonly heldDir = new THREE.Vector3();
  private readonly hit: ArmHit = {point: new THREE.Vector3(), normal: new THREE.Vector3(), distance: 0};
  private readonly vel = new THREE.Vector3();

  reset(): void { this.snap = true; this.lastWantYaw = NaN; this.spinRate = 0; this.dropElevation = 0; this.holding = false; }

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
    // Held, the arm keeps the bearing it had: it slides along with him and
    // never turns to look at him, so the screen stays where it was.
    const hold = subject.hold;
    if (!hold) this.holding = false;
    else if (this.holding) armDir.copy(this.heldDir);
    else { this.heldDir.copy(armDir); this.holding = true; }
    this.updateSlope(vel, speed, air, elevation, n, snap);
    this.updateDrop(subject.world, speed, air, subject.grinding, n, snap);
    const tilt = clamp(Math.max(this.slopeElevation, this.dropElevation), -10, 75);
    const flat = distance * Math.cos(tilt * DEG);
    // Travelling at the camera, the arm goes slack and lets him pass beside it.
    const away = moving ? armDir.dot(travel) : 1;
    if (!hold && this.steering > 0 && !this.slack && moving && away < ARM.slackEnter && out <= flat * 1.4) { this.slack = true; this.passSign = 0; }
    else if (this.slack && (hold || !moving || away > ARM.slackLeave || out > flat * 1.4)) this.slack = false;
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
      if (hold) this.standing = 0;
      else if (!air && speed >= ARM.travelSpeed) { heading = wanted.copy(travel); this.standing = 0; }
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
    const roof = framing.clear ? Infinity : this.roofOver(subject.world) ?? Infinity;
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
    // Held, it looks along that bearing too, not round to him as it trails.
    if (hold) { const reach = Math.hypot(sight.x, sight.z); sight.x = this.heldDir.x * reach; sight.z = this.heldDir.z * reach; }
    sight.y += Math.tan(framing.over * DEG) * Math.hypot(sight.x, sight.z);
    lookRotation(sight, turned);
    if (snap) this.rotation.copy(turned); else this.rotation.slerp(turned, ease(framing.turnRate, n));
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
    const swingSpeed = (moving ? ARM.swingSpeedMoving : ARM.swingSpeedStill) * this.framing.swing;
    const keep = 1 - ARM.spinKeep * swingSpeed / Math.max(this.spinRate, 1e-6);
    const share = this.steering * Math.max(ARM.spinShare, keep) * (1 - clamp01((speed - ARM.facingSpeed) / 2)) *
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
    const share = this.steering * this.framing.swing;
    let rate = mix(ARM.swingRate, ARM.swingRateMost, off / 45) * share;
    if (!moving) rate *= .4;
    const step = Math.min(off * ease(rate, dt), (moving ? ARM.swingSpeedMoving : ARM.swingSpeedStill) * share * dt) * DEG;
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
    const omega = 2 / this.framing.trackTime, decay = Math.exp(-omega * dt);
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
    if (this.framing.clear) {
      this.position.copy(to); this.clearance.reset(); this.reach = -1;
      return;
    }
    sight.subVectors(to, from);
    const span = sight.length();
    if (span < .001) {
      this.position.copy(to); this.clearance.reset(); this.reach = -1;
      return;
    }
    sight.divideScalar(span);
    // The predicted sightline is parallel to the current one.
    lead.set(this.vel.x, 0, this.vel.z);
    let ahead = lead.length() * ARM.lead;
    if (ahead > .15) {
      lead.normalize();
      const touch = world.spherecast(from, lead, ahead, ARM.castRadius);
      if (touch !== null) ahead = Math.max(0, touch - .05);
    }
    const predicted = ahead > .15 ? leadFrom.copy(from).addScaledVector(lead, ahead) : undefined;
    const open = Math.max(ARM.reachLeast, this.clearance.resolve(world, from, sight, span, dt, snap, predicted));
    if (snap || this.reach < 0) this.reach = open;
    else if (open < this.reach - ARM.reachSlack) this.reach += (open - ARM.reachSlack * .5 - this.reach) * ease(ARM.reachIn, dt);
    else if (open > this.reach) this.reach = toward(this.reach, open, ARM.reachOut * dt);
    if (open < span) {
      // Soften the outer probes grazing a post or rail. Only a blocked
      // line of sight needs an immediate cut to stay in front of a wall.
      const limit = open + ARM.reachPast;
      if (this.reach > limit && world.raycast(from, sight, this.reach, this.hit)) {
        this.reach = Math.min(this.reach, Math.max(limit, this.hit.distance - .06));
      }
    }
    this.position.copy(from).addScaledVector(sight, Math.min(this.reach, span));
  }
}

// The orbit: the right stick looks around him while he stands still (and,
// with `rolling`, while he moves: let go, and it hands back to the arm).
const ORBIT = {
  perUnit: .3, pitchLeast: -10, pitchMost: 80, radiusLeast: 1.5, radiusMost: 6,
  follow: .07, startSpeed: .5, endSpeed: 1, wheel: .001, reachLeast: .4,
  /** Shopify turns its pad's right stick into this many look units a second. */
  stick: 600,
};
const wrapDegrees = (angle: number) => ((angle + 180) % 360 + 360) % 360 - 180;
const yawOf = (v: THREE.Vector3) => Math.atan2(v.x, v.z) * RAD;
const pitchOf = (v: THREE.Vector3) => Math.atan2(v.y, Math.hypot(v.x, v.z)) * RAD;
const orbitArm = new THREE.Vector3(), orbitOut = new THREE.Vector3(), orbitAim = new THREE.Vector3(), orbitBack = new THREE.Vector3();

interface OrbitInput {
  cutaway: boolean;
  pivot: THREE.Vector3; armTarget: THREE.Vector3; armPosition: THREE.Vector3; armRotation: THREE.Quaternion;
  armLift: number; world: ArmWorld;
  dx: number; dy: number; wheel: number;
  allowed: boolean; grounded: boolean; speed: number; driving: boolean;
  /** Look round him while he moves, too. */
  rolling: boolean;
  /** Pointer button still held in a mouse drag: hold the orbit across 0-delta frames. */
  dragging: boolean;
  /** Seconds to hand a look back to the arm (Shopify's `release`, 0.9). */
  release: number;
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
  private readonly clearance = new ArmClearance();

  reset(): void { this.active = false; this.weight = 0; this.returning = false; this.swingYaw = NaN; }

  update(dt: number, input: OrbitInput): void {
    const looking = input.dx !== 0 || input.dy !== 0 || input.wheel !== 0;
    const holding = looking || (this.active && input.dragging);
    const may = input.allowed && input.grounded && (input.rolling || (input.speed < ORBIT.startSpeed && !input.driving));
    const leave = !input.allowed || !input.grounded ||
      ((input.speed > ORBIT.endSpeed || input.driving) && !(input.rolling && holding));
    if (may && looking) {
      if (!this.active || this.weight < 1) this.takeUp(input);
      this.active = true; this.returning = false; this.weight = 1;
      this.wantYaw += input.dx * ORBIT.perUnit;
      this.wantPitch = clamp(this.wantPitch + input.dy * ORBIT.perUnit, ORBIT.pitchLeast, ORBIT.pitchMost);
      if (input.wheel !== 0)
        this.wantRadius = clamp(this.wantRadius * Math.exp(input.wheel * ORBIT.wheel), ORBIT.radiusLeast, Math.max(ORBIT.radiusMost, this.radius));
    }
    if (this.active && leave) this.returning = true;
    if (this.returning) {
      this.weight = Math.max(0, this.weight - dt / input.release);
      if (this.weight === 0) this.reset();
    }
    if (!this.active) { this.position.copy(input.armPosition); this.rotation.copy(input.armRotation); return; }
    const follow = 1 - Math.exp(-dt / ORBIT.follow);
    this.yaw += (this.wantYaw - this.yaw) * follow;
    this.pitch += (this.wantPitch - this.pitch) * follow;
    this.radius += (this.wantRadius - this.radius) * follow;

    let yaw = this.yaw, pitch = this.pitch, reach = this.radius, aimYaw = this.aimYaw, aimPitch = this.aimPitch;
    const share = smooth(this.weight);
    if (share < 1) {
      // Handing back: ease from the orbit to wherever the arm stands now.
      orbitArm.subVectors(input.armPosition, input.pivot);
      const armReach = orbitArm.length(), armYaw = yawOf(orbitArm), armPitch = pitchOf(orbitArm) - input.armLift;
      if (Number.isNaN(this.swingYaw)) this.swingYaw = wrapDegrees(yaw - armYaw);
      yaw = armYaw + this.swingYaw * share;
      pitch = armPitch + (pitch - armPitch) * share;
      reach = armReach + (reach - armReach) * share;
      orbitAim.copy(AHEAD).applyQuaternion(input.armRotation);
      orbitBack.copy(orbitArm).negate();
      const yawOff = wrapDegrees(yawOf(orbitAim) - yawOf(orbitBack)), pitchOff = pitchOf(orbitAim) - pitchOf(orbitBack);
      aimYaw = yawOff + wrapDegrees(aimYaw - yawOff) * share;
      aimPitch = pitchOff + (aimPitch - pitchOff) * share;
    }
    this.place(orbitOut, yaw, pitch);
    if (input.cutaway) this.reach = reach;
    else {
      const room = Math.max(ORBIT.reachLeast, this.clearance.resolve(input.world, input.pivot, orbitOut, reach, dt, false));
      this.reach = Math.min(room, mix(room, this.reach, share * Math.exp(-6 * dt)));
    }
    this.position.copy(input.pivot).addScaledVector(orbitOut, this.reach);
    orbitBack.subVectors(input.pivot, this.position);
    this.place(orbitAim, yawOf(orbitBack) + aimYaw, clamp(pitchOf(orbitBack) + aimPitch, -89, 89));
    lookRotation(orbitAim, this.rotation);
  }

  private takeUp(input: OrbitInput): void {
    // Preserve the visible eye on entry. Keep collision lift and shortening
    // separate from the player's requested pitch and orbit radius.
    if (!this.active) this.clearance.lift = input.armLift;
    const position = this.active ? this.position : input.armPosition;
    const rotation = this.active ? this.rotation : input.armRotation;
    orbitArm.subVectors(position, input.pivot);
    this.yaw = yawOf(orbitArm);
    this.pitch = clamp(pitchOf(orbitArm) - this.clearance.lift, ORBIT.pitchLeast, ORBIT.pitchMost);
    this.wantYaw = this.yaw; this.wantPitch = this.pitch;
    const targetRadius = input.armTarget.distanceTo(input.pivot);
    this.radius = clamp(targetRadius, ORBIT.radiusLeast, Math.max(ORBIT.radiusMost, targetRadius));
    this.wantRadius = this.radius;
    this.reach = orbitArm.length();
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
    const targets = this.level.parkSurfaces?.nearby(
      origin.x + direction.x * far * .5,
      origin.z + direction.z * far * .5,
      far * .5 + 2,
    );
    return (targets ? this.ray.intersectObjects(targets, false) : this.level.raycastGround(this.ray))[0] ?? null;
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
  readonly grabHeld: boolean; readonly brakeHeld: boolean;
}

const wrapRadians = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const peekAim = new THREE.Vector3();

export class ParkChaseCamera {
  constructor(readonly visualClearance = false) {}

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
  /** The game is played on a touch screen: Shopify Phone Lens may apply. */
  touchScreen = false;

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
  private readonly contactLag = new THREE.Vector3();
  private readonly previousLag = new THREE.Vector3();
  private readonly focus = new THREE.Vector3();
  private impactTime = 0;
  private readonly walkHeading = new THREE.Vector3();
  /** The wall frame's place, from the Wall Frame rows. */
  private readonly wall = {behind: 0, above: 0, tilt: 0};
  /** Mouse drag not yet looked with, in pixels. */
  private readonly pending = new THREE.Vector2();
  private pointerDragging = false;
  /** The peek a mouse drag gives while the right stick is still (Shopify's page). */
  private readonly drag = new THREE.Vector2();
  private stepSnap = -1;
  private previousYaw = 0;
  private currentYaw = 0;
  private grounded = true;
  private grinding = false;
  private tapping = false;
  private snap = -1;
  private level: Level | null = null;
  private swing = 0;
  private wallEntry = 0;
  private trackingBoard = false;
  private recovering = false;
  private chaseReturn = 0;
  private readonly shownTurn = new THREE.Quaternion();
  private readonly shownArm = new THREE.Vector3();
  private readonly desiredArm = new THREE.Vector3();
  private readonly inverseTurn = new THREE.Quaternion();
  private readonly wallArm = new THREE.Vector3();
  private readonly pivot = new THREE.Vector3();
  private strafing = false;
  // Over a course level's skate surface: the course camera's shot it stands in for.
  private overlayOn = false;
  private overlaid = false;
  private readonly courseEye = new THREE.Vector3();
  private readonly courseUp = new THREE.Vector3();
  private readonly courseTurn = new THREE.Quaternion();
  private courseFov = 49;

  reset(): void {
    this.ready = this.trackingBoard = this.strafing = false;
    this.snap = -1; this.swing = 0; this.level = null;
    this.contactLag.set(0, 0, 0); this.previousLag.set(0, 0, 0); this.impactTime = 0;
    this.look.reset(); this.pending.set(0, 0); this.pointerDragging = false; this.drag.set(0, 0);
    this.arm.reset(); this.free.reset();
  }

  /** A mouse drag over the game, in pixels: it looks round him as the right
   * stick does (Shopify's canvas drag), and peeks over the wall frame while
   * the stick is still (the BoneMan camera of Shopify's page). */
  pointer(dx: number, dy: number): void {
    if (!Number.isFinite(dx) || !Number.isFinite(dy)) return;
    this.pending.x += dx; this.pending.y += dy;
  }

  /** Track whether a mouse drag is still held so slow drags do not flicker back to the chase arm. */
  setPointerDrag(active: boolean): void {
    this.pointerDragging = active;
  }

  /** Filming a course level's skate surface in place of its course camera. */
  get overlayActive(): boolean { return this.overlayOn; }

  /** What the camera is doing, for checks. */
  get diagnostics() {
    return {ready: this.ready, orbiting: this.free.active, returning: this.free.returning,
      strafing: this.strafing, overlay: this.overlayOn, wall: this.swing};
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
    // Placed, he is not on screen until the camera draws him again.
    if (placed) { this.velocity.set(0, 0, 0); this.ready = false; }
    else this.velocity.subVectors(player.pos, this.stepOrigin).divideScalar(CONST.fixedStep);
    // A solver push out of a post is neither a carve nor a pass toward
    // the camera. Feed the arm only the travelled part, and let the focus
    // take up the lateral correction over several ticks. Work in fixed
    // steps so two impacts between renders cannot erase one another.
    if (!this.ready || this.free.active || player.skateCameraBailing || player.vertAir) {
      this.contactLag.set(0, 0, 0); this.previousLag.set(0, 0, 0); this.impactTime = 0;
    } else {
      const dt = CONST.fixedStep, shift = player.cameraContactShift;
      this.previousLag.copy(this.contactLag);
      this.contactLag.multiplyScalar(Math.exp(-dt / .09));
      this.impactTime = Math.max(0, this.impactTime - dt);
      if (shift && shift.lengthSq() > .07 ** 2) {
        this.contactLag.add(shift).clampLength(0, .8);
        this.impactTime = .42;
      }
      this.velocity.addScaledVector(this.previousLag, 1 / dt).addScaledVector(this.contactLag, -1 / dt);
    }
    this.previousYaw = this.currentYaw;
    const heading = this.subjectHeading(player);
    if (heading.x * heading.x + heading.z * heading.z >= 1e-8) this.currentYaw = Math.atan2(heading.x, heading.z);
    if (placed) this.previousYaw = this.currentYaw;
    this.grinding = p.state === 'grind';
    // Surface buoyancy supports the chase and free look until the swimmer jumps.
    this.grounded = !this.grinding && (p.grounded || p.state === 'swim' || this.climbing || player.tightropeWalking);
    this.tapping = this.grinding || p.lipStallT > 0;
  }

  /** The way the arm comes round behind him: a walker's own walk once he
   * walks faster than half a metre a second, as Shopify's page feeds its arm
   * (src/shopifySkate/native.ts, syncSource); otherwise his heading. His body
   * turns to his walk late and at a turn rate, behind slow walks, starts,
   * stops and turnarounds. */
  private subjectHeading(player: Player): Readonly<THREE.Vector3> {
    const p = player as unknown as {freeSkate: boolean; isBailing: boolean; walkVelocity?: Readonly<THREE.Vector3>};
    const walk = p.walkVelocity;
    // Backing along a rail keeps the rider facing down the bar. Following
    // signed velocity here would turn the stick's own reference frame around.
    if (walk && !p.freeSkate && !p.isBailing && !player.tightropeWalking) {
      const pace = Math.hypot(walk.x, walk.z);
      if (pace > .5) return this.walkHeading.set(walk.x / pace, 0, walk.z / pace);
    }
    return player.skateCameraHeading;
  }

  /** Strafe Holds Camera: a walker pushed to one side keeps the arm's
   * bearing, so he runs straight across the screen and not round it. A push
   * mostly forward or back lets it go, and the chase follows him as before;
   * letting go of the stick does not, so a stop leaves the view where it is. */
  private strafeHold(player: Player, controls: ParkCameraControls): boolean {
    const p = player as unknown as {freeSkate: boolean; boardAbandonActive: boolean; isBailing: boolean; state: string};
    const onFoot = !p.freeSkate && !p.boardAbandonActive && !p.isBailing && (p.state === 'ride' || p.state === 'air');
    if (TUNING.parkCamStrafeHold <= .5 || !onFoot || this.free.active) return this.strafing = false;
    const side = Math.abs(controls.moveX), along = Math.abs(controls.moveY);
    if (side >= .2 && side >= along) this.strafing = true;
    else if (along > side && Math.hypot(controls.moveX, controls.moveY) > .1) this.strafing = false;
    return this.strafing;
  }

  /** Put back the course camera's shot an `overlay` replaced. Call before the
   * course camera runs. */
  restoreOverlay(camera: THREE.PerspectiveCamera): void {
    if (!this.overlaid) return;
    camera.position.copy(this.courseEye); camera.up.copy(this.courseUp); camera.quaternion.copy(this.courseTurn);
    if (camera.fov !== this.courseFov) { camera.fov = this.courseFov; camera.updateProjectionMatrix(); }
    this.overlaid = false;
  }

  /** Film a course level's skate surface (a bowl, a waterslide's vert,
   * Carlisle's rocks) in place of the course camera, after it has run. The
   * stick keeps the course camera's frame there, as it did under the wall
   * frame this replaces: the right stick peeks and cannot look round him, and
   * he does not strafe under it. It cuts in, starting behind him, and cuts
   * out, as that did. `on` false stands it down. */
  overlay(camera: THREE.PerspectiveCamera, on: boolean, dt: number, subject: Readonly<THREE.Vector3>, player: Player,
    level: Level, controls: ParkCameraControls, alpha: number): void {
    if (!on) { if (this.overlayOn) { this.overlayOn = false; this.reset(); } return; }
    this.courseEye.copy(camera.position); this.courseUp.copy(camera.up); this.courseTurn.copy(camera.quaternion);
    this.courseFov = camera.fov; this.overlaid = true;
    if (!this.overlayOn) { this.reset(); this.overlayOn = true; }
    this.update(camera, dt, subject, player, level, controls, alpha, false);
  }

  /** Film this frame. `subject` is his feet as drawn; `alpha` is how far this
   * frame stands between the last two steps. `steer`: the stick reads against
   * this camera, so it may look round him and hold its bearing for a strafe. */
  update(camera: THREE.PerspectiveCamera, dt: number, subject: Readonly<THREE.Vector3>, player: Player, level: Level,
    controls: ParkCameraControls, alpha: number, steer = true): void {
    const snap = this.snap !== player.renderSnapVersion || this.level !== level;
    this.snap = player.renderSnapVersion; this.level = level; this.world.level = level;
    if (snap) {
      this.arm.reset(); this.free.reset(); this.strafing = false;
      const heading = this.subjectHeading(player);
      if (heading.x * heading.x + heading.z * heading.z >= 1e-8) this.previousYaw = this.currentYaw = Math.atan2(heading.x, heading.z);
      if (this.stepSnap !== player.renderSnapVersion) this.velocity.set(0, 0, 0);
    }
    // The arm stands as far from him as his own park camera does.
    const rig = level.cameraRig;
    const back = (rig?.camDist ?? TUNING.parkCamDist) * RIDER_SCALE, eye = (rig?.camHeight ?? TUNING.parkCamHeight) * RIDER_SCALE;
    const framing = this.arm.framing;
    framing.distance = framing.height = Math.hypot(back, eye - ARM.base) / ARM.distance;
    // Renderers with a foreground window can keep the intended radius,
    // including manual look and course overlays. Standalone views still
    // use the physical arm when they cannot draw through scenery.
    const cutaway = this.visualClearance;
    framing.clear = this.clear || cutaway;
    // The tuner's rows, Shopify's own values at their defaults.
    framing.elevation = TUNING.parkCamElevation - ARM.elevation;
    framing.look = TUNING.parkCamAim / (ARM.look * PARK_METRE);
    framing.over = -TUNING.parkCamTilt;
    framing.trackTime = TUNING.parkCamFollow;
    framing.turnRate = TUNING.parkCamTurn;
    framing.swing = TUNING.parkCamSwing;
    // Keep tracking position as a fall slows, but hold the bearing through
    // the rise. Ease both pivots and travel steering back in together.
    if (snap) { this.recovering = false; this.chaseReturn = 0; }
    this.recovering = player.skateCameraBailing && !legacySkateMotionReplay() &&
      (this.recovering || player.bailRecoveryK > 0 || Math.hypot(this.velocity.x, this.velocity.z) < 5);
    this.chaseReturn = this.recovering ? 1 : Math.max(0, this.chaseReturn - dt / .38);
    this.arm.steering = smooth(1 - this.chaseReturn) * smooth(1 - this.impactTime / .32);
    const yaw = this.previousYaw + wrapRadians(this.currentYaw - this.previousYaw) * clamp01(alpha);
    this.forward.set(Math.sin(yaw), 0, -Math.cos(yaw));
    this.focus.lerpVectors(this.previousLag, this.contactLag, clamp01(alpha)).negate().add(subject);
    this.feet.set(this.focus.x, this.focus.y, -this.focus.z).multiplyScalar(RIDER_SCALE);
    this.armVelocity.set(this.velocity.x, this.velocity.y, -this.velocity.z).multiplyScalar(RIDER_SCALE);
    // The arm also uses travel to initiate a camera pass. Track the live
    // feet but let the rail tangent alone steer it, even on moving rails.
    if (player.tightropeWalking) this.armVelocity.set(0, 0, 0);
    // Looked round, the chase starts from where he is looking.
    syncChaseArmToFreeOrbit(this);
    const hold = (steer && this.strafeHold(player, controls)) || this.recovering || this.impactTime > .32;
    this.arm.update(dt, {grounded: this.grounded, grinding: this.grinding, tapping: this.tapping, hold,
      feet: this.feet, velocity: this.armVelocity, forward: this.forward, world: this.world});
    // The right stick and a mouse drag look round him in Shopify's units: its
    // stick turns 600 of them a second, and a drag one a pixel.
    const looked = controls.lookX !== 0 || controls.lookY !== 0;
    if (!looked) {
      this.drag.x = clamp(this.drag.x + this.pending.x * .018, -1, 1);
      this.drag.y = clamp(this.drag.y - this.pending.y * .018, -1, 1);
    }
    const lookScale = TUNING.parkCamLookSpeed / (ORBIT.stick * ORBIT.perUnit);
    const lookRate = ORBIT.stick * Math.min(.1, dt) * lookScale;
    const dx = steer ? controls.lookX * lookRate + this.pending.x * lookScale : 0;
    const dy = steer ? -controls.lookY * lookRate + this.pending.y * lookScale : 0;
    this.pending.set(0, 0);
    this.free.update(dt, {cutaway, pivot: this.arm.lookPoint, armTarget: this.arm.trk, armPosition: this.arm.position, armRotation: this.arm.rotation,
      armLift: this.arm.lift, world: this.world, dx, dy, wheel: 0,
      allowed: steer, grounded: this.grounded, speed: Math.hypot(this.armVelocity.x, this.armVelocity.z),
      driving: controls.moveX !== 0 || Math.abs(controls.moveY) > .12 || controls.grabHeld || controls.brakeHeld,
      rolling: TUNING.parkCamRollingLook > .5, dragging: this.pointerDragging, release: TUNING.parkCamLookReturn});
    const at = this.free.position, turn = this.free.rotation;
    camera.position.set(at.x, at.y, -at.z).multiplyScalar(PARK_SCALE);
    camera.quaternion.set(-turn.x, -turn.y, turn.z, turn.w);
    camera.up.copy(UP);
    // Shopify Phone Lens: on a touch screen held sideways, Shopify's view tips
    // 5 degrees down and is 4 degrees shorter; held upright, 5 degrees taller.
    const phone = this.touchScreen && TUNING.parkCamPhoneLens > .5;
    if (phone && camera.aspect >= 1) camera.rotateX(-5 * DEG);
    const fov = TUNING.parkCamLens + (phone ? (camera.aspect < 1 ? 5 : -4) : 0);
    if (Math.abs(camera.fov - fov) > .01) { camera.fov = fov; camera.updateProjectionMatrix(); }

    // Banks and vert air: his own wall frame, by how steep he stands.
    const p = player as unknown as {vertAir: boolean; grounded: boolean; vVel: number};
    const wanted = player.parkVertCameraWeight;
    if (snap) { this.swing = wanted; this.wallEntry = 0; this.trackingBoard = false; this.look.reset(); this.drag.set(0, 0); }
    else {
      // Dropping straight onto a steep bank can ask for the entire wall
      // shot in one tick. Ease into that first swing. Normal roll-ins and
      // takeoffs keep their existing tracking rate.
      if (!this.swing && wanted > .5 && p.grounded) this.wallEntry = .1;
      this.wallEntry = Math.max(0, this.wallEntry - dt);
      const rate = wanted > this.swing ? TUNING.parkCamWallIn * (1 - this.wallEntry / .1) : TUNING.parkCamWallOut;
      this.swing = THREE.MathUtils.lerp(this.swing, wanted, 1 - Math.exp(-rate * Math.min(dt, .1)));
    }
    if (this.swing < .001 && wanted === 0) this.swing = 0;
    this.look.step(controls.lookX || this.drag.x, controls.lookY || this.drag.y, dt);
    this.drag.multiplyScalar(Math.exp(-5 * dt));
    // Where the stick may not look round him it peeks, over the whole shot.
    if (!steer) this.look.apply(camera, peekAim.copy(camera.position).add(camera.getWorldDirection(this.direction).multiplyScalar(10)));
    const tracking = player.boardRolling || this.swing > 0;
    if (tracking) {
      this.lens.aspect = camera.aspect;
      // A low air off a rounded coping has only a fraction of a second
      // to show the landing. Advance the wall swing slightly during that air.
      const swingStep = p.vertAir && !p.grounded ? dt * 1.12 : dt;
      const wall = this.wall;
      wall.behind = TUNING.parkCamWallDist; wall.above = TUNING.parkCamWallHeight;
      wall.tilt = TUNING.parkCamWallTilt * Math.PI / 180;
      this.rig.update(this.lens, {position: subject, heading: player.skateCameraHeading, up: player.skateCameraUp,
        vertAir: p.vertAir, vertNormal: this.vertNormal ?? player.vertNormal, verticalSpeed: p.vVel, speed: player.cameraSkateSpeed,
        grounded: player.skateCameraSupported, bailing: player.skateCameraBailing}, swingStep, !this.trackingBoard,
        this.swing > 0 && !cutaway ? level.parkSurfaces?.nearby(subject.x, subject.z, 30) ?? level.groundMeshes : [], undefined, wall);
    }
    // Interpolate the eye offset in each shot's camera space. A world
    // space chord between opposite views passes through the rider, and
    // rotating the lens separately can lose him off the bottom of the shot.
    this.pivot.copy(subject).y += TUNING.parkCamAim;
    this.desiredArm.subVectors(camera.position, this.pivot);
    if (this.swing > 0) {
      this.look.apply(this.lens, this.rig.aim);
      this.wallArm.subVectors(this.lens.position, this.pivot)
        .applyQuaternion(this.inverseTurn.copy(this.lens.quaternion).invert());
      this.desiredArm.applyQuaternion(this.inverseTurn.copy(camera.quaternion).invert()).lerp(this.wallArm, this.swing);
      camera.quaternion.slerp(this.lens.quaternion, this.swing);
      this.desiredArm.applyQuaternion(camera.quaternion);
      camera.position.copy(this.desiredArm).add(this.pivot);
    }
    // A steep wall can receive the full weight in one tick. Bound the
    // orbit per second, leaving placement cuts and manual look immediate.
    if (!snap && !this.free.active && dt > 0) {
      const angle = this.shownTurn.angleTo(camera.quaternion);
      // During ordinary travel the eye is already tracked in world space.
      // A collision can displace the pivot without moving the eye. Capping
      // that as an orbit would tow the camera with the very same jolt.
      const orbit = this.swing > 0 ? this.shownArm.angleTo(this.desiredArm) : 0;
      const share = Math.min(1, 270 * DEG * dt / Math.max(1e-6, angle, orbit));
      if (share < 1) {
        this.shownArm.applyQuaternion(this.inverseTurn.copy(this.shownTurn).invert());
        this.desiredArm.applyQuaternion(this.inverseTurn.copy(camera.quaternion).invert());
        camera.quaternion.slerp(this.shownTurn, 1 - share);
        camera.position.lerpVectors(this.shownArm, this.desiredArm, share).applyQuaternion(camera.quaternion).add(this.pivot);
      }
    }
    this.shownArm.subVectors(camera.position, this.pivot);
    this.shownTurn.copy(camera.quaternion);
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
