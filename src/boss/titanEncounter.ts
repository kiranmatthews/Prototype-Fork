import * as THREE from 'three';
import type { WipeoutCause } from '../character/wipeoutPolicy';
import type { Checkpoint, CustomLevelData, Level } from '../level';
import { TITAN_DECK_Y, TITAN_END_X, TITAN_LIP_X, TITAN_STAGE } from '../levels/caldera-vert';
import { colossusVoice as voice } from './calderaVoice';
import type { BossEncounter, EncounterRider, EncounterShot } from './encounter';
import { TitanArena, type TitanMark } from './titanArena';
import { DIGITS, HAND_SHAPES, SIDES, TitanRig, copyHandShape, createHandShape, type HandShape, type Side } from './titanRig';
import { StageFrame, placeOnStage, type StagePose, type Vec2 } from './titanStage';

// THE TITAN OF THE CALDERA: a side-on boss fight on one halfpipe stage.
//
// The stage is the level (src/levels/caldera-vert.ts) and never moves in its own space. This file
// moves the WORLD round it (StageFrame): the titan, the caldera and the lens. Whatever that motion
// would do to a rider is handed to the rider as a pull (EncounterRider.frame) or a throw (launch),
// measured from the stage's own motion, so every round's stage behaves the way it is drawn.
//
// Round 1, THE SEE-SAW. The stage rocks on a pillar. He hammers the deck you are on: the far end
// kicks up and throws whoever stands on it into the air. After each slam he leans in to look for
// you; air (or be thrown) into his face. Now and then an open hand sweeps the decks.
// Round 2, THE GRIP. He tears the stage off the pillar and holds it by its west end. It sways and
// tilts on slick decks; the free east end drops into the abyss. His other hand pokes, flicks and
// grabs. A grab that misses leaves his hand flat on the deck: stomp the gem on its back.
// Round 3, THE TOSS. He holds the stage by both ends and throws it up and catches it. In the air
// the stage is light: airs float, and at the top his eyes are within reach. Between tosses he bites
// at a lip and claps the deck ends.
//
// Every blow is announced on the stage first (titanArena marks); every hand that strikes is pinned
// to where the rules say it lands; the colliders a rider stands on are the hands themselves.

const DECK = TITAN_DECK_Y, LIP = TITAN_LIP_X, END = TITAN_END_X;
const FLAT = TITAN_STAGE.flatHalf, WALL = TITAN_STAGE.wall;
const SIZE = 2.5;
/** Where the titan stands (his pelvis), in the world. */
const HOME = new THREE.Vector3(0, -6, -17);
/** Gravity a grounded and a flying rider is held by (the tilt of the stage leans it). */
const G_GROUND = 45, G_AIR = 33;
/** How fast the stage must pull a deck out from under a rider before he leaves it (m/s). */
const LIFT_SPEED = 1.5;
/** A free air (off a deck, out of a hang) is carried as the deck under it moves, not as a point its own
 * height over the pivot (19 m up, a quarter radian of sway is 4.7 m sideways), and keeps this much of the
 * tilt's sideways pull: enough to be felt, not enough to turn a pop-out back into the pipe. */
const AIR_REF_Y = DECK + 1.5, AIR_SIDE = .25;
const PSEUDO_LIMIT = 2600;
const MAX_HEALTH = 9;
const ROUND_HEALTH = [9, 6, 3] as const;
// Round 1: the see-saw.
const SEESAW_PIVOT: Vec2 = { x: 0, y: -TITAN_STAGE.keel };
// The kick is sudden and stops hard; the return is slow and never overshoots: a rider high over a stage
// that turns under him is carried sideways by every degree it turns (19 m up, 14 degrees is 4.7 m).
const SEESAW_STOP = .25, SEESAW_W = 1.9, SEESAW_ZETA = 1, SEESAW_KICK = 2.05;
const HAMMER_X = 11.4;
/** A fist's blow is for a deck: the pipe beside it, and a vert air over its coping, are clear of it. */
const DECK_CLEAR = LIP + .6, OVER_DECK = DECK + .35;
/** The back of a flat hand (half its width), and the gap it keeps from the lip. */
const FLAT_HALF = 2.4, FLAT_LIP = 1;
const PLANTED = 1.35;
/** A blow into the pipe fills it to just inside its copings and this high: a vert air over a coping is clear. */
const PIPE_CLEAR = LIP - .7, PIPE_TOP = DECK + 3;
/** The see-saw's pillar gives under a blow into the pipe and springs the stage back up (Hz, damping). */
const BOUNCE_HZ = 1.45, BOUNCE_ZETA = .32, BOUNCE_KICK = 7.5;
// Round 2: the grip.
const GRIP_POINT: Vec2 = { x: -END - .75, y: .75 };
const GRIP_LIFT = 4.5;
// Round 3: the toss.
const HOLD_POINT: Vec2 = { x: 0, y: .75 };
const HOLD_LIFT = 2.7;
const TOSS_SPEED = 16, TOSS_GRAVITY = 22;

const HINTS = {
  fist: 'Get clear of his fist!',
  face: 'Air into his eye!',
  jump: 'Jump into his eye!',
  pipe: 'Out of the pipe!',
  slick: 'Slick deck! Mind the tilt!',
  finger: 'Dodge his finger!',
  grab: 'Dodge his grab!',
  stomp: 'Stomp his hand!',
  flick: 'Clear the deck end!',
  toss: 'Ride the toss!',
  clap: 'Stay inside the lips!',
} as const;

/** The pipe's surface height under level x. */
export function titanSurfaceY(x: number): number {
  const a = Math.abs(x);
  if (a <= FLAT) return 0;
  if (a < LIP) { const d = a - FLAT; return WALL - Math.sqrt(Math.max(0, WALL * WALL - d * d)); }
  return DECK;
}

const clamp = THREE.MathUtils.clamp;
const smooth = (t: number): number => { const u = clamp(t, 0, 1); return u * u * (3 - 2 * u); };
const smoother = (t: number): number => { const u = clamp(t, 0, 1); return u * u * u * (u * (u * 6 - 15) + 10); };
const sideSign = (side: Side): number => (side === 'l' ? 1 : -1);

interface Box2 { x0: number; x1: number; y0: number; y1: number; }
interface Hazard { box: Box2; cause: WipeoutCause; }

type MoveKind = 'intro' | 'ready' | 'idle' | 'hammer' | 'punch' | 'tear' | 'poke' | 'flick' | 'grab' | 'shift'
  | 'toss' | 'bite' | 'defeat';

interface Move {
  kind: MoveKind;
  t: number;
  last: number;
  /** Seconds of windup (or of the move's main beat). */
  windup: number;
  side: Side;
  /** -1 west, +1 east. */
  s: number;
  /** A level x the move aims at, and where it locked. */
  x: number;
  /** A second blow follows (a double hammer), or a toss that claps. */
  extra: boolean;
  /** Which beat of the move has been reached (for one-shot events). */
  beat: number;
  /** When the move's last beat began (a grab's hand lifting away), in move time. */
  since: number;
}

/** What one hand is told to do this step, before it is carried into the world. */
interface HandIntent {
  stage: boolean;
  at: THREE.Vector3;
  aim: THREE.Vector3;
  dorsal: THREE.Vector3;
  shape: HandShape;
  follow: number;
  damping: number;
  fingerFollow: number;
  pin: boolean;
}

/** A box cut to the deck on side `s` (+1 east, -1 west), above its surface. */
function onDeck(b: Box2, s: number): Box2 {
  return s > 0
    ? { x0: Math.max(b.x0, DECK_CLEAR), x1: b.x1, y0: Math.max(b.y0, OVER_DECK), y1: b.y1 }
    : { x0: b.x0, x1: Math.min(b.x1, -DECK_CLEAR), y0: Math.max(b.y0, OVER_DECK), y1: b.y1 };
}

/** One of his hands as ground: an invisible box the rider stands on and is carried by. */
class Solid {
  readonly mesh: THREE.Mesh;
  active = false;
  readonly box: Box2 = { x0: 0, x1: 0, y0: 0, y1: 0 };
  private readonly prev = new THREE.Vector3();
  private readonly cur = new THREE.Vector3();
  private fresh = true;

  constructor(name: string, geometry: THREE.BufferGeometry, material: THREE.Material) {
    this.mesh = new THREE.Mesh(geometry, material);
    this.mesh.name = name;
    this.mesh.userData = { solidSides: true, solidDynamic: true, smoothCollision: true, vert: false, edgeGrinding: false,
      ledgeGrab: false, titanPart: name, authoredGround: true };
    this.mesh.matrixAutoUpdate = true;
    this.park();
  }

  place(box: Box2): void {
    this.box.x0 = box.x0; this.box.x1 = box.x1; this.box.y0 = box.y0; this.box.y1 = box.y1;
    const cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2;
    this.mesh.position.set(cx, cy, 0);
    this.mesh.scale.set(Math.max(.2, box.x1 - box.x0), Math.max(.2, box.y1 - box.y0), 6);
    this.mesh.updateMatrixWorld(true);
    this.prev.copy(this.cur);
    this.cur.set(cx, box.y1, 0);
    if (!this.active || this.fresh) this.prev.copy(this.cur);
    this.active = true; this.fresh = false;
  }

  park(): void {
    this.active = false; this.fresh = true;
    this.mesh.position.set(0, -600, 0);
    this.mesh.scale.set(1, 1, 1);
    this.mesh.updateMatrixWorld(true);
  }

  delta(out: THREE.Vector3): THREE.Vector3 { return out.copy(this.cur).sub(this.prev); }
}

const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _u = new THREE.Vector3();
const _p2: Vec2 = { x: 0, y: 0 }, _q2: Vec2 = { x: 0, y: 0 };
const _carry = new THREE.Vector3();
const _lensRider = new THREE.Vector3(), _lensTarget = new THREE.Vector3();
/** The screen shape the simulation frames for when it carries his eyes onto the play plane (any 16:9 or
 * wider screen frames the same; a narrower one stands the lens back a little, and the eye moves by cm). */
const SIM_ASPECT = 16 / 9;

export class TitanEncounter implements BossEncounter {
  readonly maxHealth = MAX_HEALTH;
  health = MAX_HEALTH;
  vulnerable = false;
  hint: string | null = null;
  defeated = false;
  canFinish = false;
  shake = 0;

  private readonly level: Level;
  private readonly frame = new StageFrame();
  private readonly world = new THREE.Group();
  private readonly rig: TitanRig;
  private readonly arena: TitanArena;
  private readonly checkpoints: Checkpoint[];
  private readonly stageMeshes: THREE.Mesh[] = [];
  private readonly solids: Record<'fistL' | 'fistR' | 'flat' | 'holdW' | 'holdE', Solid>;
  private readonly solidList: Solid[];
  private readonly solidMaterial = new THREE.MeshBasicMaterial({ visible: false });
  private readonly solidGeometry = new THREE.BoxGeometry(1, 1, 1);

  private round = 1;
  private time = 0;
  private move: Move = TitanEncounter.blankMove('intro');
  private pattern = 0;
  private hitStop = 0;
  private cut = true;
  private slick = false;
  private firstHammer = true;
  private firstPunch = true;
  private roundOver = false;
  private riderDead = false;
  private viewport = 720;
  /** The lens's eye as the simulation sees it (see measureFace). */
  private readonly eye = new THREE.Vector3(0, 12, 90);
  private bankDue = true;
  private lastPresent = 0;

