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
const X_AXIS = new Vector3(1, 0, 0);
const smooth = (t: number) => {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
};
/** One smooth curve through keyed values: a monotone Hermite, so a key is passed through and never stopped at. */
function through(at: readonly number[], values: readonly number[], t: number): number {
  let i = 0;
  while (i < at.length - 2 && t > at[i + 1]) i++;
  const span = at[i + 1] - at[i];
  const u = clamp((t - at[i]) / span, 0, 1);
  const slope = (k: number) => {
    if (k === 0 || k === at.length - 1) return 0;
    const a = (values[k] - values[k - 1]) / (at[k] - at[k - 1]);
    const b = (values[k + 1] - values[k]) / (at[k + 1] - at[k]);
    return a * b <= 0 ? 0 : (2 * a * b) / (a + b);
  };
  return (2 * u * u * u - 3 * u * u + 1) * values[i] + (u * u * u - 2 * u * u + u) * span * slope(i) +
    (-2 * u * u * u + 3 * u * u) * values[i + 1] + (u * u * u - u * u) * span * slope(i + 1);
}

/**
 * GETTING UP. He does not swing from lying to standing as one piece: he gets up the way a body
 * does, in beats, and each beat is a time in the rise (0..1).
 *  - face down: both palms go down beside the chest, he presses his chest up off them, his feet
 *    come in under his hips, he comes off his hands onto his feet, and stands;
 *  - face up: his heels draw in, he sits up off a hand posted behind each hip, rocks forward over
 *    his feet, and stands;
 *  - already on his knees or his seat: his feet come under him and he stands.
 * The game's own crouch, press and stride pose (BailGetUpPose) bends his back, his head and his
 * limbs through it; this places his trunk, and holds his hands and his feet on the floor.
 */
type RiseMode = 'prone' | 'supine' | 'crouch';
const RISE = {
  /** Lying more laid out than this (0 upright .. 1 flat) is a get-up off the floor. */
  laidOut: 0.35,
  /** The chest facing the floor less squarely than this is a get-up from his back. */
  faceUp: 0.3,
  /** The landed pose is levelled (a roll off his side onto his front or his back) by this time. */
  level: 0.28,
  /** His limbs have left the fallen pose for the get-up's by this time. */
  limbs: 0.3,
  /** He turns to where the game faces him from this time on, as he stands. */
  turn: 0.62,
  prone: {
    at: [0, 0.14, 0.34, 0.5, 0.7, 1],
    /** The trunk's lean from upright (radians), after the lean he landed in. */
    pitch: [1.05, 0.78, 0.42, 0],
    /** His hips over the floor, as a share of where they stand; after the height they landed at. */
    hips: [0.4, 0.46, 0.7, 1],
    hands: [0.09, 0.17, 0.5, 0.6],
    feet: [0.3, 0.5],
    lift: 0.16,
    travel: [0.22, 0.52],
  },
  supine: {
    at: [0, 0.1, 0.36, 0.56, 0.74, 1],
    // (the game's own gather curls his back over his knees as well: with more lean than this in
    // the trunk too, his head went to the floor between them)
    pitch: [-0.62, 0.2, 0.15, 0],
    hips: [0, 0.5, 0.76, 1],
    hands: [0.1, 0.18, 0.5, 0.6],
    feet: [0.08, 0.4],
    lift: 0,
    travel: [0.36, 0.58],
  },
  crouch: { feet: [0, 0.36], lift: 0.08, travel: [0.05, 0.5] },
  /** The second foot follows the first by this much of the rise: nothing is done by both sides at once. */
  stagger: 0.045,
  /** Feet are held from here (after the limbs have left the fallen pose) to here (the standing pose's own soles). */
  hold: [0.05, 0.15, 0.94, 1],
} as const;

/** How much of a segment's elastic amplitude a landing takes off it, and how much its recoil gives back. */
const STRAIN = { hit: 0.55, recoil: 0.45 } as const;

/** Boundary between articulated world points and the existing editable rig.
 * The rig supplies limb lengths, entry twist and proportions at each release. */
