import {
  Body,
  ConeTwistConstraint,
  GSSolver,
  HingeConstraint,
  Quaternion,
  RaycastResult,
  RotationalMotorEquation,
  SAPBroadphase,
  Sphere,
  Vec3,
  World,
} from 'cannon-es';
import { BailJointFrame, type BailJointAxes } from './bailJointFrame';
import { BailMotorControl, type BodySense, type FallDirection } from './bailMotorControl';
import { installFastRagdollNarrowphase } from './fastRagdollNarrowphase';

export type { FallDirection } from './bailMotorControl';
export type BailPhysics = 'active' | 'classic';
export interface Point3 {
  x: number;
  y: number;
  z: number;
}
export const BODY_PARTS = [
  'pelvis',
  'head',
  'right shoulder',
  'right elbow',
  'right hand',
  'left shoulder',
  'left elbow',
  'left hand',
  'right hip',
  'right knee',
  'right foot',
  'left hip',
  'left knee',
  'left foot',
  'pelvis front',
  'chest',
  'right forearm',
  'left forearm',
  'right thigh',
  'left thigh',
] as const;
/** A point past the parts': the joint his head turns on, as his head carries it. */
export const HEAD_JOINT_POINT = BODY_PARTS.length;
export const SKATER_FLIGHT_GRAVITY = 9.81;
export const BAIL_SCENERY = 1 << 20;
/**
 * WHAT IS DRAWN BEYOND HIS OWN SHAPE MEETS THE WORLD, NOT HIM. His gloves, the seat of his shorts and the ears and
 * quiff of his head are given spheres so that they lie on the floor and not in it. They are for the floor, the
 * walls and the rails: every shape of the scenery is of `BAIL_SCENERY_SHAPE`, and those spheres meet nothing else.
 * (Met by the rest of him as well, a cuff the width of his thigh was pressed into his own arm with the elbow bent
 * and held there by the joint: two things that cannot both be had, which he shook between for seconds on end.)
 */
export const BAIL_SCENERY_SHAPE = 4;
/** Rail bar collider bodies owned by BailScenery, kept distinct from floors. */
export const BAIL_RAIL_BODIES = new WeakSet<Body>();
const BAIL_DRESS_SHAPE = 2;
function dress(shape: Sphere): Sphere {
  shape.collisionFilterGroup = BAIL_DRESS_SHAPE;
  shape.collisionFilterMask = BAIL_SCENERY_SHAPE;
  return shape;
}
const UP = new Vec3(0, 1, 0);
function bailDrag(load: number, speed: number): number {
  // Cannon expresses damping as the fraction lost in one second.
  const grounded = Math.max(0, Math.min(1, load));
  return 1 - Math.exp(-0.09 - grounded * (speed < 2 ? 4.2 : 1.2));
}
const clamp = (n: number, a: number, b: number) => Math.min(b, Math.max(a, n));
const sub = (a: Vec3, b: Vec3) => a.vsub(b);
const along = (a: Vec3, b: Vec3, k: number) => {
  const v = new Vec3();
  a.lerp(b, k, v);
  return v;
};
const vec = (p: Point3) => new Vec3(p.x, p.y, p.z);
type Role = 'spine' | 'neck' | 'arm' | 'elbow' | 'hand' | 'leg' | 'knee' | 'foot';
interface Motor {
  parent: Body;
  child: Body;
  role: Role;
  side: number;
  direction: Vec3;
  hinge: HingeConstraint | null;
  stop: RotationalMotorEquation | null;
  axis: Vec3;
  bend: number;
  pivot: Vec3;
  effort: number;
  /** A ball joint's turn about the limb's own length, each way (radians). Its `stop` holds it. */
  twist: number;
  /** The actual anatomical axes in the release pose, before the solver bodies turn. */
  childAxis: Vec3;
  parentAxis: Vec3;
  jointRotation: Quaternion | null;
  swing: { cone: ConeTwistConstraint; stop: RotationalMotorEquation } | null;
  /** A narrower lateral interval inside the swing cone, measured in the parent's reference frame. */
  spread: { outward: Vec3; out: number; in: number; stops: [RotationalMotorEquation, RotationalMotorEquation] } | null;
}
/** How a ball joint is limited: a cone about `centre`, a direction fixed in the parent's own frame. */
interface JointCone {
  centre: Vec3;
  twist: number;
  frames: [BailJointFrame, BailJointFrame];
  longitudinal: 'up' | 'down' | 'forward';
  /** Out to the side (a direction of the parent), and how far the limb may swing toward it and away from it. */
  spread?: { outward: Vec3; out: number; in: number };
}
/** A cone opened to take in the pose a limb was released in, closing to its anatomical size. */
interface ClosingCone {
  joint: ConeTwistConstraint;
  angle: number;
}
/** How much harder a foot is turned back about its own length than it is brought back into line with its shin. */
const FOOT_TWIST = 3;
/** Correction speed for an already violated stop (rad/s), and maximum impulse at a small end joint. */
const STOP_RATE = 8;
const END_STOP_IMPULSE = 120;
/** Under this (the sine of 20 degrees) a knee or an elbow is too straight for its pose to say which way it folds. */
const HINGE_CLEAR_BEND = 0.342;
/** A released limb outside its joint's range is brought inside it at this rate (radians a second), not at once. */
const CONE_CLOSING_RATE = 5.5;
interface Mark {
  body: Body;
  offset: Vec3;
}

/**
 * HOW THE BODY FOLLOWS THE GAME'S ROOT. The game moves a point (its root) and resolves that point against the
 * course; the body is carried along that travel. Most of what the root does is the body's own travel, or that travel
 * held back or turned by what it ran into: the body has that at once. But collision also *puts* the root somewhere:
 * it is set half a metre clear of a stair's riser in the step it comes off the tread, and set back from a wall it
 * had run on into. That is not a movement of his. It is owed to the root, and he makes it up the way a body would:
 * eased in and out over a third of a second, never in a frame.
 */
const FOLLOW = {
  /** Root travel past his own, in a step, that is still his at once: what one step's change of pace comes to. */
  slack: 0.01,
  /** How fast what is owed is made up (1/s, critically damped: all but a twentieth of it in a third of a second). */
  rate: 14,
  /** A root moved further than this in a step has been placed somewhere else (a respawn, a portal): he goes with it. */
  placed: 3,
  /**
   * HELD BACK FOR GOOD. The game's point can be stopped where he is not: it runs into a wall low enough for him to
   * go over the top of. He is held where it is, and until now he kept his pace: he tumbled on the spot at fifteen
   * metres a second, as on a belt, bounced as high as a room and took four seconds to lie still. Once its point has
   * made less than `short` of his travel for `grace` seconds on end, what he has of pace that way is taken from
   * him (to a third of it every `stop` seconds). A step or two short (a riser, a kerb) costs him nothing.
   */
  short: 0.3,
  grace: 0.1,
  stop: 0.15,
} as const;

/** Meeting the floor (meetFloor): from this long before the game's point lands, eased in over this long; kept clear by
 * `skin`; and never by more than `most` in a step (4 m/s: what is left of the way, he falls). */
const LANDING = { from: 0.3, ease: 0.1, skin: 0.012, most: 0.07, same: 0.5, through: 0.1, near: 0.12, fall: 3, kept: 0.8, carried: 4 } as const;

/** A glove's spheres, as shares of its length from the wrist to its fingertips: round the cuff, the palm, the fingers. */
const GLOVE = { cuff: 0.33, palm: 0.27, palmAt: 0.62, fingers: 0.18, fingersAt: 0.58 } as const;

export class SkaterRagdoll {
  readonly world = new World({ gravity: new Vec3(0, -13.6, 0), allowSleep: false });
  readonly points = new Float64Array((BODY_PARTS.length + 1) * 3);
  readonly jointRotations = new Float64Array(15 * 4);
  private readonly rigBodies: Body[] = [];
  readonly pressure = new Float64Array(BODY_PARTS.length);
  readonly radii = new Float64Array(BODY_PARTS.length);
  readonly contactTimes = new Float64Array(BODY_PARTS.length);
  readonly contactOrder: number[] = [];
  readonly center = new Vec3();
  readonly velocity = new Vec3();
  readonly boundsMin = new Vec3();
  readonly boundsMax = new Vec3();
  readonly behavior = new BailMotorControl();
  readonly sense: BodySense = {
    age: 0,
    supported: false,
    footLoad: 0,
    bodyLoad: 0,
    upperLoad: 0,
    upright: 1,
    speed: 0,
    turning: 0,
    height: 1,
    timeToHit: 1,
    outsideSupport: 0,
    floorSpeed: 0,
  };
  age = 0;
  loadedTime = 0;
  activity = 1;
  speed = 0;
  /** True while airborne contact with a rail bar owns full 3D Cannon-es gravity until ground takes over. */
  railFree = false;
  get gravity(): number {
    return 11.8 * this.scale;
  }
  private scale = 1;
  private stature = 1;
  private totalMass = 1;
  private readonly parts: Body[] = [];
  private readonly motors: Motor[] = [];
  private readonly closing: ClosingCone[] = [];
  private readonly marks: Mark[] = [];
  private readonly shapeParts = new Map<number, number>();
  private pelvis!: Body;
  private chest!: Body;
  private readonly across = new Vec3();
  private readonly anterior = new Vec3();
  private readonly top = new Vec3();
  private readonly fall = new Vec3();
  private readonly lateral = new Vec3();
  private lead = 1;
  private readonly catches = [new RaycastResult(), new RaycastResult()];
  private readonly legLengths = [0, 0, 0, 0];
  private readonly elbowAxes = [new Vec3(), new Vec3()];
  private readonly kneeAxes = [new Vec3(), new Vec3()];
  private readonly legAim = [new Vec3(), new Vec3()];
  private readonly legBend = [0, 0];
  private proneLoad = 0;
  private readonly legGoals = [new Vec3(), new Vec3()];
  private readonly effectorVelocity = new Vec3();
  private readonly muscleForce = new Vec3();
  private readonly plant = [new Vec3(), new Vec3()];
  private readonly hasPlant = [false, false];
  private releasingOnFeet = false;
  private readonly handReach = [0, 0];
  private readonly footSupport = [new Vec3(), new Vec3()];
  private readonly footWeights = [0, 0];
  private readonly rayOptions = { collisionFilterMask: BAIL_SCENERY, skipBackfaces: true };
  private impactTime = Infinity;
  private readonly landingProbe = new RaycastResult();
  private readonly floorProbe = new RaycastResult();
  private landingTime = Infinity;
  private feetUnderBody = false;
  private readonly root = new Vec3();
  private readonly previousCenter = new Vec3();
  private readonly owed = new Vec3(); // root travel not yet made up (see FOLLOW)
  private heldBack = 0; // how long the game's point has been stopped short of his travel (s: see FOLLOW)
  private readonly owedRate = new Vec3();
  private readonly support = new Vec3();
  private floorY = 0;
  private supportWeight = 0;
  private flying = false;
  private lastHostVy = 0;
  private fallen = false; // in this flight the game's point has come down at more than LANDING.fall
  private cameDown = 0; // how fast it came down lately (m/s, negative): see step
  private readonly railPerp = new Vec3(1, 0, 0);
  private railContact = false;
  private lowStraddle = false;
  private railPerchAge = 0;
  private railAirTime = 0;
  private railBiasSign = 1;
  /** True while the ragdoll is still resting atop a `BAIL_RAIL_BODIES` steel bar. */
  get perchedOnRail(): boolean {
    return this.railContact;
  }
  private readonly a = new Vec3();
  private readonly b = new Vec3();
  private readonly axis = new Vec3();
  private readonly want = new Vec3();
  private readonly current = new Vec3();
  private readonly error = new Vec3();
  private readonly rate = new Vec3();
  private readonly force = new Vec3();
  private readonly q = new Quaternion();
  private readonly relative = new Quaternion();

