import * as THREE from 'three';
import type { PlayerAnimationRig } from './animation/bridge';
import { characterElasticityAmplitudes, ELASTIC_LENGTH_CONTROLS } from './animation/elasticity';
import { solveTwoBoneIk } from './animation/ik';
import { evaluateSkateboardSurfaceHeight, SKATEBOARD_GRIP_TOP } from './skateboard/model';
import { deepWaterPhysics, SWIMMING } from './swimming';

const { smoothstep, lerp } = THREE.MathUtils;
const TAU = 2 * Math.PI;
const X = new THREE.Vector3(1, 0, 0);
const Z = new THREE.Vector3(0, 0, 1);
const FINGERS_DOWN = new THREE.Quaternion().setFromAxisAngle(THREE.Object3D.DEFAULT_UP, -Math.PI / 2);
const FINGERS_FORWARD = new THREE.Quaternion().setFromAxisAngle(X, -Math.PI / 2);
const RIGHT_PALM = new THREE.Quaternion().setFromAxisAngle(Z, .29).multiply(FINGERS_FORWARD);
const LEFT_PALM = new THREE.Quaternion().setFromAxisAngle(Z, -.29).multiply(FINGERS_FORWARD);
// Old replays changed state when the wheels got wet.
export const LEGACY_PADDLEBOARD = { enterDepth: .28, exitDepth: .105, immersion: .085 } as const;
const exitSeconds = { shore: .44, jump: .18, land: .18, mount: .16, discard: .36, drop: .24, grind: .18 };

// Exact underdamped response to a moving equilibrium. Falling into the water
// retains momentum below the waterline and releases it on the rebound.
export function paddleSpring(position: number, velocity: number, target: number, dt: number,
  frequency: number, damping: number): { position: number; velocity: number } {
  const offset = position - target;
  const rate = frequency * damping, w = Math.sqrt(frequency ** 2 - rate ** 2);
  const a = Math.cos(w * dt), b = Math.sin(w * dt) / w, decay = Math.exp(-rate * dt);
  return {
    position: target + decay * (offset * a + (velocity + rate * offset) * b),
    velocity: decay * (velocity * a - (rate * velocity + frequency ** 2 * offset) * b),
  };
}
type Exit = keyof typeof exitSeconds;

/** Fixed-step clock. Turning the deck never rotates the camera input frame. */
export class PaddleboardMotion {
  afloat = false;
  exit: Exit | null = null;
  age = 0;
  progress = 0;
  yaw = 0;
  bank = 0;
  phase = 0;
  kickPhase = 0;
  private kickDrive = 0;
  pace = 0;
  press = 0;
  impact = 0;
  pitch = 0;
  private pitchRate = 0;
  private wadedIn = false;
  beachLift = 0;
  returning = false;
  private exitCarry = 0;
  rise = 0;
  private grindPrep = 0;

  get jumping(): boolean { return this.exit === 'jump'; }
  get landing(): boolean { return this.exit === 'land'; }
  get grindLowering(): number { return this.jumping ? smoothstep(this.grindPrep, 0, 1) : 0; }
  get grindSeat(): number { return smoothstep(this.progress, 0, .8); }
  get carry(): number {
    if (this.jumping) return lerp(this.exitCarry, 1, smoothstep(this.progress, 0, 1));
    if (this.exit === 'discard' || this.exit === 'grind') return this.exitCarry;
    if (this.landing) return 1 - smoothstep(this.progress, .27, 1);
    return this.afloat && this.returning ? 1 - smoothstep(this.age, 0, .21) : 0;
  }

  reset(): void {
    this.afloat = false;
    this.exit = null;
    this.returning = false;
    this.kickDrive = this.kickPhase = this.exitCarry = 0;
    this.beachLift = this.rise = this.pitch = this.pitchRate = this.grindPrep = 0;
    this.age = this.progress = this.phase = this.pace = this.press = this.bank = 0;
  }