export class SkaterRagdollRig {
  readonly body = new SkaterRagdoll();
  readonly orientation = new Quaternion();
  readonly angularVelocity = new Vector3();
  private readonly riseOrientation = new Quaternion();
  private readonly riseNormal = new Vector3(0, 1, 0);
  private readonly riseTrunk = new Vector3();
  private prone = 0;
  private readonly headingTurn = new Quaternion();
  private remainingLimbBlend = 1;
  private readonly riseHip = new Vector3();
  private readonly riseTarget = new Vector3();
  private readonly before = new Quaternion();
  // ---- the get-up (see RISE)
  private riseMode: RiseMode = 'crouch';
  private risePitch = 0; // the trunk's lean when the rise began: + onto his front, - onto his back
  private riseHipHeight = 0; // his hips over the floor then
  private riseReach = 1; // where his hips stand over the floor: the get-up's unit of length
  private readonly riseKeys = [0, 0, 0, 0, 0, 0];
  private riseFloor: BailSurface | null = null;
  private readonly riseForward = new Vector3(0, 0, 1); // the way he will face as he comes up: along the body as it lies
  private readonly riseResidual = new Quaternion(); // what the landed pose differs by from lying square along it
  private readonly riseFrame = new Quaternion(); // upright, facing the way he faces now
  private readonly riseBody = new Quaternion(); // the trunk, in the world, now
  private readonly riseRoot = new Vector3();
  private readonly footFrom = [new Vector3(), new Vector3()]; // each ankle where it landed, from the root
  private readonly footTo = [new Vector3(), new Vector3()]; // ...and where it stands, in the standing frame
  private readonly footGoal = [new Vector3(), new Vector3()]; // ...and where it is held now, in the world
  private readonly footWeight = [0, 0];
  private readonly footTurn = [0, 0];
  private readonly footLanded = [new Quaternion(), new Quaternion()]; // each foot as it landed, in the world
  private readonly footStood = [new Quaternion(), new Quaternion()]; // ...and as it stands, in the standing frame
  private readonly handGoal = [new Vector3(), new Vector3()]; // each palm on the floor, from the root
  private handsDown = false;
  private handWeight = 0;
  private readonly basisX = new Vector3();
  private readonly basisZ = new Vector3();
  private readonly swing = new Quaternion();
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
  // ---- his own proportions, whichever way up he is (see rigid)
  private rigidRider: Object3D | null = null;
  private readonly bodyScale = new Vector3(1, 1, 1);
  private readonly unturn = new Quaternion();
  private readonly lie = new Vector3();
  private readonly riseLengthFactors: Record<string, number> = {};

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
    if (rider.parent) this.bodyScale.copy(rider.parent.scale);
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
    this.releaseRigid();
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
    this.releaseRigid();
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

  /**
   * HIS OWN PROPORTIONS, WHICHEVER WAY UP HE IS. The rider is drawn inside a frame that is not
   * square: the character's proportions are a scale on the node over him, taller than it is wide.
   * A turn made inside such a frame is not a turn of what is seen. It is a shear: laid flat he was
   * a seventh shorter and as much thicker, every limb changed length as it swung through a fall,
   * and nothing in him stayed square to itself.
   *  - So the turn of the whole of him is made outside that frame: his own matrix is the turn
   *    carried through the scale (inverse scale, turn, scale), and what is seen is his standing
   *    shape, turned. He is given his ordinary matrix back whenever the rig is restored.
   *  - And each segment that swings on him keeps its standing length, whichever way it lies in his
   *    own frame (`standing`): its length control makes up what the frame would take or add.
   */
  private rigid(rider: Object3D): void {
    const s = rider.parent?.scale;
    if (!s || (Math.abs(s.x - s.y) < 1e-5 && Math.abs(s.y - s.z) < 1e-5)) return;
    rider.matrixAutoUpdate = false;
    this.rigidRider = rider;
    const m = rider.matrix.makeRotationFromQuaternion(rider.quaternion).elements;
    const k = [s.x, s.y, s.z];
    for (let column = 0; column < 3; column++)
      for (let row = 0; row < 3; row++) m[column * 4 + row] *= k[column] / k[row];
    rider.matrix.setPosition(rider.position);
    rider.matrixWorldNeedsUpdate = true;
  }

  /** After anything else has moved him this frame (the skin's lift off a floor). */
  resettle(rider: Object3D): void {
    if (this.rigidRider === rider) this.rigid(rider);
  }

  private releaseRigid(): void {
    if (!this.rigidRider) return;
    this.rigidRider.matrixAutoUpdate = true;
    this.rigidRider = null;
  }

