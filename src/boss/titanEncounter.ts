import * as THREE from 'three';
import { touchControlsRequested } from '../touch';
import type { WipeoutCause } from '../character/wipeoutPolicy';
import type { Checkpoint, CustomLevelData, Level } from '../level';
import { TITAN_DECK_Y, TITAN_END_X, TITAN_LIP_X, TITAN_STAGE } from '../levels/caldera-vert';
import { LukeActing, LUKE_LAUGH_TIME } from './lukeActing';
import { SPLASH_AT } from './lukeLagoon';
import { reel } from './lukeKnockout';
import { LukeGust } from './lukeGust';
import { LukeSlap, SLAP_DELAY } from './lukeSlap';
import { DROP_LETGO, DROP_SLIP } from './lukeRecoil';
import { colossusVoice as voice } from './calderaVoice';
import { sfx } from '../audio';
import type { BossEncounter, EncounterRider, EncounterShot } from './encounter';
import { BossPlate } from './plate';
import { swatTravel, TitanPipePose } from './titanPipePose';
import { TITAN_SHELF, TitanArena, type TitanMark } from './titanArena';
import { TitanBrood, SCATTER_DELAYS, THROW_DELAYS, type ImpPace } from './titanBrood';
import { MagmaBomb, TitanEmbers } from './titanMagma';
import { DIGITS, FLICK_LOAD, FLICK_SNAP, HAND_SHAPES, SIDES, TitanRig, blendHandShape, copyHandShape, createHandShape, type HandShape, type Side } from './titanRig';
import { StageFrame, placeOnStage, type StagePose, type Vec2 } from './titanStage';

// THE TITAN OF THE CALDERA: a side-on boss fight on one halfpipe stage.
//
// The stage is the level (src/levels/caldera-vert.ts) and never moves in its own space. This file
// moves the WORLD round it (StageFrame): the titan, the caldera and the lens. Whatever that motion
// would do to a rider is handed to the rider as a pull (EncounterRider.frame) or a throw (launch),
// measured from the stage's own motion, so every round's stage behaves the way it is drawn.
//
// Through the three rounds his one weak point is the back of his hand. Each opening is a hand left lying flat
// on a deck under a hovering green sight: stand on it or slam onto it. Nothing else of him can be
// struck, until the finale, where his own rocks, spun back into his mouth, take his last point.
//
// Round 1, THE SEE-SAW. The stage rocks on a pillar. He slaps the deck you are on: the far end kicks up
// and throws whoever stands on it into the air, and the hand stays stuck flat on the deck it hit. Now
// and then his fist drives down into the pipe instead.
// Round 2, THE GRIP. He tears the stage off the pillar and holds it by its west end. It sways and tilts
// on slick decks; the free east end drops into the abyss. His other hand flicks the rider off the stage from
// behind, at the lens, swats a loiterer off the east end and grabs: a grab comes down flat on the east deck
// and stays there.
// Round 3, THE TOSS. He holds the stage by both ends and throws it up and catches it; in the air the
// stage is light and airs float. Each catch, he slaps the deck you are on flat with one hand while the
// other holds the stage. Between tosses he sneezes into the pipe and claps the deck ends.
// Between the rounds, THE BROOD: he wipes his nose on his fist and drops two waves of slime onto the stage.
// A spin flings one off, a jump squashes one. Then his blows resume.
// The finale, THE ERUPTION: two stomps into round three he heaves the stage far over his head and catches
// it (the rider floats until the catch knocks him down), then sneezes blazing lumps of snot at the
// rider. A spin sends a rock back into his face; the third rock he catches in his teeth and spits straight
// back, and the rock that comes back from that one ends him. Nothing of the finale is a hand on a deck.
// Beaten, he lets go of the stage: it falls onto the rock shelf below, rocks and settles, and he topples
// back into the abyss. A beat, and the fight is over.
//
// Something always holds the stage up: the pillar, or a hand on one of its ends; otherwise it is thrown,
// falling, or lying on the rock (Support).
//
// Every blow is announced on the stage first (titanArena marks); every hand that strikes is pinned to
// where the rules say it lands; the colliders a rider stands on are the hands themselves.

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
/** A fist's blow is for a deck: the pipe beside it, and a vert air over its coping, are clear of it. */
const DECK_CLEAR = LIP + .6, OVER_DECK = DECK + .35;
/** A hand laid flat on a deck (a slap, a grab, a slap after a catch): its palm is this wide each side of its
 * middle, and keeps FLAT_LIP from the coping, so it covers the deck from there to past its end (a pop-out low
 * in the hang never meets its side as a wall). Its wrist is behind the stage, its fingers out over the deck's
 * front edge; the back of the hand is the ground stood on, PALM_TOP high (a charged jump from the deck). */
const PALM_HALF = 1.55 * SIZE, FLAT_LIP = 1, PRONE_X = LIP + FLAT_LIP + PALM_HALF, PRONE_Z = -4.2;
const PALM_Y = DECK + .9, PALM_TOP = DECK + 2.05;
const STOMP_PULL = 7.46;
/** How long each round leaves a flat hand down (s): time to come out of the pipe, cross to it and get on. */
const PRONE_TIME = [5.2, 5.4, 4.2] as const;
/** A holding hand's wrist (east; x mirrors for the west): just past the stage's end, under its slab and behind its
 * back face, so the palm cradles the outer bottom corner. A hand on its way to a hold comes this far further out
 * first, round the end of the deck rather than through it. */
const GRIP_X = END + 1, GRIP_Y = -TITAN_STAGE.keel - .9, GRIP_Z = -4.4, GRIP_OUT = 6;
/** A hand pinned to its grip holds the stage while its wrist is this near the grip (m). */
const GRIP_NEAR = 1.5;
/** How long a slapping hand takes from its hold, round the end of the stage, to over the deck (s). */
const SLAP_LEAVE = .65;
/** A clap's wrists: the palms stand up from just over the decks. (Three metres down, as they were, the hands came in
 * through the ends of the stage and stood half sunk in its decks.) */
const CLAP_Y = DECK + .3;
// The flick: the cocked middle finger's knuckle sits this far over the floor at the mark, and this far behind the
// play plane (its curled finger hangs behind the stage's back face, z -3), so the straightened finger crosses the
// plane at a body's height.
const FLICK_Y = 1.45, FLICK_Z = -5.2;
/** The flick's reach: half its width along the stage, and how far over the finger's line its trail still strikes as
 * it is drawn back (a body above that is over it); and how long before the snap its mark stops following the rider. */
const FLICK_HALF = .8, FLICK_OVER = .6, FLICK_LOCK = .5;
/** Where the flick can be laid: the bowl and its walls as far as FLICK_WALL either side (steeper, a body leans off the
 * finger's line), and the decks from FLICK_IN to their ends (the west one short of the hand that holds it). Its mark
 * chases the rider at FLICK_CHASE m/s by blows taken: a rider who keeps moving outruns it, one who stops in the bowl
 * does not. Between a wall's top and its deck the mark hops (FLICK_HOP of its run) rather than resting on the face. */
const FLICK_WALL = 5, FLICK_IN = LIP + 1.1, FLICK_EAST = END - .4, FLICK_WEST = -END + 1.6, FLICK_HOP = .6;
const FLICK_CHASE = [6.5, 8, 9.5] as const;
/** What the flick strikes: a body whose middle line (shins to shoulders) comes within FLICK_REACH of the finger's: a
 * body's half width beside it, and over it unless the feet clear its line by FLICK_REACH less the shins' .4 (0.85 m
 * through the snap's third of a second, which takes a double jump, or a jump drawn out by a spin); and, as the finger
 * is drawn back out of the play plane, within FLICK_TRAIL of its tip. */
const FLICK_REACH = FLICK_HALF + .45, FLICK_TRAIL = 1;
const flatShape = (edit: (shape: HandShape) => void): HandShape => { const shape = createHandShape(HAND_SHAPES.slam); edit(shape); return shape; };
/** A hand slapped down flat, its thumb kept in to the palm: splayed, the thumb lay over the coping into the pipe. */
const FLAT_SLAM = flatShape(shape => { shape.thumb = .75; shape.curl.thumb = [.4, .65, .6]; });
/** Pressed flat on a deck: the fingers hooked down over its front edge, the thumb tucked under the palm. Laid
 * straight out they stood ten metres out of the deck toward the lens. */
const FLAT_HOLD = flatShape(shape => {
  // The long fingers hang over the edge. The two outer pads curl
  // under it, staggered, without moving the load-bearing palm.
  shape.spread = .116; shape.cup = .142; shape.thumb = .95; shape.curl.thumb = [.65, .85, .8];
  shape.curl.index = [.747, .275, .14];
  shape.curl.middle = [.856, .193, .095];
  shape.curl.ring = [.784, .416, .267];
  shape.curl.pinky = [.679, .611, .417];
});
/** Closing on nothing as a grab lands, the thumb kept in as it is pressed flat: the claw's own thumb reached over the
 * coping into the pipe's wall. */
const GRAB_CLAW = (() => { const shape = createHandShape(HAND_SHAPES.claw); shape.thumb = FLAT_HOLD.thumb; shape.curl.thumb = [...FLAT_HOLD.curl.thumb]; return shape; })();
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
// Before the finale, THE HEAVE: he dips the stage deep in both hands, drives it up and lets it fly far over his
// head, and catches it. It falls slower than a body would (HEAVE_GRAVITY against G_WORLD), so whoever rides it
// floats, held by a fifth of the ground's pull; the catch stops it dead in his hands and knocks the rider down.
const G_WORLD = 45;
const HEAVE_DIP = 1.45, HEAVE_DIP_Y = -4.5, HEAVE_THRUST = .35, HEAVE_SPEED = 46, HEAVE_GRAVITY = 36;
/** Where his hands meet the falling stage (its height over the hold), and how far it drives them down. */
const HEAVE_CATCH_Y = 3, HEAVE_GIVE_Y = -3.5;
/** The roll the stage takes in flight, its rider's end up (rad). */
const HEAVE_ROLL = .3;
const HEAVE_PUSH = HEAVE_SPEED / HEAVE_THRUST;
const HEAVE_RELEASE = HEAVE_DIP_Y + .5 * HEAVE_PUSH * HEAVE_THRUST * HEAVE_THRUST;
const HEAVE_FLIGHT = (HEAVE_SPEED + Math.sqrt(HEAVE_SPEED * HEAVE_SPEED - 2 * HEAVE_GRAVITY * (HEAVE_CATCH_Y - HEAVE_RELEASE))) / HEAVE_GRAVITY;
const HEAVE_CATCH_SPEED = HEAVE_SPEED - HEAVE_GRAVITY * HEAVE_FLIGHT;
const HEAVE_STOP = HEAVE_CATCH_SPEED * HEAVE_CATCH_SPEED / (2 * (HEAVE_CATCH_Y - HEAVE_GIVE_Y));
const HEAVE_CATCH = -HEAVE_CATCH_SPEED / HEAVE_STOP;
/** How long the caught stage settles in his hands before the fury (s). */
const HEAVE_SETTLE = 1.25;
/** The stage's own shove and stop (his thrust, his catch, a landing) as a rider feels them, over the ground's own pull
 * (m/s²): as much again as that pull for the heave's, so it presses him with at most twice his weight (in full, a
 * rider on a pipe wall came out of the thrust at 40 m/s), and a hard knock for the drop's landing. */
const HEAVE_FELT = 45, DROP_FELT = 300;
/** A rider floating over a stage in free flight is drawn back down to it above this height, harder the higher
 * (FLOAT_PULL m/s² a metre, and that again squared by FLOAT_STIFF): even at the fastest a rider can rise (52 m/s)
 * he stays under the stage's invisible end walls (19.5 m), and in the shot. */
const FLOAT_CEILING = DECK + 7, FLOAT_PULL = 20, FLOAT_STIFF = 12;
/** The catch's knockdown: how long it waits for a rider in the air to come down, and how fast he turns (rad/s). */
const CATCH_TUMBLE_WAIT = 2.5, CATCH_TUMBLE_SPIN = 7.5;
// After the finale, THE DROP: his grip slips, one hand and then the other go to his face, and the stage falls onto
// the rock shelf below (titanArena), lands on a corner, rocks and settles. A beat, then the results.
const DROP_GRAVITY = 31;
/** The dropped stage as a body: its middle (level), its turn's inertia over its mass (m²), how much of a landing's
 * speed it bounces back with, the rock's grip on it, and the slab's bottom corners (level). */
const DROP_COM: Vec2 = { x: 0, y: -.5 }, DROP_INERTIA = 80, DROP_BOUNCE = .22, DROP_FRICTION = .6;
const DROP_CORNER_X = END, DROP_CORNER_Y = -TITAN_STAGE.keel;
/** The west grip, which the stage hangs from once the east hand has let go (level). */
const _DROP_PIVOT: Vec2 = { x: -GRIP_X, y: GRIP_Y };
/** From the stage at rest to the results (s): the beat. */
const DROP_BEAT = 5.7;
/** The lens on a stage in flight: quicker, and led by the stage's own speed so it never trails it. */
const FLY_RESPONSE = 5, FLY_TALL = 40;
// Between rounds: the brood. Each wave's size and pace (the second of each pair quicker), and how long a wave
// may last before the imps left pop of themselves.
const PACE_EASY: ImpPace = { hop: 1.2, air: .36, ground: .2, reach: 2.8, crouch: .5, lunge: 3.2 };
const PACE_BRISK: ImpPace = { hop: 1.35, air: .33, ground: .14, reach: 3.1, crouch: .42, lunge: 3.5 };
const PACE_FAST: ImpPace = { hop: 1.5, air: .3, ground: .1, reach: 3.3, crouch: .36, lunge: 3.8 };
const BROOD: Record<2 | 3, readonly { count: number; pace: ImpPace }[]> = {
  2: [{ count: 3, pace: PACE_EASY }, { count: 3, pace: PACE_BRISK }],
  3: [{ count: 4, pace: PACE_BRISK }, { count: 4, pace: PACE_FAST }],
};
const BROOD_LIMIT = 30;
const THROW = .95, SCATTER = .8;
const PUNCH_SWING = .18, PUNCH_PLANT = 1.25;
/** Where his round-two hand drops them: spread over the stage, away from the rider. */
const BROOD_SPOTS = [-11.5, -9, -4.6, -1.6, 1.6, 4.6, 9, 11.5] as const;
// The finale: his eyes' height over the pipe, each rock's inhale and flight by rocks returned so far, how far a
// spin reaches for a rock, how fast a returned rock flies home, and how far a rock that lands bursts.
const FACE_Y = DECK + 13;
const VOLLEY_INHALE = [1.05, .9, .8] as const, VOLLEY_FLIGHT = [1.5, 1.28, 1.1] as const, VOLLEY_SPITBACK = .9;
const RETURN_REACH = 3, RETURN_FLIGHT = .5, BLAST_REACH = 1.5;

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
/** A blow's reach: a box a body's upright box must touch, or (disc) a point a body's middle line must come within r
 * of, the line leaning with the ground it stands on (a body on a pipe wall stands square to the wall). */
interface Hazard { box: Box2; cause: WipeoutCause; disc?: { x: number; y: number; r: number }; }

type MoveKind = 'intro' | 'ready' | 'idle' | 'hammer' | 'punch' | 'tear' | 'flick' | 'swat' | 'grab' | 'shift'
  | 'toss' | 'sneeze' | 'brood' | 'heave' | 'fury' | 'volley' | 'defeat';

/** What holds the stage up: the pillar (round 1), a hand on a grip, nothing while it is thrown or falls, the ground
 * it was dropped on. Never 'none' (a test reads it). */
type Support = 'pillar' | 'held' | 'thrown' | 'falling' | 'ground' | 'none';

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
  /** When the move's last beat began (a hand lifting away), in move time. */
  since: number;
  /** Keep the catch for the animation after 'since' switches to the lift. */
  caught?: number;
  /** The rider stomped the hand this move laid down: it is snatched away, not dragged free. */
  stung: boolean;
}

/** Presentation samples the simulation's move and never advances it. */
export type LukeMove = Readonly<Move>;

/** What one hand is told to do this step, before it is carried into the world. */
export interface HandIntent {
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
const _p2: Vec2 = { x: 0, y: 0 }, _q2: Vec2 = { x: 0, y: 0 }, _f2: Vec2 = { x: 0, y: 0 };
const _carry = new THREE.Vector3(), _wait = new THREE.Vector3();

export class TitanEncounter implements BossEncounter {
  readonly plate = new BossPlate({
    id: 'luke',
    // Keep the last pip on the impact clock. Let the face play
    // the same double take as Luke, even through a pause or retry.
    knockedOut: () => this.acting.reaction.gesture.crosses >= .56,
  });
  readonly ready: Promise<void>;
  readonly pipePose = new TitanPipePose(
    alpha => this.acting.slapTime(alpha,this.squeezeTime),
    alpha => this.swept && this.riderDead ? this.time-this.lostAt-(1-alpha)*this.stepDt : -1,
  );
  readonly deathWatch = LUKE_LAUGH_TIME;
  readonly maxHealth = MAX_HEALTH;
  health = MAX_HEALTH;
  get meterHealth(): number { return this.acting.shownHealth(this.health); }
  vulnerable = false;
  defeated = false;
  canFinish = false;
  shake = 0;

  private readonly level: Level;
  private readonly frame = new StageFrame();
  private readonly world = new THREE.Group();
  private readonly rig: TitanRig;
  private readonly acting = new LukeActing();
  private readonly gust = new LukeGust();
  private wipe = -10;
  private previousWipe = -10;
  private wipeLead = 0;
  private shown = 0;
  private readonly arena: TitanArena;
  private readonly checkpoints: Checkpoint[];
  private readonly stageMeshes: THREE.Mesh[] = [];
  private readonly solids: Record<'fistL' | 'fistR' | 'flatL' | 'flatR', Solid>;
  private readonly solidList: Solid[];
  private readonly solidMaterial = new THREE.MeshBasicMaterial({ visible: false });
  private readonly solidGeometry = new THREE.BoxGeometry(1, 1, 1);

  private round = 1;
  private time = 0;
  private move: Move = TitanEncounter.blankMove('intro');
  private pattern = 0;
  private hitStop = 0;
  private impactHold = 0;
  private squeezeTime = 0;
  private cut = true;
  private slick = false;
  private firstHammer = true;
  private firstPunch = true;
  private roundOver = false;
  private riderDead = false;
  private lostAt = -Infinity;
  private lostLook = 1;
  private lostSide = 1;
  private lostToLens = false;
  private swept = false;
  private readonly touch = typeof matchMedia === 'function' && touchControlsRequested();
  private viewport = 720;
  private bankDue = true;

  // The rider, as last seen.
  private readonly riderPos = new THREE.Vector3();
  private readonly drawnRider = new THREE.Vector3();
  private readonly riderPrev = new THREE.Vector3();
  private readonly riderVel = new THREE.Vector3();
  private riderFresh = true;
  private riderSupported = false;
  private riderGuarded = false;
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

  // His lean and look, and the opening: a hand flat on a deck, its back the one place he can be struck.
  private readonly faceWant = new THREE.Vector3();
  private faceControl = 0;
  private faceLean = 0;
  private window = 0;
  private windowKind: 'back' | null = null;
  private windowSide: Side = 'l';
  private readonly faceWorld = new THREE.Vector3();
  private readonly offset = new THREE.Vector3();
  private readonly offsetRate = new THREE.Vector3();
  private readonly offsetWant = new THREE.Vector3();
  private jawWant = 0;
  /** A move that places his whole body itself (rising, sinking) sets this for the step. */
  private readonly bodyForce = new THREE.Vector3();
  private bodyForced = false;
  /** The toss's vertical speed, and the held stage's roll rate (a blow in the finale loosens his grip). */
  private tossRate = 0;
  private tossRhoRate = 0;
  private readonly lookWant = new THREE.Vector3();
  private lookOn = 0;
  private pitchWant = 0;