  constructor() {
    this.world.broadphase = new SAPBroadphase(this.world);
    installFastRagdollNarrowphase(this.world);
    const solver = this.world.solver as GSSolver;
    solver.iterations = 11;
    solver.tolerance = 0.001;
    Object.assign(this.world.defaultContactMaterial, {
      // Contact friction is applied from the solved normal impulse below.
      // A glove and a thigh carrying the same load share the same budget,
      // independent of their number of sphere/triangle contact equations.
      friction: 0,
      restitution: 0,
      contactEquationStiffness: 2e6,
      contactEquationRelaxation: 4,
    });
  }

  private part(a: Vec3, b: Vec3, mass: number, r: number, label: number, endLabel = label, centers = false): Body {
    const middle = along(a, b, 0.5),
      body = new Body({ mass, position: middle, linearDamping: 0.009, angularDamping: 0.085 });
    body.collisionFilterGroup = 1 << this.parts.length;
    const length = a.distanceTo(b);
    const direction = sub(b, a);
    direction.normalize();
    // Rounded segments carry inertia through their full length. Using spheres
    // also gives the scene adapter native sphere/triangle edge and face contact.
    const inset = centers ? 0 : Math.min(length * 0.45, r * 0.7);
    const first = a.addScaledVector(inset, direction),
      last = b.addScaledVector(-inset, direction);
    const n =
      length < (centers ? 0.01 : 1.6 * r) ? 1 : Math.min(5, Math.max(2, Math.ceil(first.distanceTo(last) / (1.7 * r)) + 1));
    for (let i = 0; i < n; i++) {
      const shape = new Sphere(r);
      body.addShape(shape, sub(along(first, last, n === 1 ? 0.5 : i / (n - 1)), middle));
      this.shapeParts.set(shape.id, i === n - 1 ? endLabel : label);
    }
    this.world.addBody(body);
    this.parts.push(body);
    return body;
  }

  private joint(
    parent: Body,
    child: Body,
    pivot: Vec3,
    tip: Vec3,
    role: Role,
    side: number,
    limit: number,
    effort: number,
    upper?: Vec3,
    cone?: JointCone,
    foldAxis?: Vec3,
  ): void {
    const direction = sub(tip, pivot);
    direction.normalize();
    const p = parent.pointToLocalFrame(pivot),
      c = child.pointToLocalFrame(pivot);
    let axis = direction.clone(),
      bend = 0,
      hinge: HingeConstraint | null = null;
    let stop: RotationalMotorEquation | null = null;
    let spread: Motor['spread'] = null, swing: Motor['swing'] = null;
    let ownTwist = 0, childAxis = direction, parentAxis = direction;
    let jointRotation: Quaternion | null = null;
    if (upper) {
      const incoming = sub(pivot, upper);
      incoming.normalize();
      const posed = incoming.cross(direction);
      const sine = posed.normalize();
      const natural = foldAxis?.clone() ?? this.flexionAxis(role, side, incoming);
      natural.addScaledVector(-natural.dot(incoming), incoming, natural);
      if (natural.normalize() < 0.05) natural.copy(this.flexionAxis(role, side, incoming));
      // A clearly folded limb supplies its plane. Its parent bone determines which side of
      // that plane is flexion, even on a backwards release or an arm raised overhead.
      axis = sine >= HINGE_CLEAR_BEND && Math.abs(posed.dot(natural)) > 0.25
        ? (posed.dot(natural) >= 0 ? posed : posed.negate()) : natural;
      bend = Math.atan2(incoming.cross(direction).dot(axis), incoming.dot(direction));
      hinge = new HingeConstraint(parent, child, {
        pivotA: p,
        pivotB: c,
        axisA: axis,
        axisB: axis,
        collideConnected: false,
      });
      hinge.enableMotor();
      // Joint stops act in the same contact solve as the ground reaction.
      // The muscle has a finite budget even when the external impact is large.
      stop = new RotationalMotorEquation(parent, child);
      stop.enabled = false;
      hinge.equations.push(stop);
      this.world.addConstraint(hinge);
    } else {
      if (!cone) throw new Error('A ball joint needs an anatomical frame.');
      const [parentFrame, childFrame] = cone.frames;
      const longitudinal = (frame: BailJointFrame) => cone.longitudinal === 'forward'
        ? frame.z : cone.longitudinal === 'up' ? frame.y : frame.y.negate();
      childAxis = longitudinal(childFrame);
      const centre = cone.centre;
      parentAxis = longitudinal(parentFrame);
      jointRotation = childFrame.rotation.mult(parentFrame.rotation.conjugate());
      const posed = Math.acos(clamp(centre.dot(childAxis), -1, 1));
      ownTwist = cone.twist;
      const joint = new ConeTwistConstraint(parent, child, {
        pivotA: p,
        pivotB: c,
        axisA: centre,
        axisB: childAxis,
        angle: Math.max(limit, posed + 0.04),
        twistAngle: Math.PI,
        collideConnected: false,
      });
      if (role === 'spine' || role === 'neck') {
        // A cosine cone loses leverage as its aperture narrows. The trunk sockets need
        // their full angular leverage against the combined load of shoulders and pelvis.
        joint.coneEquation.enabled = false;
        swing = { cone: joint, stop: new RotationalMotorEquation(parent, child) };
        swing.stop.enabled = false;
        joint.equations.push(swing.stop);
      }
      joint.twistEquation.enabled = false;
      stop = new RotationalMotorEquation(parent, child);
      stop.enabled = false;
      joint.equations.push(stop);
      if (joint.angle > limit) this.closing.push({ joint, angle: limit });
      if (cone.spread) {
        const stops: [RotationalMotorEquation, RotationalMotorEquation] =
          [new RotationalMotorEquation(parent, child), new RotationalMotorEquation(parent, child)];
        for (const s of stops) {
          s.enabled = false;
          joint.equations.push(s);
        }
        spread = { ...cone.spread, stops };
      }
      this.world.addConstraint(joint);
    }
    if (role === 'elbow') this.elbowAxes[side === 1 ? 0 : 1].copy(axis);
    if (role === 'knee') this.kneeAxes[side === 1 ? 0 : 1].copy(axis);
    this.motors.push({ parent, child, role, side, direction, hinge, stop, axis, bend, pivot: c, effort, twist: ownTwist, childAxis, parentAxis, jointRotation, spread, swing });
  }

  /** The axis a knee or an elbow folds about under an upper segment along `upper`: the way the body
   * bends (a heel goes back to the seat, a hand comes up to the chest), whatever the pose reads as. */
  private flexionAxis(role: Role, side: number, upper: Vec3): Vec3 {
    const out = new Vec3();
    if (role === 'knee') out.copy(this.across);
    else {
      // (toward the chest and the face: forward, up, and in toward the middle of him)
      const toward = this.anterior.clone();
      toward.addScaledVector(0.6, this.top, toward);
      toward.addScaledVector(0.4 * side, this.across, toward);
      upper.cross(toward, out);
    }
    out.addScaledVector(-out.dot(upper), upper, out);
    if (out.normalize() < 0.05) {
      out.copy(this.across);
      if (role === 'elbow') out.negate(out);
    }
    return out;
  }

  /** A direction in a body's own frame, given by how far it points out to `side`, forward and up. */
  private bodyDirection(across: Vec3, anterior: Vec3, top: Vec3, side: number, out: number, forward: number, up: number): Vec3 {
    const v = new Vec3();
    v.addScaledVector(-side * out, across, v);
    v.addScaledVector(forward, anterior, v);
    v.addScaledVector(up, top, v);
    v.normalize();
    return v;
  }