  // The rider, as last seen.
  private readonly riderPos = new THREE.Vector3();
  private readonly riderPrev = new THREE.Vector3();
  private readonly riderVel = new THREE.Vector3();
  private riderFresh = true;
  private riderSupported = false;
  private lift = 0;
  /** Seconds the rider has spent on the east deck's free end (round 2). */
  private loiter = 0;

  // Round 1: the see-saw.
  private rho = 0;
  private rhoRate = 0;
  /** The pillar's give under a blow into the pipe (m, below rest), and its rate. */
  private bounce = 0;
  private bounceRate = 0;
  /** A fist holds the stage down at a stop (+1 east end up, -1 west end up), or 0. */
  private pressing = 0;
  // Round 2: the grip's sway.
  private swayT = 0;
  private swayGain = 0;
  /** The sway's phase and amplitude are carried, not recomputed: a stomp that quickens and widens it must
   * not jump the free end (28 m from his grip) to where the new sway would have had it. */
  private swayPhase = 0;
  private swayAmp = .1;
  private jolt = 0;
  private joltRate = 0;
  // Round 3: the toss.
  private tossY = 0;
  private tossRho = 0;
  /** How much of the hold's slow bob and roll is in the stage, 0..1: none while it is tossed. It is sprung
   * in and out (smooth in speed, too): begun mid-swing, a quarter metre in one step threw a rider resting on
   * the floor 4 m up. */
  private breath = 0;
  private breathRate = 0;
  // Transitions: the pose the stage leaves from, and how fast it was moving then.
  private readonly fromPose = { x: 0, y: 0, rho: 0 };
  private readonly fromRate = { x: 0, y: 0, rho: 0 };
  private stepDt = 1 / 60;

  // The face, and its windows.
  private readonly faceWant = new THREE.Vector3();
  private faceControl = 0;
  private faceLean = 0;
  private window = 0;
  private windowKind: 'face' | 'back' | null = null;
  private readonly faceLevel = new THREE.Vector3();
  private readonly faceWorld = new THREE.Vector3();
  private faceRadius = 4;
  private readonly offset = new THREE.Vector3();
  private readonly offsetRate = new THREE.Vector3();
  private readonly offsetWant = new THREE.Vector3();
  private jawWant = 0;
  /** A move that places his whole body itself (rising, sinking) sets this for the step. */
  private readonly bodyForce = new THREE.Vector3();
  private bodyForced = false;
  /** The toss's vertical speed, and the hands let go of the stage while it flies. */
  private tossRate = 0;
  private released = false;
  private readonly lookWant = new THREE.Vector3();
  private lookOn = 0;
  private pitchWant = 0;

  // Hands.
  private readonly intents: Record<Side, HandIntent>;
  private readonly idleShapes: Record<Side, HandShape>;
  /** Measured, in level space: each wrist, index fingertip and the box the hand fills. */
  private readonly wristL: Record<Side, THREE.Vector3> = { l: new THREE.Vector3(), r: new THREE.Vector3() };
  private readonly tipL: Record<Side, THREE.Vector3> = { l: new THREE.Vector3(), r: new THREE.Vector3() };
  private readonly handBox: Record<Side, Box2> = { l: { x0: 0, x1: 0, y0: 0, y1: 0 }, r: { x0: 0, x1: 0, y0: 0, y1: 0 } };
  /** Contact offsets (level): the lowest middle of a fist and the index tip, from the wrist. */
  private readonly knuckleOffset: Record<Side, THREE.Vector3> = { l: new THREE.Vector3(0, -8.4, 0), r: new THREE.Vector3(0, -8.4, 0) };
  private readonly pokeOffset: Record<Side, THREE.Vector3> = { l: new THREE.Vector3(0, -16, 0), r: new THREE.Vector3(0, -16, 0) };
  private readonly hazards: Hazard[] = [];
  private readonly marks: TitanMark[];
  /** A pointing hand's learned aim correction (level x), so its fingertip lands on its mark. */
  private readonly aimFix: Record<Side, THREE.Vector3> = { l: new THREE.Vector3(), r: new THREE.Vector3() };

  constructor(level: Level, root: THREE.Object3D, data: CustomLevelData | null) {
    this.level = level;
    this.world.name = 'Titan world';
    this.world.matrixAutoUpdate = false;
    this.rig = new TitanRig({ size: SIZE });
    this.rig.object.position.copy(HOME);
    this.arena = new TitanArena();
    this.world.add(this.arena.world, this.rig.object);
    root.add(this.world, this.arena.stage);
    this.marks = this.arena.marks;
    // His checkpoints are the round starts: invisible and untouchable, banked by the fight itself.
    this.checkpoints = level.checkpoints.slice(0, 2);
    // They are the rounds' starts, not crates: hidden from the first frame (the level's reveal is drawn before
    // its first step), and again when a crate sculpt still loading arrives and shows itself. (Their boxes stay
    // until the first step: the level reads them to settle its crate layout and spawn.)
    for (const cp of this.checkpoints) {
      const art = cp.art;
      if (!art) continue;
      const hide = (): void => { art.root.visible = false; };
      hide();
      void art.ready.then(hide, hide);
    }
    // The stage's own surfaces, made slick from the second round.
    const stage = new Set<number>();
    data?.components.forEach((c, i) => { if (c.t === 'vertramp' || (c.t === 'platform' && c.grp === 1)) stage.add(i); });
    for (const mesh of level.groundMeshes) if (stage.has(mesh.userData.editorIdx as number)) this.stageMeshes.push(mesh);
    const solid = (name: string): Solid => new Solid(`Titan ${name}`, this.solidGeometry, this.solidMaterial);
    this.solids = { fistL: solid('left fist'), fistR: solid('right fist'), flat: solid('flat hand'),
      holdW: solid('west end hold'), holdE: solid('east end hold') };
    this.solidList = Object.values(this.solids);
    level.addCollisionSurfaces(this.solidList.map(s => s.mesh), []);
    const intent = (): HandIntent => ({ stage: false, at: new THREE.Vector3(), aim: new THREE.Vector3(0, 0, 1),
      dorsal: new THREE.Vector3(0, 1, 0), shape: createHandShape(), follow: 2.2, damping: .55, fingerFollow: 3.2, pin: false });
    this.intents = { l: intent(), r: intent() };
    this.idleShapes = { l: createHandShape(), r: createHandShape() };
    this.reset(true);
  }

  private static blankMove(kind: MoveKind): Move {
    return { kind, t: 0, last: -1, windup: 0, side: 'l', s: 1, x: 0, extra: false, beat: 0, since: 0 };
  }

  // ---- what the game reads -------------------------------------------------------------------

  get phase(): number { return this.round; }
  get frameMatrix(): THREE.Matrix4 { return this.frame.matrix; }
  get frameInverse(): THREE.Matrix4 { return this.frame.inverse; }
  get frameQuaternion(): THREE.Quaternion { return this.frame.quaternion; }
  get checkpointStop(): number { return this.round - 1; }

  scaleTime(dt: number): number {
    if (this.hitStop <= 0) return dt;
    this.hitStop -= dt;
    return dt * .06;
  }

  present(alpha: number): void {
    this.frame.present(alpha);
    this.world.matrix.copy(this.frame.inverse);
    this.world.matrixWorldNeedsUpdate = true;
    const now = performance.now() / 1000;
    const dt = this.lastPresent > 0 ? Math.min(.1, Math.max(0, now - this.lastPresent)) : 0;
    this.lastPresent = now;
    this.arena.present(dt);
  }

  setViewport(height: number): void { this.viewport = height; }
  consumeCameraCut(): boolean { const cut = this.cut; this.cut = false; return cut; }

  shot(rider: THREE.Vector3, eye: THREE.Vector3, target: THREE.Vector3, aspect: number): EncounterShot {
    return this.solveShot(this.frame.drawnPose, rider, eye, target, aspect);
  }

  /** The shot on a pose of the stage, round the rider's world point. */
  private solveShot(pose: Readonly<StagePose>, rider: THREE.Vector3, eye: THREE.Vector3, target: THREE.Vector3, aspect: number): EncounterShot {
    placeOnStage(pose, 0, 3.5, _p2);
    // The whole stage and both his hands in frame on any screen, the rider never lost off the top. On a wide
    // screen his crown may leave the frame: framed whole, a rider a twentieth of the screen tall was too
    // small to read against him.
    const tall = this.round === 3 ? 36 : 31;
    const height = Math.max(tall, 46 / Math.max(.3, aspect));
    const fov = 24;
    const distance = height / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const cx = _p2.x + (rider.x - _p2.x) * .2;
    const above = clamp(rider.y - (_p2.y + 4), 0, 30);
    const cy = _p2.y + (this.round === 3 ? 8.5 : 7) + above * .3;
    target.set(cx, cy, 0);
    eye.set(cx, cy + distance * .05, distance);
    return { fov, response: 2.4 };
  }

  worldDirectionToLevel(direction: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    return this.frame.directionToLevel(direction, out);
  }

  carryDelta(mesh: THREE.Object3D, _at: THREE.Vector3): THREE.Vector3 | null {
    for (const solid of this.solidList) if (solid.mesh === mesh && solid.active) return solid.delta(_carry);
    return null;
  }

  // ---- lifecycle -----------------------------------------------------------------------------

  reset(hard: boolean): void {
    if (hard) {
      this.health = MAX_HEALTH; this.round = 1; this.defeated = false; this.canFinish = false; this.firstHammer = true; this.firstPunch = true;
    } else if (!this.defeated) {
      // Back to the start of the round the blows so far have reached (a round won but not yet begun counts).
      this.round = clamp(1 + Math.floor((MAX_HEALTH - this.health) / 3), 1, 3);
      this.health = ROUND_HEALTH[this.round - 1];
    }
    this.startRound(this.round, hard ? 'intro' : this.defeated ? 'defeat' : 'ready', true);
  }

  debugRound(round: number): void {
    const r = clamp(Math.round(round), 1, 3);
    this.defeated = false; this.canFinish = false;
    this.health = ROUND_HEALTH[r - 1];
    this.startRound(r, 'ready', true);
  }

  private startRound(round: number, opening: MoveKind, settle: boolean): void {
    this.round = round;
    this.roundOver = false;
    this.pattern = 0;
    this.arena.setRound(round);
    this.setSlick(round > 1);
    this.rho = 0; this.rhoRate = 0; this.pressing = 0; this.bounce = 0; this.bounceRate = 0; this.faceMode = 'lip';
    this.swayT = 0; this.swayGain = 0; this.swayPhase = 0; this.swayAmp = .1; this.jolt = 0; this.joltRate = 0;
    this.tossY = 0; this.tossRho = 0; this.tossRate = 0; this.breath = 0; this.breathRate = 0; this.released = false; this.secondFist = null;
    this.window = 0; this.windowKind = null; this.vulnerable = false;
    this.faceControl = 0; this.faceLean = 0; this.jawWant = 0; this.lookOn = 0; this.pitchWant = 0;
    this.loiter = 0; this.lift = 0; this.hint = null;
    this.rig.glow.palm.l = this.rig.glow.palm.r = 0;
    this.rig.glow.back.l = this.rig.glow.back.r = 0;
    this.rig.glow.eyes = .55;
    this.hazards.length = 0;
    for (const mark of this.marks) mark.hide();
    for (const solid of this.solidList) solid.park();
    this.bankDue = true;
    this.move = TitanEncounter.blankMove(opening);
    if (settle) {
      this.restPose(round, this.frame.pose);
      this.frame.settle();
      this.offset.set(0, opening === 'intro' ? -30 : 0, 0); this.offsetRate.set(0, 0, 0); this.offsetWant.copy(this.offset);
      this.rig.body.offset.copy(this.offset);
      this.rig.body.lean.set(0, 0, 0); this.rig.body.jaw = 0; this.rig.body.look = null;
      this.idleIntents(0);
      this.writeHands();
      this.rig.snap();
      this.rig.update(0);
      this.measureHands();
      this.cut = true;
      this.riderFresh = true;
    }
    if (opening === 'intro' || opening === 'ready') this.hint = round === 1 && this.firstHammer ? HINTS.fist : round === 2 ? HINTS.slick : null;
  }