  enter(heading: THREE.Vector3, verticalSpeed: number, returning: boolean, wading: boolean): void {
    this.afloat = true;
    this.wadedIn = wading;
    this.returning = returning;
    if (returning) this.rise = THREE.MathUtils.clamp(verticalSpeed / 12, -1, 1);
    if (!returning) this.yaw = Math.atan2(-heading.x, -heading.z);
    this.pitchRate = -1.15 - .10 * Math.min(14, Math.abs(verticalSpeed));
    this.impact = .35 + .65 * Math.min(1, Math.abs(verticalSpeed) / 16);
  }

  step(dt: number, velocity: THREE.Vector3, charging: boolean, kicking: boolean): void {
    this.age += dt;
    this.steer(dt, velocity);
    this.pace = Math.min(1, velocity.length() / SWIMMING.fastSpeed);
    this.phase += dt * TAU * (.43 + .62 * this.pace);
    // Drive with the stick, even through a zero-speed reversal. A held X
    // coming into the water still kicks without arming a fresh jump.
    this.kickDrive += ((kicking ? 1 : 0) - this.kickDrive) * (1 - Math.exp(-12 * dt));
    this.kickPhase += dt * this.kickRate;
    this.press += ((charging ? 1 : 0) - this.press) * (1 - Math.exp(-15 * dt));
    // At rest the hips sink the tail. As the strokes pick up, the board
    // planes flatter and the rider's weight moves towards the nose.
    const running = deepWaterPhysics() ? lerp(-.56, -.27, this.planing) : -.153 - .055 * this.pace;
    const trim = running - .075 * this.press
      + .029 * Math.sin(this.age * 4) - .024 * Math.cos(2 * this.phase) * this.stroke;
    const angle = paddleSpring(this.pitch, this.pitchRate, trim, dt, 13, .48);
    this.pitch = angle.position;
    this.pitchRate = angle.velocity;
  }

  private get planing(): number { return smoothstep(this.pace, .04, .7); }

  float(y: number, vy: number, surface: number, gripTop: number, dt: number, plunge: number) {
    // Only the timber displaces water. The trucks hang below it. Apply
    // alternating pulls and the two-handed push as load on that spring.
    const load = .095 * this.press + .027 * Math.sin(2 * this.phase - .6) * this.stroke;
    const draft = deepWaterPhysics() ? lerp(.205, .05, this.planing) : 0;
    const target = surface - gripTop * Math.cos(this.pitch) - load - draft - plunge + .022 * Math.sin(3.8 * this.age);
    // Settling from a submerged beach approach needs more drag than
    // small ripples so the wheels do not spring clear of the water.
    const surfacing = this.wadedIn ? 1 - smoothstep(this.age, .26, .53) : 0;
    const drag = .48 * Math.max(surfacing, smoothstep(plunge, .22, .85));
    return paddleSpring(y, vy, target, dt, 11.5, .34 + drag);
  }

  steer(dt: number, velocity: THREE.Vector3, approachingRail = false): void {
    // Start lowering in the hand on a buffered catch. A missed approach
    // or a double jump can still ease back to the ordinary carry.
    this.grindPrep = THREE.MathUtils.clamp(this.grindPrep + (approachingRail ? 1 : -1) * dt / .1, 0, 1);
    const speed = velocity.length();
    const a = speed > .08 ? Math.atan2(-velocity.x, -velocity.z) - this.yaw : 0;
    const turn = Math.atan2(Math.sin(a), Math.cos(a));
    this.yaw += THREE.MathUtils.clamp(turn * (1 - Math.exp(-12 * dt)), -9 * dt, 9 * dt);
    this.bank += (Math.sin(turn) - this.bank) * (1 - Math.exp(-8 * dt));
  }

  leave(exit: Exit): void {
    // A second jump can interrupt the sweep back from the rider's arm.
    this.exitCarry = this.carry;
    this.afloat = false;
    this.exit = exit;
    this.progress = 0;
  }