  begin(
    pose: Float64Array,
    root: Point3,
    spin: Point3,
    kind: FallDirection,
    fallX: number,
    fallZ: number,
    travel?: Point3,
    landmarks?: Float64Array,
    fingertips?: Float64Array,
    bulk?: { readonly pelvis: readonly number[]; readonly head: readonly number[]; readonly headJoint?: readonly number[] },
    axes?: BailJointAxes,
  ): void {
    for (const c of [...this.world.constraints]) this.world.removeConstraint(c);
    for (const b of this.parts) this.world.removeBody(b);
    this.parts.length = this.motors.length = this.marks.length = this.closing.length = 0;
    this.shapeParts.clear();
    this.behavior.reset();
    this.contactTimes.fill(-1);
    this.pressure.fill(0);
    this.contactOrder.length = 0;
    this.age = this.speed = this.loadedTime = this.supportWeight = 0;
    this.flying = false;
    this.railFree = false;
    this.railContact = false;
    this.railPerchAge = 0;
    this.railAirTime = 0;
    this.railBiasSign = 1;
    this.releasingOnFeet = kind === 'air' && Math.hypot(spin.x, spin.y, spin.z) < 1.8 && Math.abs(travel?.y ?? 0) < 0.5;
    this.hasPlant.fill(false);
    this.proneLoad = 0;
    this.lastHostVy = travel?.y ?? 0;
    this.fallen = false;
    this.cameDown = 0;
    this.root.copy(vec(root));
    this.heldBack = 0;
    this.owed.setZero();
    this.owedRate.setZero();
    const m = Array.from({ length: 15 }, (_, i) => new Vec3(pose[3 * i], pose[3 * i + 1], pose[3 * i + 2]));
    const hip = along(m[8], m[11], 0.5),
      shoulder = along(m[2], m[5], 0.5),
      waist = along(hip, shoulder, 0.43);
    this.across.copy(sub(m[11], m[8]));
    this.across.normalize();
    this.anterior.copy(sub(m[14], hip));
    this.anterior.normalize();
    this.anterior.cross(this.across, this.top);
    this.top.normalize();
    this.across.cross(this.top, this.anterior);
    this.fall.set(fallX, 0, fallZ);
    if (this.fall.normalize() < 0.001) {
      this.fall.copy(this.anterior);
      this.fall.y = 0;
      this.fall.normalize();
    }
    this.fall.cross(UP, this.lateral);
    this.lead = sub(m[2], m[5]).dot(this.fall) >= 0 ? 1 : -1;
    this.stature =
      hip.distanceTo(shoulder) + shoulder.distanceTo(m[1]) + m[8].distanceTo(m[9]) + m[9].distanceTo(m[10]);
    this.scale = clamp(this.stature / 2.23, 0.55, 1.75);
    const s = this.scale;
    this.radii.set(
      [
        0.21, 0.32, 0.14, 0.1, 0.13, 0.14, 0.1, 0.13, 0.15, 0.12, 0.09, 0.15, 0.12, 0.09, 0.1, 0.24, 0.105,
        0.105, 0.145, 0.145,
      ].map((r) => r * s),
    );
    const landmark = (n: number, fallback: Vec3) =>
      landmarks && landmarks.length >= n * 3 + 3
        ? new Vec3(landmarks[3 * n], landmarks[3 * n + 1], landmarks[3 * n + 2])
        : fallback;
    this.pelvis = this.part(m[8], m[11], 12, 0.225 * s, 0);
    const belly = this.part(hip, waist, 6, 0.178 * s, 0);
    this.chest = this.part(m[2], m[5], 15, 0.229 * s, 15);
    const neck = along(shoulder, m[1], 0.26);
    const headRadius = landmarks && landmarks.length > 30 ? landmarks[30] : 0;
    const head = headRadius > 0 ?
      this.part(landmark(8, neck), landmark(9, m[1]), 5, headRadius, 1, 1, true) :
      this.part(neck, m[1].addScaledVector(0.1 * s, this.top), 5, 0.3 * s, 1);
    this.rigBodies[0] = belly;
    this.rigBodies[1] = head;
    this.rigBodies[14] = this.chest;
    // What his pelvis and his head carry that is drawn and is not a sphere's worth of either: his shorts are a
    // bucket on his pelvis reaching to his knees, and his head has ears and a quiff. Spheres for those too
    // (x, y, z, radius each), or they go into the floor he lies on.
    for (const [body, spheres, label] of [[this.pelvis, bulk?.pelvis, 0], [head, bulk?.head, 1]] as const) {
      if (!spheres) continue;
      for (let k = 0; k + 3 < spheres.length; k += 4) {
        const shape = dress(new Sphere(spheres[k + 3]));
        body.addShape(shape, sub(new Vec3(spheres[k], spheres[k + 1], spheres[k + 2]), body.position));
        this.shapeParts.set(shape.id, label);
      }
    }
    const mark = (i: number, body: Body, world: Vec3) => {
      this.marks[i] = { body, offset: body.pointToLocalFrame(world) };
    };
    // The chest's own frame at release (the shoulders' line, the spine's, and what faces forward
    // of the two): his arms are limited against it, as his legs are against the pelvis.
    const chestAcross = sub(m[5], m[2]);
    chestAcross.normalize();
    const chestAnterior = chestAcross.cross(sub(shoulder, waist));
    if (chestAnterior.normalize() < 0.05) chestAnterior.copy(this.anterior);
    const chestTop = chestAnterior.cross(chestAcross);
    chestTop.normalize();
    const pelvisFrame = new BailJointFrame(this.across, this.top);
    const bellyFrame = BailJointFrame.posed(axes, 0, chestAcross, sub(waist, hip));
    const chestFrame = BailJointFrame.posed(axes, 14, chestAcross, chestTop);
    const headFrame = BailJointFrame.posed(axes, 1, chestAcross, sub(m[1], neck));
    this.joint(this.pelvis, belly, hip, waist, 'spine', 0, 0.32, 100, undefined,
      { centre: pelvisFrame.y, twist: 0.22, frames: [pelvisFrame, bellyFrame], longitudinal: 'up' });
    this.joint(belly, this.chest, waist, shoulder, 'spine', 0, 0.38, 105, undefined,
      { centre: bellyFrame.y, twist: 0.32, frames: [bellyFrame, chestFrame], longitudinal: 'up' });
    this.joint(this.chest, head, neck, m[1], 'neck', 0, 0.95, 20, undefined,
      { centre: chestFrame.y, twist: 1.14, frames: [chestFrame, headFrame], longitudinal: 'up',
        spread: { outward: chestFrame.x, out: 0.70, in: 0.70 } });
    mark(0, this.pelvis, m[0]);
    mark(1, head, m[1]);
    mark(HEAD_JOINT_POINT, head, bulk?.headJoint ? new Vec3(bulk.headJoint[0], bulk.headJoint[1], bulk.headJoint[2]) : m[1]);
    mark(14, this.pelvis, m[14]);
    mark(15, this.chest, shoulder);
    for (const side of [1, -1]) {
      const i = side === 1 ? 2 : 5,
        k = side === 1 ? 8 : 11;
      const arm = this.part(m[i], m[i + 1], 2.25, 0.105 * s, i, i + 1);
      const h = side === 1 ? 0 : 1;
      const wrist = landmark(h, along(m[i + 1], m[i + 2], 0.77)),
        fore = this.part(m[i + 1], wrist, 1.55, 0.09 * s, side === 1 ? 16 : 17, i + 1);
      const hand = this.part(wrist, m[i + 2], 0.75, 0.108 * s, i + 2);
      // His gloves are far larger than a hand: a cuff as thick as his thigh round the wrist, and fingers that
      // reach twice as far as his palm. All of it is the hand's body. (With a palm's worth of it, the cuff and
      // the fingers went into the floor, and the whole of him was lifted clear of it to bring them out.)
      if (fingertips && fingertips.length >= 12) {
        const tip = new Vec3(fingertips[3 * h], fingertips[3 * h + 1], fingertips[3 * h + 2]);
        const knuckle = new Vec3(fingertips[6 + 3 * h], fingertips[7 + 3 * h], fingertips[8 + 3 * h]);
        const reach = wrist.distanceTo(tip);
        if (reach > 0.2 * s) {
          const glove = (at: Vec3, radius: number): void => {
            const shape = dress(new Sphere(radius));
            hand.addShape(shape, sub(at, hand.position));
            this.shapeParts.set(shape.id, i + 2);
          };
          glove(wrist, GLOVE.cuff * reach);
          glove(along(wrist, knuckle, GLOVE.palmAt), GLOVE.palm * reach);
          glove(along(knuckle, tip, GLOVE.fingersAt), GLOVE.fingers * reach);
        }
      }
      this.handReach[side === 1 ? 0 : 1] = m[i].distanceTo(m[i + 1]) + m[i + 1].distanceTo(m[i + 2]);
      // The shoulder socket opens out and forward. It admits an almost overhead arm while
      // keeping the swing-twist singularity (straight above the shoulder) outside the cone.
      const upperArm = sub(m[i], m[i + 1]), lowerArm = sub(m[i + 1], wrist);
      const armFrame = BailJointFrame.posed(axes, i, chestAcross, upperArm);
      const foreFrame = BailJointFrame.posed(axes, i + 1, armFrame.x, lowerArm);
      const handFrame = BailJointFrame.posed(axes, i + 2, foreFrame.x, sub(wrist, m[i + 2]));
      this.joint(this.chest, arm, m[i], m[i + 1], 'arm', side, 2.02, 42, undefined,
        { centre: this.bodyDirection(chestAcross, chestAnterior, chestTop, side, 0.71, 0.43, -0.55), twist: 1.40,
          frames: [chestFrame, armFrame], longitudinal: 'down' });
      this.joint(arm, fore, m[i + 1], wrist, 'elbow', side, 0, 18, m[i], undefined, axes ? armFrame.x.negate() : undefined);
      this.joint(fore, hand, wrist, m[i + 2], 'hand', side, 1.32, 4, undefined,
        { centre: foreFrame.y.negate(), twist: 0.65, frames: [foreFrame, handFrame], longitudinal: 'down',
          spread: { outward: foreFrame.z, out: 0.43, in: 0.60 } });
      mark(i, this.chest, m[i]);
      mark(i + 1, fore, m[i + 1]);
      mark(i + 2, hand, m[i + 2]);
      mark(side === 1 ? 16 : 17, fore, fore.position);
      this.rigBodies[i] = arm;
      this.rigBodies[i + 1] = fore;
      this.rigBodies[i + 2] = hand;
      const ankle = landmark(2 + h, m[k + 2].addScaledVector(0.107 * s, this.top));
      this.legLengths[h * 2] = m[k].distanceTo(m[k + 1]);
      this.legLengths[h * 2 + 1] = ankle.distanceTo(m[k + 1]);
      const thigh = this.part(m[k], m[k + 1], 7, 0.144 * s, side === 1 ? 18 : 19, k + 1);
      const shin = this.part(m[k + 1], ankle, 3.3, 0.104 * s, k + 1);
      const sole = m[k + 2].addScaledVector(0.103 * s, this.top);
      const foot = this.part(
        landmark(5 + h * 2, m[k + 2].addScaledVector(-0.135 * s, this.anterior)).addScaledVector(0.085 * s, this.top),
        landmark(4 + h * 2, m[k + 2].addScaledVector(0.175 * s, this.anterior)).addScaledVector(0.085 * s, this.top),
        1.1,
        0.103 * s,
        k + 2,
      );
      this.rigBodies[k] = thigh;
      this.rigBodies[k + 1] = shin;
      this.rigBodies[k + 2] = foot;
      // A hip: 120 degrees forward of standing and 20 back, and less than 50 out to the side. The cone
      // is centred 50 degrees forward of straight down, a little out, and is 70 degrees.
      const thighFrame = BailJointFrame.posed(axes, k, this.across, sub(m[k], m[k + 1]));
      const shinFrame = BailJointFrame.posed(axes, k + 1, thighFrame.x, sub(m[k + 1], ankle));
      const footFrame = BailJointFrame.posed(axes, k + 2, shinFrame.x, this.top);
      this.joint(this.pelvis, thigh, m[k], m[k + 1], 'leg', side, 1.22, 76, undefined,
        { centre: this.bodyDirection(this.across, this.anterior, this.top, side, 0.12, 0.766, -0.643), twist: 0.65,
          frames: [pelvisFrame, thighFrame], longitudinal: 'down',
          spread: { outward: this.bodyDirection(this.across, this.anterior, this.top, side, 1, 0, 0), out: 0.87, in: 0.5 } });
      this.joint(thigh, shin, m[k + 1], ankle, 'knee', side, 0, 42, m[k], undefined, axes ? thighFrame.x : undefined);
      this.joint(shin, foot, ankle, sole.addScaledVector(0.18 * s, this.anterior), 'foot', side, 0.72, 11, undefined,
        { centre: this.bodyDirection(shinFrame.x, shinFrame.z, shinFrame.y, side, 0, 0.98, -0.20), twist: 0.45,
          frames: [shinFrame, footFrame], longitudinal: 'forward',
          spread: { outward: shinFrame.x, out: 0.40, in: 0.40 } });
      mark(k, this.pelvis, m[k]);
      mark(k + 1, shin, m[k + 1]);
      mark(k + 2, foot, m[k + 2]);
      mark(side === 1 ? 18 : 19, thigh, thigh.position);
    }
    // Skin and sockets overlap around the shoulder and hip in a deep manual.
    // Exclude pairs already touching in the captured pose and direct joint
    // neighbours. Separated hands, knees, head and torso can collide in flight.
    for (let k = 0; k < this.motors.length; k++) {
      const a = this.motors[k].parent,
        b = this.motors[k].child;
      a.collisionFilterMask &= ~b.collisionFilterGroup;
      b.collisionFilterMask &= ~a.collisionFilterGroup;
    }
    for (let i = 0; i < this.parts.length; i++) {
      const a = this.parts[i];
      const apx = a.position.x,
        apy = a.position.y,
        apz = a.position.z;
      const aOff = a.shapeOffsets,
        aShapes = a.shapes;
      const aCount = aOff.length;
      for (let j = i + 1; j < this.parts.length; j++) {
        const b = this.parts[j];
        if (!(a.collisionFilterMask & b.collisionFilterGroup)) continue;
        const bpx = b.position.x,
          bpy = b.position.y,
          bpz = b.position.z;
        const bOff = b.shapeOffsets,
          bShapes = b.shapes;
        const bCount = bOff.length;
        let overlap = false;
        outer: for (let k = 0; k < aCount; k++) {
          const p = aOff[k];
          const ax = apx + p.x,
            ay = apy + p.y,
            az = apz + p.z;
          const ar = (aShapes[k] as Sphere).radius;
          for (let l = 0; l < bCount; l++) {
            const q = bOff[l];
            const dx = ax - (bpx + q.x);
            const dy = ay - (bpy + q.y);
            const dz = az - (bpz + q.z);
            const rSum = ar + (bShapes[l] as Sphere).radius;
            if (dx * dx + dy * dy + dz * dz < rSum * rSum) {
              overlap = true;
              break outer;
            }
          }
        }
        if (overlap) {
          a.collisionFilterMask &= ~b.collisionFilterGroup;
          b.collisionFilterMask &= ~a.collisionFilterGroup;
        }
      }
    }
    this.totalMass = this.parts.reduce((sum, b) => sum + b.mass, 0);
    this.measure();
    for (const b of this.parts) if (travel) b.velocity.set(travel.x, 0, travel.z);
    this.addSpin(spin);
    this.feetUnderBody = this.sense.upright > 0.38 && Math.hypot(spin.x, spin.y, spin.z) < 7;
    this.sense.footLoad =
      this.sense.bodyLoad =
      this.sense.upperLoad =
      this.sense.outsideSupport =
      this.sense.turning =
        0;
    this.sense.timeToHit = kind === 'air' ? 1 : 0;
    this.floorY = root.y;
    this.writePoints();
    // On a neutral release both soles have just lost board support. Transfer
    // weight down into them; their individual friction supplies the trip.
    if (this.releasingOnFeet)
      for (const b of this.parts) {
        const feet = b === this.marks[10].body || b === this.marks[13].body;
        const shins = b === this.marks[9].body || b === this.marks[12].body;
        b.velocity.y -= (feet ? 1.95 : shins ? 1.25 : 0.45) * this.scale;
      }
    // (his travel, known before the first step is solved)
    this.velocity.setZero();
    for (const b of this.parts) this.velocity.addScaledVector(b.mass / this.totalMass, b.velocity, this.velocity);
  }

