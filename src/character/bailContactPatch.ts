import { Vector3, type Object3D } from 'three';

// One load-bearing point per anatomical region. Shoulder, elbow and palm
// on the same arm cannot count three times against a single supporting foot.
const region = [0, 1, 2, 2, 2, 3, 3, 3, 4, 4, 4, 5, 5, 5];
const radius = [.24, .24, .16, .10, .10, .16, .10, .10, .15, .14, .13, .15, .14, .13];

export class BailContactPatch {
  readonly points = Array.from({ length: 6 }, () => new Vector3());
  readonly joints = new Int8Array(6);
  readonly weights = new Float64Array(6);
  readonly center = new Vector3();
  primary = 0;
  private readonly heights = new Float64Array(6);
  private readonly point = new Vector3();

  sample(joints: readonly (Object3D | null)[], waist: Vector3, normal: Vector3): void {
    this.heights.fill(Infinity);
    this.joints.fill(-1);
    this.heights[0] = -.22;
    this.joints[0] = 0;
    this.points[0].copy(waist).addScaledVector(normal, -.22);
    const plane = waist.dot(normal);
    for (let joint = 0; joint < region.length; joint++) {
      const node = joints[joint];
      if (!node) continue;
      const group = region[joint];
      this.point.setFromMatrixPosition(node.matrixWorld).addScaledVector(normal, -radius[joint]);
      const h = this.point.dot(normal) - plane;
      if (h >= this.heights[group]) continue;
      this.heights[group] = h;
      this.joints[group] = joint;
      this.points[group].copy(this.point);
    }
    this.primary = 0;
    for (let i = 1; i < this.heights.length; i++)
      if (this.heights[i] < this.heights[this.primary]) this.primary = i;
    const bottom = this.heights[this.primary];
    let total = 0;
    this.center.set(0, 0, 0);
    for (let i = 0; i < this.weights.length; i++) {
      // The sole, glove and clothing compress across a small depth band.
      // Load transfers continuously as the next region meets the ground.
      const depth = Math.max(0, 1 - (this.heights[i] - bottom) / .14);
      this.weights[i] = depth * depth;
      total += this.weights[i];
      this.center.addScaledVector(this.points[i], this.weights[i]);
    }
    this.center.multiplyScalar(1 / total);
    for (let i = 0; i < this.weights.length; i++) this.weights[i] /= total;
  }
}
