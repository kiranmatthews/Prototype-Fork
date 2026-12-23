import * as THREE from 'three';
import type { PlayerAnimationRig } from './animation/bridge';
import { ELASTIC_LENGTH_CONTROLS } from './animation/elasticity';
import { relativeRotation } from './skateReferenceLab/retarget';
import { sampleWallPlantMotion } from './wallPlantMotion';
import {
  chooseLeap, choosePlant,
  type DeckPlace, type FootPlace, type HandPlace, type LeapShape, type PlantScene, type PlantShape, type TrunkLine, type WallVec,
} from './wallPlantShapes';

/**
 * THE WALL PLANT, DRAWN. One figure on foot and on the board, in every
 * animation set-up: this takes the pose a step has ended on, lays the plant
 * over it, and takes it off again before the next step begins. Nothing in the
 * game ever sees it, so no shape he makes can touch, reach or miss anything:
 * movement, collision and camera are the ordinary jump's.
 *
 * Between two walls he goes through three cards (wallPlantShapes.ts): the
 * shape on the wall he leaves, the shape of the leap, and the shape waiting
 * on the wall he comes to. Every part of him runs on its own clock from one to
 * the next, so there is no neutral pose in a chain and no two parts arrive
 * together: the hips drive first and the hands lead for the far wall. What is
 * on a wall is held to its mark there, in the world, for as long as it holds.
 */

/** Where the next wall is, as his flight now has it. */
export interface WallAhead {
  readonly normal: THREE.Vector3;
  /** Where his controller point will be against it, and how far that is from the face. */
  readonly spot: THREE.Vector3;
  off: number;
  /** Seconds until then. */
  seconds: number;
  /** Metres a second up (or down) as he meets it. */
  rise: number;
}

/** What the game tells the drawing each step. Nothing goes back. */
export interface WallPlantStep {
  readonly pos: THREE.Vector3;
  /** He is in an air that may be drawn: no bail, slam, vert or ride owns him. */
  readonly open: boolean;
  /** ...but a trick or a second jump has the pose. */
  readonly busy: boolean;
  /** How far the stick has turned him on the board, radians. With a wall ahead that is not drawn (the wall ends the
   * turn); else it is a trick. */
  readonly turn: number;
  readonly board: boolean;
  /** Seconds since his feet met the wall, and the whole of the hold; -1 off a wall. */
  readonly held: number;
  readonly hold: number;
  /** Seconds since the launch, as drawn; -1 before one. */
  readonly flight: number;
  readonly chain: number;
  /** The wall he is on, or left last: which way it faces, where he stands against it and how far that is from it. */
  readonly normal: THREE.Vector3;
  readonly spot: THREE.Vector3;
  readonly off: number;
  /** A press is waiting for a wall. */
  readonly pressed: boolean;
  /** He has met the wall, and a late press would still plant him on it. */
  readonly offered: boolean;
  readonly ahead: WallAhead | null;
  /** The side a chain begins on: +1 or -1. */
  readonly side: number;
  /** The way the camera looks. */
  readonly lens: THREE.Vector3;
  /** His travel, metres a second, and what he carried into the wall he is on. */
  readonly velocity: THREE.Vector3;
  readonly incoming: THREE.Vector3;
}

export interface WallPlantRig {
  readonly group: THREE.Object3D;
  /** Holds the body's scale. A turn of the whole of him goes here, outside it. */
  readonly body: THREE.Object3D;
  readonly rider: THREE.Object3D | null;
  readonly joints: PlayerAnimationRig['jointsById'];
  readonly board: THREE.Object3D | null;
  /** The bones of both hands: bent here, and put back like the rest. */
  readonly fingerBones: readonly THREE.Object3D[];
  /** How long each segment is in the pose as it stands, over its rest length... */
  lengths(): Readonly<Record<string, number>>;
  /** ...and factors to put over those. */
  stretch(factors: Readonly<Record<string, number>>): void;
  /** One hand's fingers: how far toward flat and open, and how far toward a grip. */
  fingers(wrist: THREE.Object3D, open: number, grip: number): void;
  /** The parts that follow the joints (head, gloves). */
  settle(): void;
}

type Part = 'out' | 'up' | 'pelvis' | 'chest' | 'head' | 'leadArm' | 'trailArm' | 'leadLeg' | 'trailLeg' | 'deck' | 'tilt';
type Clock = Readonly<Record<Part, readonly [number, number]>>;
const PARTS: readonly Part[] = ['out', 'up', 'pelvis', 'chest', 'head', 'leadArm', 'trailArm', 'leadLeg', 'trailLeg', 'deck', 'tilt'];

/** Seconds into the flight each part leaves the wall's shape for the leap's: hips, trunk, arms, then the feet. */
const LEAVE_FOOT: Clock = {
  up: [0, .14], out: [0, .19], pelvis: [0, .15], chest: [.01, .17], head: [.03, .2],
  leadArm: [0, .165], trailArm: [.012, .19], leadLeg: [.034, .185], trailLeg: [.04, .19], deck: [0, .1], tilt: [0, .1],
};
const LEAVE_BOARD: Clock = {
  up: [0, .17], out: [0, .2], pelvis: [0, .17], chest: [.01, .18], head: [.03, .2],
  leadArm: [0, .17], trailArm: [.012, .19], leadLeg: [.035, .17], trailLeg: [.045, .18], deck: [.034, .19], tilt: [.034, .2],
};
/** Seconds before the touch (after it, below zero) each part goes from the leap's shape to the next wall's: feet and
 * hands reach, the trunk comes round behind them, the hips sink in last and the look goes over the shoulder. */
const ARRIVE_FOOT: Clock = {
  up: [.2, -.05], out: [.075, -.05], pelvis: [.235, .01], chest: [.225, -.01], head: [.2, -.05],
  leadArm: [.23, .015], trailArm: [.215, .012], leadLeg: [.235, .012], trailLeg: [.22, .014], deck: [.2, .03], tilt: [.2, .03],
};
const ARRIVE_BOARD: Clock = {
  up: [.2, -.05], out: [.08, -.05], pelvis: [.24, .01], chest: [.225, -.01], head: [.2, -.05],
  leadArm: [.23, .012], trailArm: [.215, .012], leadLeg: [.215, .02], trailLeg: [.215, .02], deck: [.23, .016], tilt: [.23, .016],
};
/** With no wall ahead the leap is held, then handed back to the fall: seconds of flight, start and length. */
const HANG = { foot: .22, board: .23, over: .3 } as const;
/** A part that has fallen behind its clock (a late press, a wall seen late) makes it up at this many times its pace. */
const CATCH_UP = 2.6;
/** Seconds to come into a plant nothing led up to, and to give the pose up: to something else, to a trick in the air,
 * and to the fall off a wall he was at when no kick came... */
const TAKE_UP = .085;
const GIVE_UP = .11;
const GIVE_WAY = .15;
const SLIP_OFF = .3;
/** Seconds for a hand or a foot that a trick on the board had in the wall to come out of it, when a plant ends the trick. */
const LET_OUT = .067;
/** ...and each part's own share of the first: the feet are on the wall first, the hands and the look come after. */
const SHARE: Readonly<Record<Part, readonly [number, number]>> = {
  leadLeg: [0, .75], trailLeg: [0, .75], deck: [0, .7], tilt: [0, .7], out: [0, .75], up: [0, .75], pelvis: [0, .8],
  chest: [.05, .9], leadArm: [0, 1], trailArm: [0, 1], head: [.05, 1],
};
/** The half turn of a board leap that no wall waits for: he left tail first. */
const TURN_SECONDS = .4;
/** ...and what is left of it when a trick takes the pose: he turns into the trick. */
const ROUND_SECONDS = .24;

/** The segments that give (animation/elasticity.ts). */
const LENGTHS = ELASTIC_LENGTH_CONTROLS.map(([control]) => control);

const UP = new THREE.Vector3(0, 1, 0);
const IDENTITY = new THREE.Quaternion();
const clamp01 = (value: number) => Math.max(0, Math.min(1, value));
const smooth = (value: number) => { const k = clamp01(value); return k * k * (3 - 2 * k); };
const drive = (value: number) => 1 - (1 - clamp01(value)) ** 2;
const fling = (value: number) => .5 * (smooth(value) + drive(value));
/** How a part sets off from the wall. The hips are driven off it, and the deck goes with him from the instant it lets
 * go; arms and legs are flung; the trunk rolls into it. */