  dispose(): void {
    this.setSlick(false);
    for (const solid of this.solidList) {
      solid.mesh.removeFromParent();
      const at = this.level.groundMeshes.indexOf(solid.mesh);
      if (at >= 0) this.level.groundMeshes.splice(at, 1);
    }
    this.solidGeometry.dispose(); this.solidMaterial.dispose();
    this.arena.dispose();
    this.rig.dispose();
    this.world.removeFromParent();
  }

  get diagnostics(): Record<string, unknown> {
    const pose = this.frame.committed;
    return {
      kind: 'titan', round: this.round, health: this.health, move: this.move.kind, moveT: +this.move.t.toFixed(2),
      windup: this.move.windup, target: +this.move.x.toFixed(2), vulnerable: this.vulnerable, window: this.windowKind,
      hint: this.hint, defeated: this.defeated, canFinish: this.canFinish,
      pose: { x: +pose.x.toFixed(3), y: +pose.y.toFixed(3), rho: +pose.rho.toFixed(4) },
      face: this.faceLevel.toArray().map(v => +v.toFixed(2)),
      hazards: this.hazards.map(h => ({ ...h.box, cause: h.cause })),
      solids: this.solidList.filter(s => s.active).map(s => ({ name: s.mesh.name, ...s.box })),
      slick: this.slick, lift: +this.lift.toFixed(2), pressing: this.pressing, viewport: this.viewport,
      faceSide: this.faceSide, faceMode: this.faceMode, windowLeft: +this.window.toFixed(2), side: this.move.s, extra: this.move.extra,
      rig: this.rig.diagnostics,
    };
  }

  // ---- the rider -----------------------------------------------------------------------------

  interact(dt: number, rider: EncounterRider): void {
    const p = rider.position;
    if (this.riderFresh) { this.riderPrev.copy(p); this.riderFresh = false; }
    this.riderVel.copy(p).sub(this.riderPrev).divideScalar(Math.max(1e-4, dt));
    this.riderPrev.copy(p);
    this.riderPos.copy(p);
    this.riderSupported = rider.supported;
    if (this.bankDue) {
      rider.bank(this.round === 1 ? null : this.checkpoints[this.round - 2] ?? null);
      this.bankDue = false;
    }
    if (!rider.alive) { this.riderDown(); return; }
    this.riderDead = false;
    this.applyFrame(dt, rider);
    if (rider.alive) this.applyHazards(rider);
    // (a blow kills on this step, and a dead rider is not stepped again until he stands back up)
    if (!rider.alive) { this.riderDown(); return; }
    this.applyHits(rider);
  }

  /** The rider is down: he laughs, once, and stops reading the deck under him. */
  private riderDown(): void {
    if (!this.riderDead && !this.defeated) voice.laugh();
    this.riderDead = true;
    this.lift = 0;
  }

  /** The stage's motion as the rider on it feels it. */
  private applyFrame(dt: number, rider: EncounterRider): void {
    const p = rider.position;
    if (rider.holding) { this.lift = 0; return; }
    const free = !rider.supported && !rider.vertAir;
    const pseudo = this.frame.pseudoAt(p.x, free ? Math.min(p.y + .9, AIR_REF_Y) : p.y + .9, dt, _p2);
    const ax = clamp(pseudo.x, -PSEUDO_LIMIT, PSEUDO_LIMIT), ay = clamp(pseudo.y, -PSEUDO_LIMIT, PSEUDO_LIMIT);
    const rho = this.frame.committed.rho, sin = Math.sin(rho), cos = Math.cos(rho);
    if (rider.supported) {
      const gx = -G_GROUND * sin, gy = G_GROUND * (1 - cos);
      const n = rider.groundNormal;
      if (n.y > .8) {
        const an = (ax + gx) * n.x + (ay + gy) * n.y;
        if (an > G_GROUND) this.lift += (an - G_GROUND) * dt;
        else this.lift = Math.max(0, this.lift - (G_GROUND - an) * dt);
        if (this.lift > LIFT_SPEED) {
          const speed = this.lift;
          this.lift = 0;
          rider.launch(speed);
          // What the throw had along the deck leaves with him.
          const tx = ax + gx - an * n.x, ty = ay + gy - an * n.y;
          rider.frame(tx, ty, dt);
          return;
        }
      } else this.lift = 0;
      rider.frame(ax + gx, ay + gy, dt);
      return;
    }
    this.lift = 0;
    rider.frame((ax - G_AIR * sin) * (free ? AIR_SIDE : 1), ay + G_AIR * (1 - cos), dt);
  }