  stepExit(dt: number): void {
    if (!this.exit) return;
    this.progress += dt / exitSeconds[this.exit];
    if (this.progress < 1) this.kickPhase += dt * this.kickRate * (1 - smoothstep(this.progress, 0, .5));
    if (this.jumping || this.landing) this.progress = Math.min(1, this.progress);
    else if (this.progress >= 1) this.reset();
  }

  get stroke(): number { return smoothstep(this.pace, .03, .58) * (1 - this.brace); }
  private get kickRate(): number { return TAU * (1.35 + .9 * this.pace); }
  get kick(): number {
    const extend = smoothstep(this.age, .21, .47);
    const plant = this.exit === 'shore' ? smoothstep(this.progress, 0, .32) : 0;
    return smoothstep(this.kickDrive, .03, .97) * extend * (1 - plant);
  }
  // Keep the hand support independent of the load on the buoyancy spring.
  get handBrace(): number { return Math.max(this.brace, this.kick); }
  get openPalm(): number { return this.landing ? 0 : smoothstep(this.handBrace, 0, .32); }
  get railReach(): number { return smoothstep(this.carry, 0, .24); }
  get armStroke(): number { return smoothstep(this.pace, .03, .58) * (1 - this.handBrace); }
  get weight(): number {
    if (this.jumping) return 1;
    const release = this.exit === 'discard' || this.exit === 'drop' || this.exit === 'grind';
    return 1 - smoothstep(this.progress, release ? 0 : .32, 1);
  }
  get brace(): number {
    return Math.max(1 - smoothstep(this.age, .27, .57), this.press,
      this.exit === 'shore' ? smoothstep(this.progress, 0, .22) : 0);
  }
  get tuck(): number {
    return Math.max(1 - smoothstep(this.age, .10, .45), .38 * this.press,
      this.exit === 'shore' ? smoothstep(this.progress, .06, .55) : 0);
  }
  get dip(): number { return this.impact * Math.sin(this.age * 15) * (1 - smoothstep(this.age, .03, .55)); }

  deformations(): Record<string, number> {
    const amplitudes = characterElasticityAmplitudes('paddleboard');
    const lengths: Record<string, number> = {};
    const { armStroke, kick, kickPhase } = this;
    for (const [target, part] of ELASTIC_LENGTH_CONTROLS) {
      const side = target.includes('.right.') ? Math.PI : 0;
      const phase = this.phase + side;
      const waterPulse = part === 0 ? -.85 * this.dip - .6 * this.tuck + .18 * Math.cos(phase * 2)
        : part < 3 ? Math.cos(phase - .25 * part) * armStroke
        : Math.sin(phase * 3 - .35 * part) * armStroke - kick * Math.cos(kickPhase + side - (part - 3) * .7);
      const airborne = part === 0 ? .75 * this.rise : part < 3 ? -.4 : .5 * this.rise;
      const pulse = lerp(waterPulse, airborne, this.carry);
      lengths[target] = 1 + amplitudes[part] * pulse * this.weight;
    }
    return lengths;
  }
}

/** Author the pose in metres on the live deck. Entry starts at the last
 * actual skate pose. Pop-ups blend into the current planted skate pose, so
 * changing stance or landing on a bank cannot leave a second board behind. */
export class PaddleboardPose {
  private readonly joints: { node: THREE.Object3D; entry: THREE.Quaternion; base: THREE.Quaternion; upper: boolean }[] = [];
  private readonly hips;
  private readonly spine;
  private readonly torso;
  private readonly chest;
  private readonly neck;
  private readonly head;
  private readonly limbs;
  private readonly entryHip = new THREE.Vector3();
  private readonly entryBody = new THREE.Quaternion();
  private readonly entryBoard = new THREE.Vector3();
  private readonly entryTurn = new THREE.Quaternion();
  private readonly localHip = new THREE.Vector3();
  private readonly parentFromDeck = new THREE.Matrix4();
  private readonly rotation = new THREE.Quaternion();
  private readonly target = new THREE.Vector3();
  private readonly pole = new THREE.Vector3();
  private readonly offset = new THREE.Vector3();
  private readonly turn = new THREE.Quaternion();
  private readonly frame = new THREE.Quaternion();
  private readonly angles = new THREE.Euler();
  private applied = false;

