import { Quaternion, Vec3 } from 'cannon-es';

/** Two columns of each posed bone's world matrix, in the same order as the ragdoll markers. */
type Axis = { readonly x: number; readonly y: number; readonly z: number };
export interface BailJointAxes {
  readonly x: readonly Axis[];
  readonly y: readonly Axis[];
}

const X = new Vec3(1, 0, 0);
const Y = new Vec3(0, 1, 0);

/** Orthonormalize the bone's length first. The game pose may carry non-uniform scale. */
export class BailJointFrame {
  readonly x: Vec3;
  readonly y: Vec3;
  readonly z: Vec3;
  readonly rotation: Quaternion;

  constructor(across: Axis, up: Axis) {
    this.y = new Vec3(up.x, up.y, up.z);
    if (this.y.normalize() < 1e-6) this.y.copy(Y);
    this.x = new Vec3(across.x, across.y, across.z);
    this.x.addScaledVector(-this.x.dot(this.y), this.y, this.x);
    if (this.x.normalize() < 1e-6) {
      this.y.tangents(this.x, new Vec3());
      this.x.normalize();
    }
    this.z = this.x.cross(this.y);
    const swing = new Quaternion().setFromVectors(Y, this.y);
    const x = swing.vmult(X);
    const roll = Math.atan2(x.cross(this.x).dot(this.y), x.dot(this.x));
    this.rotation = new Quaternion().setFromAxisAngle(this.y, roll).mult(swing);
  }

  static posed(axes: BailJointAxes | undefined, index: number, fallbackAcross: Vec3, fallbackUp: Vec3): BailJointFrame {
    const valid = (v: Axis | undefined, fallback: Vec3) =>
      v && v.x * v.x + v.y * v.y + v.z * v.z > 1e-12 ? v : fallback;
    return new BailJointFrame(valid(axes?.x[index], fallbackAcross), valid(axes?.y[index], fallbackUp));
  }
}