  private applyHazards(rider: EncounterRider): void {
    if (!this.hazards.length || rider.guarded || this.defeated) return;
    const p = rider.position;
    const x0 = p.x - .5, x1 = p.x + .5, y0 = p.y + .05, y1 = p.y + (rider.onBoard ? 2.3 : 2.55);
    for (const hazard of this.hazards) {
      const b = hazard.box;
      if (x1 < b.x0 || x0 > b.x1 || y1 < b.y0 || y0 > b.y1) continue;
      _v.set((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, 0);
      rider.kill(hazard.cause, _v);
      this.hazards.length = 0;
      return;
    }
  }

  private applyHits(rider: EncounterRider): void {
    // (a won round takes no more hits until the next one starts)
    if (!this.vulnerable || !this.windowKind || this.roundOver || this.defeated) return;
    const p = rider.position;
    if (this.windowKind === 'face') {
      const cx = p.x, cy = p.y + 1.3;
      const d = Math.hypot(cx - this.faceLevel.x, cy - this.faceLevel.y);
      if (d > this.faceRadius + 1.1) return;
      // Struck, the eye throws him back toward the pipe (a vert air just falls away down its face).
      rider.rebound(-(Math.sign(p.x) || 1) * 6, 11);
      this.landHit('face');
      return;
    }
    // The gem on the back of a flat hand: stood on, or slammed onto.
    const flat = this.solids.flat;
    if (!flat.active) return;
    const on = rider.supported && rider.groundMesh === flat.mesh;
    const slammed = rider.slamming && p.x > flat.box.x0 - .8 && p.x < flat.box.x1 + .8 && p.y < flat.box.y1 + 1.2 && p.y > flat.box.y1 - .6;
    if (!on && !slammed) return;
    // The hand bucks him off, back toward the pipe: out, stomp, and home in one movement.
    rider.rebound(-(Math.sign(p.x) || 1) * 5.5, 15);
    this.landHit('back');
  }

  private landHit(kind: 'face' | 'back'): void {
    this.health = Math.max(0, this.health - 1);
    this.vulnerable = false;
    this.windowKind = null;
    this.window = 0;
    this.hitStop = .11;
    this.shake = Math.max(this.shake, .75);
    this.rig.flinch(kind === 'face' ? 1.2 : .8);
    this.rig.glow.flash = 1;
    if (kind === 'face') voice.eyeStrike(); else voice.grunt();
    this.hint = null;
    if (kind === 'back') {
      this.rig.glow.back.l = 0;
      this.rig.impact('l', 1);
      this.solids.flat.park();
      if (this.move.kind === 'grab') this.move.beat = 9; // the hand snatches itself away
      this.loiter = 0; // (the hand is what he was out on the deck for)
    }
    if (this.health <= 0) { this.defeat(); return; }
    if (this.health === ROUND_HEALTH[1] || this.health === ROUND_HEALTH[2]) this.roundOver = true;
  }

  private defeat(): void {
    this.defeated = true;
    this.roundOver = false;
    this.hazards.length = 0;
    for (const mark of this.marks) mark.hide();
    voice.howl(2.4);
    this.leaveFrom();
    if (this.move.kind !== 'toss') this.begin('defeat');
  }

  // ---- the fixed step ------------------------------------------------------------------------

  update(dt: number): void {
    this.time += dt;
    this.stepDt = dt;
    this.shake = Math.max(0, this.shake - dt * 1.5);
    this.hazards.length = 0;
    for (const mark of this.marks) mark.touched = false;
    this.idleIntents(dt);
    this.stepMove(dt);
    for (const mark of this.marks) if (!mark.touched && mark.group.visible) mark.hide();
    this.stepStage(dt);
    this.frame.commit();
    this.stepBody(dt);
    this.writeHands();
    this.rig.update(dt);
    this.measureHands();
    this.measureFace();
    this.placeHolds();
    this.arena.update(dt);
    this.hideCheckpoints();
    this.vulnerable = this.windowKind !== null && this.window > 0;
    this.rig.glow.eyes = THREE.MathUtils.lerp(this.rig.glow.eyes,
      this.defeated ? .05 : this.windowKind === 'face' ? 1.25 : .55, 1 - Math.exp(-dt * 6));
    if (this.window > 0) {
      this.window -= dt;
      if (this.window <= 0) {
        this.windowKind = null; this.rig.glow.back.l = 0;
        // (the opening's line goes with it, so it cannot stand over the next blow's windup)
        if (this.hint === HINTS.face || this.hint === HINTS.jump) this.hint = null;
      }
    }
    if (this.round === 2 && this.riderPos.x > LIP + 2.2 && !this.riderDead) this.loiter += dt;
    else this.loiter = Math.max(0, this.loiter - dt * 2);
  }

  /** His hands on the stage's ends are walls at the ends: the west in the second round, both in the third. */
  private placeHolds(): void {
    const kind = this.move.kind;
    const west = (this.round === 2 && !this.defeated) || (kind === 'tear' && this.move.t > 1.4) ||
      (this.round === 3 && !this.released && kind !== 'defeat');
    const east = (this.round === 3 && !this.released && kind !== 'defeat') || (kind === 'shift' && this.move.t > 1.6);
    // (as tall as his fingers stand over the deck: a float off a toss comes down against them, not past them)
    if (west) this.solids.holdW.place({ x0: -END - 2.0, x1: -END + 1.25, y0: -3.6, y1: DECK + 5 }); else this.solids.holdW.park();
    if (east) this.solids.holdE.place({ x0: END - 1.25, x1: END + 2.0, y0: -3.6, y1: DECK + 5 }); else this.solids.holdE.park();
  }

  /** The checkpoints the fight owns are never seen or touched. */
  private hideCheckpoints(): void {
    for (const cp of this.checkpoints) {
      if (cp.art) cp.art.root.visible = false;
      if (!cp.box.isEmpty()) cp.box.makeEmpty();
    }
  }

  private setSlick(on: boolean): void {
    if (this.slick === on) return;
    this.slick = on;
    for (const mesh of this.stageMeshes) {
      if (on) { mesh.userData.slippy = true; mesh.userData.iceGrip = .62; mesh.userData.iceWalk = true; }
      else { delete mesh.userData.slippy; delete mesh.userData.iceGrip; delete mesh.userData.iceWalk; }
    }
  }

  // ---- the stage -----------------------------------------------------------------------------

  /** Where the stage rests at the start of a round. */
  private restPose(round: number, out: { x: number; y: number; rho: number }): void {
    if (round === 1) this.poseAbout(SEESAW_PIVOT, SEESAW_PIVOT.x, SEESAW_PIVOT.y, 0, out);
    else if (round === 2) this.poseAbout(GRIP_POINT, GRIP_POINT.x, GRIP_POINT.y + GRIP_LIFT, 0, out);
    else this.poseAbout(HOLD_POINT, HOLD_POINT.x, HOLD_POINT.y + HOLD_LIFT, 0, out);
  }

  /** The pose that puts level point `c` at world (wx, wy), turned by rho. */
  private poseAbout(c: Vec2, wx: number, wy: number, rho: number, out: { x: number; y: number; rho: number }): void {
    const cs = Math.cos(rho), sn = Math.sin(rho);
    out.x = wx - (cs * c.x - sn * c.y); out.y = wy - (sn * c.x + cs * c.y); out.rho = rho;
  }

  private stepStage(dt: number): void {
    const pose = this.frame.pose;
    const kind = this.move.kind;
    if (kind === 'tear' || kind === 'shift' || kind === 'defeat') {
      // The move flies the stage itself, from its next step. Begun this one, the stage goes on as it was going:
      // held still for a step, a swaying end was stopped dead and then set off again.
      if (this.move.t > 0) return;
      if (kind !== 'tear' || this.round !== 1) {
        const r = this.fromRate, d = this.stepDt;
        pose.x += r.x * d; pose.y += r.y * d; pose.rho += r.rho * d;
        this.fromPose.x = pose.x; this.fromPose.y = pose.y; this.fromPose.rho = pose.rho;
        return;
      }
      // (the tear takes over a see-saw that is still settling: it settles this step as round 1's)
    }
    if (this.round === 1) {
      // The see-saw: sprung back to level, held at a stop while a fist presses an end down.
      const target = this.pressing * SEESAW_STOP;
      const w = this.pressing ? 9 : SEESAW_W, zeta = this.pressing ? .8 : SEESAW_ZETA;
      this.rhoRate += (-w * w * (this.rho - target) - 2 * zeta * w * this.rhoRate) * dt;
      this.rho += this.rhoRate * dt;
      if (Math.abs(this.rho) > SEESAW_STOP) {
        this.rho = Math.sign(this.rho) * SEESAW_STOP;
        if (this.rhoRate * this.rho > 0) {
          if (Math.abs(this.rhoRate) > 1) { this.shake = Math.max(this.shake, .5); voice.kick(); }
          this.rhoRate *= -.2;
        }
      }
      const wb = BOUNCE_HZ * Math.PI * 2;
      this.bounceRate += (-wb * wb * this.bounce - 2 * BOUNCE_ZETA * wb * this.bounceRate) * dt;
      this.bounce += this.bounceRate * dt;
      this.poseAbout(SEESAW_PIVOT, SEESAW_PIVOT.x, SEESAW_PIVOT.y + this.bounce, this.rho, pose);
      return;
    }
    if (this.round === 2) {
      // The grip: a slow sway that grows hit by hit, bobbing in his hand, kicked by his blows. On the slick
      // deck a runner makes about 11 m/s² of his own: past ten degrees he could no longer climb it.
      this.swayT += dt;
      const hits = ROUND_HEALTH[1] - this.health;
      this.swayGain = Math.min(1, this.swayGain + dt / 2.5);
      const period = 6.2 - .5 * hits;
      this.swayPhase += dt * Math.PI * 2 / period;
      this.swayAmp += (.1 + .035 * hits - this.swayAmp) * Math.min(1, dt * 1.2);
      this.joltRate += (-49 * this.jolt - 2 * .3 * 7 * this.joltRate) * dt;
      this.jolt += this.joltRate * dt;
      const rho = this.swayAmp * this.swayGain * Math.sin(this.swayPhase) + this.jolt;
      const wx = GRIP_POINT.x + .6 * Math.sin(this.swayT * .7) * this.swayGain;
      const wy = GRIP_POINT.y + GRIP_LIFT + .7 * Math.sin(this.swayT * 1.1 + 1) * this.swayGain;
      this.poseAbout(GRIP_POINT, wx, wy, rho, pose);
      return;
    }
    // Round 3: held by both ends (the toss moves tossY / tossRho), a slow breath of a bob otherwise; a blow
    // knocks it down in his hands and they spring it back.
    if (kind !== 'toss') {
      this.tossRate += (-49 * this.tossY - 2 * .7 * 7 * this.tossRate) * dt;
      this.tossY += this.tossRate * dt;
    }
    const bw = kind === 'toss' ? 9 : 3.5;
    this.breathRate += (bw * bw * ((kind === 'toss' ? 0 : 1) - this.breath) - 2 * bw * this.breathRate) * dt;
    this.breath += this.breathRate * dt;
    const bob = .25 * Math.sin(this.time * 1.3) * this.breath;
    const rho = this.tossRho + .035 * Math.sin(this.time * .9) * this.breath;
    this.poseAbout(HOLD_POINT, HOLD_POINT.x, HOLD_POINT.y + HOLD_LIFT + this.tossY + bob, rho, pose);
  }

  /** A carry (between rounds, and the defeat) leaves from where the stage stands, at the speed it moves. */
  private leaveFrom(): void {
    const pose = this.frame.pose;
    this.fromPose.x = pose.x; this.fromPose.y = pose.y; this.fromPose.rho = pose.rho;
    this.frame.rate(this.stepDt, this.fromRate);
  }

  /** The stage u (0..1) of the way through a carry of T seconds from fromPose to `to`: it leaves at the speed
   * it had and arrives at rest. One that set off from a standstill stopped a swaying end (8 m/s, 28 m from
   * his grip) in a single step and threw whoever stood on it. */
  private carry(to: { x: number; y: number; rho: number }, u: number, T: number, out: { x: number; y: number; rho: number }): void {
    const k = smoother(u), w = clamp(u, 0, 1), h = w * (1 - w) ** 3 * T, from = this.fromPose, rate = this.fromRate;
    out.x = from.x + (to.x - from.x) * k + rate.x * h;
    out.y = from.y + (to.y - from.y) * k + rate.y * h;
    out.rho = from.rho + (to.rho - from.rho) * k + rate.rho * h;
  }

  /** Level point → world, on this step's pose. */
  private toWorld(x: number, y: number, z: number, out: THREE.Vector3): THREE.Vector3 {
    placeOnStage(this.frame.pose, x, y, _q2);
    return out.set(_q2.x, _q2.y, z);
  }

  /** World point → level, on this step's pose. */
  private toLevel(p: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    const pose = this.frame.pose, c = Math.cos(pose.rho), s = Math.sin(pose.rho), dx = p.x - pose.x, dy = p.y - pose.y;
    return out.set(c * dx + s * dy, -s * dx + c * dy, p.z);
  }

  /** Level direction → world, on this step's pose. */
  private dirToWorld(d: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
    const rho = this.frame.pose.rho, c = Math.cos(rho), s = Math.sin(rho);
    return out.set(c * d.x - s * d.y, s * d.x + c * d.y, d.z).normalize();
  }

  // ---- the hands -----------------------------------------------------------------------------

  /** Each hand's resting job in the round: beside the stage, gripping it, or holding its ends. */
  private idleIntents(dt: number): void {
    // Idle fingers drum: each lifts and taps in turn, a beat apart.
    for (const side of SIDES) {
      const shape = this.idleShapes[side];
      copyHandShape(shape, HAND_SHAPES.relaxed);
      DIGITS.forEach((digit, i) => {
        if (digit === 'thumb') return;
        const phase = (((this.time * .9 + (side === 'l' ? 0 : .37)) - i * .11) % 1 + 1) % 1;
        const tap = phase < .22 ? Math.sin(phase / .22 * Math.PI) : 0;
        shape.curl[digit][0] -= tap * .42; shape.curl[digit][1] += tap * .12;
      });
    }
    void dt;
    for (const side of SIDES) {
      const hand = this.intents[side];
      if (this.round === 2 && side === 'r') { this.gripIntent('r', hand); continue; }
      if (this.round === 3) { this.gripIntent(side, hand); continue; }
      const k = sideSign(side);
      hand.stage = false;
      hand.at.set(k * 21 + Math.sin(this.time * .7 + k) * .8, 8.5 + Math.sin(this.time * .9 + k * 2) * .7, -7);
      if (this.round === 2) hand.at.set(23, 15 + Math.sin(this.time * .8) * .8, -6);
      hand.aim.set(-k * .25, -.35, 1).normalize();
      hand.dorsal.set(0, 1, .35).normalize();
      copyHandShape(hand.shape, this.idleShapes[side]);
      hand.follow = 1.6; hand.damping = .6; hand.fingerFollow = 4; hand.pin = false;
    }
  }

  /** A hand holding an end of the stage: palm on the end face, fingers up and curled over the deck. */
  private gripIntent(side: Side, hand: HandIntent): void {
    const k = sideSign(side);
    hand.stage = true;
    hand.at.set(k * (END + 1.35), -3.4, -.4);
    hand.aim.set(0, 1, .12).normalize();
    hand.dorsal.set(k, 0, 0);
    copyHandShape(hand.shape, HAND_SHAPES.grip);
    hand.follow = 6; hand.damping = .8; hand.fingerFollow = 5; hand.pin = true;
  }

  private writeHands(): void {
    for (const side of SIDES) {
      const intent = this.intents[side], control = this.rig.hands[side];
      if (intent.stage) {
        this.toWorld(intent.at.x, intent.at.y, intent.at.z, control.target);
        this.dirToWorld(intent.aim, control.aim);
        this.dirToWorld(intent.dorsal, control.dorsal);
      } else {
        control.target.copy(intent.at); control.aim.copy(intent.aim).normalize(); control.dorsal.copy(intent.dorsal).normalize();
      }
      copyHandShape(control.shape, intent.shape);
      control.follow = intent.follow; control.damping = intent.damping; control.fingerFollow = intent.fingerFollow;
      control.pin = intent.pin; control.weight = 1;
      const k = sideSign(side);
      control.pole.set(HOME.x + this.offset.x + k * 30, HOME.y + this.offset.y + 4, HOME.z + this.offset.z - 16);
    }
  }

  /** Read each hand back into level space: its wrist, index tip, the box it fills, contact offsets. */
  private measureHands(): void {
    for (const side of SIDES) {
      const c = this.rig.colliders.hands[side];
      this.toLevel(c.wrist, this.wristL[side]);
      this.toLevel(c.fingertips[1], this.tipL[side]);
      const box = this.handBox[side];
      box.x0 = box.y0 = Infinity; box.x1 = box.y1 = -Infinity;
      const grow = (p: THREE.Vector3, r: number): void => {
        this.toLevel(p, _u);
        box.x0 = Math.min(box.x0, _u.x - r); box.x1 = Math.max(box.x1, _u.x + r);
        box.y0 = Math.min(box.y0, _u.y - r); box.y1 = Math.max(box.y1, _u.y + r);
      };
      for (const f of c.fingers) { grow(f.a, f.r); grow(f.b, f.r); }
      const b = c.box;
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
        _w.copy(b.center).addScaledVector(b.x, sx * b.half.x).addScaledVector(b.y, sy * b.half.y).addScaledVector(b.z, sz * b.half.z);
        grow(_w, 0);
      }
      // The fist's lowest middle and the index tip, from the wrist: where a strike lands.
      this.knuckleOffset[side].set((box.x0 + box.x1) / 2 - this.wristL[side].x, box.y0 - this.wristL[side].y, 0);
      const tipR = c.fingers[5].r;
      this.pokeOffset[side].set(this.tipL[side].x - this.wristL[side].x, this.tipL[side].y - tipR - this.wristL[side].y, 0);
    }
  }