  /**
   * A fall begun by a collision is begun from the pose drawn before that collision put the root where it is. That
   * setting of the root is not travel of his: his travel is counted from where the root has been left.
   */
  rebase(root: Point3): void {
    this.root.set(root.x, root.y, root.z);
  }

  /**
   * STOPPED BY WHAT ONLY THE GAME'S POINT MEETS. A course's boundary is solid to the game's point and is not in this
   * world at all: nothing of him can touch it. The point is put back from it and loses its pace into it in that
   * step. He kept his, and on the floor the game takes its next step's travel from him (see step): so he threw the
   * point at the boundary again every step, and where a deck ends short of it the point was off the deck and back on
   * it by turns, each undoing the count of the other, and he never lay still or got up. What he has of pace into the
   * boundary is taken from him with the point's. `nx`, `nz` is the boundary's normal, out of it toward him; his
   * travel along it, his turning and the swing of his limbs are left as they were.
   */
  stopAgainst(nx: number, nz: number): void {
    const length = Math.hypot(nx, nz);
    if (length < 1e-6 || this.totalMass <= 0) return;
    nx /= length;
    nz /= length;
    // (his travel as his parts have it now: a strike since the last step is not yet in what was measured)
    let into = 0;
    for (const b of this.parts) into += (b.mass / this.totalMass) * (b.velocity.x * nx + b.velocity.z * nz);
    if (into >= 0) return;
    for (const b of this.parts) {
      b.velocity.x -= into * nx;
      b.velocity.z -= into * nz;
    }
    this.measure();
  }

  /** Apply the same change in speed to every part, preserving spin and relative limb motion. */
  scalePlanarTravel(factor: number): void {
    const dx = (factor - 1) * this.velocity.x, dz = (factor - 1) * this.velocity.z;
    for (const b of this.parts) {
      b.velocity.x += dx;
      b.velocity.z += dz;
    }
    this.measure();
  }

  addSpin(spin: Point3): void {
    this.axis.set(spin.x, spin.y, spin.z);
    for (const b of this.parts) {
      b.angularVelocity.vadd(this.axis, b.angularVelocity);
      b.position.vsub(this.center, this.a);
      this.axis.cross(this.a, this.b);
      b.velocity.vadd(this.b, b.velocity);
    }
  }

  inheritMotion(relative: Float64Array): void {
    for (const m of this.motors) {
      const id = this.marks.findIndex((p) => p.body === m.child);
      if (id < 0 || id >= 14) continue;
      const j = id * 3;
      m.child.velocity.set(this.velocity.x + relative[j], relative[j + 1], this.velocity.z + relative[j + 2]);
    }
  }

  /** Continue each part's motion from a posed impact. The pelvis carries
   * the hips independently of the two joints that turn the chest. */
  inheritImpact(sample: (joint: number, center: Point3, velocity: Point3, spin: Point3) => void): void {
    this.rigBodies.forEach((part, i) => sample(i, part.position, part.velocity, part.angularVelocity));
    sample(15, this.pelvis.position, this.pelvis.velocity, this.pelvis.angularVelocity);
    this.measure();
  }

  strike(normal: Point3, impulse: Point3, feetLanding = false): void {
    // Normal contact impulses belong to the solver. Gameplay can also deliver
    // an impulse before a collision pair exists (a kick, launch or wall hit).
    if (normal.y > 0.45) {
      if (feetLanding) for (const b of this.parts) b.velocity.y = Math.min(b.velocity.y, -4.4 * this.scale);
      return;
    }
    let lowest = Infinity,
      body = this.pelvis;
    this.axis.set(normal.x, normal.y, normal.z);
    for (const b of this.parts) {
      const d = b.position.dot(this.axis);
      if (d < lowest) {
        lowest = d;
        body = b;
      }
    }
    this.a.set(impulse.x, impulse.y, impulse.z);
    const magnitude = this.a.length();
    if (magnitude < 0.001) return;
    this.a.scale(Math.min(1, 6 / magnitude) * body.mass, this.a);
    body.applyImpulse(this.a);
  }

  /**
   * Release into real-gravity 3D Cannon-es contact against the rail bar in
   * `BailScenery` until the ground takes over. Preserves the real fall momentum,
   * horizontal travel and rail slope/curve with zero synthetic upward bounce.
   */
  applyRailImpact(
    mode: 'nutshot' | 'lowStraddle' | 'slam' | 'tummy' | 'slip',
    fallVy: number,
    railTangent: Point3,
    sideBias = 0,
    sideTip = 0,
  ): void {
    this.railFree = true;
    this.lowStraddle = mode === 'lowStraddle';
    this.railContact = true;
    this.railPerchAge = 0;
    this.railAirTime = 0;
    this.flying = false;
    this.releasingOnFeet = false;
    const tXZ = Math.hypot(railTangent.x, railTangent.z);
    if (tXZ > 1e-4) this.railPerp.set(-railTangent.z / tXZ, 0, railTangent.x / tXZ);
    else this.railPerp.copy(this.lateral);
    this.railBiasSign = sideBias !== 0 ? Math.sign(sideBias) : this.lead;
    const down = Math.min(0, fallVy);
    const speedDown = -down;
    if (mode === 'nutshot' || this.lowStraddle) {
      const pelvisVy = clamp(down * 0.03, -0.7, 0);
      const bellyVy = clamp(down * 0.18, -7.5, 0);
      const upperVy = clamp(down * 0.42, -21.0, 0);
      const armVy = clamp(down * 0.46, -22.0, 0);
      const legVy = clamp(down * 0.22, -9.5, 0);
      // Heavy impacts (like a 46 m/s Body Slam) shear off the curved top of a round pipe
      // instead of delicately balancing dead-square along Cannon-es's flat box collider.
      const slamShear = speedDown > 24 ? clamp((speedDown - 24) * 0.085, 0, 1.95) * this.railBiasSign : 0;
      const tipLateral = sideTip * this.railBiasSign;
      const belly = this.rigBodies[0];
      const head = this.rigBodies[1];
      const chest = this.rigBodies[14];
      for (const b of this.parts) {
        if (b === this.pelvis) {
          b.velocity.x *= 0.86;
          b.velocity.z *= 0.86;
          b.velocity.y = pelvisVy;
          if (slamShear !== 0) {
            b.velocity.x += this.railPerp.x * slamShear * 0.35;
            b.velocity.z += this.railPerp.z * slamShear * 0.35;
          }
          if (tipLateral !== 0) {
            b.velocity.x += this.railPerp.x * tipLateral * 0.28;
            b.velocity.z += this.railPerp.z * tipLateral * 0.28;
          }
        } else if (b === belly) {
          b.velocity.y = Math.min(0, b.velocity.y + bellyVy);
          if (slamShear !== 0) {
            b.velocity.x += this.railPerp.x * slamShear * 0.65;
            b.velocity.z += this.railPerp.z * slamShear * 0.65;
          }
          if (tipLateral !== 0) {
            b.velocity.x += this.railPerp.x * tipLateral * 0.72;
            b.velocity.z += this.railPerp.z * tipLateral * 0.72;
          }
        } else if (b === chest || b === head) {
          b.velocity.y = Math.min(0.15, b.velocity.y + upperVy);
          if (slamShear !== 0) {
            b.velocity.x += this.railPerp.x * slamShear;
            b.velocity.z += this.railPerp.z * slamShear;
          }
          if (tipLateral !== 0) {
            b.velocity.x += this.railPerp.x * tipLateral;
            b.velocity.z += this.railPerp.z * tipLateral;
          }
        } else if (
          b === this.rigBodies[2] || b === this.rigBodies[3] || b === this.rigBodies[4] ||
          b === this.rigBodies[5] || b === this.rigBodies[6] || b === this.rigBodies[7]
        ) {
          b.velocity.y = Math.min(0.25, b.velocity.y + armVy);
          if (tipLateral !== 0) {
            b.velocity.x += this.railPerp.x * tipLateral * 0.85;
            b.velocity.z += this.railPerp.z * tipLateral * 0.85;
          }
        } else {
          b.velocity.y = Math.min(0, b.velocity.y + legVy);
          if (tipLateral !== 0) {
            b.velocity.x += this.railPerp.x * tipLateral * 0.15;
            b.velocity.z += this.railPerp.z * tipLateral * 0.15;
          }
        }
      }
      if (Math.abs(railTangent.y) > 0.05) {
        // Keep the component of the impact along the slope. Killing all
        // vertical velocity on contact also killed the downhill part of the
        // fall and left the pelvis perched across an inclined rail.
        const along = Math.abs(railTangent.y) * speedDown;
        const slopeKick = (clamp(speedDown * .14, .35, 2.8) + Math.min(1.8, along)) * (railTangent.y < 0 ? 1 : -1);
        for (const b of this.parts) {
          b.velocity.x += railTangent.x * slopeKick;
          b.velocity.z += railTangent.z * slopeKick;
        }
      }
      this.lastHostVy = Math.min(0, down * 0.45);
    } else if (mode === 'tummy') {
      // Belly-first catch across the rope/bar: abdomen stops dead on the crown
      // while upper torso & arms jackknife down toward railBiasSign and legs
      // drape behind before following over the bar into a steep drop.
      const bellyVy = clamp(down * 0.08, -0.8, -0.15);
      const upperVy = clamp(down * 0.56, -7.2, -3.2);
      const armVy = clamp(down * 0.62, -7.8, -3.6);
      const pelvisVy = clamp(down * 0.24, -3.0, -1.2);
      const legVy = clamp(down * 0.34, -4.4, -1.8);
      const tipSign = this.railBiasSign;
      const belly = this.rigBodies[0];
      const head = this.rigBodies[1];
      const chest = this.rigBodies[14];
      for (const b of this.parts) {
        if (b === belly) {
          b.velocity.x *= 0.82;
          b.velocity.z *= 0.82;
          b.velocity.y = bellyVy;
          b.velocity.x += this.railPerp.x * 0.34 * tipSign;
          b.velocity.z += this.railPerp.z * 0.34 * tipSign;
        } else if (b === chest || b === head) {
          b.velocity.y = Math.min(0, b.velocity.y + upperVy);
          b.velocity.x += this.railPerp.x * 0.72 * tipSign;
          b.velocity.z += this.railPerp.z * 0.72 * tipSign;
        } else if (
          b === this.rigBodies[2] || b === this.rigBodies[3] || b === this.rigBodies[4] ||
          b === this.rigBodies[5] || b === this.rigBodies[6] || b === this.rigBodies[7]
        ) {
          b.velocity.y = Math.min(0, b.velocity.y + armVy);
          b.velocity.x += this.railPerp.x * 0.65 * tipSign;
          b.velocity.z += this.railPerp.z * 0.65 * tipSign;
        } else if (b === this.pelvis) {
          b.velocity.y = Math.min(0, b.velocity.y + pelvisVy);
          b.velocity.x += this.railPerp.x * 0.40 * tipSign;
          b.velocity.z += this.railPerp.z * 0.40 * tipSign;
        } else {
          b.velocity.y = Math.min(0, b.velocity.y + legVy);
          b.velocity.x += this.railPerp.x * 0.34 * tipSign;
          b.velocity.z += this.railPerp.z * 0.34 * tipSign;
        }
      }
      this.lastHostVy = Math.min(-1.0, down * 0.35);
    } else if (mode === 'slam') {
      const slamVy = clamp(down * 0.62, -18.0, -4.5);
      const slamShear = clamp(speedDown * 0.05, 0.8, 2.2) * this.railBiasSign;
      for (const b of this.parts) {
        b.velocity.y = Math.min(0, b.velocity.y + slamVy);
        b.velocity.x += this.railPerp.x * slamShear * (b === this.pelvis ? 0.45 : 0.85);
        b.velocity.z += this.railPerp.z * slamShear * (b === this.pelvis ? 0.45 : 0.85);
      }
      this.lastHostVy = slamVy;
    } else {
      // Controlled balance-loss tipping couple: tips shoulders gently toward railBiasSign
      // and drops straight downward past the rope/rail without horizontal catapulting.
      const slipVy = clamp(down, -4.0, 0);
      const belly = this.rigBodies[0];
      const chest = this.rigBodies[14];
      const head = this.rigBodies[1];
      for (const b of this.parts) {
        const upper = b === chest || b === head ||
          b === this.rigBodies[2] || b === this.rigBodies[3] || b === this.rigBodies[4] ||
          b === this.rigBodies[5] || b === this.rigBodies[6] || b === this.rigBodies[7];
        const dropBoost = upper ? -0.95 : b === belly ? -0.75 : b === this.pelvis ? -0.65 : -0.55;
        b.velocity.y = Math.min(0, b.velocity.y + slipVy + dropBoost);
        const sideKick = (upper ? 0.24 : b === belly ? 0.10 : b === this.pelvis ? 0 : -0.14) * this.railBiasSign;
        b.velocity.x += this.railPerp.x * sideKick;
        b.velocity.z += this.railPerp.z * sideKick;
      }
      this.lastHostVy = Math.min(-0.65, slipVy);
    }
    this.measure();
    this.writePoints();
  }