  /** What a segment's length control is to be, for it to be as long as it stands: `along` is its line in the world. */
  private standing(along: Vector3, turned: Quaternion): number {
    const s = this.bodyScale;
    if (Math.abs(s.x - s.y) < 1e-5 && Math.abs(s.y - s.z) < 1e-5) return 1;
    const length = along.length();
    if (length < 1e-6) return 1;
    along.applyQuaternion(turned);
    return (s.y * Math.hypot(along.x / s.x, along.y / s.y, along.z / s.z)) / length;
  }

  strain(): Record<string, number> {
    const p = this.body.points;
    this.unturn.copy(this.orientation).invert();
    // (what the pose he was in had left in each segment is let go in the first moments of the fall: it is not his for the length of it)
    const kept = 1 - smooth(this.body.age / 0.18);
    for (let i = 0; i < ELASTIC_LENGTH_CONTROLS.length; i++) {
      const [id, region] = ELASTIC_LENGTH_CONTROLS[i];
      const part = loadedPart[i],
        hit = this.body.pressure[part];
      const elapsed = this.body.age - this.body.contactTimes[part];
      const recoil =
        this.body.contactTimes[part] < 0
          ? 0
          : Math.sin(Math.min(Math.PI, elapsed * 13)) * Math.exp(-7 * elapsed);
      // The segment's line: the trunk from between his hips to between his shoulders, a limb from its joint to the next.
      if (i === 0)
        this.lie.fromArray(p, 6).add(this.mark.fromArray(p, 15)).sub(this.mark.fromArray(p, 24)).sub(this.mark.fromArray(p, 33));
      else this.lie.fromArray(p, part * 3).sub(this.mark.fromArray(p, (part - 1) * 3));
      // (A hit shortens the part it lands on and the recoil lengthens it, and no more than a body shows: STRAIN.)
      this.deformations[id] =
        (1 + ((this.releaseLengths[id] ?? 1) - 1) * kept) * this.standing(this.lie, this.unturn) *
        (1 + this.elasticity[region] * (recoil * STRAIN.recoil - Math.min(1, hit) * STRAIN.hit));
    }
    return this.deformations;
  }

  /**
   * Getting up, his segments keep their standing lengths as his limbs come round from where they lay
   * (`weight` 1), and are given back to the game's own pose as he comes onto his feet (0): factors on
   * the pose's own length controls. Read after the pose, before his hands and feet are held.
   */
  riseLengths(joints: readonly (Object3D | null)[], rider: Object3D, weight: number): Readonly<Record<string, number>> {
    rider.updateWorldMatrix(true, true);
    rider.getWorldQuaternion(this.unturn).invert();
    for (let i = 0; i < ELASTIC_LENGTH_CONTROLS.length; i++) {
      const part = loadedPart[i];
      if (i === 0) {
        joints[2]!.getWorldPosition(this.lie).add(joints[5]!.getWorldPosition(this.mark))
          .sub(joints[8]!.getWorldPosition(this.mark)).sub(joints[11]!.getWorldPosition(this.mark));
      } else joints[part]!.getWorldPosition(this.lie).sub(joints[part - 1]!.getWorldPosition(this.mark));
      this.riseLengthFactors[ELASTIC_LENGTH_CONTROLS[i][0]] = 1 + (this.standing(this.lie, this.unturn) - 1) * clamp(weight, 0, 1);
    }
    return this.riseLengthFactors;
  }

  /** The floor's height under a point: the surface the rise began on, or its plane where that has ended. */
  private floorAt(x: number, z: number, root: Vector3): number {
    const floor = this.riseFloor;
    if (!floor) return root.y;
    const n = floor.normal;
    const predicted = floor.y - ((x - root.x) * n.x + (z - root.z) * n.z) / n.y;
    const y = bailSurfaceHeight(floor, x, predicted, z);
    return Number.isFinite(y) ? y : predicted;
  }

  /** Upright on the floor, facing along `forward`. */
  private facing(forward: Vector3, out: Quaternion): Quaternion {
    const n = this.riseNormal;
    this.basisZ.copy(forward).addScaledVector(n, -forward.dot(n));
    if (this.basisZ.lengthSq() < 1e-6) this.basisZ.set(0, 0, 1).addScaledVector(n, -n.z);
    this.basisZ.normalize();
    this.basisX.crossVectors(n, this.basisZ).normalize();
    return out.setFromRotationMatrix(this.frame.makeBasis(this.basisX, n, this.basisZ));
  }