  /** Put a wrist so that a contact offset lands on level (x, y). */
  private strikeAt(offset: THREE.Vector3, x: number, y: number, out: THREE.Vector3): THREE.Vector3 {
    return out.set(x - offset.x, y - offset.y, 0);
  }

  // ---- the head ------------------------------------------------------------------------------

  /** The eyes' midpoint, carried onto the play plane along the lens's line, in level space. The lens is the
   * shot's own solution on this step's pose, never the smoothed and shaken one drawn: a strike lands alike at
   * any frame rate, in a replay and headless. */
  private measureFace(): void {
    const eyes = this.rig.colliders.eyes;
    this.faceWorld.copy(eyes[0]).add(eyes[1]).multiplyScalar(.5);
    _v.copy(this.faceWorld);
    this.toWorld(this.riderPos.x, this.riderPos.y, 0, _lensRider);
    this.solveShot(this.frame.pose, _lensRider, this.eye, _lensTarget, SIM_ASPECT);
    if (Math.abs(this.eye.z - _v.z) > 1) {
      const t = (0 - this.eye.z) / (_v.z - this.eye.z);
      if (t > 0 && t < 2) _v.sub(this.eye).multiplyScalar(t).add(this.eye);
    }
    this.toLevel(_v, this.faceLevel);
  }

  /** Lean in so the face comes to level (x, y), just behind the play plane; 0..1 how much. */
  private wantFace(x: number, y: number, amount: number): void {
    this.toWorld(x, y, -1.2, this.faceWant);
    this.faceControl = Math.max(this.faceControl, amount);
  }

  private stepBody(dt: number): void {
    const body = this.rig.body;
    // Lean in: the body steps so its eyes come to the wanted point; otherwise it stands back.
    const measured = this.faceWorld;
    if (this.bodyForced) this.offsetWant.copy(this.bodyForce);
    else if (this.faceControl > 0) {
      _v.copy(measured).sub(HOME).sub(this.offset); // the eyes from where he stands, in his current lean
      _w.copy(this.faceWant).sub(HOME).sub(_v);
      this.offsetWant.lerpVectors(this.restOffset(_u), _w, this.faceControl);
    } else this.restOffset(this.offsetWant);
    this.offsetWant.x = clamp(this.offsetWant.x, -10, 10);
    this.offsetWant.y = clamp(this.offsetWant.y, -32, 6);
    this.offsetWant.z = clamp(this.offsetWant.z, -6, 5.5);
    const hz = this.move.kind === 'intro' ? .7 : this.move.kind === 'bite' ? 3.4 : 1.6;
    const w = hz * Math.PI * 2;
    for (const axis of ['x', 'y', 'z'] as const) {
      this.offsetRate[axis] += (-w * w * (this.offset[axis] - this.offsetWant[axis]) - 2 * .85 * w * this.offsetRate[axis]) * dt;
      this.offset[axis] += this.offsetRate[axis] * dt;
    }
    body.offset.copy(this.offset);
    this.faceLean += ((this.faceControl > 0 ? .16 : 0) + this.pitchWant - this.faceLean) * (1 - Math.exp(-dt * 3));
    const roll = this.faceControl > 0 ? -clamp((this.faceWant.x - HOME.x) / 60, -.18, .18) * this.faceControl : 0;
    body.lean.set(this.faceLean + (this.defeated ? .3 : 0), roll, 0);
    body.jaw = this.jawWant;
    if (this.lookOn > 0) { body.look = this.lookWant; body.lookWeight = this.lookOn; }
    else { body.look = this.lookWant; this.toWorld(this.riderPos.x, this.riderPos.y + 1.2, 0, this.lookWant); body.lookWeight = this.riderDead ? .3 : .85; }
    body.breath = this.defeated ? .3 : 1;
    // Each step a move asks again.
    this.faceControl = 0; this.lookOn = 0; this.jawWant = 0; this.pitchWant = 0; this.bodyForced = false;
  }

  /** Where he stands back to between blows. */
  private restOffset(out: THREE.Vector3): THREE.Vector3 {
    if (this.round === 3) return out.set(0, 2, 0);
    if (this.round === 2) return out.set(-2, 1.5, 0);
    return out.set(0, 0, -1);
  }

  // ---- moves ---------------------------------------------------------------------------------

  private begin(kind: MoveKind, init?: (move: Move) => void): void {
    this.move = TitanEncounter.blankMove(kind);
    init?.(this.move);
  }

  private crossed(at: number): boolean { return this.move.last < at && this.move.t >= at; }

  private stepMove(dt: number): void {
    const m = this.move;
    m.last = m.t;
    m.t += dt;
    switch (m.kind) {
      case 'intro': return this.stepIntro(m);
      case 'ready': return this.stepReady(m);
      case 'idle': return this.stepIdle(m);
      case 'hammer': return this.stepHammer(m, dt);
      case 'punch': return this.stepPunch(m);
      case 'tear': return this.stepTear(m, dt);
      case 'poke': return this.stepPoke(m);
      case 'flick': return this.stepFlick(m);
      case 'grab': return this.stepGrab(m);
      case 'shift': return this.stepShift(m);
      case 'toss': return this.stepToss(m, dt);
      case 'bite': return this.stepBite(m);
      case 'defeat': return this.stepDefeat(m);
    }
  }

  /** The next move: the round's pattern, read against where the rider is. */
  private next(): void {
    if (this.defeated) { this.begin('defeat'); return; }
    if (this.roundOver) {
      this.roundOver = false;
      this.leaveFrom();
      this.begin(this.round === 1 ? 'tear' : 'shift');
      return;
    }
    const hits = ROUND_HEALTH[this.round - 1] - this.health;
    const x = this.riderPos.x;
    const step = this.pattern++;
    if (this.round === 1) {
      const cycle = ['hammer', 'hammer', 'punch'] as const;
      const kind = this.firstHammer ? 'hammer' : cycle[step % cycle.length];
      if (kind === 'punch') {
        // Into the pipe, a little toward the rider's side: the decks are safe now.
        const s = Math.abs(x) > .5 ? Math.sign(x) : (step % 2 ? 1 : -1);
        this.begin('punch', m => {
          m.s = s; m.side = s > 0 ? 'l' : 'r'; m.x = s * 1.3;
          m.windup = (this.firstPunch ? 2.3 : [1.9, 1.6, 1.4][Math.min(2, hits)]) + this.pipeEscape();
        });
        this.firstPunch = false;
        return;
      }
      const s = Math.abs(x) > 1.2 ? Math.sign(x) : (step % 2 ? 1 : -1);
      this.begin('hammer', m => {
        m.s = s; m.side = s > 0 ? 'l' : 'r'; m.x = s * HAMMER_X;
        m.windup = (this.firstHammer ? 2.4 : [1.8, 1.55, 1.35][Math.min(2, hits)]) + this.escapeTime(s);
        m.extra = hits >= 2 && step % 3 === 1;
      });
      this.firstHammer = false;
      return;
    }
    if (this.round === 2) {
      // His free hand works the decks: a rider in the pipe is safe from it until he comes out.
      const s = x >= 0 ? 1 : -1;
      if (this.loiter > 1.6 && x > LIP) { this.begin('flick', m => { m.side = 'l'; m.windup = 1.05 - .1 * hits + this.escapeTime(1); }); return; }
      if (step % 2 === 1) {
        this.begin('grab', m => { m.side = 'l'; m.s = s; m.windup = [1.6, 1.3, 1.1][Math.min(2, hits)] + this.escapeTime(s); m.x = this.grabRange(x, s); });
        return;
      }
      // (A column, not the deck: off a board stood on it, a stride clears it.)
      const onIt = this.escapeTime(s) > 0 ? .5 : 0;
      this.begin('poke', m => { m.side = 'l'; m.s = s; m.windup = [1.25, 1.05, .9][Math.min(2, hits)] + onIt; m.x = this.pokeAim(x, s); });
      return;
    }
    const cycle = ['toss', 'bite', 'toss', 'bite'] as const;
    const kind = cycle[step % cycle.length];
    if (kind === 'toss') {
      this.begin('toss', m => { m.extra = step % 4 === 2 || hits >= 2; m.windup = .55; m.s = x >= 0 ? 1 : -1; });
      return;
    }
    this.begin('bite', m => { m.s = x >= 0 ? 1 : -1; m.windup = [1.9, 1.65, 1.45][Math.min(2, hits)] + this.pipeEscape(); });
  }

  private stepIntro(m: Move): void {
    // He rises out of the abyss, looks the stage over and roars.
    this.bodyForce.set(0, -30 + 30 * smooth(m.t / 3.2), -1); this.bodyForced = true;
    if (this.crossed(1.6)) { voice.roar(2.2); this.shake = Math.max(this.shake, .45); }
    this.lookOn = 1; this.toWorld(this.riderPos.x, this.riderPos.y, 0, this.lookWant);
    if (m.t > 3.6) this.next();
  }

  private stepReady(m: Move): void {
    this.lookOn = 1; this.toWorld(this.riderPos.x, this.riderPos.y + 1, 0, this.lookWant);
    if (this.crossed(.4)) voice.grunt();
    if (m.t > 1.5) this.next();
  }

  private stepIdle(m: Move): void {
    if (m.t > m.windup) this.next();
  }

  // Round 1 -----------------------------------------------------------------------------------