  basis(out: Float64Array): void {
    for (const [i, v] of [this.across, this.top, this.anterior].entries()) {
      this.pelvis.quaternion.vmult(v, this.a);
      out[3 * i] = this.a.x;
      out[3 * i + 1] = this.a.y;
      out[3 * i + 2] = this.a.z;
    }
  }

  private measure(): void {
    this.center.setZero();
    this.velocity.setZero();
    for (const b of this.parts) {
      const w = b.mass / this.totalMass;
      this.center.addScaledVector(w, b.position, this.center);
      this.velocity.addScaledVector(w, b.velocity, this.velocity);
    }
    this.sense.turning = (this.chest.angularVelocity.length() + this.pelvis.angularVelocity.length()) * 0.5;
    this.speed = this.velocity.length();
    this.sense.floorSpeed = Math.hypot(this.velocity.x, this.velocity.z);
    this.chest.quaternion.vmult(this.top, this.a);
    this.sense.upright = this.a.y;
  }

  private predictHands(): void {
    this.impactTime = Infinity;
    for (let h = 0; h < 2; h++) {
      const i = h === 0 ? 2 : 5,
        hit = this.catches[h];
      hit.reset();
      const mark = this.marks[i];
      mark.body.pointToWorldFrame(mark.offset, this.a);
      mark.body.getVelocityAtWorldPoint(this.a, this.b);
      // Reach from this shoulder into its impending path. The actual finite
      // face supplies the wrist target and normal, including a wall or rail.
      this.want.copy(this.b);
      this.want.y += this.flying ? this.lastHostVy : 0;
      this.want.addScaledVector(2.1, this.fall, this.want);
      this.want.y -= 5.8 * this.scale;
      const speed = this.want.normalize(),
        reach = this.handReach[h];
      this.a.addScaledVector(reach + speed * 0.16, this.want, this.current);
      if (this.world.raycastClosest(this.a, this.current, this.rayOptions, hit))
        this.impactTime = Math.min(this.impactTime, Math.max(0, hit.distance - reach) / Math.max(0.1, speed));
    }
  }

  private predictLanding(gravity: number): void {
    this.landingTime = Infinity;
    if (!this.flying) return;
    const h = 0.36;
    this.a.set(
      this.center.x + this.velocity.x * h,
      this.center.y + 0.25,
      this.center.z + this.velocity.z * h,
    );
    this.b.copy(this.a);
    this.b.y -= 13;
    this.landingProbe.reset();
    if (
      !this.world.raycastClosest(this.a, this.b, this.rayOptions, this.landingProbe) ||
      this.landingProbe.hitNormalWorld.y < 0.35
    )
      return;
    const height = Math.max(0, this.center.y - this.landingProbe.hitPointWorld.y - 0.44 * this.stature);
    this.landingTime = (this.lastHostVy + Math.sqrt(this.lastHostVy ** 2 + 2 * gravity * height)) / gravity;
  }

  /**
   * THE FLOOR IS MET BY THE BODY. In the air he is carried by the point the game moves, which is where his feet were
   * when he was let go: turned over in flight, the lowest of him is anything up to a metre above that point, or
   * below it. The game lands (and bounces) that point. So over the last moments before it does, he is brought down
   * (or up) by what is between the lowest of him and the floor under it, and they arrive together: he was seen to
   * stop and rebound in the air over the floor, and then drop onto it.
   */
  private meetFloor(shift: number, timeToFloor: number, dt: number, root: Point3): number {
    const coming = timeToFloor >= 0 && timeToFloor < LANDING.from;
    if (!coming && !this.fallen) return 0;
    // How far the lowest of him is over the floor under it, and how far the game's point is over the floor under that.
    const landing = this.floorUnder(root.x, root.y, root.z);
    if (!Number.isFinite(landing)) return 0;
    // (the game's point has come down and is at the floor: it bounces there a step or two before the game calls it
    // landed. He does not go up with it, or hang where it left him. The lowest of him stays down on the floor.)
    const down = this.fallen && root.y - landing < LANDING.near;
    if (!coming && !down) return 0;
    const low = this.lowest();
    if (!Number.isFinite(low)) return 0;
    const under = this.sameFloor(this.floorUnder(this.a.x, low + shift, this.a.z), landing);
    const apart = low + shift - under - LANDING.skin - (down ? 0 : root.y - landing);
    const lead = down ? 1 : clamp((LANDING.from - timeToFloor) / LANDING.ease, 0, 1);
    return clamp(apart * (down ? 1 : Math.min(1, dt / Math.max(timeToFloor, dt))) * lead * lead * (3 - 2 * lead), -LANDING.most, LANDING.most);
  }

  /**
   * WHAT THE GAME'S POINT FALLS THROUGH IS NOT THERE. The game says where he may go: in the air he is carried by its
   * point, and that point goes where the game's own collision lets it. Where it has come down through a floor the
   * solver still has (a pad that has gone from under him, and has not gone from what the solver is told is solid),
   * that floor is no floor of his for the rest of the fall: nothing of him lands on it or is held by it. (Carried
   * down through one, he was left hanging from it by whatever of him had not got through: a metre in the air over
   * the floor the game had landed him on, and never still.)
   */
  private passThrough(root: Point3): void {
    for (let layer = 0; layer < 4; layer++) {
      this.b.set(this.root.x, this.root.y + 0.3, this.root.z);
      this.axis.set(root.x, root.y, root.z);
      this.floorProbe.reset();
      if (!this.world.raycastClosest(this.b, this.axis, this.rayOptions, this.floorProbe)) return;
      const hit = this.floorProbe;
      if (!hit.body || BAIL_RAIL_BODIES.has(hit.body) || hit.hitNormalWorld.y < 0.35 || hit.hitPointWorld.y - root.y < LANDING.through) return;
      hit.body.collisionFilterGroup = hit.body.collisionFilterMask = 0;
    }
  }

  /**
   * The floor under a part of him is the floor the game is landing him on, or a step of it (`LANDING.same`): a
   * stair's next tread, a kerb. Anything else the solver has under him there is not his floor. The game's point
   * goes where the game's own collision lets it, and it has just gone through that: a platform that is no longer
   * there, a ledge he is falling past. (Brought down to meet one of those, he was left hanging by it in the air
   * over the floor the game had landed him on.)
   */
  private sameFloor(under: number, landing: number): number {
    return Number.isFinite(under) && Math.abs(under - landing) <= LANDING.same ? under : landing;
  }

  /** The height of the lowest point of him; `this.a` is left at the centre of the sphere it is on. */
  private lowest(): number {
    let low = Infinity,
      x = 0,
      y = 0,
      z = 0;
    for (const b of this.parts)
      for (let k = 0; k < b.shapes.length; k++) {
        b.quaternion.vmult(b.shapeOffsets[k], this.a);
        const bottom = b.position.y + this.a.y - (b.shapes[k] as Sphere).radius;
        if (bottom < low) {
          low = bottom;
          x = b.position.x + this.a.x;
          y = b.position.y + this.a.y;
          z = b.position.z + this.a.z;
        }
      }
    this.a.set(x, y, z);
    return low;
  }

  /** The floor's height under a point, looked for from a little over it down. */
  private floorUnder(x: number, y: number, z: number): number {
    let startY = y + 0.6;
    const endY = y - 40;
    for (let attempt = 0; attempt < 3; attempt++) {
      this.b.set(x, startY, z);
      this.axis.set(x, endY, z);
      this.floorProbe.reset();
      if (!this.world.raycastClosest(this.b, this.axis, this.rayOptions, this.floorProbe)) return NaN;
      if (this.floorProbe.body && BAIL_RAIL_BODIES.has(this.floorProbe.body)) {
        startY = this.floorProbe.hitPointWorld.y - 0.14;
        continue;
      }
      return this.floorProbe.hitNormalWorld.y >= 0.35 ? this.floorProbe.hitPointWorld.y : NaN;
    }
    return NaN;
  }

  private orientInFlight(): void {
    if (
      !this.flying ||
      !this.feetUnderBody ||
      this.landingTime > 0.19 ||
      this.age < 0.045 ||
      this.sense.bodyLoad > 0.04
    )
      return;
    // A bounded pelvis assist can right a released, still-upright skater.
    // If a violent throw has already inverted the trunk, the arm catch and
    // shoulder roll absorb the landing. No world orientation is assigned.
    const n = this.landingProbe.hitNormalWorld;
    this.want.set(n.x + this.fall.x * 0.12, n.y, n.z + this.fall.z * 0.12);
    this.want.normalize();
    this.steerTrunk(this.pelvis, 150);
    this.steerTrunk(this.chest, 175);
  }

  private protectTrunk(): void {
    if (!this.releasingOnFeet || this.flying || this.age < 0.045) return;
    // When the sole loses traction the hands reach into the path of travel
    // and the trunk pitches ahead of the hips. The opposite angular impulse
    // passes through the legs. It resists a knee impact pole-vaulting the
    // pelvis over the shoulders while the upper body is still upright.
    const height = (this.center.y - this.floorY) / this.stature;
    const incline = clamp(1.75 - height * 2.05, 0.27, 1.37);
    this.want.copy(this.fall);
    this.want.scale(Math.sin(incline), this.want);
    this.want.y = Math.cos(incline);
    this.steerTrunk(this.chest, 125, true);
    this.steerTrunk(this.pelvis, 90, true);
  }

  private steerTrunk(body: Body, limit: number, counterLegs = false): void {
    body.quaternion.vmult(this.top, this.current);
    this.current.cross(this.want, this.error);
    const sine = this.error.length();
    if (sine > 1e-5)
      this.error.scale(Math.atan2(sine, clamp(this.current.dot(this.want), -1, 1)) / sine, this.error);
    this.rate.copy(body.angularVelocity);
    this.rate.addScaledVector(-this.rate.dot(this.want), this.want, this.rate);
    this.error.scale(48, this.force);
    this.force.addScaledVector(-9.0, this.rate, this.force);
    const effort = this.force.length();
    if (effort < 0.001) return;
    this.force.scale((Math.min(limit * this.scale, effort * 9) / effort) * this.activity, this.force);
    body.torque.vadd(this.force, body.torque);
    if (counterLegs) {
      for (let h = 0; h < 2; h++) {
        const thigh = this.rigBodies[8 + 3 * h], arm = this.rigBodies[2 + 3 * h];
        const armSupport = Math.min(this.proneLoad, this.sense.upperLoad * 3);
        thigh.torque.addScaledVector(-0.5 * (1 - armSupport), this.force, thigh.torque);
        arm.torque.addScaledVector(-0.5 * armSupport, this.force, arm.torque);
      }
    }
  }