const OFF: Readonly<Record<Part, (value: number) => number>> = {
  up: drive, out: drive, deck: drive, leadLeg: fling, trailLeg: fling, leadArm: fling, trailArm: fling,
  pelvis: smooth, chest: smooth, head: smooth, tilt: smooth,
};
const span = (value: number, [from, to]: readonly [number, number]) => clamp01((value - from) / (to - from));
const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));
const M = new THREE.Matrix4(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3();

/** The rotation that stands a thing up along `up` with its front toward `face`. */
function stand(target: THREE.Quaternion, up: THREE.Vector3, face: THREE.Vector3): THREE.Quaternion {
  Y.copy(up).normalize();
  Z.copy(face).addScaledVector(Y, -face.dot(Y));
  if (Z.lengthSq() < 1e-8) Z.set(Y.y, -Y.x, 0).addScaledVector(Y, 0);
  Z.normalize();
  return target.setFromRotationMatrix(M.makeBasis(X.crossVectors(Y, Z), Y, Z));
}
/** The same with its front exact and its top as near `up` as that allows. */
function look(target: THREE.Quaternion, front: THREE.Vector3, up: THREE.Vector3): THREE.Quaternion {
  Z.copy(front).normalize();
  Y.copy(up).addScaledVector(Z, -up.dot(Z));
  if (Y.lengthSq() < 1e-8) Y.set(-Z.y, Z.x, 0);
  Y.normalize();
  return target.setFromRotationMatrix(M.makeBasis(X.crossVectors(Y, Z), Y, Z));
}
const TURN = new THREE.Quaternion(), FROM = new THREE.Vector3(), TO = new THREE.Vector3(), MID = new THREE.Vector3();
/** From one direction to another, round. */
function arc(target: THREE.Vector3, from: THREE.Vector3, to: THREE.Vector3, weight: number): THREE.Vector3 {
  TURN.setFromUnitVectors(from, to).slerp(IDENTITY, 1 - weight);
  return target.copy(from).applyQuaternion(TURN);
}
const FIRST = new THREE.Vector3(), SECOND = new THREE.Vector3(), HERE = new THREE.Vector3(), HINGE = new THREE.Vector3();
const carry = (hinge: THREE.Vector3, from: THREE.Vector3, to: THREE.Vector3) => hinge.applyQuaternion(TURN.setFromUnitVectors(from, to));
/**
 * From one reach to another: round, not through the body, with the bend of the
 * limb carried along and rolled over on the way. Two reaches that point
 * opposite ways go by `via`. A joint that has to turn right over goes by
 * `bend` (a knee by the front of him, an elbow by his side) and keeps to the
 * way it began: `rolled` is how far it was to go the step before, and how far
 * it is now comes back.
 */
function swing(reach: Reach, to: Reach, weight: number, via: THREE.Vector3, bend: THREE.Vector3, rolled: number): number {
  const a = reach.to.length(), b = to.to.length();
  FROM.copy(reach.to).divideScalar(a); TO.copy(to.to).divideScalar(b);
  // A curve through three directions, so that the middle one is only leaned toward.
  MID.copy(FROM).add(TO).addScaledVector(via, 2 * smooth((-.3 - FROM.dot(TO)) / .65)).normalize();
  arc(FIRST, FROM, MID, weight); arc(SECOND, MID, TO, weight); arc(HERE, FIRST, SECOND, weight);
  carry(carry(reach.hinge, FROM, FIRST), FIRST, HERE);
  carry(carry(HINGE.copy(to.hinge), TO, SECOND), SECOND, HERE);
  let roll = Math.atan2(HERE.dot(X.crossVectors(reach.hinge, HINGE)), reach.hinge.dot(HINGE));
  if (Number.isFinite(rolled)) roll = rolled + wrap(roll - rolled);
  else if (Math.abs(roll) > 2) {
    const half = X.crossVectors(MID.copy(reach.hinge).applyAxisAngle(HERE, roll / 2), HERE);
    if (half.dot(bend) < 0) roll -= Math.sign(roll) * 2 * Math.PI;
  }
  if (weight >= 1) { reach.to.copy(to.to); reach.hinge.copy(to.hinge); return roll; }
  reach.hinge.applyAxisAngle(HERE, roll * weight);
  reach.to.copy(HERE).multiplyScalar(a + (b - a) * weight);
  return roll;
}

/** One turn on its way to another, followed from step to step. */
class Twist {
  readonly from = new THREE.Quaternion();
  readonly to = new THREE.Quaternion();
  begun = false;
}
/** From one turn to another, the way round it was begun: near half a turn "the short way" changes its mind. */
function twist(target: THREE.Quaternion, to: THREE.Quaternion, weight: number, way: Twist): THREE.Quaternion {
  if (target.dot(way.begun ? way.from : target) < 0) target.set(-target.x, -target.y, -target.z, -target.w);
  if (to.dot(way.begun ? way.to : target) < 0) to.set(-to.x, -to.y, -to.z, -to.w);
  let cos = target.dot(to);
  // (three quarters round is far enough for that)
  if (cos < -.7) { to.set(-to.x, -to.y, -to.z, -to.w); cos = -cos; }
  way.from.copy(target); way.to.copy(to); way.begun = true;
  const half = Math.acos(clamp01(Math.abs(cos)) * Math.sign(cos || 1)), sin = Math.sin(half);
  if (sin < 1e-3) return target.slerp(to, weight);
  const a = Math.sin((1 - weight) * half) / sin, b = Math.sin(weight * half) / sin;
  return target.set(target.x * a + to.x * b, target.y * a + to.y * b, target.z * a + to.z * b, target.w * a + to.w * b);
}

/** A wall, or the line of a flight off one: which way is out, and which way his chest opens along it. */
class Bearing {
  readonly out = new THREE.Vector3(1, 0, 0);
  readonly along = new THREE.Vector3(0, 0, 1);
  /** The point on the wall level with his feet. */
  readonly foot = new THREE.Vector3();
  /** His left side is the one that leads off it. */
  left = false;
  set(normal: THREE.Vector3, side: number): this {
    this.out.set(normal.x, 0, normal.z).normalize();
    this.along.set(this.out.z * side, 0, -this.out.x * side);
    this.left = side < 0;
    return this;
  }
  stand(spot: THREE.Vector3, off: number): void { this.foot.copy(spot).addScaledVector(this.out, -off); }
  copy(other: Bearing): this {
    this.out.copy(other.out); this.along.copy(other.along); this.foot.copy(other.foot); this.left = other.left;
    return this;
  }
  /** Round the upright through a point. */
  turnAbout(point: THREE.Vector3, angle: number): void {
    const turn = TURN.setFromAxisAngle(UP, angle);
    this.out.applyQuaternion(turn); this.along.applyQuaternion(turn);
    this.foot.sub(point).applyQuaternion(turn).add(point);
  }
  way(target: THREE.Vector3, v: WallVec): THREE.Vector3 {
    return target.set(0, v[1], 0).addScaledVector(this.out, v[0]).addScaledVector(this.along, v[2]);
  }
  point(target: THREE.Vector3, v: WallVec): THREE.Vector3 { return this.way(target, v).add(this.foot); }
  mark(target: THREE.Vector3, up: number, along: number, out: number): THREE.Vector3 {
    target.copy(this.foot).addScaledVector(this.along, along).addScaledVector(this.out, out);
    target.y += up;
    return target;
  }
}

/** One wall of the chain, from the first sight of it until the next one has been left. */
class Link {
  readonly at = new Bearing();
  readonly board: boolean;
  readonly chain: number;
  readonly plant: PlantShape;
  leap: LeapShape | null = null;
  readonly scene: PlantScene;
  /** Seconds to the touch; below zero, since it. */
  seconds = 0;
  touched = false;
  lost = 0;
  /** How far each part has come onto this wall, by its own clock. */
  readonly come: Record<Part, number> = { out: 0, up: 0, pelvis: 0, chest: 0, head: 0, leadArm: 0, trailArm: 0, leadLeg: 0, trailLeg: 0, deck: 0, tilt: 0 };
  flight = 0;
  /** A half turn in the leap, radians, the flight time it began and how long it takes. */
  turn = 0;
  turnFrom = 0;
  turnFor = TURN_SECONDS;
  /** The wall where it stands, whichever way the shape made on it has been turned since. */
  readonly wall = new Bearing();
  /** How deep the limb in hand may stay in it. */
  sunk = 0;
  constructor(board: boolean, chain: number, plant: PlantShape, scene: PlantScene) {
    this.board = board; this.chain = chain; this.plant = plant; this.scene = scene;
  }
}

/** Where one hand or foot goes, from the joint it hangs on, in the body's own space. */
class Reach {
  readonly to = new THREE.Vector3();
  /** Which way the knee or elbow points, and the axis it bends about for that. */
  readonly pole = new THREE.Vector3();
  readonly hinge = new THREE.Vector3();
  readonly turn = new THREE.Quaternion();
  /** 0 = it hangs on the limb, bent by `bend`; 1 = it lies on something, turned as `turn` has it. */
  held = false;
  bend = 0;
  /** It stands on the deck, wherever that goes. */
  onDeck = false;
  /** It is a palm on a wall. */
  wall = false;
  /** The hand's fingers: flat and spread, or closed round something. */
  open = 0;
  grip = 0;
  /** The point it is held to, and that point's place on it. */
  readonly mark = new THREE.Vector3();
  readonly contact = new THREE.Vector3();
}

interface Kept { readonly node: THREE.Object3D; readonly p: THREE.Vector3; readonly q: THREE.Quaternion; readonly s: THREE.Vector3 }
/** A pose he can be taken out of: his joints, his body in the world, and how long each segment was. */
interface Still {
  readonly nodes: Kept[]; readonly lengths: Record<string, number>; taken: boolean;
  /** How his pelvis lay in the world, and how it was turning: radians a second about each axis. */
  readonly pelvis: THREE.Quaternion; readonly spin: THREE.Vector3;
}
interface Limb {
  readonly left: boolean;
  readonly root: THREE.Object3D; readonly mid: THREE.Object3D; readonly end: THREE.Object3D;
  readonly tip: THREE.Object3D | null;
  /** The glove's grip or the shoe's ball, under the end joint. */
  readonly socket: THREE.Object3D | null;
  readonly clavicle: THREE.Object3D | null;
}

export class WallPlantBody {
  private readonly kept: Kept[];
  /** The same joints as the new lengths left them: whoever owns the lengths takes them off only from there. */
  private readonly laid: Kept[];
  private factors: Record<string, number> = {};
  private drawn = false;
  /** The game's own pose as it last stood in the air, and the one a plant took him out of. The game drops a somersault
   * the instant he plants; he comes out of it. */
  private was: Still;
  private before: Still;
  private readonly spine: readonly THREE.Object3D[];
  private readonly arms: readonly Limb[];
  private readonly legs: readonly Limb[];
  private readonly mount: THREE.Object3D | null;

  private from: Link | null = null;
  private to: Link | null = null;
  /** How far he has come into the picture, and how much of it is left while something else takes the pose. */
  private show = 0;
  private stay = 1;
  /** 1 while a trick on the board has the pose, and down to nothing over the first steps of the plant that ends it. */
  private caught = 0;
  /** A trick has had the rest of this leap: it does not come back into the picture. */
  private given = false;
  /** Given up in the open air, the shape goes round with him; taken by a ledge or the ground, it stays where it reached. */
  private loose = false;
  /** How far the stick had turned him under the drawing, and how fast it is turning him, radians a second. */
  private stick = 0;
  private stickRate = 0;
  private noseLeft = true;
  /** The turn between his own facing and the game's, followed so that a half turn never changes its mind. */
  private apart = Number.NaN;
  /** How much of that turn was still his in the last picture, how much of it he had as a trick took over, and the
   * seconds since then. */
  private facing = 0;
  private behind = 0;
  private behindFor = 0;
  /** How far each limb has to roll over from card to card (off the wall, onto the next, and from the game's own pose), followed likewise. */
  private readonly rolls = Array.from({ length: 4 }, () => [Number.NaN, Number.NaN, Number.NaN]);
  /** ...and how each hand and foot turns on the end of it. */
  private readonly twists = Array.from({ length: 4 }, () => [new Twist(), new Twist(), new Twist()]);
  /** The palms as they lay on the wall at the launch: they do not push, so they go off it with him. */
  private readonly palms = [new Reach(), new Reach()];
  private readonly plants: string[] = [];
  private readonly leaps: string[] = [];
  /** Metres a second up (or down) he had a step ago: a plant stops him dead. */
  private rise = 0;

  // What was drawn, for the tests and the labs.
  private seatWeight = 0;
  private soleWeight = 0;
  private palmWeight = 0;
  private deckWeight = 0;
  private leapWeight = 0;
  private soleError = 0;
  private palmError = 0;
  private deckError = 0;

  constructor(private readonly rig: WallPlantRig) {
    const node = (id: string) => rig.joints.get(id)?.node ?? null;
    this.spine = ['hips', 'torsoRoot', 'spine', 'chest', 'neck', 'head'].map(node).filter((n): n is THREE.Group => !!n);
    const limb = (kind: 'arm' | 'leg', left: boolean): Limb | null => {
      const side = left ? 'Left' : 'Right';
      const [root, mid, end] = (kind === 'arm' ? ['shoulder', 'elbow', 'wrist'] : ['hip', 'knee', 'ankle']).map(id => node(id + side));
      if (!root || !mid || !end) return null;
      return { left, root, mid, end, tip: kind === 'leg' ? node('toe' + side) : null,
        socket: beneath(end, kind === 'arm' ? 'socket-grip-' : 'socket-foot-'),
        clavicle: kind === 'arm' ? node('clavicle' + side) : null };
    };
    this.arms = [limb('arm', true), limb('arm', false)].filter((l): l is Limb => !!l);
    this.legs = [limb('leg', true), limb('leg', false)].filter((l): l is Limb => !!l);
    this.mount = rig.board?.parent ?? null;
    const nodes: (THREE.Object3D | null)[] = [rig.body, rig.rider, ...this.spine, this.mount, rig.board];
    for (const l of [...this.arms, ...this.legs]) nodes.push(l.clavicle, l.root, l.mid, l.end, l.tip);
    const blank = (node: THREE.Object3D): Kept => ({ node, p: new THREE.Vector3(), q: new THREE.Quaternion(), s: new THREE.Vector3() });
    const list = (): Kept[] => nodes.filter((node): node is THREE.Object3D => !!node).map(blank);
    this.kept = [...list(), ...rig.fingerBones.map(blank)];
    this.laid = list();
    const still = (): Still => ({ nodes: list(), lengths: {}, taken: false, pelvis: new THREE.Quaternion(), spin: new THREE.Vector3() });
    this.was = still();
    this.before = still();
  }

  /** Put the pose under it back. Runs before anything makes or measures the next one. */
  restore(): void {
    if (!this.drawn) return;
    if (Object.keys(this.factors).length) {
      for (const { node, p, q, s } of this.laid) { node.position.copy(p); node.quaternion.copy(q); node.scale.copy(s); }
      for (const key in this.factors) this.factors[key] = 1 / this.factors[key];
      this.rig.stretch(this.factors);
      this.factors = {};
    }
    for (const { node, p, q, s } of this.kept) { node.position.copy(p); node.quaternion.copy(q); node.scale.copy(s); }
    this.rig.settle();
    this.drawn = false;
  }

  /** Nothing of a plant is left, and the shapes start again from the first. */
  reset(): void {
    this.drop();
    this.plants.length = this.leaps.length = 0;
    this.rise = 0;
    this.noseLeft = true;
  }

  /** Something else has the whole of him now: let go at once, and remember only which shapes were used. */
  drop(): void {
    this.from = this.to = null;
    this.show = this.caught = this.facing = this.behind = this.behindFor = 0;
    this.stay = 1;
    this.given = this.loose = false;
    this.apart = Number.NaN;
    this.was.taken = this.before.taken = false;
    this.clearReadout();
  }

  private clearReadout(): void {
    this.seatWeight = this.soleWeight = this.palmWeight = this.deckWeight = this.leapWeight = 0;
    this.soleError = this.palmError = this.deckError = 0;
  }

  get active(): boolean { return this.drawn; }
  get diagnostics() {
    const on = this.to?.touched ? this.to : this.from, turned = this.show > 0 ? on ?? this.to : null;
    return {
      weight: this.drawn ? smooth(this.show) * smooth(this.stay) : 0, seat: this.seatWeight, soles: this.soleWeight, palm: this.palmWeight,
      deck: this.deckWeight, leap: this.leapWeight,
      shape: this.show > 0 ? on?.plant.name ?? null : null,
      flight: this.show > 0 ? this.from?.leap?.name ?? null : null,
      next: this.show > 0 && this.to && !this.to.touched ? this.to.plant.name : null,
      side: turned ? (turned.at.left ? -1 : 1) : 0,
      soleError: this.soleError, palmError: this.palmError, deckError: this.deckError,
    };
  }

  /* ------------------------------------------------------------- the clocks */

  /** Take the step in and draw it. `dt` 0 draws the same moment again. */
  update(step: WallPlantStep, dt: number): boolean {
    if (step.open && step.held >= 0 && !this.whole && !this.to?.touched) [this.before, this.was] = [this.was, this.before];
    this.advance(step, dt);
    this.clearReadout();
    if (this.whole || !this.to && !this.from) this.before.taken = false;
    if (step.open && step.held < 0) this.take(this.was, dt); else this.was.taken = false;
    if (!(this.show > 0 || this.late > 0) || !(this.from || this.to)) { this.apart = Number.NaN; this.facing = 0; return false; }
    return this.draw(step);
  }

  private take(still: Still, dt: number): void {
    const { body, group, rider } = this.rig, turn = relativeInto(Q[0], group);
    const lay = Q[1].copy(turn).multiply(body.quaternion);
    if (rider) lay.multiply(rider.quaternion);
    lay.multiply(this.spine[0].quaternion).normalize();
    if (still.taken && dt > 0) {
      const went = Q[2].copy(still.pelvis).invert().premultiply(lay), way = went.w < 0 ? -1 : 1;
      still.spin.set(went.x, went.y, went.z).multiplyScalar(way * 2 / dt);
    } else if (!still.taken) still.spin.set(0, 0, 0);
    still.pelvis.copy(lay);
    for (const { node, p, q, s } of still.nodes) {
      p.copy(node.position); q.copy(node.quaternion); s.copy(node.scale);
      if (node === body) { p.applyQuaternion(turn); q.premultiply(turn); }
    }
    Object.assign(still.lengths, this.rig.lengths());
    still.taken = true;
  }

  private takeUp(still: Still): void {
    const { body, group, rider, board } = this.rig, turn = relativeInto(Q[0], group).invert();
    for (const { node, p, q, s } of still.nodes) {
      node.quaternion.copy(q);
      if (node === body) { node.quaternion.premultiply(turn); node.position.copy(p).applyQuaternion(turn); }
      else if (node === rider || node === board || node === this.mount || node === this.spine[0]) { node.position.copy(p); node.scale.copy(s); }
    }
  }

  private advance(step: WallPlantStep, dt: number): void {
    const planted = step.open && step.held >= 0;
    if (planted && !(this.to?.touched && this.to.chain === step.chain)) this.touch(step, dt);
    if (!planted && this.to?.touched) this.leave(step);
    if (this.from && !this.to?.touched) this.from.flight = step.open && step.flight >= 0 ? step.flight : this.from.flight + dt;

    // The wall ahead: one he has pressed for, or the next one of a chain.
    const chained = this.from !== null && step.open && step.flight >= 0 && step.chain > 0;
    const ahead = !planted && step.open && !step.busy && (chained || step.pressed) ? step.ahead : null;
    if (ahead) {
      if (!this.to || this.to.board !== step.board || this.to.at.out.dot(ahead.normal) < .7) this.meet(step, ahead.normal, ahead.rise, ahead.seconds);
      const to = this.to!;
      to.at.stand(ahead.spot, ahead.off);
      // (rising or falling to it, he makes the shape about himself, and only finds his marks at the last)
      to.at.foot.y += (step.pos.y - ahead.spot.y) * smooth((ahead.seconds - .03) / .12);
      to.seconds = ahead.seconds;
      to.lost = 0;
    } else if (this.to && !this.to.touched) {
      const to = this.to, { out, foot } = to.at, off = out.dot(step.velocity), offered = step.offered && out.dot(step.normal) > .7;
      to.seconds = Math.max(0, to.seconds - dt);
      // At the wall, and X may still come: he stays on it, and goes down it on his hands and feet. Once it is too late, no
      // kick came of it: the shape goes along with him while it goes out of him. (But never on into the wall, in the
      // step before his body meets it.)
      foot.addScaledVector(step.velocity, dt);
      if (offered || off < 0 && to.seconds <= 0) foot.addScaledVector(out, -off * dt);
      if (!offered) to.lost += dt;
    }
    if (planted && this.to) {
      this.to.seconds = -step.held;
      this.to.at.stand(step.spot, step.off);
    }
    // He was at the wall, and no kick came: all of it goes out of him as he slips off it.
    const missed = this.to !== null && !this.to.touched && this.to.lost > .05 && this.to.come.pelvis > .5;
    if (this.to) {
      const to = this.to, clock = to.board ? ARRIVE_BOARD : ARRIVE_FOOT;
      // The longer the chain, the sooner he goes for the next wall.
      const early = 1 + .04 * Math.min(5, to.chain - 1);
      let any = false;
      for (const part of PARTS) {
        const lo = clock[part][0] * early, hi = clock[part][1];
        const gone = to.lost > .05, want = missed ? to.come[part] : gone ? 0 : clamp01((lo - to.seconds) / (lo - hi));
        const most = gone ? dt / (lo - hi) : this.from ? dt / (lo - hi) * CATCH_UP : 1;
        to.come[part] += THREE.MathUtils.clamp(want - to.come[part], -most, most);
        any ||= to.come[part] > 0;
      }
      if (to.lost > .05 && !any) this.to = null;
    }

    // Leaving tail first with no wall to go to: he comes round to the way he rides.
    const from = this.from;
    if (from && from.board && from.leap && !this.to && from.turn === 0 && from.flight > .03 && from.flight < .2 && this.noseTrails(from)) {
      this.turnRound(from, TURN_SECONDS);
    }

    const turned = step.turn - this.stick;
    this.stick = step.turn;
    this.stickRate = dt > 0 && !planted && Math.abs(turned) < .5 ? turned / dt : 0;

    const hang = this.hang, busy = step.busy || Math.abs(step.turn) > .08 && !this.to;
    this.caught = step.board && step.open && busy && this.show <= 0 ? 1 : Math.max(0, this.caught - dt / LET_OUT);
    this.given = !planted && !this.to && (this.given || busy && this.from !== null);
    const wanted = step.open && !busy && !missed && (planted || this.to !== null || (this.from !== null && !this.given && step.flight >= 0 && hang < 1));
    if (wanted) this.show = clamp01(this.show + dt / TAKE_UP);
    if (this.stay >= 1) this.loose = step.open;
    this.stay = clamp01(this.stay + (wanted ? dt / (planted ? TAKE_UP : GIVE_WAY) : -dt / (!step.open ? GIVE_UP : busy || this.given ? GIVE_WAY : SLIP_OFF)));
    if (this.stay <= 0 || hang >= 1 && !this.to) this.show = 0;
    if (this.show <= 0) this.stay = 1;
    // A trick on the board takes the pose at once, and he comes round into it from the way the wall had him.
    if (!(step.board && step.open && busy && this.from)) this.behindFor = this.late > 0 ? this.behindFor + dt * 2 : 0;
    else if (this.behindFor > 0) this.behindFor += dt;
    else { this.behind = this.facing; this.behindFor = dt; }
    if (this.show <= 0 && this.late <= 0) { this.from = null; if (!wanted) this.to = null; }
    if (!planted) this.rise = step.velocity.y;
  }

  /** How far his hands, his feet and his deck are kept out of the walls: all the way, and less and less as the picture is given up. */
  private get clear(): number { return smooth(this.stay); }

  /** All of the picture is the plant's. */
  private get whole(): boolean { return this.show >= 1 && this.stay >= 1; }

  /** 0..1: how much of the turn into a trick is still to go. */
  private get late(): number { return this.behindFor > 0 ? this.behind * smooth(1 - this.behindFor / ROUND_SECONDS) : 0; }

  /** 0..1: how far the leap has given way to the ordinary fall under it. */
  private get hang(): number {
    if (!this.from) return 1;
    return clamp01((this.from.flight - (this.from.board ? HANG.board : HANG.foot)) / HANG.over);
  }

  private noseTrails(link: Link): boolean { return this.noseLeft !== link.at.left; }

  /** Half round in the leap, his chest leading: past the way he flies, never past the wall he has left. */
  private turnRound(link: Link, seconds: number): void {
    link.turn = link.at.left ? Math.PI : -Math.PI;
    link.turnFrom = link.flight;
    link.turnFor = seconds;
  }

  /** A wall comes into it: which way he will open on it, and which shape waits there. */
  private meet(step: WallPlantStep, normal: THREE.Vector3, rise: number, seconds = 0): void {
    const chain = step.held >= 0 ? step.chain : step.chain + 1;
    let side = step.side >= 0 ? 1 : -1;
    const from = this.from;
    if (from) {
      // In a chain he stays open the way he was: in a shaft, to the lens all the way up.
      const open = TO.copy(from.at.along);
      // ...and if that is with his back to it, he comes round in this leap, while there is time to.
      if (!from.turn && from.leap && from.flight < .06 && seconds > .24 && open.dot(step.lens) > .5) this.turnRound(from, Math.min(TURN_SECONDS, seconds - .03));
      if (from.turn) open.negate();
      const dot = open.x * normal.z - open.z * normal.x;
      if (Math.abs(dot) > .3) side = Math.sign(dot);
      else side = open.dot(normal) > 0 === (from.turn ? !from.at.left : from.at.left) ? -1 : 1;
    } else if (step.board && this.rig.board) {
      // The deck's nose goes up the wall it was pointing at; on his chest's side of it he is already open.
      const nose = TO.set(0, 0, 1).applyQuaternion(relativeRotation(this.rig.board));
      this.noseLeft = this.frontFootLeft();
      const leads = nose.x * normal.x + nose.z * normal.z > .3;
      side = leads === this.noseLeft ? -1 : 1;
    }
    const v = step.held >= 0 ? step.incoming : step.velocity;
    const speed = Math.hypot(v.x, v.z), into = -(v.x * normal.x + v.z * normal.z);
    const scene: PlantScene = { board: step.board, chain, leftLeads: side < 0, speed,
      slant: speed > .5 ? Math.sqrt(Math.max(0, 1 - (into / speed) ** 2)) : 0, rise };
    const link = new Link(step.board, chain, choosePlant(scene, this.plants), scene);
    link.at.set(normal, side);
    this.to = link;
    for (const roll of this.rolls) roll[1] = Number.NaN;
    for (const way of this.twists) way[1].begun = false;
  }

  private touch(step: WallPlantStep, dt: number): void {
    if (this.to?.touched) this.leave(step);
    if (!this.to || this.to.board !== step.board || this.to.at.out.dot(step.normal) < .7) this.meet(step, step.normal, this.rise);
    const to = this.to!;
    // (nothing led up to it: he is on his way as his feet meet it)
    this.show = Math.max(this.show, .2 - dt / TAKE_UP);
    to.touched = true;
    to.lost = 0;
    remember(this.plants, to.plant.name);
  }

  private leave(step: WallPlantStep): void {
    const from = this.to!;
    this.to = null;
    this.from = from;
    from.flight = Math.max(0, step.flight);
    from.leap = chooseLeap(from.plant, from.scene, this.leaps);
    remember(this.leaps, from.leap.name);
    for (const roll of this.rolls) roll[0] = roll[1] = Number.NaN;
    for (const way of this.twists) way[0].begun = way[1].begun = false;
  }

  /** Is his left foot the one at the deck's nose? Read off the pose he comes in with. */
  private frontFootLeft(): boolean {
    const board = this.rig.board;
    if (!board || this.legs.length < 2) return true;
    this.rig.group.updateMatrixWorld(true);
    const z = this.legs.map(leg => board.worldToLocal(leg.end.getWorldPosition(new THREE.Vector3())).z);
    return z[0] >= z[1];
  }

  /* ------------------------------------------------------------ the picture */

  // The body's space: inside its scale every joint turns rigidly, so a limb solved there lands exactly.
  private readonly bodyQ = new THREE.Quaternion();
  private readonly bodyQInv = new THREE.Quaternion();
  private readonly bodyP = new THREE.Vector3();
  private readonly bodyS = new THREE.Vector3(1, 1, 1);
  private readonly parentQ = new THREE.Quaternion();
  private inBody(point: THREE.Vector3): THREE.Vector3 { return point.sub(this.bodyP).applyQuaternion(this.bodyQInv).divide(this.bodyS); }
  private lineInBody(way: THREE.Vector3): THREE.Vector3 { return way.applyQuaternion(this.bodyQInv).divide(this.bodyS).normalize(); }
  private faceInBody(normal: THREE.Vector3): THREE.Vector3 { return normal.applyQuaternion(this.bodyQInv).multiply(this.bodyS).normalize(); }
  private outOfBody(point: THREE.Vector3): THREE.Vector3 { return point.multiply(this.bodyS).applyQuaternion(this.bodyQ).add(this.bodyP); }

  /** A joint's place and turn in the body's space, through the chain above it. */
  private place(node: THREE.Object3D, at: THREE.Vector3, turn: THREE.Quaternion): void {
    at.set(0, 0, 0); turn.identity();
    for (let n: THREE.Object3D | null = node; n && n !== this.rig.body; n = n.parent) {
      at.multiply(n.scale).applyQuaternion(n.quaternion).add(n.position);
      turn.premultiply(n.quaternion);
    }
    turn.normalize();
  }

  private readonly lengthsNow: Record<string, number> = {};
  private readonly flightLine = new Bearing();
  private readonly hipsAt = new THREE.Vector3();
  private readonly shift = new THREE.Vector3();
  /** The pose under the drawing: its pelvis and its deck. */
  private readonly underHips = new THREE.Vector3();
  private readonly underDeckP = new THREE.Vector3();
  private readonly deckP = new THREE.Vector3();
  private readonly deckQ = new THREE.Quaternion();

  private draw(step: WallPlantStep): boolean {
    const { rig, from, to } = this;
    const stay = smooth(this.stay), shown = (part: Part) => fling(span(this.show, SHARE[part])) * stay, leap = from?.leap ?? null;
    const leave = from?.board ? LEAVE_BOARD : LEAVE_FOOT;
    const gone = (part: Part) => from ? OFF[part](span(from.flight, leave[part])) : 0;
    const come = (part: Part) => to ? smooth(to.come[part]) : 0;
    // (a leap that is going onto another wall is not handed back to the fall)
    const hang = smooth(this.hang) * (from ? 1 - come('pelvis') : 1);
    // How much of the picture is the plant's: all of it in a chain; toward and after a lone wall, what each part has
    // of the wall, over the ordinary jump.
    const own = (part: Part) => shown(part) * (1 - hang * (1 - come(part)));
    const facing = this.facing = Math.max(own('pelvis'), this.late);
    if (facing <= 1e-4 && PARTS.every(part => own(part) <= 1e-4)) { this.apart = Number.NaN; return false; }

    // The give of him: down onto the wall, long off it, long again at the height of the leap. It takes the place of
    // the jump's own, as each part of him passes from the jump to the plant.
    const planted = to?.touched === true;
    const lengths = this.lengthsNow;
    for (const key in lengths) delete lengths[key];
    Object.assign(lengths, sampleWallPlantMotion(planted ? clamp01(step.held / Math.max(step.hold, 1e-3)) : 1,
      planted ? -1 : from ? from.flight : 9, (planted ? to : from ?? to)!.board).deformations);
    if (from && leap?.stretch) {
      const high = smooth(from.flight / .13) * (1 - smooth((from.flight - .17) / .2)) * (1 + .1 * Math.min(4, from.chain - 1));
      const [lead, trail, legs, trunk] = leap.stretch;
      const long = (key: string, by: number, held: number) => { lengths[key] = (lengths[key] ?? 1) * (1 + (by - 1) * high * (1 - held)); };
      long('deform.torso.length', trunk, come('chest'));
      for (const left of [true, false]) {
        const side = left ? 'left' : 'right', arm = left === from.at.left ? lead : trail;
        const role = to && left === to.at.left ? 'lead' : 'trail';
        for (const half of ['upper', 'lower']) {
          long(`deform.arm.${half}.${side}.length`, arm, come(`${role}Arm`));
          long(`deform.leg.${half}.${side}.length`, legs, come(`${role}Leg`));
        }
      }
    }
    this.keep();
    const factors: Record<string, number> = this.factors = {}, now = rig.lengths(), under = this.before.taken ? this.before.lengths : now;
    for (const key of LENGTHS) {
      const was = under[key] || 1, mine = lengths[key] ?? 1;
      const role = to && key.includes('.left.') === to.at.left ? 'lead' : 'trail';
      const weight = own(key.includes('.arm.') ? `${role}Arm` : key.includes('.leg.') ? `${role}Leg` : 'chest');
      const by = (was + (mine - was) * weight) / (now[key] || 1);
      if (Math.abs(by - 1) > 1e-5) factors[key] = by;
    }
    if (Object.keys(factors).length) {
      rig.stretch(factors);
      for (const { node, p, q, s } of this.laid) { p.copy(node.position); q.copy(node.quaternion); s.copy(node.scale); }
      // (laying his proportions on again hangs the arms a second time: a new length turns no joint)
      for (const { node, q } of this.kept) node.quaternion.copy(q);
    }

    if (this.before.taken) this.takeUp(this.before);
    const { body, group } = rig, rider = rig.rider, hips = this.spine[0], board = rig.board;
    group.updateWorldMatrix(true, false);
    relativeInto(this.parentQ, group);
    this.bodyS.copy(body.scale).multiply(group.scale);
    // (his root is moved onto the step's end as the step is shown: the marks are met from there)
    const shift = this.shift.copy(step.pos).sub(group.position), groupP = V[0].setFromMatrixPosition(group.matrixWorld).add(shift);
    // The pose under it: his pelvis and his deck.
    const underQ = Q[0].copy(this.parentQ).multiply(body.quaternion);
    this.bodyQ.copy(underQ); this.bodyQInv.copy(underQ).invert();
    this.bodyP.copy(body.position).applyQuaternion(this.parentQ).add(groupP);
    this.place(hips, V[1], Q[1]);
    const underHips = this.underHips.copy(this.outOfBody(V[1]));
    const underTurn = Q[2].copy(underQ).multiply(Q[1]).normalize();
    const underDeckQ = Q[3], underDeckP = this.underDeckP;
    if (board) { relativeInto(underDeckQ, board); board.updateWorldMatrix(true, false); underDeckP.setFromMatrixPosition(board.matrixWorld).add(shift); }

    // 1. The pelvis: where it is, and how it lies.
    const line = this.flightLine;
    if (from) {
      line.out.copy(from.at.out); line.along.copy(from.at.along); line.left = from.at.left;
      const round = from.turn ? from.turn * smooth((from.flight - from.turnFrom) / from.turnFor) : 0;
      if (round) { TURN.setFromAxisAngle(UP, round); line.out.applyQuaternion(TURN); line.along.applyQuaternion(TURN); }
    }
    const plantA = from?.plant ?? null, plantB = to?.plant ?? null;
    const at = V[3], work = V[4], turn = Q[4], other = Q[5];
    const trunk = (target: THREE.Quaternion, part: 'pelvis' | 'chest') => {
      const lies = (into: THREE.Quaternion, bearing: Bearing, way: TrunkLine) => stand(into, bearing.way(V[5], way.up), bearing.way(V[6], way.face));
      if (from && leap && plantA) {
        lies(target, from.at, plantA[part]);
        lies(other, line, leap[part]);
        if (leap.roll) {
          const over = leap.roll * smooth(from.flight / .24);
          other.premultiply(TURN.setFromAxisAngle(V[5].crossVectors(UP, line.out), over));
        }
        target.slerp(other, gone(part));
        if (to && plantB) target.slerp(lies(other, to.at, plantB[part]), come(part));
      } else lies(target, to!.at, plantB![part]);
      return target;
    };
    const seat = (bearing: Bearing, v: WallVec, ground: number) => { bearing.point(work, v); work.y = ground + v[1]; return work; };
    if (from && leap && plantA) {
      at.copy(seat(from.at, plantA.hips, from.at.foot.y));
      line.way(work, leap.hips).add(step.pos);
      const out = gone('out');
      at.x += (work.x - at.x) * out; at.z += (work.z - at.z) * out; at.y += (work.y - at.y) * gone('up');
      if (to && plantB) {
        seat(to.at, plantB.hips, step.pos.y);
        const near = come('out');
        at.x += (work.x - at.x) * near; at.z += (work.z - at.z) * near; at.y += (work.y - at.y) * come('up');
      }
    } else at.copy(seat(to!.at, plantB!.hips, step.pos.y));
    trunk(turn, 'pelvis');
    const seatOwn = own('out'), riseOwn = own('up'), pelvisOwn = own('pelvis');
    const mineTurn = Q[6].copy(turn);
    this.hipsAt.set(underHips.x + (at.x - underHips.x) * seatOwn, underHips.y + (at.y - underHips.y) * riseOwn, underHips.z + (at.z - underHips.z) * seatOwn);
    this.comeRound(turn, underTurn, mineTurn, pelvisOwn, facing, (from ?? to)!.at.left ? 1 : -1);
    const drawnTurn = Q[7].copy(turn);
    // A shape he is giving up goes round with him as one: there is nothing left on the wall for it to meet.
    const round = this.loose && this.stay < 1 && Number.isFinite(this.apart) ? this.apart * (1 - facing) : 0;
    for (const link of [from, to]) if (link) { link.wall.copy(link.at); if (round) link.at.turnAbout(at, round); }
    if (from && round) line.turnAbout(at, round);
    // (the whole of him turns outside his scale; the joints above it lie flat in it)
    if (rider) { rider.quaternion.slerp(IDENTITY, pelvisOwn); rider.position.multiplyScalar(1 - pelvisOwn); }
    hips.quaternion.slerp(IDENTITY, pelvisOwn);
    Q[1].copy(rider ? rider.quaternion : IDENTITY).multiply(hips.quaternion);
    this.bodyQ.copy(turn).multiply(Q[1].invert()).normalize();
    this.bodyQInv.copy(this.bodyQ).invert();
    body.quaternion.copy(this.parentQ).invert().multiply(this.bodyQ).normalize();
    const seatBody = () => {
      this.bodyP.set(0, 0, 0);
      this.place(hips, V[1], Q[1]);
      this.outOfBody(V[1]);
      this.bodyP.copy(this.hipsAt).sub(V[1]);
      body.position.copy(this.bodyP).sub(groupP).applyQuaternion(Q[1].copy(this.parentQ).invert());
    };
    seatBody();
    this.seatWeight = planted ? come('out') * shown('out') : from ? shown('out') * (1 - gone('out')) : 0;
    this.leapWeight = from && leap ? shown('chest') * (1 - hang) * gone('chest') * (1 - come('chest')) : 0;

    // 2. The trunk over it, bent through three joints; then the head, no farther round than a neck goes.
    const chestTurn = Q[8];
    trunk(turn, 'chest');
    this.turnInBody(chestTurn, turn);
    this.bend(this.spine.slice(1, 4), chestTurn, own('chest'));
    this.turnHead(own('head'), gone('head'), come('head'), line);
    // (he may have come at the wall head first: his face stays out of it)
    const head = this.spine[5];
    if (to && head) {
      this.place(head, V[1], Q[1]);
      V[1].add(V[2].copy(SKULL).multiply(head.scale).applyQuaternion(Q[1]));
      const lack = HEAD_ROOM - this.outOfBody(V[1]).sub(to.wall.foot).dot(to.wall.out);
      if (lack > 0) { this.hipsAt.addScaledVector(to.wall.out, lack * own('head')); seatBody(); }
    }

    // 3. The deck: up the wall, under him, up the next wall.
    const deckOwn = board && (from ?? to)!.board ? own('deck') : 0, deckDrawn = deckOwn > 0 || facing > pelvisOwn;
    let deckHeld = 0;
    if (board && deckDrawn) {
      deckHeld = this.placeDeck(from, to, leap, line, gone, come);
      // Until it is all the plant's it comes from where the game has it under him, and goes round with him.
      if (deckOwn < 1) {
        const under = Q[1].copy(underTurn).invert();
        work.copy(underDeckP).sub(underHips).applyQuaternion(under).applyQuaternion(drawnTurn).add(this.hipsAt);
        this.deckP.lerp(work, 1 - deckOwn);
        this.deckQ.slerp(under.multiply(underDeckQ).premultiply(drawnTurn).normalize(), 1 - deckOwn);
      }
      this.clearDeck();
    } else if (board) { this.deckP.copy(underDeckP); this.deckQ.copy(underDeckQ); }

    // 4. The legs. A deck in the air comes up to the legs; on the wall the hips come down to it.
    const reaches = this.legs.map((leg, i) => this.reachFor(i, leg, from, to, leap, line, gone, come, REACH[i]));
    if (board && deckOwn > 0) {
      for (let pass = 0; pass < 2; pass++) {
        let most = 0;
        work.set(0, 0, 0);
        this.legs.forEach((leg, i) => {
          if (!reaches[i].deck) return;
          const over = reaches[i].reach.to.length() - this.length(leg) * .995;
          if (over > most) { most = over; work.copy(reaches[i].reach.to).normalize().multiplyScalar(over); }
        });
        if (most <= 1e-4) break;
        work.multiply(this.bodyS).applyQuaternion(this.bodyQ);
        this.hipsAt.addScaledVector(work, deckHeld);
        this.deckP.addScaledVector(work, deckHeld - 1);
        this.clearDeck();
        seatBody();
        this.legs.forEach((leg, i) => this.reachFor(i, leg, from, to, leap, line, gone, come, REACH[i]));
      }
      this.deckWeight = deckHeld * deckOwn;
      if (deckHeld > .999 && deckOwn > .999) this.deckError = this.deckP.distanceTo(DECK_AT);
    }
    if (board && deckDrawn) this.writeDeck(board);
    let soles = 2;
    this.legs.forEach((leg, i) => {
      const role = to && leg.left === to.at.left ? 'leadLeg' : 'trailLeg';
      const weight = own(role);
      this.pose(i, leg, reaches[i], weight, 1);
      if (reaches[i].parts.some((part, n) => part.held && (n === 2 ? !!to : !!from))) soles = Math.min(soles, reaches[i].hold * weight);
      if (reaches[i].on && weight > .999) this.soleError = Math.max(this.soleError, this.miss(leg, reaches[i].reach));
    });
    this.soleWeight = soles > 1 ? 0 : soles;

    // 5. The arms, from the shoulders the trunk has now.
    this.arms.forEach((arm, i) => {
      const role = to && arm.left === to.at.left ? 'leadArm' : 'trailArm';
      const weight = own(role), got = this.reachFor(2 + i, arm, from, to, leap, line, gone, come, REACH[2 + i]);
      this.pose(2 + i, arm, got, weight, -1);
      if (weight > 0) rig.fingers(arm.end, got.reach.open * weight, got.reach.grip * weight);
      if (got.wall) {
        this.palmWeight = Math.max(this.palmWeight, got.hold * weight);
        if (got.on && weight > .999) this.palmError = Math.max(this.palmError, this.miss(arm, got.reach));
      }
    });
    if (round) for (const link of [from, to]) if (link) link.at.copy(link.wall);
    rig.settle();
    body.updateWorldMatrix(false, true);
    return true;
  }

  /** What is under the drawing, kept to be put back. */
  private keep(): void {
    for (const { node, p, q, s } of this.kept) { p.copy(node.position); q.copy(node.quaternion); s.copy(node.scale); }
    this.drawn = true;
  }

  /** From the game's pelvis to his, with the turn about the upright taken apart so that it goes the way it was begun,
   * and can come after the rest of him (`facing` over `weight`). */
  private comeRound(target: THREE.Quaternion, under: THREE.Quaternion, mine: THREE.Quaternion, weight: number, facing: number, prefer: number): void {
    if (weight >= 1) { this.apart = Number.NaN; target.copy(mine); return; }
    const gap = TURN.copy(under).multiply(Q[9].copy(mine).invert()).normalize();
    // Taken out of a somersault he goes on over the way he was going, onto his feet.
    const { taken, spin } = this.before;
    if (taken && spin.lengthSq() > 36) {
      if (gap.x * spin.x + gap.y * spin.y + gap.z * spin.z > 0) gap.set(-gap.x, -gap.y, -gap.z, -gap.w);
      const half = Math.acos(THREE.MathUtils.clamp(gap.w, -1, 1)), size = Math.sin(half);
      if (half < 2.4 && size > 1e-4) {
        const axis = X.set(gap.x, gap.y, gap.z).divideScalar(size);
        target.setFromAxisAngle(axis, 2 * half * (1 - weight)).multiply(mine).normalize();
        this.apart = Number.NaN;
        return;
      }
      gap.set(-gap.x, -gap.y, -gap.z, -gap.w);
    }
    let round = 2 * Math.atan2(gap.y, gap.w);
    round = wrap(round);
    if (Number.isFinite(this.apart)) {
      round = this.apart + wrap(round - this.apart);
    } else {
      // The short way to where the stick will have turned him by then; near half a turn, his chest leading.
      const on = this.stickRate * .15;
      round = wrap(round + on);
      if (Math.abs(round) > 2.3 && round * prefer < 0) round += prefer * 2 * Math.PI;
      round -= on;
    }
    this.apart = round;
    const upright = Q[9].setFromAxisAngle(UP, round);
    // (what is left once that turn is out: how he is tipped)
    gap.multiply(Q[10].copy(upright).invert()).normalize();
    if (gap.w < 0) gap.set(-gap.x, -gap.y, -gap.z, -gap.w);
    target.setFromAxisAngle(UP, round * (1 - weight)).multiply(mine);
    target.premultiply(gap.slerp(IDENTITY, weight));
    if (facing > weight) target.premultiply(upright.setFromAxisAngle(UP, round * (weight - facing)));
    target.normalize();
  }

  /** A turn in the world as the body's own space has it, squared up inside its scale. */
  private turnInBody(target: THREE.Quaternion, world: THREE.Quaternion): THREE.Quaternion {
    const up = this.lineInBody(V[5].set(0, 1, 0).applyQuaternion(world)), face = this.lineInBody(V[6].set(0, 0, 1).applyQuaternion(world));
    return stand(target, up, face);
  }

  /** Bend a run of joints so that the last of them stands as `turn` in the body's space. */
  private bend(joints: readonly THREE.Object3D[], turn: THREE.Quaternion, weight: number): void {
    const above = joints[0].parent!;
    this.place(above, V[1], Q[9]);
    const all = Q[9].invert().multiply(turn).normalize(), share = Q[10].copy(IDENTITY).slerp(all, 1 / joints.length);
    for (const joint of joints) joint.quaternion.slerp(share, weight);
  }

  /** How a head sits on the chest of one card to look along `eyes`, no farther round than a neck goes. It keeps nearer
   * the upright than the trunk under it. */
  private headOn(target: THREE.Quaternion, bearing: Bearing, chest: TrunkLine, eyes: THREE.Vector3): THREE.Quaternion {
    const lies = this.turnInBody(target, stand(Q[9], bearing.way(V[5], chest.up), bearing.way(V[6], chest.face)));
    const top = bearing.way(V[9], chest.up).normalize().multiplyScalar(.38).addScaledVector(UP, .62);
    const want = lies.invert().multiply(look(Q[9], this.lineInBody(eyes), this.lineInBody(top)));
    const angle = 2 * Math.acos(Math.min(1, Math.abs(want.w)));
    return angle > 1.25 ? want.slerp(IDENTITY, 1 - 1.25 / angle) : want;
  }

  /** From card to card on the chest that carries it, so it turns with him first and to its own mark after. */
  private turnHead(own: number, gone: number, come: number, line: Bearing): void {
    const neck = this.spine[4], head = this.spine[5];
    if (!neck || !head || own <= 0) return;
    const { from, to } = this, leap = from?.leap ?? null, eyes = V[8], sits = Q[4];
    if (from && leap) {
      this.headOn(sits, from.at, from.plant.chest, from.at.way(eyes, from.plant.look));
      // (through a half turn his eyes stay on where he is going)
      eyes.copy(from.at.out).multiplyScalar(leap.look[0]).addScaledVector(line.along, leap.look[2]); eyes.y += leap.look[1];
      sits.slerp(this.headOn(Q[5], line, leap.chest, eyes), gone);
      if (to) sits.slerp(this.headOn(Q[5], to.at, to.plant.chest, to.at.way(eyes, to.plant.look)), come);
    } else this.headOn(sits, to!.at, to!.plant.chest, to!.at.way(eyes, to!.plant.look));
    const low = Q[10].copy(IDENTITY).slerp(sits, .42);
    neck.quaternion.slerp(low, own);
    head.quaternion.slerp(low.invert().multiply(sits), own);
  }

  /** The deck where the cards have it, into deckP and deckQ; how firmly a wall has it comes back. */
  private placeDeck(from: Link | null, to: Link | null, leap: LeapShape | null, line: Bearing,
    gone: (part: Part) => number, come: (part: Part) => number): number {
    const lie = (target: THREE.Quaternion, bearing: Bearing, place: DeckPlace, trails: boolean) => {
      // Its own axes: +Z toward the nose, +Y the grip side.
      bearing.way(V[5], place.line).multiplyScalar(trails ? 1 : -1);
      return stand(target, bearing.way(V[6], place.top), V[5]);
    };
    const flat: DeckPlace = { at: [0, .7, 0], line: [0, 1, 0], top: [1, 0, 0] };
    // A deck on the wall has its place on the wall; one in his hand goes with him.
    const spot = (target: THREE.Vector3, link: Link) => {
      const { deck, hips } = link.plant, at = deck?.at ?? flat.at;
      return deck?.held ? link.at.way(target, [at[0] - hips[0], at[1] - hips[1], at[2] - hips[2]]).add(this.hipsAt) : link.at.point(target, at);
    };
    let held = 0;
    if (from && leap) {
      const place = from.plant.deck ?? flat;
      spot(this.deckP, from);
      lie(this.deckQ, from.at, place, this.noseTrails(from));
      held = 1 - gone('deck');
      const air = leap.deck ?? { at: [0, -.7, 0], line: [-1, 0, 0], top: [0, 1, 0] };
      this.deckP.lerp(line.way(V[5], air.at).add(this.hipsAt), gone('deck'));
      this.deckQ.slerp(lie(Q[9], line, air, this.noseTrails(from)), gone('tilt'));
    }
    if (to) {
      const place = to.plant.deck ?? flat;
      if (from && leap) {
        const near = come('deck');
        this.deckP.lerp(spot(V[5], to), near);
        this.deckQ.slerp(lie(Q[9], to.at, place, this.noseTrails(to)), come('tilt'));
        held = held * (1 - near) + near;
      } else {
        spot(this.deckP, to);
        lie(this.deckQ, to.at, place, this.noseTrails(to));
        held = 1;
      }
    }
    DECK_AT.copy(this.deckP);
    return held;
  }

  /** Neither end of the deck nor a wheel goes into a wall on the way to it or off it. */
  private clearDeck(): void {
    for (const link of [this.from, this.to]) {
      if (!link || !this.near(link)) continue;
      const { out, foot } = link.wall, to = POINT.copy(out).negate().applyQuaternion(END_TURN.copy(this.deckQ).invert());
      const across = Math.abs(to.x), along = Math.abs(to.z), { y, z, x, r } = WHEEL;
      let reach = y * to.y + z * along + x * across + r * Math.hypot(to.y, to.z);
      for (const edge of DECK_EDGE) reach = Math.max(reach, edge[0] * across + edge[1] * to.y + edge[2] * along);
      const room = POINT.copy(this.deckP).sub(foot).dot(out);
      if (reach > room) this.deckP.addScaledVector(out, (reach - room) * this.clear);
    }
  }

  private writeDeck(board: THREE.Object3D): void {
    const mount = this.mount;
    if (mount && mount !== this.rig.body) { mount.position.set(0, 0, 0); mount.quaternion.identity(); mount.scale.set(1 / this.bodyS.x, 1 / this.bodyS.y, 1 / this.bodyS.z); }
    board.quaternion.copy(this.bodyQInv).multiply(this.deckQ).normalize();
    board.position.copy(this.deckP).sub(this.bodyP).applyQuaternion(this.bodyQInv);
    board.scale.set(1, 1, 1);
  }

  /** The whole of a limb, in the body's space. */
  private length(limb: Limb): number { return limb.mid.position.length() + limb.end.position.length(); }

  /**
   * Where a hand or foot is going: from its place on the wall behind, through
   * the leap's line, to its place on the wall ahead. Each is read from the
   * joint it hangs on as that now stands, so a mark on a wall is met exactly.
   */
  private reachFor(slot: number, limb: Limb, from: Link | null, to: Link | null, leap: LeapShape | null, line: Bearing,
    gone: (part: Part) => number, come: (part: Part) => number, out: Reached): Reached {
    const arm = slot >= 2;
    const root = out.root;
    this.place(limb.root, root, Q[11]);
    const get = (link: Link, card: PlantShape | LeapShape, bearing: Bearing, reach: Reach) => {
      const pair = limb.left === link.at.left ? card.lead : card.trail;
      if (arm) this.handTo(limb, pair.hand, bearing, link, root, reach); else this.footTo(limb, pair.foot, bearing, root, reach);
      reach.hinge.crossVectors(reach.to, reach.pole);
      if (reach.hinge.lengthSq() < .02 * reach.to.lengthSq()) reach.hinge.crossVectors(reach.to, MID.set(0, 0, arm ? -1 : 1));
      reach.hinge.normalize();
      return reach;
    };
    const part = (link: Link): Part => `${limb.left === link.at.left ? 'lead' : 'trail'}${arm ? 'Arm' : 'Leg'}` as Part;
    const { reach } = out, { via, bend } = this.ways(limb, arm);
    out.hold = 0; out.deck = false; out.wall = false; out.steps = 0; out.on = false;
    if (from && leap) {
      const g = gone(part(from)), a = get(from, from.plant, from.at, out.parts[0]), b = get(from, leap, line, out.parts[1]);
      if (arm && a.wall && this.palms[slot - 2].wall) copyReach(a, this.palms[slot - 2]);
      copyReach(reach, a);
      if (a.held) { out.hold = 1 - g; out.wall ||= g < 1; }
      if (g > 0) this.rolls[slot][0] = swing(reach, b, g, via, bend, this.rolls[slot][0]);
      reach.open += (b.open - reach.open) * g; reach.grip += (b.grip - reach.grip) * g;
      out.weights[0] = g; out.steps = 2;
      if (b.held) out.hold = Math.max(out.hold, g);
      if (g >= 1) { reach.mark.copy(b.mark); reach.contact.copy(b.contact); reach.turn.copy(b.turn); }
      out.deck = a.onDeck && g < 1 || b.onDeck && g > 0;
      out.on = g <= 0 ? a.held : g >= 1 && b.held;
    }
    if (to) {
      const c = come(part(to)), b = get(to, to.plant, to.at, out.parts[2]);
      if (arm && to.touched) copyReach(this.palms[slot - 2], b);
      if (!from || !leap) {
        copyReach(reach, b); out.steps = 0; out.hold = b.held ? 1 : 0; out.wall = b.held; out.deck = b.onDeck; out.on = b.held;
      } else {
        if (c > 0) this.rolls[slot][1] = swing(reach, b, c, via, bend, this.rolls[slot][1]);
        reach.open += (b.open - reach.open) * c; reach.grip += (b.grip - reach.grip) * c;
        out.weights[1] = c; out.steps = 3;
        out.hold = Math.max(out.hold * (1 - c), b.held ? c : 0);
        if (c > 0) out.on = c >= 1 && b.held;
        if (c >= 1) { reach.mark.copy(b.mark); reach.contact.copy(b.contact); reach.turn.copy(b.turn); out.wall = b.held; }
        out.deck = out.deck && c < 1 || b.onDeck && c > 0;
      }
    }
    return out;
  }

  /** Which way round a limb goes when it has to cross him: arms in front and legs underneath; and which way its joint
   * goes when it has to turn right over: a knee by the front of him, an elbow by his side. */
  private ways(limb: Limb, arm: boolean): { via: THREE.Vector3; bend: THREE.Vector3 } {
    const side = limb.left ? 1 : -1;
    VIA.set(.3 * side, arm ? -.35 : -.9, arm ? .9 : .4).normalize();
    BEND.set((arm ? .6 : .2) * side, arm ? -.7 : .2, arm ? -.3 : 1);
    return WAYS;
  }

  private handTo(limb: Limb, hand: HandPlace, bearing: Bearing, link: Link, root: THREE.Vector3, reach: Reach): void {
    const elbow = hand.elbow ?? [-.2, -.6, -.2];
    this.lineInBody(bearing.way(reach.pole, elbow));
    reach.onDeck = false; reach.held = true; reach.bend = -.12; reach.grip = 0; reach.open = 1; reach.wall = 'wall' in hand;
    if ('way' in hand) {
      reach.held = false;
      this.lineInBody(bearing.way(reach.to, hand.way)).multiplyScalar(this.length(limb) * Math.min(1.02, hand.reach ?? 1) * .985);
      return;
    }
    if ('wall' in hand) {
      // Fingers up the wall and turned a little away from him, the wrist off it by what the cuff is thicker than the palm.
      bearing.mark(reach.mark, hand.wall[0], hand.wall[1], .012);
      const splay = hand.fingers ?? (hand.wall[1] < 0 ? -.35 : .35), up = Math.cos(splay), along = Math.sin(splay);
      const back = this.faceInBody(bearing.way(V[14], [1, WRIST_OFF * up, WRIST_OFF * along]));
      this.flatOn(reach.turn, back, this.lineInBody(bearing.way(V[13], [0, up, along])));
    } else {
      // Round the edge from outside it, fingers under.
      const [side, toLead] = hand.rail, toe = this.noseLeft ? -1 : 1, lead = this.noseTrails(link) ? -1 : 1;
      reach.mark.set(side * toe * .172, .15, toLead * lead * .42).applyQuaternion(this.deckQ).add(this.deckP);
      const edge = this.faceInBody(V[14].set(side * toe, .35, 0).applyQuaternion(this.deckQ));
      this.flatOn(reach.turn, edge, this.lineInBody(V[13].set(-side * toe * .3, -1, 0).applyQuaternion(this.deckQ)));
      reach.open = 0; reach.grip = 1;
    }
    reach.contact.copy('wall' in hand ? PALM : FINGER_ROOTS);
    if (limb.socket) reach.turn.multiply(this.under(limb.socket, limb.end, reach.contact).invert()).normalize();
    this.onMark(reach, limb, root);
  }

  private footTo(limb: Limb, foot: FootPlace, bearing: Bearing, root: THREE.Vector3, reach: Reach): void {
    this.lineInBody(bearing.way(reach.pole, foot.knee ?? [.6, .3, .7]));
    reach.onDeck = false; reach.held = true; reach.bend = 0; reach.open = 0; reach.grip = 0;
    if ('way' in foot) {
      reach.held = false; reach.bend = foot.point ?? .5;
      this.lineInBody(bearing.way(reach.to, foot.way)).multiplyScalar(this.length(limb) * Math.min(1.02, foot.reach ?? 1) * .99);
      return;
    }
    let lift = 0;
    if ('wall' in foot) {
      lift = foot.heel ?? .14;
      // (stood up on its end, the round of the toe comes to the wall past that)
      bearing.mark(reach.mark, foot.wall[0], foot.wall[1], .012 + .022 * smooth((lift - .35) / .4));
      const toes = foot.toes ?? (foot.wall[1] >= 0 ? .5 : -.45);
      this.soleOn(reach.turn, this.faceInBody(V[14].copy(bearing.out)), this.lineInBody(bearing.way(V[13], [0, Math.cos(toes), Math.sin(toes)])));
    } else {
      reach.onDeck = true;
      const toe = this.noseLeft ? -1 : 1, front = limb.left === this.noseLeft ? 1 : -1;
      reach.mark.set(toe * .03, .184, front * .275).applyQuaternion(this.deckQ).add(this.deckP);
      this.soleOn(reach.turn, this.faceInBody(V[14].set(0, 1, 0).applyQuaternion(this.deckQ)),
        this.lineInBody(V[13].set(toe, 0, front * .16).applyQuaternion(this.deckQ)));
    }
    // Flat, it is held by the ball of the foot; with the heel well off, by the end of the shoe.
    reach.contact.set(0, 0, 0);
    if (limb.socket) this.under(limb.socket, limb.end, reach.contact);
    if (lift > 0) {
      if (limb.tip) reach.contact.z += (limb.tip.position.z * limb.end.scale.z - reach.contact.z) * smooth(lift / .5) * .9;
      reach.turn.multiply(TURN.setFromAxisAngle(X.set(1, 0, 0), lift));
    }
    this.onMark(reach, limb, root);
  }

  /** The end joint's place that puts its contact on the mark, from the limb's root. */
  private onMark(reach: Reach, limb: Limb, root: THREE.Vector3): void {
    reach.to.copy(reach.mark);
    this.inBody(reach.to).sub(V[15].copy(reach.contact).applyQuaternion(reach.turn)).sub(root);
    // A mark out of reach is reached for.
    const most = this.length(limb) * .999, far = reach.to.length();
    if (far > most && !reach.onDeck) reach.to.multiplyScalar(most / far);
  }

  /** A point of a socket's own frame as it stands under a joint, in that joint's turn and the body's lengths; the
   * socket's turn there comes back. */
  private under(socket: THREE.Object3D, joint: THREE.Object3D, out: THREE.Vector3): THREE.Quaternion {
    const turn = Q[17].identity();
    for (let n: THREE.Object3D | null = socket; n && n !== joint; n = n.parent) {
      out.multiply(n.scale).applyQuaternion(n.quaternion).add(n.position);
      turn.premultiply(n.quaternion);
    }
    out.multiply(joint.scale);
    return turn;
  }

  private flatOn(target: THREE.Quaternion, back: THREE.Vector3, fingers: THREE.Vector3): void {
    look(target, back, V[15].copy(fingers).negate());
  }
  private soleOn(target: THREE.Quaternion, normal: THREE.Vector3, toes: THREE.Vector3): void { stand(target, normal, toes); }

  /**
   * Two bones to a point: how the upper one stands and how far the joint is
   * bent, in the body's space. `fold` 1 bends it as a knee, -1 as an elbow.
   * The turn of the lower bone comes back.
   */
  private solve(limb: Limb, reach: THREE.Vector3, hinge: THREE.Vector3, fold: 1 | -1, upper: THREE.Quaternion, folded: THREE.Quaternion, low: THREE.Quaternion): THREE.Quaternion {
    const a = limb.mid.position.length(), b = limb.end.position.length();
    const line = V[12].copy(reach), far = THREE.MathUtils.clamp(line.length(), Math.abs(a - b) + 1e-3, (a + b) * .9995);
    line.normalize();
    const side = V[13].crossVectors(hinge, line).normalize();
    const along = (far * far + a * a - b * b) / (2 * far * a), high = Math.sqrt(Math.max(0, 1 - along * along));
    // Upright on its own axes: the bone runs down -Y, a knee folds forward of it and an elbow behind.
    const bone = V[14].copy(line).multiplyScalar(-along).addScaledVector(side, -high);
    const front = V[16].copy(side).multiplyScalar(along * fold).addScaledVector(line, -high * fold);
    stand(upper, bone, front);
    const bent = Math.PI - Math.acos(THREE.MathUtils.clamp((a * a + b * b - far * far) / (2 * a * b), -1, 1));
    return low.copy(upper).multiply(folded.setFromAxisAngle(X.set(1, 0, 0), bent * fold));
  }

  /** Put a limb where its reach has it, or `weight` of the way there from where the game has it. */
  private pose(slot: number, limb: Limb, got: Reached, weight: number, fold: 1 | -1): void {
    const ways = this.twists[slot], rolls = this.rolls[slot];
    if (weight <= 0 || weight >= 1) { rolls[2] = Number.NaN; ways[2].begun = false; }
    if (weight <= 0) return;
    const { root, mid, end } = limb, reach = got.reach;
    // What the end does on each card, set on the limb as that card has it: turned to lie on something, or in line.
    const sits = (part: Reach, into: THREE.Quaternion) => part.held
      ? this.solve(limb, part.to, part.hinge, fold, Q[12], Q[13], into).invert().multiply(part.turn)
      : into.setFromAxisAngle(X.set(1, 0, 0), part.bend);
    const last = Q[15];
    if (got.steps === 0) sits(got.parts[2], last);
    else {
      // (a sole or a palm stays flat to the wall until it is clear of it, and is turned to the next well before it gets there)
      twist(sits(got.parts[0], last), sits(got.parts[1], Q[16]), got.weights[0] ** 2, ways[0]);
      if (got.steps === 3) twist(last, sits(got.parts[2], Q[16]), drive(got.weights[1]), ways[1]);
    }
    if (limb.clavicle && fold < 0) this.shrug(limb, reach.to, weight);
    this.place(root.parent!, V[11], Q[11]);
    const to = V[15].copy(reach.to), joint = V[7];
    this.place(root, joint, Q[1]);
    // (the shrug has moved the shoulder: a hand on something is reached from where it is now)
    if (fold < 0) to.add(V[14].copy(got.root).sub(joint).multiplyScalar(got.hold));
    const turn = Q[12], folded = Q[13], low = this.solve(limb, to, reach.hinge, fold, turn, folded, Q[14]);
    // (and turns with it)
    if (fold < 0 && got.hold > 0) {
      const mark = got.steps === 0 || got.weights[1] >= 1 && got.steps === 3 ? got.parts[2] : got.weights[0] <= 0 ? got.parts[0] : null;
      if (mark?.held) last.copy(low).invert().multiply(mark.turn);
    }
    const lies = Q[0].copy(low).multiply(last);
    if (this.drawBack(limb, joint, to, lies, fold)) last.copy(this.solve(limb, to, reach.hinge, fold, turn, folded, low)).invert().multiply(lies);
    const above = Q[11].invert();
    if (weight >= 1) {
      root.quaternion.copy(above).multiply(turn).normalize(); mid.quaternion.copy(folded); end.quaternion.copy(last).normalize();
    } else {
      // As the game has it, on the trunk as that now stands; and what two plain bones to the same point leave out of it.
      const { via, bend } = this.ways(limb, fold < 0);
      UNDER.hinge.set(-fold, 0, 0).applyQuaternion(Q[1]);
      this.place(end, UNDER.to, Q[0]);
      UNDER.to.sub(joint);
      this.solve(limb, UNDER.to, UNDER.hinge, fold, turn, folded, low);
      const offRoot = Q[1].copy(turn).invert().multiply(Q[0].copy(above).invert()).multiply(root.quaternion).normalize();
      const offMid = Q[0].copy(folded).invert().multiply(mid.quaternion).normalize();
      MINE.to.copy(to); MINE.hinge.copy(reach.hinge);
      rolls[2] = swing(UNDER, MINE, weight, via, bend, rolls[2]);
      twist(end.quaternion, last.normalize(), weight, ways[2]).normalize();
      offRoot.slerp(IDENTITY, weight); offMid.slerp(IDENTITY, weight);
      // (he may well have come at the wall with a hand or a foot in it; and the fall he is handed back to may have one there)
      const back = 1 - this.clear * (1 - smooth(this.caught));
      for (let pass = 0; pass < 4; pass++) {
        this.solve(limb, UNDER.to, UNDER.hinge, fold, turn, folded, low);
        root.quaternion.copy(above).multiply(turn).multiply(offRoot).normalize();
        mid.quaternion.copy(folded).multiply(offMid).normalize();
        this.place(end, END_AT, END_TURN);
        let done = true;
        for (const link of [this.from, this.to]) {
          if (!link || !this.near(link)) continue;
          const deep = this.sunk(limb, END_AT, END_TURN, fold, link);
          if (pass === 0) link.sunk = deep * back;
          if (deep - link.sunk > 1e-3) { this.outward(UNDER.to, link, deep - link.sunk); done = false; }
        }
        if (done) break;
      }
    }
    limb.tip?.quaternion.slerp(IDENTITY, weight);
  }

  /** Toes and fingers stay out of the wall he is coming to and the one he has just left: the limb is drawn back off it by
   * what they would go in. */
  private drawBack(limb: Limb, joint: THREE.Vector3, to: THREE.Vector3, turn: THREE.Quaternion, fold: 1 | -1): boolean {
    let moved = false;
    for (const link of [this.from, this.to]) {
      if (!link || !this.near(link)) continue;
      const most = this.length(limb) * .9995, far = to.length();
      if (far > most) to.multiplyScalar(most / far);
      const deep = this.sunk(limb, END_AT.copy(joint).add(to), turn, fold, link) * this.clear;
      if (deep <= 1e-3) continue;
      this.outward(to, link, deep);
      moved = true;
    }
    return moved;
  }

  /** The wall he is coming to, or the one he has only just left. */
  private near(link: Link): boolean { return link !== this.from || link.flight <= .2; }

  /** How deep a shoe or a hand (its palm and finger ends) is in a wall, with the end joint `at` there in the body's
   * space; metres. */
  private sunk(limb: Limb, at: THREE.Vector3, turn: THREE.Quaternion, fold: 1 | -1, link: Link): number {
    const { out, foot } = link.wall;
    let deep = 0;
    const touch = (skin: THREE.Vector3, room: number) => {
      deep = Math.max(deep, room - this.outOfBody(skin.applyQuaternion(turn).add(at)).sub(foot).dot(out));
    };
    if (fold > 0) for (const point of SOLE_EDGE) touch(POINT.fromArray(point).multiply(limb.end.scale), -SOLE_PRESS);
    else if (limb.socket) for (const point of [PALM, FINGER_ENDS]) { this.under(limb.socket, limb.end, POINT.copy(point)); touch(POINT, .006); }
    return deep;
  }

  /** Move a point of the body's space off a wall. */
  private outward(point: THREE.Vector3, link: Link, by: number): void {
    point.add(POINT.copy(link.wall.out).multiplyScalar(by).applyQuaternion(this.bodyQInv).divide(this.bodyS));
  }

  /** The collarbone goes with the arm: up beside the head, forward across the chest. */
  private shrug(limb: Limb, reach: THREE.Vector3, weight: number): void {
    const clavicle = limb.clavicle!;
    this.place(clavicle.parent!, V[12], Q[12]);
    const way = V[13].copy(reach).normalize().applyQuaternion(Q[12].invert()), side = limb.left ? 1 : -1;
    Q[13].setFromAxisAngle(Z.set(0, 0, 1), side * .4 * smooth((way.y + .25) / 1.2));
    Q[14].setFromAxisAngle(Y.set(0, 1, 0), -side * .3 * THREE.MathUtils.clamp(way.z, -.5, 1));
    clavicle.quaternion.slerp(Q[14].multiply(Q[13]), weight);
  }

  /** How far a held hand or foot has ended off its mark, metres. */
  private miss(limb: Limb, reach: Reach): number {
    this.place(limb.end, V[12], Q[12]);
    return this.outOfBody(V[12].add(V[13].copy(reach.contact).applyQuaternion(Q[12]))).distanceTo(reach.mark);
  }
}

/** The skin of the palm, and of the roots of the fingers, from the glove's grip socket (which sits in the back of the hand). */
const PALM = new THREE.Vector3(0, .02, -.104), FINGER_ROOTS = new THREE.Vector3(0, -.005, -.098), FINGER_ENDS = new THREE.Vector3(0, -.115, -.06);

/** The outline of the deck, one corner of it, and its wheels: metres from its middle. */
const DECK_EDGE: readonly WallVec[] = [[0, .171, .733], [0, .189, .73], [.07, .167, .7], [.07, .191, .7], [.125, .16, .6], [.125, .188, .6], [.176, .151, .5], [.176, .201, .5]];
const WHEEL = { x: .187, y: .053, z: .476, r: .052 } as const;
/** How far the back of a hand on a wall leans up it (a slope). */
const WRIST_OFF = .26;
/** The outline of a shoe's sole, in its joint's own space... */
const SOLE_EDGE: readonly WallVec[] = [[0, -.013, .201], [0, -.036, .198], [.045, -.036, .18], [-.045, -.036, .18], [.038, -.049, .135], [-.038, -.049, .135],
  [.072, -.026, .08], [-.072, -.026, .08], [.064, -.038, 0], [-.064, -.038, 0], [0, -.039, -.066], [0, -.013, -.071]];
/** ...and how far that presses into a wall: what it does flat on it with the heel a little up. */
const SOLE_PRESS = .012;
/** How far the middle of his skull stays off a wall, */
const HEAD_ROOM = .42;
/** which is this far over the joint it turns on. */
const SKULL = new THREE.Vector3(0, .16, .02);

/** One limb's reach for the step: where it goes, how firmly it is held there, and the cards it came from. */
interface Reached {
  readonly reach: Reach; readonly parts: readonly Reach[]; readonly weights: number[];
  /** The joint they were read from. */
  readonly root: THREE.Vector3;
  /** How many cards: 0 = the wall ahead alone, 2 = wall and leap, 3 = and the next wall. */
  steps: number;
  hold: number; deck: boolean; wall: boolean;
  /** It is on its mark and nowhere else: how far it is off that can be measured. */
  on: boolean;
}
const REACH: Reached[] = Array.from({ length: 4 }, () => ({ reach: new Reach(), parts: [new Reach(), new Reach(), new Reach()],
  weights: [0, 0], root: new THREE.Vector3(), steps: 0, hold: 0, deck: false, wall: false, on: false }));
const UNDER = new Reach(), MINE = new Reach();
const VIA = new THREE.Vector3(), BEND = new THREE.Vector3(), WAYS = { via: VIA, bend: BEND };
const POINT = new THREE.Vector3(), END_AT = new THREE.Vector3(), END_TURN = new THREE.Quaternion();
const V = Array.from({ length: 18 }, () => new THREE.Vector3());
const Q = Array.from({ length: 18 }, () => new THREE.Quaternion());
const DECK_AT = new THREE.Vector3();

function copyReach(to: Reach, from: Reach): void {
  to.to.copy(from.to); to.pole.copy(from.pole); to.hinge.copy(from.hinge); to.turn.copy(from.turn); to.mark.copy(from.mark); to.contact.copy(from.contact);
  to.held = from.held; to.wall = from.wall; to.bend = from.bend; to.open = from.open; to.grip = from.grip; to.onDeck = from.onDeck;
}
/** The first thing under a joint whose name begins so. (A glove is named for its mirrored side: found by parentage.) */
function beneath(joint: THREE.Object3D, name: string): THREE.Object3D | null {
  let found: THREE.Object3D | null = null;
  joint.traverse(node => { if (!found && node.name.startsWith(name)) found = node; });
  return found;
}
function relativeInto(target: THREE.Quaternion, node: THREE.Object3D): THREE.Quaternion {
  target.identity();
  for (let n: THREE.Object3D | null = node; n; n = n.parent) target.premultiply(n.quaternion);
  return target.normalize();
}
function remember(list: string[], name: string): void { list.push(name); if (list.length > 14) list.shift(); }