  private stepHammer(m: Move, dt: number): void {
    const side = m.side, hand = this.intents[side];
    const W = m.windup, STRIKE = .16;
    const impactY = DECK;
    const strike = this.strikeAt(this.knuckleOffset[side], m.x, impactY, _u);
    const high = 9.5;
    const mark = this.marks[side === 'l' ? 0 : 1];
    hand.stage = true;
    copyHandShape(hand.shape, HAND_SHAPES.fist);
    hand.aim.set(0, -1, 0); hand.dorsal.set(-sideSign(side) * .25, 0, 1).normalize();
    hand.fingerFollow = 7;
    this.lookOn = 1; this.toWorld(m.x, DECK, 0, this.lookWant);
    if (m.t < W) {
      // Up over the deck, trembling at the top.
      hand.at.set(strike.x, strike.y + high, 0);
      hand.follow = 2.4; hand.damping = .62; hand.pin = false;
      if (m.t > W - .22) {
        hand.pin = true;
        hand.at.x += Math.sin(this.time * 61) * .12; hand.at.y += Math.sin(this.time * 47) * .1;
      }
      mark.heat = clamp(m.t / W, .05, 1);
      this.markDeck(mark, m.s);
      if (this.hint === null || this.hint === HINTS.face || this.hint === HINTS.jump) this.hint = HINTS.fist;
      this.pitchWant = .05;
      return;
    }
    const after = m.t - W;
    if (after < STRIKE) {
      const u = after / STRIKE;
      hand.pin = true;
      hand.at.set(strike.x, strike.y + high * (1 - u * u), 0);
      mark.heat = 1;
      this.markDeck(mark, m.s);
      if (u > .35) this.hazards.push({ box: onDeck(this.handBox[side], m.s), cause: 'crush' });
      return;
    }
    if (m.beat === 0) {
      m.beat = 1;
      // IMPACT. The near end goes down, the far end kicks up and stops hard: whoever is on it flies.
      const kick = SEESAW_KICK * Math.min(1, Math.abs(m.x) / HAMMER_X);
      this.rhoRate += -m.s * kick;
      this.pressing = -m.s;
      this.shake = Math.max(this.shake, .9);
      voice.slam(1);
      this.rig.impact(side, 1);
      mark.hide();
      this.hazards.push({ box: this.deckColumn(m.s), cause: 'crush' });
      // He leans in over the end that kicked up, to see where the rider was thrown.
      this.faceSide = -m.s; this.faceMode = 'lip';
      this.openWindow('face', PLANTED + .8);
      if (m.extra) {
        // A second fist follows on the other deck before this one lifts.
        const other: Side = side === 'l' ? 'r' : 'l';
        m.beat = 2;
        this.secondFist = { side: other, s: -m.s, t: 0 };
      }
    }
    if (after < STRIKE + PLANTED) {
      hand.pin = true;
      hand.at.set(strike.x, strike.y, 0);
      this.plantFist(side, m.s);
      this.stepSecondFist(m, dt);
      this.leanForFace();
      return;
    }
    // Lift away; the stage springs back.
    if (this.pressing === -m.s) this.pressing = 0;
    hand.pin = false; hand.follow = 2.8; hand.damping = .7;
    hand.at.set(strike.x, strike.y + 10, -2);
    copyHandShape(hand.shape, HAND_SHAPES.relaxed);
    const lifting = after - STRIKE - PLANTED;
    if (lifting < .35) this.plantFist(side, m.s); else this.solidFor(side).park();
    this.stepSecondFist(m, dt);
    if (this.window > 0) this.leanForFace();
    if (lifting > 1.1 && !this.secondFist) { this.solidFor(side).park(); this.next(); }
  }

  /** The double hammer's second fist, on the other deck, while the first is still down. */
  private secondFist: { side: Side; s: number; t: number } | null = null;
  private stepSecondFist(m: Move, dt: number): void {
    const second = this.secondFist;
    if (!second) return;
    second.t += dt;
    const side = second.side, hand = this.intents[side];
    const x = second.s * HAMMER_X;
    const strike = this.strikeAt(this.knuckleOffset[side], x, DECK, _w);
    const W = .8, STRIKE = .15;
    // Struck in the eye while it wound up: the round is his loss, and the fist is never swung.
    if ((this.roundOver || this.defeated) && second.t < W) { this.secondFist = null; return; }
    const mark = this.marks[side === 'l' ? 0 : 1];
    hand.stage = true;
    copyHandShape(hand.shape, HAND_SHAPES.fist);
    hand.aim.set(0, -1, 0); hand.dorsal.set(-sideSign(side) * .25, 0, 1).normalize(); hand.fingerFollow = 7;
    if (second.t < W) {
      hand.at.set(strike.x, strike.y + 9.5, 0); hand.follow = 3.2; hand.damping = .6; hand.pin = second.t > W - .15;
      mark.heat = clamp(second.t / W, .1, 1); this.markDeck(mark, second.s);
      return;
    }
    const after = second.t - W;
    if (after < STRIKE) {
      const u = after / STRIKE;
      hand.pin = true; hand.at.set(strike.x, strike.y + 9.5 * (1 - u * u), 0);
      if (u > .35) this.hazards.push({ box: onDeck(this.handBox[side], second.s), cause: 'crush' });
      return;
    }
    if (m.beat === 2) {
      m.beat = 3;
      // The other end slams: the see-saw throws itself the other way, against the first fist's hold.
      this.pressing = -second.s;
      this.rhoRate += -second.s * SEESAW_KICK * 1.6;
      this.shake = Math.max(this.shake, 1);
      voice.slam(1.1);
      this.rig.impact(side, 1);
      mark.hide();
      this.hazards.push({ box: this.deckColumn(second.s), cause: 'crush' });
      if (!this.roundOver && !this.defeated) { this.faceSide = -second.s; this.faceMode = 'lip'; this.openWindow('face', PLANTED + .6); }
      // The first fist lets go as the second lands.
      m.t = Math.max(m.t, m.windup + .16 + PLANTED);
    }
    if (after < STRIKE + PLANTED) { hand.pin = true; hand.at.set(strike.x, strike.y, 0); this.plantFist(side, second.s); return; }
    if (this.pressing === -second.s) this.pressing = 0;
    hand.pin = false; hand.follow = 2.8; hand.at.set(strike.x, strike.y + 10, -2);
    copyHandShape(hand.shape, HAND_SHAPES.relaxed);
    if (after - STRIKE - PLANTED < .35) this.plantFist(side, second.s); else this.solidFor(side).park();
    if (after - STRIKE - PLANTED > .6) { this.solidFor(side).park(); this.secondFist = null; }
  }

  private solidFor(side: Side): Solid { return side === 'l' ? this.solids.fistL : this.solids.fistR; }

  /** A finger is for a rider on a deck; one in the pipe has it aimed where he would come out (round 2). */
  private pokeAim(x: number, s: number): number {
    const inPipe = Math.abs(x) < LIP + .9 && (!this.riderSupported || Math.abs(x) < LIP);
    if (inPipe) return s * (LIP + 2.3);
    return s > 0 ? clamp(x, LIP + 1.1, END - .4) : clamp(x, -END + 1.6, -LIP - 1.1);
  }

  /** The time a rider stood on deck s needs, over a blow that clears all of it, to get back into the pipe:
   * on foot a run to the coping, the board taken there and the drop in; on the board, turned round and
   * pushed to it. (A punch's deck window leaves him out there by design.) */
  private escapeTime(s: number): number {
    const x = this.riderPos.x;
    if (Math.sign(x) !== s || Math.abs(x) < LIP + .3 || this.riderPos.y < DECK - .6) return 0;
    return clamp(.6 + .1 * (Math.abs(x) - LIP), .6, 1.3);
  }

  /** The time a rider in the pipe needs, over a blow into it, to get out of it: one carrying too little to
   * reach a coping must pump a swing first (an air landed flat into a wall throws most of its speed away). */
  private pipeEscape(): number {
    const p = this.riderPos, v = this.riderVel;
    if (Math.abs(p.x) >= LIP - .2 && p.y > DECK - .5) return 0;
    const reach = p.y + (v.x * v.x + v.y * v.y) / (2 * G_GROUND);
    return reach < DECK + 1.2 ? .75 : .25;
  }

  /** Where the grab comes down on deck s: on the rider if he is on it, and never so near the lip that
   * the flat hand it leaves (its back FLAT_HALF either side) stands in a hang's column: a pop-out low in
   * the hang met its side as a wall and was thrown back into the pipe. West, the hand gripping the deck
   * end leaves it just that one place. */
  private grabRange(x: number, s: number): number {
    const near = LIP + FLAT_LIP + FLAT_HALF;
    if (Math.sign(x) !== s || Math.abs(x) < LIP + 1 || s < 0) return s * near;
    return clamp(x, near, END - 1.6);
  }

  /** A fist on the deck is ground: a block the rider bumps into or stands on (never over the pipe). */
  private plantFist(side: Side, s: number): void {
    const b = this.handBox[side];
    if (!Number.isFinite(b.x0)) return;
    const x0 = s > 0 ? Math.max(b.x0 + .5, LIP + .7) : b.x0 + .5, x1 = s > 0 ? b.x1 - .5 : Math.min(b.x1 - .5, -LIP - .7);
    this.solidFor(side).place({ x0, x1, y0: Math.max(DECK - .2, b.y0 + .2), y1: Math.min(b.y1, b.y0 + 6.5) });
  }

  /** The deck on side s, from just past its coping to beyond its end, up to the height of a fist. */
  private deckColumn(s: number): Box2 {
    return s > 0 ? { x0: DECK_CLEAR, x1: END + 2, y0: OVER_DECK, y1: DECK + 7 } : { x0: -END - 2, x1: -DECK_CLEAR, y0: OVER_DECK, y1: DECK + 7 };
  }

  private markDeck(mark: TitanMark, s: number): void {
    if (s > 0) mark.strike(DECK_CLEAR, END + .5, DECK, 10, true); else mark.strike(-END - .5, -DECK_CLEAR, DECK, 10, true);
  }

  /** The side his face comes down over in a window (-1 west, +1 east), and whether over its coping (air up
   * the wall into it) or low over its deck (jump into it). */
  private faceSide = 1;
  private faceMode: 'lip' | 'deck' = 'lip';

  /** In a window he leans in where the rules put his face, and watches the rider. */
  private leanForFace(): void {
    if (this.faceMode === 'deck') this.wantFace(this.faceSide * (LIP + 3.6), DECK + 7, 1);
    else this.wantFace(this.faceSide * (LIP + 1), DECK + 9, 1);
    this.lookOn = 1; this.toWorld(this.riderPos.x, this.riderPos.y + 1, 0, this.lookWant);
  }

  private openWindow(kind: 'face' | 'back', seconds: number): void {
    this.windowKind = kind;
    this.window = seconds;
    this.vulnerable = true;
    this.faceRadius = this.round === 3 ? 3.6 : 4.2;
    this.hint = kind === 'back' ? HINTS.stomp : this.faceMode === 'deck' ? HINTS.jump : HINTS.face;
    voice.opening();
  }

  /** A fist driven down into the pipe: the decks are safe. It stays a moment, a bridge across the pipe, and
   * the pillar's give throws the decks up; then he looks for the rider on his deck: jump into his eye. */
  private stepPunch(m: Move): void {
    const side = m.side, hand = this.intents[side];
    const W = m.windup, STRIKE = .18, PLANT = 1.25;
    const strike = this.strikeAt(this.knuckleOffset[side], m.x, .3, _u);
    const high = 11;
    const mark = this.marks[side === 'l' ? 0 : 1];
    hand.stage = true;
    copyHandShape(hand.shape, HAND_SHAPES.fist);
    hand.aim.set(0, -1, 0); hand.dorsal.set(-sideSign(side) * .25, 0, 1).normalize();
    hand.fingerFollow = 7;
    this.lookOn = 1; this.toWorld(m.x, 1.5, 0, this.lookWant);
    if (m.t < W) {
      hand.at.set(strike.x, strike.y + high, 0);
      hand.follow = 2.4; hand.damping = .62; hand.pin = false;
      if (m.t > W - .22) {
        hand.pin = true;
        hand.at.x += Math.sin(this.time * 61) * .12; hand.at.y += Math.sin(this.time * 47) * .1;
      }
      mark.heat = clamp(m.t / W, .05, 1);
      mark.strike(-PIPE_CLEAR, PIPE_CLEAR, 0, PIPE_TOP, false);
      if (this.hint !== HINTS.pipe) this.hint = HINTS.pipe;
      this.pitchWant = .06;
      return;
    }
    const after = m.t - W;
    if (after < STRIKE) {
      const u = after / STRIKE;
      hand.pin = true;
      hand.at.set(strike.x, strike.y + high * (1 - u * u), 0);
      mark.heat = 1;
      mark.strike(-PIPE_CLEAR, PIPE_CLEAR, 0, PIPE_TOP, false);
      if (u > .35) this.hazards.push({ box: this.inPipe(this.handBox[side]), cause: 'crush' });
      return;
    }
    if (m.beat === 0) {
      m.beat = 1;
      // IMPACT. The pillar gives and springs back: a rider on a deck is thrown up toward where he will look.
      this.bounceRate -= BOUNCE_KICK;
      this.rhoRate += -m.s * SEESAW_KICK * .22;
      this.shake = Math.max(this.shake, .95);
      voice.slam(1.05);
      this.rig.impact(side, 1);
      mark.hide();
      this.hazards.push({ box: { x0: -PIPE_CLEAR, x1: PIPE_CLEAR, y0: -2, y1: PIPE_TOP }, cause: 'crush' });
      this.faceSide = this.riderPos.x >= 0 ? 1 : -1; this.faceMode = 'deck';
      this.openWindow('face', PLANT + .75);
    }
    if (after < STRIKE + PLANT) {
      hand.pin = true;
      hand.at.set(strike.x, strike.y, 0);
      this.plantInPipe(side);
      if (after > STRIKE + .25) this.leanForFace();
      return;
    }
    hand.pin = false; hand.follow = 2.8; hand.damping = .7;
    hand.at.set(strike.x, strike.y + 12, -2);
    copyHandShape(hand.shape, HAND_SHAPES.relaxed);
    const lifting = after - STRIKE - PLANT;
    if (lifting < .3) this.plantInPipe(side); else this.solidFor(side).park();
    if (this.window > 0) this.leanForFace();
    if (lifting > .7) { this.solidFor(side).park(); this.next(); }
  }