  private aimLandingLegs(dt: number): void {
    if (!this.releasingOnFeet || this.flying) return;
    const kneeLoad = Math.max(this.pressure[9], this.pressure[12]);
    if (this.sense.upperLoad > 0.035 || this.sense.upright < 0.35 || kneeLoad > 0.12)
      this.proneLoad = Math.min(1, this.proneLoad + 8 * dt);
    for (let h = 0; h < 2; h++) {
      const k = h === 0 ? 8 : 11;
      const hip = this.marks[k];
      hip.body.pointToWorldFrame(hip.offset, this.a);
      if (!this.hasPlant[h]) {
        // Let each shoe find its own first landing. A forward-moving hip
        // subsequently flexes that leg about the planted sole.
        const shoe = this.marks[k + 2];
        shoe.body.pointToWorldFrame(shoe.offset, this.plant[h]);
        this.plant[h].y = this.floorY + 0.09 * this.scale;
        if (this.footWeights[h] > 0.005) this.hasPlant[h] = true;
      } else {
        // A wheel-speed dismount lands on moving shoes. They slide under
        // the advancing hips before the kneecap takes the remainder.
        this.plant[h].x += this.velocity.x * dt * 0.70;
        this.plant[h].z += this.velocity.z * dt * 0.70;
      }
      const upper = this.legLengths[h * 2], lower = this.legLengths[h * 2 + 1];
      const length = upper + lower;
      this.pelvis.quaternion.vmult(this.across, this.b);
      // As the knee meets ground the shoe trails, slowing and extending
      // along the floor. Keep independent lateral clearance for each leg.
      this.a.addScaledVector(-length * (h === 0 ? 0.85 : 0.71), this.fall, this.want);
      this.want.addScaledVector((h === 0 ? -0.13 : 0.13) * length, this.b, this.want);
      this.want.y = this.floorY + 0.11 * this.scale;
      const unload = clamp((0.53 - (this.a.y - this.floorY) / length) * 3.5, 0, 1);
      this.plant[h].lerp(this.want, unload, this.want);
      this.legGoals[h].copy(this.want);
      this.want.vsub(this.a, this.want);
      const distance = clamp(this.want.normalize(), Math.abs(upper - lower) + 0.04, length - 0.01);
      const along = (upper * upper + distance * distance - lower * lower) / (2 * distance);
      this.pelvis.quaternion.vmult(this.anterior, this.b);
      this.b.lerp(this.fall, 0.83, this.b);
      this.b.addScaledVector(-this.b.dot(this.want), this.want, this.b);
      this.b.normalize();
      this.want.scale(along, this.legAim[h]);
      this.legAim[h].addScaledVector(Math.sqrt(Math.max(0, upper * upper - along * along)), this.b, this.legAim[h]);
      this.legAim[h].normalize();
      const geometricBend = Math.acos(clamp((distance * distance - upper * upper - lower * lower) / (2 * upper * lower), -1, 1));
      const compression = clamp((-this.velocity.y - 0.25) * 0.4, 0, 1);
      const toeLoaded = clamp(this.sense.footLoad * 3 + 0.25, 0, 1);
      const yielding = clamp(this.sense.upright * 1.6, 0, 1);
      const buckle = Math.max(geometricBend, (0.80 + compression * (h ? 1.65 : 1.48) * toeLoaded) * yielding);
      // Once the arms accept the trunk, the thighs slide behind the hips
      // while each unloaded shin folds freely above its kneecap.
      this.want.copy(this.fall);
      this.want.scale(-upper, this.want);
      this.want.y = clamp(this.floorY + 0.10 * this.scale - this.a.y, -0.75 * upper, 0);
      this.want.addScaledVector(h ? 0.10 * upper : -0.15 * upper, this.lateral, this.want);
      this.want.normalize();
      this.legAim[h].lerp(this.want, this.proneLoad, this.legAim[h]);
      const folded = (h ? 1.55 : 0.96) + 0.62 * clamp(1 - this.sense.floorSpeed / 4, 0, 1);
      this.legBend[h] = buckle + (folded - buckle) * this.proneLoad;
    }
  }

  private reachEffector(h: number, arm: boolean): void {
    const index = (arm ? 2 : 8) + 3 * h;
    const base = this.marks[index], mid = this.marks[index + 1], tip = this.marks[index + 2];
    const reach = this.catches[h];
    const carrying = this.sense.upperLoad > 0.04 || this.sense.footLoad > 0.04;
    const forwardCatch = this.releasingOnFeet && !this.flying;
    const leading = forwardCatch ? clamp(this.age * 12, 0, 1) * clamp(this.sense.upright + 0.25, 0, 1) : 0;
    const weight = arm ? Math.max(leading, this.behavior.brace) : (forwardCatch && this.hasPlant[h] ? 1 - this.proneLoad : 0);
    if (weight < 0.03 || (arm && !forwardCatch && !reach.hasHit)) return;
    base.body.pointToWorldFrame(base.offset, this.a);
    tip.body.pointToWorldFrame(tip.offset, this.b);
    tip.body.getVelocityAtWorldPoint(this.b, this.effectorVelocity);
    if (arm) {
      if (forwardCatch) {
        // Send the palms ahead while the shoulders are high. Once the
        // surface becomes reachable the hands turn down to receive weight.
        const armLength = this.handReach[h];
        const floor = reach.hasHit ? reach.hitPointWorld.y : this.floorY;
        const high = clamp((this.a.y - floor) / armLength - 0.60, 0, 1);
        this.want.copy(this.fall);
        this.want.scale(armLength * (0.55 + 0.43 * high), this.want);
        this.want.addScaledVector((h ? -0.14 : 0.14) * armLength, this.lateral, this.want);
        this.want.y = -Math.min(Math.max(0.02, this.a.y - floor - 0.06), armLength * (0.98 - 0.79 * high));
      } else reach.hitPointWorld.vsub(this.a, this.want);
      const length = this.want.normalize();
      this.a.addScaledVector(Math.min(length, this.handReach[h] * 0.96), this.want, this.want);
      if (reach.hasHit) this.want.addScaledVector(0.07 * this.scale, reach.hitNormalWorld, this.want);
    } else this.want.copy(this.legGoals[h]);
    this.want.vsub(this.b, this.muscleForce);
    const stiffness = arm ? 380 : 550;
    this.muscleForce.scale(stiffness * weight, this.muscleForce);
    // In a slide the hand and foot can travel with the body along the
    // surface. Resist the vertical kick and relative limb velocity.
    this.effectorVelocity.x -= this.velocity.x * (arm || carrying ? 0.75 : 1);
    this.effectorVelocity.z -= this.velocity.z * (arm || carrying ? 0.75 : 1);
    this.muscleForce.addScaledVector(-weight * (arm ? 20 : 32), this.effectorVelocity, this.muscleForce);
    const effort = this.muscleForce.length();
    this.muscleForce.scale(this.activity * Math.min(1, (arm ? 185 : 230) / Math.max(0.01, effort)), this.muscleForce);
    // Transpose of the limb Jacobian. Ground contact still belongs entirely
    // to the solver and the internal couple conserves angular momentum.
    for (let j = 0; j < 2; j++) {
      const joint = j ? mid : base;
      joint.body.pointToWorldFrame(joint.offset, this.a);
      this.b.vsub(this.a, this.current);
      this.current.cross(this.muscleForce, this.force);
      const child = this.rigBodies[index + j];
      const parent = j ? this.rigBodies[index] : base.body;
      if (j) {
        const axis = arm ? this.elbowAxes[h] : this.kneeAxes[h];
        parent.vectorToWorldFrame(axis, this.axis);
        this.axis.scale(this.axis.dot(this.force), this.force);
      }
      child.torque.vadd(this.force, child.torque);
      parent.torque.vsub(this.force, parent.torque);
    }
  }

