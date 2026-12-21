import { Box3, Matrix4, Mesh, Object3D, Quaternion, SkinnedMesh, Vector3, type BufferGeometry } from 'three';
import { legacyContactReplay, legacySkateMotionReplay } from '../boardRulesPolicy';
import { characterElasticityAmplitudes, ELASTIC_LENGTH_CONTROLS } from '../animation/elasticity';
import type { Rail } from '../rails';
import { bailSurfaceHeight, type BailSurface } from './bailSurface';
import { solveTwoBoneIk } from '../animation/ik';
import type { SolidSurface, WorldSolids } from '../worldSolids';
import { BailScenery } from './bailScenery';
import { CrateImpact, type CrateContact } from './crateImpact';
import { BODY_PARTS, HEAD_JOINT_POINT, SkaterRagdoll, type FallDirection } from './skaterRagdoll';

// Spine, chest, neck and head must precede their children in the skin hierarchy.
const boneOrder = [0, 14, 15, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13] as const;
const loadedPart = [0, 6, 3, 7, 4, 12, 9, 13, 10] as const;
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const X_AXIS = new Vector3(1, 0, 0);
// The controller has already found stable footing. Keep its contact plane
// through the same steep faces on which Player seats the shoes.
const riseSupport = (surface?: BailSurface | null): surface is BailSurface =>
  !!surface && surface.normal.y >= (legacyContactReplay() ? .45 : .3);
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
    // (by the time his feet are under him his hips are over them as high as a leg folds: RISE.fold)
    hips: [0.4, 0.56, 0.74, 1],
    /** His palms go down over the first two of these times and come up over the last two. */
    // (they are let go over a quarter of the get-up: his arms have a long way to go from there to where the game's
    // own pose swings them, and let go in a moment they were thrown there)
    hands: [0.02, 0.3, 0.46, 0.7],
    feet: [0.3, 0.52],
    lift: 0.14,
    travel: [0.22, 0.52],
  },
  supine: {
    at: [0, 0.1, 0.36, 0.56, 0.74, 1],
    // (the game's own gather curls his back over his knees as well: with more lean than this in
    // the trunk too, his head went to the floor between them)
    pitch: [-0.62, 0.2, 0.15, 0],
    hips: [0, 0.5, 0.76, 1],
    hands: [0.04, 0.3, 0.48, 0.72],
    feet: [0.08, 0.4],
    lift: 0,
    travel: [0.36, 0.58],
  },
  crouch: { feet: [0, 0.36], lift: 0.08, travel: [0.05, 0.5] },
  /** The second foot follows the first by this much of the rise: nothing is done by both sides at once. */
  stagger: 0.045,
  /** A foot that lay up off the floor (he lies on his front with a shin in the air, or with a leg over something)
   * comes down to the floor where it is before it comes in under him: from when it is first held, to this share of
   * its way in. (Taken straight from up there to where it stands, it went over the back of his own hips.) Down to
   * `tiptoe` over the floor, that is: an ankle as high as that is a shoe stood on its toe, which lies flat as it
   * comes in and not before. */
  lower: 0.35,
  tiptoe: 0.36,
  /** Feet are held from the first of the get-up (eased in over these few steps, as his hands are), and to the end:
   * the game's own get-up pose stands him on the points of his toes with his legs drawn short until its last
   * moments, and a foot let go to it before then went up off the floor and then down through it. (They used to be
   * taken hold of a tenth of the way in. Until then a foot went where his leg did as it left the fallen pose for
   * the game's: a hand's breadth into the floor and out again, and the whole of him was put up a hand's breadth
   * in a step to clear it.) */
  hold: [0, 0.05],
  /**
   * COMING IN TO STAND. His feet are wider apart through the squat than he stands (`stance`), and the game may face
   * him another way than he lay. Each foot takes one step from there to under its own hip as the game will stand
   * him: the one behind him from `from` over `span` of the rise, the other `stagger` after it, lifted on the way by
   * `lift` (m: least, a share of how far it goes, most). Over `exact` it goes from under his hip to the very place
   * the game's own pose has that ankle, so that what he is handed back as is where he already is.
   */
  gather: { from: 0.7, span: 0.16, stagger: 0.12, lift: [0.015, 0.12, 0.06], exact: [0.95, 1] },
  /** A leg he stands on is asked for no more than `most` of its length, and for all of it over these times: his
   * knees are straight as he arrives, as the pose he is handed back as has them. */
  lock: [0.9, 1],
  /**
   * Where his feet stand under him: `apart` hip-widths from each other (wider than his hips: he comes up through
   * a squat, and a foot coming in never passes under the hip over it), the leading one `lead` of his standing
   * height ahead of where he stands and the other `trail` behind it. They are places on the floor, the same from
   * the moment he lands to the moment he is on them. (They used to be wherever the game's own get-up pose had his
   * ankles, and that pose tucks his knees to his chest: a "planted" foot hung half a metre in the air and
   * wandered as far across it.)
   */
  stance: { apart: 1.7, lead: 0.08, trail: -0.05 },
  /**
   * A leg is never asked to fold shorter than this share of its length, hip to ankle: a foot that his hips have
   * come down on top of is moved out along the floor from under them. (Brought within a hand's breadth of his hip,
   * the knee had nowhere to be, and swung from over his hip to under it in a frame.)
   */
  fold: 0.42,
  /** ...and an arm no shorter than this share of its length, shoulder to wrist: the wrist of a held hand is kept
   * that far from its own shoulder. (Less than a leg: lying on his front his hands are by his shoulders, which is
   * where a press begins. It is his wrist that is measured and not his palm, which is a hand's length from it:
   * with his palm well clear, his wrist went a hand's breadth from the joint as his shoulder came by, the line from
   * one to the other turned a quarter of the way round in three steps, and his elbow, out at the end of his upper
   * arm, went round with it.) `grow` is how fast that reach is taken up by a hand that lay nearer (m/s): it is eased
   * out and not put out. */
  foldArm: 0.3,
  foldGrow: 1.2,
  /** A limb is asked for its reach as given up to `straight` of its length, and for never more than `most` of it. */
  straight: 0.88,
  most: 0.985,
  /** The most the plane a knee bends in turns in a step (radians): a knee comes round, it is not put somewhere. */
  kneeTurn: 0.16,
  /** The fastest a held foot is moved across the floor (m/s): it goes from where it was, and is never put somewhere.
   * And a held palm (`palm`): it has less far to go, and less reason to hurry. */
  pace: 8,
  palm: 4.5,
  /**
   * HIS HEAD COMES UP LAST. It lies as it landed until its own joint is this far up off the floor (m, from..to),
   * and is the game's own pose's by then, or by these times of the get-up at the latest. (His head is the largest
   * thing he has, half a metre from its joint to the back of it. Turned to how the game's pose holds it while his
   * shoulders were still on the floor, it went that far into the floor.)
   */
  head: { up: [0.3, 0.8], by: [0.5, 0.75], release: .14 },
  /** An elbow of an arm he leans on points up off the floor by this much while that shoulder is at the floor, and
   * by none of it once the shoulder is `low` over it (m): it is not under the floor his hand is on. */
  elbow: { up: 0.8, low: 0.45 },
  /** His knees and his elbows are not under the floor: the middle of each joint is at least this far over it (m),
   * which is what there is of him round it. A knee is square off his leg to the front of him, and lying on his front
   * with his hips a hand's breadth up that is into the floor, by more the more his leg is folded: it is turned up
   * about the line of his leg until it is clear. */
  joint: { knee: 0.13, elbow: 0.1 },
  /**
   * HIS TRUNK IS NOT LEANT INTO THE FLOOR. His chest, his neck and his shoulders are kept this far over the floor
   * (m), and the middle of his head `head` of its own roundness, by leaning him less: `most` at a time (radians),
   * and only for what is at least `lever` out from his hips across the floor. (He can come to rest head down with his hips in the air, on his hands and the top of his
   * head. Leant on from there as a body lying on its front, with its back curling over, the top of him went half a
   * metre into the floor.)
   */
  trunk: { clear: 0.13, lever: 0.15, most: 0.5, head: 0.9 },
  /** The game moving him along the floor as fast as this (m/s, from..to) lets his feet and hands go to its own stride. */
  moving: [0.5, 1.8],
  /** Over these times, what standing is goes from his own full height to the pose the game has him in at the end.
   * (Not before: until then that pose is on its toes, and where it is seated is where its toes are.) */
  stand: [0.86, 1],
} as const;

/** An object's matrix as its turn carried through its parent's scale (see SkaterRagdollRig.rigid): what is drawn is
 * its own shape, turned, and not that shape sheared by a frame that is not square. */
function rigidMatrix(this: Object3D): void {
  const s = this.parent?.scale, m = this.matrix.makeRotationFromQuaternion(this.quaternion).elements;
  if (s) {
    const k = [s.x, s.y, s.z];
    for (let column = 0; column < 3; column++)
      for (let row = 0; row < 3; row++) m[column * 4 + row] *= k[column] / k[row];
  }
  this.matrix.setPosition(this.position);
  this.matrixWorldNeedsUpdate = true;
}

/** The ways a head's surface is looked along for what stands out of its spheres: along each axis, and between them. */
const BULK_DIRECTIONS = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((z) => new Vector3(x, y, z))))
  .filter((v) => v.lengthSq() > 0).map((v) => v.normalize());
const BULK_DIR_COUNT = BULK_DIRECTIONS.length;
const BULK_DIR_X = new Float64Array(BULK_DIR_COUNT);
const BULK_DIR_Y = new Float64Array(BULK_DIR_COUNT);
const BULK_DIR_Z = new Float64Array(BULK_DIR_COUNT);
for (let d = 0; d < BULK_DIR_COUNT; d++) {
  BULK_DIR_X[d] = BULK_DIRECTIONS[d].x;
  BULK_DIR_Y[d] = BULK_DIRECTIONS[d].y;
  BULK_DIR_Z[d] = BULK_DIRECTIONS[d].z;
}
const bulkBestReach = new Float64Array(BULK_DIR_COUNT);
const bulkBestX = new Float64Array(BULK_DIR_COUNT);
const bulkBestY = new Float64Array(BULK_DIR_COUNT);
const bulkBestZ = new Float64Array(BULK_DIR_COUNT);
const bulkScratchMatA = new Matrix4();
const bulkScratchMatB = new Matrix4();
let bulkBoneMats = new Float64Array(32 * 16);

interface ShortsVertexTable {
  step: number;
  rigid: Int32Array;
  blended: Int32Array;
}

interface RigidBoxCache {
  geo: BufferGeometry;
  bone0Mat: Float64Array;
  morphInf: Float64Array;
  box: Box3;
}

const shortsVertexTables = new WeakMap<BufferGeometry, ShortsVertexTable>();
const shortsRigidBoxes = new WeakMap<SkinnedMesh, RigidBoxCache>();

const socketCacheMap = new WeakMap<Object3D, Map<string, Object3D>>();
function getCachedSocket(root: Object3D, name: string): Object3D | undefined {
  let map = socketCacheMap.get(root);
  if (!map) {
    map = new Map();
    socketCacheMap.set(root, map);
  }
  const cached = map.get(name);
  if (cached && cached.parent !== null) return cached;
  const found = root.getObjectByName(name);
  if (found) map.set(name, found);
  return found;
}

const poseAncestors: Object3D[] = [];
function updateMatrixWorldToStop(node: Object3D, stopAt: Object3D): void {
  if (node === stopAt) return;
  let len = 0;
  let cur: Object3D | null = node;
  while (cur && cur !== stopAt) {
    poseAncestors[len++] = cur;
    cur = cur.parent;
  }
  if (cur !== stopAt) {
    node.updateWorldMatrix(true, false);
    return;
  }
  for (let k = len - 1; k >= 0; k--) {
    const n = poseAncestors[k];
    if (n.matrixAutoUpdate) n.updateMatrix();
    n.matrixWorld.multiplyMatrices(n.parent!.matrixWorld, n.matrix);
    n.matrixWorldNeedsUpdate = false;
  }
}

/** The most the whole of him is raised to keep his skin out of the floor, and how fast that is let go (1/s). */
const SKIN = { most: 0.06, down: 12 } as const;

/** What the pose he was let go from had made of his proportions is let go over this long. */
const RELEASE_SECONDS = 0.22;
/** A fall taken up again out of a get-up (see pose): how fast a drawn joint comes round to the solver's at first
 * (rad/s), the time over which that rate grows e-fold (s), and how long until he is simply drawn as solved (s). */