  constructor(rig: PlayerAnimationRig, private readonly deck: THREE.Object3D) {
    const bind = (id: string, upper = true) => {
      const node = rig.jointsById.get(id)!.node;
      this.joints.push({ node, entry: new THREE.Quaternion(), base: new THREE.Quaternion(), upper });
      return node;
    };
    this.hips = bind('hips', false);
    this.torso = bind('torsoRoot');
    this.spine = bind('spine');
    this.chest = bind('chest');
    this.neck = bind('neck');
    this.head = bind('head');
    this.limbs = (['Left', 'Right'] as const).map(side => ({
      sign: side === 'Left' ? 1 : -1,
      clavicle: bind('clavicle' + side), root: bind('shoulder' + side),
      mid: bind('elbow' + side), end: bind('wrist' + side),
      hip: bind('hip' + side, false), knee: bind('knee' + side, false), ankle: bind('ankle' + side, false),
      foot: new THREE.Vector3(), bend: new THREE.Vector3(), sole: new THREE.Quaternion(),
      grip: rig.root.getObjectByName('socket-grip-' + side.toLowerCase())!,
    }));
  }

  private captureStance(): void {
    this.deck.getWorldQuaternion(this.frame).invert();
    for (const { ankle, knee, foot, bend, sole } of this.limbs) {
      this.deck.worldToLocal(ankle.getWorldPosition(foot));
      this.deck.worldToLocal(knee.getWorldPosition(bend));
      ankle.getWorldQuaternion(sole).premultiply(this.frame).normalize();
    }
  }

  captureEntry(): void {
    this.captureStance();
    for (const joint of this.joints) joint.entry.copy(joint.node.quaternion);
    this.deck.worldToLocal(this.hips.getWorldPosition(this.entryHip));
    this.deck.getWorldQuaternion(this.rotation).invert();
    this.joints[0].entry.premultiply(this.hips.parent!.getWorldQuaternion(new THREE.Quaternion())).premultiply(this.rotation);
  }

  captureRelease(): void {
    // The discarded deck immediately belongs to its own simulation.
    // Keep the last actual kick or carry in rider space for the handoff.
    this.entryHip.copy(this.hips.parent!.position);
    for (const joint of this.joints) joint.entry.copy(joint.node.quaternion);
  }

  captureGrind(body: THREE.Object3D): void {
    this.captureRelease();
    this.entryBody.copy(body.quaternion);
    this.deck.getWorldPosition(this.entryBoard).sub(body.parent!.getWorldPosition(this.offset));
    this.deck.getWorldQuaternion(this.entryTurn).normalize();
  }

  /** The feet take the bar immediately. The empty hand follows the falling
   * board briefly, then sweeps out into the live balance pose. */
  applyRailDrop(m: PaddleboardMotion): void {
    for (const joint of this.joints) {
      joint.base.copy(joint.node.quaternion);
      if (joint.upper) joint.node.quaternion.slerp(joint.entry, m.weight);
    }
    this.applied = true;
    const follow = Math.sin(Math.PI * smoothstep(m.progress, 0, .7));
    this.limbs[1].mid.rotateX(.36 * follow);
    this.limbs[1].end.rotateZ(-.42 * follow);
    this.hips.parent!.updateWorldMatrix(true, true);
  }