  private supportError(): number {
    const x = this.center.x + this.velocity.x * 0.14,
      z = this.center.z + this.velocity.z * 0.14;
    const right = this.footWeights[0] > 0.005,
      left = this.footWeights[1] > 0.005;
    if (!right && !left) return Math.hypot(x - this.support.x, z - this.support.z) / this.stature;
    const a = this.footSupport[right ? 0 : 1],
      b = this.footSupport[left ? 1 : 0];
    const dx = b.x - a.x,
      dz = b.z - a.z;
    const t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1);
    return Math.max(0, Math.hypot(x - a.x - t * dx, z - a.z - t * dz) - 0.12 * this.scale) / this.stature;
  }

  private drive(m: Motor, h: number): void {
    const b = this.behavior,
      loaded = b.state === 'roll' || b.state === 'rest',
      lead = m.side === this.lead;
    const parent = m.parent,
      child = m.child;
    const gain = clamp(this.activity, 0, 2);
    // Open a stop early enough to catch a fast-moving limb in this very substep.
    const margin = Math.max(0.15, h * parent.angularVelocity.distanceTo(child.angularVelocity));
    if (m.hinge) {
      // Signed flexion around the captured anatomical hinge. A fast passive
      // stop at either end also works when active muscle effort is disabled.
      parent.quaternion.conjugate(this.q).mult(child.quaternion, this.relative);
      const r = this.relative;
      const twist = 2 * Math.atan2(m.axis.x * r.x + m.axis.y * r.y + m.axis.z * r.z, r.w);
      const knee = m.role === 'knee', minimum = knee ? -0.025 : -0.045, maximum = knee ? 2.51 : 2.58;
      // Wrap around the middle of the allowed interval. A deeply backwards release can
      // travel more than half a turn before full flexion and still reach the same end stop.
      const middle = (minimum + maximum) * 0.5, delta = m.bend + twist - middle;
      const angle = middle + Math.atan2(Math.sin(delta), Math.cos(delta));
      let flex = knee
        ? 0.28 + b.tuck * 0.96 + b.step * (lead ? 0.72 : 0.18) - b.extend * 0.38
        : 0.5 + b.guard * 0.9 + b.tuck * 0.55 - b.brace * (lead ? 0.62 : 0.3);
      if (!knee) {
        if (this.flying) flex = lead ? 1.30 : 1.72;
        else if (this.proneLoad > 0) {
          const hand = m.side === 1 ? 4 : 7;
          const load = clamp(this.pressure[hand] + 0.45 * this.sense.upperLoad, 0, 1);
          flex += (1.64 + 0.65 * load - flex) * this.proneLoad;
        }
      }
      if (knee && this.flying && this.feetUnderBody) {
        // Airborne knees fold independently. Near touchdown both stay
        // flexed enough to accept load rather than snapping straight.
        const opening = clamp(1 - this.landingTime / 0.33, 0, 1);
        flex = (lead ? 0.85 : 1.55) + (lead ? 0.34 : -0.20) * opening;
      }
      if (knee && this.releasingOnFeet && !this.flying)
        flex = this.legBend[m.side === 1 ? 0 : 1];
      const stop = m.stop!;
      const atExtension = angle < middle;
      const approach = Math.max(0.20, margin);
      stop.enabled = atExtension ? angle < minimum + approach : angle > maximum - approach;
      if (stop.enabled) {
        parent.vectorToWorldFrame(m.axis, stop.axisA);
        child.vectorToWorldFrame(m.axis, stop.axisB);
        const clearance = angle - (atExtension ? minimum : maximum);
        const penetrated = atExtension ? clearance < 0 : clearance > 0;
        stop.targetVelocity = penetrated ? clamp(0.4 * clearance / h, -STOP_RATE, STOP_RATE) : clearance / h;
        stop.minForce = atExtension ? -1e4 : 0;
        stop.maxForce = atExtension ? 0 : 1e4;
      }
      m.hinge.setMotorSpeed(clamp((angle - flex) * 8, -10, 10));
      const strength = knee ? (loaded ? 0.90 : 1.20) : (loaded ? 0.35 : 1.10);
      m.hinge.setMotorMaxForce(h * m.effort * strength * gain);
      return;
    }
    let turned = 0;
    if (m.twist) {
      parent.quaternion.conjugate(this.q).mult(child.quaternion, this.relative);
      this.relative.mult(m.jointRotation!, this.relative);
      const r = this.relative, d = m.parentAxis;
      const turn = 2 * Math.atan2(d.x * r.x + d.y * r.y + d.z * r.z, r.w);
      turned = Math.atan2(Math.sin(turn), Math.cos(turn));
    }
    if (m.stop) {
      const angle = turned;
      const stop = m.stop,
        low = angle < 0;
      stop.enabled = Math.abs(angle) > m.twist - margin;
      if (stop.enabled) {
        // Swing-twist's angular gradient lies on the bisector of the two longitudinal
        // axes. Both bodies take opposite impulses about that same world line.
        parent.vectorToWorldFrame(m.parentAxis, this.a);
        child.vectorToWorldFrame(m.childAxis, this.b);
        this.a.vadd(this.b, stop.axisA);
        const scale = stop.axisA.normalize() / 2;
        if (scale < 0.015) stop.enabled = false;
        stop.axisB.copy(stop.axisA);
        const clearance = angle - (low ? -m.twist : m.twist);
        const penetrated = low ? clearance < 0 : clearance > 0;
        stop.targetVelocity = penetrated ? clamp(0.4 * clearance / h, -STOP_RATE, STOP_RATE) : clearance / h;
        stop.targetVelocity *= scale;
        const most = m.role === 'foot' || m.role === 'hand' ? END_STOP_IMPULSE : 1e4;
        stop.minForce = low ? -most : 0;
        stop.maxForce = low ? 0 : most;
      }
    }
    if (m.swing) {
      const { cone, stop } = m.swing;
      parent.vectorToWorldFrame(cone.axisA, this.a);
      child.vectorToWorldFrame(cone.axisB, this.b);
      const angle = Math.acos(clamp(this.a.dot(this.b), -1, 1));
      stop.enabled = angle > cone.angle - margin;
      if (stop.enabled) {
        this.a.cross(this.b, stop.axisA);
        if (stop.axisA.normalize() < 1e-5) stop.enabled = false;
        stop.axisB.copy(stop.axisA);
        const clearance = angle - cone.angle;
        stop.targetVelocity = clearance > 0 ? Math.min(STOP_RATE, 0.4 * clearance / h) : clearance / h;
        stop.minForce = 0;
      }
    }
    if (m.spread) {
      // Signed deviation from the parent's plane, independently of forward bend.
      parent.quaternion.vmult(m.spread.outward, this.a);
      child.quaternion.vmult(m.childAxis, this.b);
      const out = Math.asin(clamp(this.a.dot(this.b), -1, 1));
      this.b.cross(this.a, this.axis);
      const turning = this.axis.normalize() > 0.05;
      for (let end = 0; end < 2; end++) {
        const stop = m.spread.stops[end],
          limit = end ? -m.spread.in : m.spread.out;
        stop.enabled = turning && (end ? out < limit + margin : out > limit - margin);
        if (!stop.enabled) continue;
        stop.axisA.copy(this.axis);
        stop.axisB.copy(this.axis);
        const clearance = out - limit;
        const penetrated = end ? clearance < 0 : clearance > 0;
        stop.targetVelocity = penetrated ? clamp(0.4 * clearance / h, -STOP_RATE, STOP_RATE) : clearance / h;
        stop.minForce = end ? -1e4 : 0;
        stop.maxForce = end ? 0 : 1e4;
      }
    }
    parent.quaternion.vmult(m.direction, this.want);
    child.quaternion.vmult(m.direction, this.current);
    let weight = 0.55,
      frequency = 7;
    if (m.role === 'arm') {
      const hand = m.side === 1 ? 0 : 1,
        hit = this.catches[hand];
      const palm = this.pressure[m.side === 1 ? 4 : 7];
      const reach = b.brace * (lead ? 1 : 0.78) * (1 - palm * 0.8),
        protect = b.guard;
      this.want.scale(1 - 0.8 * Math.max(reach, protect), this.want);
      this.want.addScaledVector(reach * 0.93, this.fall, this.want);
      this.want.addScaledVector(-reach * 0.89 + protect * 0.38, UP, this.want);
      this.want.addScaledVector(m.side * (b.step * 0.38 + reach * 0.12), this.lateral, this.want);
      if (hit.hasHit && reach > 0.015) {
        const shoulder = this.marks[m.side === 1 ? 2 : 5];
        shoulder.body.pointToWorldFrame(shoulder.offset, this.a);
        hit.hitPointWorld.vsub(this.a, this.b);
        this.b.addScaledVector(0.095 * this.scale, hit.hitNormalWorld, this.b);
        this.b.normalize();
        this.want.lerp(this.b, reach, this.want);
      }
      weight = (loaded ? 0.18 : 0.94) * (1 - 0.72 * palm);
      frequency = 12;
    } else if (m.role === 'leg') {
      // A skating crouch is a release pose, not the hip's neutral position.
      // Once a sole catches, open the hip as the pelvis passes the planted
      // knee. On the ground the legs trail the trunk, each at its own angle.
      this.a.copy(this.top);
      this.a.scale(-1, this.a);
      this.a.addScaledVector(lead ? 0.27 : 0.05, this.anterior, this.a);
      this.a.addScaledVector(-m.side * (lead ? 0.20 : 0.12), this.across, this.a);
      this.pelvis.quaternion.vmult(this.a, this.b);
      const open = Math.min(0.96, this.age * (loaded ? 5.5 : 3.5));
      this.want.lerp(this.b, open, this.want);
      this.want.addScaledVector(b.step * (lead ? 0.40 : -0.22), this.fall, this.want);
      this.want.scale(1 - b.extend * 0.45, this.want);
      this.want.y -= b.extend * 0.65;
      weight = loaded ? 0.78 : 0.94;
      frequency = 15;
      if (this.releasingOnFeet && !this.flying) {
        this.want.lerp(this.legAim[m.side === 1 ? 0 : 1], Math.min(1, this.age * 18), this.want);
        frequency = 20;
        weight = 1;
        // Rotate the femur around its own long axis so flexion sends the
        // knee toward the catch instead of buckling sideways across the deck.
        const h = m.side === 1 ? 0 : 1;
        child.quaternion.vmult(this.kneeAxes[h], this.a);
        this.fall.cross(this.current, this.b);
        if (this.b.normalize() > 0.2) {
          this.a.cross(this.b, this.axis);
          const twist = Math.atan2(this.axis.dot(this.current), this.a.dot(this.b));
          child.angularVelocity.vsub(parent.angularVelocity, this.rate);
          const strength = clamp(22 * twist - 3 * this.rate.dot(this.current), -26, 26) * gain;
          child.torque.addScaledVector(strength, this.current, child.torque);
          parent.torque.addScaledVector(-strength, this.current, parent.torque);
        }
      }
    } else if (m.role === 'spine' || m.role === 'neck') {
      this.want.addScaledVector((m.role === 'neck' ? 0.44 : 0.26) * b.guard, this.fall, this.want);
      weight = loaded ? 0.25 : 0.85;
      frequency = m.role === 'neck' ? 12 : 15;
      if (m.role === 'neck' && this.releasingOnFeet && this.sense.floorSpeed > 0.6) {
        this.want.addScaledVector(0.95 * (1 - this.sense.upright), UP, this.want);
        weight = 0.9;
        frequency = 17;
      }
    } else weight = loaded ? 0.12 : 0.4;
    this.want.normalize();
    this.current.cross(this.want, this.error);
    const sine = this.error.length();
    if (sine > 1e-6)
      this.error.scale(Math.atan2(sine, clamp(this.current.dot(this.want), -1, 1)) / sine, this.error);
    // (a foot is turned back about its own length as well as brought back into line)
    if (m.role === 'foot') {
      child.vectorToWorldFrame(m.childAxis, this.b);
      this.error.addScaledVector(-FOOT_TWIST * turned, this.b, this.error);
    }
    child.angularVelocity.vsub(parent.angularVelocity, this.rate);
    this.error.scale(frequency * frequency * weight * gain, this.force);
    this.force.addScaledVector(-frequency * (0.32 + weight * gain), this.rate, this.force);
    const strength = this.force.length();
    if (strength < 0.0001) return;
    this.force.scale(1 / strength, this.axis);
    parent.invInertiaWorld.vmult(this.axis, this.a);
    child.invInertiaWorld.vmult(this.axis, this.b);
    // The limb accelerates about its joint anchor. The centre-of-mass
    // inertia alone makes a loaded thigh several times too weak to extend.
    child.quaternion.vmult(m.pivot, this.want);
    const offset = this.want.dot(this.axis);
    const childInertia = 1 / Math.max(0.0001, this.axis.dot(this.b)) +
      child.mass * Math.max(0, this.want.lengthSquared() - offset * offset);
    const inertia = 1 / Math.max(0.0001, this.axis.dot(this.a) + 1 / childInertia);
    this.axis.scale(Math.min(m.effort * (0.12 + gain * weight), strength * inertia), this.force);
    child.torque.vadd(this.force, child.torque);
    parent.torque.vsub(this.force, parent.torque);
  }

  private slideContact(eq: World['contacts'][number], rider: Body, terrainA: boolean, part: number, dt: number): void {
    const terrain = terrainA ? eq.bi : eq.bj;
    const r = terrainA ? eq.rj : eq.ri;
    rider.position.vadd(r, this.a);
    rider.getVelocityAtWorldPoint(this.a, this.b);
    terrain.getVelocityAtWorldPoint(this.a, this.current);
    this.b.vsub(this.current, this.b);
    this.b.addScaledVector(-eq.ni.dot(this.b), eq.ni, this.b);
    const slip = this.b.normalize();
    if (slip < 0.0001) return;
    r.cross(this.b, this.axis);
    rider.invInertiaWorld.vmult(this.axis, this.error);
    const inverseMass = rider.invMass + this.axis.dot(this.error);
    const shoe = part === 10 || part === 13, glove = part === 4 || part === 7;
    const bodySupported = clamp(this.sense.bodyLoad, 0, 1);
    const friction = (shoe ? 0.80 : glove ? 0.90 : 0.74) +
      0.23 * bodySupported + 0.10 * Math.max(0, 1 - slip / 0.35);
    const impulse = Math.min(slip / inverseMass, friction * eq.multiplier * dt);
    this.b.scale(-impulse, this.force);
    rider.applyImpulse(this.force, r);
  }

  private contacts(dt: number): void {
    let foot = 0,
      body = 0,
      upper = 0;
    let onRail = false;
    this.footWeights.fill(0);
    for (const v of this.footSupport) v.setZero();
    this.supportWeight = 0;
    this.support.setZero();
    for (const eq of this.world.contacts) {
      const terrainA = eq.bi.collisionFilterGroup === BAIL_SCENERY,
        terrainB = eq.bj.collisionFilterGroup === BAIL_SCENERY;
      if (terrainA === terrainB || !eq.enabled || eq.multiplier < 0.15) continue;
      const rider = terrainA ? eq.bj : eq.bi;
      const scenery = terrainA ? eq.bi : eq.bj;
      // The narrow phase can reverse the shape pair for sphere/box contacts.
      const id = this.shapeParts.get(eq.si.id) ?? this.shapeParts.get(eq.sj.id);
      if (id === undefined) continue;
      const ny = (terrainA ? 1 : -1) * eq.ni.y;
      const weight = clamp(eq.multiplier / (this.totalMass * 13.6), 0, 2);
      this.slideContact(eq, rider, terrainA, id, dt);
      this.pressure[id] = Math.max(this.pressure[id], clamp(weight * 3, 0, 1));
      if (this.contactTimes[id] < 0) {
        this.contactTimes[id] = this.age;
        this.contactOrder.push(id);
      }
      if (ny < 0.35) continue;
      if (BAIL_RAIL_BODIES.has(scenery)) onRail = true;
      rider.position.vadd(terrainA ? eq.rj : eq.ri, this.a);
      this.support.addScaledVector(weight, this.a, this.support);
      this.supportWeight += weight;
      if (id === 10 || id === 13) {
        const i = id === 10 ? 0 : 1;
        foot += weight;
        this.footWeights[i] += weight;
        this.footSupport[i].addScaledVector(weight, this.a, this.footSupport[i]);
      } else {
        body += weight;
        if (id !== 9 && id !== 12 && id !== 18 && id !== 19) upper += weight;
      }
    }
    this.railContact = onRail;
    this.railPerchAge = onRail && this.speed < 1.25 ? this.railPerchAge + dt : Math.max(0, this.railPerchAge - dt * 2);
    if (this.supportWeight > 0.002) {
      this.support.scale(1 / this.supportWeight, this.support);
      this.floorY = this.support.y;
    }
    for (let i = 0; i < 2; i++)
      if (this.footWeights[i] > 0.00001)
        this.footSupport[i].scale(1 / this.footWeights[i], this.footSupport[i]);
    const k = 1 - Math.exp(-dt * 36);
    this.sense.footLoad += (foot - this.sense.footLoad) * k;
    this.sense.bodyLoad += (body - this.sense.bodyLoad) * k;
    this.sense.upperLoad += (upper - this.sense.upperLoad) * k;
    this.loadedTime = body > 0.015 ? this.loadedTime + dt : Math.max(0, this.loadedTime - dt * 0.4);
  }

  private writePoints(): void {
    // Segments are built directly in the release frame with identity rotations.
    // These deltas retain axial twist when passed to a differently oriented rig.
    for (let i = 0; i < this.rigBodies.length; i++) {
      const q = this.rigBodies[i].quaternion;
      this.jointRotations[4 * i] = q.x;
      this.jointRotations[4 * i + 1] = q.y;
      this.jointRotations[4 * i + 2] = q.z;
      this.jointRotations[4 * i + 3] = q.w;
    }
    this.boundsMin.set(Infinity, Infinity, Infinity);
    this.boundsMax.set(-Infinity, -Infinity, -Infinity);
    for (const b of this.parts) {
      if (b.aabbNeedsUpdate) b.updateAABB();
      const lo = b.aabb.lowerBound,
        hi = b.aabb.upperBound;
      this.boundsMin.set(
        Math.min(this.boundsMin.x, lo.x),
        Math.min(this.boundsMin.y, lo.y),
        Math.min(this.boundsMin.z, lo.z),
      );
      this.boundsMax.set(
        Math.max(this.boundsMax.x, hi.x),
        Math.max(this.boundsMax.y, hi.y),
        Math.max(this.boundsMax.z, hi.z),
      );
    }
    for (let i = 0; i < this.marks.length; i++) {
      const m = this.marks[i];
      m.body.pointToWorldFrame(m.offset, this.a);
      this.points[3 * i] = this.a.x;
      this.points[3 * i + 1] = this.a.y;
      this.points[3 * i + 2] = this.a.z;
    }
  }

  step(
    dt: number,
    root: Point3,
    grounded: boolean,
    timeToFloor: number,
    airGravity = SKATER_FLIGHT_GRAVITY,
  ): void {
    if (dt <= 0) return;
    dt = Math.min(dt, 1 / 15);
    const first = this.age === 0;
    const steps = Math.max(1, Math.ceil(dt * 120 - 1e-8)),
      h = dt / steps;
    const dx = root.x - this.root.x,
      dy = root.y - this.root.y,
      dz = root.z - this.root.z;
    this.previousCenter.copy(this.center);
    const railDriven = !grounded && this.railFree;
    if (grounded) this.railFree = false;
    // Gameplay owns ballistic flight and pits. After landing (or while in direct
    // 3D rail-bar contact), the articulated contacts own vertical motion: a sole
    // can stay on the previous tread after the root steps down, a pelvis can fold
    // over a steel rail without being teleported through it, and a rising platform
    // can lift one end first.
    if (!grounded && !railDriven) {
      this.passThrough(root);
      let shift = dy - this.velocity.y * dt;
      this.fallen = (this.flying && this.fallen) || dy / dt < -LANDING.fall;
      shift -= this.meetFloor(shift, timeToFloor, dt, root);
      for (const b of this.parts) {
        b.position.y += shift;
        b.aabbNeedsUpdate = true;
      }
      this.lastHostVy = dy / dt;
      // (how fast he came down, kept for the step or two the game's point bounces before the game calls it landed)
      this.cameDown = Math.min(this.lastHostVy, this.cameDown * LANDING.kept);
    } else if (grounded && this.flying) {
      // He lands as he fell. The game's point may have hit the floor a step or two ago and bounced there: what it is
      // doing now is that bounce, and landed with that he was left to sink onto the floor from rest. He is given
      // something of how fast he came down instead (`LANDING.carried` at the most: all of a long fall would put him
      // a third of a metre into the floor before the solver had him out of it).
      const landing = clamp(Math.min(this.lastHostVy, Math.max(this.cameDown, -LANDING.carried)), -14, 0) - this.velocity.y;
      for (const b of this.parts) b.velocity.y += landing;
      this.cameDown = 0;
    } else if (grounded && this.age === 0 && this.lastHostVy < -3) {
      // Let go in the very step the game's point came down onto the floor (a long drop landed on his feet): he was
      // measured where he was drawn, a step of that fall above it and with his feet tucked up under him. He is on
      // the floor with the point: the lowest of him is put on it, and the landing is taken from there. (He used
      // to be left standing in the air a metre over it, and sank onto it.)
      const low = this.lowest();
      if (Number.isFinite(low)) {
        const down = low - this.sameFloor(this.floorUnder(this.a.x, low, this.a.z), root.y) - LANDING.skin;
        if (down > 0)
          for (const b of this.parts) {
            b.position.y -= down;
            b.aabbNeedsUpdate = true;
          }
      }
    }
    this.flying = !grounded && !railDriven;
    this.world.gravity.y = grounded || railDriven ? -this.gravity : 0;

    this.predictHands();
    this.predictLanding(airGravity);
    for (let j = 0; j < steps; j++) {
      this.age += h;
      const s = this.sense;
      s.age = this.age;
      s.supported = this.supportWeight > 0.005;
      s.height = (this.center.y - this.floorY) / this.stature;
      s.speed = this.speed;
      const low = Math.min(this.points[31], this.points[40], this.points[13], this.points[22]);
      s.timeToHit = grounded
        ? Math.sqrt((2 * Math.max(0, low - this.floorY)) / this.gravity)
        : timeToFloor >= 0
          ? timeToFloor
          : 2;
      s.timeToHit = Math.min(s.timeToHit, this.impactTime, this.landingTime);
      if (s.supported) s.outsideSupport = this.supportError();
      else
        s.outsideSupport = grounded
          ? (Math.hypot(this.velocity.x, this.velocity.z) * 0.13) / this.stature
          : 0;
      this.behavior.evaluate(s, h);
      const settling = bailDrag(s.bodyLoad, s.floorSpeed);
      for (const b of this.parts) b.angularDamping = settling;
      this.aimLandingLegs(h);
      // A limb released outside its joint's range is brought inside it over a few steps.
      for (const c of this.closing) c.joint.angle = Math.max(c.angle, c.joint.angle - CONE_CLOSING_RATE * h);
      for (const m of this.motors) this.drive(m, h);
      this.orientInFlight();
      this.protectTrunk();
      for (let h = 0; h < 2; h++) {
        this.reachEffector(h, false);
        this.reachEffector(h, true);
      }
      if (railDriven) {
        if (this.railContact || this.supportWeight >= 0.005) this.railAirTime = 0;
        else this.railAirTime += h;
        const freeFallG = clamp(airGravity * 0.58, this.gravity, 22);
        const dropRamp = clamp((this.railAirTime - 0.06) / 0.2, 0, 1);
        this.world.gravity.y = -(this.gravity + (freeFallG - this.gravity) * dropRamp);
      }
      if (this.railContact && this.railPerchAge > 0.22) {
        // BailScenery approximates a round steel rail as a flat-topped box; a body
        // perched nearly motionless on a real round pipe rolls off whichever side it leans.
        this.chest.position.vsub(this.pelvis.position, this.a);
        const lean = this.a.dot(this.railPerp);
        const tipSign = Math.abs(lean) > 0.02 ? Math.sign(lean) : this.railBiasSign;
        const ramp = clamp((this.railPerchAge - 0.22) * 2.2, 0.25, 1);
        const force = tipSign * (110 + 140 * ramp) * this.scale;
        this.chest.force.addScaledVector(force, this.railPerp, this.chest.force);
        this.pelvis.force.addScaledVector(force * 0.4, this.railPerp, this.pelvis.force);
      }
      for (let i = 0; i < this.pressure.length; i++) this.pressure[i] *= Math.exp(-h * 12);
      this.world.step(h);
      this.contacts(h);
      this.measure();
      // With steel under the hips and a floor under the shoes, the braced
      // joints can launch the whole rider. Absorb that upward impulse while
      // preserving the relative motion of the limbs and the sideways roll.
      if (railDriven && this.lowStraddle && this.velocity.y > 0) {
        for (const b of this.parts) b.velocity.y -= this.velocity.y;
        this.velocity.y = 0;
        this.speed = this.sense.floorSpeed;
      }
    }
    if (railDriven) {
      // Cannon-es owns 3D motion while the body folds/slides/tips off the rail;
      // Player tracks center and lowest point until the real floor takes over.
      this.root.set(root.x, root.y, root.z);
      this.writePoints();
      return;
    }
    // Position follows the game's collision-authorized travel (walls, ledges,
    // movers). In a supported tumble the game consumes this body's measured
    // horizontal velocity for its next sweep. The two solvers share momentum.
    const ownX = this.center.x - this.previousCenter.x,
      ownZ = this.center.z - this.previousCenter.z,
      own = Math.hypot(ownX, ownZ);
    // What of the root's travel is his at once (FOLLOW): his own, held back or turned, or carried a little.
    let nowX = dx,
      nowZ = dz;
    if (first) {
      // His first step is his own. The game has not yet moved its point by his travel (it takes that from this
      // step on): held to where the point is until then, he stood for a step at the moment he was let go.
      nowX = ownX;
      nowZ = ownZ;
    } else if (Math.hypot(dx, dz) < FOLLOW.placed) {
      const reach = own + FOLLOW.slack;
      if (own > 1e-6) {
        const ux = ownX / own,
          uz = ownZ / own;
        const along = dx * ux + dz * uz;
        const sideX = dx - along * ux,
          sideZ = dz - along * uz;
        const side = Math.hypot(sideX, sideZ),
          keep = side > reach ? reach / side : 1;
        // (set back against the way he is going is never his at once: a body is stopped by a wall, not thrown off it)
        const held = clamp(along, Math.min(0, own - FOLLOW.slack), reach);
        nowX = held * ux + sideX * keep;
        nowZ = held * uz + sideZ * keep;
        // (and stopped for good, he stops: FOLLOW.short)
        this.heldBack = own > 0.02 && along < FOLLOW.short * own ? this.heldBack + dt : 0;
        if (this.heldBack > FOLLOW.grace) {
          const pace = this.velocity.x * ux + this.velocity.z * uz;
          const taken = pace > 0 ? -(1 - Math.exp(-dt / FOLLOW.stop)) * pace : 0;
          for (const b of this.parts) {
            b.velocity.x += taken * ux;
            b.velocity.z += taken * uz;
          }
        }
      } else {
        const moved = Math.hypot(dx, dz);
        if (moved > reach) {
          nowX *= reach / moved;
          nowZ *= reach / moved;
        }
      }
      // ...and the rest is owed, and made up eased in and out.
      this.owed.x += dx - nowX;
      this.owed.z += dz - nowZ;
      const fade = Math.exp(-FOLLOW.rate * dt);
      for (const k of ['x', 'z'] as const) {
        const left = this.owed[k],
          pull = this.owedRate[k] + FOLLOW.rate * left;
        const next = (left + pull * dt) * fade;
        this.owedRate[k] = (this.owedRate[k] - FOLLOW.rate * pull * dt) * fade;
        this.owed[k] = Math.abs(next) < 1e-5 ? 0 : next;
        if (k === 'x') nowX += left - this.owed[k];
        else nowZ += left - this.owed[k];
      }
    } else {
      this.owed.setZero();
      this.owedRate.setZero();
    }
    const cx = nowX - ownX,
      cz = nowZ - ownZ;
    for (const b of this.parts) {
      b.position.x += cx;
      b.position.z += cz;
      b.aabbNeedsUpdate = true;
    }
    this.center.x += cx;
    this.center.z += cz;
    this.root.set(root.x, root.y, root.z);
    this.writePoints();
  }
}
