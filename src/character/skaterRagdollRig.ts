import { Matrix4, Quaternion, Vector3, type Box3, type Object3D } from 'three';
import { characterElasticityAmplitudes, ELASTIC_LENGTH_CONTROLS } from '../animation/elasticity';
import type { Rail } from '../rails';
import { bailSurfaceHeight, type BailSurface } from './bailSurface';
import {
  BODY_PARTS,
  SkaterRagdoll,
  type ContactPlane,
  type FallDirection,
  type RagdollSurfaces,
} from './skaterRagdoll';

const chains = [
  [0, 1],
  [2, 3],
  [3, 4],
  [5, 6],
  [6, 7],
  [8, 9],
  [9, 10],
  [11, 12],
  [12, 13],
] as const;
const loadedPart = [0, 6, 3, 7, 4, 12, 9, 13, 10] as const;
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

/** Boundary between articulated world points and the existing editable rig.
 * The rig supplies limb lengths, entry twist and proportions at each release. */
export class SkaterRagdollRig implements RagdollSurfaces {
  readonly body = new SkaterRagdoll();
  readonly orientation = new Quaternion();
  readonly angularVelocity = new Vector3();
  private readonly riseOrientation = new Quaternion();
  private readonly riseHip = new Vector3();
  private readonly riseTarget = new Vector3();
  private readonly before = new Quaternion();
  readonly deformations: Record<string, number> = {};
  active = false;
  rail: Rail | null = null;
  wall: Box3 | null = null;
  private readonly railSegments: number[] = [];
  private floor: BailSurface | null = null;
  private readonly origin = new Vector3();
  private readonly pose = new Float64Array(BODY_PARTS.length * 3);
  private readonly priorRisePose = new Float64Array(BODY_PARTS.length * 3);
  private readonly riseVelocity = new Float64Array(BODY_PARTS.length * 3);
  private riseSamples = 0;
  private resuming = false;
  private readonly releasedHead = new Vector3();
  private readonly priorHead = new Vector3();
  private readonly headCarry = new Vector3();
  private lastPoseAge = 0;
  private readonly axes = new Float64Array(9);
  private readonly frame = new Matrix4();
  private readonly inverse = new Matrix4();
  private readonly bind = new Quaternion();
  private readonly turn = new Quaternion();
  private readonly from = new Vector3();
  private readonly to = new Vector3();
  private readonly mark = new Vector3();
  private readonly normal = new Vector3();
  private readonly wallPlane: ContactPlane = { x: 0, y: 0, z: 0, offset: 0 };
  private readonly markers: (Object3D | null)[] = new Array(14).fill(null);
  private readonly entryAngles = Array.from({ length: 16 }, () => new Quaternion());
  private readonly appliedAngles = Array.from({ length: 16 }, () => new Quaternion());
  private readonly saved = Array.from({ length: 16 }, () => new Quaternion());
  private posed: readonly (Object3D | null)[] | null = null;
  private readonly elasticity = characterElasticityAmplitudes('bail');

  begin(
    joints: readonly (Object3D | null)[],
    rider: Object3D,
    root: Vector3,
    spin: Vector3,
    kind: FallDirection,
    resume = false,
  ): boolean {
    if (joints.slice(0, 14).some((node) => !node)) return false;
    for (let i = 0; i < 14; i++) {
      const node = joints[i]!;
      const socket =
        i === 1
          ? 'socket-head-visual-center'
          : i === 4
            ? 'socket-grip-right'
            : i === 7
              ? 'socket-grip-left'
              : i === 10
                ? 'socket-foot-right'
                : i === 13
                  ? 'socket-foot-left'
                  : null;
      const marker = socket ? (node.getObjectByName(socket) ?? node) : node;
      this.markers[i] = marker;
      marker.getWorldPosition(this.mark).toArray(this.pose, i * 3);
      this.entryAngles[i].copy(node.quaternion);
    }
    for (let i = 14; i < joints.length; i++) if (joints[i]) this.entryAngles[i].copy(joints[i]!.quaternion);
    // The fifteenth point has no bone. It gives the pelvis a forward axis
    // even in a straight-legged fall or a deep tuck.
    rider.getWorldQuaternion(this.orientation);
    this.mark.fromArray(this.pose, 24).lerp(this.from.fromArray(this.pose, 33), 0.5);
    this.to
      .set(0, 0, this.from.fromArray(this.pose, 33).distanceTo(this.normal.fromArray(this.pose, 24)))
      .applyQuaternion(this.orientation)
      .add(this.mark)
      .toArray(this.pose, 42);
    this.resuming = resume;
    if (resume) {
      this.lastPoseAge = 0;
      for (let i = 0; i < joints.length; i++) this.appliedAngles[i].copy(this.entryAngles[i]);
      joints[1]!.localToWorld(this.releasedHead.set(0, 0.3, 0)).sub(root);
      if (this.riseSamples < 2) this.headCarry.set(0, 0, 0);
    }
    this.body.begin(this.pose, root, spin, kind, -spin.z, spin.x);
    if (resume && this.riseSamples >= 2) this.body.inheritMotion(this.riseVelocity);
    this.riseSamples = 0;
    this.frameQuaternion(this.bind).invert().multiply(this.orientation);
    this.angularVelocity.copy(spin);
    this.active = true;
    return true;
  }

