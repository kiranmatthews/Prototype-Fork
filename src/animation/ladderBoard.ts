import * as THREE from 'three';
import type { CartoonGloveRig } from '../character/cartoonGlove';
import type { LadderGrip } from '../ladder';
import { LadderBoardContacts } from './ladderBoardContacts';
import type { SkateboardSettingsValue } from '../skateboard/settings';
import type { PlayerAnimationRig } from './bridge';
import { characterElasticityAmplitudes } from './elasticity';
import { pulse } from './ladderTraverse';
import type { LadderLeap } from './ladderLeap';

const { smoothstep } = THREE.MathUtils;
const up = new THREE.Vector3(0, 1, 0);
const hips = new THREE.Vector3(), axis = new THREE.Vector3(), across = new THREE.Vector3();
const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3();
const centre = new THREE.Vector3(), goal = new THREE.Vector3();
const basis = new THREE.Matrix4(), rotation = new THREE.Quaternion(), inverse = new THREE.Quaternion();
const path = new THREE.Vector3();
const trick = new THREE.Quaternion(), neutral = new THREE.Quaternion();
const diagonal = .91;

// The skater's shoulders and hips are stretched independently. Compose
// rotations directly so scale above the belt cannot skew the turn.
function facing(node: THREE.Object3D, out: THREE.Quaternion): THREE.Quaternion {
  out.copy(node.quaternion);
  for (let p = node.parent; p; p = p.parent) out.premultiply(p.quaternion);
  return out.normalize();
}

/** The board and the rider must finish the release together. The landing
 * gets an extra beat for the hop from planted feet into the riding stance. */
export const ladderBoardRelease = (grounded: boolean) => grounded ? .34 : .29;

function carryFrame(pelvis: THREE.Object3D, chest: THREE.Object3D, neck: THREE.Object3D, grip: LadderGrip): number {
  // Work in an orthonormal basis from the final posed spine. The
  // shoulders lead through a twist, even on the moving rigging.
  pelvis.getWorldPosition(hips);
  axis.copy(neck.getWorldPosition(centre)).sub(hips).normalize();
  y.setFromMatrixColumn(chest.matrixWorld, 2);
  across.crossVectors(axis, y).normalize();
  y.crossVectors(across, axis);
  const rebound = smoothstep(grip.age, .26, .36) - smoothstep(grip.age, .36, .49);
  // When folding over the lip, swing the low truck clear of the seat.
  const fold = smoothstep(grip.pull, .112, .40) * smoothstep(-y.y, .34, .523);
  const lift = fold * (.093 + .079 * smoothstep(-y.y, .62, .822));
  centre.lerp(hips, .65).addScaledVector(y, -.278 - lift).addScaledVector(axis, .03 * rebound);
  axis.addScaledVector(y, .279 * fold).normalize();
  y.crossVectors(across, axis);
  return rebound;
}

const profile = characterElasticityAmplitudes('ladder');

// A rolling remount is a small hop. Work in the rider's own frame so
// the trucks and the controller continue to track the actual floor.
function hop(rig: PlayerAnimationRig, t: number, span: number): void {
  const rider = rig.jointsById.get('root')?.node;
  if (!rider?.parent) return;
  const compress = pulse(t, 0, .114, .255);
  const spring = pulse(t, .113, .454, .686);
  const hit = pulse(t, .578, .719, .864);
  const bounce = pulse(t, .741, .827, .907);
  const rise = -.05 * compress + .165 * spring - .104 * hit + .022 * bounce;
  const fold = profile[0] * (1.27 * compress - .62 * spring + 1.83 * hit - .42 * bounce) * span;
  rider.getWorldPosition(path).y += rise * span;
  rider.position.copy(rider.parent.worldToLocal(path));
  rig.jointsById.get('spine')?.node.rotateX(fold);
  rig.jointsById.get('head')?.node.rotateX(-fold * .72);
  rider.updateWorldMatrix(true, true);
}

/** A single physical deck, measured at its grip centre. The visible pose
 * before a catch can be from another animation system, or even a partially
 * completed release. Begin each swing at that exact transform. */