  /** The grind solver already knows the live truck/deck contact and stance.
   * Lower the deck outside the knee, turn it flat and let the shoes catch
   * up. Keep both ends of the sweep relative to the moving skater. */
  private applyGrind(m: PaddleboardMotion, body: THREE.Object3D): void {
    const deck = this.deck, rider = this.hips.parent!;
    const { grindSeat: seat, weight } = m;
    deck.getWorldPosition(this.target);
    deck.getWorldQuaternion(this.turn).normalize();
    body.parent!.getWorldPosition(this.offset).add(this.entryBoard);
    this.target.lerp(this.offset, 1 - seat);
    const arc = Math.sin(Math.PI * seat);
    this.target.x += .3 * arc * Math.cos(m.yaw);
    this.target.z -= .3 * arc * Math.sin(m.yaw);
    this.target.y -= .22 * arc;
    this.turn.slerp(this.entryTurn, 1 - seat);

    body.quaternion.slerp(this.entryBody, weight);
    body.position.multiplyScalar(1 - weight);
    // Keep both soles above the edge until the griptape turns up.
    body.position.y += .17 * arc;
    rider.position.lerp(this.entryHip, weight);
    for (const joint of this.joints) joint.node.quaternion.slerp(joint.entry, weight);
    for (const leg of this.limbs) {
      leg.hip.rotateX(-.32 * arc);
      leg.knee.rotateX(.56 * arc);
    }
    deck.position.copy(deck.parent!.worldToLocal(this.target));
    deck.quaternion.copy(deck.parent!.getWorldQuaternion(this.frame).invert()).multiply(this.turn);
    body.updateWorldMatrix(true, true);
  }

  restore(): void {
    if (!this.applied) return;
    for (const joint of this.joints) joint.node.quaternion.copy(joint.base);
    this.applied = false;
  }

