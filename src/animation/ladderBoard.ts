import * as THREE from 'three';
import type { LadderGrip } from '../ladder';
import { skateShoeLift } from '../skateAnimation';
import type { SkateboardSettingsValue } from '../skateboard/settings';
import type { PlayerAnimationRig } from './bridge';
import { solveTwoBoneIk } from './ik';
import type { LadderLeap } from './ladderLeap';

const { smoothstep } = THREE.MathUtils;
const up = new THREE.Vector3(0, 1, 0);
const hips = new THREE.Vector3(), axis = new THREE.Vector3(), across = new THREE.Vector3();
const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3();
const centre = new THREE.Vector3(), goal = new THREE.Vector3(), pole = new THREE.Vector3();
const basis = new THREE.Matrix4(), rotation = new THREE.Quaternion(), inverse = new THREE.Quaternion();
const sole = new THREE.Quaternion();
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

/** A small tuck over the travelling rail of the board. Leave the rung
 * contacts and the ride's fitted soles untouched at either end. */
function tuck(rig: PlayerAnimationRig, board: THREE.Object3D, lift: number): void {
  board.updateWorldMatrix(true, false);
  for (const side of ['Left', 'Right']) {
    const root = rig.jointsById.get('hip' + side)?.node;
    const mid = rig.jointsById.get('knee' + side)?.node;
    const end = rig.jointsById.get('ankle' + side)?.node;
    if (!root || !mid || !end || !root.parent) continue;
    mid.getWorldPosition(pole);
    end.getWorldPosition(goal).y += lift;
    // A jump can reverse the swing with the deck still under one shoe.
    // Clear the curved grip along its actual normal even on that short arc.
    if (y.y > .55) {
      const shoe = end.getObjectByName('sole-' + side.toLowerCase()) as THREE.Mesh | undefined;
      if (shoe) {
        const rise = skateShoeLift(shoe, board.matrixWorld, board.userData.settings, .004);
        goal.addScaledVector(y, THREE.MathUtils.clamp(rise - y.y * lift, 0, .28));
      }
    }
    // Counter-turn the ankle through the bend so the toe doesn't kick down.
    sole.copy(root.quaternion).multiply(mid.quaternion).multiply(end.quaternion);
    solveTwoBoneIk({ root, mid, end, target: goal, pole, solveSpace: root.parent, chainOnly: true });
    end.quaternion.copy(inverse.copy(root.quaternion).multiply(mid.quaternion).invert().multiply(sole));
  }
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
  private readonly sweep = new THREE.Vector3();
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

  place(grip: LadderGrip | null, grounded: boolean, dt: number, feet: THREE.Vector3, rig: PlayerAnimationRig,
    board: THREE.Object3D, forward: THREE.Vector3, deckYaw: number): void {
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
      this.sweep.set(1, 0, 0).applyQuaternion(grip ? this.turn : this.release);
      this.sweep.y = 0;
      this.sweep.normalize();
      if (Math.abs(this.sweep.dot(out)) < .22) this.sweep.copy(right).multiplyScalar(this.side);
      else if (this.sweep.dot(out) < 0) this.sweep.negate();
      this.sweep.multiplyScalar(.65).addScaledVector(out, .39).setLength(.79);
      this.grip = grip;
    }
    const u = Math.min(1, this.elapsed / this.seconds);
    this.elapsed += dt;
    let lift = 0;
    if (grip) {
      // Work in an orthonormal basis from the final posed spine. The
      // shoulders lead through a twist, even on the moving rigging.
      pelvis.getWorldPosition(hips);
      axis.copy(neck.getWorldPosition(centre)).sub(hips).normalize();
      y.setFromMatrixColumn(chest.matrixWorld, 2);
      across.crossVectors(axis, y).normalize();
      y.crossVectors(across, axis);
      const rebound = smoothstep(grip.age, .26, .36) - smoothstep(grip.age, .36, .49);
      centre.lerp(hips, .65).addScaledVector(y, -.278).addScaledVector(axis, .03 * rebound);
      // As he coils and looks along the next jump, let the high truck
      // tip out past the shoulder, clear of the turning head.
      const lean = this.side * (diagonal + .055 * rebound + .10 * (this.crossing ? 1 : smoothstep(grip.charge, .18, .87)));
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
      const swing = grip ? u : 1 - u;
      const weight = smoothstep(swing, .24, .94);
      const arc = (smoothstep(swing, 0, .37) - smoothstep(swing, .56, 1)) * this.span;
      centre.lerp(goal.copy(this.from).add(feet), grip ? 1 - weight : weight).addScaledVector(this.sweep, arc);
      // Unbank before changing heading so a short sweep around the belt
      // can't become a spin. Consume the remaining yaw to the live target.
      const angle = grip ? smoothstep(swing, .2, .95) : 1 - smoothstep(swing, .2, .95);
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
      // Bank around the hips with the grip facing in. A direct turn to
      // the diagonal carry would swing the high truck through his thigh.
      y.lerp(this.fromNormal, 1 - angle).normalize();
      const bank = (smoothstep(swing, .22, .5) - smoothstep(swing, .67, .99)) * this.span;
      if (bank > 0) y.lerp(pelvis.getWorldPosition(hips).sub(centre).normalize(), .84 * bank).normalize();
      rotation.copy(this.turn).premultiply(inverse.setFromUnitVectors(up, y));
      if (interrupted) {
        rotation.multiply(trick);
        // The flip and the swing can add in the same direction. Carry
        // the excess through the last few ticks as the feet gather.
        rotation.copy(inverse.copy(this.drawnQ).normalize().rotateTowards(rotation, 12 * Math.PI * dt));
        y.copy(up).applyQuaternion(rotation);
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
        centre.y = Math.max(centre.y, feet.y + bottom * smoothstep(swing, 0, .18));
      }
      lift = (smoothstep(swing, 0, .18) - smoothstep(swing, .25, .56)) * this.span * (grip ? .135 : .16);
      if (!grip) lift += .30 * (1 - this.span) * (smoothstep(u, 0, .2) - smoothstep(u, .34, .83));
    }
    // Undo the stretched rider frame *before* rotating the deck. The
    // artwork, trucks and wheels keep their authored proportions.
    mount.scale.set(1, 1, 1).divide(rig.root.scale);
    board.scale.setScalar(1);
    board.position.copy(centre).addScaledVector(y.copy(up).applyQuaternion(rotation), -top);
    mount.worldToLocal(board.position);
    board.quaternion.copy(mount.getWorldQuaternion(inverse).invert().multiply(rotation)).normalize();
    if (lift > 0) tuck(rig, board, lift);
  }
}