  /** A box cut to the inside of the pipe, below the height a blow into it reaches. */
  private inPipe(b: Box2): Box2 {
    return { x0: Math.max(b.x0, -PIPE_CLEAR), x1: Math.min(b.x1, PIPE_CLEAR), y0: Math.max(b.y0, -2), y1: Math.min(b.y1, PIPE_TOP) };
  }

  /** A fist in the pipe is ground: a block across its middle, stood on from a deck or ridden into. */
  private plantInPipe(side: Side): void {
    const b = this.handBox[side];
    if (!Number.isFinite(b.x0)) return;
    this.solidFor(side).place({ x0: Math.max(b.x0 + .6, -PIPE_CLEAR + .6), x1: Math.min(b.x1 - .6, PIPE_CLEAR - .6),
      y0: .2, y1: Math.min(b.y1, Math.max(b.y0, 0) + 6.2) });
  }

  private stepTear(m: Move, dt: number): void {
    // He takes the west end in his right hand, breaks the pillar and lifts the stage into the air.
    const hand = this.intents.r;
    const pose = this.frame.pose;
    this.lookOn = 1; this.toWorld(0, DECK, 0, this.lookWant);
    if (this.crossed(.2)) { voice.roar(1.8); this.hint = null; }
    this.gripIntent('r', hand);
    if (m.t < 1.4) {
      // The see-saw settles under him (its pillar still ringing) as he reaches for the west end and takes it.
      this.rhoRate += (-SEESAW_W * SEESAW_W * this.rho - 2 * .9 * SEESAW_W * this.rhoRate) * dt;
      this.rho += this.rhoRate * dt;
      const wb = BOUNCE_HZ * Math.PI * 2;
      this.bounceRate += (-wb * wb * this.bounce - 2 * BOUNCE_ZETA * wb * this.bounceRate) * dt;
      this.bounce += this.bounceRate * dt;
      const was = this.frame.committed, k = 1 / Math.max(dt, 1e-4);
      this.poseAbout(SEESAW_PIVOT, SEESAW_PIVOT.x, SEESAW_PIVOT.y + this.bounce, this.rho, pose);
      this.fromRate.x = (pose.x - was.x) * k; this.fromRate.y = (pose.y - was.y) * k; this.fromRate.rho = (pose.rho - was.rho) * k;
      this.fromPose.x = pose.x; this.fromPose.y = pose.y; this.fromPose.rho = pose.rho;
      hand.pin = false;
      if (m.t < 1.0) { hand.follow = 2.6; hand.damping = .7; copyHandShape(hand.shape, HAND_SHAPES.open); } else hand.follow = 6;
      return;
    }
    if (this.crossed(1.4)) { this.arena.dropPillar(); voice.crack(); this.shake = Math.max(this.shake, .7); }
    const to = { x: 0, y: 0, rho: 0 };
    this.restPose(2, to);
    const u = (m.t - 1.4) / 2.3, k = smoother(u);
    this.carry(to, u, 2.3, pose);
    pose.y += Math.sin(k * Math.PI) * .9;
    pose.rho -= Math.sin(k * Math.PI) * .07;
    if (m.t > 3.9) {
      this.startRound(2, 'idle', false);
      this.move.windup = .8; this.hint = HINTS.slick;
    }
  }

  // Round 2 -----------------------------------------------------------------------------------

  private stepPoke(m: Move): void {
    const side = m.side, hand = this.intents[side];
    const W = m.windup, STAB = .12, HOLD = .45;
    if (m.t < W - .38) { m.s = this.riderPos.x >= 0 ? 1 : -1; m.x = this.pokeAim(this.riderPos.x, m.s); }
    const floor = titanSurfaceY(m.x);
    // The fingertip is steered onto the mark: what the last step missed by is taken off this one.
    const fix = this.aimFix[side];
    if (m.t > W * .5) fix.x = clamp(fix.x + clamp(m.x - this.tipL[side].x, -2, 2) * .25, -4, 4);
    const contact = this.strikeAt(this.pokeOffset[side], m.x + fix.x, floor + .1, _u);
    const high = 8.5;
    const mark = this.marks[3];
    hand.stage = true;
    copyHandShape(hand.shape, HAND_SHAPES.point);
    hand.aim.set(0, -1, 0); hand.dorsal.set(0, 0, 1);
    hand.fingerFollow = 8;
    this.lookOn = 1; this.toWorld(m.x, floor, 0, this.lookWant);
    if (m.t < W) {
      hand.at.set(contact.x, contact.y + high, 0); hand.follow = 3.4; hand.damping = .65; hand.pin = m.t > W - .12;
      mark.heat = clamp(m.t / W, .1, 1);
      mark.strike(m.x - 1.1, m.x + 1.1, floor, 9, true);
      if (this.hint === null || this.hint === HINTS.slick) this.hint = HINTS.finger;
      return;
    }
    const after = m.t - W;
    if (after < STAB) {
      const u = after / STAB;
      hand.pin = true; hand.at.set(contact.x, contact.y + high * (1 - u * u), 0);
      mark.heat = 1;
      const tipY = floor + high * (1 - u * u);
      if (u > .3) this.hazards.push({ box: { x0: m.x - .8, x1: m.x + .8, y0: tipY - .4, y1: tipY + 3 }, cause: 'contact' });
      return;
    }
    if (m.beat === 0) {
      m.beat = 1;
      mark.hide();
      this.joltRate += -.55 * (m.x - GRIP_POINT.x) / (END * 2);
      this.shake = Math.max(this.shake, .45);
      voice.kick();
      this.hazards.push({ box: { x0: m.x - .8, x1: m.x + .8, y0: floor - .3, y1: floor + 3.2 }, cause: 'contact' });
    }
    if (after < STAB + HOLD) { hand.pin = true; hand.at.set(contact.x, contact.y, 0); return; }
    hand.pin = false; hand.follow = 2.6; hand.at.set(contact.x, contact.y + 10, -3);
    if (this.hint === HINTS.finger) this.hint = null;
    if (after > STAB + HOLD + .45) this.next();
  }

  private stepFlick(m: Move): void {
    const hand = this.intents.l;
    const W = m.windup, SNAP = .14;
    const mark = this.marks[4];
    hand.stage = true;
    hand.aim.set(-1, .05, 0).normalize(); hand.dorsal.set(0, 0, 1);
    this.lookOn = 1; this.toWorld(END - 2, DECK, 0, this.lookWant);
    if (m.t < W) {
      copyHandShape(hand.shape, HAND_SHAPES.flickLoad);
      hand.fingerFollow = 6; hand.pin = false; hand.follow = 3; hand.damping = .7;
      hand.at.set(END + 11.5, DECK + 1.6, 0);
      mark.heat = clamp(m.t / W, .1, 1);
      mark.strike(LIP + 1.3, END + .5, DECK, 4, true);
      this.hint = HINTS.flick;
      return;
    }
    const after = m.t - W;
    copyHandShape(hand.shape, HAND_SHAPES.flick);
    hand.fingerFollow = 40;
    if (after < SNAP) {
      hand.pin = true; hand.at.set(END + 11.5 - 2.5 * (after / SNAP), DECK + 1.6, 0);
      this.hazards.push({ box: { x0: LIP + 1.3, x1: END + .8, y0: DECK - .2, y1: DECK + 3.4 }, cause: 'contact' });
      if (m.beat === 0) { m.beat = 1; voice.kick(); this.shake = Math.max(this.shake, .5); this.joltRate += .32; }
      return;
    }
    mark.hide();
    this.loiter = 0;
    hand.pin = false; hand.follow = 2.4; hand.at.set(END + 13, DECK + 6, -3);
    if (this.hint === HINTS.flick) this.hint = null;
    if (after > .8) this.next();
  }

  private stepGrab(m: Move): void {
    const hand = this.intents.l;
    // A pumped hang over the far lip, the crossing and a pop-out thrown early (which carries past the hand to
    // the deck end), the board braked off and a jump back onto it: 4.8 s, and a moment to see it.
    const W = m.windup, DROP = .2, GRAB_HOLD = .45, FLAT_TIME = 5.4;
    if (m.t < W - .3) m.x = this.grabRange(this.riderPos.x, m.s);
    const mark = this.marks[5];
    hand.stage = true;
    hand.aim.set(0, -.08, 1).normalize(); hand.dorsal.set(0, 1, .08).normalize();
    this.lookOn = 1; this.toWorld(m.x, DECK, 0, this.lookWant);
    const palmY = DECK + 1.3;
    if (m.t < W) {
      copyHandShape(hand.shape, HAND_SHAPES.open);
      hand.fingerFollow = 4; hand.pin = false; hand.follow = 2.8; hand.damping = .65;
      hand.at.set(m.x, palmY + 9, -4.2);
      mark.heat = clamp(m.t / W, .1, 1);
      mark.strike(m.x - 3.7, m.x + 3.7, DECK, 10, true);
      this.hint = HINTS.grab;
      return;
    }
    const after = m.t - W;
    if (after < DROP) {
      const u = after / DROP;
      hand.pin = true; hand.at.set(m.x, palmY + 9 * (1 - u * u), -4.2);
      copyHandShape(hand.shape, HAND_SHAPES.open);
      mark.heat = 1;
      return;
    }
    if (m.beat === 0) {
      m.beat = 1;
      mark.hide();
      this.shake = Math.max(this.shake, .55); voice.slam(.6);
      this.rig.impact('l', .7);
      this.joltRate += -.4 * (m.x - GRIP_POINT.x) / (END * 2);
      // Under the palm as it lands: caught.
      this.hazards.push({ box: onDeck({ x0: m.x - 3.7, x1: m.x + 3.7, y0: DECK - .3, y1: DECK + 3.6 }, m.s), cause: 'crush' });
    }
    hand.pin = true; hand.at.set(m.x, palmY, -4.2);
    if (m.beat === 1) {
      // The fingers close on nothing, then spread flat: stuck there a moment, the gem on its back alight.
      if (after < DROP + GRAB_HOLD) { copyHandShape(hand.shape, HAND_SHAPES.claw); hand.fingerFollow = 9; return; }
      m.beat = 2;
      this.openWindow('back', FLAT_TIME);
    }
    if (m.beat === 2) {
      copyHandShape(hand.shape, HAND_SHAPES.slam); hand.fingerFollow = 5;
      this.rig.glow.back.l = 1;
      const fx0 = m.x - FLAT_HALF, fx1 = m.x + FLAT_HALF;
      this.solids.flat.place({ x0: m.s > 0 ? Math.max(fx0, LIP + FLAT_LIP) : fx0, x1: m.s > 0 ? fx1 : Math.min(fx1, -LIP - FLAT_LIP), y0: DECK - .1, y1: DECK + 2.05 });
      if (this.windowKind !== 'back') m.beat = 9;
      return;
    }
    // Lifted away (missed, or stung).
    this.solids.flat.park();
    this.rig.glow.back.l = 0;
    hand.pin = false; hand.follow = 2.6; hand.at.set(m.x + 4, palmY + 11, -6);
    copyHandShape(hand.shape, HAND_SHAPES.relaxed);
    if (this.hint === HINTS.stomp || this.hint === HINTS.grab) this.hint = null;
    if (m.beat === 9) { m.beat = 10; m.since = m.t; }
    if (m.t > m.since + .7) this.next();
  }