export class LadderBoard {
  crossing: LadderLeap | null = null;
  private leavingLeap = false;
  private grip: LadderGrip | null = null;
  private elapsed = 0;
  private seconds = 0;
  private readonly from = new THREE.Vector3();
  private readonly fromNormal = new THREE.Vector3();
  private readonly away = new THREE.Vector3();
  private readonly trail = new THREE.Vector3();
  private readonly contacts = new LadderBoardContacts();
  private hand = 1;
  private readonly turn = new THREE.Quaternion();
  private readonly release = new THREE.Quaternion();
  private angleWeight = 0;
  private readonly belt = new THREE.Quaternion();
  private beltWeight = 1;
  private nose = 1;
  private side = 1;
  private span = 1;

  constructor(private readonly drawnAt: THREE.Vector3, private readonly drawnQ: THREE.Quaternion) {}

  get active(): boolean { return !!this.grip || this.elapsed < this.seconds; }
  get clearingSoles(): boolean { return !!this.grip && this.elapsed < .08; }

  /** A sideways leap can catch the next ladder mid-turn. Start at the
   * actual riding pose, after its last contact and stance corrections. */
  takeTurn(hips: THREE.Object3D): void {
    facing(hips, this.belt);
    this.beltWeight = 0;
  }

  /** Turn the belt only once in the world. Blending the moving riding
   * frame, root and hip yaw separately can add up to a full revolution.
   * Approach the live target from the last heading, even across ±pi. */
  turnTo(hips: THREE.Object3D, weight: number): void {
    if (this.beltWeight >= 1) return;
    this.belt.slerp(facing(hips, rotation), Math.max(0, (weight - this.beltWeight) / (1 - this.beltWeight)));
    this.beltWeight = weight;
  }

  seatTurn(hips: THREE.Object3D): void {
    if (this.beltWeight < 1 && hips.parent)
      hips.quaternion.copy(facing(hips.parent, inverse).invert().multiply(this.belt));
  }

  reset(): void {
    this.crossing = null;
    this.leavingLeap = false;
    this.grip = null;
    this.elapsed = this.seconds = 0;
    this.beltWeight = 1;
  }

  /** The mounting frame turns on takeoff and catch. Interpolating the
   * deck's local translation under that turn can swing it straight
   * through his ribs. Seat it against the actual interpolated spine. */
  seatCarry(board: THREE.Object3D, rig: PlayerAnimationRig): void {
    if (!this.grip || this.elapsed < this.seconds || !board.parent) return;
    const joints = rig.jointsById;
    const pelvis = joints.get('hips')?.node, chest = joints.get('chest')?.node, neck = joints.get('neck')?.node;
    if (!pelvis || !chest || !neck) return;
    carryFrame(pelvis, chest, neck, this.grip);
    const settings: SkateboardSettingsValue = board.userData.settings;
    board.position.copy(centre).addScaledVector(y, -settings.boardToGroundDistance * settings.overallScale);
    board.parent.worldToLocal(board.position);
  }