  clear(): void {
    this.active = false;
    this.rail = null;
    this.wall = null;
    this.floor = null;
  }

  restore(): void {
    if (!this.posed) return;
    for (let i = 0; i < this.posed.length; i++) this.posed[i]?.quaternion.copy(this.saved[i]);
    this.posed = null;
  }

  private frameQuaternion(out: Quaternion): Quaternion {
    this.body.basis(this.axes);
    this.frame.makeBasis(
      this.from.fromArray(this.axes),
      this.to.fromArray(this.axes, 3),
      this.normal.fromArray(this.axes, 6),
    );
    return out.setFromRotationMatrix(this.frame).normalize();
  }

  simulate(
    dt: number,
    root: Vector3,
    grounded: boolean,
    forecast: number,
    floor: BailSurface | null,
    wall: Box3 | null,
  ): void {
    this.origin.copy(root);
    this.floor = floor;
    if (wall) this.wall = wall;
    this.railSegments.length = 0;
    if (this.rail?.grindable) {
      const points = this.rail.points;
      // Limit the per-joint narrow phase to segments inside the rider's reach.
      const reach = (2.5 * this.body.radii[1]) / 0.265;
      for (let i = 1; i < points.length; i++) {
        const a = points[i - 1],
          b = points[i];
        if (
          root.x >= Math.min(a.x, b.x) - reach &&
          root.x <= Math.max(a.x, b.x) + reach &&
          root.z >= Math.min(a.z, b.z) - reach &&
          root.z <= Math.max(a.z, b.z) + reach &&
          root.y >= Math.min(a.y, b.y) - reach &&
          root.y <= Math.max(a.y, b.y) + reach
        )
          this.railSegments.push(i);
      }
    }
    this.before.copy(this.orientation).invert();
    this.body.step(dt, root, grounded, grounded ? 0 : forecast, this);
    this.frameQuaternion(this.orientation).multiply(this.bind);
    if (dt > 0) {
      this.turn.copy(this.orientation).multiply(this.before).normalize();
      const sign = this.turn.w < 0 ? -1 : 1;
      this.angularVelocity.set(this.turn.x * sign, this.turn.y * sign, this.turn.z * sign);
      const sine = this.angularVelocity.length();
      if (sine > 1e-7)
        this.angularVelocity.multiplyScalar((2 * Math.atan2(sine, Math.abs(this.turn.w))) / (dt * sine));
    }
  }

  ground(x: number, y: number, z: number, out: ContactPlane): boolean {
    const floor = this.floor;
    if (!floor || floor.normal.y < 0.28) return false;
    const n = floor.normal;
    const guess = floor.y - ((x - this.origin.x) * n.x + (z - this.origin.z) * n.z) / n.y;
    if (y - guess > 0.52 || guess - y > 0.65) return false;
    const top = bailSurfaceHeight(floor, x, guess, z);
    if (!Number.isFinite(top)) return false;
    out.x = n.x;
    out.y = n.y;
    out.z = n.z;
    out.offset = x * n.x + top * n.y + z * n.z;
    return true;
  }

