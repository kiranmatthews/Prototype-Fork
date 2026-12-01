import { Box3, Matrix4, Mesh, Object3D, Quaternion, Vector3 } from 'three';
import { characterElasticityAmplitudes, ELASTIC_LENGTH_CONTROLS } from '../animation/elasticity';
import type { Rail } from '../rails';
import { bailSurfaceHeight, type BailSurface } from './bailSurface';
import { solveTwoBoneIk } from '../animation/ik';
import type { WorldSolids } from '../worldSolids';
import { BailScenery } from './bailScenery';
import { BODY_PARTS, SkaterRagdoll, type FallDirection } from './skaterRagdoll';

// Spine, chest, neck and head must precede their children in the skin hierarchy.
const boneOrder = [0, 14, 15, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] as const;
const loadedPart = [0, 6, 3, 7, 4, 12, 9, 13, 10] as const;
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));

/** Boundary between articulated world points and the existing editable rig.
 * The rig supplies limb lengths, entry twist and proportions at each release. */
export class SkaterRagdollRig {
  readonly body = new SkaterRagdoll();
  readonly orientation = new Quaternion();
  readonly angularVelocity = new Vector3();
  private readonly riseOrientation = new Quaternion();
  private readonly uprightTarget = new Quaternion();
  private readonly riseNormal = new Vector3(0, 1, 0);
  private readonly tiltToStand = new Quaternion();
  private readonly riseTrunk = new Vector3();
  private readonly trunkSwing = new Quaternion();
  private readonly authoredTrunk = new Vector3();
  private prone = 0;
  private readonly headingTurn = new Quaternion();
  private riseYaw = 0;
  private riseTargetSet = false;
  private remainingLimbBlend = 1;
  private readonly riseHip = new Vector3();
  private readonly riseTarget = new Vector3();
  private readonly palmPlant = new Vector3();
  private readonly solePlant = new Vector3();
  private readonly trailPlant = new Vector3();
  private palm = -1;
  private sole = -1;
  private trail = -1;
  private readonly before = new Quaternion();
  readonly deformations: Record<string, number> = {};
  active = false;
  posedPhysics = false;
  private releaseLengths: Readonly<Record<string, number>> = {};
  rail: Rail | null = null;
  wall: Box3 | null = null;
  private readonly scenery = new BailScenery(this.body.world);
  private readonly pose = new Float64Array(BODY_PARTS.length * 3);
  private readonly landmarks = new Float64Array(31);
  private readonly headBox = new Box3();
  private readonly meshBox = new Box3();
  private readonly priorRisePose = new Float64Array(BODY_PARTS.length * 3);
  private readonly riseVelocity = new Float64Array(BODY_PARTS.length * 3);
  private riseSamples = 0;
  private resuming = false;
  private readonly releasedHead = new Vector3();
  private readonly priorHead = new Vector3();
  private readonly headCarry = new Vector3();
  private readonly carriedHead = new Vector3();
  private readonly carriedRate = new Vector3();
  private trackingRelease = false;
  private supported = false;
  private lastPoseAge = 0;
  private skinLift = 0;
  private skinDropSpeed = 0;
  private readonly axes = new Float64Array(9);
  private readonly frame = new Matrix4();
  private readonly inverse = new Matrix4();
  private readonly bind = new Quaternion();
  private readonly turn = new Quaternion();
  private readonly from = new Vector3();
  private readonly to = new Vector3();
  private readonly mark = new Vector3();
  private readonly normal = new Vector3();
  private readonly markers: (Object3D | null)[] = new Array(14).fill(null);
  private readonly entryAngles = Array.from({ length: 16 }, () => new Quaternion());
  private readonly entryX = Array.from({ length: 16 }, () => new Vector3());
  private readonly entryY = Array.from({ length: 16 }, () => new Vector3());
  private readonly appliedAngles = Array.from({ length: 16 }, () => new Quaternion());
  private readonly saved = Array.from({ length: 16 }, () => new Quaternion());
  // The skating clips translate and turn the hips, torso root and clavicles.
  // Physics joints hang from those authored pivots even after clip playback ends.
  private readonly carriers: (Object3D | null)[] = new Array(6).fill(null);
  private readonly entryCarrierPos = Array.from({ length: 6 }, () => new Vector3());
  private readonly baseCarrierPos = Array.from({ length: 6 }, () => new Vector3());
  private readonly entryCarrierQ = Array.from({ length: 4 }, () => new Quaternion());
  private readonly baseCarrierQ = Array.from({ length: 4 }, () => new Quaternion());
  private posed: readonly (Object3D | null)[] | null = null;
  private readonly elasticity = characterElasticityAmplitudes('bail');

