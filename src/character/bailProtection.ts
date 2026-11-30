import { MathUtils, Vector3, type Object3D } from 'three';
import { sampleBailJointTorque } from './bailContactPose';

import { bailSurfaceHeight, type BailSurface as Support } from './bailSurface';
import type { BailResponse } from './bailResponse';

const { clamp, smoothstep } = MathUtils;
const horizon = .16; // seconds of travel to consider when placing a foot
const shoulders = [2, 5] as const;
const hips = [8, 11] as const;

/** Position feedback for the free limbs of an intact, falling rider. The
 * previous completed pose supplies the measurements. All targets are relative
 * to real support and drive the existing compliant springs. */
export class BailProtection {
  readonly drive = new Float64Array(14 * 3);
  private steppingHip = -1;
  private readonly hips = new Vector3();
  private readonly chest = new Vector3();
  private readonly footA = new Vector3();
  private readonly footB = new Vector3();
  private readonly support = new Vector3();
  private readonly imbalance = new Vector3();
  private readonly drift = new Vector3();
  private readonly side = new Vector3();
  private readonly target = new Vector3();
  private readonly root = new Vector3();
  private readonly mid = new Vector3();
  private readonly end = new Vector3();
  private readonly error = new Vector3();
  readonly upperBodyDrive = new Float64Array(14 * 3);
  armPriority = 0;

  reset(): void {
    this.drive.fill(0);
    this.steppingHip = -1;
  }

  /** Observe the finished fixed-step pose. Seating is the world-Y offset
   * applied after measuring these joints. The collision root owns clearance. */
  observe(joints: readonly (Object3D | null)[], position: Vector3, floor: Support, seating: number,
    travel: Vector3, spin: Vector3, grounded: boolean, traction: boolean): void {
    const normal = floor.normal;
    const clearance = grounded ? 0 : (position.y - floor.y) * normal.y;
    const shoulderA = joints[2], shoulderB = joints[5], hipA = joints[8], hipB = joints[11];
    const ankleA = joints[10], ankleB = joints[13];
    const closing = -travel.dot(normal);
    if (!shoulderA || !shoulderB || !hipA || !hipB || !ankleA || !ankleB ||
      clearance < -.05 || (!grounded && (closing <= 0 || clearance > Math.min(2, .24 * closing)))) {
      this.reset();
      return;
    }
    this.drive.fill(0);
    this.hips.setFromMatrixPosition(hipA.matrixWorld).lerp(this.mid.setFromMatrixPosition(hipB.matrixWorld), .5);
    this.chest.setFromMatrixPosition(shoulderA.matrixWorld);
    this.side.setFromMatrixPosition(shoulderB.matrixWorld).sub(this.chest);
    this.chest.addScaledVector(this.side, .5).sub(this.hips);
    const torsoLength = Math.max(.1, this.chest.length());
    const upright = this.chest.dot(normal) / torsoLength;
    this.footA.setFromMatrixPosition(ankleA.matrixWorld);
    this.footB.setFromMatrixPosition(ankleB.matrixWorld);
    const plane = position.dot(normal) + (floor.y - position.y - seating) * normal.y;
    const footAllowance = torsoLength * .5;
    const onA = Math.abs(this.footA.dot(normal) - plane) < footAllowance;
    const onB = Math.abs(this.footB.dot(normal) - plane) < footAllowance;

    // Project the moving upper-body mass onto the ankle support segment.
    // A lifted foot cannot broaden the stance. Angular motion about the hips
    // predicts a tip even when the rider has almost no translational speed.
    this.drift.crossVectors(spin, this.chest).multiplyScalar(.55).add(travel)
      .projectOnPlane(normal).multiplyScalar(horizon).clampLength(0, torsoLength);
    this.imbalance.copy(this.hips).addScaledVector(this.chest, .4).add(this.drift).sub(this.footA).projectOnPlane(normal);
    this.support.subVectors(this.footB, this.footA).projectOnPlane(normal);
    const along = onA === onB ? clamp(this.imbalance.dot(this.support) / Math.max(1e-6, this.support.lengthSq()), 0, 1)
      : onB ? 1 : 0;
    this.imbalance.addScaledVector(this.support, -along);
    const offset = this.imbalance.length();
    const step = grounded && traction && (onA || onB)
      ? smoothstep(offset / torsoLength, .12, .65) * smoothstep(upright, .4, .84) : 0;
    if (step > .02) {
      if (onA !== onB) this.steppingHip = onA ? 11 : 8;
      else if (this.steppingHip < 0) this.steppingHip = this.imbalance.dot(this.support) >= 0 ? 11 : 8;
      // Keep the target under the predicted body on the swing hip's side.
      // The error shrinks as that foot reaches it.
      this.target.setFromMatrixPosition(joints[this.steppingHip]!.matrixWorld).addScaledVector(this.chest, .4).add(this.drift);
      if (this.placeOnSupport(floor, plane, seating, .28 * torsoLength)) this.reach(joints, this.steppingHip, step);
    } else this.steppingHip = -1;

    const near = grounded ? 1 : 1 - smoothstep(Math.max(0, clearance) / closing, .06, .24);
    const moving = smoothstep(Math.max(closing, spin.length() * torsoLength, this.drift.length() / horizon), .25, 2);
    const brace = near * moving * (1 - smoothstep(upright, .15, .87));
    if (brace <= .02) return;
    this.side.normalize();
    this.imbalance.multiplyScalar(1 / Math.max(offset, .05));
    const bias = clamp(this.side.dot(this.imbalance) - this.side.dot(normal), -1, 1);
    for (const shoulder of shoulders) {
      const sign = shoulder === 2 ? -1 : 1;
      const weight = brace * (1 + Math.min(0, sign * bias));
      if (weight <= .02) continue;
      this.target.setFromMatrixPosition(joints[shoulder]!.matrixWorld)
        .addScaledVector(this.imbalance, .65 * torsoLength).addScaledVector(this.side, sign * .2 * torsoLength);
      if (this.placeOnSupport(floor, plane, seating, .08 * torsoLength)) this.reach(joints, shoulder, weight);
    }
  }