  // Hands.
  private readonly intents: Record<Side, HandIntent>;
  private readonly idleShapes: Record<Side, HandShape>;
  /** Measured, in level space: each wrist and the box the hand fills. */
  private readonly wristL: Record<Side, THREE.Vector3> = { l: new THREE.Vector3(), r: new THREE.Vector3() };
  private readonly handBox: Record<Side, Box2> = { l: { x0: 0, x1: 0, y0: 0, y1: 0 }, r: { x0: 0, x1: 0, y0: 0, y1: 0 } };
  /** Contact offset (level): the lowest middle of a fist, from the wrist. */
  private readonly knuckleOffset: Record<Side, THREE.Vector3> = { l: new THREE.Vector3(0, -8.4, 0), r: new THREE.Vector3(0, -8.4, 0) };
  /** Measured, in level space: each middle finger's knuckle and tip (the flicking finger). */
  private readonly flickKnuckle: Record<Side, THREE.Vector3> = { l: new THREE.Vector3(), r: new THREE.Vector3() };
  private readonly flickTip: Record<Side, THREE.Vector3> = { l: new THREE.Vector3(), r: new THREE.Vector3() };
  private readonly hazards: Hazard[] = [];
  private readonly marks: TitanMark[];
  // The brood, the finale's rock and the embers both throw.
  private readonly embers = new TitanEmbers();
  private readonly snap = new LukeSlap(.494, 'flick');
  private snapAt = -Infinity;
  private readonly crush = new LukeSlap(.993, 'deck');
  private crushAt = -Infinity;
  private readonly brood: TitanBrood;
  private readonly bomb: MagmaBomb;
  private bombEvent: 'landed' | 'arrived' | null = null;
  /** Each round's brood beaten (rounds two and three): a death after it does not bring it back. */
  private readonly broodDone = [false, false, false, false];
  /** The finale: due once round three's second stomp lands, begun, and how many rocks have come back to him. */
  private finaleDue = false;
  private finale = false;
  private volleyHits = 0;
  /** Waves that ran out of time and popped (a test reads it: every wave should be beaten). */
  private broodTimeouts = 0;
  /** His mouth, in level space. */
  private readonly mouth = new THREE.Vector3();
  /** The flick's mark, as a point on its run (the bowl and the decks laid end to end, the hops between them short). */
  private flickRun = 0;
  /** The flicking hand's learned aim correction (level x, y): what its cocked knuckle missed the mark by. */
  private readonly aimFix: Record<Side, THREE.Vector3> = { l: new THREE.Vector3(), r: new THREE.Vector3() };
  // The heave and the drop.
  /** The stage flies free this step (the heave's flight, the drop's fall): a rider on it is held by what its fall
   * leaves of G_WORLD, and drawn back down over FLOAT_CEILING. */
  private floating = false;
  /** The stage is thrown, falls or lands this step: the lens is quicker and leads it. */
  private flying = false;
  /** The most of the stage's own acceleration a rider feels this step (m/s²). */
  private feltLimit = PSEUDO_LIMIT;
  /** The stage's world velocity (at its middle, eased), for the lens to lead it. */
  private readonly stageVel = { x: 0, y: 0 };
  /** The heave's catch knocks the rider down: seconds left to do it in (he may be in the air), and his turn. */
  private tumbleDue = 0;
  private tumbleSpin = 0;
  /** Where the heave's dip set off from, and the end its flight rolls up (+1 east). */
  private heaveFrom = 0;
  private heaveSide = 1;
  /** The dropped stage as a body: its middle (world), its turn, their rates; the west grip it hangs from while that
   * hand still holds (world); how long it has lain still, and when it came to rest (move time, -1 not yet). */
  private readonly drop = { x: 0, y: 0, rho: 0, vx: 0, vy: 0, w: 0, px: 0, py: 0, still: 0, rest: -1, landed: false };
  /** The dropped slab's two bottom corners against the shelf, this step: from its middle (world), whether in contact,
   * the speed it leaves at, and the push and grip given so far. */
  private readonly dropContacts = [0, 1].map(() => ({ rx: 0, ry: 0, on: false, bounce: 0, jn: 0, jt: 0 }));
  /** When a corner last struck the shelf (encounter time), so its rocking does not drum. */
  private lastThud = -1;
  /** What holds the stage up, as of the last step. */
  private support: Support = 'pillar';

  constructor(level: Level, root: THREE.Object3D, data: CustomLevelData | null) {
    this.level = level;
    this.world.name = 'Titan world';
    this.world.matrixAutoUpdate = false;
    this.rig = new TitanRig({ size: SIZE });
    this.rig.object.position.copy(HOME);
    this.arena = new TitanArena(root, this.rig);
    this.ready = Promise.all([this.rig.ready, this.arena.ready, this.acting.ready, this.plate.ready]).then(() => undefined);
    // The original pipe, slab and kerbs stay in the raycast sets. Hide just their
    // render surfaces. The moving scenery never contributes to collision or grinding.
    root.traverse(object => {
      if ((object as THREE.Mesh).isMesh && data?.components[object.userData.editorIdx]?.grp === 1) object.visible = false;
    });
    this.world.add(this.arena.world, this.rig.object);
    this.brood = new TitanBrood(titanSurfaceY, this.acting, { lip: LIP, end: END });
    this.bomb = new MagmaBomb(this.embers);
    root.add(this.world, this.arena.stage, this.brood.group, this.bomb.group, this.embers.mesh, this.gust, this.crush, this.snap);
    this.marks = this.arena.marks;
    // His checkpoints are the round starts and the finale's: invisible and untouchable, banked by the fight itself.
    this.checkpoints = level.checkpoints.slice(0, 3);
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
    this.solids = { fistL: solid('left fist'), fistR: solid('right fist'), flatL: solid('left flat hand'),
      flatR: solid('right flat hand') };
    this.solidList = Object.values(this.solids);
    level.addCollisionSurfaces(this.solidList.map(s => s.mesh), []);
    const intent = (): HandIntent => ({ stage: false, at: new THREE.Vector3(), aim: new THREE.Vector3(0, 0, 1),
      dorsal: new THREE.Vector3(0, 1, 0), shape: createHandShape(), follow: 2.2, damping: .55, fingerFollow: 3.2, pin: false });
    this.intents = { l: intent(), r: intent() };
    this.idleShapes = { l: createHandShape(), r: createHandShape() };
    this.reset(true);
  }

  private static blankMove(kind: MoveKind): Move {
    return { kind, t: 0, last: -1, windup: 0, side: 'l', s: 1, x: 0, extra: false, beat: 0, since: 0, stung: false };
  }

  // ---- what the game reads -------------------------------------------------------------------

  get phase(): number { return this.round; }
  get frameMatrix(): THREE.Matrix4 { return this.frame.matrix; }
  get frameInverse(): THREE.Matrix4 { return this.frame.inverse; }
  get frameQuaternion(): THREE.Quaternion { return this.frame.quaternion; }
  get checkpointStop(): number { return this.finale ? 3 : this.round - 1; }

  private holdImpact(duration: number, jolt: number): void {
    this.impactHold = this.hitStop = duration;
    this.squeezeTime = 0;
    this.shake = Math.max(this.shake,jolt);
  }

  scaleTime(dt: number): number {
    if (this.hitStop <= 0) return dt;
    // While physics is almost still, let the wrist or face yield under
    // the blow. Decay the lens kick in real time to avoid a repeating
    // wobble over the longer hold on the final volley.
    if (this.impactHold > 0) {
      const held = Math.min(dt,this.impactHold);
      this.impactHold -= held;
      // The pause can end inside a display frame. Let the acting
      // finish its curve in the spare fraction, preserving the fixed
      // hit-stop below. Cap the carry on a dropped frame.
      this.squeezeTime += Math.min(dt,held+1/60);
      this.shake *= Math.exp(-held*6.7);
    }
    this.hitStop -= dt;
    return dt * .06;
  }

  present(alpha: number): void {
    this.frame.present(alpha);
    this.shown = Math.max(0,this.move.t-(1-alpha)*this.stepDt);
    const rider = this.riderDead || this.riderFresh ? undefined : this.drawnRider.copy(this.riderPos)
      .addScaledVector(this.riderVel, (clamp(alpha, 0, 1) - 1) * this.stepDt);
    if (rider) rider.add(this.pipePose.wheelOffset);
    const defeat = this.move.kind === 'defeat' ? this.shown : 0;
    const drops = this.round === 3 ? SCATTER_DELAYS : THROW_DELAYS;
    const m = this.move;
    const volley = m.kind === 'volley' && m.beat <= 1 && !m.extra;
    const sneeze = (m.kind === 'sneeze' || volley) && !this.riderDead ? m.t-m.windup : -10;
    // Sight the return before it strikes. The first catch of the final
    // volley stays in the bite until the faster shot clears his teeth.
    const returning = m.kind === 'volley' && m.beat === 2;
    const spitBack = m.kind === 'volley' && m.extra && m.beat === 1;
    const reply = returning ? Math.min(0,this.shown-m.since+this.stepDt-RETURN_FLIGHT*(m.extra ? .8 : 1)) :
      spitBack ? Math.max(0,this.shown-m.since+this.stepDt) : -10;
    // The second wave starts on a fixed tick. Its lead-in can end a
    // fraction of a tick earlier, with his fist already against his nose.
    const wipe = Math.abs(this.wipe-this.previousWipe) < .1 ?
      THREE.MathUtils.lerp(this.previousWipe,this.wipe,alpha) : this.wipe;
    const performancePose = this.acting.sample(alpha, wipe, defeat, drops, sneeze, volley,
      this.health, reply, spitBack || (returning && this.volleyHits === 2 && !m.extra),
      returning ? 0 : this.squeezeTime, m);
    const swing = this.shown-m.windup;
    // Lift his chin clear of his chest for the roar, then square up a
    // little on each inhale. His eyes stay on the growing glob.
    if (m.kind === 'fury') {
      const roar = smooth((this.shown-.3*m.windup+.13)/.34) * (1-smooth((swing+.6)/.53));
      performancePose.pitch -= .425 * roar;
      performancePose.yaw -= .023 * (rider?.x ?? this.riderPos.x) * roar;
    } else if (volley && rider) performancePose.yaw -= .012 * rider.x * performancePose.snort;
    performancePose.press = m.kind === 'punch' ? m.s * smooth(swing/PUNCH_SWING) *
      (1-smooth((swing-PUNCH_SWING-PUNCH_PLANT)/.368)) : 0;
    this.rig.present(alpha, this.frame.inverse, defeat, rider, performancePose);
    this.world.matrix.copy(this.frame.inverse);
    this.world.matrixWorldNeedsUpdate = true;
    this.brood.present(alpha, this.rig.wipe, drops);
    const now = this.time - (1-alpha)*this.stepDt;
    this.gust.present(sneeze-(1-alpha)*this.stepDt, this.rig.nostrils, volley, now);
    const flight = this.riderDead && this.lostToLens ? now-this.lostAt : 0;
    const closeUp = smooth((flight-.07)/.413)*(1-smooth((flight-2.43)/.81));
    this.arena.present(alpha, defeat, rider, this.pipePose.head, this.brood.feet, closeUp);
    const lead = this.bomb.state === 'back' ?
      this.bomb.returnLead(alpha,this.stepDt,this.squeezeTime) : performancePose.impactLead;
    this.bomb.present(alpha,performancePose.time,this.rig.nostrils[this.volleyHits%2],this.rig.lips,
      m.extra,this.stepDt,lead,performancePose.recoil.catchTime);
    if (this.bomb.state === 'held' || this.bomb.state === 'fly' || this.bomb.state === 'back')
      this.rig.trackLob(this.bomb.group.position,smooth(this.shown/.38));
    this.embers.present(alpha,this.rig.lips,lead,this.bomb.origin);
    this.crush.presentBurst(now - this.crushAt);
    this.snap.presentBurst((now - this.snapAt)*1.49);
  }

  setViewport(height: number): void { this.viewport = height; }
  consumeCameraCut(): boolean { const cut = this.cut; this.cut = false; return cut; }

  shot(rider: THREE.Vector3, eye: THREE.Vector3, target: THREE.Vector3, aspect: number): EncounterShot {
    const shot = this.solveShot(this.frame.drawnPose, rider, eye, target, aspect);
    const size = 2*(eye.z-target.z)*Math.tan(shot.fov*Math.PI/360);
    if (this.touch && !this.riderDead && !this.riderFresh && aspect < 1.296) {
      this.arena.lightRider(this.pipePose.head,smooth((1.296-aspect)/.527)*smooth((size-26)/19));
    }
    if (this.touch && aspect < 1) {
      // The touch lens also raises the horizon. Tilt up for the crown
      // and keep the eyes below the meter, without moving the camera
      // through the sight line between the board and the fingertips.
      target.y += .293*(1-aspect)*size;
      // Carry the climb from the lifted pipe through the first wipe
      // of round three. The arm crosses just where a jump crests.
      // Work in angles so the dolly can keep following the knuckles.
      const m = this.move;
      const first = this.round === 3 && (m.kind === 'idle' || m.kind === 'ready' ||
        (m.kind === 'brood' && m.x === 0 && m.beat !== 2));
      if (!this.riderDead && (m.kind === 'shift' || first)) {
        // Match stepShift's carry and wait before the scatter.
        const w = m.kind === 'shift' ? this.shown-2.9-.7-SCATTER : this.acting.reaction.wipe;
        const climb = smoother((w+3.268)/2.396)*(1-smoother((w+.063)/2.536));
        const lift = climb*(1-smooth((aspect-.53)/.464))*(m.kind === 'ready' ? smooth(this.shown/.67) : 1);
        const depth = (eye.z-target.z)*lift;
        eye.x += depth*.519;
        eye.y += depth*.599;
        target.y += size*.154*lift;
        // Make up the distance added by the oblique view.
        eye.lerp(target,.151*lift);
      }
    }
    return shot;
  }