  apply(m: PaddleboardMotion, body: THREE.Object3D, spinAngle = 0): void {
    const deck = this.deck, rider = this.hips.parent!;
    const top = Number(deck.userData.gripTop);
    const { phase, tuck, handBrace: brace, armStroke: stroke, weight, dip, kick, kickPhase } = m;
    for (const joint of this.joints) joint.base.copy(joint.node.quaternion);
    this.applied = true;
    if (m.exit === 'grind') {
      this.applyGrind(m, body);
      return;
    }
    if (m.exit === 'discard') {
      // The charge crouch still has a short settle on the base animation.
      body.position.multiplyScalar(1 - weight);
      rider.position.lerp(this.entryHip, weight);
      for (const joint of this.joints) joint.node.quaternion.slerp(joint.entry, weight);
      rider.updateWorldMatrix(true, true);
      return;
    }
    const entry = m.returning ? 0 : 1 - smoothstep(m.age, 0, .23);
    const breath = Math.sin(m.age * 3.4);
    const roll = -.15 * Math.sin(phase) * stroke - .08 * m.bank;
    const mounting = m.exit === 'shore';
    if (mounting) {
      this.captureStance();
      // The wheels are now on sand below the waterline. Lower the visible
      // deck with the pop-up instead of snapping it down on the first frame.
      if (m.beachLift > 0) {
        body.position.y += m.beachLift * (1 - smoothstep(m.progress, 0, 1));
        deck.rotation.x += m.pitch * (1 - smoothstep(m.progress, 0, .55));
      }
    }
    if (m.landing) {
      // The live ground pose owns the feet and impact compression. Lower
      // the board a stride ahead before the running step-on takes over.
      deck.visible = true;
      deck.position.set(-.055, .105, .25).multiplyScalar(1 - m.carry);
      deck.quaternion.identity();
    } else if (m.afloat || m.jumping) {
      body.position.set(0, 0, 0);
      // Turn the rider and deck together without steering the paddle stroke.
      body.rotation.set(0, m.yaw + spinAngle, 0);
      deck.visible = true;
      // Custom decks share the same physics and place their own grip at
      // the simulated waterline. Unbank as the right hand lifts the rail.
      const flat = 1 - m.carry;
      deck.position.set(0, (SKATEBOARD_GRIP_TOP - top) * Math.cos(m.pitch) * flat / body.scale.y, 0);
      deck.rotation.set(m.pitch * flat, 0, .45 * roll * flat);
    }
    deck.updateWorldMatrix(true, false);
    rider.updateWorldMatrix(true, false);
    this.parentFromDeck.copy(rider.matrixWorld).invert().multiply(deck.matrixWorld);
    this.parentFromDeck.decompose(this.offset, this.rotation, this.target);
    this.rotation.normalize();
    if (m.landing || m.carry === 1) {
      this.applyCarry(m, body);
      return;
    }

    // Fold the knees before sliding the legs back. Keep the belt line against
    // the grip while the shoulders roll independently through the catch.
    this.localHip.set(0, top + .225 + .46 * tuck - .025 * dip, -.19 + .09 * tuck);
    this.localHip.lerp(this.entryHip, entry).applyMatrix4(this.parentFromDeck);
    rider.position.add(this.offset.copy(this.localHip).sub(this.hips.position)
      .multiply(rider.scale).applyQuaternion(rider.quaternion).multiplyScalar(weight));
    const pitch = 1.52 - .52 * tuck;
    this.hips.rotation.set(pitch, roll * .28 + .055 * kick * Math.sin(kickPhase), 0);
    this.hips.quaternion.slerp(this.joints[0].entry, entry).premultiply(this.rotation);
    this.torso.rotation.set(0, 0, 0);
    this.spine.rotation.set(-.14 + .40 * tuck - .038 * breath, roll, 0);
    this.chest.rotation.set(-.13 + .34 * tuck, roll * .6, .075 * stroke * Math.cos(phase));
    const lookAhead = .8 * Math.max(0, -m.pitch - .23);
    this.neck.rotation.set(-.42 + .22 * tuck + lookAhead, 0, 0);
    this.head.rotation.set(-.61 + .12 * tuck + .06 * breath, -.22 * m.bank, -.6 * roll);

    for (const { sign, hip, knee, ankle, clavicle, root, mid, end, grip } of this.limbs) {
      const a = phase + (sign < 0 ? Math.PI : 0);
      // The hip leads. Delay the knee and then the shoe so the leg
      // straightens on the downbeat and folds on the recovery.
      const drift = .09 * Math.sin(3 * a) * stroke + .04 * breath;
      const beat = kickPhase + (sign < 0 ? Math.PI : 0);
      const swing = .68 + .32 * m.pace;
      const thigh = lerp(1.49 - 2.5 * tuck ** 2 + drift, 1.53 + .34 * swing * Math.sin(beat), kick);
      const shin = lerp(1.75 + .44 * Math.sin(tuck * Math.PI) - .62 * tuck - drift,
        2.03 + .53 * swing * Math.sin(beat - .72), kick);
      hip.rotation.set(thigh - pitch, 0, sign * (.18 + .14 * tuck));
      knee.rotation.set(shin - thigh, 0, 0);
      ankle.rotation.set(lerp(.51 - 1.44 * tuck + drift, .64 + .22 * Math.sin(beat - 1.2), kick), -.1 * sign, 0);
      clavicle.rotation.set(0, -.17 * sign * stroke * Math.cos(a), 0);
      root.rotation.set(-1.05, 0, .48 * sign);
      mid.rotation.set(-.75, 0, 0);
      end.rotation.set(.18, 0, -.16 * sign);

      // Low underwater pull, wide high-elbow recovery, small idle scull.
      // During the pop both palms come in to support the chest on the nose.
      const pull = Math.sin(a), recover = Math.max(0, -pull);
      const x = lerp(.37 + .035 * breath, .43 + .24 * recover, stroke);
      const y = lerp(-.01 + .035 * Math.sin(a), .025 - .23 * pull + .13 * recover, stroke);
      const z = lerp(.29 + .1 * Math.cos(a), .35 + .39 * Math.cos(a), stroke);
      // Open before crossing the edge, then settle the palm on the grip.
      const over = 4 * brace * (1 - brace);
      this.target.set(sign * (lerp(x, .145, smoothstep(brace, .24, 1)) + .16 * over),
        top + lerp(y, .102, brace) + .15 * over, lerp(z, .26, brace)).applyMatrix4(deck.matrixWorld);
      this.pole.set(sign * .95, top + .36 + .5 * recover * stroke, -.14).applyMatrix4(deck.matrixWorld);
      solveTwoBoneIk({ root, mid, end, target: this.target, pole: this.pole, solveSpace: body, tolerance: .002 });
      if (brace > .001) {
        // The hand socket's +Z is the back of the glove and -Y points
        // down the fingers. Lay the palms flat with fingers down the nose.
        this.frame.copy(sign > 0 ? LEFT_PALM : RIGHT_PALM);
        this.orientGlove(end, grip, m.openPalm);
      }
    }
    for (const joint of this.joints) {
      if (entry && joint.node !== this.hips) joint.node.quaternion.slerp(joint.entry, entry);
      if (weight < 1) joint.node.quaternion.slerp(joint.base, 1 - weight);
    }
    // A straight blend of leg rotations swings both shoes through the deck.
    // Sweep each ankle out past its edge, then tuck towards the measured
    // stance. Reversing the arc unfolds the legs on splashdown.
    const plant = mounting ? smoothstep(m.progress, .12, .8) : 1 - smoothstep(m.age, .04, .42);
    if (plant > 0 && (mounting || !m.returning)) {
      const arc = Math.sin(Math.PI * plant);
      const solve = smoothstep(plant, 0, .25) * (1 - smoothstep(mounting ? m.progress : plant, .91, 1));
      for (const { sign, hip, knee, ankle, foot, bend, sole } of this.limbs) {
        this.target.set(sign * .3, top + .28, -.96).lerp(foot, plant);
        this.target.x += sign * .19 * arc;
        this.target.y += .22 * arc;
        this.target.applyMatrix4(deck.matrixWorld);
        this.pole.set(sign * .60, top + .42, .65).lerp(bend, smoothstep(plant, .26, 1)).applyMatrix4(deck.matrixWorld);
        solveTwoBoneIk({ root: hip, mid: knee, end: ankle, target: this.target, pole: this.pole,
          solveSpace: body, weight: solve, tolerance: .002 });
        this.rotation.setFromAxisAngle(X, 2.1).slerp(sole, plant);
        this.rotation.premultiply(deck.getWorldQuaternion(this.turn)).premultiply(knee.getWorldQuaternion(this.frame).invert());
        ankle.quaternion.slerp(this.rotation.normalize(), solve);
      }
    }
    if (m.carry > 0) this.applyCarry(m, body);
    else rider.updateWorldMatrix(true, true);
  }