  place(grip: LadderGrip | null, grounded: boolean, dt: number, feet: THREE.Vector3, rig: PlayerAnimationRig,
    board: THREE.Object3D, forward: THREE.Vector3, deckYaw: number,
    left: CartoonGloveRig | null, rightHand: CartoonGloveRig | null): void {
    const mount = board.parent, joints = rig.jointsById;
    const pelvis = joints.get('hips')?.node, chest = joints.get('chest')?.node, neck = joints.get('neck')?.node;
    if (!mount || !pelvis || !chest || !neck) return;
    const settings: SkateboardSettingsValue = board.userData.settings;
    const scale = settings.overallScale, top = settings.boardToGroundDistance * scale;
    // Keep the same shoulder and leading truck through an aerial transfer.
    // A second grab closes the hands without stowing the deck a second time.
    if (this.crossing) grip = this.grip;
    if (grip) {
      this.leavingLeap = !!this.crossing;
      if (this.grip) this.grip = grip;
    }
    if (grip !== this.grip) {
      const hold = grip ?? this.grip!;
      const { out, right } = hold.ladder;
      this.turn.copy(this.drawnQ).normalize();
      this.fromNormal.copy(up).applyQuaternion(this.turn);
      this.from.copy(this.drawnAt).addScaledVector(this.fromNormal, top);
      this.contacts.begin(rig, hold.ladder, feet, this.from, this.turn);
      this.turn.premultiply(inverse.setFromUnitVectors(this.fromNormal, up));
      this.angleWeight = this.elapsed = 0;
      this.seconds = grip ? .36 : ladderBoardRelease(grounded);
      this.span = smoothstep(grip ? 1.22 - this.from.y : this.from.y - top, .02, .92);
      // Take the short way out from under the trucks, towards open air.
      if (grip) {
        this.side = hold.catchSide;
        // Select the leading truck in the final climbing frame, before
        // the rider starts to turn. Either end can be over a shoulder.
        goal.copy(out).multiplyScalar(Math.cos(diagonal)).addScaledVector(right, -this.side * Math.sin(diagonal));
        this.nose = z.set(0, 0, 1).applyQuaternion(this.turn).dot(goal) < 0 ? -1 : 1;
      } else {
        // He turns as he leaves the last rung. Aim the sweep across
        // his new heading from the first tick, even in a reversal.
        this.release.setFromAxisAngle(up, Math.atan2(forward.x, forward.z) + deckYaw);
      }
      this.hand = -this.side;
      this.trail.copy(right).multiplyScalar(this.hand);
      this.away.copy(out);
      this.grip = grip;
    }
    const time = this.elapsed / this.seconds;
    const u = Math.max(Math.min(1, time), grip ? Math.min(1, grip.spin * 2.155) : 0);
    this.elapsed += dt;
    if (grip) {
      const rebound = carryFrame(pelvis, chest, neck, grip);
      // Tip the high truck out past the head as he coils. Slide it
      // further around the shoulder as the ribs bank across the gap.
      const stow = this.crossing ? .10 + .32 * smoothstep(Math.abs(axis.dot(grip.ladder.right)), .11, .48)
        : .10 * smoothstep(grip.charge, .18, .87);
      const lean = this.side * (diagonal + .055 * rebound + stow);
      z.copy(axis).multiplyScalar(Math.cos(lean)).addScaledVector(across, Math.sin(lean));
      x.crossVectors(y, z);
      rotation.setFromRotationMatrix(basis.makeBasis(x, y, z));
      if (this.nose < 0) rotation.multiply(inverse.setFromAxisAngle(up, Math.PI));
    } else {
      // Use this frame's actual mounted solution including a change of
      // direction during the jump. No second ride or landing to invent.
      board.getWorldQuaternion(rotation);
      board.getWorldPosition(centre).addScaledVector(y.copy(up).applyQuaternion(rotation), top);
    }
    if (u < 1) {
      if (!grip && grounded) hop(rig, u, this.span);
      const swing = grip ? u : 1 - u;
      const weight = grip ? smoothstep(swing, .087, .796) : 1 - smoothstep(u, .166, .744);
      const arc = this.span * (grip
        ? smoothstep(u, 0, .37) - smoothstep(u, .45, .907)
        : smoothstep(u, .092, .481) - smoothstep(u, .491, .755));
      centre.lerp(goal.copy(this.from).add(feet), grip ? 1 - weight : weight)
        .addScaledVector(this.away, .414 * arc).addScaledVector(this.trail, .222 * arc);
      if (grip) {
        centre.addScaledVector(this.away, this.span * .178 * pulse(swing, .091, .26, .459) * (1 - .54 * smoothstep(grip.spin, 0, .094)));
        centre.y += this.span * (.177 * pulse(swing, .145, .425, .65) + .066 * pulse(swing, .61, .785, .947));
      } else {
        const clear = this.span * pulse(u, .273, .511, .742);
        const headOn = Math.abs(z.set(0, 0, 1).applyQuaternion(this.release).dot(this.away));
        centre.addScaledVector(this.trail, .28 * clear * headOn).addScaledVector(this.away, .127 * clear * (1 - headOn));
      }
      const angle = grip ? smoothstep(swing, .092, .54) : smoothstep(u, .098, .892);
      // A trick can interrupt the reach. Sweep toward the riding plane
      // and layer its roll in deck space. Flattening an upside-down board
      // to find its heading would reverse the bank halfway through a flip.
      const interrupted = !grip && this.leavingLeap;
      if (interrupted) {
        trick.copy(this.release).invert().multiply(rotation).slerp(neutral, 1 - smoothstep(u, .06, .33));
        rotation.copy(this.release);
      }
      y.copy(up).applyQuaternion(rotation);
      rotation.premultiply(inverse.setFromUnitVectors(y, up));
      if (!grip) rotation.slerp(this.release, 1 - smoothstep(u, .28, .75));
      this.turn.slerp(rotation, this.angleWeight >= 1 ? 1 : (angle - this.angleWeight) / (1 - this.angleWeight));
      this.angleWeight = angle;
      // Bank once the near rail has cleared the heels. The lead
      // truck travels upward and into the open glove at the belt.
      const bank = grip ? smoothstep(swing, .123, .512) : smoothstep(u, .272, .823);
      y.lerp(this.fromNormal, 1 - bank).normalize();
      const lean = grip ? (1 - smoothstep(grip.spin, .018, .223)) * this.span * (smoothstep(swing, .203, .518) - smoothstep(swing, .49, .81)) : 0;
      y.lerp(path.copy(this.away).negate(), lean).normalize();
      const pop = this.span * (grip ? .341 : .013) * pulse(swing, 0, .154, .348);
      z.set(0, 0, this.nose).applyQuaternion(this.turn);
      y.addScaledVector(z, -pop).normalize();
      rotation.copy(this.turn).premultiply(inverse.setFromUnitVectors(up, y));
      // The flip and the swing can add in the same direction. Carry
      // the excess through the last few ticks as the feet gather.
      if (interrupted) rotation.multiply(trick);
      const maxTurn = interrupted ? 12 * Math.PI : 31;
      rotation.copy(inverse.copy(this.drawnQ).normalize().rotateTowards(rotation, maxTurn * dt));
      y.copy(up).applyQuaternion(rotation);
      // A turn begun mid-transfer can bring the ribs back across the
      // deck. Keep its grip surface clear of the belt as it tips up.
      if (grip?.spin && this.span > .5) {
        const clearance = .251 + .329 * Math.max(0, y.y);
        const gap = path.subVectors(hips, centre).dot(y);
        centre.addScaledVector(y, -THREE.MathUtils.clamp(clearance - gap, 0, .106)
          * smoothstep(grip.spin, 0, .066));
      }
      // Tip it up only once clear of the shoes. Keep the low end and both
      // sets of wheels above the floor throughout the turn.
      if (grip ? !grip.airborneCatch : grounded) {
        x.set(1, 0, 0).applyQuaternion(rotation);
        z.set(0, 0, 1).applyQuaternion(rotation);
        const end = z.y < 0 ? settings.deckNoseLength : settings.deckTailLength;
        const truck = z.y < 0 ? settings.frontTruckLocalZ : -settings.rearTruckLocalZ;
        const width = Math.abs(x.y) * settings.deckHalfWidth * scale;
        const bottom = width + Math.max(Math.abs(z.y) * end * scale + settings.deckThickness * scale,
          Math.abs(z.y) * (truck + settings.wheelRadius) * scale + top * y.y);
        centre.y = Math.max(centre.y, feet.y + bottom);
      }
      if (grip?.airborneCatch || grip?.entry === 'floor') {
        // A head-on ollie may leave the leading truck just inside the
        // next rung. Check the entire board against the moving face.
        const { ladder } = grip;
        x.set(1, 0, 0).applyQuaternion(rotation);
        z.set(0, 0, 1).applyQuaternion(rotation);
        const width = Math.abs(x.dot(ladder.out)) * settings.deckHalfWidth * scale;
        const end = z.dot(ladder.out) < 0 ? settings.deckNoseLength : settings.deckTailLength;
        const depth = Math.abs(z.dot(ladder.out)) * end * scale;
        const extent = width + depth + Math.max(0, y.dot(ladder.out)) * top;
        const face = ladder.at(centre.y - ladder.anchor.y + ladder.len, goal);
        const room = path.subVectors(centre, face).dot(ladder.out);
        centre.addScaledVector(ladder.out, Math.max(0, extent + .08 - room));
      }
    }
    // Undo the stretched rider frame *before* rotating the deck. The
    // artwork, trucks and wheels keep their authored proportions.
    mount.scale.set(1, 1, 1).divide(rig.root.scale);
    board.scale.setScalar(1);
    board.position.copy(centre).addScaledVector(y.copy(up).applyQuaternion(rotation), -top);
    mount.worldToLocal(board.position);
    board.quaternion.copy(mount.getWorldQuaternion(inverse).invert().multiply(rotation)).normalize();
    if (!this.crossing) {
      board.updateWorldMatrix(true, false);
      if (this.span > .5)
        this.contacts.guide(rig, board, grip, this.hand < 0 ? left : rightHand, time, this.hand, this.nose, !grounded);
      if (u < 1) this.contacts.kick(rig, board, grip, feet, u, this.nose, this.span, grounded);
    }
  }
}
