import { Euler, MathUtils, Quaternion, Vector3, type Object3D } from 'three';
import { QUATERNIUS_DEATH_DURATION, QUATERNIUS_DEATH_ROTATION_KEYS } from '../animation/quaterniusDeath.generated';

// Same anatomical order as the contact solver, then chest and neck.
const channels = ['spine', 'head', 'shoulderRight', 'elbowRight', 'wristRight',
  'shoulderLeft', 'elbowLeft', 'wristLeft', 'hipRight', 'kneeRight', 'ankleRight',
  'hipLeft', 'kneeLeft', 'ankleLeft', 'chest', 'neck'] as const;
const reflected = [0, 1, 5, 6, 7, 2, 3, 4, 11, 12, 13, 8, 9, 10, 14, 15];
const tracks = channels.map(id => QUATERNIUS_DEATH_ROTATION_KEYS[id]);
const smooth = (x: number, a: number, b: number) => MathUtils.smootherstep(x, a, b);

/** The side going down folds and reaches first. A palm folds at the elbow
 * under load, the free leg follows, and the head trails the rib cage.
 * The coordinated laid-out pose also provides a resting shape for hard hits. */
export class BailFallPose {
  weight = 0;
  private rate = 2.4;
  private side = 1;
  private forward = 0;
  private lateral = 0;
  private lead = 0;
  private guided = false;
  private heavy = 0;
  private readonly armLoad = [0, 0];
  private readonly legLoad = [0, 0];
  private readonly axis = new Vector3();
  private readonly direction = new Vector3();
  private readonly up = new Vector3();
  private readonly normal = new Vector3();
  private readonly q = new Quaternion();
  private readonly next = new Quaternion();
  private readonly angles = new Euler();
  private readonly target = new Quaternion();
  private readonly targets = new Float64Array(channels.length * 3);
  private readonly applied = new Array<Object3D | null>(channels.length).fill(null);
  private readonly baseline = new Float64Array(channels.length * 4);

  begin(seed: number, side: number, orientation: Quaternion, spin: Vector3, normal: Vector3, guide: boolean): void {
    this.weight = this.heavy = 0;
    this.armLoad.fill(0); this.legLoad.fill(0);
    this.rate = 2.4 + .2 * Math.sin(seed);
    this.side = side;
    this.normal.copy(normal).normalize();
    this.axis.copy(spin).projectOnPlane(this.normal);
    this.guided = guide && this.axis.lengthSq() > .01;
    this.axis.normalize();
    this.direction.crossVectors(this.axis, this.normal).applyQuaternion(this.q.copy(orientation).invert());
    this.forward = this.direction.z;
    this.lateral = this.direction.x;
    this.lead = MathUtils.clamp(this.lateral * 1.8 + side * .52, -1, 1);
  }

  /** A lost edge leaves the centre of mass outside the feet. Help gravity
   * finish tipping it if shoe friction arrests the opening spin. A faster
   * incoming fall keeps its speed and ground contacts own the ensuing roll. */
  steerSupported(spin: Vector3, orientation: Quaternion, age: number, dt: number): void {
    if (!this.guided || age >= .55) return;
    const vertical = this.up.set(0, 1, 0).applyQuaternion(orientation).dot(this.normal);
    if (vertical < .35) { this.guided = false; return; }
    const tipRate = Math.sqrt(13 + 18 * Math.max(0, 1 - vertical));
    spin.addScaledVector(this.axis, Math.max(0, tipRate - spin.dot(this.axis)) * (1 - Math.exp(-15 * dt)));
  }

  private aim(joint: number, pitch: number, yaw = 0, roll = 0): void {
    const i = joint * 3;
    this.targets[i] = pitch; this.targets[i + 1] = yaw; this.targets[i + 2] = roll;
  }