  obstacle(x: number, y: number, z: number, radius: number, out: ContactPlane): boolean {
    let best = Infinity;
    const wall = this.wall;
    if (
      wall &&
      y >= wall.min.y - radius &&
      y <= wall.max.y + radius &&
      x >= wall.min.x - radius &&
      x <= wall.max.x + radius &&
      z >= wall.min.z - radius &&
      z <= wall.max.z + radius
    ) {
      // Use the face looking back at the controller. Thin walls then keep
      // the same side even if a fast-moving wrist has crossed their middle.
      const w = this.wallPlane;
      const cx = clamp(this.origin.x, wall.min.x, wall.max.x),
        cz = clamp(this.origin.z, wall.min.z, wall.max.z);
      const ax = this.origin.x - cx,
        az = this.origin.z - cz;
      if (Math.abs(ax) + Math.abs(az) > 0.0001) {
        w.x = Math.abs(ax) >= Math.abs(az) ? Math.sign(ax) : 0;
        w.y = 0;
        w.z = w.x ? 0 : Math.sign(az);
        w.offset = cx * w.x + cz * w.z;
        best = x * w.x + z * w.z - w.offset;
        out.x = w.x;
        out.y = 0;
        out.z = w.z;
        out.offset = w.offset;
      }
    }
    if (this.rail?.grindable) {
      // Rail.points are current world points, including a moving rope.
      const points = this.rail.points;
      for (const i of this.railSegments) {
        const a = points[i - 1],
          b = points[i];
        const dx = b.x - a.x,
          dy = b.y - a.y,
          dz = b.z - a.z;
        const u = clamp(
          ((x - a.x) * dx + (y - a.y) * dy + (z - a.z) * dz) / (dx * dx + dy * dy + dz * dz || 1),
          0,
          1,
        );
        const cx = a.x + dx * u,
          cy = a.y + dy * u,
          cz = a.z + dz * u;
        const nx = x - cx,
          ny = y - cy,
          nz = z - cz,
          distance = Math.hypot(nx, ny, nz);
        if (distance > 0.065 + radius + 0.08 || distance - 0.065 >= best || distance < 0.0001) continue;
        best = distance - 0.065;
        out.x = nx / distance;
        out.y = ny / distance;
        out.z = nz / distance;
        out.offset = cx * out.x + cy * out.y + cz * out.z + 0.065;
      }
    }
    return Number.isFinite(best);
  }

  strain(): Record<string, number> {
    for (let i = 0; i < ELASTIC_LENGTH_CONTROLS.length; i++) {
      const [id, region] = ELASTIC_LENGTH_CONTROLS[i];
      const part = loadedPart[i],
        hit = this.body.pressure[part];
      const elapsed = this.body.age - this.body.contactTimes[part];
      const recoil =
        this.body.contactTimes[part] < 0
          ? 0
          : Math.sin(Math.min(Math.PI, elapsed * 13)) * Math.exp(-7 * elapsed);
      this.deformations[id] = 1 + this.elasticity[region] * (recoil * 0.7 - hit * 0.9);
    }
    return this.deformations;
  }

  beginRise(joints: readonly (Object3D | null)[], rider: Object3D, root: Vector3): void {
    this.riseSamples = 0;
    rider.getWorldQuaternion(this.riseOrientation);
    joints[8]!.getWorldPosition(this.riseHip);
    this.riseHip.lerp(joints[11]!.getWorldPosition(this.mark), 0.5).sub(root);
  }

  recordRise(root: Vector3, dt: number): void {
    if (dt <= 0) return;
    for (let i = 0; i < this.markers.length; i++) {
      const j = i * 3;
      this.markers[i]!.getWorldPosition(this.mark).sub(root);
      if (this.riseSamples) {
        this.to.fromArray(this.priorRisePose, j);
        this.to
          .subVectors(this.mark, this.to)
          .divideScalar(dt)
          .clampLength(0, 12)
          .toArray(this.riseVelocity, j);
      }
      this.mark.toArray(this.priorRisePose, j);
    }
    if (this.posed?.[1]) {
      this.posed[1]!.localToWorld(this.mark.set(0, 0.3, 0)).sub(root);
      this.headCarry.copy(this.mark).sub(this.priorHead).divideScalar(dt);
      this.priorHead.copy(this.mark);
    }
    this.riseSamples++;
  }