  beginRise(
    joints: readonly (Object3D | null)[],
    rider: Object3D,
    root: Vector3,
    floor: BailSurface | null,
  ): void {
    this.riseSamples = 0;
    rider.getWorldQuaternion(this.riseOrientation);
    this.remainingLimbBlend = 1;
    joints.forEach((node, i) => { if (node) this.appliedAngles[i].copy(node.quaternion); });
    this.riseFloor = floor && floor.normal.y >= 0.45 ? floor : null;
    const n = this.riseNormal.copy(this.riseFloor?.normal ?? Object3D.DEFAULT_UP).normalize();
    joints[8]!.getWorldPosition(this.riseHip);
    this.riseHip.lerp(joints[11]!.getWorldPosition(this.mark), 0.5);
    this.riseHipHeight = Math.max(0.04, this.riseHip.y - this.floorAt(this.riseHip.x, this.riseHip.z, root));
    this.riseHip.sub(root);
    this.riseTrunk.copy(joints[2]!.getWorldPosition(this.from)).lerp(joints[5]!.getWorldPosition(this.to), .5);
    this.riseTrunk.sub(root).sub(this.riseHip).normalize();
    const upright = this.riseTrunk.dot(n);
    this.prone = clamp((.78 - upright) / .42, 0, 1);
    // Which way up he lies: his chest to the floor, or his back.
    const anterior = this.to.set(0, 0, 1).applyQuaternion(this.riseOrientation);
    const face = anterior.dot(n);
    this.riseMode = this.prone < RISE.laidOut ? 'crouch' : face < RISE.faceUp ? 'prone' : 'supine';
    // He comes up facing along the body as it lies: the way his head points off his front, his
    // feet off his back.
    this.riseForward.copy(this.riseMode === 'crouch' ? anterior : this.riseTrunk);
    if (this.riseMode === 'supine') this.riseForward.negate();
    this.riseForward.addScaledVector(n, -this.riseForward.dot(n));
    if (this.riseForward.lengthSq() < 0.02) this.riseForward.copy(anterior).addScaledVector(n, -anterior.dot(n));
    if (this.riseForward.lengthSq() < 0.02) this.riseForward.set(0, 0, 1);
    this.riseForward.normalize();
    this.risePitch = Math.acos(clamp(upright, -1, 1)) * (this.riseTrunk.dot(this.riseForward) >= 0 ? 1 : -1);
    // (lying square along that heading at that lean: what the landed pose differs by is mostly a
    // roll onto his side, and it is taken out as he gathers himself)
    this.facing(this.riseForward, this.riseFrame);
    this.swing.setFromAxisAngle(X_AXIS, this.risePitch);
    this.riseResidual.copy(this.riseFrame).multiply(this.swing).invert().premultiply(this.riseOrientation);
    for (let k = 0; k < 2; k++) {
      const ankle = joints[k ? 13 : 10]!;
      ankle.getWorldPosition(this.footFrom[k]).sub(root);
      ankle.getWorldQuaternion(this.footLanded[k]);
      this.footWeight[k] = 0;
    }
    this.handsDown = false;
    this.handWeight = 0;
  }