  /** The shot on a pose of the stage, round the rider's world point. */
  private solveShot(pose: Readonly<StagePose>, rider: THREE.Vector3, eye: THREE.Vector3, target: THREE.Vector3, aspect: number): EncounterShot {
    placeOnStage(pose, 0, 3.5, _p2);
    // The whole stage and both his hands in frame on any screen, the rider never lost off the top. On a wide
    // screen his crown may leave the frame: framed whole, a rider a twentieth of the screen tall was too
    // small to read against him.
    // A stage in flight (thrown, dropped) is followed closer and led by its own speed: at the ordinary response the
    // lens trailed it by its speed over 2.4, 19 m behind a stage at 46 m/s, and lost the rider off the frame.
    const m = this.move, t = Math.min(this.shown,m.t);
    // Let the lens pick up the extra height and lead over several
    // frames. The actual stage goes into (or out of) flight in one.
    const raised = this.round === 3 ? 1 : m.kind === 'shift' ? smoother((t-2.03)/.84) : 0;
    const settle = m.kind === 'heave' && m.beat === 4 ? smooth((HEAVE_SETTLE-(t-m.since))/.514) : 1;
    const flying = this.flying && (m.kind === 'heave' || m.kind === 'defeat') ? smooth(t/.279)*settle : 0;
    const tall = THREE.MathUtils.lerp(31+5*raised,FLY_TALL,flying);
    const response = THREE.MathUtils.lerp(2.4,FLY_RESPONSE,flying);
    // CameraPortraitFraming already widens an upright touch viewport
    // to a square and gives the extra height to the controls below.
    // Backing up a second time shrinks the rider to half his size.
    const aperture = Math.max(this.touch ? 1 : .3, aspect);
    const height = Math.max(tall, 46 / aperture);
    const fov = 24;
    const distance = height / 2 / Math.tan(THREE.MathUtils.degToRad(fov / 2));
    const lead = flying / FLY_RESPONSE;
    const cx = _p2.x + (rider.x - _p2.x) * .2 + this.stageVel.x * lead;
    const above = clamp(rider.y - (_p2.y + 4), 0, 30);
    const cy = _p2.y + 7 + 1.5*raised + above*(.3+.15*flying) + this.stageVel.y*lead;
    target.set(cx, cy, 0);
    eye.set(cx, cy + distance * .05, distance);
    // Hold the playing shot through attacks and parry windows.
    // Direct the camera only when the rider has a safe beat.
    if (m.kind === 'sneeze' && !this.riderDead) {
      // Make room above the diadem as he draws breath. Keep the
      // same angle and scale, and ease back down ahead of the gust.
      const h = 2.41*smooth((t-m.windup+1.184)/.736)*(1-smooth((t-m.windup+.31)/.469));
      const lift = h*(1-smooth((height-36)/5));
      target.y += lift;
      eye.y += lift;
    }
    const nose = this.rig.nose;
    const focus = placeOnStage(pose,nose.x,nose.y,_q2);
    // A phone has much more headroom. Let the face fill the space
    // between moves while the riding shot still shows both lips.
    const portrait = 1-smooth((aperture-.58)/.72);
    if (this.riderDead && !this.defeated) {
      // Hold the fatal blow, then push in from the player's end of the
      // stage. Ease the response from zero so a death during a close-up
      // carries on from that shot. A lens impact keeps its own camera.
      const age = this.time-this.lostAt;
      if (this.lostToLens) {
        // Stay locked for the flight, the splat and the full slide down
        // the glass. Then find his grin beside the centre of the crack.
        const reveal = smooth((age-3.02)/1.21);
        const wall = smooth((aperture-.79)/.93);
        const span = Math.max(17.84,24.5/aperture);
        const lens = 28.2, side = this.lostSide;
        const depth = span*.5/Math.tan(lens*Math.PI/360);
        target.set(focus.x+side*7.18*wall,focus.y-2.18-3.97*(1-wall),-2.117);
        eye.set(target.x-side*wall*(7.62-5.41*reveal),target.y-3.18,target.z+depth);
        return { fov: lens, response: 3.17*reveal, near: 4.25 };
      }
      const follow = smoother((age-.16)/.756);
      const arc = smoother((age-.56)/3.97), punchIn = smooth((age-.7)/1.96);
      const release = smoother((age-4.32)/1.13);
      const side = this.lostSide;
      // Give the jaw room on the second laugh. The forehead leads
      // the arc up, but the lower fangs and chin must stay in shot.
      const throwBack = smooth((age-2.286)/1.071)*(1-smooth((age-4.28)/.623));
      const span = Math.max(20.4-5.5*punchIn+1.907*throwBack+2.5*release,
        (27-5.8*punchIn+3*release-3.87*portrait)/aperture);
      const lens = 26+4*punchIn;
      const depth = span*.5/Math.tan(lens*Math.PI/360);
      target.set(focus.x*.91,focus.y-.72+1.05*arc-1.233*throwBack,-3.59);
      eye.set(target.x+side*(8.7-15.2*arc),target.y-7.32+5.9*arc,target.z+depth);
      return { fov: lens, response: 3.87*follow, near: 4.25 };
    }
    const push = (k: number, x: number, y: number, z: number, high: number, width: number,
      lens: number, slide: number, tilt: number): EncounterShot => {
      let span = Math.max(high,width/aperture);
      // During the reveal the player can already skate. Keep enough floor
      // below the board even if they drop in during the shot.
      if (m.kind !== 'defeat') {
        const dx = Math.abs(rider.x-x)+1.3, dy = Math.abs(rider.y+1.26-y)+2.41;
        const full = Math.max(span,dy*2.26,dx*2.31/aperture);
        span = Math.min(full,span*1.224);
        // The board can drop a full wall during the nose wipe. Allow
        // for the camera's follow time before the rider reaches the flat.
        const below = this.wipe > -1.97 ? 1.97 : 1.1;
        y = clamp(y,rider.y+3.84-span*.427,rider.y+span*.427-below);
        x = clamp(x,rider.x-span*aperture*.422,rider.x+span*aperture*.422);
      }
      const depth = span*.5/Math.tan(lens*Math.PI/360);
      target.lerp(_v.set(x,y,z),k);
      eye.lerp(_u.set(x+slide,y+tilt,z+depth),k);
      // Match the playing camera's speed at both ends of the push.
      // A fast follow rate right up to the cut used to halve the speed
      // of the pullback in a single frame.
      const follow = m.kind === 'heave' ? response : THREE.MathUtils.lerp(response,5.4,smooth(k/.247));
      return { fov: fov+(lens-fov)*k, response: follow+(8.1-follow)*k, near: 4.25 };
    };
    if (m.kind === 'intro') {
      // Over the west coping, almost at board height. Arc across his
      // rising face and pull clear in time to see the first warning.
      const arc = smoother(t/3.19);
      const hero = smooth((t-1.27)/1.58);
      const lift = smooth((t-1.46)/1.52);
      // From a phone the gap under the pipe is in shot. Start
      // tight on the rider beside the hand. Pull around the pillar
      // as the crown peeks over the lip.
      const narrow = this.touch ? 1-smooth((aspect-.736)/.264) : 0;
      const west = narrow*(1-smoother((t-1.014)/.841));
      const x = -6.37+3.06*arc-5.28*west;
      // Hold the bottom of the stage below frame until he peeks over
      // the coping. Otherwise the smile arrives beneath it before the eyes.
      const y = 9.57 + 4.32*lift-2.97*west;
      const easeOut = 1-smoother((t-2.66)/.95);
      // On a tall screen, open on the rider at the lip. Widen to the
      // whole spread once Luke's chin is safely behind the stonework.
      const width = 31.8-5.8*hero;
      const high = 21.7-3.48*hero-10.84*west;
      const reveal = THREE.MathUtils.lerp(Math.min(width,(21.7-10.84*west)*aperture),width,smoother((t-1.42)/.93));
      const around = narrow*(1-smoother((t-1.42)/1.176));
      const slide = THREE.MathUtils.lerp(-9.3+11.67*arc,-x+1.27-2.13*west,around);
      return push(easeOut,x,y,-.83-4.17*hero,high,reveal,
        25.8+5.6*hero-12.32*west,slide,-5.77-3.84*hero+1.84*west);
    }
    // Ride the ricochet off the deck into his cheek. Track the hand's
    // side of the face until impact, then look across to the recoil.
    // The shorter grab recovery has to clear before the next finger flick.
    const { slap, hand, recovery } = this.acting.reaction;
    const age = slap+SLAP_DELAY;
    const grab = recovery !== 'free';
    if (age >= 0 && age < (grab ? .907 : 1.35) && (grab || m.kind === 'hammer' || m.kind === 'toss')) {
      const side = sideSign(hand);
      // A grab lifts the deck to eye level. Come over the knuckles
      // here so the skater drops below them rather than riding a finger
      // across the screen. Ease back into the warning for the flick.
      const end = grab ? .907 : m.kind === 'hammer' ? 1.02 : 1.35;
      const carry = recovery === 'carry';
      const hold = carry ? .451 : grab ? .408 : .493;
      const k = smooth(age/.354)*(1-smoother((age-hold)/(end-hold)));
      const pan = smoother((age-.207)/.57);
      const lower = smooth((age-.536)/.246);
      // Cross the forearm on a diagonal. The camera sees between the
      // cuff and the airborne board for the instant of contact, then
      // comes back down the arm as the skater lands.
      const cross = smooth(age/.344)*(1-smoother((age-.471)/.342));
      const toss = m.kind === 'toss';
      const strike = this.acting.reaction.recoil.heel;
      const accent = strike*cross;
      const y = focus.y-(grab ? .835 : 1.77)-1.95*lower + cross*(grab ? .7 : 1.72) - .436*accent;
      const slide = (carry ? 3.41+7.06*pan : 8.71-7.89*pan) +
        (carry ? 4.7 : grab ? 7.6 : toss ? 3.6 : 9.9)*cross-(grab ? 4.18 : 7.53)*accent;
      const tilt = (carry ? 26.35 : grab ? 21.4+10.6*cross :
        toss ? .83+11.46*cross : -6.84+16.32*cross)+(grab ? 4.17 : 7.53)*accent;
      // A narrow frame backs the lens away to fit the swing. Carry
      // the orbit out with it to preserve the angle over the wrist.
      // On the high grabs come a little closer and higher so Bone Man
      // reads against the chest, clear of the open hand.
      const high = carry ? 18.12 : 18.8;
      const width = 28.2-(grab ? 14.1 : 11.05)*portrait;
      const back = Math.max(0,width/(aperture*high)-1);
      const shot = push(k,focus.x+side*(4.5-5.35*pan),y,grab ? -5.39 : -2.21,
        high,width,28.1-1.29*cross,side*slide*(1+back),tilt*(1+back*(grab ? 1.32 : 1)));
      // On a phone the overhead swing can tuck his crest under the
      // portrait. Tilt about the eye, keeping the board clear of the hand.
      if (this.touch && aspect < 1 && !toss) {
        const room = (1-smooth((aspect-.525)/.475))*k;
        target.y += room*(grab ? 4.69 : 2.49);
      }
      return shot;
    }
    if (m.kind === 'tear' || m.kind === 'shift') {
      // Approach the hand closing on the lip, dip below it for the
      // break and rise with the pipe to reveal both ends again.
      const tear = m.kind === 'tear';
      const side = tear ? -1 : 1;
      const rise = smoother((t-1.16)/(tear ? 2.1 : 1.425));
      // The last palm is still coming off his cheek as the shift
      // begins. Let that shot return before following his other hand.
      const wait = tear ? 0 : .216;
      const k = smooth((t-wait)/(.861-wait))*(1-smoother((t-(tear ? 2.563 : 1.831))/1.05));
      const grip = placeOnStage(pose,side*GRIP_X,GRIP_Y,_f2);
      const x = THREE.MathUtils.lerp(grip.x*.72,focus.x*.69,rise);
      const y = THREE.MathUtils.lerp(grip.y+(tear ? 12.18 : 9.15),focus.y-(tear ? 1.1 : .17),rise);
      return push(k,x,y,-1.34,(tear ? 27.24 : 26.11)+.946*rise,33.57+4.1*rise-6.3*portrait,30.4,
        side*(14.9-18.1*rise),-8.68+10.6*rise);
    }
    if (m.kind === 'heave' && t < HEAVE_DIP) {
      // Drop into the crouch with Luke and leave time to see the launch.
      const k = smooth(t/.55)*(1-smoother((t-.681)/.66));
      return push(k,cx,cy-1.42,-1.53,23.4,36.6,32.3,this.heaveSide*9.12,-9.86);
    }
    if (m.kind === 'heave' && t >= HEAVE_DIP) {
      // From underneath the falling pipe we can see the catch coming.
      // Track its travel all the way through the arc and return to
      // playing height before his hands close around the stage.
      const flight = t-HEAVE_DIP-HEAVE_THRUST;
      const rise = smoother((flight+.12)/1.13);
      const fall = smoother((flight-HEAVE_FLIGHT+1.278)/1.125);
      const k = rise*(1-fall);
      const arc = smoother(flight/HEAVE_FLIGHT);
      const y = cy-21.194+.056*above;
      // On a near-square screen the reach is wider than the slab.
      // Follow the loft from farther underneath so the palms fan
      // out on both sides and the pipe clears the eyes at its apex.
      const room = 1-smooth((aperture-1)/.58);
      // The lead used for a free-flying pipe can pin it to the
      // screen over those first few metres. Stay with Luke through
      // release and keep both of his upturned palms in the catch.
      const leave = smoother((flight+.216)/.465)*(1-smoother((flight-.161)/.461));
      const gather = smoother((flight-1.826)/.493)*(1-smoother((flight-2.293)/.396));
      const hold = 9.831*leave + 6.581*gather;
      eye.y -= hold;
      target.y -= hold;
      // The offset for a wide screen pushes a thumb out of a phone
      // shot as the rider passes it. Let the hands frame his flight,
      // drifting closer as the wrists come back under the pipe.
      const swing = smooth((flight-.13)/.346)-smooth((flight-.643)/.463);
      const under = smooth((flight-.903)/.48)-smooth((flight-1.778)/.546);
      const centre = cx*.786*(1-room)+this.heaveSide*(2.29*swing-3.215*under)*room;
      const spread = smooth((flight+.079)/.23)-smooth((flight-.41)/.47);
      eye.z += (19*spread+8.46*under)*room;
      const close = smoother((flight-.593)/.658)*(1-smoother((flight-1.292)/.414));
      const span = 43.7+(23.69-11.14*close)*room;
      const track = this.heaveSide*(12.9-25.8*arc)*(1-.641*room);
      return push(k,centre,y-hold,0,42.3,span,29.6,track,-10.946-13.97*room);
    }
    if (m.kind === 'fury') {
      const u = t/m.windup;
      const arc = smoother((u-.12)/.789);
      const k = smooth(u/.29)*(1-smoother((u-.567)/.404));
      // His jaw lifts several metres in the roar. Widen with the
      // inhale, keeping his eyes above the glow and the rider below it.
      const room = smoother((u-.167)/.208);
      return push(k,focus.x,focus.y-1.04,-2.73,22.43+3.57*room,27.3-8.3*portrait,31.5,-10.16+17.98*arc,-9.61+4.46*arc);
    }
    if (this.wipe > -1.97 || m.kind === 'brood') {
      // A modest push during each wave. Follow the knuckles in world space,
      // so the hand crossing the face carries the lens along the same arc.
      const rub = this.rig.wipe;
      const w = this.acting.reaction.wipe;
      // The last snarl leads back to the full pipe. A new wave
      // stays close, following the hand across his nose instead.
      const last = m.kind === 'brood' && m.beat === 2 && m.x+1 >= BROOD[this.round === 2 ? 2 : 3].length;
      const active = m.kind === 'brood' ? last ? 1-smoother((t-m.since-.317)/.924) : 1
        : smooth((w+1.97)/.64)*smooth(t/.418);
      const follow = rub.reach*smooth((w+1.41)/.49)*(1-smooth((w+.44)/.61));
      const cutIn = smooth((w+1.65)/.72)*(1-smoother((w+.66)/.86));
      const hand = placeOnStage(pose,rub.knuckle.x,rub.knuckle.y,_f2);
      const trackX = focus.x + clamp(hand.x-focus.x,-12,16)*follow*.5;
      const trackY = focus.y + clamp(hand.y-focus.y,-3.1,5)*follow*.52;
      const x = cx+(trackX-cx)*cutIn*.89;
      const y = cy-1.52+cutIn*(trackY-cy+.62);
      const side = this.round === 2 ? -1 : 1;
      // Orbit up over the pipe as the fist arrives. On a tall phone
      // the extra parallax separates a jump from the wrist and cuff.
      const narrow = this.touch ? 1-smooth((aspect-.53)/.464) : 0;
      const lift = narrow*smoother((w+1.941)/1.406)*(1-smoother((w-.374)/1.733));
      const arc = lift*smoother((w+1.876)/1.963)*(side < 0 ? 23.24 : -9.5);
      return push(active,x,y,-2*cutIn,tall*.846-8.1*cutIn,40.4-(9.6+6.5*portrait)*cutIn,
        25+2.6*cutIn,(side*4.6+hand.x*.073*follow)*cutIn+arc,1.81-5.91*cutIn+18.28*lift);
    }
    if (m.kind === 'volley' && m.beat === 4) {
      const age = t-m.since;
      const k = smooth(age/.285)*(1-smoother((age-.41)/.862));
      const side = this.volleyHits === 1 ? 1 : -1;
      return push(k,focus.x,focus.y-.84,-2.02,18.41,27.1-6.6*portrait,28.6,side*(8.21-6*smooth(age/1.17)),-6.8);
    }
    if (m.kind === 'defeat' && t >= 4.64) {
      // Drop to the shelf and arc around the winner. Anchor to the
      // stone, so a rider still pumping the walls can't tip the lens
      // away from the face floating behind him.
      const arc = smoother((t-4.64)/3.81);
      const k = smoother((t-4.64)/2.25);
      const base = _p2.y-3.5;
      const air = smooth((rider.y-base-6.4)/12.8);
      const x = _p2.x + (rider.x-_p2.x)*.176;
      const y = base + 7.54 + 2.36*air;
      const high = Math.max(20.93+2.45*air, (rider.y-y+2.48)*2.54);
      const wide = Math.max(27.68-5.62*portrait, (Math.abs(rider.x-x)+1.41)*2.46);
      return push(k,x,y,-1.82,high,wide,30.21,m.s*(-9.95+18.13*arc),1.87+2.76*air);
    }
    if (m.kind === 'defeat') {
      // See the knockout before widening to catch *both* the rider and
      // Luke falling after him, then settle at the landing for the splash.
      const wide = smoother((t-.56)/.994);
      const release = 3.641+.551*portrait;
      const k = smooth(t/.347)*(1-smoother((t-release)/(4.64-release)));
      const bottom = _p2.y-7;
      const top = Math.max(bottom+34,focus.y+10.6);
      // Give the board some space below its wheels through the first
      // lurch, especially if the rider parried from the far lip.
      const reach = smoother((t-1.724)/.617)*(1-smoother((t-3.46)/.878));
      // Rise with the escaping hands. Splitting the extra span
      // above and below leaves room for the rebound off the shelf.
      const flail = smoother((t-1.813)/.653)*(1-smoother((t-3.895)/.564));
      const y = THREE.MathUtils.lerp(focus.y-.846,(bottom+top)*.5-.715,wide)+1.49*reach+1.209*flail;
      const span = THREE.MathUtils.lerp(23.83,top-bottom+4,wide)+4.36*reach+1.73*flail;
      // The last return can come from the floor or either lip. Open
      // the frame downwards if the rider starts low on the falling side.
      const room = Math.max(0,y-rider.y-span*.342)*(1-smoother((t-1.576)/.49));
      const x = focus.x*(1-wide);
      const crop = Math.max(0,Math.min(9.63,36-2.54*(Math.abs(rider.x-x)+1.34)));
      const arms = smoother((t-1.743)/.713);
      const width = 36+10*wide-portrait*crop*(1-wide)+(17.12+9.38*portrait)*arms;
      return push(k,x,y-.63*room,-2.37,span+room,width,
        27.6,-3.62+7.37*wide,-3.16+6.817*wide);
    }
    return { fov, response, near: 4.25 };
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
      this.broodDone.fill(false); this.finale = false;
    } else if (!this.defeated) {
      if (this.finale) { this.round = 3; this.health = 1; } else {
        // Back to the start of the round the blows so far have reached (a round won but not yet begun counts).
        this.round = clamp(1 + Math.floor((MAX_HEALTH - this.health) / 3), 1, 3);
        this.health = ROUND_HEALTH[this.round - 1];
      }
    }
    this.finaleDue = false;
    this.startRound(this.round, hard ? 'intro' : this.defeated ? 'defeat' : this.finale ? 'fury' : 'ready', true);
  }

  /** A debug stop: rounds one to three from their starts, or (4) the finale, from the heave that opens it. */
  debugRound(round: number): void {
    const r = clamp(Math.round(round), 1, 4);
    this.defeated = false; this.canFinish = false; this.finaleDue = false;
    this.finale = r === 4;
    for (let n = r; n <= 3; n++) this.broodDone[n] = false; // (a round warped to opens with its brood)
    this.health = r === 4 ? 1 : ROUND_HEALTH[r - 1];
    this.startRound(Math.min(3, r), r === 4 ? 'heave' : 'ready', true);
  }

