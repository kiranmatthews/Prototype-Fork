import * as THREE from 'three';

// THE STAGE'S FRAME. The level's collision is the stage's own frame and never moves; the stage's
// pose says where that frame is in the world: world = (x, y) + R(rho)·(level point), turned about
// +Z, so rho > 0 lifts the east end. The encounter writes `pose` once a fixed step and commits it.
//
// What a rider on a moving stage feels is the stage's motion, seen from the stage: minus the world
// acceleration of the stage point he is at, turned into the stage's frame. It is measured here by
// finite differences of that point's world position over the last three committed poses, so a slam
// that kicks the stage in one step, a stop that halts it in one step and a slow sway all come out of
// the same sum, with no motion model to keep in step with the choreography.

export interface StagePose { x: number; y: number; rho: number; }
export interface Vec2 { x: number; y: number; }

const copyPose = (out: StagePose, from: StagePose): StagePose => { out.x = from.x; out.y = from.y; out.rho = from.rho; return out; };
const _a: Vec2 = { x: 0, y: 0 }, _b: Vec2 = { x: 0, y: 0 }, _c: Vec2 = { x: 0, y: 0 };
const _q = new THREE.Quaternion();
const Z = new THREE.Vector3(0, 0, 1);

/** World position of the level point (x, y) under a pose. */
export function placeOnStage(pose: StagePose, x: number, y: number, out: Vec2): Vec2 {
  const c = Math.cos(pose.rho), s = Math.sin(pose.rho);
  out.x = pose.x + c * x - s * y; out.y = pose.y + s * x + c * y;
  return out;
}

/** Level point under a pose of the world point (x, y). */
export function stageFromWorld(pose: StagePose, x: number, y: number, out: Vec2): Vec2 {
  const c = Math.cos(pose.rho), s = Math.sin(pose.rho), dx = x - pose.x, dy = y - pose.y;
  out.x = c * dx + s * dy; out.y = -s * dx + c * dy;
  return out;
}

export class StageFrame {
  /** This step's pose: written by the encounter, then committed. */
  readonly pose: StagePose = { x: 0, y: 0, rho: 0 };
  /** The last three committed poses, oldest first. */
  private readonly past: [StagePose, StagePose, StagePose] = [{ x: 0, y: 0, rho: 0 }, { x: 0, y: 0, rho: 0 }, { x: 0, y: 0, rho: 0 }];
  /** World from level and back, as last committed: what the simulation measures against. */
  readonly sim = new THREE.Matrix4();
  readonly simInverse = new THREE.Matrix4();
  /** The same for the frame being drawn, between the last two committed steps. */
  readonly matrix = new THREE.Matrix4();
  readonly inverse = new THREE.Matrix4();
  readonly quaternion = new THREE.Quaternion();
  private readonly drawn: StagePose = { x: 0, y: 0, rho: 0 };

  get committed(): Readonly<StagePose> { return this.past[2]; }
  get drawnPose(): Readonly<StagePose> { return this.drawn; }

  /** Take this step's pose as the stage's. */
  commit(): void {
    const [a, b, c] = this.past;
    copyPose(a, b); copyPose(b, c); copyPose(c, this.pose);
    compose(this.pose, this.sim); this.simInverse.copy(this.sim).invert();
  }

  /** Forget the motion: every remembered step is this pose (a cut, a respawn). */
  settle(): void {
    for (const p of this.past) copyPose(p, this.pose);
    compose(this.pose, this.sim); this.simInverse.copy(this.sim).invert();
    this.present(1);
  }

  /** The pose drawn between the last two steps. */
  present(alpha: number): void {
    const b = this.past[1], c = this.past[2], k = THREE.MathUtils.clamp(alpha, 0, 1);
    this.drawn.x = b.x + (c.x - b.x) * k; this.drawn.y = b.y + (c.y - b.y) * k; this.drawn.rho = b.rho + (c.rho - b.rho) * k;
    compose(this.drawn, this.matrix); this.inverse.copy(this.matrix).invert();
    this.quaternion.setFromAxisAngle(Z, this.drawn.rho);
  }

  /** What a body at rest on the stage at level (x, y) is pushed by: minus that stage point's world
   * acceleration over the last steps, in the stage's frame (m/s²). Gravity's tilt is not in it. */
  pseudoAt(x: number, y: number, dt: number, out: Vec2): Vec2 {
    const [p0, p1, p2] = this.past;
    placeOnStage(p0, x, y, _a); placeOnStage(p1, x, y, _b); placeOnStage(p2, x, y, _c);
    const k = 1 / (dt * dt);
    const ax = (_c.x - 2 * _b.x + _a.x) * k, ay = (_c.y - 2 * _b.y + _a.y) * k;
    const cos = Math.cos(p2.rho), sin = Math.sin(p2.rho);
    out.x = -(cos * ax + sin * ay); out.y = -(-sin * ax + cos * ay);
    return out;
  }

  /** World velocity of the stage point at level (x, y) over the last step (m/s). */
  velocityAt(x: number, y: number, dt: number, out: Vec2): Vec2 {
    placeOnStage(this.past[1], x, y, _a); placeOnStage(this.past[2], x, y, _b);
    out.x = (_b.x - _a.x) / dt; out.y = (_b.y - _a.y) / dt;
    return out;
  }

  /** The pose's rate of change over the last step (per second). */
  rate(dt: number, out: StagePose): StagePose {
    const b = this.past[1], c = this.past[2], k = 1 / Math.max(dt, 1e-4);
    out.x = (c.x - b.x) * k; out.y = (c.y - b.y) * k; out.rho = (c.rho - b.rho) * k;
    return out;
  }

  /** Rotation rate over the last step (rad/s). */
  spin(dt: number): number { return (this.past[2].rho - this.past[1].rho) / dt; }

  /** World direction (unit) of the level's own +Y, as drawn. */
  upInWorld(out: THREE.Vector3): THREE.Vector3 { return out.set(0, 1, 0).applyQuaternion(this.quaternion); }

  /** Rotate a world direction into the level's frame (as drawn). */
  directionToLevel(direction: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    return out.copy(direction).applyQuaternion(_q.copy(this.quaternion).invert());
  }
}

function compose(pose: StagePose, out: THREE.Matrix4): THREE.Matrix4 {
  const c = Math.cos(pose.rho), s = Math.sin(pose.rho);
  return out.set(
    c, -s, 0, pose.x,
    s, c, 0, pose.y,
    0, 0, 1, 0,
    0, 0, 0, 1,
  );
}