  /** Match the glove to a deck-local frame after the elbow solve. Strip
   * the wrist's rest mount and the common non-uniform body scale first. */
  private orientGlove(end: THREE.Object3D, grip: THREE.Object3D, weight: number): void {
    this.parentFromDeck.copy(end.matrixWorld).invert().multiply(grip.matrixWorld);
    this.parentFromDeck.decompose(this.offset, this.turn, this.target);
    this.parentFromDeck.copy(end.parent!.matrixWorld).invert().multiply(this.deck.matrixWorld);
    this.parentFromDeck.decompose(this.offset, this.rotation, this.target);
    this.rotation.multiply(this.frame).multiply(this.turn.invert());
    end.quaternion.slerp(this.rotation.normalize(), weight);
  }

  /** Sweep the rail out past the right knee before lifting it to the ribs.
   * Reverse the sweep over the incoming paddle or actual dry stance. */
  private applyCarry(m: PaddleboardMotion, body: THREE.Object3D): void {
    const w = m.carry, rider = this.hips.parent!, deck = this.deck;
    const rise = m.rise, tuck = 1 - Math.abs(rise);
    if (!m.landing) {
      rider.updateWorldMatrix(true, false);
      this.parentFromDeck.copy(rider.matrixWorld).invert().multiply(deck.matrixWorld);
      this.parentFromDeck.decompose(this.offset, this.rotation, this.target);
      this.rotation.normalize();
      this.localHip.set(0, 1.08 + .07 * rise, -.03).applyMatrix4(this.parentFromDeck);
      rider.position.add(this.offset.copy(this.localHip).sub(this.hips.position)
        .multiply(rider.scale).applyQuaternion(rider.quaternion).multiplyScalar(w));
    }
    const turn = (node: THREE.Object3D, x = 0, y = 0, z = 0) => {
      this.turn.setFromEuler(this.angles.set(x, y, z));
      if (node === this.hips) this.turn.premultiply(this.rotation);
      node.quaternion.slerp(this.turn, w);
    };
    if (!m.landing) turn(this.hips, .17, .10, .08);
    turn(this.torso);
    turn(this.spine, -.07, -.12);
    turn(this.chest, .04 * tuck, -.08, .06);
    turn(this.neck, -.09);
    turn(this.head, -.16 * rise, .1, -.12);
    for (const { sign, hip, knee, ankle, clavicle, root, mid, end } of this.limbs) {
      const free = sign > 0;
      if (!m.landing) {
        // Reach down with the leading leg as the feet approach the bank.
        const reach = smoothstep(-rise, .35, 1);
        turn(hip, free ? -.95 - .54 * tuck + .55 * reach : -.12 + .15 * rise, 0, sign * .16);
        turn(knee, free ? 1.08 + .47 * tuck - .83 * reach : 1.36 + .34 * rise);
        turn(ankle, -.22 + .14 * rise + .35 * reach, -.14 * sign);
      }
      turn(clavicle);
      turn(root, free ? -.6 - .36 * rise : -.45, 0, free ? 1.16 + .35 * rise : -.37);
      turn(mid, free ? -.52 : -1.2);
      turn(end, -.12, 0, -.14 * sign);
    }

    const side = smoothstep(w, 0, .7), lift = smoothstep(w, .15, 1), lower = m.grindLowering;
    this.target.set(-.535 * side - .18 * Math.sin(w * Math.PI) - .08 * lower, (1.27 + .08 * rise - .3 * lower) * lift, .02 * w)
      .applyMatrix4(deck.matrixWorld);
    deck.position.copy(deck.parent!.worldToLocal(this.target));
    deck.quaternion.multiply(this.turn.setFromAxisAngle(X, (-.23 - .1 * rise) * w))
      .multiply(this.turn.setFromAxisAngle(Z, (-1.45 + .24 * lower) * w));
    deck.updateWorldMatrix(true, false);
    const { root, mid, end, grip } = this.limbs[1];
    // Catch the upper rail between the thumb and fingers. The grip socket
    // is on the back of the glove, so solving it to the wood buries the palm.
    const { settings, gripTop } = deck.userData;
    const rail = settings.deckHalfWidth * settings.overallScale;
    const rim = gripTop + settings.overallScale * evaluateSkateboardSurfaceHeight(settings, settings.deckHalfWidth, 0);
    // The thumb web is .133 along the glove and .019 into the palm.
    const span = end.scale.y / deck.scale.x;
    const depth = end.scale.z / deck.scale.y;
    const seat = rim - .5 * settings.deckThickness * settings.overallScale - .019 * depth;
    const reach = m.railReach;
    const liftHand = 1 - smoothstep(w, .14, .47);
    this.target.set(-rail - .133 * span - .105 * Math.sin(Math.PI * w), seat + .36 * liftHand, .12 + .18 * (1 - w))
      .applyMatrix4(deck.matrixWorld);
    this.pole.set(-rail - .34, -.24, -.46).applyMatrix4(deck.matrixWorld);
    solveTwoBoneIk({ root, mid, end, target: this.target, pole: this.pole,
      solveSpace: body, weight: reach, tolerance: .002 });
    // Aim along the exposed edge as it comes up to meet the hand. The
    // actual reach varies over the jump and reverses on the way back down.
    deck.worldToLocal(end.getWorldPosition(this.target));
    const angle = Math.atan2(Math.max(0, -rail - this.target.x) / span, Math.max(0, this.target.y - seat) / depth);
    const roll = smoothstep(w, .17, .47);
    this.frame.copy(RIGHT_PALM).slerp(this.turn.setFromAxisAngle(Z, angle - .05).multiply(FINGERS_DOWN), roll);
    this.orientGlove(end, grip, m.landing ? roll : Math.max(m.openPalm, reach));
    rider.updateWorldMatrix(true, true);
  }
}