  poseRig(joints: readonly (Object3D | null)[], rider: Object3D, phase: number, root: Vector3): void {
    const p = this.body.points;
    const rising = phase >= 0;
    const t = clamp(phase, 0, 1);
    const ease = t * t * (3 - 2 * t);
    if (rising) {
      // Keep the landed hip and orientation on the first rise frame. A hand
      // or knee carries the weight as the torso takes the short arc upright.
      // Adding another revolution here made an ordinary slip into a headstand.
      joints[8]!.getWorldPosition(this.riseTarget);
      this.riseTarget.lerp(joints[11]!.getWorldPosition(this.mark), 0.5);
      this.to.copy(this.riseHip).add(root);
      this.riseTarget.lerp(this.to, 1 - ease);
      rider.getWorldQuaternion(this.before);
      this.before.slerp(this.riseOrientation, 1 - ease);
    } else {
      this.riseTarget.fromArray(p, 24).lerp(this.from.fromArray(p, 33), 0.5);
      this.before.copy(this.orientation);
    }
    const limbT = clamp(phase / 0.62, 0, 1);
    const recoveryWeight = 1 - limbT * limbT * (3 - 2 * limbT);
    this.posed = joints;
    for (let i = 0; i < joints.length; i++) {
      const node = joints[i];
      if (!node) continue;
      this.saved[i].copy(node.quaternion);
      if (rising) node.quaternion.slerp(this.appliedAngles[i], recoveryWeight);
      else node.quaternion.copy(this.entryAngles[i]);
    }
    rider.parent!.getWorldQuaternion(this.turn).invert();
    rider.quaternion.copy(this.turn.multiply(this.before));
    joints[8]!.getWorldPosition(this.from);
    joints[11]!.getWorldPosition(this.to);
    this.mark.copy(this.from).lerp(this.to, 0.5);
    this.to.copy(this.riseTarget);
    rider.parent!.worldToLocal(this.to);
    rider.parent!.worldToLocal(this.mark);
    rider.position.add(this.to.sub(this.mark));
    if (rising) return;

    for (const [i, child] of chains) {
      const bone = joints[i]!,
        end = this.markers[child]!;
      // Express both directions in the parent's true (possibly scaled)
      // coordinate frame and retain twist from the mounted pose.
      bone.getWorldPosition(this.mark);
      if (i === 0) {
        joints[2]!.getWorldPosition(this.from).lerp(joints[5]!.getWorldPosition(this.normal), 0.5);
        this.to.fromArray(p, 6).lerp(this.normal.fromArray(p, 15), 0.5);
      } else {
        end.getWorldPosition(this.from);
        this.to.fromArray(p, child * 3);
      }
      this.from.sub(this.mark);
      this.to.sub(this.normal.fromArray(p, i * 3));
      this.aim(bone);
    }
    if (this.markers[1] !== joints[1]) {
      joints[1]!.getWorldPosition(this.mark);
      this.markers[1]!.getWorldPosition(this.from).sub(this.mark);
      this.to.fromArray(p, 3).sub(this.mark);
      this.aim(joints[1]!);
    }
    const elapsed = Math.max(0, this.body.age - this.lastPoseAge);
    this.lastPoseAge = this.body.age;
    for (let i = 0; i < joints.length; i++) {
      const joint = joints[i];
      if (!joint) continue;
      if (this.resuming) {
        // A target can cross the opposite hemisphere while the rider spins.
        // Integrate from the previous visible angle to keep that turn continuous.
        this.appliedAngles[i].rotateTowards(joint.quaternion, 15 * elapsed);
        joint.quaternion.copy(this.appliedAngles[i]);
      } else this.appliedAngles[i].copy(joint.quaternion);
    }
    if (this.resuming && this.body.age < 0.22) {
      // The old pushing pose can have a compressed neck and spine. Carry its
      // visible motion while those segments return to the free-body pose.
      const t = this.body.age / 0.22,
        weight = 1 - t * t * (3 - 2 * t);
      this.to
        .copy(root)
        .add(this.releasedHead)
        .addScaledVector(this.headCarry, (1 - Math.exp(-12 * this.body.age)) / 12);
      const head = joints[1]!;
      head.localToWorld(this.mark.set(0, 0.3, 0));
      rider.parent!.worldToLocal(this.to);
      rider.parent!.worldToLocal(this.mark);
      rider.position.addScaledVector(this.to.sub(this.mark), weight);
    }
  }

  private aim(bone: Object3D): void {
    if (this.from.lengthSq() < 1e-8 || this.to.lengthSq() < 1e-8) return;
    this.inverse.copy(bone.parent!.matrixWorld).invert();
    this.from.transformDirection(this.inverse);
    this.to.transformDirection(this.inverse);
    this.turn.setFromUnitVectors(this.from, this.to);
    bone.quaternion.premultiply(this.turn);
  }
}