  /** A tangent plane can extend past a ledge. Confirm the proposed palm or
   * sole on the same collision surface, including a curved bank or live lid. */
  private placeOnSupport(floor: Support, plane: number, seating: number, lift: number): boolean {
    this.target.addScaledVector(floor.normal, plane - this.target.dot(floor.normal));
    const expectedY = this.target.y + seating;
    const surfaceY = bailSurfaceHeight(floor, this.target.x, expectedY, this.target.z);
    if (!Number.isFinite(surfaceY)) return false;
    this.target.y = surfaceY - seating;
    this.target.addScaledVector(floor.normal, lift);
    return true;
  }

  clearUpperBody(): void {
    this.upperBodyDrive.fill(0);
    this.armPriority = 0;
  }

  /** Use a reachable solid face for the palms. In a long tumble, or when
   * competing faces leave no clear brace, cover the head with the forearms. */
  protectUpperBody(joints: readonly (Object3D | null)[], response: BailResponse, seating: number): void {
    this.clearUpperBody();
    const head = joints[1], left = joints[2], right = joints[5];
    if (!head || !left || !right) return;
    const wall = response.wall;
    const brace = wall ? 1 - smoothstep(response.wallTime, .03, .26) : 0;
    const guard = response.guard;
    if (Math.max(guard, brace) < .015) return;
    this.side.setFromMatrixPosition(right.matrixWorld).sub(this.mid.setFromMatrixPosition(left.matrixWorld)).normalize();
    for (const shoulder of shoulders) {
      const arm = joints[shoulder], elbow = joints[shoulder + 1], wrist = joints[shoulder + 2];
      if (!arm || !elbow || !wrist) continue;
      const sign = shoulder === 2 ? -1 : 1;
      this.root.setFromMatrixPosition(arm.matrixWorld);
      this.mid.setFromMatrixPosition(elbow.matrixWorld);
      this.end.setFromMatrixPosition(wrist.matrixWorld);
      const length = this.root.distanceTo(this.mid) + this.mid.distanceTo(this.end);
      this.chest.setFromMatrixPosition(head.matrixWorld).addScaledVector(this.side, sign * length * .32);
      let reach = 0;
      if (wall && brace > 0) {
        this.target.copy(this.root).addScaledVector(this.side, sign * length * .18);
        this.target.y += seating;
        wall.clampPoint(this.target, this.target);
        if (response.wallNormal.x) this.target.x = response.wallNormal.x > 0 ? wall.max.x : wall.min.x;
        else this.target.z = response.wallNormal.z > 0 ? wall.max.z : wall.min.z;
        this.target.y -= seating;
        reach = brace * (1 - smoothstep(this.root.distanceTo(this.target) / Math.max(.01, length), .85, 1.55));
      }
      this.target.lerp(this.chest, guard / Math.max(.001, guard + reach));
      const weight = Math.max(reach, guard);
      this.armPriority = Math.max(this.armPriority, weight);
      if (weight > .015) this.reach(joints, shoulder, weight, this.upperBodyDrive);
    }
    // A compact spine, a tucked chin and drawn knees protect the rider while
    // falling. They open again as an identifiable landing takes priority.
    this.upperBodyDrive[0] = .56 * guard;
    this.upperBodyDrive[3] = .42 * guard;
    for (const hip of hips) {
      this.upperBodyDrive[hip * 3] = -.65 * guard;
      this.upperBodyDrive[(hip + 1) * 3] = .95 * guard;
    }
  }

  private reach(joints: readonly (Object3D | null)[], first: number, weight: number, out = this.drive): void {
    const base = joints[first], hinge = joints[first + 1], tip = joints[first + 2];
    if (!base || !hinge || !tip || weight <= 0) return;
    this.root.setFromMatrixPosition(base.matrixWorld);
    this.mid.setFromMatrixPosition(hinge.matrixWorld);
    this.end.setFromMatrixPosition(tip.matrixWorld);
    const length = this.mid.distanceTo(this.root) + this.end.distanceTo(this.mid);
    if (length < .01) return;
    // A small bend leaves room to absorb contact. Map endpoint error back
    // into the two live joints in their own (possibly scaled) parent frames.
    this.error.subVectors(this.target, this.root).clampLength(0, length * .94)
      .add(this.root).sub(this.end).multiplyScalar(5 * weight / (length * length));
    sampleBailJointTorque(base, this.end, this.error, out, first * 3);
    sampleBailJointTorque(hinge, this.end, this.error, out, (first + 1) * 3);
  }
}