const RESUME = { rate: 15, grows: 0.08, seconds: 0.3 } as const;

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
  private readonly standingUp = new Vector3();
  private bankHeading = 0;
  get risingOnBank(): boolean { return this.riseNormal.y < .99999 && !legacyContactReplay(); }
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
  private readonly footGoal = [new Vector3(), new Vector3()]; // ...and where it is held now, in the world
  private readonly footWeight = [0, 0];
  private readonly footTurn = [0, 0];
  private readonly footLanded = [new Quaternion(), new Quaternion()]; // each foot as it landed, in the world
  private readonly footStood = [new Quaternion(), new Quaternion()]; // ...and as it stands, in the standing frame
  private readonly handGoal = [new Vector3(), new Vector3()]; // each palm on the floor, from the root
  private handsDown = false;
  private handWeight = 0;
  private readonly handFrom = [new Vector3(), new Vector3()]; // each palm where it lay, from the root
  private readonly elbowAim = [new Vector3(), new Vector3()]; // the way each elbow points off the line from its shoulder to its palm
  private handReach = 0; // how far each palm has come from there to where it presses (0..1)
  private riseLeg = 0.9; // a leg's length, hip to ankle
  private riseAnkle = 0.12; // an ankle over its own sole
  private riseStand = 1.1; // his hips over the floor, stood straight
  private readonly plantFrame = new Quaternion(); // upright, facing the way he lay: where his feet stand is laid out in it
  private readonly footStand = [new Vector3(), new Vector3()]; // where each foot stands, in that frame, from the root
  private stanceSet = false;
  private readonly kneeAim = [new Vector3(), new Vector3()]; // the way each knee points off the line from its hip to its foot
  private readonly aimNow = new Vector3(); // (see aimClear)
  private readonly aimFoot = new Vector3();
  private readonly aimUp = new Vector3();
  private readonly aimRest = new Vector3();
  private readonly hipPosed = [new Vector3(), new Vector3()]; // each hip in the game's own pose, in the world
  private readonly footPosed = [new Vector3(), new Vector3()]; // ...and each ankle, stood on the floor as the game will stand it
  private readonly footYaw = [0, 0]; // how far each foot has turned from the way he lay to the way the game faces him
  private readonly legLength = [0.9, 0.9]; // each leg as long as it is drawn now, hip to ankle
  private reachMost: number = RISE.most; // the share of that a leg he stands on is asked for
  private riseRider: Object3D | null = null;
  private readonly headLanded = new Quaternion(); // his head as it lay, in the world
  private readonly headHeld = new Quaternion();
  private readonly asked = new Quaternion();
  private headUp = 0; // how far it has come from that to the game's own pose's (0..1): never back
  private readonly footAt = [new Vector3(), new Vector3()]; // where each foot is held, from the root (see holdFoot)
  private readonly footAtSet = [false, false];
  private readonly palmLanded = [new Quaternion(), new Quaternion()]; // each wrist as it lay, in the world
  private readonly palmFlat = [new Quaternion(), new Quaternion()]; // ...and with its palm flat on the floor, fingers ahead
  private readonly palmGrip = [new Vector3(), new Vector3()]; // from each wrist to its palm, in that wrist's own turn
  private readonly palmNow = new Quaternion();
  private readonly handAt = [new Vector3(), new Vector3()]; // where each hand is held by its wrist, from the root (see holdHand)
  private readonly handLeast = [0, 0]; // how far each wrist is kept from its shoulder so far (see holdHand)
  private readonly wristNow = new Vector3();
  private readonly handAtSet = [false, false];
  // Each held limb as it was solved last step (its two joints' own turns), right leg, left leg, right arm, left arm:
  // the next step's solve starts from that and not from the pose under it (see carryLimb).
  private readonly limbSolved = Array.from({ length: 12 }, () => new Quaternion());
  private readonly limbCarried = [false, false, false, false];
  private readonly limbPosed = [new Quaternion(), new Quaternion(), new Quaternion()];
  private readonly limbTurn = Array.from({ length: 12 }, () => new Quaternion()); // each held joint's turn from the pose's: see weigh
  private readonly limbTurned = new Array<boolean>(12).fill(false);
  private readonly weighed = new Quaternion();
  private riseDt = 1 / 60;
  private readonly heldWas = new Vector3();
  private readonly heldNow = new Vector3();
  private readonly heldMove = new Vector3();
  private readonly heldAcross = new Vector3();
  private readonly heldAhead = new Vector3();
  private readonly lastRiseRoot = new Vector3();
  private lastRiseT = -1;
  private riseMoving = 0; // 0 where the game holds him still, 1 where it is carrying him along
  private plantedThisStep = false; // a knee comes round once a step, however often that step is posed
  private readonly basisX = new Vector3();
  private readonly basisZ = new Vector3();
  private readonly swing = new Quaternion();
  private readonly swingAxis = new Vector3();
  readonly deformations: Record<string, number> = {};
  active = false;
  posedPhysics = false;
  private releaseLengths: Readonly<Record<string, number>> = {};
  rail: Rail | null = null;
  wall: Box3 | null = null;
  private crateImpact: CrateImpact | null = null;
  private readonly scenery = new BailScenery(this.body.world);
  private readonly pose = new Float64Array(BODY_PARTS.length * 3);
  private readonly landmarks = new Float64Array(31);
  private readonly fingertips = new Float64Array(12); // each glove's fingertips, then its knuckles
  private readonly posedPlaces: (Object3D | number)[] = [];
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
  private readonly releaseRoot = new Vector3();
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
  // Each joint's own place on its parent in the pose under the fall, and where the fall has it (see seat).
  private readonly savedPlace = Array.from({ length: 16 }, () => new Vector3());
  private readonly heldPlace = Array.from({ length: 16 }, () => new Vector3());
  private readonly seated = new Array<boolean>(16).fill(false);
  // The skating clips translate and turn the hips, torso root and clavicles.
  // Physics joints hang from those authored pivots even after clip playback ends.
  private readonly carriers: (Object3D | null)[] = new Array(7).fill(null);
  private readonly entryCarrierPos = Array.from({ length: 7 }, () => new Vector3());
  private readonly baseCarrierPos = Array.from({ length: 7 }, () => new Vector3());
  // Where a pivot belongs on its parent (his own proportions), and where the fall has it now.
  private readonly homeCarrierPos = Array.from({ length: 7 }, () => new Vector3());
  private readonly heldCarrierPos = Array.from({ length: 7 }, () => new Vector3());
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
  private readonly cachedPelvisOut: number[] = [];
  private readonly cachedHeadOut: number[] = [];
  private readonly cachedHeadJointOut: number[] = [0, 0, 0];

  begin(
    joints: readonly (Object3D | null)[],
    rider: Object3D,
    root: Vector3,
    spin: Vector3,
    kind: FallDirection,
    resume = false,
    travel?: Vector3,
    home?: ReadonlyMap<Object3D, { readonly x: number; readonly y: number; readonly z: number }>,
  ): boolean {
    if (joints.slice(0, 14).some((node) => !node)) return false;
    this.crateImpact = null;
    this.skinLift = this.skinDropSpeed = 0;
    if (rider.parent) this.bodyScale.copy(rider.parent.scale);
    // The pose he is let go from can have moved a pivot on its parent: a stance on the deck sets his hip sockets a
    // third wider apart than his pelvis is, and a fall on foot draws his back a third longer. Those are the pose's,
    // not his. The body the solver is given has his own (`home`), so that what is simulated is what is drawn; and
    // what is drawn goes from the pose's to his own in the fall's first moments (poseRig), never in a frame.
    this.carriers[0] = joints[8]!.parent;
    this.carriers[1] = joints[0]!.parent;
    this.carriers[2] = joints[2]!.parent;
    this.carriers[3] = joints[5]!.parent;
    this.carriers[4] = joints[8];
    this.carriers[5] = joints[11];
    this.carriers[6] = joints[0];
    this.carriers.forEach((node, i) => {
      if (!node || node === rider || this.carriers.indexOf(node) !== i || (i < 4 && joints.includes(node))) {
        this.carriers[i] = null;
        return;
      }
      this.entryCarrierPos[i].copy(node.position);
      this.entryCarrierQ[i]?.copy(node.quaternion);
      this.homeCarrierPos[i].copy(home?.get(node) ?? node.position);
      this.heldCarrierPos[i].copy(node.position);
    });
    // (every joint the pose had moved on its parent, a segment it had drawn long or short among them, is where it
    // is his own while the solver's body is measured)
    this.posedPlaces.length = 0;
    home?.forEach((place, node) => {
      this.posedPlaces.push(node, node.position.x, node.position.y, node.position.z);
      node.position.set(place.x, place.y, place.z);
    });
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
      const marker = socket ? (getCachedSocket(node, socket) ?? node) : node;
      this.markers[i] = marker;
      marker.getWorldPosition(this.mark).toArray(this.pose, i * 3);
    }
    rider.updateWorldMatrix(true, false);
    for (const i of boneOrder) {
      const node = joints[i];
      if (!node) continue;
      updateMatrixWorldToStop(node, rider);
      this.entryAngles[i].copy(node.quaternion);
      this.entryX[i].setFromMatrixColumn(node.matrixWorld, 0);
      this.entryY[i].setFromMatrixColumn(node.matrixWorld, 1);
    }
    const landmarks = this.captureLandmarks(joints);
    const fingertips = this.captureFingertips(joints);
    const bulk = this.captureBulk(joints, rider);
    // (what is drawn is still the pose he was let go from)
    for (let k = 0; k < this.posedPlaces.length; k += 4)
      (this.posedPlaces[k] as Object3D).position.set(this.posedPlaces[k + 1] as number, this.posedPlaces[k + 2] as number, this.posedPlaces[k + 3] as number);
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
    this.lastPoseAge = 0;
    for (let i = 0; i < joints.length; i++) this.appliedAngles[i].copy(this.entryAngles[i]);
    if (resume) {
      joints[1]!.localToWorld(this.releasedHead.set(0, 0.3, 0)).sub(root);
      if (this.riseSamples < 2) this.headCarry.set(0, 0, 0);
      this.carriedHead.copy(this.releasedHead);
      this.carriedRate.copy(this.headCarry);
    }
    // A quiet release carries momentum along the deck. Deck yaw and the
    // last little foot flick can dominate the small angular signal there.
    const catchAlongTravel = travel && !resume && (kind === 'air' || kind === 'forward') &&
      Math.hypot(travel.x, travel.z) > .4 && Math.hypot(spin.x, spin.z) < 1.5;
    this.releaseRoot.copy(root);
    this.body.begin(this.pose, root, spin, kind,
      catchAlongTravel ? travel.x : -spin.z, catchAlongTravel ? travel.z : spin.x, travel, landmarks, fingertips, bulk,
      { x: this.entryX, y: this.entryY });
    if (resume && this.riseSamples >= 2) this.body.inheritMotion(this.riseVelocity);
    this.riseSamples = 0;
    this.frameQuaternion(this.bind).invert().multiply(this.orientation);
    this.angularVelocity.copy(spin);
    this.active = true;
    return true;
  }

  /**
   * What is drawn on his pelvis and his head beyond the spheres the solver gives them (SkaterRagdoll.begin's `bulk`).
   *  - His pelvis: whatever a skinned surface hangs on it and not on his thighs. His shorts are that: a sphere
   *    each side of his hips for their width.
   *  - His head: wherever its surface stands out of the two spheres along it (an ear, a quiff, a muzzle), a small
   *    sphere under that.
   */
  private captureBulk(joints: readonly (Object3D | null)[], rider: Object3D): { pelvis: number[]; head: number[]; headJoint: number[] } {
    const pelvis = this.cachedPelvisOut;
    const head = this.cachedHeadOut;
    pelvis.length = 0;
    head.length = 0;
    joints[1]!.getWorldPosition(this.mark);
    const headJoint = this.cachedHeadJointOut;
    headJoint[0] = this.mark.x; headJoint[1] = this.mark.y; headJoint[2] = this.mark.z;

    const hips = joints[8]!.parent!;
    hips.updateWorldMatrix(true, false);
    this.inverse.copy(hips.matrixWorld).invert();
    const scale = this.to.setFromMatrixScale(hips.matrixWorld), wide = scale.x, tall = scale.y, deep = scale.z;

    rider.traverseVisible((part) => {
      if (!(part instanceof SkinnedMesh) || part.skeleton.bones[0] !== hips) return;
      const position = part.geometry.getAttribute('position'), weights = part.geometry.getAttribute('skinWeight');
      if (!position || !weights) return;
      const skinIndex = part.geometry.getAttribute('skinIndex');
      const step = Math.max(1, Math.floor(position.count / 2400));

      let table = shortsVertexTables.get(part.geometry);
      if (!table || table.step !== step) {
        const rigidTmp: number[] = [];
        const blendedTmp: number[] = [];
        for (let i = 0; i < position.count; i += step) {
          const w0 = weights.getX(i);
          if (w0 < 0.5) continue;
          if (skinIndex && w0 >= 0.9999 && skinIndex.getX(i) === 0) rigidTmp.push(i);
          else blendedTmp.push(i);
        }
        table = { step, rigid: new Int32Array(rigidTmp), blended: new Int32Array(blendedTmp) };
        shortsVertexTables.set(part.geometry, table);
      }

      const rigid = table.rigid;
      const blended = table.blended;
      if (rigid.length === 0 && blended.length === 0) return;

      let minX = Infinity, minY = Infinity, minZ = Infinity;
      let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;

      if (!skinIndex) {
        bulkScratchMatA.multiplyMatrices(this.inverse, part.matrixWorld);
        for (let k = 0; k < rigid.length; k++) {
          part.getVertexPosition(rigid[k], this.mark).applyMatrix4(bulkScratchMatA);
          const x = this.mark.x, y = this.mark.y, z = this.mark.z;
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
          if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
        }
        for (let k = 0; k < blended.length; k++) {
          part.getVertexPosition(blended[k], this.mark).applyMatrix4(bulkScratchMatA);
          const x = this.mark.x, y = this.mark.y, z = this.mark.z;
          if (x < minX) minX = x; if (x > maxX) maxX = x;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
          if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
        }
      } else {
        const morphPosition = part.geometry.morphAttributes.position;
        const morphInfluences = part.morphTargetInfluences;
        const morphRelative = part.geometry.morphTargetsRelative;
        const activeMorphInf: number[] = [];
        const activeMorphAttr: (typeof position)[] = [];
        if (morphPosition && morphInfluences) {
          for (let mi = 0; mi < morphPosition.length; mi++) {
            const inf = morphInfluences[mi];
            if (inf) {
              activeMorphInf.push(inf);
              activeMorphAttr.push(morphPosition[mi]);
            }
          }
        }
        const activeMorphCount = activeMorphInf.length;

        // M_pre = hipsInv * part.matrixWorld * part.bindMatrixInverse
        bulkScratchMatA.multiplyMatrices(this.inverse, part.matrixWorld).multiply(part.bindMatrixInverse);
        const bones = part.skeleton.bones;
        const inverses = part.skeleton.boneInverses;
        const boneCount = bones.length;
        if (bulkBoneMats.length < boneCount * 16) bulkBoneMats = new Float64Array(boneCount * 16);
        for (let b = 0; b < boneCount; b++) {
          bulkScratchMatB.multiplyMatrices(bones[b].matrixWorld, inverses[b]).multiply(part.bindMatrix);
          bulkScratchMatB.premultiply(bulkScratchMatA);
          const e = bulkScratchMatB.elements;
          const off = b * 16;
          for (let j = 0; j < 16; j++) bulkBoneMats[off + j] = e[j];
        }

        if (rigid.length > 0) {
          const infLen = morphInfluences ? morphInfluences.length : 0;
          let rCache = shortsRigidBoxes.get(part);
          let rHit = rCache !== undefined && rCache.geo === part.geometry && rCache.morphInf.length === infLen;
          if (rHit && rCache) {
            const prev = rCache.bone0Mat;
            for (let j = 0; j < 16; j++) {
              if (Math.abs(prev[j] - bulkBoneMats[j]) > 1e-6) {
                rHit = false;
                break;
              }
            }
            if (rHit && morphInfluences) {
              for (let mi = 0; mi < infLen; mi++) {
                if (Math.abs(rCache.morphInf[mi] - morphInfluences[mi]) > 1e-6) {
                  rHit = false;
                  break;
                }
              }
            }
          }
          if (rHit && rCache) {
            minX = rCache.box.min.x; minY = rCache.box.min.y; minZ = rCache.box.min.z;
            maxX = rCache.box.max.x; maxY = rCache.box.max.y; maxZ = rCache.box.max.z;
          } else {
            const m0 = bulkBoneMats[0], m4 = bulkBoneMats[4], m8 = bulkBoneMats[8], m12 = bulkBoneMats[12];
            const m1 = bulkBoneMats[1], m5 = bulkBoneMats[5], m9 = bulkBoneMats[9], m13 = bulkBoneMats[13];
            const m2 = bulkBoneMats[2], m6 = bulkBoneMats[6], m10 = bulkBoneMats[10], m14 = bulkBoneMats[14];
            for (let k = 0; k < rigid.length; k++) {
              const i = rigid[k];
              let vx = position.getX(i), vy = position.getY(i), vz = position.getZ(i);
              if (activeMorphCount > 0) {
                let mx = 0, my = 0, mz = 0;
                for (let mi = 0; mi < activeMorphCount; mi++) {
                  const inf = activeMorphInf[mi], attr = activeMorphAttr[mi];
                  if (morphRelative) {
                    mx += attr.getX(i) * inf; my += attr.getY(i) * inf; mz += attr.getZ(i) * inf;
                  } else {
                    mx += (attr.getX(i) - vx) * inf; my += (attr.getY(i) - vy) * inf; mz += (attr.getZ(i) - vz) * inf;
                  }
                }
                vx += mx; vy += my; vz += mz;
              }
              const x = m0 * vx + m4 * vy + m8 * vz + m12;
              const y = m1 * vx + m5 * vy + m9 * vz + m13;
              const z = m2 * vx + m6 * vy + m10 * vz + m14;
              if (x < minX) minX = x; if (x > maxX) maxX = x;
              if (y < minY) minY = y; if (y > maxY) maxY = y;
              if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
            }
            if (!rCache || rCache.morphInf.length !== infLen) {
              rCache = { geo: part.geometry, bone0Mat: new Float64Array(16), morphInf: new Float64Array(infLen), box: new Box3() };
              shortsRigidBoxes.set(part, rCache);
            }
            rCache.geo = part.geometry;
            for (let j = 0; j < 16; j++) rCache.bone0Mat[j] = bulkBoneMats[j];
            if (morphInfluences) for (let mi = 0; mi < infLen; mi++) rCache.morphInf[mi] = morphInfluences[mi];
            rCache.box.min.set(minX, minY, minZ);
            rCache.box.max.set(maxX, maxY, maxZ);
          }
        }

        for (let k = 0; k < blended.length; k++) {
          const i = blended[k];
          let vx = position.getX(i), vy = position.getY(i), vz = position.getZ(i);
          if (activeMorphCount > 0) {
            let mx = 0, my = 0, mz = 0;
            for (let mi = 0; mi < activeMorphCount; mi++) {
              const inf = activeMorphInf[mi], attr = activeMorphAttr[mi];
              if (morphRelative) {
                mx += attr.getX(i) * inf; my += attr.getY(i) * inf; mz += attr.getZ(i) * inf;
              } else {
                mx += (attr.getX(i) - vx) * inf; my += (attr.getY(i) - vy) * inf; mz += (attr.getZ(i) - vz) * inf;
              }
            }
            vx += mx; vy += my; vz += mz;
          }
          let sx = 0, sy = 0, sz = 0;
          const w0 = weights.getX(i);
          if (w0 !== 0) {
            const o = skinIndex.getX(i) * 16;
            sx += w0 * (bulkBoneMats[o] * vx + bulkBoneMats[o + 4] * vy + bulkBoneMats[o + 8] * vz + bulkBoneMats[o + 12]);
            sy += w0 * (bulkBoneMats[o + 1] * vx + bulkBoneMats[o + 5] * vy + bulkBoneMats[o + 9] * vz + bulkBoneMats[o + 13]);
            sz += w0 * (bulkBoneMats[o + 2] * vx + bulkBoneMats[o + 6] * vy + bulkBoneMats[o + 10] * vz + bulkBoneMats[o + 14]);
          }
          const w1 = weights.getY(i);
          if (w1 !== 0) {
            const o = skinIndex.getY(i) * 16;
            sx += w1 * (bulkBoneMats[o] * vx + bulkBoneMats[o + 4] * vy + bulkBoneMats[o + 8] * vz + bulkBoneMats[o + 12]);
            sy += w1 * (bulkBoneMats[o + 1] * vx + bulkBoneMats[o + 5] * vy + bulkBoneMats[o + 9] * vz + bulkBoneMats[o + 13]);
            sz += w1 * (bulkBoneMats[o + 2] * vx + bulkBoneMats[o + 6] * vy + bulkBoneMats[o + 10] * vz + bulkBoneMats[o + 14]);
          }
          const w2 = weights.getZ(i);
          if (w2 !== 0) {
            const o = skinIndex.getZ(i) * 16;
            sx += w2 * (bulkBoneMats[o] * vx + bulkBoneMats[o + 4] * vy + bulkBoneMats[o + 8] * vz + bulkBoneMats[o + 12]);
            sy += w2 * (bulkBoneMats[o + 1] * vx + bulkBoneMats[o + 5] * vy + bulkBoneMats[o + 9] * vz + bulkBoneMats[o + 13]);
            sz += w2 * (bulkBoneMats[o + 2] * vx + bulkBoneMats[o + 6] * vy + bulkBoneMats[o + 10] * vz + bulkBoneMats[o + 14]);
          }
          const w3 = weights.getW(i);
          if (w3 !== 0) {
            const o = skinIndex.getW(i) * 16;
            sx += w3 * (bulkBoneMats[o] * vx + bulkBoneMats[o + 4] * vy + bulkBoneMats[o + 8] * vz + bulkBoneMats[o + 12]);
            sy += w3 * (bulkBoneMats[o + 1] * vx + bulkBoneMats[o + 5] * vy + bulkBoneMats[o + 9] * vz + bulkBoneMats[o + 13]);
            sz += w3 * (bulkBoneMats[o + 2] * vx + bulkBoneMats[o + 6] * vy + bulkBoneMats[o + 10] * vz + bulkBoneMats[o + 14]);
          }
          if (sx < minX) minX = sx; if (sx > maxX) maxX = sx;
          if (sy < minY) minY = sy; if (sy > maxY) maxY = sy;
          if (sz < minZ) minZ = sz; if (sz > maxZ) maxZ = sz;
        }
      }

      if (minX > maxX) return;
      const half = 0.5 * (maxX - minX) * wide, depth = 0.5 * (maxZ - minZ) * deep;
      const seat = Math.min(depth, half, 0.22);
      if (seat < 0.08 || half - seat < 0.04) return;
      // (only what is beside his hips. The same surface hangs as stiff as a bucket to his knees, and spheres for
      // the whole of that would be a thing he could not sit, kneel or fold over: it is let into the floor instead.)
      const middle = 0.5 * (maxX + minX), centre = 0.5 * (maxZ + minZ);
      for (const side of [-1, 1]) {
        hips.localToWorld(this.mark.set(middle + side * (half - seat) / wide, -0.4 * seat / tall, centre));
        pelvis.push(this.mark.x, this.mark.y, this.mark.z, seat);
      }
    });

    // ---- his head
    const skull = joints[1]!;
    skull.updateWorldMatrix(true, true);
    const radius = this.landmarks[30];
    if (radius > 0) {
      const c0x = this.landmarks[24], c0y = this.landmarks[25], c0z = this.landmarks[26];
      const c1x = this.landmarks[27], c1y = this.landmarks[28], c1z = this.landmarks[29];
      for (let d = 0; d < BULK_DIR_COUNT; d++) bulkBestReach[d] = -Infinity;
      skull.traverseVisible((part) => {
        if (!(part instanceof Mesh) || part instanceof SkinnedMesh) return;
        const position = part.geometry.getAttribute('position');
        if (!position) return;
        const m = part.matrixWorld.elements;
        const m0 = m[0], m4 = m[4], m8 = m[8], m12 = m[12];
        const m1 = m[1], m5 = m[5], m9 = m[9], m13 = m[13];
        const m2 = m[2], m6 = m[6], m10 = m[10], m14 = m[14];
        const step = Math.max(1, Math.floor(position.count / 2400));
        for (let i = 0; i < position.count; i += step) {
          const vx = position.getX(i), vy = position.getY(i), vz = position.getZ(i);
          const wx = m0 * vx + m4 * vy + m8 * vz + m12;
          const wy = m1 * vx + m5 * vy + m9 * vz + m13;
          const wz = m2 * vx + m6 * vy + m10 * vz + m14;
          for (let d = 0; d < BULK_DIR_COUNT; d++) {
            const reach = wx * BULK_DIR_X[d] + wy * BULK_DIR_Y[d] + wz * BULK_DIR_Z[d];
            if (reach > bulkBestReach[d]) {
              bulkBestReach[d] = reach;
              bulkBestX[d] = wx;
              bulkBestY[d] = wy;
              bulkBestZ[d] = wz;
            }
          }
        }
      });
      const small = 0.32 * radius;
      const rCoverSq = (radius + 0.03) * (radius + 0.03);
      const sCoverSq = (small + 0.03) * (small + 0.03);
      for (let d = 0; d < BULK_DIR_COUNT; d++) {
        if (!Number.isFinite(bulkBestReach[d])) continue;
        const ax = bulkBestX[d], ay = bulkBestY[d], az = bulkBestZ[d];
        let dx = ax - c0x, dy = ay - c0y, dz = az - c0z;
        if (dx * dx + dy * dy + dz * dz < rCoverSq) continue;
        dx = ax - c1x; dy = ay - c1y; dz = az - c1z;
        if (dx * dx + dy * dy + dz * dz < rCoverSq) continue;
        let dup = false;
        for (let k = 0; k < head.length; k += 4) {
          dx = ax - head[k]; dy = ay - head[k + 1]; dz = az - head[k + 2];
          if (dx * dx + dy * dy + dz * dz < sCoverSq) {
            dup = true;
            break;
          }
        }
        if (dup) continue;
        head.push(ax - BULK_DIR_X[d] * small, ay - BULK_DIR_Y[d] * small, az - BULK_DIR_Z[d] * small, small);
      }
    }
    return { pelvis, head, headJoint };
  }

  /**
   * Where each glove's fingers end when the hand is open: on from the knuckle the way the palm runs to it, by the
   * finger's own length. (Measured joint to joint, so a hand let go curled round nothing is as long as an open one.)
   * Nothing where a hand has no glove to measure.
   */
  private captureFingertips(joints: readonly (Object3D | null)[]): Float64Array | undefined {
    for (let h = 0; h < 2; h++) {
      const wrist = joints[h ? 7 : 4]!, side = h ? 'left' : 'right';
      const tip = getCachedSocket(wrist, 'socket-finger-middle-' + side);
      const knuckle = getCachedSocket(wrist, 'finger-middle-proximal-' + side);
      if (!tip || !knuckle) return undefined;
      let finger = 0;
      tip.getWorldPosition(this.from);
      for (let node = tip.parent; node; node = node.parent) {
        node.getWorldPosition(this.to);
        finger += this.to.distanceTo(this.from);
        this.from.copy(this.to);
        if (node === knuckle || node === wrist) break;
      }
      wrist.getWorldPosition(this.from);
      knuckle.getWorldPosition(this.to);
      this.mark.copy(this.to).sub(this.from);
      if (this.mark.lengthSq() < 1e-8) return undefined;
      this.to.addScaledVector(this.mark.normalize(), finger).toArray(this.fingertips, 3 * h);
      this.from.addScaledVector(this.mark, this.mark.dot(knuckle.getWorldPosition(this.normal).sub(this.from))).toArray(this.fingertips, 6 + 3 * h);
    }
    return this.fingertips;
  }

  private captureLandmarks(joints: readonly (Object3D | null)[]): Float64Array {
    const ends = [4, 7, 10, 13] as const;
    for (let k = 0; k < ends.length; k++)
      joints[ends[k]]!.getWorldPosition(this.mark).toArray(this.landmarks, k * 3);
    for (let side = 0; side < 2; side++) {
      const foot = joints[side === 0 ? 10 : 13]!;
      const name = side === 0 ? 'right' : 'left';
      const toe = getCachedSocket(foot, 'socket-toe-' + name);
      const heel = getCachedSocket(foot, 'socket-heel-' + name);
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
    this.crateImpact = null;
    this.scenery.clear();
    this.skinLift = this.skinDropSpeed = 0;
  }

  beginCrateImpact(
    contact: CrateContact, joints: readonly (Object3D | null)[], rider: Object3D,
    lengths: Readonly<Record<string, number>>, speed: number, airborne: boolean,
  ): void {
    this.wall = contact.box;
    this.crateImpact = new CrateImpact(contact, joints, rider, this.releaseRoot, lengths, speed, airborne);
  }

  /** Sample the final drawn pose, including contact correction. The next
   * tick belongs entirely to the free bodies, starting in this same pose. */
  recordCrateImpact(joints: readonly (Object3D | null)[], rider: Object3D, root: Vector3, dt: number): void {
    const impact = this.crateImpact;
    if (!impact || dt <= 0) return;
    rider.updateWorldMatrix(true, true);
    if (!impact.released) {
      impact.remember(joints);
      return;
    }
    const kind = impact.contact.kind === 'trip' ? 'forward' : 'back';
    this.begin(joints, rider, root, this.angularVelocity, kind);
    this.body.inheritImpact((...args) => impact.release(joints, dt, ...args));
    this.posedPhysics = true;
    this.releaseLengths = {};
  }

  /**
   * THE SKIN'S CLEARANCE. What is drawn is a little fuller than the spheres that are solved (his shorts, the soles
   * of his shoes), so lying on the floor it would sink into it by a few centimetres, and the whole of him is raised
   * by that much. It is that and no more: a hand's breadth at the most, and eased away again.
   * (Raised by all that any one point of him was under, he was thrown up a foot when his fingers met the floor at
   * speed, and then hung in the air over it with them resting on it.)
   */
  releaseSkinSupport(required: number, dt: number): number {
    if (dt <= 0) return this.skinLift;
    const want = clamp(required, 0, SKIN.most);
    if (want >= this.skinLift) {
      // (it is the moment something of him has come down on the floor: he is on it, not in it and coming out)
      this.skinLift = want;
      this.skinDropSpeed = 0;
      return this.skinLift;
    }
    const fade = Math.exp(-SKIN.down * dt);
    const left = this.skinLift - want, pull = this.skinDropSpeed + SKIN.down * left;
    this.skinLift = want + (left + pull * dt) * fade;
    this.skinDropSpeed = (this.skinDropSpeed - SKIN.down * pull * dt) * fade;
    if (this.skinLift - want < 1e-5) {
      this.skinLift = want;
      this.skinDropSpeed = 0;
    }
    return this.skinLift;
  }

  restore(): void {
    this.releaseRigid();
    if (!this.posed) return;
    for (let i = 0; i < this.posed.length; i++) {
      const node = this.posed[i];
      if (!node) continue;
      node.quaternion.copy(this.saved[i]);
      if (this.seated[i]) node.position.copy(this.savedPlace[i]);
    }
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
    skipSurface?: (surface: SolidSurface) => boolean,
  ): void {
    if (dt <= 0) return;
    this.supported = grounded;
    if (this.crateImpact) {
      this.crateImpact.step(dt);
      return;
    }
    if (wall) this.wall = wall;
    this.scenery.update(root, solids, floor, this.wall, this.rail, dt, !grounded, skipSurface);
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
    if (this.rigidRider !== rider) {
      this.releaseRigid();
      this.rigidRider = rider;
      // His matrix is still made from his position and his turn, whenever anything asks for it: the
      // renderer draws poses between two steps by moving both, and a matrix written once a step
      // would leave the whole of him a step ahead of his own limbs in every one of them.
      rider.updateMatrix = rigidMatrix;
    }
    rider.updateMatrix();
  }

  private releaseRigid(): void {
    const rider = this.rigidRider;
    if (!rider) return;
    this.rigidRider = null;
    delete (rider as { updateMatrix?: unknown }).updateMatrix;
    rider.updateMatrix();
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
    if (this.crateImpact) {
      this.crateImpact.lengths(this.deformations);
      return this.deformations;
    }
    const p = this.body.points;
    this.unturn.copy(this.orientation).invert();
    // (what the pose he was in had left in each segment is let go in the first moments of the fall: it is not his for the length of it)
    const kept = 1 - smooth(this.body.age / RELEASE_SECONDS);
    for (let i = 0; i < ELASTIC_LENGTH_CONTROLS.length; i++) {
      const [id, region] = ELASTIC_LENGTH_CONTROLS[i];
      const part = loadedPart[i],
        hit = this.body.pressure[part];
      const elapsed = this.body.age - this.body.contactTimes[part];
      const recoil =
        this.body.contactTimes[part] < 0
          ? 0
          : Math.sin(Math.min(Math.PI, elapsed * 13)) * Math.exp(-7 * elapsed);
      // Use the limb's own solved axis, the same one poseRig draws. Its contact marker
      // may lie past the wrist or ankle and turn independently with the hand or shoe.
      if (i === 0)
        this.lie.fromArray(p, 6).add(this.mark.fromArray(p, 15)).sub(this.mark.fromArray(p, 24)).sub(this.mark.fromArray(p, 33));
      else this.lie.copy(this.entryY[part - 1]).applyQuaternion(this.turn.fromArray(this.body.jointRotations, 4 * (part - 1)));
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
    this.riseFloor = riseSupport(floor) ? floor : null;
    const n = this.riseNormal.copy(this.riseFloor?.normal ?? Object3D.DEFAULT_UP).normalize();
    joints[8]!.getWorldPosition(this.riseHip);
    this.riseHip.lerp(joints[11]!.getWorldPosition(this.mark), 0.5);
    // Measure the push along the bank normal. A vertical ray directly
    // under a leaning hip can meet the curve a metre downhill of the feet.
    this.riseHipHeight = Math.max(.04, this.risingOnBank ? this.mark.copy(this.riseHip).sub(root).dot(n)
      : this.riseHip.y - this.floorAt(this.riseHip.x, this.riseHip.z, root));
    this.riseHip.sub(root);
    this.bankHeading = 0;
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
    let leg = 0, ankleHigh = 0;
    for (let k = 0; k < 2; k++) {
      const hip = joints[k ? 11 : 8]!, knee = joints[k ? 12 : 9]!, ankle = joints[k ? 13 : 10]!;
      hip.getWorldPosition(this.from);
      knee.getWorldPosition(this.to);
      ankle.getWorldPosition(this.footFrom[k]);
      leg += this.from.distanceTo(this.to) + this.to.distanceTo(this.footFrom[k]);
      ankleHigh += this.markers[k ? 13 : 10]!.getWorldPosition(this.mark).distanceTo(this.footFrom[k]);
      // The way his knee points as he lies: off the line from his hip to his foot. (A leg lying straight has no
      // such way: it is given the one a knee has, square off it toward the front of him.)
      this.mark.copy(this.footFrom[k]).sub(this.from);
      if (this.mark.lengthSq() > 1e-6) this.mark.normalize();
      this.kneeAim[k].copy(this.to).sub(this.from);
      this.kneeAim[k].addScaledVector(this.mark, -this.kneeAim[k].dot(this.mark));
      if (this.kneeAim[k].lengthSq() < 0.0025) {
        this.kneeAim[k].copy(anterior).addScaledVector(n, 0.25);
        this.kneeAim[k].addScaledVector(this.mark, -this.kneeAim[k].dot(this.mark));
        if (this.kneeAim[k].lengthSq() < 1e-4) this.kneeAim[k].copy(n);
      }
      this.kneeAim[k].normalize();
      this.footFrom[k].sub(root);
      ankle.getWorldQuaternion(this.footLanded[k]).normalize();
      this.footWeight[k] = 0;
    }
    this.riseLeg = Math.max(0.3, leg / 2);
    this.riseAnkle = (0.82 * ankleHigh) / 2;
    this.riseStand = this.riseLeg + this.riseAnkle;
    this.facing(this.riseForward, this.plantFrame);
    this.stanceSet = false;
    this.footAtSet[0] = this.footAtSet[1] = false;
    this.handAtSet[0] = this.handAtSet[1] = false;
    this.limbCarried.fill(false);
    this.limbTurned.fill(false);
    joints[1]!.getWorldQuaternion(this.headLanded).normalize();
    this.headHeld.copy(this.headLanded);
    this.headUp = 0;
    this.lastRiseRoot.copy(root);
    this.lastRiseT = -1;
    this.riseMoving = 0;
    for (let i = 0; i < 2; i++) {
      this.markers[i ? 7 : 4]!.getWorldPosition(this.handFrom[i]);
      // (and the way his elbow points as he lies, as for his knees)
      joints[i ? 5 : 2]!.getWorldPosition(this.from);
      joints[i ? 6 : 3]!.getWorldPosition(this.to);
      joints[i ? 7 : 4]!.getWorldPosition(this.mark).sub(this.from);
      if (this.mark.lengthSq() > 1e-6) this.mark.normalize();
      this.elbowAim[i].copy(joints[i ? 6 : 3]!.getWorldPosition(this.to)).sub(this.from);
      this.elbowAim[i].addScaledVector(this.mark, -this.elbowAim[i].dot(this.mark));
      if (this.elbowAim[i].lengthSq() < 0.0025) {
        this.elbowAim[i].copy(anterior).negate().addScaledVector(n, 0.3);
        this.elbowAim[i].addScaledVector(this.mark, -this.elbowAim[i].dot(this.mark));
        if (this.elbowAim[i].lengthSq() < 1e-4) this.elbowAim[i].copy(n);
      }
      this.elbowAim[i].normalize();
      this.handFrom[i].sub(root);
    }
    for (let i = 0; i < 2; i++) this.capturePalm(i, joints[i ? 7 : 4]!);
    this.handsDown = false;
    this.handWeight = 0;
    this.handReach = 0;
  }

  /** Hold each foot, and each palm while it is down, where the get-up has it. Solved after the
   * pose and after segment lengths: gameplay never reads it. */
  plantRise(joints: readonly (Object3D | null)[], _phase: number, seatTorso?: () => void): void {
    const reach = this.riseReach;
    const front = this.normal.set(0, 0, 1).applyQuaternion(this.riseBody);
    const side = this.basisX.set(1, 0, 0).applyQuaternion(this.riseBody);
    const top = this.basisZ.set(0, 1, 0).applyQuaternion(this.riseBody);
    const n = this.riseNormal, stepped = this.plantedThisStep;
    // ---- where each foot is held (holdFoot); and his hips are no higher over a foot he stands on than that leg
    // reaches. The legs of the game's own pose are drawn short and then long as he comes onto his feet (its squash,
    // and its rebound), and that pose is on its toes for it. With his feet flat on the floor it is his hips that
    // sink over them and come up again: held up where they were, they took his feet a hand's breadth off the floor
    // with them.
    for (let k = 0; k < 2; k++) {
      const hip = joints[k ? 11 : 8]!, knee = joints[k ? 12 : 9]!, ankle = joints[k ? 13 : 10]!;
      hip.getWorldPosition(this.from);
      knee.getWorldPosition(this.to);
      this.legLength[k] = this.from.distanceTo(this.to) + this.to.distanceTo(ankle.getWorldPosition(this.mark));
      if (this.footWeight[k] >= 0.002) this.holdFoot(k, this.from, stepped);
    }
    let sink = 0;
    for (let k = 0; k < 2; k++) {
      const firm = this.footWeight[k] * this.footTurn[k];
      if (firm < 0.002) continue;
      joints[k ? 11 : 8]!.getWorldPosition(this.from);
      const far = this.from.sub(this.footGoal[k]), up = far.dot(n), level = far.lengthSq() - up * up;
      const most = this.reachMost * this.legLength[k];
      if (level < most * most) sink = Math.max(sink, (up - Math.sqrt(most * most - level)) * firm);
    }
    const rider = this.riseRider;
    if (sink > 1e-5 && rider?.parent) {
      rider.parent.getWorldPosition(this.mark).addScaledVector(n, -Math.min(sink, 0.25 * this.riseStand));
      rider.position.add(rider.parent.worldToLocal(this.mark));
      this.rigid(rider);
    }
    joints[8]!.getWorldPosition(this.mark).lerp(joints[11]!.getWorldPosition(this.to), 0.5);
    const hipSide = this.mark.dot(side);
    for (let k = 0; k < 2; k++) {
      const weight = this.footWeight[k];
      if (weight < 0.002) continue;
      const hip = joints[k ? 11 : 8]!, knee = joints[k ? 12 : 9]!, ankle = joints[k ? 13 : 10]!;
      hip.getWorldPosition(this.from);
      const out = this.from.dot(side) >= hipSide ? 1 : -1;
      const goal = this.footGoal[k], length = this.legLength[k];
      // ---- his knee: square off his leg toward the front of him (down at the floor while he lies on his front,
      // up off it on his back, ahead of him as he stands), coming round to that from the way it lay
      const along = this.mark.copy(goal).sub(this.from).normalize(), aim = this.kneeAim[k];
      if (this.plantedThisStep) {
        this.to.copy(front).addScaledVector(n, 0.25).addScaledVector(side, out * 0.15);
        this.to.addScaledVector(along, -this.to.dot(along));
        // (a leg held straight out ahead of him has no front to be square to: his knee stays as it is)
        if (this.to.lengthSq() > 0.03) {
          const apart = Math.acos(clamp(aim.dot(this.to.normalize()), -1, 1));
          if (apart > 1e-4) aim.lerp(this.to, Math.min(1, RISE.kneeTurn / apart));
        }
      }
      aim.addScaledVector(along, -aim.dot(along));
      if (aim.lengthSq() > 1e-6) aim.normalize();
      else aim.copy(front).addScaledVector(along, -front.dot(along)).normalize();
      // (a foot he stands on stays where it is on the floor: his hips have come down to it, above)
      this.within(this.from, goal, length, this.footTurn[k], this.reachMost);
      // (and his knee is over the floor: RISE.joint)
      const thigh = this.from.distanceTo(knee.getWorldPosition(this.to));
      this.aimClear(aim, this.from, along, thigh, length - thigh, this.from.distanceTo(goal), RISE.joint.knee, this.aimNow.copy(side).multiplyScalar(out));
      this.to.copy(this.from).addScaledVector(along, 0.5 * length).addScaledVector(aim, length);
      this.carryLimb(k, hip, knee, ankle);
      solveTwoBoneIk({
        root: hip, mid: knee, end: ankle, effector: ankle, target: goal, pole: this.to,
        weight: 1, accountForParentScale: true, tolerance: 0.003,
      });
      this.keepLimb(k, hip, knee, ankle);
      // The foot itself: as it landed, turning flat on the floor and to the front as it comes under him.
      ankle.parent!.getWorldQuaternion(this.swing).invert();
      ankle.quaternion.copy(this.swing.multiply(this.footLanded[k])).normalize();
      // (flat is the sole's own plane: its heel and the middle of it, which are the shoe's. The line from its heel to
      // its toe is not: the game's own get-up stands on the points of its toes and rolls that toe up, and a shoe laid
      // flat by that line was tipped nose down into the floor. The toe is unrolled with it.)
      // (And it is laid more than once: he is drawn in a frame that is not square, where a turn asked of a joint is
      // not quite the turn that is seen. Each time takes out what the last left: a foot turned to where he will
      // face was a tenth of a turn off flat, with its toe in the floor.)
      const name = k ? 'left' : 'right', flat = this.footTurn[k];
      const heelSocket = getCachedSocket(ankle, 'socket-heel-' + name);
      for (let pass = 0; pass < 5; pass++)
        this.layFlat(ankle, heelSocket, this.markers[k ? 13 : 10]!,
          this.markers[k ? 13 : 10]!, flat, this.footYaw[k]);
      const toe = getCachedSocket(ankle, 'toe-' + name);
      if (toe && flat * weight > 0.002) toe.quaternion.slerp(this.before.identity(), flat * weight);
      this.weighLimb(k, hip, knee, ankle, weight);
    }
    this.plantedThisStep = false;
    // Foot reach can lower the hips. Clear any second support under the
    // chest from this height, before measuring the shoulders for the palms.
    seatTorso?.();
    if (this.handWeight < 0.002) return;
    joints[2]!.getWorldPosition(this.mark).lerp(joints[5]!.getWorldPosition(this.to), 0.5);
    const shoulderSide = this.mark.dot(side);
    for (let i = 0; i < 2; i++) {
      const shoulder = joints[i ? 5 : 2]!, elbow = joints[i ? 6 : 3]!, wrist = joints[i ? 7 : 4]!;
      shoulder.getWorldPosition(this.from);
      const out = this.from.dot(side) >= shoulderSide ? 1 : -1;
      // (where its palm lay until its place is chosen; then over to that, lifted a little off the floor on the way)
      this.mark.copy(this.handFrom[i]);
      if (this.handsDown)
        this.mark.lerp(this.handGoal[i], this.handReach).addScaledVector(n, 0.07 * reach * Math.sin(Math.PI * this.handReach));
      this.mark.add(this.riseRoot);
      // ---- his palm: as it lay, turning flat on the floor as it comes to its place. How it is turned is decided
      // here, in the world, and his wrist is held where that puts his palm on its place. (It used to be his palm
      // that his arm was solved for, and then turned flat about his wrist: which took it off the place by as much
      // as his palm is long, in a different way each step. Solved again and laid flat again to make that up, his
      // arm was turned a long way round and back, and went where the last of it left it.)
      const palm = this.palmNow.copy(this.palmLanded[i]).slerp(this.palmFlat[i], this.handReach);
      const wristAt = this.wristNow.copy(this.palmGrip[i]).applyQuaternion(palm).negate().add(this.mark);
      elbow.getWorldPosition(this.heldMove);
      const length = this.from.distanceTo(this.heldMove) + this.heldMove.distanceTo(wrist.getWorldPosition(this.heldWas));
      this.holdHand(i, this.from, wristAt, side, out, front, n, RISE.foldArm * length, stepped);
      this.within(this.from, wristAt, length);
      // Elbows out and back (toward his feet under a press, behind him when he sits up off his hands), coming
      // round to that from the way they lay. (Off the line from his shoulder to his WRIST, which is the line his
      // arm is solved about. Taken off the line to his palm, it was near enough along the true one, with his hand
      // close in, for a small move of his shoulder to put his elbow on the other side of it.)
      const along = this.swingAxis.copy(wristAt).sub(this.from).normalize(), aim = this.elbowAim[i];
      if (stepped) {
        this.to.copy(side).multiplyScalar(out * 0.5)
          .addScaledVector(top, -(this.riseMode === 'prone' ? 0.35 : 0.15))
          .addScaledVector(front, -(this.riseMode === 'prone' ? 0.25 : 0.5));
        // (and up off the floor while that shoulder is down at it: sat up off his hands, "behind him" was under it)
        const low = 1 - (this.from.y - this.floorAt(this.from.x, this.from.z, this.riseRoot)) / RISE.elbow.low;
        if (low > 0) this.to.addScaledVector(n, RISE.elbow.up * Math.min(1, low));
        this.to.addScaledVector(along, -this.to.dot(along));
        // (the nearer that way is to the line of his arm itself, the less it says about which side his elbow is,
        // and the less it is turned to)
        const clear = this.to.length();
        if (clear > 0.1) {
          const apart = Math.acos(clamp(aim.dot(this.to.multiplyScalar(1 / clear)), -1, 1));
          if (apart > 1e-4) aim.lerp(this.to, Math.min(1, (RISE.kneeTurn * Math.min(1, clear / 0.4)) / apart));
        }
      }
      aim.addScaledVector(along, -aim.dot(along));
      if (aim.lengthSq() > 1e-6) aim.normalize();
      else aim.copy(side).multiplyScalar(out);
      // (and his elbow is over the floor: RISE.joint)
      const upper = this.from.distanceTo(elbow.getWorldPosition(this.to));
      this.aimClear(aim, this.from, along, upper, length - upper, this.from.distanceTo(wristAt), RISE.joint.elbow, this.aimNow.copy(side).multiplyScalar(out));
      this.to.copy(this.from).addScaledVector(along, 0.3 * reach).addScaledVector(aim, 0.6 * reach);
      this.carryLimb(2 + i, shoulder, elbow, wrist);
      solveTwoBoneIk({
        root: shoulder, mid: elbow, end: wrist, effector: wrist, target: wristAt, pole: this.to,
        weight: 1, accountForParentScale: true, tolerance: 0.003,
      });
      this.keepLimb(2 + i, shoulder, elbow, wrist);
      this.turnTo(wrist, palm);
      this.weighLimb(2 + i, shoulder, elbow, wrist, this.handWeight);
    }
  }

  /**
   * The way a knee or an elbow points (`aim`: square off `along`, the line of its limb from `from`) is turned up
   * about that line as far as it takes for the joint to be `clear` of the floor. `upper` and `lower` are the lengths
   * of the limb's two parts and `reach` how far its end is from `from`: together they say where the joint is. It
   * stays the side of the limb it is (`outward` if it is under the very line), and it is `aim` itself that is turned:
   * from there it goes on coming round to where it is wanted, and is met by the floor again if that is under it.
   * (Turned up afresh each step from the way it was wanted, it changed sides as that passed under his leg: his knee
   * went from one side of him to the other in a step.)
   */
  private aimClear(
    aim: Vector3, from: Vector3, along: Vector3, upper: number, lower: number, reach: number, clear: number, outward: Vector3,
  ): void {
    const far = clamp(reach, Math.abs(upper - lower) + 1e-3, upper + lower - 1e-3);
    const down = (upper * upper - lower * lower + far * far) / (2 * far), off = Math.sqrt(Math.max(0, upper * upper - down * down));
    if (off < 0.01) return;
    const n = this.riseNormal, foot = this.aimFoot.copy(from).addScaledVector(along, down);
    // (how far up the joint can be turned at all: by none if his limb stands straight up from the floor)
    const up = this.aimUp.copy(n).addScaledVector(along, -n.dot(along)), most = up.length();
    if (most < 0.05) return;
    const floor = this.floorAt(foot.x + aim.x * off, foot.z + aim.z * off, this.riseRoot);
    const need = Math.min((floor + clear - foot.y) / off, 0.999 * most);
    if (aim.dot(n) >= need) return;
    up.multiplyScalar(1 / most);
    const rest = this.aimRest.copy(aim).addScaledVector(up, -aim.dot(up));
    if (rest.lengthSq() < 1e-6) {
      rest.crossVectors(along, up);
      if (rest.dot(outward) < 0) rest.negate();
    }
    const share = clamp(need / most, -1, 1);
    aim.copy(up).multiplyScalar(share).addScaledVector(rest.normalize(), Math.sqrt(1 - share * share));
  }

  /** How much less he is to lean (radians, signed as his lean is) for his chest, neck and shoulders to be out of
   * the floor: see RISE.trunk. */
  private trunkUnder(joints: readonly (Object3D | null)[], root: Vector3): number {
    joints[8]!.getWorldPosition(this.from).lerp(joints[11]!.getWorldPosition(this.mark), 0.5);
    const ahead = this.to.set(0, 0, 1).applyQuaternion(this.riseFrame), rule = RISE.trunk;
    let give = 0;
    // (his head with them: it is the largest thing he has, and the middle of it is as far over the floor as it is
    // round. Lying square on his back with his shoulders a hand's breadth up, the back of it was a hand's breadth
    // under the floor, and tipping it about his neck does nothing for what is straight under it.)
    const round = rule.head * this.landmarks[30];
    for (const i of [14, 15, 2, 5, 1]) {
      const joint = i === 1 ? (round > 0 ? this.markers[1] : null) : joints[i];
      if (!joint) continue;
      joint.getWorldPosition(this.mark);
      const short = (i === 1 ? round : rule.clear) - (this.mark.y - this.floorAt(this.mark.x, this.mark.z, root));
      if (short <= 0) continue;
      const out = this.mark.sub(this.from).dot(ahead), reach = Math.abs(out);
      if (reach < rule.lever) continue;
      const turn = Math.min(rule.most, short / reach) * Math.sign(out) * smooth((reach - rule.lever) / rule.lever);
      if (Math.abs(turn) > Math.abs(give)) give = turn;
    }
    return give;
  }

  /** His head lies as it landed until it is up off the floor: see RISE.head. */
  private holdHead(head: Object3D, root: Vector3, t: number, stepped: boolean): void {
    if (this.headUp >= 1) return;
    head.getWorldPosition(this.mark);
    const height = this.mark.y - this.floorAt(this.mark.x, this.mark.z, root), rule = RISE.head;
    // The shoulders can push the head through most of the height window
    // in one step. Limit that release in time and count each step once.
    const previous = this.headUp;
    const up = smooth((height - rule.up[0]) / (rule.up[1] - rule.up[0]));
    const released = legacySkateMotionReplay() ? up : Math.min(up, previous + (stepped ? this.riseDt / rule.release : 0));
    this.headUp = Math.max(previous, released, smooth((t - rule.by[0]) / (rule.by[1] - rule.by[0])));
    if (this.headUp >= 1) return;
    head.getWorldQuaternion(this.turn).normalize();
    // The rising torso can turn the target past 180° from where the head
    // landed. Recomputing the shortest arc from there can switch sides in
    // a frame. Release only the remaining turn from the last held pose.
    if (legacySkateMotionReplay()) this.headHeld.copy(this.headLanded).slerp(this.turn, this.headUp);
    else this.headHeld.slerp(this.turn, (this.headUp - previous) / (1 - previous));
    this.turnTo(head, this.headHeld);
  }

  /**
   * Turn a joint to face a given way in the world. He is drawn in a frame that is not square, where a turn asked
   * of a joint is not quite the turn that is seen: so it is asked for more than once, each time for what the last
   * left. (And what is read back from such a joint as its turn is not quite a turn: it is a little short of one,
   * by a twentieth for a foot. Written back to the joint as it was, it drew his shoe part turned and part not.
   * What is read is made a turn again here and wherever a held hand, foot or head is turned.)
   */
  private turnTo(node: Object3D, world: Quaternion, passes = 3): void {
    const asked = this.asked.copy(world);
    for (let pass = 0; pass < passes; pass++) {
      node.parent!.getWorldQuaternion(this.swing).invert();
      node.quaternion.copy(this.swing.multiply(asked)).normalize();
      if (pass === passes - 1) break;
      // (what it is drawn short of that, asked for on top)
      node.getWorldQuaternion(this.swing).normalize();
      asked.premultiply(this.before.copy(this.swing).invert().premultiply(world)).normalize();
    }
  }

  /**
   * WHERE A FOOT IS HELD. The get-up says where each foot is to be (poseRise): where it lay, then in under him. It
   * is held there, but
   *  - never under its own hip closer than his leg folds (RISE.fold): there it is out across the floor from under
   *    that hip, and what it does to get past is go round the outside of it;
   *  - and it goes from where it was held, a pace at the most (RISE.pace). It is never put somewhere.
   * (It used to be worked out afresh every step from where his hip was then. A foot whose way in passed under its
   * hip was put out on one side of it and, a step later, on the other: a third of a metre in a frame.)
   */
  private holdFoot(k: number, hip: Vector3, stepped: boolean): void {
    const n = this.riseNormal, goal = this.footGoal[k], at = this.footAt[k], root = this.riseRoot;
    if (!this.footAtSet[k]) {
      this.footAtSet[k] = true;
      at.copy(goal).sub(root);
    }
    const pace = RISE.pace * this.riseDt, least = RISE.fold * this.legLength[k];
    const was = this.heldWas.copy(at).add(root), now = this.heldNow.copy(was);
    if (stepped) {
      const move = this.heldMove.copy(goal).sub(was), far = move.length();
      now.addScaledVector(move, far > pace ? pace / far : 1);
    }
    const up = now.dot(n) - hip.dot(n), room = least * least - up * up;
    if (room > 1e-6) {
      const across = this.heldAcross.set(this.footStand[k].x >= 0 ? 1 : -1, 0, 0).applyQuaternion(this.plantFrame);
      const ahead = this.heldAhead.set(0, 0, 1).applyQuaternion(this.plantFrame);
      const round = Math.sqrt(room), offset = this.heldMove.copy(now).sub(hip);
      if (Math.hypot(offset.dot(across), offset.dot(ahead)) < round) {
        // (the way round is measured from straight out to its own side, and never goes by way of his other hip)
        offset.copy(was).sub(hip);
        let a = offset.dot(across), f = offset.dot(ahead);
        let turn = Math.hypot(a, f) > 1e-4 ? Math.atan2(f, a) : 0;
        offset.copy(goal).sub(hip);
        a = offset.dot(across);
        f = offset.dot(ahead);
        if (stepped && Math.hypot(a, f) > 1e-4) turn += clamp(Math.atan2(f, a) - turn, -pace / round, pace / round);
        now.copy(hip).addScaledVector(n, up).addScaledVector(across, round * Math.cos(turn)).addScaledVector(ahead, round * Math.sin(turn));
      }
    }
    if (stepped) {
      const move = this.heldMove.copy(now).sub(was), far = move.length();
      if (far > 1.5 * pace) now.copy(was).addScaledVector(move, (1.5 * pace) / far);
    }
    at.copy(now).sub(root);
    goal.copy(now);
  }

  /**
   * A HELD LIMB IS SOLVED FROM HOW IT WAS SOLVED. The pose under the get-up is the game's own, a different one every
   * step, and a limb's two joints are turned from that to where its hand or foot is held. There is more than one way
   * to turn them there: the same elbow in the same place, with his upper arm rolled half way round on itself and his
   * forearm and wrist turned back to make up for it. Which one came out depended on the pose under it, and from one
   * step to the next it changed. Step by step that is nothing to see. But what is drawn between two steps is each
   * joint turned part of the way, and half of half a turn at his shoulder is his arm somewhere else altogether.
   * So each held limb starts the next step as it was solved in the last (`limb`: right leg, left leg, right arm,
   * left arm).
   */
  private carryLimb(limb: number, root: Object3D, mid: Object3D, end: Object3D): void {
    // (what the pose under it has of the limb is kept: it is how much of that he still is, see weighLimb)
    this.limbPosed[0].copy(root.quaternion);
    this.limbPosed[1].copy(mid.quaternion);
    this.limbPosed[2].copy(end.quaternion);
    if (!this.limbCarried[limb]) return;
    root.quaternion.copy(this.limbSolved[3 * limb]);
    mid.quaternion.copy(this.limbSolved[3 * limb + 1]);
  }

  private keepLimb(limb: number, root: Object3D, mid: Object3D, end: Object3D): void {
    this.limbCarried[limb] = true;
    this.limbSolved[3 * limb].copy(root.quaternion);
    this.limbSolved[3 * limb + 1].copy(mid.quaternion);
    this.limbSolved[3 * limb + 2].copy(end.quaternion);
  }

  /** A limb is held by `weight`: that much of the way from the pose's own turn of each of its joints to the held one.
   * (It is solved whole and weighed afterwards. Solved by a part, a hold on its way in or out was a different
   * solve from the one each side of it, and his hand went a hand's breadth between them.) */
  private weighLimb(limb: number, root: Object3D, mid: Object3D, end: Object3D, weight: number): void {
    this.weigh(3 * limb, this.limbPosed[0], root, weight);
    this.weigh(3 * limb + 1, this.limbPosed[1], mid, weight);
    this.weigh(3 * limb + 2, this.limbPosed[2], end, weight);
  }

  /**
   * Part of the way from one turn of a joint to another, THE SAME WAY ROUND AS LAST STEP. There are two ways round
   * from one to the other, and the short one is taken. But a palm held flat on the floor is as good as half a turn
   * from how the pose under it has that hand, and which way round is the short one changes from one step to the
   * next as the two move: let go by degrees, his hand went most of half a turn in a step, to the same share of the
   * way round the other side. So the turn from the one to the other is followed from step to step, through half a
   * turn and past it, and it is that turn he is part of the way round. (Held outright it is the same whichever way
   * round, and the short way is taken up again; and so it is once the way that was followed is three quarters of a
   * whole turn.)
   */
  private weigh(slot: number, posed: Quaternion, joint: Object3D, weight: number): void {
    const held = joint.quaternion.normalize(), was = this.limbTurn[slot];
    const turn = this.weighed.copy(posed).invert().multiply(held);
    const followed = this.limbTurned[slot] && weight < 1;
    if (followed ? turn.dot(was) < 0 : turn.w < 0) turn.set(-turn.x, -turn.y, -turn.z, -turn.w);
    if (followed && turn.w < -0.7) turn.set(-turn.x, -turn.y, -turn.z, -turn.w);
    was.copy(turn);
    this.limbTurned[slot] = true;
    if (weight >= 1) return;
    const half = Math.acos(clamp(turn.w, -1, 1)), sine = Math.sin(half);
    if (sine < 1e-5) return;
    const part = Math.sin(weight * half) / sine;
    turn.set(turn.x * part, turn.y * part, turn.z * part, Math.cos(weight * half));
    held.copy(posed).multiply(turn).normalize();
  }

  /**
   * WHERE A HAND IS HELD, by its wrist: as a foot is (holdFoot). It goes from where it was held, a pace at the most,
   * and never closer to its own shoulder than his arm folds (`least`): there it is put out from that shoulder
   * across the floor, at the height it is, and it gets past by going round, on the outside and the front of him.
   * (`target` is where the get-up has it, and is left as where it is held. A hand on its way down from by his head
   * to beside his hips passes its shoulder closely: put out along the line from that shoulder to it afresh each
   * step, it went over the top of the shoulder and his whole arm turned most of the way round in each of two
   * steps.) A hand that lay nearer than that as the get-up began is eased out to it.
   */
  private holdHand(
    i: number, shoulder: Vector3, target: Vector3, side: Vector3, out: number, front: Vector3, n: Vector3,
    least: number, stepped: boolean,
  ): void {
    const at = this.handAt[i], root = this.riseRoot;
    if (!this.handAtSet[i]) {
      this.handAtSet[i] = true;
      at.copy(target).sub(root);
      this.handLeast[i] = Math.min(least, target.distanceTo(shoulder));
    }
    if (stepped) this.handLeast[i] = Math.min(least, this.handLeast[i] + RISE.foldGrow * this.riseDt);
    least = Math.min(least, this.handLeast[i]);
    const pace = RISE.palm * this.riseDt;
    const was = this.heldWas.copy(at).add(root), now = this.heldNow.copy(was);
    if (stepped) {
      const move = this.heldMove.copy(target).sub(was), far = move.length();
      now.addScaledVector(move, far > pace ? pace / far : 1);
    }
    const off = this.heldMove.copy(now).sub(shoulder), near = off.length();
    if (near < least) {
      // (across the floor, the way it already is from his shoulder, leant to the outside and the front of him)
      const up = off.dot(n);
      off.addScaledVector(side, out * 0.35 * (least - near)).addScaledVector(front, 0.2 * (least - near));
      off.addScaledVector(n, -off.dot(n));
      if (off.lengthSq() < 1e-8) {
        off.copy(side).multiplyScalar(out);
        off.addScaledVector(n, -off.dot(n));
      }
      now.copy(shoulder).addScaledVector(n, up).addScaledVector(off.normalize(), Math.sqrt(Math.max(0, least * least - up * up)));
    }
    if (stepped) {
      const move = this.heldMove.copy(now).sub(was), far = move.length();
      if (far > 1.5 * pace) now.copy(was).addScaledVector(move, (1.5 * pace) / far);
    }
    at.copy(now).sub(root);
    target.copy(now);
  }

  /**
   * A limb is not asked to reach quite its whole length. Its knee or its elbow comes out of the straight line as
   * the square root of what is left of that length: asked for all of it and then a little less, the joint leaves
   * the line a hand's breadth in a step. So what it is asked for nears its length and never gets there.
   */
  private within(from: Vector3, target: Vector3, length: number, firm = 0, most: number = RISE.most): void {
    const far = this.swingAxis.copy(target).sub(from), asked = far.length(), soft = RISE.straight * length;
    if (asked <= soft || asked < 1e-6) return;
    const room = length * RISE.most - soft;
    const eased = soft + room * (1 - Math.exp(-(asked - soft) / room));
    // (`firm`: it is what is at the limb's other end that has given way to keep it in reach, and it is held as asked)
    target.copy(from).addScaledVector(far, (eased + (Math.min(asked, most * length) - eased) * firm) / asked);
  }

  /**
   * A hand he is leaning on lies on the floor: its palm down, its fingers the way he faces. (Left as the pose had
   * it, a hand held by its palm stood on its fingertips with them through the floor.) Read once as the get-up
   * begins: how his wrist is turned as it lies, how it is turned with that palm flat, and where his palm is from it.
   */
  private capturePalm(hand: number, wrist: Object3D): void {
    const landed = wrist.getWorldQuaternion(this.palmLanded[hand]).normalize(), flat = this.palmFlat[hand].copy(landed);
    const at = wrist.getWorldPosition(this.from);
    this.palmGrip[hand].copy(this.markers[hand ? 7 : 4]!.getWorldPosition(this.mark)).sub(at)
      .applyQuaternion(this.before.copy(landed).invert());
    const knuckle = getCachedSocket(wrist, 'finger-middle-proximal-' + (hand ? 'left' : 'right'));
    if (!knuckle) return;
    const length = knuckle.getWorldPosition(this.to).sub(at), facing = this.mark.sub(at);
    if (length.lengthSq() < 1e-8) return;
    length.normalize();
    facing.addScaledVector(length, -facing.dot(length));
    if (facing.lengthSq() < 1e-8) return;
    facing.normalize();
    this.frame.makeBasis(length, facing, this.from.crossVectors(length, facing));
    this.before.setFromRotationMatrix(this.frame);
    const n = this.riseNormal, ahead = this.from.set(0, 0, 1).applyQuaternion(this.plantFrame);
    ahead.addScaledVector(n, -ahead.dot(n)).normalize();
    const down = this.to.copy(n).negate();
    this.frame.makeBasis(ahead, down, this.mark.crossVectors(ahead, down));
    flat.setFromRotationMatrix(this.frame).multiply(this.before.invert()).multiply(landed);
  }

  /**
   * Lay a hand or a foot on the floor: the line from `from` to `toward` (wrist to knuckle, heel to toe) the way he
   * faces, and the side of it `under` is on (its palm, its sole) down.
   */
  private layFlat(joint: Object3D, from: Object3D | undefined, toward: Object3D | undefined, under: Object3D, weight: number, yaw = 0): void {
    if (!from || !toward || under === joint || weight < 0.002) return;
    from.getWorldPosition(this.from);
    const length = toward.getWorldPosition(this.to).sub(this.from);
    joint.getWorldPosition(this.from);
    const facing = under.getWorldPosition(this.mark).sub(this.from);
    if (length.lengthSq() < 1e-8) return;
    length.normalize();
    facing.addScaledVector(length, -facing.dot(length));
    if (facing.lengthSq() < 1e-8) return;
    facing.normalize();
    // Its frame now (along it, the way its underside faces, across it), and that frame laid on the floor.
    this.frame.makeBasis(length, facing, this.from.crossVectors(length, facing));
    this.before.setFromRotationMatrix(this.frame);
    const n = this.riseNormal;
    const ahead = this.from.set(0, 0, 1).applyQuaternion(this.plantFrame);
    ahead.addScaledVector(n, -ahead.dot(n)).normalize();
    if (yaw) ahead.applyAxisAngle(n, yaw);
    const down = this.to.copy(n).negate();
    this.frame.makeBasis(ahead, down, this.mark.crossVectors(ahead, down));
    this.turn.setFromRotationMatrix(this.frame).multiply(this.before.invert());
    // (that turn, made in the world, as a turn of the joint on the segment above it)
    joint.getWorldQuaternion(this.before);
    this.turn.multiply(this.before);
    joint.parent!.getWorldQuaternion(this.swing).invert();
    joint.quaternion.slerp(this.swing.multiply(this.turn).normalize(), weight).normalize();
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

  /**
   * One frame of the fall (`phase` under 0) or of the get-up (its time, 0..1). `seat` is how far the game will have
   * raised (or lowered) its own pose to stand it on the floor once the get-up is over: what he arrives at.
   */
  poseRig(joints: readonly (Object3D | null)[], rider: Object3D, phase: number, root: Vector3,
    seat = 0, dt = 1 / 60, support?: BailSurface | null, keepFeetPlanted = false): void {
    if (phase >= 0) {
      // While control returns the root can already be striding up a bank.
      // Keep the takeoff orientation for the roll but project planted limbs
      // from the current tangent plane, not the one at the foot of the bank.
      if (riseSupport(support)) this.riseFloor = support;
      this.poseRise(joints, rider, clamp(phase, 0, 1), root, seat, dt, keepFeetPlanted);
      return;
    }
    // The simulated body: each joint as the solver has it, hung from the pivots it was released on.
    const p = this.body.points;
    this.riseTarget.fromArray(p, 24).lerp(this.from.fromArray(p, 33), 0.5);
    // A wall sweep can put the controller back from the pose just sampled.
    // Share the blocked travel across contact and the first simulated
    // step. Leave the solver's positions and incoming velocity intact.
    const impact = this.crateImpact;
    if (!impact && this.wall && this.body.age === 0 && !legacySkateMotionReplay()) {
      const blocked = this.mark.subVectors(root, this.releaseRoot).setY(0).clampLength(0, .4);
      this.riseTarget.addScaledVector(blocked, .25);
    }
    this.before.copy(this.orientation);
    this.posed = joints;
    const elapsed = Math.max(0, this.body.age - this.lastPoseAge);
    this.lastPoseAge = this.body.age;
    // His pivots hang where the solver's body has them: turned as the pose he was let go from had turned them
    // (the skating clips turn his hips, the root of his back and his collarbones), and placed where they are his
    // own. What the pose had made of his proportions (begin) is let go over the fall's first moments.
    const home = impact?.home ?? smooth(this.body.age / RELEASE_SECONDS);
    this.carriers.forEach((node, i) => {
      if (!node) return;
      this.baseCarrierPos[i].copy(node.position);
      node.position.copy(this.heldCarrierPos[i].lerpVectors(this.entryCarrierPos[i], this.homeCarrierPos[i], home));
      if (this.baseCarrierQ[i]) {
        this.baseCarrierQ[i].copy(node.quaternion);
        node.quaternion.copy(this.entryCarrierQ[i]);
      }
    });
    for (let i = 0; i < joints.length; i++) {
      const node = joints[i];
      if (!node) continue;
      this.saved[i].copy(node.quaternion);
      this.savedPlace[i].copy(node.position);
      this.seated[i] = false;
      node.quaternion.copy(this.entryAngles[i]);
    }
    if (impact) {
      impact.pose(joints, this.carriers, root, this.riseTarget, this.orientation);
      if (dt > 0) {
        this.turn.copy(this.orientation).multiply(this.before.invert()).normalize();
        this.angularVelocity.set(this.turn.x, this.turn.y, this.turn.z)
          .setLength(2 * Math.acos(clamp(Math.abs(this.turn.w), 0, 1)) * Math.sign(this.turn.w) / dt);
      }
      this.before.copy(this.orientation);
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
    if (impact) {
      impact.brace(joints, root);
      return;
    }

    rider.updateWorldMatrix(true, false);
    for (const i of boneOrder) {
      const joint = joints[i];
      if (!joint) continue;
      const frames = this.body.jointRotations;
      if (i === 15) {
        // Share the turn across the neck and head. The solved skull still
        // supplies its full orientation when the head itself is written.
        this.turn.fromArray(frames, 14 * 4).slerp(this.before.fromArray(frames, 4), .55);
      } else this.turn.fromArray(frames, i * 4);
      const parent = joint.parent!;
      updateMatrixWorldToStop(parent, rider);
      this.inverse.copy(parent.matrixWorld).invert();
      // Transport two posed axes so palms, shoes and the chest keep their
      // physical twist. Invert the scaled parent before orthonormalizing.
      this.to.copy(this.entryY[i]).applyQuaternion(this.turn).transformDirection(this.inverse);
      this.from.copy(this.entryX[i]).applyQuaternion(this.turn).transformDirection(this.inverse);
      this.normal.crossVectors(this.from, this.to).normalize();
      this.from.crossVectors(this.to, this.normal);
      joint.quaternion.setFromRotationMatrix(this.frame.makeBasis(this.from, this.to, this.normal));
      // A wall can fold the whole shoulder-to-wrist chain on the first
      // impact tick. Ease the arms into that solution just as on re-entry.
      const wallArm = this.wall && i >= 2 && i <= 7 && !legacySkateMotionReplay();
      if ((this.resuming || wallArm) && this.body.age < RESUME.seconds) {
        // A fall taken up again out of a get-up: each joint comes round from the turn it was last drawn at, no
        // faster than this, so that what he was doing is not dropped in a step. That is for its first moments, and
        // by less and less: the rate grows until it is no limit at all, and from then on he is drawn as he is
        // solved. (Held to it for the whole of such a fall, his limbs were drawn a long way behind the solver's
        // whenever they moved fast, which is when they land: an arm the solver had lying on the floor was drawn a
        // forearm's length off it, with the hand through the floor.)
        this.appliedAngles[i].rotateTowards(joint.quaternion, RESUME.rate * Math.exp(this.body.age / RESUME.grows) * elapsed);
        joint.quaternion.copy(this.appliedAngles[i]);
      } else this.appliedAngles[i].copy(joint.quaternion);
      if (joint.matrixAutoUpdate) joint.updateMatrix();
      joint.matrixWorld.multiplyMatrices(parent.matrixWorld, joint.matrix);
      joint.matrixWorldNeedsUpdate = false;
    }
    this.seatJoints(joints, rider);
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

  /**
   * WHAT IS DRAWN IS WHAT IS SOLVED. Each drawn joint is turned as the solver has its segment, and the joints of
   * his trunk are then put where the solver has them. Turned only, the rig's own bones carried them there, and
   * they are not the solver's: his back bends at two joints of its own and the solver's at two others, so with
   * his trunk folded his shoulders, his head and his hands were drawn a hand's breadth or two from the spheres
   * that were keeping them out of the floor, and went into it.
   */
  private seatJoints(joints: readonly (Object3D | null)[], rider: Object3D): void {
    // (in the fall's first moments he is still going from the pose he was let go from to his own proportions, which
    // are the solver's: what is drawn comes onto what is solved over them, and is on it from then on)
    const weight = smooth(this.body.age / RELEASE_SECONDS);
    this.seat(0, joints[0]!, this.markers[0]!.getWorldPosition(this.mark), 0, weight, rider);
    const chest = joints[14];
    if (chest) {
      joints[2]!.getWorldPosition(this.mark).lerp(joints[5]!.getWorldPosition(this.to), 0.5);
      this.seat(14, chest, this.mark, 15, weight, rider);
    }
    // His shoulders and his hips, where his chest and his pelvis carry them, and the joint his head turns on. His
    // arms and his legs hang from those by their own bones, each turned as the solver has it: a limb's joints put
    // where the solver has them would be as far apart as its joints have given under a blow, and no limb does that.
    for (const i of [2, 5, 8, 11] as const) this.seat(i, joints[i]!, joints[i]!.getWorldPosition(this.mark), i, weight, rider);
    this.seat(1, joints[1]!, joints[1]!.getWorldPosition(this.mark), HEAD_JOINT_POINT, weight, rider);
  }

  /** Move a joint on its parent so that what is drawn at `drawn` is at the solver's point. */
  private seat(index: number, joint: Object3D, drawn: Vector3, point: number, weight: number, rider: Object3D): void {
    const parent = joint.parent!;
    updateMatrixWorldToStop(parent, rider);
    parent.worldToLocal(this.normal.fromArray(this.body.points, 3 * point));
    parent.worldToLocal(drawn);
    joint.position.addScaledVector(this.normal.sub(drawn), weight);
    this.heldPlace[index].copy(joint.position);
    this.seated[index] = true;
  }

  /** One frame of the get-up at time `t` of it (0..1). On arrival the rig holds the game's own
   * pose for the frame, which is what he is doing when this is over: that is read first. */
  private poseRise(joints: readonly (Object3D | null)[], rider: Object3D, t: number, root: Vector3,
    seat: number, dt: number, keepFeetPlanted: boolean): void {
    const n = this.riseNormal, mode = this.riseMode, bank = this.risingOnBank;
    // ---- is the game carrying him along the floor? (once a step: a step can be posed more than once)
    const stepped = t !== this.lastRiseT;
    if (dt > 0) this.riseDt = dt;
    if (stepped) {
      if (this.lastRiseT >= 0 && dt > 0) {
        const speed = this.mark.copy(root).sub(this.lastRiseRoot).length() / dt;
        this.riseMoving = t < RISE.limbs ? 0 : smooth((speed - RISE.moving[0]) / (RISE.moving[1] - RISE.moving[0]));
      }
      this.lastRiseRoot.copy(root);
      this.lastRiseT = t;
      this.plantedThisStep = true;
    }
    this.riseRoot.copy(root);
    // ---- standing: which way he faces, where his hips are, and how each foot stands
    rider.getWorldQuaternion(this.turn);
    const stoodInverse = this.before.copy(this.turn).invert();
    joints[8]!.getWorldPosition(this.riseTarget).lerp(joints[11]!.getWorldPosition(this.mark), 0.5);
    // (and where that pose has each hip and each ankle, before any of this is done to it: see RISE.gather)
    this.riseRider = rider;
    for (let k = 0; k < 2; k++) {
      joints[k ? 11 : 8]!.getWorldPosition(this.hipPosed[k]);
      joints[k ? 13 : 10]!.getWorldPosition(this.footPosed[k]).y += seat;
    }
    // (his own full height through the get-up; and at its end the pose the game has him in, seated on the floor as
    // the game will seat it: that is what he is handed back as)
    const posed = Math.max(0.2, bank ? this.mark.copy(this.riseTarget).sub(root).dot(n) + seat * n.y
      : this.riseTarget.y + seat - this.floorAt(this.riseTarget.x, this.riseTarget.z, root));
    // Move the weight onto the first step on a steep face, the second on
    // a shallow bank. The further he leans, the longer the way back up.
    const standFrom = bank ? RISE.gather.from + RISE.gather.stagger * smooth((n.y - .45) / .45) : RISE.stand[0];
    const handOver = smooth((t - standFrom) / (RISE.stand[1] - standFrom));
    const stoodHeight = this.riseStand + (posed - this.riseStand) * handOver;
    this.riseReach = stoodHeight;
    if (!this.stanceSet) {
      // Which hip is on which side of him is read once, from the pose the game stands him in.
      this.stanceSet = true;
      const across = this.basisX.set(1, 0, 0).applyQuaternion(this.turn);
      joints[8]!.getWorldPosition(this.from);
      joints[11]!.getWorldPosition(this.to);
      const half = Math.max(0.1, 0.5 * RISE.stance.apart * this.from.distanceTo(this.to));
      const first = this.from.sub(this.riseTarget).dot(across) >= 0 ? 1 : -1;
      const lead = this.footFrom[0].dot(this.riseForward) >= this.footFrom[1].dot(this.riseForward) ? 0 : 1;
      for (let k = 0; k < 2; k++)
        this.footStand[k].set((k ? -first : first) * half, 0, (k === lead ? RISE.stance.lead : RISE.stance.trail) * this.riseStand);
    }
    this.riseTarget.sub(root);
    for (let k = 0; k < 2; k++) joints[k ? 13 : 10]!.getWorldQuaternion(this.footStood[k]).premultiply(stoodInverse);
    this.normal.set(0, 0, 1).applyQuaternion(this.turn);
    this.normal.addScaledVector(n, -this.normal.dot(n));
    if (this.normal.lengthSq() < 1e-4) this.normal.copy(this.riseForward);
    else this.normal.normalize();
    // ---- the way he faces: along the body as it lay, turning to that as he stands
    let angle = Math.atan2(this.to.crossVectors(this.riseForward, this.normal).dot(n), this.riseForward.dot(this.normal));
    if (bank) {
      // Steering through a half-turn can cross the branch cut of atan2.
      // Keep the same arc for the trunk and both shoes as they gather.
      const delta = angle - this.bankHeading;
      this.bankHeading += Math.atan2(Math.sin(delta), Math.cos(delta));
      angle = this.bankHeading;
    }
    const standing = smooth((t - RISE.turn) / (1 - RISE.turn));
    this.headingTurn.setFromAxisAngle(n, angle * standing);
    this.from.copy(this.riseForward).applyQuaternion(this.headingTurn);
    this.facing(this.from, this.riseFrame);
    if (bank) {
      // Once facing down the new line, take up the difference between
      // standing square to the bank and the actual walk or idle pose.
      this.standingUp.set(0, 1, 0).applyQuaternion(this.turn);
      this.turn.multiply(this.facing(this.normal, this.before).invert()).normalize();
      this.riseFrame.premultiply(this.swing.identity().slerp(this.turn, standing));
    }
    // ---- his lean, and his hips over the floor (as a share of where they stand)
    const lean = this.risePitch, low = this.riseHipHeight / this.riseStand;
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
    if (mode !== 'crouch' && low > 1) {
      // A rail can leave the hips above their full standing height on the floor below.
      // Give up that excess as the feet take weight so the final pose meets the walk.
      const beats = RISE[mode].at;
      hips -= (low - 1) * smooth((t - beats[1]) / (beats[4] - beats[1]));
    }
    const c = RISE[mode];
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
      node.position.lerp(this.heldCarrierPos[i], recoveryWeight);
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
      // (and it leaves where the fall had it on its parent for where the pose has it, with the same weight)
      if (this.seated[i]) {
        this.savedPlace[i].copy(node.position);
        node.position.lerp(this.heldPlace[i], recoveryWeight);
      }
    }
    // ---- the trunk: the landed pose levelled, then lying square, leaning as the beat has it; and his hips: from
    // where they landed to where they stand, at the beat's height
    const travel = smooth((t - c.travel[0]) / (c.travel[1] - c.travel[0]));
    for (let pass = 0; pass < 3; pass++) {
      this.swing.setFromAxisAngle(X_AXIS, pitch);
      this.riseBody.identity().slerp(this.riseResidual, 1 - smooth(t / RISE.level)).multiply(this.riseFrame).multiply(this.swing);
      rider.parent!.getWorldQuaternion(this.turn).invert();
      rider.quaternion.copy(this.turn.multiply(this.riseBody));
      this.rigid(rider);
      this.to.copy(this.riseHip).lerp(this.riseTarget, travel);
      if (bank) {
        this.to.y += seat * handOver;
        this.to.addScaledVector(n, hips * stoodHeight - this.to.dot(n)).add(root);
      } else {
        this.to.add(root);
        this.to.y = this.floorAt(this.to.x, this.to.z, root) + hips * stoodHeight;
      }
      joints[8]!.getWorldPosition(this.from);
      this.mark.copy(this.from).lerp(joints[11]!.getWorldPosition(this.normal), 0.5);
      rider.parent!.worldToLocal(this.to);
      rider.parent!.worldToLocal(this.mark);
      rider.position.add(this.to.sub(this.mark));
      this.rigid(rider);
      // (...and no further over than his chest, his shoulders and his neck stay out of the floor: RISE.trunk)
      const give = pass < 2 ? this.trunkUnder(joints, root) : 0;
      if (Math.abs(give) < 1e-3) break;
      pitch -= give;
    }
    // ---- his head: as it lay, until it is up off the floor (RISE.head)
    this.holdHead(joints[1]!, root, t, stepped);
    // ---- where each foot is held: where it landed, then in under him to where it stands (RISE.stance)
    const hold = RISE.hold, gather = RISE.gather;
    const held = smooth((t - hold[0]) / (hold[1] - hold[0])) * (1 - this.riseMoving);
    const lead = this.footStand[0].z >= this.footStand[1].z ? 0 : 1;
    // A run can begin with both heels up. While the get-up still holds the
    // shoes flat, keep them under the hips and let the first stride lift them.
    const exact = keepFeetPlanted ? 0 : bank ? handOver : smooth((t - gather.exact[0]) / (gather.exact[1] - gather.exact[0]));
    this.reachMost = RISE.most + (1 - RISE.most) * smooth((t - RISE.lock[0]) / (RISE.lock[1] - RISE.lock[0]));
    for (let k = 0; k < 2; k++) {
      const late = k === lead ? 0 : RISE.stagger;
      const u = smooth((t - c.feet[0] - late) / (c.feet[1] - c.feet[0]));
      const goal = this.footGoal[k].copy(this.footStand[k]).applyQuaternion(this.plantFrame).add(root);
      goal.y = this.floorAt(goal.x, goal.z, root);
      if (bank) goal.addScaledVector(n, this.riseAnkle);
      else goal.y += this.riseAnkle;
      const lay = this.mark.copy(this.footFrom[k]).add(root);
      const high = lay.y - this.floorAt(lay.x, lay.z, root) - RISE.tiptoe;
      if (high > 0) lay.y -= high * smooth((t - hold[0]) / (c.feet[0] + late + RISE.lower * (c.feet[1] - c.feet[0]) - hold[0]));
      goal.lerp(lay, 1 - u).addScaledVector(n, c.lift * this.riseStand * Math.sin(Math.PI * u));
      // ---- ...and one step in from there to under its own hip, as the game will stand him (RISE.gather)
      const w = smooth((t - gather.from - (k === lead ? gather.stagger : 0)) / gather.span);
      if (w > 0) {
        const stand = this.mark.copy(this.hipPosed[k]);
        if (bank) {
          // Follow the standing leg down to ankle height in the contact plane.
          stand.y += seat * handOver;
          stand.sub(root);
          stand.addScaledVector(this.standingUp, (this.riseAnkle - stand.dot(n)) / Math.max(.3, this.standingUp.dot(n)));
          stand.add(root);
        } else stand.y = this.floorAt(stand.x, stand.z, root) + this.riseAnkle;
        stand.lerp(this.footPosed[k], exact);
        const far = Math.hypot(stand.x - goal.x, stand.z - goal.z);
        const lift = Math.min(gather.lift[2], gather.lift[0] * smooth(far / 0.05) + gather.lift[1] * far);
        goal.lerp(stand, w).addScaledVector(n, lift * Math.sin(Math.PI * w));
      }
      this.footYaw[k] = angle * w;
      this.footTurn[k] = u;
      this.footWeight[k] = bank ? held * (1 - exact) : held;
    }
    // ---- and each palm, while it is down
    if (mode === 'crouch') {
      this.handWeight = 0;
      return;
    }
    // Each palm is held from the first: where it lay, then across the floor to where it presses, then let go. (Held
    // only once it was down, it went there by way of wherever the pose under it had that arm, and was thrown.)
    const h = RISE[mode].hands;
    this.handReach = smooth((t - h[0]) / (h[1] - h[0]));
    this.handWeight = smooth(t / 0.05) * (1 - smooth((t - h[2]) / (h[3] - h[2]))) * (1 - this.riseMoving);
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