  begin(
    joints: readonly (Object3D | null)[],
    rider: Object3D,
    root: Vector3,
    spin: Vector3,
    kind: FallDirection,
    resume = false,
    travel?: Vector3,
  ): boolean {
    if (joints.slice(0, 14).some((node) => !node)) return false;
    this.skinLift = this.skinDropSpeed = 0;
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
    }
    for (const i of boneOrder) {
      const node = joints[i];
      if (!node) continue;
      node.updateWorldMatrix(true, false);
      this.entryAngles[i].copy(node.quaternion);
      this.entryX[i].setFromMatrixColumn(node.matrixWorld, 0);
      this.entryY[i].setFromMatrixColumn(node.matrixWorld, 1);
    }
    const landmarks = this.captureLandmarks(joints);
    this.carriers[0] = joints[8]!.parent;
    this.carriers[1] = joints[0]!.parent;
    this.carriers[2] = joints[2]!.parent;
    this.carriers[3] = joints[5]!.parent;
    this.carriers[4] = joints[8];
    this.carriers[5] = joints[11];
    this.carriers.forEach((node, i) => {
      if (!node || node === rider || this.carriers.indexOf(node) !== i || (i < 4 && joints.includes(node))) {
        this.carriers[i] = null;
        return;
      }
      this.entryCarrierPos[i].copy(node.position);
      this.entryCarrierQ[i]?.copy(node.quaternion);
    });
    // The fifteenth point has no bone. It gives the pelvis a forward axis
    // even in a straight-legged fall or a deep tuck.
    rider.getWorldQuaternion(this.orientation);
    this.mark.fromArray(this.pose, 24).lerp(this.from.fromArray(this.pose, 33), 0.5);
    this.to
      .set(0, 0, this.from.fromArray(this.pose, 33).distanceTo(this.normal.fromArray(this.pose, 24)))
      .applyQuaternion(this.orientation)
      .add(this.mark)
      .toArray(this.pose, 42);
    this.posedPhysics = false;
    this.resuming = resume;
    this.trackingRelease = resume;
    if (resume) {
      this.lastPoseAge = 0;
      for (let i = 0; i < joints.length; i++) this.appliedAngles[i].copy(this.entryAngles[i]);
      joints[1]!.localToWorld(this.releasedHead.set(0, 0.3, 0)).sub(root);
      if (this.riseSamples < 2) this.headCarry.set(0, 0, 0);
      this.carriedHead.copy(this.releasedHead);
      this.carriedRate.copy(this.headCarry);
    }
    // A quiet release carries momentum along the deck. Deck yaw and the
    // last little foot flick can dominate the small angular signal there.
    const catchAlongTravel = travel && !resume && (kind === 'air' || kind === 'forward') &&
      Math.hypot(travel.x, travel.z) > .4 && Math.hypot(spin.x, spin.z) < 1.5;
    this.body.begin(this.pose, root, spin, kind,
      catchAlongTravel ? travel.x : -spin.z, catchAlongTravel ? travel.z : spin.x, travel, landmarks);
    if (resume && this.riseSamples >= 2) this.body.inheritMotion(this.riseVelocity);
    this.riseSamples = 0;
    this.frameQuaternion(this.bind).invert().multiply(this.orientation);
    this.angularVelocity.copy(spin);
    this.active = true;
    return true;
  }

  private captureLandmarks(joints: readonly (Object3D | null)[]): Float64Array {
    const ends = [4, 7, 10, 13] as const;
    for (let k = 0; k < ends.length; k++)
      joints[ends[k]]!.getWorldPosition(this.mark).toArray(this.landmarks, k * 3);
    for (let side = 0; side < 2; side++) {
      const foot = joints[side === 0 ? 10 : 13]!;
      const name = side === 0 ? 'right' : 'left';
      const toe = foot.getObjectByName('socket-toe-' + name);
      const heel = foot.getObjectByName('socket-heel-' + name);
      if (!toe || !heel) return this.landmarks.subarray(0, 12);
      toe.getWorldPosition(this.mark).toArray(this.landmarks, 12 + 6 * side);
      heel.getWorldPosition(this.mark).toArray(this.landmarks, 15 + 6 * side);
    }
    // Skull profiles change the collision silhouette substantially. Measure
    // the visible head once at release in its own frame, including the current
    // skin scale. Turning in midair then rotates the same contact volume.
    const head = joints[1]!;
    head.updateWorldMatrix(true, true);
    this.inverse.copy(head.matrixWorld).invert();
    this.headBox.makeEmpty();
    head.traverseVisible((part) => {
      if (!(part instanceof Mesh)) return;
      const geometry = part.geometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      if (!geometry.boundingBox) return;
      this.frame.multiplyMatrices(this.inverse, part.matrixWorld);
      this.headBox.union(this.meshBox.copy(geometry.boundingBox).applyMatrix4(this.frame));
    });
    if (this.headBox.isEmpty()) return this.landmarks.subarray(0, 24);
    this.headBox.getCenter(this.mark);
    this.headBox.getSize(this.to);
    this.from.setFromMatrixScale(head.matrixWorld);
    const radius = .46 * Math.min(this.from.x * this.to.x, this.from.y * this.to.y, this.from.z * this.to.z);
    this.mark.y = this.headBox.min.y + radius / this.from.y;
    this.to.copy(this.mark).applyMatrix4(head.matrixWorld).toArray(this.landmarks, 24);
    this.mark.y = this.headBox.max.y - radius / this.from.y;
    this.mark.applyMatrix4(head.matrixWorld).toArray(this.landmarks, 27);
    this.landmarks[30] = radius;
    return this.landmarks;
  }

  clear(): void {
    this.active = false;
    this.posedPhysics = false;
    this.rail = null;
    this.wall = null;
    this.scenery.clear();
    this.skinLift = this.skinDropSpeed = 0;
  }

  releaseSkinSupport(required: number, dt: number): number {
    // A supporting glove can run off a lip while the pelvis is still over
    // the tread. Release the small skin clearance under gravity instead
    // of translating every rendered joint down by the lost step height.
    if (required >= this.skinLift) {
      this.skinLift = required;
      this.skinDropSpeed = 0;
    } else {
      this.skinDropSpeed += 24 * dt;
      this.skinLift = Math.max(required, this.skinLift - this.skinDropSpeed * dt);
    }
    return this.skinLift;
  }

  restore(): void {
    if (!this.posed) return;
    for (let i = 0; i < this.posed.length; i++) this.posed[i]?.quaternion.copy(this.saved[i]);
    this.carriers.forEach((node, i) => {
      if (!node) return;
      node.position.copy(this.baseCarrierPos[i]);
      if (this.baseCarrierQ[i]) node.quaternion.copy(this.baseCarrierQ[i]);
    });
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
    solids?: WorldSolids,
    airGravity?: number,
  ): void {
    if (dt <= 0) return;
    this.supported = grounded;
    if (wall) this.wall = wall;
    this.scenery.update(root, solids, floor, this.wall, this.rail, dt, !grounded);
    this.before.copy(this.orientation).invert();
    this.body.step(dt, root, grounded, grounded ? 0 : forecast, airGravity);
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

  captureLengths(lengths: Readonly<Record<string, number>>): void {
    this.releaseLengths = { ...lengths };
    Object.assign(this.deformations, lengths);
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
      this.deformations[id] =
        (this.releaseLengths[id] ?? 1) * (1 + this.elasticity[region] * (recoil * 0.7 - hit * 0.9));
    }
    return this.deformations;
  }

  beginRise(
    joints: readonly (Object3D | null)[],
    rider: Object3D,
    root: Vector3,
    floor: BailSurface | null,
  ): void {
    this.riseSamples = 0;
    rider.getWorldQuaternion(this.riseOrientation);
    this.riseTargetSet = false;
    this.remainingLimbBlend = 1;
    joints.forEach((node, i) => { if (node) this.appliedAngles[i].copy(node.quaternion); });
    this.riseNormal.copy(floor?.normal ?? Object3D.DEFAULT_UP).normalize();
    joints[8]!.getWorldPosition(this.riseHip);
    this.riseHip.lerp(joints[11]!.getWorldPosition(this.mark), 0.5).sub(root);
    this.riseTrunk.copy(joints[2]!.getWorldPosition(this.from)).lerp(joints[5]!.getWorldPosition(this.to), .5);
    this.riseTrunk.sub(root).sub(this.riseHip).normalize();
    this.trunkSwing.setFromUnitVectors(this.riseTrunk, this.riseNormal);
    this.prone = clamp((.78 - this.riseTrunk.dot(this.riseNormal)) / .42, 0, 1);
    this.palm = this.sole = this.trail = -1;
    if (!floor || floor.normal.y < 0.45) return;
    const plant = (ends: number[], target: Vector3, foot: boolean) => {
      let best = Infinity,
        chosen = -1;
      for (const i of ends) {
        this.markers[i]!.getWorldPosition(this.to);
        if (foot) {
          // Gather a knee under the pelvis before asking that foot for support.
          this.mark.copy(this.riseHip).add(root);
          this.to.x += (this.mark.x - this.to.x) * 0.42;
          this.to.z += (this.mark.z - this.to.z) * 0.42;
        }
        const n = floor.normal;
        const predicted = floor.y - ((this.to.x - root.x) * n.x + (this.to.z - root.z) * n.z) / n.y;
        const y = bailSurfaceHeight(floor, this.to.x, predicted, this.to.z);
        if (!Number.isFinite(y)) continue;
        const distance = Math.abs(this.to.y - y);
        if (distance >= best || (!foot && distance > 0.34)) continue;
        best = distance;
        chosen = i;
        target.set(this.to.x, y + (foot ? 0.035 : 0.065), this.to.z);
      }
      return chosen;
    };
    this.palm = plant([4, 7], this.palmPlant, false);
    this.sole = plant([10, 13], this.solePlant, true);
    if (this.prone > 0 && this.sole >= 0)
      this.trail = plant([this.sole === 10 ? 13 : 10], this.trailPlant, true);
  }

  plantRise(joints: readonly (Object3D | null)[], phase: number): void {
    const blend = (t: number) => {
      const x = clamp(t, 0, 1);
      return x * x * (3 - 2 * x);
    };
    const plant = (i: number, target: Vector3, weight: number) => {
      if (i < 0 || weight < 0.002) return;
      const root = joints[i - 2]!,
        mid = joints[i - 1]!,
        end = joints[i]!,
        effector = this.markers[i]!;
      mid.getWorldPosition(this.normal);
      // Keep the outgoing bend plane as the elbow or knee carries weight.
      root.getWorldPosition(this.from);
      this.normal.sub(this.from).multiplyScalar(1.5).add(this.from);
      solveTwoBoneIk({
        root,
        mid,
        end,
        effector,
        target,
        pole: this.normal,
        weight,
        accountForParentScale: true,
        tolerance: 0.003,
      });
    };
    plant(this.palm, this.palmPlant, .91 * blend(phase / .13) * (1 - blend((phase - .33) / .23)));
    plant(this.trail, this.trailPlant, this.prone * .85 * blend((phase - .1) / .24) *
      (1 - blend((phase - .46) / .29)));
    plant(
      this.sole,
      this.solePlant,
      .94 * blend((phase - .10) / .25) * (1 - blend((phase - .72) / .26)),
    );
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
      this.authoredTrunk.copy(joints[2]!.getWorldPosition(this.from)).lerp(joints[5]!.getWorldPosition(this.to), .5);
      this.authoredTrunk.sub(this.riseTarget).normalize();
      this.to.copy(this.riseHip).add(root);
      // First roll the rib cage up on its support. The pelvis comes up
      // later, as the gathered foot starts to bear weight.
      const lift = clamp((t - .12) / .88, 0, 1);
      const standHeight = this.riseTarget.y;
      this.riseTarget.lerp(this.to, 1 - ease);
      this.riseTarget.y = this.to.y + (standHeight - this.to.y) * lift * lift * (3 - 2 * lift);
      rider.getWorldQuaternion(this.turn);
      if (!this.riseTargetSet) {
        this.uprightTarget.copy(this.turn);
        this.from.set(0, 1, 0).applyQuaternion(this.riseOrientation);
        this.tiltToStand.setFromUnitVectors(this.from, this.riseNormal);
        this.before.copy(this.tiltToStand).multiply(this.riseOrientation);
        this.normal.set(0, 0, 1).applyQuaternion(this.before);
        this.normal.addScaledVector(this.riseNormal, -this.normal.dot(this.riseNormal)).normalize();
        this.from.set(0, 0, 1).applyQuaternion(this.uprightTarget);
        this.from.addScaledVector(this.riseNormal, -this.from.dot(this.riseNormal)).normalize();
        this.riseYaw = Math.atan2(this.to.crossVectors(this.normal, this.from).dot(this.riseNormal), this.normal.dot(this.from));
        this.riseTargetSet = true;
      }
      // Pick the side of the half-turn once. Recomputing the shortest arc
      // toward a moving authored target can flip it halfway through a rise.
      const righting = clamp(t / .79, 0, 1);
      this.before.identity().slerp(this.tiltToStand, righting * righting * (3 - 2 * righting));
      this.before.multiply(this.riseOrientation);
      const follow = clamp((t - .32) / .68, 0, 1);
      this.before.premultiply(this.headingTurn.setFromAxisAngle(this.riseNormal, this.riseYaw * follow * follow * (3 - 2 * follow)));
      const final = clamp((t - .7) / .3, 0, 1);
      this.before.slerp(this.turn, final * final * (3 - 2 * final));
    } else {
      this.riseTarget.fromArray(p, 24).lerp(this.from.fromArray(p, 33), 0.5);
      this.before.copy(this.orientation);
    }
    const limbT = clamp(phase / 0.62, 0, 1);
    const recoveryWeight = 1 - limbT * limbT * (3 - 2 * limbT);
    // Advance from the preceding rendered rotation. Slerping from the
    // original fallen arm every tick can reverse the whole arc when the
    // moving stand-up target crosses a quaternion half-turn.
    const advance = this.remainingLimbBlend > 0
      ? clamp(1 - recoveryWeight / this.remainingLimbBlend, 0, 1) : 1;
    if (rising) this.remainingLimbBlend = recoveryWeight;
    this.posed = joints;
    this.carriers.forEach((node, i) => {
      if (!node) return;
      this.baseCarrierPos[i].copy(node.position);
      node.position.lerp(this.entryCarrierPos[i], recoveryWeight);
      if (this.baseCarrierQ[i]) {
        this.baseCarrierQ[i].copy(node.quaternion);
        if (rising) this.entryCarrierQ[i].slerp(this.baseCarrierQ[i], advance);
        node.quaternion.copy(this.entryCarrierQ[i]);
      }
    });
    for (let i = 0; i < joints.length; i++) {
      const node = joints[i];
      if (!node) continue;
      this.saved[i].copy(node.quaternion);
      if (rising) node.quaternion.copy(this.appliedAngles[i].slerp(this.saved[i], advance));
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
    if (rising) {
      if (this.prone > 0) this.pushUp(joints, t);
      return;
    }

    const elapsed = Math.max(0, this.body.age - this.lastPoseAge);
    this.lastPoseAge = this.body.age;
    for (const i of boneOrder) {
      const joint = joints[i];
      if (!joint) continue;
      const frames = this.body.jointRotations;
      if (i === 15) {
        // Share the turn across the neck and head. The solved skull still
        // supplies its full orientation when the head itself is written.
        this.turn.fromArray(frames, 14 * 4).slerp(this.before.fromArray(frames, 4), .55);
      } else this.turn.fromArray(frames, i * 4);
      joint.parent!.updateWorldMatrix(true, false);
      this.inverse.copy(joint.parent!.matrixWorld).invert();
      // Transport two posed axes so palms, shoes and the chest keep their
      // physical twist. Invert the scaled parent before orthonormalizing.
      this.to.copy(this.entryY[i]).applyQuaternion(this.turn).transformDirection(this.inverse);
      this.from.copy(this.entryX[i]).applyQuaternion(this.turn).transformDirection(this.inverse);
      this.normal.crossVectors(this.from, this.to).normalize();
      this.from.crossVectors(this.to, this.normal);
      joint.quaternion.setFromRotationMatrix(this.frame.makeBasis(this.from, this.to, this.normal));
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
    if (this.trackingRelease) {
      if (this.supported || (this.body.age >= .075 && this.body.sense.bodyLoad > .04)) this.trackingRelease = false;
      else {
        // Preserve the outgoing derivative while an interrupted get-up is
        // airborne. A rotating limb can cross a retargeting hemisphere before
        // any physical impact has supplied the impulse for a visible snap.
        joints[1]!.localToWorld(this.mark.set(0, 0.3, 0));
        if (elapsed > 0) {
          this.to.copy(this.mark).sub(root).sub(this.carriedHead).divideScalar(elapsed);
          this.to.sub(this.carriedRate).clampLength(0, 145 * elapsed);
          this.carriedRate.add(this.to);
          this.carriedHead.addScaledVector(this.carriedRate, elapsed);
        }
        this.to.copy(this.carriedHead).add(root);
        rider.parent!.worldToLocal(this.to);
        rider.parent!.worldToLocal(this.mark);
        rider.position.add(this.to.sub(this.mark));
      }
    }
  }

  private pushUp(joints: readonly (Object3D | null)[], phase: number): void {
    // A prone skater first draws the knees under the hips while the hands
    // carry the ribs. Straightening the waist and both knees together pitches
    // the head toward the floor, followed by a second upward snap.
    const progress = clamp((phase - .22) / .66, 0, 1);
    this.turn.identity().slerp(this.trunkSwing, progress * progress * (3 - 2 * progress));
    this.to.copy(this.riseTrunk).applyQuaternion(this.turn);
    const finish = clamp((phase - .7) / .3, 0, 1);
    this.to.lerp(this.authoredTrunk, finish * finish * (3 - 2 * finish)).normalize();
    joints[8]!.getWorldPosition(this.mark).lerp(joints[11]!.getWorldPosition(this.normal), .5);
    joints[2]!.getWorldPosition(this.from).lerp(joints[5]!.getWorldPosition(this.normal), .5);
    this.to.multiplyScalar(this.from.distanceTo(this.mark)).add(this.mark);
    const spine = joints[0]!;
    spine.getWorldPosition(this.mark);
    this.inverse.copy(spine.parent!.matrixWorld).invert();
    this.from.sub(this.mark).transformDirection(this.inverse);
    this.to.sub(this.mark).transformDirection(this.inverse);
    this.turn.setFromUnitVectors(this.from, this.to);
    // Limit the independent spinal bend. The pelvis supplies the rest of
    // the righting motion as the leading sole begins to take the load.
    this.before.identity().rotateTowards(this.turn, this.prone * .96);
    spine.quaternion.premultiply(this.before);
  }

}