  private stepShift(m: Move): void {
    // Both hands to the ends: he takes the stage level in front of him to throw it.
    const pose = this.frame.pose;
    if (this.crossed(.1)) { voice.roar(1.6); this.hint = null; }
    this.lookOn = 1; this.toWorld(0, DECK, 0, this.lookWant);
    const to = { x: 0, y: 0, rho: 0 };
    this.restPose(3, to);
    this.carry(to, m.t / 2.6, 2.6, pose);
    this.gripIntent('r', this.intents.r);
    const left = this.intents.l;
    this.gripIntent('l', left);
    if (m.t < 1.6) { left.pin = false; left.follow = m.t < 1.0 ? 2.2 : 5; if (m.t < 1.0) copyHandShape(left.shape, HAND_SHAPES.open); }
    if (m.t > 2.9) {
      this.startRound(3, 'idle', false);
      this.move.windup = .7;
    }
  }

  // Round 3 -----------------------------------------------------------------------------------

  private stepToss(m: Move, dt: number): void {
    const DIP = m.windup, THROW = .22, CATCH = .32, SETTLE = .7;
    const flight = 2 * TOSS_SPEED / TOSS_GRAVITY;
    const t = m.t;
    const thrown = -2 + .5 * (TOSS_SPEED / THROW) * THROW * THROW; // where the throw lets go
    this.lookOn = 1;
    if (t < DIP) {
      // He dips the stage to throw it: heavy underfoot, then light.
      const k = t / DIP;
      this.tossY = -2 * smooth(k); this.tossRate = -2 * 6 * k * (1 - k) / DIP; this.tossRho = 0;
      this.hint = m.extra ? HINTS.clap : HINTS.toss;
      if (m.extra) this.clapMarks(clamp(k, .1, 1));
      this.toWorld(0, DECK, 0, this.lookWant);
      return;
    }
    if (t < DIP + THROW) {
      const u = t - DIP;
      this.tossRate = (TOSS_SPEED / THROW) * u;
      this.tossY = -2 + .5 * (TOSS_SPEED / THROW) * u * u;
      if (m.extra) this.clapMarks(1);
      this.toWorld(0, DECK, 0, this.lookWant);
      return;
    }
    const f = t - DIP - THROW;
    if (m.beat === 0) {
      m.beat = 1; voice.grunt(); this.shake = Math.max(this.shake, .35);
      // (an air from either lip: the window's own geometry, not the last bite's deck)
      this.faceMode = 'lip'; this.faceSide = this.riderPos.x >= 0 ? 1 : -1;
      if (!this.defeated) this.openWindow('face', flight - .12);
    }
    if (f < flight) {
      // In the air. His hands let go and wait where the ends will come down.
      this.released = true;
      this.tossY = thrown + TOSS_SPEED * f - .5 * TOSS_GRAVITY * f * f;
      this.tossRate = TOSS_SPEED - TOSS_GRAVITY * f;
      // (squared: the tilt sets in and lets go at no speed, so its ends do not jolt at the throw or the catch)
      this.tossRho = m.s * .1 * Math.sin(Math.PI * f / flight) ** 2;
      const risen = this.tossY - thrown;
      for (const side of SIDES) {
        const hand = this.intents[side];
        hand.at.y -= risen;
        hand.pin = false; hand.follow = 3.4; hand.damping = .75;
        copyHandShape(hand.shape, HAND_SHAPES.relaxed);
      }
      // (the last blow ends the fight: no clap after the howl)
      if (m.extra && !this.defeated) this.stepClap(f, flight);
      if (!this.defeated && this.windowKind === 'face') {
        // He looks up as it passes his face, the eye nearer the rider over that lip.
        this.faceSide = this.riderPos.x >= 0 ? 1 : -1;
        const lip = this.faceSide * LIP;
        this.wantFace(lip * .62, DECK + 6.8 - risen * .4, 1);
        this.pitchWant = -.08;
      }
      this.toWorld(this.riderPos.x, this.riderPos.y, 0, this.lookWant);
      return;
    }
    // The catch: the stage comes down into his hands and is stopped, then settles.
    this.released = false;
    const c = f - flight;
    if (m.beat === 1) {
      m.beat = 2; this.shake = Math.max(this.shake, .45); voice.slam(.5);
      if (this.windowKind === 'face') { this.windowKind = null; this.window = 0; if (this.hint === HINTS.face) this.hint = null; }
    }
    if (c < CATCH) {
      this.tossRate = -TOSS_SPEED * (1 - c / CATCH);
      this.tossY += this.tossRate * dt;
      this.tossRho *= Math.exp(-dt * 4);
      this.toWorld(0, DECK, 0, this.lookWant);
      return;
    }
    // Sprung back up to the hold, critically damped.
    const w = 7;
    this.tossRate += (-w * w * this.tossY - 2 * w * this.tossRate) * dt;
    this.tossY += this.tossRate * dt;
    this.tossRho *= Math.exp(-dt * 6);
    this.toWorld(0, DECK, 0, this.lookWant);
    if (this.hint === HINTS.toss || this.hint === HINTS.clap || this.hint === HINTS.face) this.hint = null;
    if (c - CATCH > SETTLE) {
      if (this.defeated) {
        this.leaveFrom();
        this.begin('defeat');
      } else this.next();
    }
  }

  private clapMarks(heat: number): void {
    for (const [i, s] of [[0, -1], [1, 1]] as const) {
      const mark = this.marks[i];
      mark.heat = heat;
      mark.strike(s > 0 ? 9.5 : -END - .5, s > 0 ? END + .5 : -9.5, DECK, 8, true);
    }
  }

  /** During a clapping toss both hands come in at the deck ends as the stage tops out. */
  private stepClap(f: number, flight: number): void {
    const apex = flight / 2;
    const into = f - (apex - .45);
    for (const side of SIDES) {
      const hand = this.intents[side], k = sideSign(side);
      hand.stage = true;
      hand.aim.set(0, 1, .1).normalize(); hand.dorsal.set(k, 0, 0);
      copyHandShape(hand.shape, HAND_SHAPES.slam);
      if (into < 0) { hand.at.set(k * (END + 7), DECK - 3, -.5); hand.pin = false; hand.follow = 3.5; continue; }
      const u = clamp(into / .16, 0, 1);
      const back = clamp((into - .5) / .3, 0, 1);
      hand.pin = true;
      hand.at.set(k * (END + 7 - (10.4 * u) * (1 - back)), DECK - 3, -.5);
      if (u > .4 && back < .5) {
        const b = this.handBox[side];
        this.hazards.push({ box: { x0: Math.max(b.x0, k > 0 ? 9.4 : -END - 2), x1: Math.min(b.x1, k > 0 ? END + 2 : -9.4), y0: DECK - .2, y1: DECK + 7 }, cause: 'crush' });
      }
      if (into > .16 && into < .2 && side === 'l') { voice.slam(.8); this.shake = Math.max(this.shake, .6); }
    }
    this.clapMarks(into < 0 ? 1 : into < .5 ? 1 : 0);
  }

  /** He bites down into the pipe: out of it, onto a deck. Missed, he lifts his head and looks for the rider on
   * his deck: jump into his eye. */
  private stepBite(m: Move): void {
    const W = m.windup, SNAP = .16, STAY = 1.7;
    const mark = this.marks[2];
    this.lookOn = 1;
    if (m.t < W) {
      // He lowers his head over the pipe and opens wide.
      const k = smooth(m.t / W);
      this.wantFace(0, DECK + 10 - 2.5 * k, 1);
      this.jawWant = k;
      this.pitchWant = .1 * k;
      mark.heat = clamp(m.t / W, .1, 1);
      mark.strike(-PIPE_CLEAR, PIPE_CLEAR, 0, PIPE_TOP, false);
      this.hint = HINTS.pipe;
      this.toWorld(0, 1.5, 0, this.lookWant);
      if (this.crossed(.2)) voice.inhale(W);
      return;
    }
    const after = m.t - W;
    if (after < SNAP) {
      this.wantFace(0, DECK + 3, 1);
      this.jawWant = 0;
      this.pitchWant = .16;
      mark.heat = 1; mark.strike(-PIPE_CLEAR, PIPE_CLEAR, 0, PIPE_TOP, false);
      this.toWorld(0, 1.5, 0, this.lookWant);
      if (after > SNAP * .4) this.hazards.push({ box: { x0: -PIPE_CLEAR, x1: PIPE_CLEAR, y0: -2, y1: PIPE_TOP }, cause: 'crush' });
      if (m.beat === 0) { m.beat = 1; voice.slam(.8); this.shake = Math.max(this.shake, .7); this.tossRate -= 3.5; }
      return;
    }
    mark.hide();
    if (after < SNAP + STAY) {
      // Missed: he rears up and peers at the rider's deck. Jump into it.
      if (m.beat === 1) {
        m.beat = 2;
        this.faceSide = this.riderPos.x >= 0 ? 1 : -1; this.faceMode = 'deck';
        this.openWindow('face', STAY);
      }
      if (this.windowKind === 'face') this.leanForFace();
      return;
    }
    if (this.hint === HINTS.pipe || this.hint === HINTS.jump) this.hint = null;
    if (after > SNAP + STAY + .5) this.next();
  }

  private stepDefeat(m: Move): void {
    // He sets the stage level, lets it go into the mist's updraft, and sinks.
    const pose = this.frame.pose;
    this.hint = null;
    this.windowKind = null;
    const to = { x: 0, y: 0, rho: 0 };
    this.restPose(this.round === 1 ? 1 : 3, to);
    this.carry(to, m.t / 2.2, 2.2, pose);
    if (this.crossed(1.2)) voice.collapse(3.5);
    if (m.t > 1.6) {
      for (const side of SIDES) {
        const hand = this.intents[side];
        hand.stage = false; hand.pin = false; hand.follow = 1.2; hand.damping = .7;
        hand.at.set(sideSign(side) * 16, -18 - (m.t - 1.6) * 6, -10);
        copyHandShape(hand.shape, HAND_SHAPES.relaxed);
      }
      this.bodyForce.set(0, -6 - (m.t - 1.6) * 9, -2); this.bodyForced = true;
    }
    if (m.t > 3.4) this.canFinish = true;
  }
}