  private shape(age: number): void {
    const tuck = smooth(age, .055, .24), shoulders = smooth(age, .02, .17);
    const turn = this.lead * tuck, front = Math.max(0, this.forward), back = Math.max(0, -this.forward);
    this.aim(0, .19 + (.24 + .19 * back) * tuck, .13 * turn, -.26 * this.lateral * tuck);
    this.aim(14, .10 + (.22 + .18 * front) * tuck, .23 * turn, -.19 * this.lateral * tuck);
    this.aim(15, .11 + .22 * back * tuck - .32 * front * smooth(age, .10, .30), -.16 * turn);
    this.aim(1, .05 + .19 * back * smooth(age, .10, .28), -.08 * turn, .14 * this.lateral * tuck);
    for (let i = 0; i < 2; i++) {
      const sign = i === 0 ? -1 : 1, lead = (1 + sign * this.lead) * .5;
      const arm = 2 + 3 * i, leg = 8 + 3 * i;
      const reach = shoulders * (.25 + .75 * lead);
      const catchArm = this.armLoad[i], catchLeg = this.legLoad[i];
      const fold = smooth(age, .015 + .09 * (1 - lead), .18 + .16 * (1 - lead));
      // One shoe draws up under the hip while the trailing leg extends.
      this.aim(leg, -.14 - fold * (1.12 * lead + .32 * back) + .43 * (1 - lead) * tuck - .22 * catchLeg,
        .18 * sign * lead * tuck, sign * (.09 + .27 * fold));
      this.aim(leg + 1, .15 + fold * (.27 + 1.38 * lead) + .34 * catchLeg);
      this.aim(leg + 2, -.12 - .25 * lead * fold + .16 * (1 - lead) * tuck);
      // Reach in front of a face-first fall, behind a backward slip. The
      // unloaded arm sweeps across the body as a counterweight.
      this.aim(arm, -.22 - 1.03 * this.forward * reach - .52 * (1 - lead) * tuck,
        -sign * .32 * (1 - lead) * tuck, sign * (.18 + .96 * reach + .23 * catchArm));
      this.aim(arm + 1, -.38 - .94 * (1 - lead) * shoulders + .20 * reach - .82 * catchArm);
      this.aim(arm + 2, .23 * reach - .29 * catchArm, .15 * sign * reach);
    }
  }

  restore(): void {
    for (let i = 0; i < channels.length; i++) {
      this.applied[i]?.quaternion.fromArray(this.baseline, i * 4);
      this.applied[i] = null;
    }
  }

  apply(joints: readonly (Object3D | null)[], age: number, recoveryPhase: number, dt: number,
    severity: number, support?: ArrayLike<number>): void {
    const follow = 1 - Math.exp(-16 * dt);
    for (let i = 0; i < 2; i++) {
      this.armLoad[i] += ((support?.[2 + i] ?? 0) - this.armLoad[i]) * follow;
      this.legLoad[i] += ((support?.[4 + i] ?? 0) - this.legLoad[i]) * follow;
    }
    this.heavy += (severity - this.heavy) * follow;
    this.weight = smooth(age, 0, .12) * (1 - smooth(Math.max(0, recoveryPhase), 0, .6));
    this.shape(age);
    const frame = Math.min(72, age * this.rate * 72 / QUATERNIUS_DEATH_DURATION);
    const a = Math.min(71, Math.floor(frame)), mix = frame - a;
    // Retain some coordinated chest/neck motion. Give a heavy knockdown the
    // full resting shape as it settles. Ordinary limbs stay free to yield.
    const authored = .16 + .84 * smooth(this.heavy, 0, .8);
    for (let i = 0; i < channels.length; i++) {
      const node = joints[i];
      if (!node) continue;
      this.applied[i] = node; node.quaternion.toArray(this.baseline, i * 4);
      if (this.weight <= 0) continue;
      const keys = tracks[this.side < 0 ? reflected[i] : i];
      this.q.fromArray(keys[a][1]); this.next.fromArray(keys[a + 1][1]);
      this.q.slerp(this.next, mix).normalize();
      if (this.side < 0) { this.q.y = -this.q.y; this.q.z = -this.q.z; }
      const j = i * 3;
      this.target.setFromEuler(this.angles.set(this.targets[j], this.targets[j + 1], this.targets[j + 2]));
      node.quaternion.slerp(this.target.slerp(this.q, authored), this.weight);
    }
  }
}