  private startRound(round: number, opening: MoveKind, settle: boolean): void {
    if (settle) { this.plate.restart++; this.acting.reset(); this.previousWipe = this.wipe = -10; }
    this.round = round;
    this.roundOver = false;
    this.pattern = 0;
    this.arena.setRound(round);
    if (this.defeated && round > 1) this.arena.showShelf();
    this.setSlick(round > 1);
    this.rho = 0; this.rhoRate = 0; this.pressing = 0; this.bounce = 0; this.bounceRate = 0;
    this.swayT = 0; this.swayGain = 0; this.swayPhase = 0; this.swayAmp = .1; this.jolt = 0; this.joltRate = 0;
    this.tossY = 0; this.tossRho = 0; this.tossRate = 0; this.tossRhoRate = 0; this.breath = 0; this.breathRate = 0;
    this.window = 0; this.windowKind = null; this.vulnerable = false;
    this.brood.clear(); this.bomb.clear(); this.embers.clear(); this.bombEvent = null;
    this.snapAt = -Infinity; this.snap.visible = false;
    this.swept = false;
    this.crushAt = -Infinity; this.crush.visible = false;
    this.gust.reset();
    this.impactHold = this.squeezeTime = 0;
    this.volleyHits = 0;
    this.rig.glow.maw = 0; this.rig.glow.rage = this.finale ? .3 : 0;
    this.faceControl = 0; this.faceLean = 0; this.jawWant = 0; this.pitchWant = 0;
    // Carry the aim from the last frame of the lift into the pause.
    if (settle) this.lookOn = 0;
    this.loiter = 0; this.lift = 0;
    this.floating = false; this.flying = false; this.feltLimit = PSEUDO_LIMIT; this.tumbleDue = 0;
    this.stageVel.x = this.stageVel.y = 0;
    this.drop.rest = -1; this.drop.still = 0; this.drop.landed = false;
    this.rig.glow.back.l = this.rig.glow.back.r = 0;
    this.rig.glow.eyes = .55;
    this.hazards.length = 0;
    for (const mark of this.marks) mark.hide();
    for (const solid of this.solidList) solid.park();
    this.bankDue = true;
    this.move = TitanEncounter.blankMove(opening);
    if (opening === 'fury') this.move.windup = 1.6;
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
      this.riderDead = false;
      this.pipePose.gust = null;
    }
  }

  dispose(): void {
    this.setSlick(false);
    for (const solid of this.solidList) {
      solid.mesh.removeFromParent();
      const at = this.level.groundMeshes.indexOf(solid.mesh);
      if (at >= 0) this.level.groundMeshes.splice(at, 1);
    }
    this.solidGeometry.dispose(); this.solidMaterial.dispose();
    this.acting.reset();
    this.brood.dispose(); this.bomb.dispose(); this.embers.dispose();
    this.snap.removeFromParent(); this.snap.dispose();
    this.crush.removeFromParent(); this.crush.dispose();
    this.gust.dispose();
    this.arena.dispose();
    this.rig.dispose();
    this.world.removeFromParent();
  }

  get diagnostics(): Record<string, unknown> {
    const pose = this.frame.committed;
    return {
      kind: 'titan', round: this.round, health: this.health, move: this.move.kind, moveT: +this.move.t.toFixed(2),
      windup: this.move.windup, target: +this.move.x.toFixed(2), vulnerable: this.vulnerable, window: this.windowKind,
      defeated: this.defeated, canFinish: this.canFinish,
      pose: { x: +pose.x.toFixed(3), y: +pose.y.toFixed(3), rho: +pose.rho.toFixed(4) },
      hazards: this.hazards.map(h => ({ ...h.box, cause: h.cause })),
      solids: this.solidList.filter(s => s.active).map(s => ({ name: s.mesh.name, ...s.box })),
      slick: this.slick, lift: +this.lift.toFixed(2), pressing: this.pressing, viewport: this.viewport,
      windowSide: this.windowSide, windowLeft: +this.window.toFixed(2), side: this.move.s, extra: this.move.extra,
      beat: this.move.beat,
      imps: this.brood.diagnostics, broodDone: this.broodDone.slice(2), broodTimeouts: this.broodTimeouts,
      finale: this.finale, volleyHits: this.volleyHits,
      support: this.support, holds: this.holdingHands(), floating: this.floating, flying: this.flying,
      feltLimit: this.feltLimit, tumbleDue: +this.tumbleDue.toFixed(2),
      drop: { x: +this.drop.x.toFixed(2), y: +this.drop.y.toFixed(2), rho: +this.drop.rho.toFixed(3), landed: this.drop.landed,
        rest: +this.drop.rest.toFixed(2) },
      bomb: { state: this.bomb.state, x: +this.bomb.pos.x.toFixed(2), y: +this.bomb.pos.y.toFixed(2),
        tx: +this.bomb.to.x.toFixed(2), ty: +this.bomb.to.y.toFixed(2) },
      mouth: this.mouth.toArray().map(v => +v.toFixed(2)),
      rig: this.rig.diagnostics,
    };
  }

  // ---- the rider -----------------------------------------------------------------------------

  interact(dt: number, rider: EncounterRider): void {
    const p = rider.position;
    if (this.riderFresh) { this.riderPrev.copy(p); this.riderFresh = false; }
    const prevY = this.riderPrev.y;
    this.riderVel.copy(p).sub(this.riderPrev).divideScalar(Math.max(1e-4, dt));
    this.riderPrev.copy(p);
    this.riderPos.copy(p);
    this.riderSupported = rider.supported;
    this.riderGuarded = rider.guarded;
    if (this.pipePose.gust) this.pipePose.followGust(rider, dt, titanSurfaceY(p.x));
    if (this.bankDue) {
      const stop = this.checkpointStop;
      rider.bank(stop === 0 ? null : this.checkpoints[stop - 1] ?? null);
      this.bankDue = false;
    }
    if (!rider.alive) { this.riderDown(); return; }
    this.riderDead = false;
    this.applyFrame(dt, rider);
    const m = this.move;
    if (m.kind === 'sneeze' && m.beat === 1 && m.t >= m.windup+.163 && m.t < m.windup+.43 &&
        !rider.guarded && !rider.holding && Math.abs(p.x) < PIPE_CLEAR && p.y < PIPE_TOP) {
      const side = Math.abs(p.x) < .12 ? m.s : Math.sign(p.x);
      const reach = 1-Math.abs(p.x)/PIPE_CLEAR;
      rider.rebound(side*(8.4+5.4*reach), 17+4.2*reach);
      this.pipePose.blowAway(rider);
      m.beat = 2; // One impulse, even at a slow simulation rate.
      sfx.play('woosh2', .81, .84, 0);
    }
    // The heave's catch knocks him down where he stands, or where he comes down: once. One already down (or
    // getting up, still shaken) is spared a second fall.
    if (this.tumbleDue > 0 && rider.alive) {
      if (rider.guarded) this.tumbleDue = 0;
      else if ((rider.supported || rider.holding) && rider.tumble(this.tumbleSpin)) this.tumbleDue = 0;
    }
    if (rider.alive) this.applyHazards(rider);
    if (rider.alive && !this.defeated) this.brood.contact(rider, prevY);
    if (rider.alive) this.applyRock(rider);
    // (a blow kills on this step, and a dead rider is not stepped again until he stands back up)
    if (!rider.alive) { this.riderDown(); return; }
    this.applyHits(rider);
  }

  /** The finale's rock against the rider: a spin within reach sends it back at him; walked into, it bursts. */
  private applyRock(rider: EncounterRider): void {
    const rock = this.bomb;
    if (rock.state !== 'fly' || this.defeated) return;
    const p = rider.position, d = Math.hypot(rock.pos.x - p.x, rock.pos.y - (p.y + .9));
    if (rider.spinning && d < RETURN_REACH) {
      rock.sendBack(this.mouth, RETURN_FLIGHT * (this.move.extra ? .8 : 1),p);
      sfx.play('fruitSpun', 1, .75, 0);
      sfx.play('boulderCameraHit2', .45, 1.5, .05);
      this.holdImpact(Math.max(this.hitStop,.07),.35);
      return;
    }
    if (!rider.guarded && d < rock.radius + .45) {
      this.burstRock();
      rider.kill('blast', rock.pos);
    }
  }

  /** The rider is down. Luke laughs and stops reading the deck under him. */
  private riderDown(): void {
    if (!this.riderDead) {
      this.lostAt = this.time;
      this.lostLook = this.rig.body.lookWeight;
      this.lostSide = this.riderPos.x < 0 ? -1 : 1;
      this.lostToLens = this.move.kind === 'flick';
      if (!this.defeated) this.acting.laugh(this.lostToLens);
      this.vulnerable = false;
      this.rig.glow.back.l = this.rig.glow.back.r = 0;
      for (const mark of this.marks) mark.hide();
    }
    this.riderDead = true;
    this.lift = 0;
  }

  /** The stage's motion as the rider on it feels it. */
  private applyFrame(dt: number, rider: EncounterRider): void {
    const p = rider.position;
    if (rider.holding) { this.lift = 0; return; }
    const free = !rider.supported && !rider.vertAir;
    const pseudo = this.frame.pseudoAt(p.x, free ? Math.min(p.y + .9, AIR_REF_Y) : p.y + .9, dt, _p2);
    const limit = this.feltLimit;
    const ax = clamp(pseudo.x, -limit, limit), ay = clamp(pseudo.y, -limit, limit);
    const rho = this.frame.committed.rho, sin = Math.sin(rho), cos = Math.cos(rho);
    // The world's pull, turned into the stage's frame, less the rider's own (which his step already gave him). A
    // stage in free flight is weighed exactly: the world pulls at G_WORLD, and his own pull is whatever holds him this
    // step (a board's rise or fall, a vert air's, the ground's), so he falls toward the stage at what its own fall
    // leaves of G_WORLD whichever of them it is. Otherwise both are the ground's pull, or a flying rider's.
    const gWorld = this.floating ? G_WORLD : rider.supported ? G_GROUND : G_AIR;
    const gOwn = this.floating ? rider.airGravity : gWorld;
    if (rider.supported) {
      const gx = -gWorld * sin, gy = gOwn - gWorld * cos;
      const n = rider.groundNormal;
      if (n.y > .8) {
        const an = (ax + gx) * n.x + (ay + gy) * n.y;
        if (an > gOwn) this.lift += (an - gOwn) * dt;
        else this.lift = Math.max(0, this.lift - (gOwn - an) * dt);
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
    let fy = ay + gOwn - gWorld * cos;
    if (this.floating && p.y > FLOAT_CEILING) { const h = p.y - FLOAT_CEILING; fy -= h * (FLOAT_PULL + FLOAT_STIFF * h); }
    rider.frame((ax - gWorld * sin) * (free ? AIR_SIDE : 1), fy, dt);
  }

  private applyHazards(rider: EncounterRider): void {
    if (!this.hazards.length || rider.guarded || this.defeated) return;
    const p = rider.position;
    const x0 = p.x - .5, x1 = p.x + .5, y0 = p.y + .05, y1 = p.y + (rider.onBoard ? 2.3 : 2.55);
    // (the middle line of the body, for a disc: from the shins to the shoulders, square to what it stands on)
    const n = rider.supported ? rider.groundNormal : null, ux = n ? n.x : 0, uy = n ? n.y : 1, ul = Math.hypot(ux, uy) || 1;
    const lo = .4, hi = rider.onBoard ? 2 : 2.25;
    for (const hazard of this.hazards) {
      const b = hazard.box, d = hazard.disc;
      if (d) {
        // (nearest point of the line lo..hi along the body's up to the disc's middle)
        const ax = ux / ul, ay = uy / ul;
        const along = clamp((d.x - p.x) * ax + (d.y - p.y) * ay, lo, hi);
        if (Math.hypot(p.x + ax * along - d.x, p.y + ay * along - d.y) > d.r) continue;
        _v.set(d.x, d.y, 0);
      } else {
        if (x1 < b.x0 || x0 > b.x1 || y1 < b.y0 || y0 > b.y1) continue;
        _v.set((b.x0 + b.x1) / 2, (b.y0 + b.y1) / 2, 0);
      }
      rider.kill(hazard.cause, _v);
      const m = this.move;
      if (!rider.alive && d && hazard.cause === 'flick') {
        this.snapAt = this.time - this.stepDt*.4;
        this.snap.position.set(d.x,d.y,-.23);
      } else if (!rider.alive && m.kind === 'swat' && hazard.cause === 'contact') {
        // Land on the shoulder a half-second after the swipe. A rider
        // already aloft has a different landing, so omit the deck spray.
        if (p.y <= DECK+.12) this.gust.soak(this.time+.506,p.x-swatTravel(p.x),DECK,true);
        this.swept = true;
        this.snapAt = this.time;
        this.snap.position.set(p.x,Math.min(p.y+1.36,DECK+3.28),-.15);
      }
      if (!rider.alive && hazard.cause === 'crush' && (m.kind === 'hammer' || m.kind === 'grab' || m.kind === 'toss')) {
        // His thumb can end the run before the flat of his hand comes
        // down. Time the drawing to the palm crossing the skater's head.
        const since = m.kind === 'toss' ? m.since : 0;
        const toDeck = m.kind === 'grab' ? 0 : m.windup+.16+since-m.t;
        this.crushAt = this.time + (p.y <= DECK+.6 ? clamp(toDeck-.043,0,.048) : 0);
        this.crush.position.set(p.x,p.y+2.071,p.z);
      }
      this.hazards.length = 0;
      return;
    }
  }

  private applyHits(rider: EncounterRider): void {
    // (a won round takes no more hits until the next one starts)
    if (!this.vulnerable || !this.windowKind || this.roundOver || this.defeated) return;
    // The back of the flat hand, as drawn: stood on, or slammed onto (the rider's own width over it).
    const flat = this.flatFor(this.windowSide);
    if (!flat.active) return;
    const p = rider.position, b = flat.box;
    const on = rider.supported && rider.groundMesh === flat.mesh;
    const slammed = rider.slamming && p.x + .5 > b.x0 && p.x - .5 < b.x1 && p.y < b.y1 + 1.2 && p.y > b.y1 - .6;
    if (!on && !slammed) return;
    // The hand bucks him off, back toward the pipe: out, stomp, and home in one movement.
    this.embers.impact(p.x,b.y1,false);
    rider.rebound(-(Math.sign(p.x) || 1) * 5.5, 15);
    this.pipePose.onBoard = rider.onBoard;
    this.landHit(p.x,b.y1);
  }

  private landHit(x: number, y: number): void {
    const side = this.windowSide;
    this.health = Math.max(0, this.health - 1);
    this.vulnerable = false;
    this.windowKind = null;
    this.window = 0;
    this.holdImpact(.11,.404);
    this.rig.glow.back[side] = 0;
    this.rig.impact(side, 1);
    voice.stung();
    this.acting.pop(side, this.move.kind !== 'grab' ? 'free' :
      this.health > ROUND_HEALTH[2] ? 'flick' : 'carry', x, y);
    this.flatFor(side).park();
    this.move.stung = true; // the hand is snatched away
    this.loiter = 0; // (the hand is what he was out on the deck for)
    if (this.health <= 0) { this.defeat(); return; }
    if (this.health === ROUND_HEALTH[1] || this.health === ROUND_HEALTH[2]) this.roundOver = true;
    // Two stomps into round three: the next thing he does is the finale.
    if (this.round === 3 && this.health <= 1 && !this.finale) this.finaleDue = true;
  }

  private defeat(): void {
    this.defeated = true;
    this.roundOver = false;
    // (the rock below that he drops the stage onto, out of sight till now: it comes in the flash of the last rock)
    if (this.round > 1) this.arena.showShelf();
    this.hazards.length = 0;
    for (const mark of this.marks) mark.hide();
    // (his howl is the defeat move's, which a respawn into it replays)
    this.leaveFrom();
    if (this.move.kind !== 'toss') this.begin('defeat');
  }

  // ---- the fixed step ------------------------------------------------------------------------

  update(dt: number): void {
    this.time += dt;
    const cheek = this.acting.update(dt);
    if (cheek) {
      this.rig.impact(cheek,.78);
      this.rig.flinch(1);
      this.holdImpact(.081,.307);
      voice.slap();
    }
    this.stepDt = dt;
    this.shake = Math.max(0, this.shake - dt * 1.5);
    this.hazards.length = 0;
    // (each step a move in flight says so again)
    this.floating = false; this.flying = false; this.feltLimit = PSEUDO_LIMIT;
    if (this.tumbleDue > 0) this.tumbleDue = Math.max(0, this.tumbleDue - dt);
    for (const mark of this.marks) mark.touched = false;
    this.bombEvent = this.bomb.step(dt);
    this.brood.update(dt, this.riderPos.x, this.riderPos.y, !this.riderDead, this.riderGuarded);
    this.embers.update(dt);
    this.rig.glow.maw = Math.max(0, this.rig.glow.maw - dt * 1.6);
    this.idleIntents(dt);
    this.stepMove(dt);
    this.cueWipe(this.move);
    for (const mark of this.marks) if ((this.riderDead || !mark.touched) && mark.group.visible) mark.hide();
    this.stepStage(dt);
    this.frame.commit();
    this.frame.velocityAt(0, 3.5, dt, _q2);
    const ease = 1 - Math.exp(-dt * 10);
    this.stageVel.x += (_q2.x - this.stageVel.x) * ease; this.stageVel.y += (_q2.y - this.stageVel.y) * ease;
    this.stepBody(dt);
    this.writeHands();
    this.rig.update(dt);
    this.measureHands();
    this.measureFace();
    this.support = this.supportNow();
    this.toLevel(this.rig.colliders.mouth, this.mouth);
    this.arena.update(dt);
    this.hideCheckpoints();
    this.vulnerable = !this.riderDead && this.windowKind !== null && this.window > 0;
    this.rig.glow.eyes = THREE.MathUtils.lerp(this.rig.glow.eyes, this.defeated ? .05 : this.finale ? 1 : .55, 1 - Math.exp(-dt * 6));
    if (this.window > 0) {
      this.window -= dt;
      if (this.window <= 0) {
        this.windowKind = null; this.rig.glow.back[this.windowSide] = 0;
      }
    }
    if (this.round === 2 && this.riderPos.x > LIP + 2.2 && !this.riderDead) this.loiter += dt;
    else this.loiter = Math.max(0, this.loiter - dt * 2);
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
    // Round 3: held by both ends (the toss and the heave move tossY / tossRho), a slow breath of a bob otherwise; a
    // blow knocks it down in his hands and they spring it back.
    const tossed = kind === 'toss' || kind === 'heave';
    if (!tossed) {
      this.tossRate += (-49 * this.tossY - 2 * .7 * 7 * this.tossRate) * dt;
      this.tossY += this.tossRate * dt;
      // (a roll knocked into his grip springs back level)
      this.tossRhoRate += (-30 * this.tossRho - 2 * .55 * 5.5 * this.tossRhoRate) * dt;
      this.tossRho += this.tossRhoRate * dt;
    } else this.tossRhoRate = 0;
    const bw = tossed ? 9 : 3.5;
    this.breathRate += (bw * bw * ((tossed ? 0 : 1) - this.breath) - 2 * bw * this.breathRate) * dt;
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

  /** A hand holding an end of the stage from beneath: the palm cradles the slab's outer bottom corner, the thumb
   * stands up the end face and the fingers reach forward along the corner. Nothing of a hand that only holds lies
   * on a deck or in the pipe. (Palm on the end face with the fingers curled over the deck, as it was, laid a
   * harmless hand across the deck the rider stands on.) */
  private gripIntent(side: Side, hand: HandIntent): void {
    const k = sideSign(side);
    hand.stage = true;
    hand.at.set(k * GRIP_X, GRIP_Y, GRIP_Z);
    hand.aim.set(0, 0, 1);
    hand.dorsal.set(k * Math.SQRT1_2, -Math.SQRT1_2, 0);
    copyHandShape(hand.shape, HAND_SHAPES.cradle);
    hand.follow = 6; hand.damping = .8; hand.fingerFollow = 5; hand.pin = true;
  }

  /** A hand on its way to its hold, `p` from 0 to 1: it heads for a point GRIP_OUT beyond the hold, round the
   * outside of the stage's end, and slides in under the corner as `p` ends. Unpinned. */
  private gripApproach(side: Side, hand: HandIntent, p: number): void {
    this.gripIntent(side, hand);
    hand.at.x += sideSign(side) * GRIP_OUT * (1 - smooth(p));
    hand.pin = false;
  }

  /** From its hold round the end of the stage to hover palm down over level (x, y), `p` from 0 to 1: out from
   * under the corner, up beside the end, then in over the deck. Unpinned. (Straight from the hold to the deck,
   * the hand went through the deck's end.) */
  private gripLeave(side: Side, hand: HandIntent, x: number, y: number, p: number): void {
    const k = sideSign(side), out = k * (GRIP_X + GRIP_OUT);
    if (p < .6) {
      this.gripIntent(side, hand);
      const b = smooth((p - .15) / .45);
      hand.at.set(k * GRIP_X + (out - k * GRIP_X) * smooth(p / .2), GRIP_Y + (y - GRIP_Y) * b, GRIP_Z + (PRONE_Z - GRIP_Z) * b);
    } else this.flatIntent(hand, out + (x - out) * smooth((p - .6) / .4), y, HAND_SHAPES.open);
    hand.pin = false; hand.follow = 6; hand.damping = .8;
  }

  /** Back from over a deck, lifted to level (x, y), to its hold, `p` from 0 to 1: out over the end at that
   * height, down beside the end and in under the corner. Unpinned until it is there. */
  private gripReturn(side: Side, hand: HandIntent, x: number, y: number, p: number): void {
    const k = sideSign(side), out = k * (GRIP_X + GRIP_OUT), a = smooth(p / .4);
    this.gripIntent(side, hand);
    hand.at.set(x + (out - x) * a + (k * GRIP_X - out) * smooth((p - .75) / .25), y + (GRIP_Y - y) * smooth((p - .35) / .4),
      PRONE_Z - 2 + (GRIP_Z - PRONE_Z + 2) * a);
    hand.pin = p >= 1;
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
      const m = this.move;
      // Raise the elbow over the striking wrist. A low, splayed elbow
      // would sweep the cuff across the rider even on a centred blow.
      const hook = m.kind === 'punch' && m.side === side ? smooth(m.t/.5) * (1-smooth((m.t-m.windup-1.54)/.54)) : 0;
      control.pole.set(HOME.x + this.offset.x + k * (30-5*hook), HOME.y + this.offset.y + 4+20*hook, HOME.z + this.offset.z - 16);
    }
  }

  /** Read each hand back into level space: its wrist, flicking finger, the box it fills, contact offset. */
  private measureHands(): void {
    for (const side of SIDES) {
      const c = this.rig.colliders.hands[side];
      this.toLevel(c.wrist, this.wristL[side]);
      this.toLevel(c.fingers[6].a, this.flickKnuckle[side]);
      this.toLevel(c.fingertips[2], this.flickTip[side]);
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
      // The fist's lowest middle, from the wrist: where a strike lands.
      this.knuckleOffset[side].set((box.x0 + box.x1) / 2 - this.wristL[side].x, box.y0 - this.wristL[side].y, 0);
    }
  }

  /** Put a wrist so that a contact offset lands on level (x, y). */
  private strikeAt(offset: THREE.Vector3, x: number, y: number, out: THREE.Vector3): THREE.Vector3 {
    return out.set(x - offset.x, y - offset.y, 0);
  }

  // ---- the head ------------------------------------------------------------------------------

  /** The eyes' midpoint (world): what the body steps to bring to a wanted point. */
  private measureFace(): void {
    const eyes = this.rig.colliders.eyes;
    this.faceWorld.copy(eyes[0]).add(eyes[1]).multiplyScalar(.5);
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
    this.offsetWant.z = clamp(this.offsetWant.z, this.defeated ? -30 : -6, 5.5);
    const hz = this.move.kind === 'intro' ? .7 : this.move.kind === 'sneeze' ? 3.4 : this.move.kind === 'heave' ? 2.4 : 1.6;
    const w = hz * Math.PI * 2;
    for (const axis of ['x', 'y', 'z'] as const) {
      this.offsetRate[axis] += (-w * w * (this.offset[axis] - this.offsetWant[axis]) - 2 * .85 * w * this.offsetRate[axis]) * dt;
      this.offset[axis] += this.offsetRate[axis] * dt;
    }
    body.offset.copy(this.offset);
    this.faceLean += ((this.faceControl > 0 ? .16 : 0) + this.pitchWant - this.faceLean) * (1 - Math.exp(-dt * 3));
    const roll = this.faceControl > 0 ? -clamp((this.faceWant.x - HOME.x) / 60, -.18, .18) * this.faceControl : 0;
    body.lean.set(this.faceLean, roll, 0);
    body.jaw = this.jawWant;
    // The last return hands the gaze back to the rider mid-flinch.
    // Relax the neck and breath gradually as he loses his footing.
    const collapse = this.move.kind === 'defeat' ? smooth(this.move.t/.24) : 0;
    body.look = this.lookWant;
    if (this.lookOn > 0) body.lookWeight = this.lookOn;
    else {
      this.toWorld(this.riderPos.x, this.riderPos.y + 1.2, 0, this.lookWant);
      body.lookWeight = this.defeated ? 1-.15*collapse : .85;
    }
    // Follow the launch with his chin, then give the laugh control
    // of the neck. The attack can end halfway through this turn.
    if (this.riderDead)
      body.lookWeight = THREE.MathUtils.lerp(this.lostLook,.3,smoother((this.time-this.lostAt-.125)/.714));
    body.breath = 1-.7*collapse;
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
      case 'hammer': return this.stepHammer(m);
      case 'punch': return this.stepPunch(m);
      case 'tear': return this.stepTear(m, dt);
      case 'flick': return this.stepFlick(m);
      case 'swat': return this.stepSwat(m);
      case 'grab': return this.stepGrab(m);
      case 'shift': return this.stepShift(m);
      case 'toss': return this.stepToss(m, dt);
      case 'sneeze': return this.stepSneeze(m);
      case 'brood': return this.stepBrood(m);
      case 'heave': return this.stepHeave(m, dt);
      case 'fury': return this.stepFury(m);
      case 'volley': return this.stepVolley(m);
      case 'defeat': return this.stepDefeat(m);
    }
  }

  /** The next move: the round's pattern, read against where the rider is. */
  private next(): void {
    if (this.defeated) { this.begin('defeat'); return; }
    // Finish the swing that hit him, then let the hands settle. A grab
    // after the flick would slam the stage again behind the cracked glass.
    if (this.riderDead) { this.begin('idle'); return; }
    if (this.roundOver) {
      this.roundOver = false;
      this.leaveFrom();
      this.begin(this.round === 1 ? 'tear' : 'shift');
      return;
    }
    if (this.finaleDue || this.finale) {
      // The finale opens with the heave (a death in it comes back to the fury: the heave is not played twice).
      const opening = !this.finale;
      if (!this.finale) { this.finale = true; this.bankDue = true; }
      this.finaleDue = false;
      if (opening) this.begin('heave'); else this.begin('fury', m => { m.windup = 2.7; });
      return;
    }
    // A new round opens with his brood.
    if (this.round > 1 && !this.broodDone[this.round]) { this.begin('brood'); return; }
    const hits = ROUND_HEALTH[this.round - 1] - this.health;
    const x = this.riderPos.x;
    const step = this.pattern++;
    if (this.round === 1) {
      const cycle = ['hammer', 'hammer', 'punch'] as const;
      const kind = this.firstHammer ? 'hammer' : cycle[step % cycle.length];
      if (kind === 'punch') {
        // Choose the nearer arm, but plant in the centre. The thick inside of
        // the gauntlet must clear a rider balancing on either coping.
        const s = Math.abs(x) > .5 ? Math.sign(x) : (step % 2 ? 1 : -1);
        this.begin('punch', m => {
          m.s = s; m.side = s > 0 ? 'l' : 'r'; m.x = 0;
          m.windup = (this.firstPunch ? 2.3 : [1.9, 1.6, 1.4][Math.min(2, hits)]) + this.pipeEscape();
        });
        this.firstPunch = false;
        return;
      }
      const s = Math.abs(x) > 1.2 ? Math.sign(x) : (step % 2 ? 1 : -1);
      this.begin('hammer', m => {
        m.s = s; m.side = s > 0 ? 'l' : 'r'; m.x = s * PRONE_X;
        m.windup = (this.firstHammer ? 2.4 : [1.8, 1.55, 1.35][Math.min(2, hits)]) + this.escapeTime(s);
      });
      this.firstHammer = false;
      return;
    }
    if (this.round === 2) {
      // His free hand works the stage: the grab and the swat take a deck, the flick is laid under the rider wherever he
      // is, the bowl too.
      const s = x >= 0 ? 1 : -1;
      if (this.loiter > 1.6 && x > LIP) { this.begin('swat', m => { m.side = 'l'; m.windup = 1.05 - .1 * hits + this.escapeTime(1); }); return; }
      if (step % 2 === 1) {
        // (always the east deck: the west end is in his other hand)
        this.begin('grab', m => { m.side = 'l'; m.s = 1; m.windup = [1.6, 1.3, 1.1][Math.min(2, hits)] + this.escapeTime(1); m.x = PRONE_X; });
        return;
      }
      // (A column, not the deck: a rider moving clears it, as does a double jump; one stood on a deck has half a second
      // more to see it coming, on a slick deck. It is laid under him and follows him, into the bowl too.)
      const onIt = this.escapeTime(s) > 0 ? .5 : 0;
      this.flickRun = TitanEncounter.flickRunAt(this.flickTarget(x));
      this.begin('flick', m => { m.side = 'l'; m.s = s; m.windup = [1.25, 1.05, .9][Math.min(2, hits)] + onIt; m.x = TitanEncounter.flickRunX(this.flickRun); });
      return;
    }
    const cycle = ['toss', 'sneeze', 'toss', 'sneeze'] as const;
    const kind = cycle[step % cycle.length];
    if (kind === 'toss') {
      this.begin('toss', m => { m.extra = step % 4 === 2 || hits >= 2; m.windup = .55; m.s = x >= 0 ? 1 : -1; });
      return;
    }
    this.begin('sneeze', m => { m.s = x >= 0 ? 1 : -1; m.windup = [1.9, 1.65, 1.45][Math.min(2, hits)] + this.pipeEscape(); });
  }

  private stepIntro(m: Move): void {
    // He rises out of the abyss, looks the stage over and roars.
    this.bodyForce.set(0, -30 + 30 * smooth(m.t / 3.2), -1); this.bodyForced = true;
    if (this.crossed(1.6)) { this.acting.roar('roar'); this.shake = Math.max(this.shake, .45); }
    this.lookOn = 1; this.toWorld(this.riderPos.x, this.riderPos.y, 0, this.lookWant);
    if (m.t > 3.6) this.next();
  }

  private stepReady(m: Move): void {
    this.lookOn = 1; this.toWorld(this.riderPos.x, this.riderPos.y + 1, 0, this.lookWant);
    if (this.crossed(.4)) this.acting.roar('bark', .91);
    if (m.t > 1.5) this.next();
  }

  private stepIdle(m: Move): void {
    if (this.riderDead) return;
    // Relax in the middle of the hold, then pick the rider up again
    // before the wipe. Both adjacent moves use the full neck turn.
    this.lookOn = 1-.15*smoother(Math.min(m.t,m.windup-m.t)/.267);
    this.toWorld(this.riderPos.x, this.riderPos.y + 1.2, 0, this.lookWant);
    if (m.t > m.windup) this.next();
  }

  // Round 1 -----------------------------------------------------------------------------------

  private stepHammer(m: Move): void {
    const side = m.side, hand = this.intents[side];
    const W = m.windup, STRIKE = .16;
    const high = 9.5;
    const mark = this.marks[side === 'l' ? 0 : 1];
    this.lookOn = 1; this.toWorld(m.x, DECK, 0, this.lookWant);
    if (this.crossed(W-.47)) this.acting.roar('bark', .84);
    if (m.t < W) {
      // Up over the deck, palm down and fingers spread, trembling at the top.
      this.flatIntent(hand, m.x, PALM_Y + high, HAND_SHAPES.open);
      hand.follow = 2.4; hand.damping = .62; hand.pin = false; hand.fingerFollow = 6;
      if (m.t > W - .22) {
        hand.pin = true;
        hand.at.x += Math.sin(this.time * 61) * .12; hand.at.y += Math.sin(this.time * 47) * .1;
      }
      this.raisePalm(hand, m);
      mark.heat = clamp(m.t / W, .05, 1);
      this.markDeck(mark, m.s);
      this.pitchWant = .05;
      return;
    }
    const after = m.t - W;
    if (after < STRIKE) {
      const u = after / STRIKE;
      this.flatIntent(hand, m.x, PALM_Y + high * (1 - u * u), FLAT_SLAM);
      this.raisePalm(hand, m);
      hand.pin = true; hand.fingerFollow = 9;
      mark.heat = 1;
      this.markDeck(mark, m.s, u);
      if (u > .35) this.hazards.push({ box: onDeck(this.handBox[side], m.s), cause: 'crush' });
      return;
    }
    if (m.beat === 0) {
      m.beat = 1;
      // IMPACT. The near end goes down, the far end kicks up and stops hard: whoever is on it flies.
      this.rhoRate += -m.s * SEESAW_KICK;
      this.pressing = -m.s;
      this.shake = Math.max(this.shake, .68);
      voice.slam(1);
      this.gust.soak(this.time,m.x,DECK);
      this.rig.impact(side, 1);
      mark.hide();
      this.hazards.push({ box: this.deckColumn(m.s), cause: 'crush' });
    }
    // Stuck flat on the deck it hit, holding that end down; a moment, then the target lights.
    if (this.stepProne(m, side, m.s, after - STRIKE, PRONE_TIME[0])) return;
    // Torn free, or snatched off the stomp: up and away, and the stage springs back.
    if (this.pressing === -m.s) this.pressing = 0;
    this.liftFlat(m, side, 10);
    if (m.t > m.since + 1.1) this.next();
  }

  // ---- a hand laid flat: the opening -------------------------------------------------------------

  /** Arc around the muzzle so the thumb clears his teeth as he barks.
   * Let the outer fingers hang. The palm squares back up over its mark
   * before the striking part of the swing. */
  private raisePalm(hand: HandIntent, m: Move, elapsed = m.t): void {
    const t = elapsed - m.windup;
    // A hand supporting the stage must travel around its end first.
    const start = m.kind === 'toss' ? SLAP_LEAVE * .76 : 0;
    const lift = smooth((elapsed - start) / .42) * (1 - smooth((t + .074) / .13));
    if (!lift) return;
    const reach = lift * (.89 + .134 * smooth((t + .67) / .412));
    hand.at.x += m.s * 2.59 * reach;
    hand.at.y += .41 * reach;
    hand.aim.x += m.s * .243 * reach;
    hand.aim.normalize();
    hand.dorsal.x += m.s * .154 * reach;
    hand.dorsal.normalize();
    hand.shape.thumb += .873 * reach;
    const { thumb, index, ring, pinky } = hand.shape.curl;
    thumb[0] += .196 * reach; thumb[1] += .195 * reach;
    index[0] += .116 * reach;
    ring[0] += .036 * lift;
    pinky[0] += .148 * reach; pinky[1] += .104 * reach;
  }

  private flatFor(side: Side): Solid { return side === 'l' ? this.solids.flatL : this.solids.flatR; }

  /** A hand palm down over level (x, y): its wrist behind the stage, its fingers out toward the lens. */
  private flatIntent(hand: HandIntent, x: number, y: number, shape: HandShape): void {
    hand.stage = true;
    hand.at.set(x, y, PRONE_Z);
    hand.aim.set(0, -.04, 1).normalize(); hand.dorsal.set(0, 1, .04).normalize();
    copyHandShape(hand.shape, shape);
  }

  /** The hand on `side` lying flat on deck s, still pressed down: its back is ground, the width it is drawn. */
  private layFlat(side: Side, s: number, strain: number): void {
    const hand = this.intents[side];
    this.flatIntent(hand, s * PRONE_X, PALM_Y, FLAT_HOLD);
    hand.pin = true; hand.fingerFollow = 6;
    hand.shape.thumb = .847;
    hand.shape.curl.thumb[0] = .563;
    // Stuck, it strains to come free: the fingers hooked over the deck's edge claw at its face, one after
    // another (the knuckle opens as the tip curls, so the claw stays in front of the face).
    DIGITS.forEach((digit, i) => {
      if (digit === 'thumb') return;
      const pull = Math.max(0, Math.sin(this.time * 7.5 - i * .9)) * strain;
      hand.shape.curl[digit][0] -= pull * .2; hand.shape.curl[digit][1] += pull * .3; hand.shape.curl[digit][2] += pull * .3;
    });
    hand.at.y += Math.max(0, Math.sin(this.time * 3.1)) * .12 * strain;
    const x0 = s * PRONE_X - PALM_HALF, x1 = s * PRONE_X + PALM_HALF;
    this.flatFor(side).place({ x0: s > 0 ? Math.max(x0, LIP + FLAT_LIP) : x0, x1: s > 0 ? x1 : Math.min(x1, -LIP - FLAT_LIP),
      y0: DECK - .1, y1: PALM_TOP });
  }

  /** A flat hand's stay on its deck, `down` s after it landed: pressed flat a moment (beat `base`), then its
   * window (base + 1). True while it lies there; on false the move lifts it (beat base + 2; m.since is when it
   * began to). */
  private stepProne(m: Move, side: Side, s: number, down: number, seconds: number, base = 1): boolean {
    if (m.beat === base) {
      this.layFlat(side, s, 0);
      if (down < .3) return true;
      if (this.roundOver || this.defeated) { m.beat = base + 2; m.since = m.t; return false; }
      m.beat = base + 1;
      this.openWindow(side, seconds);
    }
    if (m.beat === base + 1) {
      this.layFlat(side, s, clamp(1 - this.window / seconds, 0, 1) * .6 + .4);
      // He glares at his own hand, and leans on it.
      this.lookOn = 1; this.toWorld(s * PRONE_X, DECK + 2, 0, this.lookWant);
      this.pitchWant = .06;
      if (this.windowKind === 'back' && this.windowSide === side) return true;
      m.beat = base + 2; m.since = m.t;
    }
    return false;
  }

  /** Lift a flat hand off its deck: snatched away from a stomp, or dragged free when its window closes. */
  private liftFlat(m: Move, side: Side, rise: number, out = 0): void {
    const hand = this.intents[side];
    this.flatFor(side).park();
    this.rig.glow.back[side] = 0;
    this.flatIntent(hand, m.x + out, PALM_Y + rise, HAND_SHAPES.relaxed);
    hand.at.z = PRONE_Z - 2;
    hand.pin = false; hand.follow = m.stung ? 4.2 : 2.4; hand.damping = .7; hand.fingerFollow = 4;
    if (!m.stung) return;
    // Slip the hand out from under the board before lifting. Otherwise
    // the fingers catch up with the rider on the way out of the stomp.
    // Keep the thumb tucked until it clears the deck's outer corner.
    const t = m.t - m.since;
    const pull = smooth(t / .207), up = smoother((t - .092) / .26);
    const hammer = m.kind === 'hammer';
    const settle = hammer ? smoother((t - .459) / .421) : smoother((t - .226) / .395);
    const sign = sideSign(side);
    hand.at.x = m.x + sign * STOMP_PULL * pull * (1 - settle) + out * settle;
    hand.at.y = PALM_Y + .66 * pull + (rise - .66) * up;
    hand.at.z = PRONE_Z - 2 * up;
    hand.pin = t < .29;
    const hook = pull * (1 - smooth((t - .215) / .21));
    hand.aim.x = sign * hook * .32;
    hand.aim.normalize();
    hand.dorsal.x = -sign * hook * .24;
    hand.dorsal.normalize();
    blendHandShape(hand.shape, FLAT_HOLD, HAND_SHAPES.relaxed, smooth((t - .127) / .197));
    hand.shape.curl.index[1] += hook * .42;
    hand.shape.curl.middle[1] += hook * .26;
    hand.shape.curl.ring[1] += hook * .18;
    if (hammer) {
      // This hand returns inboard. Carry it behind the apex of the
      // rider's bounce and let the thumb uncurl last, on the way down.
      const arc = smooth((t - .175) / .24) * (1 - smooth((t - .642) / .377));
      hand.at.y += 1.32 * arc;
      hand.at.z -= 2.2 * arc;
      hand.aim.x += sign * .128 * arc;
      hand.aim.normalize();
      hand.shape.thumb += .572 * arc;
      const thumb = hand.shape.curl.thumb;
      thumb[0] += .2 * arc;
      thumb[1] += .326 * arc;
      thumb[2] += .532 * arc;
    }
    hand.fingerFollow = 6;
  }

  private openWindow(side: Side, seconds: number): void {
    this.windowKind = 'back';
    this.windowSide = side;
    this.window = seconds;
    // Preserve the time spent resting his hand, even if the player
    // can no longer hit it. Only a live rider gets the opening cue.
    if (this.riderDead) return;
    this.vulnerable = true;
    this.rig.glow.back[side] = 1;
    voice.opening();
  }

  private solidFor(side: Side): Solid { return side === 'l' ? this.solids.fistL : this.solids.fistR; }

  /** Where the flick wants to be for a rider at level x: under him, in the bowl or on a deck; one on a wall's steep top
   * or over its coping has it at the nearer end of the face, on its top (FLICK_WALL) or on the deck past it (FLICK_IN):
   * where he will come down. */
  private flickTarget(x: number): number {
    const t = clamp(x, FLICK_WEST, FLICK_EAST), a = Math.abs(t), s = Math.sign(t) || 1;
    if (a <= FLICK_WALL || a >= FLICK_IN) return t;
    return a - FLICK_WALL < FLICK_IN - a ? s * FLICK_WALL : s * FLICK_IN;
  }

  /** Level x → the flick's run: the bowl as it is, each deck moved in to just past its wall's top (FLICK_HOP). */
  private static flickRunAt(x: number): number {
    const a = Math.abs(x), s = Math.sign(x) || 1;
    if (a <= FLICK_WALL) return x;
    if (a >= FLICK_IN) return s * (FLICK_WALL + FLICK_HOP + a - FLICK_IN);
    return s * (FLICK_WALL + FLICK_HOP * (a - FLICK_WALL) / (FLICK_IN - FLICK_WALL));
  }

  /** The flick's run → level x. */
  private static flickRunX(run: number): number {
    const a = Math.abs(run), s = Math.sign(run) || 1;
    if (a <= FLICK_WALL) return run;
    if (a >= FLICK_WALL + FLICK_HOP) return s * (a - FLICK_WALL - FLICK_HOP + FLICK_IN);
    return s * (FLICK_WALL + (FLICK_IN - FLICK_WALL) * (a - FLICK_WALL) / FLICK_HOP);
  }

  /** The flicking finger's line through the play plane over level x: a body's middle over a deck or the bowl's floor,
   * and, on a wall, as far out from the face as that (a body on a wall stands square to it). */
  private flickPoint(x: number, out: Vec2): Vec2 {
    const a = Math.abs(x);
    if (a >= LIP || a <= FLAT) { out.x = x; out.y = (a >= LIP ? DECK : 0) + FLICK_Y; return out; }
    const s = Math.sign(x), y = titanSurfaceY(x);
    out.x = x - s * (a - FLAT) / WALL * FLICK_Y; out.y = y + (WALL - y) / WALL * FLICK_Y;
    return out;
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

  /** The deck on side s, from just past its coping to beyond its end, up to the height of a fist. */
  private deckColumn(s: number): Box2 {
    return s > 0 ? { x0: DECK_CLEAR, x1: END + 2, y0: OVER_DECK, y1: DECK + 7 } : { x0: -END - 2, x1: -DECK_CLEAR, y0: OVER_DECK, y1: DECK + 7 };
  }

  private markDeck(mark: TitanMark, s: number, closing = 0): void {
    if (s > 0) mark.strike(DECK_CLEAR, END + .5, DECK, 10, closing);
    else mark.strike(-END - .5, -DECK_CLEAR, DECK, 10, closing);
  }

  /** A fist driven down into the pipe: the decks are safe. It stays a moment, a bridge across the pipe, and
   * the pillar's give throws the decks up. */
  private stepPunch(m: Move): void {
    const side = m.side, hand = this.intents[side];
    const W = m.windup, STRIKE = PUNCH_SWING, PLANT = PUNCH_PLANT;
    const strike = this.strikeAt(this.knuckleOffset[side], m.x, .3, _u);
    const depth = -2.35, high = 11;
    const draw = smooth(m.t/.48)*(1-smooth((m.t-W-1.5)/.56));
    // Cock the fist beside his face, with his weight on the other
    // shoulder. His eyes lead the hand into the middle of the bowl.
    const wind = 1 - smoother((m.t - W + .62) / .53);
    this.restOffset(this.bodyForce).x -= m.s*(2.14 + 1.84*wind)*draw;
    this.bodyForced = true;
    const mark = this.marks[side === 'l' ? 0 : 1];
    hand.stage = true;
    copyHandShape(hand.shape, HAND_SHAPES.fist);
    hand.aim.set(0, -1, 0); hand.dorsal.set(-sideSign(side) * .25, 0, 1).normalize();
    hand.fingerFollow = 7;
    this.lookOn = 1; this.toWorld(m.x, 1.5, 0, this.lookWant);
    if (m.t < W) {
      // Lift away from the exposed lip before coming in over the bowl.
      const reach = 1-smooth((m.t-.071)/.31);
      const wide = 6.72 * wind;
      hand.at.set(strike.x + m.s*(wide + (8-wide)*reach), strike.y + high + 1.34*wind, depth);
      hand.follow = 2.4; hand.damping = .62; hand.pin = false;
      if (m.t > W - .22) {
        hand.pin = true;
        hand.at.x += Math.sin(this.time * 61) * .12; hand.at.y += Math.sin(this.time * 47) * .1;
      }
      mark.heat = clamp(m.t / W, .05, 1);
      mark.strike(-PIPE_CLEAR, PIPE_CLEAR, 0, PIPE_TOP);
      this.pitchWant = .06;
      return;
    }
    const after = m.t - W;
    if (after < STRIKE) {
      const u = after / STRIKE;
      hand.pin = true;
      hand.at.set(strike.x, strike.y + high * (1 - u * u), depth);
      mark.heat = 1;
      mark.strike(-PIPE_CLEAR, PIPE_CLEAR, 0, PIPE_TOP, u);
      if (u > .35) this.hazards.push({ box: this.inPipe(this.handBox[side]), cause: 'crush' });
      return;
    }
    if (m.beat === 0) {
      m.beat = 1;
      // IMPACT. The pillar gives and springs back: a rider on a deck is thrown up toward where he will look.
      this.bounceRate -= BOUNCE_KICK;
      this.rhoRate += -m.s * SEESAW_KICK * .22;
      this.shake = Math.max(this.shake, .7);
      voice.slam(1.05);
      this.embers.impact(m.x,.07,true);
      this.gust.soak(this.time,m.x,0);
      this.acting.roar('snarl', 1.13);
      this.rig.impact(side, 1);
      mark.hide();
      this.hazards.push({ box: { x0: -PIPE_CLEAR, x1: PIPE_CLEAR, y0: -2, y1: PIPE_TOP }, cause: 'crush' });
    }
    if (after < STRIKE + PLANT) {
      hand.pin = true;
      hand.at.set(strike.x, strike.y, depth);
      this.plantInPipe(side);
      return;
    }
    hand.pin = false; hand.follow = 2.8; hand.damping = .7;
    if (this.crossed(W+STRIKE+PLANT)) this.acting.liftFist(side);
    hand.at.set(strike.x, strike.y + 12, depth);
    const lifting = after - STRIKE - PLANT;
    if (lifting > .19) copyHandShape(hand.shape, HAND_SHAPES.relaxed);
    if (lifting < .3) this.plantInPipe(side); else this.solidFor(side).park();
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
    if (this.crossed(.2)) this.acting.roar('growl', .94);
    if (m.t < 1.4) this.gripApproach('r', hand, m.t / 1.2); else this.gripIntent('r', hand);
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
      if (m.t < 1.0) { hand.follow = 2.6; hand.damping = .7; copyHandShape(hand.shape, HAND_SHAPES.open); }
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
      this.move.windup = .8;
    }
  }

  // Round 2 -----------------------------------------------------------------------------------

  /** He sets a hand behind the rider, the middle finger cocked against the thumb, and flicks whatever stands on
   * the mark out of the stage at the lens. The mark is laid under the rider and chases him, into the bowl and up its
   * walls, until FLICK_LOCK before the snap (his grunt); the finger crosses the play plane at a body's middle: a
   * rider gets off the mark, or double-jumps over the finger. */
  private stepFlick(m: Move): void {
    const side = m.side, hand = this.intents[side];
    const W = m.windup, SNAP = .1, HOLD = .3;
    const hits = ROUND_HEALTH[1] - this.health;
    if (m.t < W - FLICK_LOCK) {
      const want = TitanEncounter.flickRunAt(this.flickTarget(this.riderPos.x)), step = FLICK_CHASE[clamp(hits, 0, 2)] * this.stepDt;
      this.flickRun += clamp(want - this.flickRun, -step, step);
      m.x = TitanEncounter.flickRunX(this.flickRun);
      m.s = m.x >= 0 ? 1 : -1;
    } else if (this.crossed(W - FLICK_LOCK)) {
      // Locked: a mark caught on a hop over a wall's top settles on the nearer end of it.
      const a = Math.abs(m.x);
      if (a > FLICK_WALL && a < FLICK_IN) { m.x = m.s * (a - FLICK_WALL < FLICK_IN - a ? FLICK_WALL : FLICK_IN); this.flickRun = TitanEncounter.flickRunAt(m.x); }
    }
    const at = this.flickPoint(m.x, _f2), floor = titanSurfaceY(at.x);
    if (this.crossed(W-FLICK_LOCK)) this.acting.aimFlick(at.x,at.y,W-m.t);
    // The cocked finger's knuckle is steered onto the mark: what the last step missed by is taken off this one.
    // (Only once the mark has stopped and the hand has come down: a mark on the move, or the way down, is no miss.)
    const fix = this.aimFix[side], knuckle = this.flickKnuckle[side];
    if (m.t > Math.max(W * .5, W - FLICK_LOCK) && m.t < W) fix.x = clamp(fix.x + clamp(at.x - knuckle.x, -2, 2) * .25, -4, 4);
    if (m.t > Math.max(W * .62, W - FLICK_LOCK) && m.t < W) fix.y = clamp(fix.y + clamp(at.y - knuckle.y, -2, 2) * .25, -4, 4);
    const wx = at.x + fix.x - (knuckle.x - this.wristL[side].x);
    const wy = at.y + fix.y - (knuckle.y - this.wristL[side].y);
    const wz = FLICK_Z - (knuckle.z - this.wristL[side].z);
    const mark = this.marks[3], ring = this.marks[5];
    hand.stage = true;
    hand.aim.set(0, 0, 1); hand.dorsal.set(0, 1, 0);
    this.lookOn = 1; this.toWorld(at.x, at.y - .5, 0, this.lookWant);
    if (m.t < W) {
      // Behind him, and lower as it settles: a fist coming down behind the stage, its middle finger loaded.
      const k = smooth(m.t / (W * .6));
      copyHandShape(hand.shape, FLICK_LOAD);
      hand.fingerFollow = 7;
      hand.at.set(wx, wy + 7 * (1 - k), wz - 4 * (1 - k)); hand.follow = 3.4; hand.damping = .65; hand.pin = m.t > W - .12;
      mark.heat = clamp(m.t / W, .1, 1);
      mark.strike(at.x - FLICK_HALF - .1, at.x + FLICK_HALF + .1, floor, 3.2);
      ring.heat = mark.heat; ring.circle(at.x, at.y, 1.05 + .25 * (1 - mark.heat),m.t-W+FLICK_LOCK);
      if (this.crossed(W - FLICK_LOCK)) this.acting.roar('bark', 1.06);
      return;
    }
    const after = m.t - W;
    copyHandShape(hand.shape, FLICK_SNAP);
    hand.fingerFollow = 40;
    if (after < SNAP + HOLD) {
      // The flick: the finger springs straight through the play plane, and the hand follows it a little.
      const u = clamp(after / SNAP, 0, 1);
      hand.pin = true; hand.at.set(wx, wy, wz + 1.4 * smooth(u));
      mark.heat = 1; ring.heat = 1;
      if (after < SNAP) { mark.strike(at.x - FLICK_HALF - .1, at.x + FLICK_HALF + .1, floor, 3.2); ring.circle(at.x, at.y, 1.05,after+FLICK_LOCK); }
      if (u > .45) this.hazards.push({ box: { x0: at.x - FLICK_REACH, x1: at.x + FLICK_REACH, y0: at.y - FLICK_REACH, y1: at.y + FLICK_REACH },
        cause: 'flick', disc: { x: at.x, y: at.y, r: FLICK_REACH } });
      if (m.beat === 0 && u > .45) { m.beat = 1; voice.kick(); this.shake = Math.max(this.shake, .35); }
      return;
    }
    mark.hide(); ring.hide();
    // Drawn back behind the stage and away; until the finger is out of the play plane it still flicks, low (it
    // lifts as it goes: a rider who jumped it is over it).
    hand.pin = false; hand.follow = 3; hand.at.set(wx, wy + 5, wz - 9);
    const tip = this.flickTip[side];
    if (tip.z > -3.4 && tip.y < at.y + FLICK_OVER)
      this.hazards.push({ box: { x0: tip.x - FLICK_TRAIL, x1: tip.x + FLICK_TRAIL, y0: tip.y - FLICK_TRAIL, y1: tip.y + FLICK_TRAIL },
        cause: 'flick', disc: { x: tip.x, y: tip.y, r: FLICK_TRAIL } });
    if (after > SNAP + HOLD + .5) this.next();
  }

  /** A rider who loiters on the east deck's free end is swatted off it: the hand at the end snaps its fingers
   * along the deck. */
  private stepSwat(m: Move): void {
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
      mark.strike(LIP + 1.3, END + .5, DECK, 4);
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
    if (after > .8) this.next();
  }

  private stepGrab(m: Move): void {
    const hand = this.intents.l;
    const W = m.windup, DROP = .2, GRAB_HOLD = .45;
    const mark = this.marks[5];
    this.lookOn = 1; this.toWorld(m.x, DECK, 0, this.lookWant);
    if (m.t < W) {
      this.flatIntent(hand, m.x, PALM_Y + 9, HAND_SHAPES.open);
      this.raisePalm(hand, m);
      hand.fingerFollow = 4; hand.pin = false; hand.follow = 2.8; hand.damping = .65;
      mark.heat = clamp(m.t / W, .1, 1);
      mark.strike(LIP + FLAT_LIP, m.x + PALM_HALF, DECK, 10);
      return;
    }
    const after = m.t - W;
    if (after < DROP) {
      const u = after / DROP;
      this.flatIntent(hand, m.x, PALM_Y + 9 * (1 - u * u), HAND_SHAPES.open);
      this.raisePalm(hand, m);
      hand.pin = true;
      mark.heat = 1;
      mark.strike(LIP + FLAT_LIP, m.x + PALM_HALF, DECK, 10, u);
      return;
    }
    if (m.beat === 0) {
      m.beat = 1;
      mark.hide();
      this.shake = Math.max(this.shake, .55); voice.slam(.6);
      this.acting.roar('growl', 1.1);
      this.gust.soak(this.time,m.x,DECK);
      this.rig.impact('l', .7);
      this.joltRate += -.4 * (m.x - GRIP_POINT.x) / (END * 2);
      // Under the palm as it lands: caught.
      this.hazards.push({ box: onDeck({ x0: m.x - PALM_HALF, x1: m.x + PALM_HALF, y0: DECK - .3, y1: DECK + 3.6 }, m.s), cause: 'crush' });
    }
    if (m.beat === 1 && after < DROP + GRAB_HOLD) {
      // The fingers close on nothing, then spread flat: stuck there a moment, the target alight.
      this.layFlat('l', 1, 0);
      copyHandShape(hand.shape, GRAB_CLAW); hand.fingerFollow = 9;
      return;
    }
    if (this.stepProne(m, 'l', 1, after - DROP, PRONE_TIME[1])) return;
    // Lifted away (missed, or stung).
    this.liftFlat(m, 'l', 11, 4);
    if (m.t > m.since + .7) this.next();
  }

  private stepShift(m: Move): void {
    // Both hands to the ends: he takes the stage level in front of him to throw it.
    const pose = this.frame.pose;
    if (this.crossed(.1)) this.acting.roar('snarl', .9);
    this.lookOn = 1; this.toWorld(0, DECK, 0, this.lookWant);
    const to = { x: 0, y: 0, rho: 0 };
    this.restPose(3, to);
    this.carry(to, m.t / 2.6, 2.6, pose);
    this.gripIntent('r', this.intents.r);
    const left = this.intents.l;
    if (m.t < 1.6) {
      this.gripApproach('l', left, m.t / 1.4);
      left.follow = m.t < 1.0 ? 2.2 : 5;
      if (m.t < 1.0) copyHandShape(left.shape, HAND_SHAPES.open);
    } else this.gripIntent('l', left);
    if (m.t > 2.9) {
      this.startRound(3, 'idle', false);
      this.move.windup = .7;
    }
  }

  // Round 3 -----------------------------------------------------------------------------------

  private stepToss(m: Move, dt: number): void {
    const DIP = m.windup, THROW = .22, CATCH = .32, SETTLE = .45;
    const flight = 2 * TOSS_SPEED / TOSS_GRAVITY;
    const t = m.t;
    const thrown = -2 + .5 * (TOSS_SPEED / THROW) * THROW * THROW; // where the throw lets go
    this.lookOn = 1;
    if (m.beat >= 3) {
      // Caught and settled: the slap, held steady in his other hand.
      this.holdCaught(dt);
      this.stepCatchSlap(m);
      return;
    }
    if (t < DIP) {
      // He dips the stage to throw it: heavy underfoot, then light.
      const k = t / DIP;
      this.tossY = -2 * smooth(k); this.tossRate = -2 * 6 * k * (1 - k) / DIP; this.tossRho = 0;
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
    if (m.beat === 0) { m.beat = 1; this.acting.roar('bark', .82); this.shake = Math.max(this.shake, .35); }
    if (f < flight) {
      // In the air. His hands let go and wait where the ends will come down.
      this.tossY = thrown + TOSS_SPEED * f - .5 * TOSS_GRAVITY * f * f;
      this.tossRate = TOSS_SPEED - TOSS_GRAVITY * f;
      // (squared: the tilt sets in and lets go at no speed, so its ends do not jolt at the throw or the catch)
      this.tossRho = m.s * .1 * Math.sin(Math.PI * f / flight) ** 2;
      const risen = this.tossY - thrown;
      const clapping = m.extra && !this.defeated;
      for (const side of SIDES) {
        const hand = this.intents[side];
        hand.at.y -= risen;
        hand.pin = false; hand.follow = 3.4; hand.damping = .75;
        copyHandShape(hand.shape, HAND_SHAPES.relaxed);
      }
      this.waitForCatch(f, flight);
      if (clapping) this.stepClap(f, flight);
      this.toWorld(this.riderPos.x, this.riderPos.y, 0, this.lookWant);
      return;
    }
    // The catch: the stage comes down into his hands and is stopped, then settles.
    const c = f - flight;
    if (m.beat === 1) { m.beat = 2; this.shake = Math.max(this.shake, .45); voice.slam(.5); }
    if (c < CATCH) {
      this.tossRate = -TOSS_SPEED * (1 - c / CATCH);
      this.tossY += this.tossRate * dt;
      this.tossRho *= Math.exp(-dt * 4);
      this.toWorld(0, DECK, 0, this.lookWant);
      return;
    }
    this.holdCaught(dt);
    this.toWorld(0, DECK, 0, this.lookWant);
    if (c - CATCH < SETTLE) return;
    if (this.defeated) { this.leaveFrom(); this.begin('defeat'); return; }
    // Settled. He lets go of one end and comes over the deck the rider is on (the pipe is safe from it).
    const s = this.riderPos.x >= 0 ? 1 : -1, hits = ROUND_HEALTH[2] - this.health;
    m.beat = 3; m.since = m.caught = m.t;
    m.s = s; m.side = s > 0 ? 'l' : 'r'; m.x = s * PRONE_X;
    m.windup = [1.3, 1.15, 1][Math.min(2, hits)] + this.escapeTime(s);
  }

  /** The stage sprung back up to the hold in both hands, critically damped. */
  private holdCaught(dt: number): void {
    const w = 7;
    this.tossRate += (-w * w * this.tossY - 2 * w * this.tossRate) * dt;
    this.tossY += this.tossRate * dt;
    this.tossRho *= Math.exp(-dt * 6);
  }

  /** In flight with no clap: the hands come back under the ends ahead of the catch, so it lands in them. */
  private waitForCatch(f: number, flight: number): void {
    const k = smooth((f - (flight - .55)) / .45);
    if (k <= 0) return;
    for (const side of SIDES) { const hand = this.intents[side]; hand.follow = 3.4 + 2.6 * k; }
  }

  /** After a catch: one hand lets go of its end, comes up over the deck the rider is on and slaps it flat while
   * the other holds the stage. That hand is the opening; then it goes back to its end. Beats: 3 the slap, 4
   * pressed flat, 5 the window, 6 back to its end. */
  private stepCatchSlap(m: Move): void {
    const side = m.side, hand = this.intents[side];
    const W = m.windup, STRIKE = .16, high = 8.5;
    const mark = this.marks[side === 'l' ? 0 : 1];
    const u = m.t - m.since;
    if (m.beat === 3) {
      this.lookOn = 1; this.toWorld(m.x, DECK, 0, this.lookWant);
      if (u < W) {
        // Out from under its end and round it, then over the deck.
        if (u < SLAP_LEAVE) this.gripLeave(side, hand, m.x, PALM_Y + high, u / SLAP_LEAVE);
        else { this.flatIntent(hand, m.x, PALM_Y + high, HAND_SHAPES.open); hand.follow = 2.6; hand.damping = .65; hand.pin = false; }
        hand.fingerFollow = 6;
        if (u > W - .22) {
          hand.pin = true;
          hand.at.x += Math.sin(this.time * 61) * .12; hand.at.y += Math.sin(this.time * 47) * .1;
        }
        this.raisePalm(hand, m, u);
        mark.heat = clamp(u / W, .05, 1);
        this.markDeck(mark, m.s);
        return;
      }
      if (u < W + STRIKE) {
        const k = (u - W) / STRIKE;
        this.flatIntent(hand, m.x, PALM_Y + high * (1 - k * k), FLAT_SLAM);
        this.raisePalm(hand, m, u);
        hand.pin = true; hand.fingerFollow = 9;
        mark.heat = 1;
        this.markDeck(mark, m.s, k);
        if (k > .35) this.hazards.push({ box: onDeck(this.handBox[side], m.s), cause: 'crush' });
        return;
      }
      // IMPACT: the stage is knocked down in his other hand and springs back.
      m.beat = 4;
      this.tossRate -= 2.6;
      this.shake = Math.max(this.shake, .65);
      voice.slam(.9);
      this.gust.soak(this.time,m.x,DECK);
      this.rig.impact(side, 1);
      mark.hide();
      this.hazards.push({ box: this.deckColumn(m.s), cause: 'crush' });
    }
    if (m.beat === 4 || m.beat === 5) {
      if (this.stepProne(m, side, m.s, u - W - STRIKE, PRONE_TIME[2], 4)) return;
    }
    // Back to its end of the stage: lifted off, out over the end, down beside it and in under its corner.
    const back = m.t - m.since;
    const clear = m.stung ? sideSign(side) * STOMP_PULL : 0;
    if (back < .4) { this.liftFlat(m, side, 7, clear); return; }
    this.gripReturn(side, hand, m.x + clear, PALM_Y + 7, (back - .4) / .9);
    if (back > 1.45) {
      if (this.defeated) { this.leaveFrom(); this.begin('defeat'); } else this.next();
    }
  }

  private clapMarks(heat: number): void {
    for (const [i, s] of [[0, -1], [1, 1]] as const) {
      const mark = this.marks[i];
      mark.heat = heat;
      mark.strike(s > 0 ? 9.5 : -END - .5, s > 0 ? END + .5 : -9.5, DECK, 8);
    }
  }

  /** During a clapping toss both hands come in at the deck ends as the stage tops out, then go back under its
   * ends for the catch: the flight's own wait under each end, which the hand's intent holds on the way in.
   * (Left out wide until the catch, they were put on the ends in a step, seven metres off.) */
  private stepClap(f: number, flight: number): void {
    const apex = flight / 2;
    const into = f - (apex - .45);
    for (const side of SIDES) {
      const hand = this.intents[side], k = sideSign(side);
      const back = smooth((into - .5) / .35);
      if (back >= 1) continue; // under its end, waiting with the flight's defaults
      _wait.copy(hand.at);
      hand.stage = true;
      if (back < .5) {
        hand.aim.set(0, 1, .1).normalize(); hand.dorsal.set(k, 0, 0);
        copyHandShape(hand.shape, HAND_SHAPES.slam);
      }
      if (into < 0) { hand.at.set(k * (END + 7), CLAP_Y, -.5); hand.pin = false; hand.follow = 3.5; continue; }
      const u = clamp(into / .16, 0, 1);
      hand.pin = true;
      // (the recoil goes back out past the end before it goes home under the corner: straight home ran the hand
      // through the deck end)
      hand.at.set(k * (END + 7 - 10.4 * u * (1 - smooth(back * 2))), CLAP_Y, -.5).lerp(_wait, smooth(back * 2 - 1));
      if (u > .4 && back < .25) {
        const b = this.handBox[side];
        this.hazards.push({ box: { x0: Math.max(b.x0, k > 0 ? 9.4 : -END - 2), x1: Math.min(b.x1, k > 0 ? END + 2 : -9.4), y0: DECK - .2, y1: DECK + 7 }, cause: 'crush' });
      }
      if (into > .16 && into < .2 && side === 'l') { voice.slam(.8); this.shake = Math.max(this.shake, .6); }
    }
    this.clapMarks(into < 0 ? 1 : into < .5 ? 1 : 0);
  }

  /** The chest draws up in two hitches. The wind hits the bowl just
   * after the sneeze and turns up the walls. The decks remain safe. */
  private stepSneeze(m: Move): void {
    const s = m.t-m.windup, mark = this.marks[2];
    const hitch = .48*smooth((s+1.36)/.44)*(1-smooth((s+.92)/.27))
        + smooth((s+.68)/.46)*(1-smooth((s+.146)/.168));
    const blow = smooth((s+.092)/.169)*(1-smooth((s-.185)/.536));
    const reach = smooth(m.t/.54)*(1-smooth((s-.51)/.59));
    this.lookOn = 1;
    this.toWorld(0, 1.5, 0, this.lookWant);
    this.wantFace(0, DECK + 11.8 + 2.42*hitch - 2.35*blow, (.65+.24*blow)*reach);
    this.pitchWant = -.303*hitch + .179*blow;
    this.jawWant = .148*reach + .462*hitch + .77*blow;
    if (s < .163) {
      mark.heat = clamp(m.t/m.windup, .1, 1);
      mark.strike(-PIPE_CLEAR, PIPE_CLEAR, 0, PIPE_TOP);
    }
    if (this.crossed(m.windup-1.318)) this.acting.breath('hitch');
    if (this.crossed(m.windup-.058)) this.acting.breath('blast');
    if (m.beat === 0 && s >= 0) {
      m.beat = 1;
      this.rig.sneeze(1);
      this.shake = Math.max(this.shake, .58);
      this.tossRate -= 3.5;
    }
    if (s > 1.16) this.next();
  }

  // Between rounds ----------------------------------------------------------------------------

  /** Start the lift during the existing anticipation before each wave. Keep
   * the same release ticks, including a restart from either checkpoint. */
  private cueWipe(m: Move): void {
    const last = this.previousWipe = this.wipe;
    this.wipe = -10;
    if (this.round < 2 || this.broodDone[this.round] || this.finale || this.defeated) return;
    const release = this.round === 2 ? THROW : SCATTER;
    if (m.kind === 'idle' || m.kind === 'ready')
      this.wipe = m.t - (m.kind === 'ready' ? 1.5+this.stepDt : m.windup) - release;
    else if (m.kind === 'brood') {
      if (m.beat !== 2) {
        // The wait for the next wave can end on either side of the
        // half-step. Keep the wrist speed continuous through the join
        // and ease the small difference out before the actual release.
        if (m.t === 0) this.wipeLead = Math.abs(last+release) < .05 ? last+release+this.stepDt : 0;
        this.wipe = m.t-release+this.wipeLead*(1-smooth(m.t/.33));
      } else if (m.x === 0) this.wipe = m.t-m.since-.9-release-this.stepDt*.5;
    }
    if (this.riderDead || this.wipe < -1.5) return;
    if (last < -1.33 && this.wipe >= -1.33) this.acting.wet('sniff', .65, 1.31);
    if (last < -.821 && this.wipe >= -.821) this.acting.wet('wipe', .85, 1.34);
  }

  /** The beat between rounds: the slime flies across the stage in round two,
   * then to both ends in round three. Each wave is beaten (or pops of itself after BROOD_LIMIT), then
   * the next, quicker; after the last his blows begin. m.x is the wave. */
  private stepBrood(m: Move): void {
    const round = this.round === 2 ? 2 : 3, waves = BROOD[round], wave = waves[Math.min(waves.length - 1, m.x)];
    const last = m.x >= waves.length - 1;
    this.lookOn = 1; this.toWorld(this.riderPos.x, this.riderPos.y + 1, 0, this.lookWant);
    if (m.beat === 0) {
      if (m.last === 0) this.brood.setPace(wave.pace); // (a move's first step)
      if (round === 2) {
        // His free hand comes over the stage closed, rattles them, and flings them out as it opens.
        const RELEASE = THROW, hand = this.intents.l;
        hand.stage = true; hand.pin = false; hand.follow = 2.6; hand.damping = .7; hand.fingerFollow = m.t < RELEASE ? 5 : 16;
        const rattle = m.t > RELEASE - .35 && m.t < RELEASE ? Math.sin(this.time * 47) * .35 : 0;
        hand.at.set(4 + rattle, DECK + 8.5 + Math.max(0, m.t - RELEASE) * 3, -2.6);
        hand.aim.set(0, -.15, 1).normalize(); hand.dorsal.set(0, 1, .15).normalize();
        copyHandShape(hand.shape, m.t < RELEASE ? HAND_SHAPES.fist : HAND_SHAPES.open);
        if (this.crossed(RELEASE)) {
          const box = this.handBox.l, x = (box.x0 + box.x1) / 2, y = (box.y0 + box.y1) / 2 - .4;
          this.broodSpots(wave.count).forEach((to, i) => this.brood.drop('throw', x, y, -2.4, to, i));
          sfx.play('woosh', .55, 1.25, .05);
          this.shake = Math.max(this.shake, .2);
        }
        if (m.t > RELEASE + .55) { m.beat = 1; m.since = m.t; }
        return;
      }
      // The original trajectories at the decks are still authoritative.
      const RELEASE = SCATTER;
      if (this.crossed(.15)) this.tossRate -= 1.4;
      if (this.crossed(RELEASE)) {
        const each = Math.ceil(wave.count / 2);
        for (let i = 0; i < wave.count; i++) {
          const k = i % 2 ? -1 : 1, j = Math.floor(i / 2);
          if (j >= each) continue;
          this.brood.drop('scatter', k * (END + .9), DECK + .8, -3.4, k * (END - 1.5 - j * 1.7), k > 0 ? 3-j : j);
        }
        this.shake = Math.max(this.shake, .2);
      }
      if (m.t > RELEASE + .3) { m.beat = 1; m.since = m.t; }
      return;
    }
    if (m.beat === 1) {
      if (this.riderDead || (this.brood.alive > 0 && m.t - m.since < BROOD_LIMIT)) return;
      if (this.brood.alive > 0) { this.brood.burst(); this.broodTimeouts++; }
      m.beat = 2; m.since = m.t;
      // The last of them beaten: he takes it badly.
      if (last) { this.acting.roar('snarl', 1.12); this.shake = Math.max(this.shake, .35); }
      return;
    }
    if (m.t - m.since < (last ? 1.4 : .9)) return;
    if (!last) { this.begin('brood', next => { next.x = m.x + 1; }); return; }
    this.broodDone[round] = true;
    this.next();
  }

  /** Where round two's imps land: spread over the stage, at least a few metres from the rider. */
  private broodSpots(count: number): number[] {
    const rx = this.riderPos.x;
    let spots: number[] = BROOD_SPOTS.filter(x => Math.abs(x - rx) >= 4.5);
    if (spots.length < count) spots = BROOD_SPOTS.filter(x => Math.abs(x - rx) >= 3);
    const out: number[] = [];
    for (let i = 0; i < count; i++) out.push(spots[Math.min(spots.length - 1, Math.floor((i + .5) * spots.length / count))]);
    return out;
  }

  // The finale --------------------------------------------------------------------------------

  /** The heave, before the finale: the stage dipped deep in both hands (beat 0), driven up (1) and let fly far over
   * his head (2), caught (3), and settling back into his hands (4); then the fury. In flight nothing holds it: it is
   * thrown. It falls slower than a body (a rider on it floats, applyFrame) and rolls its rider's end up and back;
   * the catch stops it dead and knocks the rider down. */
  private stepHeave(m: Move, dt: number): void {
    this.flying = true;
    this.feltLimit = HEAVE_FELT;
    this.lookOn = 1;
    if (m.last === 0) {
      this.heaveFrom = this.tossY;
      this.heaveSide = this.riderPos.x >= 0 ? 1 : -1;
      this.acting.roar('bark', .92);
    }
    if (m.beat === 0) {
      // Down into a crouch with the stage, both hands under its ends.
      const u = clamp(m.t / HEAVE_DIP, 0, 1);
      this.tossY = this.heaveFrom + (HEAVE_DIP_Y - this.heaveFrom) * smooth(u);
      this.tossRate = (HEAVE_DIP_Y - this.heaveFrom) * 6 * u * (1 - u) / HEAVE_DIP;
      this.tossRho *= Math.exp(-dt * 4);
      this.heaveBody();
      this.toWorld(this.riderPos.x, this.riderPos.y + 1, 0, this.lookWant);
      if (m.t < HEAVE_DIP) return;
      m.beat = 1; m.since = HEAVE_DIP;
      this.acting.roar('roar', .89);
      this.shake = Math.max(this.shake, .5);
      this.rig.glow.flash = .4;
    }
    if (m.beat === 1) {
      // The thrust: up out of the crouch, the stage driven up in his hands.
      const u = Math.min(m.t - m.since, HEAVE_THRUST);
      this.tossY = HEAVE_DIP_Y + .5 * HEAVE_PUSH * u * u;
      this.tossRate = HEAVE_PUSH * u;
      this.jawWant = smooth(u / HEAVE_THRUST);
      this.heaveBody();
      this.toWorld(0, DECK + 6, 0, this.lookWant);
      if (m.t - m.since < HEAVE_THRUST) return;
      m.beat = 2; m.since += HEAVE_THRUST;
      this.arena.scatterLeaves(HOLD_LIFT+HEAVE_RELEASE, HEAVE_SPEED, G_WORLD);
      this.shake = Math.max(this.shake, .7);
      sfx.play('woosh', .9, .55, .05);
    }
    if (m.beat === 2) {
      // Thrown: it flies free, its rider's end rolling up and back; his hands follow it up and then wait under where
      // its ends will come down.
      const f = m.t - m.since;
      if (f < HEAVE_FLIGHT) {
        this.tossY = HEAVE_RELEASE + HEAVE_SPEED * f - .5 * HEAVE_GRAVITY * f * f;
        this.tossRate = HEAVE_SPEED - HEAVE_GRAVITY * f;
        // (squared: the roll sets in and lets go at no speed, so the ends do not jolt at the throw or the catch)
        this.tossRho = this.heaveSide * HEAVE_ROLL * Math.sin(Math.PI * f / HEAVE_FLIGHT) ** 2;
        this.floating = true;
        this.heaveHands(f);
        this.jawWant = .7 * Math.exp(-f * 2);
        this.pitchWant = -.28 * smooth(f / .5) * (1 - smooth((f - (HEAVE_FLIGHT - .6)) / .6));
        this.bodyForce.set(0, 5.6, .3); this.bodyForced = true;
        this.toWorld(0, DECK, 0, this.lookWant);
        return;
      }
      m.beat = 3; m.since += HEAVE_FLIGHT;
      // The catch: it comes down into his hands and is stopped dead. Whoever rides it goes down.
      this.shake = Math.max(this.shake, .9);
      this.hitStop = Math.max(this.hitStop, .05);
      voice.slam(1.1);
      sfx.play('boulderCameraHit2', .5, .7, .05);
      this.tumbleDue = CATCH_TUMBLE_WAIT;
      this.tumbleSpin = -(Math.sign(this.riderVel.x) || -this.heaveSide) * CATCH_TUMBLE_SPIN;
    }
    if (m.beat === 3) {
      const c = Math.min(m.t - m.since, HEAVE_CATCH);
      this.tossY = HEAVE_CATCH_Y + HEAVE_CATCH_SPEED * c + .5 * HEAVE_STOP * c * c;
      this.tossRate = HEAVE_CATCH_SPEED + HEAVE_STOP * c;
      this.tossRho *= Math.exp(-dt * 8);
      this.heaveBody();
      this.toWorld(0, DECK, 0, this.lookWant);
      if (m.t - m.since < HEAVE_CATCH) return;
      m.beat = 4; m.since += HEAVE_CATCH;
      this.arena.scatterLeaves(HOLD_LIFT+HEAVE_GIVE_Y, 0, G_WORLD);
      this.tossY = HEAVE_GIVE_Y; this.tossRate = 0;
    }
    // Caught: it rises back to the hold, heavy in his hands. Then the fury.
    const w = 4.2;
    this.tossRate += (-w * w * this.tossY - 2 * w * this.tossRate) * dt;
    this.tossY += this.tossRate * dt;
    this.tossRho *= Math.exp(-dt * 6);
    this.heaveBody();
    this.toWorld(this.riderPos.x, this.riderPos.y + 1, 0, this.lookWant);
    if (m.t - m.since > HEAVE_SETTLE) this.begin('fury', next => { next.windup = 2.7; });
  }

  /** His body under the stage he heaves: crouched as it dips, rising as it is driven up, and taking the catch down
   * with it, so his arms keep their reach to its ends. */
  private heaveBody(): void {
    this.bodyForce.set(0, clamp(2 + .85 * this.tossY, -4, 5.6), .6);
    this.bodyForced = true;
    this.pitchWant = .1 * clamp(-this.tossY / 4.5, 0, 1);
  }

  /** The heave's hands in flight, in the world (nothing of the stage holds them): thrown up after it, palms up, then
   * down to wait under where its ends will come down, cupped for the catch, and there as it arrives. */
  private heaveHands(f: number): void {
    const end = HEAVE_FLIGHT, up = HEAVE_RELEASE + 5.5 * Math.sin(Math.PI / 2 * clamp(f / .45, 0, 1));
    const wait = HEAVE_CATCH_Y + 1.6;
    const y = f < .45 ? up
      : f < end - .5 ? up + (wait - up) * smooth((f - .45) / (end - .95))
      : wait + (HEAVE_CATCH_Y - wait) * smooth((f - (end - .5)) / .5);
    for (const side of SIDES) {
      const hand = this.intents[side], k = sideSign(side);
      hand.stage = false;
      // (where its grip on the stage will be, the stage at the hold raised by y)
      hand.at.set(k * GRIP_X, GRIP_Y + HOLD_LIFT + y, GRIP_Z);
      hand.aim.set(0, 0, 1);
      hand.dorsal.set(k * Math.SQRT1_2, -Math.SQRT1_2, 0);
      copyHandShape(hand.shape, f < end - .7 ? HAND_SHAPES.open : HAND_SHAPES.cradle);
      hand.follow = 3.4; hand.damping = .75; hand.fingerFollow = 4; hand.pin = false;
    }
  }

  /** He catches the stage, then roars with green fire in his throat.
   * A restart from the finale opens with a shorter roar. */
  private stepFury(m: Move): void {
    const T = m.windup, roarAt = T * .3;
    this.wantFace(0, FACE_Y, smooth(m.t / Math.min(1.2, T * .5)));
    this.lookOn = 1; this.toWorld(this.riderPos.x, this.riderPos.y + 1, 0, this.lookWant);
    if (this.crossed(.1)) { this.tossRate -= 2.4; this.shake = Math.max(this.shake, .4); }
    if (this.crossed(roarAt)) {
      // The restart has only 1.12 seconds left here. The snarl
      // crests half a second in, on the shortened jaw accent.
      if (T < 2) this.acting.roar('snarl', 1.19);
      else this.acting.roar('growl', 1.08);
      this.shake = Math.max(this.shake, .7); this.rig.glow.flash = .6;
    }
    const roaring = clamp((m.t - roarAt) / .25, 0, 1) * clamp((T - .2 - m.t) / .4, 0, 1);
    this.jawWant = roaring;
    this.pitchWant = -.22 * roaring;
    this.rig.glow.maw = Math.max(this.rig.glow.maw, roaring * .85);
    this.rig.glow.rage = Math.max(this.rig.glow.rage, .3 * smooth(m.t / T));
    if (roaring > .5 && Math.floor(m.t * 10) !== Math.floor(m.last * 10)) {
      const p = this.toLevel(this.rig.fixedFace.nose,_v);
      this.embers.burst(p.x,p.y-.93,p.z+.63,3,6,.22,1,.8);
    }
    if (m.t > T) this.begin('volley', next => { next.windup = VOLLEY_INHALE[0]; });
  }

  /** Each sneeze starts with an inhale (beat 0) and launch (1). A spin
   * sends the shot back (2), otherwise it bursts on the stage (3). A hit
   * leaves him reeling (4). He catches the third return in his teeth and
   * spits it back (m.extra). One last parry knocks him out. */
  private stepVolley(m: Move): void {
    const hits = Math.min(2, this.volleyHits);
    this.wantFace(clamp(this.riderPos.x * .3, -4, 4), FACE_Y, 1);
    this.lookOn = 1;
    const mark = this.marks[3], ring = this.marks[5];
    if (m.beat === 0) {
      // He draws breath. A hot glob swells under one nostril.
      const W = m.windup, k = clamp(m.t / W, 0, 1);
      if (m.last === 0) this.acting.breath('hitch', 1.21/W);
      // Tip the nose up on the inhale, then snap it down on the sneeze.
      this.pitchWant = -.2 * smooth(k);
      this.jawWant = .25 + .75 * smooth(k);
      this.rig.glow.maw = Math.max(this.rig.glow.maw, .45 + .55 * k);
      this.bomb.hold(this.mouth, k);
      m.x = this.rockAim();
      this.rockMarks(m.x, .15 + .85 * k,m.t-W);
      this.toWorld(this.riderPos.x, this.riderPos.y + 1, 0, this.lookWant);
      if (m.t < W) return;
      this.acting.breath('volley', 1.04-.068*hits);
      this.rig.sneeze(.76);
      this.lob(m.x, VOLLEY_FLIGHT[hits]);
      m.beat = 1; m.since = m.t;
      return;
    }
    if (m.beat === 1) {
      // In flight: the mark burns. A spin sends it back (applyRock); otherwise it lands.
      const after = m.t-m.since;
      this.jawWant = .2+.6*Math.exp(-after*5)+(m.extra ? .58*Math.sin(after*16-1.36)*Math.exp(-after*3.3) : 0);
      this.pitchWant = .22 * Math.exp(-(m.t - m.since) * 4);
      this.rockMarks(m.x, 1,after);
      this.toWorld(this.bomb.pos.x, this.bomb.pos.y, 0, this.lookWant);
      if (this.bomb.state === 'back') { m.beat = 2; m.since = m.t; mark.hide(); ring.hide(); return; }
      if (this.bombEvent === 'landed') { this.burstRock(); m.beat = 3; m.since = m.t; mark.hide(); ring.hide(); return; }
      // (burst on the rider, who walked into it: its flight is over all the same)
      if (this.bomb.state === 'boom' || this.bomb.state === 'off') { m.beat = 3; m.since = m.t; mark.hide(); ring.hide(); }
      return;
    }
    if (m.beat === 2) {
      // Coming back at him: he sees it, too late.
      this.bomb.retarget(this.mouth);
      this.toWorld(this.bomb.pos.x, this.bomb.pos.y, 0, this.lookWant);
      const reply = clamp((m.t-m.since)/(RETURN_FLIGHT*(m.extra ? .8 : 1)),0,1);
      const brace = this.volleyHits === 2 && !m.extra;
      this.jawWant = .26+.53*smooth(reply/.62) - (brace ? .63*smooth((reply-.58)/.42) : 0);
      this.pitchWant = -.111*Math.sin(Math.PI*reply);
      if (this.bombEvent !== 'arrived') return;
      if (this.volleyHits === 2 && !m.extra) {
        // The last rock: caught in his teeth and spat straight back, faster.
        m.extra = true;
        this.holdImpact(.092,.366);
        this.rig.flinch(.35);
        sfx.play('crunch', .8, .6, 0);
        this.acting.roar('bark', 1.08);
        m.x = this.rockAim();
        this.lob(m.x, VOLLEY_SPITBACK);
        m.beat = 1; m.since = m.t;
        return;
      }
      this.rockHit();
      m.beat = 4; m.since = m.t;
      return;
    }
    if (m.beat === 3) {
      // Burst on the stage: a moment, then another at the same pace.
      if (m.t - m.since < .06) this.hazards.push({ box: { x0: this.bomb.pos.x - BLAST_REACH, x1: this.bomb.pos.x + BLAST_REACH,
        y0: this.bomb.pos.y - BLAST_REACH - .9, y1: this.bomb.pos.y + BLAST_REACH - .9 }, cause: 'blast' });
      this.toWorld(this.riderPos.x, this.riderPos.y + 1, 0, this.lookWant);
      if (!this.riderDead && m.t - m.since > 1.1) this.begin('volley', next => { next.windup = VOLLEY_INHALE[Math.min(2, this.volleyHits)]; });
      return;
    }
    // Struck in the face and reeling; then the next rock.
    if (this.defeated) return;
    const u = m.t - m.since;
    this.pitchWant = -.22 * Math.exp(-u * 2.5);
    this.jawWant = .35 * Math.exp(-u * 3);
    this.toWorld(this.riderPos.x, this.riderPos.y + 1, 0, this.lookWant);
    if (u > 1.35) this.begin('volley', next => { next.windup = VOLLEY_INHALE[Math.min(2, this.volleyHits)]; });
  }

  /** Where the rock is aimed: at the rider, a little ahead of how he moves, on the stage. */
  private rockAim(): number {
    return clamp(this.riderPos.x + this.riderVel.x * .22, -END + .9, END - .9);
  }

  /** The rock's mark: a beam over where it will land, as wide as its burst reaches a body (BLAST_REACH and a
   * body's half width). Keep the ring a finger's width above the coping. */
  private rockMarks(x: number, heat: number, lockedFor: number): void {
    const floor = titanSurfaceY(x), mark = this.marks[3], ring = this.marks[5];
    mark.heat = heat; mark.strike(x - BLAST_REACH - .5, x + BLAST_REACH + .5, floor, 4.5);
    const radius = 1.18+.41*(1-heat);
    ring.heat = heat; ring.circle(x, floor+radius+.235, radius,lockedFor);
  }

  /** Spit the rock from his mouth to land on x, `flight` seconds on, lobbed over the line between them. */
  private lob(x: number, flight: number): void {
    _v.set(x, titanSurfaceY(x) + .9, 0);
    if (this.bomb.state !== 'held') this.bomb.hold(this.mouth, 1);
    this.bomb.throwAt(_v, flight, 3.5 + flight * 2);
    sfx.play('woosh', .64, .72, .05);
    this.jawWant = 1;
    this.shake = Math.max(this.shake, .3);
    const extra = this.move.extra;
    const p = this.toLevel(extra ? this.rig.fixedFace.lips : this.rig.fixedFace.nose,_v);
    this.embers.sneeze(p.x+(extra ? 0 : this.volleyHits%2 ? 1.24 : -1.24),p.y-(extra ? 0 : .94),p.z+1,flight);
  }

  /** A rock bursts where it is (landed, or walked into). */
  private burstRock(): void {
    this.bomb.explode(1);
    sfx.play('tntBoom', .85, 1.05, .05);
    this.shake = Math.max(this.shake, .55);
  }

  /** A rock sent back strikes him in the mouth: a third of his last pip. The third ends him. */
  private rockHit(): void {
    this.volleyHits++;
    const final = this.volleyHits >= 3;
    this.health = Math.max(0, 1 - this.volleyHits / 3);
    if (this.health < 1e-6) this.health = 0;
    const p = this.toLevel(this.rig.fixedFace.lips,_v);
    p.z += 1.38;
    this.bomb.explode(final ? 1.9 : 1.15,p);
    this.holdImpact(final ? .32 : .12,final ? .57 : .432);
    this.rig.flinch(final ? 1.5 : 1.1);
    this.rig.glow.flash = 1;
    this.rig.glow.rage = Math.min(1, this.rig.glow.rage + (final ? 1 : .3));
    voice.stung(); voice.crack();
    this.acting.hurt(final);
    sfx.play('tntBoom', 1, final ? .62 : .85, 0);
    if (final) { this.defeat(); return; }
    // His grip slips: the stage lurches in his hands and rolls.
    this.tossRate -= 3.2;
    this.tossRhoRate += (this.volleyHits % 2 ? 1 : -1) * .35;
  }

  /** The last rock bursts in his mouth. His grip slips and the stage lurches down in his hands; one hand and then the
   * other go to his face, and the stage drops onto the rock shelf below (stepDrop) and settles there. He reels and
   * topples back into the abyss. A beat after the stage comes to rest, with the rider on his feet, the results. */
  private stepDefeat(m: Move): void {
    if (m.last === 0) m.s = this.riderPos.x < 0 ? -1 : 1;
    this.windowKind = null;
    this.rig.glow.maw = 1-smooth((m.t-.217)/1.08);
    this.rig.glow.rage = 1-smooth((m.t-.414)/1.75);
    // The last of the cinders escape as his jaw drops.
    if (m.t < 1.34 && Math.floor(m.t * 12) !== Math.floor(m.last * 12)) {
      const p = this.toLevel(this.rig.fixedFace.lips,_v);
      p.z += 1.38;
      this.embers.spit(p,1,true);
    }
    if (this.crossed(.35)) this.acting.howl();
    if (this.crossed(2.5)) voice.collapse(3.5);
    if (this.crossed(3.1)) voice.fall(1.6);
    this.jawWant = m.t < 2.4 ? .9 : .6;
    // (the fight ends in round three; on the see-saw's pillar, as none does, the stage would settle level on it)
    const dropping = this.round > 1;
    if (dropping) this.stepDrop(m);
    else {
      const to = { x: 0, y: 0, rho: 0 };
      this.restPose(1, to);
      this.carry(to, m.t / 2.4, 2.4, this.frame.pose);
      if (this.drop.rest < 0 && m.t > 2.4) this.drop.rest = m.t;
    }
    const head = this.rig.colliders.head.center;
    for (const side of SIDES) reel(this.intents[side],side,head,m.t,dropping);
    if (m.t < 2.4) {
      this.bodyForce.set(Math.sin(m.t * 2.3) * 2.2, -1 - m.t * .6, -1 - m.t * 1.6); this.bodyForced = true;
      this.pitchWant = -.18 - .1 * Math.sin(m.t * 3);
    } else {
      // Toppling back into the abyss, arms thrown up.
      const f = m.t - 2.4;
      const sway = 2.2*Math.sin(m.t*2.3)*(1-smooth(f/.63));
      this.bodyForce.set(sway, -2.44-.6*f-f*f*9.65, -4.84-1.6*f-5.4*f*smooth(f/.55)); this.bodyForced = true;
      this.pitchWant = -.4;
      if (m.t > SPLASH_AT) {
        // The water catches his weight. A delayed second crest tips
        // his chin back up, then he drifts as the spray falls away.
        const u = m.t-SPLASH_AT;
        const rise = smooth(u/.64), wave = Math.sin(u*4.29-.49)*Math.exp(-.684*u);
        this.bodyForce.y = -32+rise*(1.28+1.91*wave);
        this.bodyForce.x = 1.27*rise*Math.sin(1.3*u);
        // Carry the fall's backward speed into the splash. Water
        // checks it before he can slide out of the final shot.
        this.bodyForce.z = -4.84-7*(SPLASH_AT-2.4)-2.8*(1-Math.exp(-2.5*u));
        this.pitchWant += rise*(.069-.134*wave);
      }
    }
    if (this.crossed(4.3)) { this.shake = Math.max(this.shake, .6); voice.splash(1.2); }
    // The beat: from the stage at rest (and his splash), with the rider on his feet (or a while longer if not).
    const rest = this.drop.rest;
    if (rest >= 0 && m.t > Math.max(8.65, rest + DROP_BEAT) && (this.riderSupported || m.t > rest + DROP_BEAT + 2))
      this.canFinish = true;
  }

  /** The stage let go of. Its grip slips in both hands (it lurches down, its east end dips), it hangs from the west
   * hand a moment (the east end swings down), then it falls free as a body onto the rock shelf: it lands on its low
   * corner, slams flat, rocks and comes to rest. A rider on it floats as it falls (applyFrame). */
  private stepDrop(m: Move): void {
    const d = this.drop, pose = this.frame.pose, t = m.t, dt = this.stepDt;
    this.flying = d.rest < 0 || t < d.rest + 1;
    this.feltLimit = DROP_FELT;
    if (t < DROP_SLIP) {
      // (it goes on at the speed it had, eased out: stopped where it was, a bobbing stage halted under its rider)
      const tau = .25, carried = tau * (1 - Math.exp(-t / tau)), from = this.fromPose, rate = this.fromRate;
      const lurch = -1.3 * smooth(t / .4) + .12 * Math.sin(t * 34) * smooth(t / .1) * Math.exp(-t * 4);
      pose.x = from.x + rate.x * carried;
      pose.y = from.y + rate.y * carried + lurch;
      pose.rho = from.rho + rate.rho * carried - .05 * smooth(t / DROP_SLIP);
      return;
    }
    if (t < DROP_SLIP + DROP_LETGO) {
      // Hanging from the west hand: its weight turns it about that grip, the east end going down.
      if (this.crossed(DROP_SLIP)) {
        placeOnStage(this.frame.committed, -GRIP_X, GRIP_Y, _q2);
        d.px = _q2.x; d.py = _q2.y; d.rho = this.frame.committed.rho; d.w = 0;
      }
      const lever = Math.hypot(GRIP_X + DROP_COM.x, GRIP_Y - DROP_COM.y);
      d.w -= DROP_GRAVITY * (GRIP_X + DROP_COM.x) / (DROP_INERTIA + lever * lever) * dt;
      d.rho += d.w * dt;
      this.poseAbout(_DROP_PIVOT, d.px, d.py, d.rho, pose);
      return;
    }
    if (this.crossed(DROP_SLIP + DROP_LETGO)) {
      // Let go: a body in free fall from here, moving as it turned about the grip it hung from.
      placeOnStage(this.frame.committed, DROP_COM.x, DROP_COM.y, _q2);
      d.x = _q2.x; d.y = _q2.y; d.rho = this.frame.committed.rho;
      d.vx = -d.w * (d.y - d.py); d.vy = d.w * (d.x - d.px);
      d.still = 0; d.landed = false; d.rest = -1;
    }
    if (d.rest >= 0) { this.poseAbout(DROP_COM, d.x, d.y, d.rho, pose); return; }
    this.floating = !d.landed;
    d.vy -= DROP_GRAVITY * dt;
    d.x += d.vx * dt; d.y += d.vy * dt; d.rho += d.w * dt;
    // The slab's bottom corners against the shelf: each one in it is pushed out and stopped (leaving at its bounce),
    // and held by the rock's grip as hard as it presses.
    const c = Math.cos(d.rho), s = Math.sin(d.rho), ground = TITAN_SHELF.top;
    let deepest = 0, touching = 0, impact = 0, struck = 0;
    for (let i = 0; i < 2; i++) {
      const k = this.dropContacts[i], lx = (i ? 1 : -1) * DROP_CORNER_X - DROP_COM.x, ly = DROP_CORNER_Y - DROP_COM.y;
      k.rx = c * lx - s * ly; k.ry = s * lx + c * ly;
      const depth = ground - (d.y + k.ry);
      k.on = depth > -.01 && Math.abs(d.x + k.rx) < TITAN_SHELF.half;
      if (!k.on) continue;
      k.jn = 0; k.jt = 0;
      const vcy = d.vy + d.w * k.rx;
      k.bounce = vcy < -1.5 ? -DROP_BOUNCE * vcy : 0;
      if (-vcy > impact) { impact = -vcy; struck = i ? 1 : -1; }
      deepest = Math.max(deepest, depth);
      touching++;
    }
    for (let iter = 0; iter < 8 && touching > 0; iter++) {
      for (const k of this.dropContacts) {
        if (!k.on) continue;
        const vcy = d.vy + d.w * k.rx;
        let jn = (k.bounce - vcy) / (1 + k.rx * k.rx / DROP_INERTIA);
        const total = Math.max(0, k.jn + jn); jn = total - k.jn; k.jn = total;
        d.vy += jn; d.w += k.rx * jn / DROP_INERTIA;
        const vcx = d.vx - d.w * k.ry;
        let jt = -vcx / (1 + k.ry * k.ry / DROP_INERTIA);
        const held = clamp(k.jt + jt, -DROP_FRICTION * k.jn, DROP_FRICTION * k.jn); jt = held - k.jt; k.jt = held;
        d.vx += jt; d.w -= k.ry * jt / DROP_INERTIA;
      }
    }
    if (deepest > 0) d.y += deepest;
    if (touching > 0) d.w *= Math.exp(-dt * .8);
    if (impact > 5 && this.time - this.lastThud > .2) {
      // A corner strikes the rock: the first blow hard, the rocking's lighter.
      this.lastThud = this.time;
      const hard = clamp(impact / 30, .25, 1);
      this.shake = Math.max(this.shake, .35 + .65 * hard);
      voice.slam(.5 + .8 * hard);
      sfx.play('tntBoom', .45 + .5 * hard, .5, .05);
      this.embers.burst(struck * DROP_CORNER_X, DROP_CORNER_Y + .4, 2.5, Math.round(10 + 30 * hard), 6 + 8 * hard, .28, 2, .8, true);
      d.landed = true;
    }
    if (touching === 2 && Math.abs(d.vx) + Math.abs(d.vy) < .15 && Math.abs(d.w) < .03) d.still += dt; else d.still = 0;
    if (d.still > .35) { d.rest = t; d.vx = d.vy = d.w = 0; }
    this.poseAbout(DROP_COM, d.x, d.y, d.rho, pose);
  }

  /** What holds the stage up this step (see Support). */
  private supportNow(): Support {
    const m = this.move;
    if (m.kind === 'defeat' && this.round > 1 && m.t >= DROP_SLIP + DROP_LETGO) return this.drop.landed ? 'ground' : 'falling';
    if (this.round === 1 && (m.kind !== 'tear' || m.t < 1.4)) return 'pillar';
    if ((m.kind === 'heave' && m.beat === 2) || (m.kind === 'toss' && m.beat === 1)) return 'thrown';
    return this.holdingHands() > 0 ? 'held' : 'none';
  }

  /** How many hands hold an end of the stage: pinned to its grip, and there (each wrist as measured). */
  private holdingHands(): number {
    let n = 0;
    for (const side of SIDES) {
      const hand = this.intents[side], w = this.wristL[side], k = sideSign(side);
      if (hand.pin && hand.stage && Math.hypot(w.x - k * GRIP_X, w.y - GRIP_Y, w.z - GRIP_Z) < GRIP_NEAR) n++;
    }
    return n;
  }
}