  /** Hold each foot, and each palm while it is down, where the get-up has it. Solved after the
   * pose and after segment lengths: gameplay never reads it. */
  plantRise(joints: readonly (Object3D | null)[], _phase: number): void {
    const reach = this.riseReach;
    const front = this.normal.set(0, 0, 1).applyQuaternion(this.riseBody);
    const side = this.basisX.set(1, 0, 0).applyQuaternion(this.riseBody);
    const top = this.basisZ.set(0, 1, 0).applyQuaternion(this.riseBody);
    joints[8]!.getWorldPosition(this.mark).lerp(joints[11]!.getWorldPosition(this.to), 0.5);
    const hipSide = this.mark.dot(side);
    for (let k = 0; k < 2; k++) {
      const weight = this.footWeight[k];
      if (weight < 0.002) continue;
      const hip = joints[k ? 11 : 8]!, knee = joints[k ? 12 : 9]!, ankle = joints[k ? 13 : 10]!;
      hip.getWorldPosition(this.from);
      const out = this.from.dot(side) >= hipSide ? 1 : -1;
      // A knee points off the front of him: at the floor while he lies on it, ahead of him as he stands.
      this.to.copy(this.from).addScaledVector(front, 0.9 * reach).addScaledVector(side, out * 0.25 * reach);
      solveTwoBoneIk({
        root: hip, mid: knee, end: ankle, effector: ankle, target: this.footGoal[k], pole: this.to,
        weight, accountForParentScale: true, tolerance: 0.003,
      });
      // The foot itself: as it landed, turning flat and to the front as it comes under him.
      this.swing.copy(this.riseFrame).multiply(this.footStood[k]);
      this.turn.copy(this.footLanded[k]).slerp(this.swing, this.footTurn[k]);
      ankle.parent!.getWorldQuaternion(this.swing).invert();
      ankle.quaternion.slerp(this.swing.multiply(this.turn), weight);
    }
    if (this.handWeight < 0.002) return;
    joints[2]!.getWorldPosition(this.mark).lerp(joints[5]!.getWorldPosition(this.to), 0.5);
    const shoulderSide = this.mark.dot(side);
    for (let i = 0; i < 2; i++) {
      const shoulder = joints[i ? 5 : 2]!, elbow = joints[i ? 6 : 3]!, wrist = joints[i ? 7 : 4]!;
      shoulder.getWorldPosition(this.from);
      const out = this.from.dot(side) >= shoulderSide ? 1 : -1;
      // Elbows out and back: toward his feet under a press, behind him when he sits up off his hands.
      this.to.copy(this.from).addScaledVector(side, out * 0.5 * reach)
        .addScaledVector(top, -(this.riseMode === 'prone' ? 0.35 : 0.15) * reach)
        .addScaledVector(front, -(this.riseMode === 'prone' ? 0.25 : 0.5) * reach);
      this.mark.copy(this.handGoal[i]).add(this.riseRoot);
      solveTwoBoneIk({
        root: shoulder, mid: elbow, end: wrist, effector: this.markers[i ? 7 : 4]!, target: this.mark, pole: this.to,
        weight: this.handWeight, accountForParentScale: true, tolerance: 0.003,
      });
    }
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
    if (phase >= 0) {
      this.poseRise(joints, rider, clamp(phase, 0, 1), root);
      return;
    }
    // The simulated body: each joint as the solver has it, hung from the pivots it was released on.
    const p = this.body.points;
    this.riseTarget.fromArray(p, 24).lerp(this.from.fromArray(p, 33), 0.5);
    this.before.copy(this.orientation);
    this.posed = joints;
    const elapsed = Math.max(0, this.body.age - this.lastPoseAge);
    this.lastPoseAge = this.body.age;
    // The pose he was let go from had moved his pivots (a wide stance on the deck sets his hips a third
    // wider apart, and shrugs his shoulders). They are not his for the fall: they go back to the rig's own
    // in its first moments, and his legs and arms hang from where a body has them.
    const home = 1 - Math.exp(-elapsed / 0.08);
    this.carriers.forEach((node, i) => {
      if (!node) return;
      this.baseCarrierPos[i].copy(node.position);
      node.position.copy(this.entryCarrierPos[i].lerp(this.baseCarrierPos[i], home));
      if (this.baseCarrierQ[i]) {
        this.baseCarrierQ[i].copy(node.quaternion);
        node.quaternion.copy(this.entryCarrierQ[i].slerp(this.baseCarrierQ[i], home));
      }
    });
    for (let i = 0; i < joints.length; i++) {
      const node = joints[i];
      if (!node) continue;
      this.saved[i].copy(node.quaternion);
      node.quaternion.copy(this.entryAngles[i]);
    }
    rider.parent!.getWorldQuaternion(this.turn).invert();
    rider.quaternion.copy(this.turn.multiply(this.before));
    this.rigid(rider);
    joints[8]!.getWorldPosition(this.from);
    joints[11]!.getWorldPosition(this.to);
    this.mark.copy(this.from).lerp(this.to, 0.5);
    this.to.copy(this.riseTarget);
    rider.parent!.worldToLocal(this.to);
    rider.parent!.worldToLocal(this.mark);
    rider.position.add(this.to.sub(this.mark));
    this.rigid(rider);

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
      this.rigid(rider);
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
        this.rigid(rider);
      }
    }
  }

  /** One frame of the get-up at time `t` of it (0..1). On arrival the rig holds the game's own
   * pose for the frame, which is what he is doing when this is over: that is read first. */
  private poseRise(joints: readonly (Object3D | null)[], rider: Object3D, t: number, root: Vector3): void {
    const n = this.riseNormal, mode = this.riseMode;
    this.riseRoot.copy(root);
    // ---- standing: which way he faces, where his hips are, where and how each foot stands
    rider.getWorldQuaternion(this.turn);
    const stoodInverse = this.before.copy(this.turn).invert();
    joints[8]!.getWorldPosition(this.riseTarget).lerp(joints[11]!.getWorldPosition(this.mark), 0.5);
    const stoodHeight = Math.max(0.2, this.riseTarget.y - this.floorAt(this.riseTarget.x, this.riseTarget.z, root));
    this.riseReach = stoodHeight;
    this.riseTarget.sub(root);
    for (let k = 0; k < 2; k++) {
      const ankle = joints[k ? 13 : 10]!;
      ankle.getWorldPosition(this.footTo[k]).sub(root).applyQuaternion(stoodInverse);
      ankle.getWorldQuaternion(this.footStood[k]).premultiply(stoodInverse);
    }
    this.normal.set(0, 0, 1).applyQuaternion(this.turn);
    this.normal.addScaledVector(n, -this.normal.dot(n));
    if (this.normal.lengthSq() < 1e-4) this.normal.copy(this.riseForward);
    else this.normal.normalize();
    // ---- the way he faces: along the body as it lay, turning to that as he stands
    const angle = Math.atan2(this.to.crossVectors(this.riseForward, this.normal).dot(n), this.riseForward.dot(this.normal));
    this.headingTurn.setFromAxisAngle(n, angle * smooth((t - RISE.turn) / (1 - RISE.turn)));
    this.from.copy(this.riseForward).applyQuaternion(this.headingTurn);
    this.facing(this.from, this.riseFrame);
    // ---- his lean, and his hips over the floor (as a share of where they stand)
    const lean = this.risePitch, low = this.riseHipHeight / stoodHeight;
    let pitch: number, hips: number;
    const keys = this.riseKeys;
    if (mode === 'prone') {
      const c = RISE.prone;
      keys[0] = keys[1] = lean;
      for (let i = 0; i < 4; i++) keys[i + 2] = Math.min(lean, c.pitch[i]);
      pitch = through(c.at, keys, t);
      keys[0] = keys[1] = low;
      for (let i = 0; i < 4; i++) keys[i + 2] = Math.max(low, c.hips[i]);
      hips = through(c.at, keys, t);
    } else if (mode === 'supine') {
      const c = RISE.supine;
      keys[0] = keys[1] = lean;
      keys[2] = Math.max(lean, c.pitch[0]);
      for (let i = 1; i < 4; i++) keys[i + 2] = c.pitch[i];
      pitch = through(c.at, keys, t);
      keys[0] = keys[1] = low;
      for (let i = 0; i < 4; i++) keys[i + 2] = Math.max(low, c.hips[i]);
      hips = through(c.at, keys, t);
    } else {
      // (on his knees or his seat: over his feet with a little lean into it, and up)
      pitch = lean * (1 - smooth(t / 0.8)) + 0.2 * Math.sin(Math.PI * smooth(t));
      hips = low + (1 - low) * smooth((t - 0.12) / 0.88);
    }
    const c = RISE[mode];
    // ---- the trunk: the landed pose levelled, then lying square, leaning as the beat has it
    this.swing.setFromAxisAngle(X_AXIS, pitch);
    this.riseBody.identity().slerp(this.riseResidual, 1 - smooth(t / RISE.level)).multiply(this.riseFrame).multiply(this.swing);
    // ---- his limbs leave the fallen pose for the game's own (its crouch, press and stride)
    const limbT = clamp(t / RISE.limbs, 0, 1);
    const recoveryWeight = 1 - limbT * limbT * (3 - 2 * limbT);
    // Advance from the preceding rendered rotation. Slerping from the
    // original fallen arm every tick can reverse the whole arc when the
    // moving stand-up target crosses a quaternion half-turn.
    const advance = this.remainingLimbBlend > 0 ? clamp(1 - recoveryWeight / this.remainingLimbBlend, 0, 1) : 1;
    this.remainingLimbBlend = recoveryWeight;
    this.posed = joints;
    this.carriers.forEach((node, i) => {
      if (!node) return;
      this.baseCarrierPos[i].copy(node.position);
      node.position.lerp(this.entryCarrierPos[i], recoveryWeight);
      if (this.baseCarrierQ[i]) {
        this.baseCarrierQ[i].copy(node.quaternion);
        this.entryCarrierQ[i].slerp(this.baseCarrierQ[i], advance);
        node.quaternion.copy(this.entryCarrierQ[i]);
      }
    });
    for (let i = 0; i < joints.length; i++) {
      const node = joints[i];
      if (!node) continue;
      this.saved[i].copy(node.quaternion);
      node.quaternion.copy(this.appliedAngles[i].slerp(this.saved[i], advance));
    }
    rider.parent!.getWorldQuaternion(this.turn).invert();
    rider.quaternion.copy(this.turn.multiply(this.riseBody));
    this.rigid(rider);
    // ---- his hips: from where they landed to where they stand, at the beat's height
    const travel = smooth((t - c.travel[0]) / (c.travel[1] - c.travel[0]));
    this.to.copy(this.riseHip).lerp(this.riseTarget, travel).add(root);
    this.to.y = this.floorAt(this.to.x, this.to.z, root) + hips * stoodHeight;
    joints[8]!.getWorldPosition(this.from);
    this.mark.copy(this.from).lerp(joints[11]!.getWorldPosition(this.normal), 0.5);
    rider.parent!.worldToLocal(this.to);
    rider.parent!.worldToLocal(this.mark);
    rider.position.add(this.to.sub(this.mark));
    this.rigid(rider);
    // ---- where each foot is held: where it landed, then in under him to where it stands
    const lead = this.footFrom[0].dot(this.riseForward) >= this.footFrom[1].dot(this.riseForward) ? 0 : 1;
    const hold = RISE.hold;
    const held = smooth((t - hold[0]) / (hold[1] - hold[0])) * (1 - smooth((t - hold[2]) / (hold[3] - hold[2])));
    for (let k = 0; k < 2; k++) {
      const late = k === lead ? 0 : RISE.stagger;
      const u = smooth((t - c.feet[0] - late) / (c.feet[1] - c.feet[0]));
      this.footGoal[k].copy(this.footTo[k]).applyQuaternion(this.riseFrame).lerp(this.footFrom[k], 1 - u).add(root)
        .addScaledVector(n, c.lift * stoodHeight * Math.sin(Math.PI * u));
      this.footTurn[k] = u;
      this.footWeight[k] = held;
    }
    // ---- and each palm, while it is down
    if (mode === 'crouch') {
      this.handWeight = 0;
      return;
    }
    const h = RISE[mode].hands;
    this.handWeight = smooth((t - h[0]) / (h[1] - h[0])) * (1 - smooth((t - h[2]) / (h[3] - h[2])));
    if (this.handsDown || t < h[0]) return;
    // Where they go down is fixed once, from where his shoulders (or, off his back, his hips) are then.
    this.handsDown = true;
    this.basisX.set(1, 0, 0).applyQuaternion(this.riseFrame);
    joints[2]!.getWorldPosition(this.from);
    joints[5]!.getWorldPosition(this.to);
    const first = this.from.dot(this.basisX) >= this.to.dot(this.basisX) ? 1 : -1;
    joints[8]!.getWorldPosition(this.mark).lerp(joints[11]!.getWorldPosition(this.normal), 0.5);
    this.basisZ.set(0, 0, 1).applyQuaternion(this.riseFrame);
    for (let i = 0; i < 2; i++) {
      const out = i ? -first : first, goal = this.handGoal[i];
      if (mode === 'prone') goal.copy(i ? this.to : this.from).addScaledVector(this.basisX, out * 0.11 * stoodHeight)
        .addScaledVector(this.basisZ, 0.05 * stoodHeight);
      else goal.copy(this.mark).addScaledVector(this.basisX, out * 0.36 * stoodHeight)
        .addScaledVector(this.basisZ, -0.3 * stoodHeight);
      goal.y = this.floorAt(goal.x, goal.z, root) + 0.065;
      goal.sub(root);
    }
  }

}
