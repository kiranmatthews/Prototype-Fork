import * as THREE from 'three';
import type { Checkpoint, CustomLevelData, Level } from '../level';
import { puffs } from '../puffs';
import type { BossEncounter, EncounterRider, EncounterShot } from './encounter';
import { BossPlate } from './plate';
import { Brood, SLITHER, type Wave } from './gorgonBrood';
import { Finale, type Show } from './gorgonFinale';
import { glowAhead, HitRing, LaneMarks, Motes, RippleGlow } from './gorgonFx';
import { CLEAR, FALL, Gaze } from './gorgonGaze';
import { Lock } from './gorgonHair';
import { clamp, Dice, disposeTree, follow, lerp, smooth, steady } from './gorgonKit';
import { GorgonRig, LOCKS } from './gorgonRig';
import { SnakeKit } from './gorgonSnake';
import { LANE_GAP, laneOf, laneX } from './gorgonLanes';
import { FLAT, LIP, steepness, stoneAt } from './gorgonSides';
import { BARE, GorgonTrack, PLANKS, RAZED, TILE, WHOLE, type TileState } from './gorgonTrack';
import { Props, PROPS, Tresses, type Tress } from './gorgonTress';
import { Rail } from '../rails';
import { TUNING } from '../tuning';
import { gorgonVoice as voice } from './gorgonVoice';
import { GorgonWorld } from './gorgonWorld';

// MADAME PETRA FYE, GORGON OF THE STAGE: a chase down a railway over the sea, and every part of it is ground.
//
// She rides the last wagon of her own train with her back to her mirror and her face to the rider, and runs
// from him at whatever speed he can make. Her hair is nine snakes. Nothing he can do on foot or in the air
// reaches her: he gets to her by grinding what she throws at him.
//
// Round 1, THE STRIKE. A lock rears over his lane and comes down on it; stuck by its teeth, it is a rail
// from the line to her scalp. She whips it to throw him; he hops the hump. At the top he tears it out.
// Between the rounds, THE BROOD (gorgonBrood): cut locks come back down the lanes at him, teeth first, and are ground to pieces.
//
// Round 2, THE STARE (gorgonGaze). Her glasses went with the third lock, and the deck falls away behind her:
// rails over the sea, and nothing else. What her light touches turns to stone, but for whoever is behind one of
// the barricades that spring up out of the line. Her own hair is not behind anything: caught in mid-strike it
// drops as a stone neck, and it crumbles.
//
// Round 3, HER HAIR DOWN (gorgonTress). She lets the last three down behind the train and leaves nothing else
// standing. Each is worn away by being ridden, and she shakes them and throws her dressing table at him to
// have him off first. The last one runs out of slack: a long climb to her, with everything coming down it.
//
// The last act, THE MIRROR (gorgonFinale). Bald, she goes over him into the sea and comes up behind him, and he grinds to light the
// bulbs round her mirror, until she can see herself in it.
//
// Whole track is a trough of stone, and its sides bring him back (gorgonSides). Off the end of it he runs on along a bare rail.
//
// Distance along the line is `s`, forward (-z). The script of the fight is a coroutine: one yield, one step.

type Script = Generator<void, void, void>;

/** One for each lock of her hair, and one for herself. */
const MAX_HEALTH = 10;
/** Health at the start of each stop: the three rounds and the finale. */
const STOP_HEALTH = [10, 7, 4, 1] as const;
/** Each stop runs its own line, this far apart across the sea, so none is ever seen from another. */
export const GORGON_STOP_X = [0, 400, 800, 1200] as const;
/** How far ahead of him her wagon keeps (m). */
const LEAD = 31;
/** And while her brood is out: far enough for him to see each of them come, and the next of a chain behind it. */
const BROOD_LEAD = 42;
/** Off the neck and this near her wagon, a caught lock tears itself loose. */
const LOOSE_GAP = 11;
/** How low her head comes to look along the line at him. */
const STOOP = 5.85;
/** How long her light lasts, and takes to be gone (s); and the least there may be from a barricade standing up to the light it is for. */
const FLARE = .3, FADE = .07, FAIR = 1.15;
/** Where he is to be when it is let go: so far short of the barricade that the light has come and gone, and then the leaf is down, before he is there. */
const refuge = (pace: number): number => Math.max(5, CLEAR + .6 + pace * (FLARE + FADE + FALL));
/** ...but one who is on his way in is waited for so long (s): most of what is left of a hop that was begun in time. */
const HOP = .2;
/** How far a ripple in her hair throws the needle of whoever lets it go through under him. */
const JAR = .5;
/** Between one thing that is to be hopped and the next, as they get to him (s): .52 of it is his hop over the first, and then he wants his trucks down, and Jump down and up
 * again. (Tuned with riders who have human hands: at .65 nearly all of them came down on the next one, at .72 every fifth; from .78 on none who hopped what he saw.) */
const BEAT = .9;
/** ...and the least he has from its leaving her to its being there (s): a third of a second to see it, a tenth for his thumb, and as much again to choose the moment. */
const LOOK = .75;
/** The pace of a rider on foot at a run (m/s). */
const RUN = 9;
/** From being shown the next lane to being in it, on foot: a moment to see it, half a second across, and some to spare (s). */
const CROSS = 1.2;

/** How her train moves: keeping its lead, held back by a caught lock, or leaping away. */
type Haul = 'lead' | 'drag' | 'bolt' | 'stand';
/** What she is doing with herself. */
type Mood = 'primp' | 'notice' | 'sit' | 'conduct' | 'yanked' | 'reel' | 'laugh' | 'sulk' | 'rage' | 'charge' | 'flare' | 'flip' | 'hurl' | 'haul';

const _v = new THREE.Vector3(), _w = new THREE.Vector3();
const _eyes: [THREE.Vector3, THREE.Vector3] = [new THREE.Vector3(), new THREE.Vector3()];
const GOLD = 0xffd36a, GREEN = 0x4fe08f;
/** How long what a side of the trough gave him lasts him on the flat (s): it leaves him in the outer lane. A body slides where a board rolls,
 * and lies still sooner. (Tuned over knock-downs at every height of it: he is up as soon as he is from the middle of the deck.) */
const EASE = .35, SKID = .15;
/** How hard the stone brings a board's nose round, to what its slope alone would. (Tuned with a thumb held hard over: at 1 he hung there with
 * his nose to the lip and slid along it; at 2 the stone turns quicker than the thumb from halfway up, and he carves up it and down.) */
const CARVE = 2;
/** A man on his feet runs up it as if it were flat. It takes him down this much quicker than a board, up to a pace that goes with the slope
 * (m/s, as if it were upright): running flat out straight at it he gets a metre up. (With a board's rolling he got to the lip and hung there.) */
const AFOOT = 2.5, SLIP = 24;
/** An air off a side has been popped off it from this steep on (the sine of it); is left alone once it comes in this fast (m/s); and turns this fast (rad/s). */
const POP = .05, BACK = 1.5, WHIP = 4;
const OPEN: THREE.Box3[] = [];

export class GorgonEncounter implements BossEncounter, Show {
  /** Her face by the health bar: it has its glasses on for as long as she has. */
  readonly plate = new BossPlate({ id: 'petra', glasses: () => this.rig.glasses.visible });
  readonly ready = this.plate.ready;
  readonly chase = true;
  readonly maxHealth = MAX_HEALTH;
  health = MAX_HEALTH;
  defeated = false;
  canFinish = false;
  shake = 0;
  readonly frameMatrix = new THREE.Matrix4();
  readonly frameInverse = new THREE.Matrix4();
  readonly frameQuaternion = new THREE.Quaternion();
  readonly root = new THREE.Group();
  readonly track: GorgonTrack;
  readonly world: GorgonWorld;
  readonly rig: GorgonRig;
  readonly gaze: Gaze;
  private readonly finale: Finale;
  private readonly kit = new SnakeKit();
  private readonly locks: Lock[];
  private readonly brood: Brood;
  private readonly tresses: Tresses;
  private readonly props: Props;
  readonly sparks: Motes;
  readonly scraps: Motes;
  readonly marks: LaneMarks;
  readonly ring: HitRing;
  readonly ripples: RippleGlow;
  private readonly checkpoints: Checkpoint[];
  readonly dice = new Dice(0x7e57);
  /** The stop the fight is at: rounds one to three, and the finale. */
  private stop = 0;
  private script: Script;
  beat = '';
  private bankDue = false;
  cut = true;
  hitStop = 0;
  clock = 0;
  origin = 0;
  // The train.
  wagonS = LEAD;
  wagonV = 0;
  haul: Haul = 'lead';
  lead = LEAD;
  private dragSpeed = 4;
  private wheelTick = 0;
  // The rider, as of the last step.
  riderX = 0; riderY = 0; riderS = 0; pace = 0;
  /** Where that has him among the lanes, and how high over what is under him: up a side of the trough is the outer lane still. */
  across = 0; above = 0;
  /** How fast the stone has him going, across the line, back down the side of the trough he is up (m/s). */
  private roll = 0;
  /** The walls he never sees: one each side and one behind. */
  private readonly fence: THREE.Box3[];
  riderUp = false; riderHeld = false; private riderFresh = true; riderDown = false;
  laneNow = 1;
  /** Since he was last flat on his back (s). */
  private upFor = 9;
  /** The lock he is on the back of, and how much of it is left (m). */
  private mount: Lock | null = null;
  /** The one he was on the back of before he took to the air. */
  private left: Lock | null = null;
  private climbLeft = 0;
  /** Things to do to the rider, asked for by the script, done when he next steps. */
  private readonly orders: ((rider: EncounterRider) => void)[] = [];
  private mood: Mood = 'sit';
  private moodT = 0;
  /** How far down she is to look along the line, 0..1: she stays down from one stare to the next. */
  private stoop = 0;
  private yankLane = 1;
  /** What her wagon leaves of the line from here on; up to `holdTo` it is `held` instead. */
  leaves: TileState = WHOLE;
  private held: TileState = WHOLE; holdTo = -1;
  /** The tress he is on. */
  private ride: Tress | null = null;
  private rideT = 0;
  private frayed = 0;
  /** The arm she throws with, and how far into the throw she is (s). */
  private armUp: 'l' | 'r' = 'r';
  /** Rails for the pieces of a broken stone neck beyond the first. */
  private readonly uppers: Rail[] = [];
  private litFor = 0;
  /** He was behind a barricade as it was let go. */
  private hid = false;
  /** How fast he is crossing the line (m/s). */
  private slide = 0;
  /** The lanes the barricades of this stare are for, how far along they stand (or are to), and, once they do, how much of the line before them is the place to be. */
  private shelter: { lanes: readonly number[]; s: number; deep: number } | null = null;
  /** Set by the blow that lands; the script waits on it. */
  private struck = false;
  private tornAt = new THREE.Vector3();
  private readonly shotAnchor = new THREE.Vector3();
  private close = 0;
  /** Since the lens was last on her and nothing else (s). */
  private away = 9;
  /** How far the lens has come up to look down the line at what is sent along it, 0..1. */
  private lookUp = 0;

  constructor(private readonly level: Level, parent: THREE.Object3D, _data: CustomLevelData | null) {
    this.root.name = 'Rusty Rails'; parent.add(this.root);
    this.world = new GorgonWorld(this.root);
    this.gaze = new Gaze(this.root);
    this.track = new GorgonTrack(level, this.root, this.gaze.light);
    this.rig = new GorgonRig(this.root);
    this.locks = LOCKS.map((_, i) => new Lock(this.kit, i));
    for (const lock of this.locks) this.root.add(lock.snake.group);
    this.sparks = new Motes(this.root); this.scraps = new Motes(this.root, true);
    this.ring = new HitRing(this.root); this.marks = new LaneMarks(this.root, (s0, s1) => this.track.sidesAlong(s0, s1)); this.ripples = new RippleGlow(this.root);
    this.brood = new Brood(this.kit, this.root, 5, this.sparks, this.ring);
    this.tresses = new Tresses(this.kit, this.root); this.props = new Props(this.root, this.scraps);
    for (let i = 0; i < 2; i++) {
      const rail = new Rail(Array.from({ length: 16 }, (_, k) => new THREE.Vector3(0, -900, -k)), false);
      rail.grindable = rail.walkable = false; rail.slopeGravity = 0; rail.drive = 14.5; rail.drivePull = 11; steady(rail, .3); rail.object.name = `Stone neck ${i + 1}`; this.uppers.push(rail);
    }
    for (const lock of this.locks) lock.onCrumble = at => this.chip(at, 5);
    this.finale = new Finale(this, this.kit);
    // (no snake of hers has eyes of stone before her light is on it: here is a pair that nobody sees, for the loading screen)
    const stony = new THREE.Mesh(this.kit.eyes, this.kit.stoneEye); stony.visible = false; stony.name = 'Eyes of stone'; this.root.add(stony);
    // (what is only light throws no shadow. The game knows light by its material, and hers is made of ones of its own)
    this.root.traverse(o => { if (((o as THREE.Mesh).material as THREE.ShaderMaterial | undefined)?.isShaderMaterial) o.userData.noShadow = true; });
    this.fence = level.containmentWalls.splice(0);
    level.addCollisionSurfaces([this.finale.terminus.ground], [...this.locks.map(lock => lock.rail), ...this.uppers, ...this.brood.rails, ...this.tresses.rails, ...this.finale.rails]);
    // Its checkpoints are the rounds' starts, not crates: never seen, never touched, banked by the fight.
    this.checkpoints = level.checkpoints.slice(0, 3);
    for (const cp of this.checkpoints) {
      const art = cp.art; if (!art) continue;
      const hide = (): void => { art.root.visible = false; };
      hide(); void art.ready.then(hide, hide);
    }
    this.track.onBreak = (s, kind) => {
      const near = clamp(1 - (s - this.riderS) / 70, .15, 1);
      if (kind === 'deck' || this.dice.next() < .6) voice.crumble(near * .8);
    };
    this.script = this.idle();
    this.reset(true);
  }

  // ------------------------------------------------- what the game reads --

  get phase(): number { return this.stop + 1; }
  get checkpointStop(): number { return this.stop; }
  scaleTime(dt: number): number { if (this.finale.stopped) return this.finale.scale(dt); if (this.hitStop <= 0) return dt; this.hitStop -= dt; return dt * .05; }
  setViewport(_height: number): void { /* the shot asks for nothing by the pixel */ }
  consumeCameraCut(): boolean { const cut = this.cut; this.cut = false; return cut; }
  worldDirectionToLevel(direction: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 { return out.copy(direction); }
  carryDelta(): THREE.Vector3 | null { return null; }

  present(alpha: number): void {
    const pulse = .78 + .22 * Math.sin(this.clock * 9);
    this.track.present(alpha); this.rig.present(alpha, this.finale.stopped ? 1 : alpha); this.finale.present(alpha);
    for (const lock of this.locks) lock.snake.present(alpha, pulse);
    this.brood.present(alpha, pulse, this.ripples); this.tresses.present(alpha, pulse); this.props.present(alpha);
    // Red round what is to be hopped: the ripples in her hair (her tail's are lit already, and her brood's mouths), and what rolls down it. That has colours of its own, so its light stands behind it.
    for (const { snake } of [...this.locks, ...this.tresses.all]) this.ripples.take(snake, 2.2, this.riderS);
    for (const { live, mesh, s, t } of this.props.rolls) if (live) this.ripples.at(mesh.position, 2.2, clamp(t / .1, 0, 1) * glowAhead(s - this.riderS), -2);
    this.ripples.present();
    if (!this.finale.active) { this.rig.eye(-1, _eyes[0]); this.rig.eye(1, _eyes[1]); } this.gaze.present(alpha, _eyes, this.clock);
    this.sparks.viewer = this.pace; this.sparks.present(alpha); this.scraps.present(alpha); this.marks.present(); this.ring.present();
    this.world.present(this.origin + this.riderX * .3, this.riderS);
  }

  /** With the curtain down: all that the fight hides until it wants it, shown, and then as it was. (A dozen programs of hers were made in the middle of it, six of them in the one frame in which her mirror wakes.) */
  warm(on: boolean): void {
    for (const [o, visible, culled] of this.shownFor.splice(0)) { o.visible = visible; o.frustumCulled = culled; }
    if (on) this.root.traverse(o => { this.shownFor.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; });
  }
  readonly straight = true;
  private readonly shownFor: [o: THREE.Object3D, visible: boolean, culled: boolean][] = [];

  shot(rider: THREE.Vector3, eye: THREE.Vector3, target: THREE.Vector3, aspect: number): EncounterShot {
    this.shotAnchor.set(0, 0, rider.z);
    const last = this.finale.shot(rider, eye, target, aspect); if (last) return { ...last, anchor: this.shotAnchor };
    if (this.beat === 'intro') {
      // Her, at her table, in front of the one glass in the world she keeps blacked out.
      const k = smooth(this.moodT / 1.4), z = -this.wagonS; eye.set(this.origin + lerp(4.6, 3.4, this.mood === 'notice' ? 1 : k), lerp(7.2, 6.6, k), z + lerp(12.6, 10.6, k) * clamp(1.5 / Math.max(.5, aspect), 1, 2)); target.set(this.origin - .5, 9.3, z - 3);
      return { fov: 52, response: 2.4, anchor: this.shotAnchor };
    }
    // (tipped so that she is over the balance meter and he is under it, whichever way they are to each other; and while her brood is out a little less, so that a
    // face that comes up in his lane does so under it too. Out of the opening shot it is in as much of a hurry as he is.)
    const x = rider.x - this.origin, wide = clamp(1.6 / Math.max(.5, aspect), 1, 1.7), near = smooth(this.close), up = Math.max(0, rider.y);
    eye.set(this.origin + x * lerp(.55, .8, near), lerp(5.3, 3.9, near) + up * lerp(.35, .8, near), rider.z + lerp(9.2, 7.2, near) * wide);
    target.set(this.origin + x * lerp(.4, .35, near), lerp(.3 + smooth(this.lookUp) * .85 + up * .3, eye.y - .95, near), rider.z - 14);
    return { fov: lerp(56, 60, near), response: Math.min(this.away < 2 ? 9 : 7, 2.6 + this.away * 3.4 + this.pace), anchor: this.shotAnchor };
  }

  // ---------------------------------------------------------- lifecycle --

  reset(hard: boolean): void {
    if (hard) { this.stop = 0; this.shown.clear(); }
    this.begin(this.stop);
  }

  debugRound(round: number): void { this.shown.clear(); this.begin(clamp(Math.round(round), 1, 4) - 1); }

  /** The start of a stop, everything where it begins. */
  private begin(stop: number): void {
    this.plate.restart++;
    // (once she has seen herself she stays beaten: it is only the getting away that is to do again)
    this.stop = stop; this.defeated = stop === 3 && this.shown.has('stone'); this.canFinish = false; this.health = this.defeated ? 0 : STOP_HEALTH[stop]; this.origin = GORGON_STOP_X[stop];
    this.dice.reset(0x7e57 + stop * 977);
    this.wagonS = this.lead = LEAD; this.wagonV = 0; this.haul = 'lead'; this.wheelTick = 0;
    this.riderX = this.riderY = this.riderS = this.pace = this.across = this.above = 0; this.riderFresh = true; this.riderDown = false; this.upFor = 9;
    this.roll = 0; this.mount = this.left = null; this.climbLeft = 0; this.struck = false; this.orders.length = 0; this.close = 0; this.away = 9; this.rig.stick.visible = false;
    this.hitStop = 0; this.shake = 0; this.bankDue = true; this.cut = true; this.warnings.length = 0; this.blowFor = 0; this.thrown = 0;
    this.leaves = WHOLE; this.holdTo = -1; this.held = WHOLE; this.track.plan = tile => tile * TILE < this.holdTo ? this.held : this.leaves;
    this.litFor = this.lookUp = 0; this.blow = null; this.ride = null; this.gaze.clear(); this.shelter = null; this.tresses.clear(); this.props.clear();
    if (this.gateHome) { const { x, y, z } = this.gateHome; this.level.moveFinish(x, y, z); this.gateHome = null; }
    this.finale.clear(); this.rig.wear(stop < 1);
    this.track.reset(this.origin, 0, this.wagonS); this.world.reset(this.origin, 0);
    this.marks.origin = this.origin; this.marks.clear(); this.ring.clear(); this.sparks.clear(); this.scraps.clear(); this.brood.clear();
    this.rig.placeNow(this.origin, this.wagonS); this.setMood('sit'); this.rig.bulbsLit = 0;
    this.poseBody(0);
    for (const spring of [this.rig.headAt, this.rig.chestAt, this.rig.look, this.rig.hands.l, this.rig.hands.r]) spring.snap();
    this.rig.step(0, 0);
    for (const lock of this.locks) lock.settle(this.rig, lock.index >= MAX_HEALTH - this.health);
    this.script = this.fight(stop); this.beat = '';
    // (the curtain goes up on this before the first step: without it on a train at the origin, and him under it)
    this.present(1);
  }

  dispose(): void {
    // (put back together first, wherever the fight had got to with her: each part frees what hangs on it)
    this.finale.clear();
    this.track.dispose(); this.world.dispose(); this.rig.dispose(); this.brood.dispose(); this.gaze.dispose(); this.tresses.dispose(); this.props.dispose();
    for (const lock of this.locks) lock.dispose();
    this.finale.dispose(); this.kit.dispose(); this.root.removeFromParent(); disposeTree(this.root);
  }

  get diagnostics(): Record<string, unknown> {
    const at = (v: number): number => +v.toFixed(2);
    return {
      kind: 'gorgon', stop: this.stop, health: this.health, beat: this.beat, defeated: this.defeated, canFinish: this.canFinish, mood: this.mood,
      rider: { x: at(this.riderX), y: at(this.riderY), s: at(this.riderS), pace: at(this.pace), lane: this.laneNow, held: this.riderHeld },
      wagon: { s: at(this.wagonS), v: at(this.wagonV), haul: this.haul, gap: at(this.wagonS - this.riderS) },
      strike: this.blow ? { ...this.blow } : null,
      stuck: this.locks.filter(lock => lock.mode === 'stuck' || lock.mode === 'stone').map(lock => ({ index: lock.index, lane: lock.lane, headS: at(lock.headS), nearS: at(lock.headS + lock.gone), t: at(lock.t),
        whips: lock.whips.map(whip => at(whip.s)), gaps: lock.gapsAlong().map(([a, b]) => [at(a), at(b)]) })),
      covers: (this.shelter?.lanes ?? []).map(lane => ({ lane, gap: at(this.shelter!.s - this.riderS), up: at(this.gaze.standing.find(one => one.lane === lane)?.t ?? 0) })),
      gaze: { power: at(this.gaze.power), flare: at(this.gaze.flare), open: at(this.lit) },
      mount: this.mount ? { index: this.mount.index, left: at(this.climbLeft) } : null,
      brood: this.brood.all.filter(one => one.state !== 'off').map(one => ({ state: one.state, lane: one.lane, x: at(one.x), near: at(one.nose), far: at(one.end), v: at(one.v), left: one.snake.beadsLeft })),
      broodLeft: this.brood.left, track: this.track.diagnostics,
      tresses: this.tresses.all.filter(one => one.state !== 'off').map(one => ({ i: one.index, x: at(one.xAt(this.riderS)), state: one.state, life: at(one.lifeLeft), last: one.last, alarm: at(one.alarm), taut: at(one.taut), from: at(-one.rail.points[0].z), whips: one.whips.filter(whip => whip.live).map(whip => [at(whip.s), whip.v]) })),
      ride: this.ride ? { i: this.ride.index, left: at(this.climbLeft) } : null,
      finale: this.finale.diagnostics,
      flying: this.props.flying.map(one => ({ x: at(one.x - this.origin), left: at(one.left) })), rolls: this.props.rolls.filter(one => one.live).map(one => [at(one.s), one.v]),
    };
  }

  // ----------------------------------------------------------- the rider --

  interact(dt: number, rider: EncounterRider): void {
    const p = rider.position, s = -p.z, before = this.riderFresh ? s : this.riderS;
    if (this.riderFresh) { this.riderS = s; this.riderFresh = false; }
    this.slide = (p.x - this.origin - this.riderX) / Math.max(1e-4, dt);
    this.pace += (clamp((s - this.riderS) / Math.max(1e-4, dt), 0, 26) - this.pace) * follow(7, dt);
    this.riderX = p.x - this.origin; this.riderY = p.y; this.riderS = s;
    const sides = this.track.sidesAt(s); this.across = sides ? clamp(this.riderX, -LANE_GAP - 1, LANE_GAP + 1) : this.riderX; this.above = p.y - (sides ? stoneAt(this.riderX) : 0);
    // (on a rail he is on a rail, whether on his trucks or his feet)
    this.riderUp = rider.supported; this.riderHeld = rider.holding || !!rider.walking; this.track.ridden = rider.rail ?? rider.walking;
    // (torn up under him: he goes on through the air from where he is)
    if (this.track.underFoot && this.track.ridden) { rider.throwOff(1.5, rider.speed); this.track.ridden = null; }
    this.laneNow = laneOf(this.riderX); this.upFor = rider.guarded && !rider.immune ? 0 : this.upFor + dt;
    if (this.bankDue) { rider.bank(this.stop === 0 ? null : this.checkpoints[this.stop - 1] ?? null); this.bankDue = false; }
    if (!rider.alive) { this.fallen(); return; }
    this.riderDown = false;
    // Over the side: the sea has him.
    if (p.y < -13) { rider.kill('pit'); this.fallen(); return; }
    this.holdIn(dt, rider);
    while (this.orders.length) this.orders.shift()!(rider);
    this.meetBlow(rider); if (!rider.alive) { this.fallen(); return; }
    this.meetGaze(dt, rider); if (!rider.alive) { this.fallen(); return; }
    if (this.finale.active) { this.finale.meet(dt, rider, s - before); if (!rider.alive) this.fallen(); return; }
    this.meetLocks(rider); this.meetTresses(rider, s - before); if (!rider.alive) { this.fallen(); return; }
    if (rider.alive && !this.defeated) this.brood.meet(rider, this.origin, {
      onPop: n => { voice.pop(n, this.brood.killed); this.shake = Math.max(this.shake, .16); },
      // (off its tail he is back on the line it lay on: the same grind goes on. The last of them goes off under him and has him in the air, and she has seen it)
      onKill: last => {
        rider.takedown(false); this.hitStop = Math.max(this.hitStop, last ? .13 : .06); this.shake = Math.max(this.shake, last ? 1 : .4);
        if (last) {
          this.setMood('rage'); voice.rage(.8); this.rig.jolt = 1; if (rider.rail) rider.throwOff(10, rider.speed);
          this.scraps.burst(p.x, p.y + .3, p.z - 1.2, { count: 26, speed: 9, size: .2, up: 8, color: GREEN, to: 0x127a55, life: 1.2, along: rider.speed * .8 }); return;
        }
        if (this.mood === 'laugh' || this.mood === 'sit') this.setMood('sulk');
        const line = this.track.laneRail(this.laneNow, s); if (rider.rail && !(line && rider.carryOnto(line))) rider.throwOff(2.5, rider.speed);
      },
      // Over its jaws and down on its back: that is how it is done, and it is what gets the gold.
      onClean: () => {
        const at = rider.rail!.pointAt(rider.railDistance); this.hitStop = Math.max(this.hitStop, .06); this.shake = Math.max(this.shake, .3); voice.chord(this.brood.killed);
        this.ring.fire(at.x, at.y + .2, at.z - .5, 3.4, .36, GOLD, rider.speed);
        this.sparks.burst(at.x, at.y + .1, at.z - .4, { count: 34, speed: 11, size: .24, up: 6, color: 0xfff0a0, to: 0xffa21e, life: .6, along: rider.speed * .8 });
      },
      // Its jaws shut on his board, or on him: the same red shock as any ripple he has not hopped, and she enjoys it.
      onBite: () => {
        this.hitStop = Math.max(this.hitStop, .05); this.shake = Math.max(this.shake, .7); if (this.mood === 'sit' || this.mood === 'sulk') this.setMood('laugh');
        this.sparks.burst(p.x, p.y + (rider.rail ? 0 : .8), p.z - .3, { count: 28, speed: 9, size: .22, up: 5, color: 0xff6a4a, to: 0xff1a08, life: .5, along: rider.speed * .8 });
      },
      onAlong: one => this.alongside(one.snake.rail, rider, 1.7, SLITHER.radius),
    });
    if (!rider.alive) this.fallen();
  }

  /** Whole track is a trough, and nobody goes over the side of it. Up a side, a board has the slope only along the line it points, and a man on
   * his feet has none of it: what the stone's steepness takes from either across the line, it takes here. */
  private holdIn(dt: number, rider: EncounterRider): void {
    const sides = this.track.sidesAt(this.riderS), on = rider.groundMesh !== null, steep = sides && on ? steepness(this.riderX) : 0, pull = TUNING.groundGravity * steep * dt;
    this.level.containmentWalls = sides ? this.fence : OPEN; if (sides && this.fence.length) this.carryFence();
    // (supported, he is on his feet or his wheels; if not, and on the ground, he is flat on his back)
    this.roll = !on ? 0 : rider.supported && !rider.onBoard ? Math.min(this.roll + AFOOT * pull, SLIP * steep) : (this.roll + pull) * Math.exp(-dt / (rider.onBoard ? EASE : SKID));
    // (it brings his nose round down the line as well: he carves up it and down)
    if (pull && rider.onBoard && rider.speed > 1) rider.turn(0, -1, CARVE * pull / Math.max(3, rider.speed));
    // (a grind the wrong way ends with his nose to the head of it, and there he would push at that, and not off: it brings him round, once)
    this.nosed = sides && on && rider.onBoard && rider.speed < 1 && this.riderS < this.track.tail + 1 ? this.nosed + dt : 0;
    if (this.nosed && this.nosed < Math.PI / WHIP) rider.turn(0, -1, WHIP * dt);
    if (this.roll > .02) rider.slide((this.riderX > 0 ? -1 : 1) * this.roll * dt);
    // An air off it is an air off a pipe: up, with his nose coming round down the line, never out over the lip, and down on the stone again. Popped from the
    // slope he is turned at once; one from the flat goes on as far as there is room for. (What was done to an air is part of his pace once he is down.)
    const side = Math.sign(this.riderX), out = Math.abs(this.riderX), going = this.slide * side;
    if (on) { this.popped = steep > POP; if (this.turned) rider.frame(0, 0, dt); this.turned = false; }
    else if (rider.holding) this.popped = false;
    else if (sides && rider.onBoard && out > FLAT && going > -BACK) {
      this.turned = true; rider.turn(0, -1, WHIP * dt);
      rider.rebound(side * lerp(going, (FLAT + .4 - out) * 1.2, follow(Math.max(this.popped ? 20 : 5, going / Math.max(.15, LIP.x - .2 - out)), dt)), rider.verticalSpeed);
    }
  }
  /** The ground he last left was the slope of a side; and the air since then has been turned back by it. */
  private popped = false; private turned = false;
  /** How long he has stood with his board against the head of the trough (s). */
  private nosed = 0;

  /** The fence stands about the line he is on, and across it where what is left of it behind him ends. */
  private carryFence(): void {
    const { spine } = this.level.wallPathForBox(this.fence[0])!, dx = this.origin - (spine[1].x + spine[2].x) / 2, dz = .25 - this.track.tail - spine[1].z;
    if (!dx && !dz) return;
    for (const box of this.fence) box.translate(_v.set(dx, 0, dz));
    for (const post of spine) { post.x += dx; post.z += dz; }
  }

  private fallen(): void {
    if (!this.riderDown && !this.defeated) { voice.laugh(); this.setMood('laugh'); }
    this.riderDown = true; this.mount = null; this.ride = null;
  }

  /** The blow now falling, and where: across the line at `x`, from s0 to s1, for as long as it is deadly. */
  private blow: { x: number; s0: number; s1: number; live: boolean } | null = null;

  private meetBlow(rider: EncounterRider): void {
    const blow = this.blow;
    if (!blow?.live || rider.guarded || this.defeated) return;
    if (Math.abs(this.across - blow.x) > 1.3 || this.riderS < blow.s0 || this.riderS > blow.s1 || this.above > 2.1) return;
    this.fell(rider, _v.set(this.origin + blow.x, 1, -blow.s1));
  }
  /** Something of hers has hit him. On the deck he is knocked flat; where there is no more than a rail under him he goes to pieces. (He would sink past it upright, like a man through a trapdoor.) */
  fell(rider: EncounterRider, from: THREE.Vector3): void { rider.kill(this.track.deckAt(this.riderS) ? 'contact' : 'blast', from); }

  /** On a caught lock: carried by it, thrown by its whip, and at the top of it. */
  private meetLocks(rider: EncounterRider): void {
    const on = this.locks.find(lock => lock.owns(rider.rail)) ?? null;
    if (on && on !== this.mount) this.mounted();
    this.mount = on;
    if (on || rider.supported || rider.holding) this.left = on;
    for (const lock of this.locks) { lock.ridden = lock === on; lock.missed = !on && lock === this.left && this.riderY < lock.heightAt(this.riderS) - .4; }
    if (!on) { for (const lock of this.locks) if (lock.mode === 'stuck' || lock.mode === 'stone') this.alongside(lock.near1(rider.position), rider, 1.7, .62); return; }
    this.climbLeft = on.leftFrom(rider.rail!, rider.railDistance);
    for (const whip of on.whips) if (whip.live && Math.abs(whip.s - this.riderS) < .62) {
      whip.live = false; if (rider.guarded) { voice.squeal(.6); continue; }
      voice.boing(); this.shake = Math.max(this.shake, .35);
      rider.tumble(-4); this.mount = null; return;
    }
    if (this.climbLeft < 1.7) this.tearOut(on, rider);
  }

  /** Something of hers lies along his lane. A grind that runs into it runs up on to it, and so does a man who walks the rail; anyone
   * on the ground is leaned out of its way. */
  private alongside(rail: Rail | null, rider: EncounterRider, reach: number, girth: number): void {
    if (!rail || rider.guarded) return;
    const p = rider.position, at = rail.closest(p), lift = at.point.y - p.y, dx = p.x - at.point.x;
    if (Math.abs(at.point.z - p.z) > .6 || Math.abs(dx) > girth + .45 || lift < .25) return;
    const from = rider.rail ?? rider.walking;
    if (from) { if (at.distance < reach && this.track.laneOfRail(from) >= 0) rider.carryOnto(rail); }
    else if (rider.supported && lift < 1.7 + girth * 2) rider.shove((dx < 0 ? -1 : 1) * Math.min(.16, girth + .45 - Math.abs(dx)));
  }

  private mounted(): void {
    voice.squeal(.9);
    this.sparks.burst(this.origin + this.riderX, this.riderY, -this.riderS, { count: 12, speed: 6, size: .15, up: 4, color: 0xfff2b0, to: GOLD });
  }

  /** The rider is at the root of it: out it comes. */
  private tearOut(lock: Lock, rider: EncounterRider): void {
    const stone = lock.mode === 'stone';
    rider.throwOff(12.5, 11);
    this.leaves = WHOLE; this.gaze.power = 0;
    this.mount = null; this.health = Math.max(0, this.health - 1); this.struck = true;
    this.hitStop = .13; this.shake = 1;
    this.rig.face(_v); this.rig.socket(lock.index, _w);
    this.ring.fire(_w.x, _w.y, _w.z + 1, 7.5, .42);
    this.sparks.burst(_w.x, _w.y, _w.z, { count: 46, speed: 15, size: .26, up: 7, color: 0xfff6c8, to: 0xff5aa8, life: .9 });
    if (!stone) this.scraps.burst(_w.x, _w.y, _w.z, { count: 34, speed: 10, size: .24, up: 7, color: GREEN, to: 0x127a55, life: 1.5 });
    this.tornAt.copy(_w);
    if (stone) { lock.shatter(at => this.chip(at, 6)); voice.crumble(1.4); voice.crack(1); }
    else lock.tear(1 / 60, this.dice.range(-3, 3), 9, 5);
    this.rig.bald(lock.index, true);
    this.rig.headAt.rate.add(_v.set(this.dice.range(-6, 6), 16, -14)); this.rig.chestAt.rate.z -= 8;
    this.rig.jolt = 1;
    voice.tear(); voice.shriek((MAX_HEALTH - this.health) * .6);
    puffs.burst('crateSmash', _w.x, _w.y, _w.z, { strength: 1, count: 8, tint: 0x8affc0, ambient: true });
    this.haul = 'bolt'; this.setMood('reel');
    // (and her glasses with the last of the round)
    if (this.health === STOP_HEALTH[1]) this.rig.flingGlasses();
  }

  /** On one of her tresses: wearing it away, thrown by what she sends along it, and at the top of the last. */
  private meetTresses(rider: EncounterRider, moved: number): void {
    const on = this.tresses.on(rider.rail);
    this.rideT = on && on === this.ride ? this.rideT + 1 / 60 : 0;
    if (on && on !== this.ride) { voice.squeal(.7); this.frayed = on.worn; this.sparks.burst(this.origin + this.riderX, this.riderY, -this.riderS, { count: 8, speed: 6, size: .12, up: 4, color: 0xfff2b0, to: GOLD }); }
    this.ride = on;
    if (!on) { for (const tress of this.tresses.left) if (tress.t > .15) this.alongside(tress.rail, rider, 1.7, .5); return; }
    if (on.state === 'dying') { if (!on.rail.grindable) rider.throwOff(1.5, rider.speed); return; }
    for (const whip of on.whips) if (whip.live && Math.abs(whip.s - this.riderS) < .62) {
      // (a hump that meets him as his trucks come down goes by under them)
      whip.live = false; if (this.rideT < .22 || rider.guarded) { voice.squeal(.6); continue; }
      // It throws his needle over, and him only if he was far gone already: there is nothing under him here but the sea.
      voice.boing(); this.jar(rider); break;
    }
    for (const roll of this.props.rolls) if (roll.live && Math.abs(roll.s - this.riderS) < .8 && !rider.guarded) {
      this.props.burst(roll); this.shake = Math.max(this.shake, .6); this.fell(rider, _v.copy(roll.at)); return;
    }
    if (on.last) { this.climbLeft = on.leftFrom(rider.railDistance); if (on.hauled && this.climbLeft < 1.9) this.tearLast(on, rider); return; }
    this.tresses.wear(on, Math.max(0, moved));
    // What he grinds off it comes off it.
    if (on.worn - this.frayed > 2.2) {
      this.frayed = on.worn; const k = 1 - on.lifeLeft;
      this.scraps.burst(this.origin + this.riderX, this.riderY - .1, -this.riderS, { count: 2 + Math.round(k * 3), speed: 5, size: .15, up: 4, color: GREEN, to: 0x127a55, life: .7, along: this.pace * .35 });
      if (k > .3) voice.fray(k);
    }
    if (on.lifeLeft <= 0) this.wornThrough(on, rider);
  }

  /** A ripple has gone through under his trucks. */
  jar(rider: EncounterRider): void {
    rider.unsettle(JAR); this.hitStop = Math.max(this.hitStop, .05); this.shake = Math.max(this.shake, .55);
    this.sparks.burst(this.origin + this.riderX, this.riderY, -this.riderS, { count: 18, speed: 8, size: .16, up: 5, color: 0xffd2c4, to: 0xff2a12, life: .45, along: rider.speed * .8 });
  }

  private wornThrough(tress: Tress, rider: EncounterRider): void {
    tress.part(1); this.health = Math.max(0, this.health - 1); this.struck = true; // (a second is time to see it and be gone; half of one was not)
    this.hitStop = .1; this.shake = 1;
    // (whatever she had in the air goes to pieces with her nerve: he is not dropped into a blow)
    this.props.fumble(); this.warnings.length = 0; this.blow = null;
    this.sparks.burst(this.origin + this.riderX, this.riderY, -this.riderS, { count: 26, speed: 11, size: .2, up: 6, color: 0xfff6c8, to: 0xff5aa8, life: .8, along: rider.speed * .6 });
    this.ring.fire(this.origin + this.riderX, this.riderY + .4, -this.riderS - 1, 4.5, .36);
    this.rig.bald(tress.index, true); this.rig.socket(tress.index, _w); this.scraps.burst(_w.x, _w.y, _w.z, { count: 20, speed: 8, size: .24, up: 6, color: GREEN, to: 0x127a55, life: 1.2 });
    this.rig.headAt.rate.add(_v.set(this.dice.range(-7, 7), 12, -12)); this.rig.jolt = 1;
    voice.part(); voice.shriek((MAX_HEALTH - this.health) * .6); this.setMood('reel');
  }

  /** At the root of her last lock: she comes out of her seat with it. */
  private tearLast(tress: Tress, rider: EncounterRider): void {
    rider.throwOff(13, 11.5); this.leaves = WHOLE; this.ride = null; this.struck = true;
    this.health = Math.max(1, this.health - 1); this.hitStop = .2; this.shake = 1.2;
    this.rig.socket(tress.index, _w); this.ring.fire(_w.x, _w.y, _w.z + 1, 10, .5);
    this.sparks.burst(_w.x, _w.y, _w.z, { count: 60, speed: 17, size: .28, up: 8, color: 0xfff6c8, to: 0xff5aa8, life: 1 });
    this.scraps.burst(_w.x, _w.y, _w.z, { count: 40, speed: 11, size: .26, up: 8, color: GREEN, to: 0x127a55, life: 1.6 });
    tress.part(0); this.rig.bald(tress.index, true); this.rig.jolt = 1; this.props.clear();
    voice.tear(); voice.part(); voice.shriek(6);
    this.haul = 'bolt'; this.lead = LEAD; this.setMood('reel');
  }

  // ------------------------------------------------------------ the step --

  update(dt: number): void {
    this.clock += dt; this.away = this.beat === 'intro' ? 0 : this.away + dt;
    this.shake = Math.max(0, this.shake - dt * 1.9);
    if (this.blowFor > 0 && --this.blowFor === 0) this.blow = null;
    for (let i = this.warnings.length - 1; i >= 0; i--) if (!this.warnings[i]()) this.warnings.splice(i, 1);
    if (dt > 0) this.script.next();
    const before = this.wagonS;
    this.stepTrain(dt);
    this.rig.place(this.origin, this.wagonS);
    if (this.finale.active) this.finale.pose(dt); else this.poseBody(dt);
    this.rig.step(dt, this.wagonV);
    const moved = this.wagonS - before, floor = (_x: number, z: number): number => this.track.deckAt(-z) ? 0 : -900;
    for (const lock of this.locks) lock.step(dt, this.rig, moved, this.clock, floor, this.riderS);
    for (const tress of this.tresses.all) tress.step(dt, this.origin, this.rig, this.riderS, this.wagonS, this.clock, s => this.track.deckAt(s));
    this.props.step(dt, moved, this.riderS);
    this.rig.eye(0, _v);
    this.gaze.step(dt, this.riderS, this.pace, _v, this.sparks, this.scraps, s => this.track.deckAt(s));
    // (gold, as whatever is good for him is: the lane from the first, up to the barricade once there is one, and full where he is to be)
    if (this.shelter && this.beat === 'charge') { const from = this.riderS - 2.5, { lanes, s, deep } = this.shelter, to = deep ? s - .3 : this.wagonS; for (const lane of lanes) this.marks.setAt(1 + lane, laneX(lane), .1, from, to, deep / Math.max(1, to - from), 1.9, true); }
    if (!this.finale.active) { this.rig.glare.want = clamp(this.gaze.power + this.gaze.flash * 1.5, 0, 2); this.world.glare = Math.max(this.gaze.flash * .85, this.world.glare * (1 - follow(7, dt))); }
    this.track.update(dt, this.riderS, this.wagonS); this.finale.step(dt);
    this.brood.update(dt, this.origin, this.pace, this.wagonS, this.riderDown);
    this.world.update(dt, this.riderS);
    this.sparks.update(dt); this.scraps.update(dt); this.marks.update(dt); this.ring.update(dt);
    const climbing = !!this.mount || !!this.ride?.hauled || this.beat === 'climb'; // (a hop is still the climb)
    this.close += ((climbing ? 1 : 0) - this.close) * follow(climbing ? 3.2 : 2.4, dt); this.lookUp += ((this.beat === 'brood' ? 1 : 0) - this.lookUp) * follow(2.4, dt);
    for (const cp of this.checkpoints) { if (cp.art) cp.art.root.visible = false; if (!cp.box.isEmpty()) cp.box.makeEmpty(); }
  }

  /** Her train: it keeps its lead whatever he does, until one of her own locks holds it back. */
  private stepTrain(dt: number): void {
    const gap = this.wagonS - this.riderS;
    let want = 0, gain = 26;
    if (this.haul === 'lead') want = clamp(this.pace + (this.lead - gap) * 1.5, 0, 34);
    else if (this.haul === 'drag') { want = this.dragSpeed; gain = 70; }
    else if (this.haul === 'bolt') {
      want = 36; gain = 90;
      const closing = Math.max(0, this.wagonV - this.pace);
      if (gap + closing * closing / 60 > this.lead) this.haul = 'lead';
    }
    this.wagonV += clamp(want - this.wagonV, -gain * dt, gain * dt); this.wagonS += this.wagonV * dt;
    this.wheelTick += this.wagonV * dt;
    if (this.wheelTick > TILE) { this.wheelTick -= TILE; voice.wheels(clamp(.34 * (LEAD / Math.max(8, gap)), .08, .5), clamp(this.wagonV / 12, .6, 2)); }
  }

  // ------------------------------------------------------------- herself --

  private setMood(mood: Mood): void { if (this.mood !== mood) { this.mood = mood; this.moodT = 0; } }

  private poseBody(dt: number): void {
    const rig = this.rig, t = this.clock, gap = this.wagonS - this.riderS;
    this.moodT += dt; this.stoop = clamp(this.stoop + (this.mood === 'charge' || this.mood === 'flare' ? dt : -dt) / .5, 0, 1);
    rig.settle();
    rig.look.want.set(this.riderX, this.riderY + 1.2, gap);
    let lid = .44, brow = .1, gape = .04, smile = .7, tilt = Math.sin(t * .9) * .08;
    const { headAt, hands } = rig;
    headAt.want.x += Math.sin(t * .8) * .25; headAt.want.y += Math.sin(t * 1.7) * .08;
    hands.l.want.y += Math.sin(t * 1.3) * .15; hands.r.want.x += Math.sin(t * 1.9) * .3; hands.r.want.y += Math.cos(t * 1.9) * .2;
    if (this.mood === 'primp') {
      // Her lips, by feel, as ever.
      const go = Math.sin(this.moodT * 4.6); headAt.want.set(-.15, 9.1, -2.5); rig.look.want.set(-2.2, 9.6, 16); hands.r.want.set(.92 + go * .26, 7.62 + Math.abs(go) * .05, -.42); rig.grip.r = true; hands.l.want.set(-2.0, 10.3 + Math.sin(this.moodT * 7) * .12, -2.1);
      brow = .7; gape = .16; smile = .55 + go * .25; tilt = -.13;
    } else if (this.mood === 'notice') {
      // Company.
      const k = smooth(this.moodT / .22); headAt.want.set(.1, 9.1 + k * .35, lerp(-2.5, -1.5, k)); hands.r.want.set(2.9 + Math.sin(this.moodT * 15) * .3, 9.7, -.5); hands.l.want.set(-2.6, 5.6, -.8);
      brow = 1.1; gape = this.moodT < .5 ? .55 : .28 + .2 * Math.sin(this.moodT * 20); smile = this.moodT < .5 ? 0 : 1; tilt = this.moodT < .5 ? 0 : .13;
    } else if (this.mood === 'conduct') {
      // She sends a lock with a throw of the arm.
      const k = smooth(this.moodT / .7), side = this.yankLane === 0 ? 'l' : this.yankLane === 2 ? 'r' : this.moodT % 2 < 1 ? 'r' : 'l';
      hands[side].want.set(laneX(this.yankLane) * .7 + (side === 'l' ? -1.4 : 1.4), 7.4 + k * 1.8, lerp(-1, .6, k));
      headAt.want.set(-laneX(this.yankLane) * .16, 9.0 + k * .35, -2.9 - k * .6); lid = .3; brow = .5; gape = .3 + .4 * k; smile = .3; tilt = -laneX(this.yankLane) * .05;
    } else if (this.mood === 'yanked') {
      const strain = smooth(this.moodT / .18), x = laneX(this.yankLane) * .28;
      rig.yank(x + Math.sin(t * 23) * .1, lerp(9, 4.9, strain) + Math.sin(t * 19) * .08, lerp(-2.7, .4, strain), strain);
      hands.l.want.set(x - 2.4, 4.3, 1); hands.r.want.set(x + 2.4, 4.3, 1); rig.grip.l = rig.grip.r = true;
      rig.look.want.set(this.riderX, this.riderY + .6, gap); lid = .02; brow = 1; gape = .7 + .25 * Math.sin(t * 14); smile = -.2; tilt = Math.sin(t * 17) * .07;
    } else if (this.mood === 'reel') {
      const k = clamp(this.moodT / 1.6, 0, 1), spin = (1 - k) * 1.2;
      headAt.want.set(Math.sin(this.moodT * 9) * spin, 9.3 - spin * .6, -3.6 + spin * .4); hands.l.want.set(-1.35, 9.9, -2.4); hands.r.want.set(1.35, 9.9, -2.4);
      lid = .1; brow = 1; gape = lerp(1, .3, k); smile = -.4; tilt = Math.sin(this.moodT * 11) * .3 * (1 - k);
      if (this.moodT > 1.9) this.setMood('sit');
    } else if (this.mood === 'laugh') {
      headAt.want.y += .5 + Math.abs(Math.sin(this.moodT * 12)) * .3; headAt.want.z -= .5; hands.r.want.set(.9, 7.7, -.7); lid = .7; gape = .55 + .35 * Math.sin(this.moodT * 24); smile = 1; brow = .6; tilt = .18;
      if (this.moodT > 1.4 && !this.riderDown) this.setMood('sit');
    } else if (this.mood === 'sulk') {
      headAt.want.y -= .4; hands.l.want.set(-1.6, 6.4, -1); lid = .3; brow = -.5; gape = .25; smile = -.5; tilt = -.16;
      if (this.moodT > .8) this.setMood('sit');
    } else if (this.mood === 'charge') {
      // Down over the end of her table to where he is, eyes shut tight over what is behind them, fingertips to her temples.
      const k = smooth(this.stoop), x = this.riderX * .5 * k, shiver = Math.sin(t * 47) * .035 * this.gaze.power;
      rig.yank(x + shiver, lerp(9.1, STOOP, k) + shiver, lerp(-2.7, -.1, k), k);
      hands.l.want.set(x - 1.75, headAt.want.y - .1, headAt.want.z + .5); hands.r.want.set(x + 1.75, headAt.want.y - .1, headAt.want.z + .5);
      lid = 1; brow = -1; gape = .12; smile = -.3; tilt = 0;
    } else if (this.mood === 'flare') {
      // And wide open, both hands to the boards.
      const x = this.riderX * .5; rig.yank(x, STOOP, .5, 1);
      hands.l.want.set(x * .4 - 3.2, 2.6, .5); hands.r.want.set(x * .4 + 3.2, 2.6, .5);
      lid = -.2; brow = -.7; gape = .8; smile = -.2; tilt = 0;
      if (this.moodT > .7) this.setMood('sit');
    } else if (this.mood === 'flip') {
      // The hair goes back, and all the way over.
      const back = smooth(this.moodT / .55), over = smooth((this.moodT - .92) / .16);
      headAt.want.set(0, lerp(lerp(9.1, 9.7, back), 7.4, over), lerp(lerp(-2.7, -4.4, back), -.2, over)); rig.look.want.set(0, lerp(lerp(1, 60, back), -14, over), 18);
      hands.l.want.set(-3.4, lerp(7.2, 4.4, over), -1.6); hands.r.want.set(3.4, lerp(7.2, 4.4, over), -1.6); lid = 1; brow = .6; gape = .2 + .7 * over; smile = .6; tilt = 0;
      if (this.moodT > 1.7) this.setMood('sit');
    } else if (this.mood === 'hurl') {
      // Something off the table; right back; and at him.
      const back = smooth(this.moodT / .3), go = smooth((this.moodT - .36) / .14), k = this.armUp === 'l' ? -1 : 1, far = this.armUp === 'l' ? 'r' : 'l';
      hands[this.armUp].want.set(k * lerp(lerp(2.8, 3.5, back), .4, go), lerp(lerp(4.8, 9.9, back), 6.6, go), lerp(lerp(-2.6, -4.6, back), 1.4, go)); hands[far].want.set(-k * 2.6, 7.4, .2);
      headAt.want.set(k * lerp(0, .5, back) * (1 - go), 9.1 - go * .7, lerp(-2.7, -3.5, back) + go * 1.6); lid = .05; brow = -.8; gape = lerp(.2, .95, go); smile = -.3; tilt = -k * back * .16 * (1 - go);
      if (this.moodT > .85) this.setMood(this.haul === 'drag' ? 'haul' : 'sit');
    } else if (this.mood === 'haul') {
      // Both hands on the last one, heels in, heaving.
      const heave = Math.sin(this.moodT * 5.2), x = Math.sin(t * 2.3) * .25;
      headAt.want.set(x + Math.sin(t * 29) * .05, 8.6 + heave * .3, -2.2 + heave * .5); hands.l.want.set(x - .85, 9.0 + heave * .5, .1 + heave * .5); hands.r.want.set(x + .85, 9.5 - heave * .5, -.4 - heave * .5); rig.grip.l = rig.grip.r = true;
      lid = .02; brow = 1; gape = .55 + .3 * Math.sin(t * 13); smile = -.3; tilt = Math.sin(t * 15) * .06;
    } else if (this.mood === 'rage') {
      // Out of all patience: both fists over her head, and every word of it at him.
      const beat = Math.sin(this.moodT * 21); for (const [side, k] of [['l', -1], ['r', 1]] as const) { hands[side].want.set(k * 2.5, 11.2 + beat * k * .9, .4); rig.grip[side] = true; }
      headAt.want.set(Math.sin(this.moodT * 17) * .3, 9.9, -1.5); gape = .8 + .2 * Math.sin(this.moodT * 26); brow = -.8; lid = .05; smile = -.6; tilt = Math.sin(this.moodT * 13) * .16;
      if (this.moodT > 1.1) this.setMood('sit');
    }
    rig.lid.want = lid; rig.brow.want = brow; rig.gape.want = gape; rig.smile.want = smile; rig.tilt.want = tilt;
  }

  // ---------------------------------------------------------- the script --

  private *idle(): Script { for (;;) yield; }
  private *wait(seconds: number): Script { for (let t = 0; t < seconds; t += 1 / 60) yield; }
  private *until(done: () => boolean, limit = 1e9): Script { for (let t = 0; t < limit && !done(); t += 1 / 60) yield; }
  /** Nothing is begun against a man who is flat on his back, or only just off it: a strike that was, he got up into. */
  private *afoot(): Script { yield* this.until(() => this.upFor > .4, 4); }
  /** Run a script till it ends, or till there is no more call for it. */
  private *unless(stop: () => boolean, script: Script): Script { while (!stop()) { if (script.next().done) return; yield; } }

  private *fight(stop: number): Script {
    if (stop <= 0) { yield* this.roundOne(); this.reached(1); }
    if (stop <= 1) { yield* this.sendBrood('brood 1', { runs: [1, 2], tell: .9, strike: .6, speed: 4 }); yield* this.roundTwo(); this.reached(2); }
    if (stop <= 2) { yield* this.sendBrood('brood 2', { runs: [5], tell: .65, strike: .5, speed: 5 }); yield* this.roundThree(); this.reached(3); }
    this.held = WHOLE; // (what she leaves standing from here on has its rails, whether he comes out of the round before or starts here)
    yield* this.finale.play(stop <= 2, this.shown.has('stone'));
  }

  // What the last act asks for.
  petrify(rider: EncounterRider): void {
    voice.petrify(1.2); this.gaze.rider.begin(_v.set(rider.position.x, Math.max(rider.position.y, .1), rider.position.z), rider.speed, this.riderX > 1.6 ? 1 : this.riderX < -1.6 ? -1 : this.dice.sign());
    this.scraps.burst(rider.position.x, rider.position.y + .9, rider.position.z, { count: 14, speed: 5, size: .14, up: 3, color: 0xc8cdd8, to: 0x7c8398, life: .8, along: rider.speed }); rider.kill('stone');
  }
  win(): void { this.health = 0; this.defeated = true; this.shown.add('stone'); }
  finish(): void { this.gateHome ??= this.level.moveFinish(this.origin + this.riderX, 0, -this.riderS - 1.8); this.canFinish = true; }
  private gateHome: { x: number; y: number; z: number } | null = null;

  /** What he has already been through, and need not again. */
  private readonly shown = new Set<string>();
  /** The next stop is his to come back to; the chase itself runs straight on. */
  private reached(stop: number): void { this.stop = stop; this.bankDue = true; }

  /** Locks still on her head, the outer ones first: they go in the order they grow. */
  private nextLock(skip = 0): Lock { const there = this.locks.filter(lock => lock.mode === 'hair'); return there[Math.min(skip, there.length - 1)]; }

  /** The start is to be simple: every warning in it is a tenth of a second longer than it might be. (With that one ordinary rider in sixteen is struck in this round; without it one in three was.) */
  private *roundOne(): Script {
    yield* this.overture();
    while (this.health > 9) yield* this.strikes({ tells: [1.35], whips: 0 });
    yield* this.breathe(1.5);
    while (this.health > 8) yield* this.strikes({ tells: [1.2, 1.1], whips: 1 });
    yield* this.breathe(1.5);
    while (this.health > 7) yield* this.strikes({ tells: [1.1, 1, .95], whips: 2 });
    yield* this.breathe(1.6);
  }

  /** Curtain up, the once: her at her table, and then him behind her train. It is over as soon as he has had enough of it. */
  private *overture(): Script {
    const here = this.riderS, off = (): boolean => Math.abs(this.riderS - here) > .4 || Math.abs(this.riderX) > .4;
    if (!this.shown.has('overture')) {
      this.shown.add('overture'); this.beat = 'intro'; this.setMood('primp'); this.rig.stick.visible = true;
      yield* this.until(off, 1.7); this.setMood('notice'); this.rig.stick.visible = false; voice.gasp(); this.rig.socket(0, _v); this.scraps.burst(this.origin + 2.6, 8.6, -this.wagonS - .5, { count: 9, speed: 5, size: .13, up: 7, color: 0xf0b64a, to: 0xd01f6d, life: 1.2 });
      yield* this.until(off, .55); voice.laugh(); yield* this.until(off, .85);
    }
    // And off she goes: he had better come too.
    this.beat = 'off'; this.setMood('sit'); voice.whistle(); this.rig.jolt = .6;
    yield* this.until(() => this.pace > 4, 4); yield* this.wait(1.1);
  }

  private *breathe(seconds: number): Script { this.beat = 'breathe'; yield* this.wait(seconds); }

  /** A run of strikes, each at whatever lane he is in; the last of them sticks. Ends when it is ridden home, or tears loose. */
  private *strikes(o: { tells: readonly number[]; whips: number }): Script {
    this.struck = false;
    // (never at a rider she has left behind)
    yield* this.until(() => this.wagonS - this.riderS < this.lead + 7, 8);
    for (let i = 0; i < o.tells.length; i++) {
      yield* this.afoot(); const last = i === o.tells.length - 1, lock = this.nextLock(last ? 0 : 1 + i % 2);
      const lane = this.laneNow, tell = o.tells[i];
      this.beat = `tell ${i + 1}/${o.tells.length}`; this.yankLane = lane; this.moodT = 0; this.setMood('conduct'); this.mood = 'conduct';
      lock.rear(lane, 10 + i, 8.6); voice.windup(tell, i * 2); voice.hiss(tell, .7);
      for (let t = 0; t < tell; t += 1 / 60) { this.marks.set(0, lane, this.riderS - 2.5, this.wagonS, t / tell); yield; }
      // Its head comes down where he would be.
      const fall = .2, s = this.riderS + this.pace * fall + .6;
      this.beat = 'strike'; voice.strike(); lock.strike(lane, s, fall);
      for (let t = 0; t < fall; t += 1 / 60) { this.marks.set(0, lane, this.riderS - 2.5, this.wagonS, 1); yield; }
      this.blow = { x: laneX(lane), s0: s - 2.4, s1: s + 9, live: true };
      this.bitten(lane, s); lock.stick(); yield; yield; yield; this.blow = null;
      if (!last) { yield* this.wait(.16); lock.recoil(); yield* this.wait(.22); continue; }
      yield* this.caught(lock, o.whips);
    }
  }

  private bitten(lane: number, s: number): void {
    const x = this.origin + laneX(lane), side = lane - 1;
    voice.bite(); this.shake = Math.max(this.shake, .62);
    // (what comes down on an outer lane goes up the side of it to the lip)
    if (side && this.track.sidesAt(s)) for (const out of [5.4, 6.1, 6.7]) {
      puffs.burst('dustLandHeavy', this.origin + side * out, stoneAt(out), -s, { strength: 1, count: 4, surface: 'stone', groundY: stoneAt(out), ambient: true });
      this.scraps.burst(this.origin + side * out, stoneAt(out) + .2, -s, { count: 6, speed: 6, size: .2, up: 5, color: 0x9aa3ba, to: 0x565d78, life: .9 });
    }
    puffs.burst('dustLandHeavy', x, .1, -s, { strength: 1.3, count: 9, surface: 'wood', groundY: 0, ambient: true });
    this.scraps.burst(x, .3, -s, { count: 16, speed: 7, size: .22, up: 5, color: 0x7a5668, to: 0x4a3546, life: 1 });
    this.sparks.burst(x, .3, -s, { count: 12, speed: 9, size: .14, up: 5, color: 0xffe9a0, to: 0xff7a2a, life: .5 });
  }

  /**
   * A lock with its teeth in the line: her head hauled down, her train dragged, and a rail up to her. The teeth do not
   * hold a train: they plough on through the sleepers at his side, until he is on it and his weight digs them in.
   */
  private *caught(lock: Lock, whips: number): Script {
    this.beat = 'caught'; lock.caught = true; this.yankLane = lock.lane; this.setMood('yanked'); voice.brakes(.7); voice.strain(3);
    this.haul = 'drag'; let left = whips, next = .32, held = 0, off = 1, plough = 0;
    for (let t = 0; !this.struck; t += 1 / 60) {
      const on = this.mount === lock, gap = this.wagonS - this.riderS;
      // (a hop is still a climb)
      off = on ? 0 : off + 1 / 60; const want = off < .8 ? 0 : clamp(this.pace * .6, 2.5, 8.5);
      plough += clamp(want - plough, -.5, .25); lock.headS += plough / 60; this.dragSpeed = Math.max(2.4, plough);
      if (plough > 1) this.furrow(lock, plough);
      if (on) {
        held += 1 / 60;
        if (left > 0 && held > next && this.climbLeft > 9) { left--; next = held + 1.15; lock.whip(this.wagonS - 2.5, 7.5); voice.squeal(.5); this.rig.headAt.rate.y += 9; }
      }
      // Never a wait: a rider who will not come loses his chance, and the lock comes free. (Not one who is over it in the middle of a hop.)
      if (off > .8 && (t > 7 || gap < LOOSE_GAP) && (this.riderUp || this.riderHeld || gap < LOOSE_GAP - 4)) {
        lock.recoil(); this.haul = 'bolt'; this.setMood('laugh'); voice.laugh(); this.bitten(lock.lane, lock.headS); yield* this.wait(1.1); return;
      }
      yield;
    }
    // (nothing is left in the line behind him, whichever it was that he tore out)
    if (lock.mode === 'stuck') lock.recoil();
    this.beat = 'torn'; yield* this.wait(.5);
  }

  /** What teeth that will not hold do to a line. */
  private furrow(lock: Lock, speed: number): void {
    this.scrape += speed / 60; if (this.scrape < .5) return;
    this.scrape = 0; const x = this.origin + laneX(lock.lane);
    this.sparks.burst(x, .3, -lock.headS, { count: 2, speed: 5, size: .1, up: 4, color: 0xffe9a0, to: 0xff7a2a, life: .4 });
    this.scraps.burst(x, .25, -lock.headS, { count: 2, speed: 4, size: .2, up: 4.5, color: 0x7a5668, to: 0x4a3546, life: .9 });
    if (this.dice.next() < .3) voice.crumble(.22);
  }
  private scrape = 0;

  // --------------------------------------------------- round two: the stare --

  private *roundTwo(): Script {
    // (never at a rider who has only just been stood on his feet)
    if (this.pace < 4) { yield* this.until(() => this.pace > 4, 4); yield* this.wait(1.2); }
    // The first is shown him with the ground still under his feet, and something in front of him wherever he is.
    if (!this.shown.has('stare')) { yield* this.stare({ tell: 2.5, stand: 3 }); this.shown.add('stare'); yield* this.breathe(.6); }
    let again = false;
    while (this.health > 6) { this.leaves = BARE; if (!again) yield* this.stare({ tell: 2.1, stand: 2 }); yield* this.stoneStrike({ tell: 2.1, stand: 2 }, []); again = true; }
    yield* this.breathe(1.1); again = false;
    while (this.health > 5) {
      this.leaves = BARE; if (!again) { yield* this.stare({ tell: 1.9, stand: 2, next: true }); yield* this.stare({ tell: 1.3, stand: 2 }); }
      yield* this.stoneStrike({ tell: 1.9, stand: 2 }, [[.46, .56]]); again = true;
    }
    yield* this.breathe(1.1); again = false;
    while (this.health > 4) {
      this.leaves = BARE; if (!again) { yield* this.stare({ tell: 1.8, stand: 1, next: true }); yield* this.stare({ tell: 1.25, stand: 1, next: true }); yield* this.stare({ tell: 1.2, stand: 1 }); }
      yield* this.stoneStrike({ tell: 1.8, stand: 1 }, [[.36, .46], [.68, .78]]); again = true;
    }
    yield* this.breathe(1.4);
  }

  /** Where they stand up: three of them in every lane, two in all but the one he is in, one beside it. Never further than the next lane. */
  private stand(count: number, own: number): readonly number[] {
    const beside = own === 1 ? (this.dice.next() < .5 ? 0 : 2) : 1;
    return [0, 1, 2].filter(lane => count > 2 || (count > 1 ? lane !== own : lane === beside));
  }

  /** Light gathers behind her lids, and is let go. `next` keeps her down there for another straight after. */
  private *stare(o: { tell: number; stand: number; next?: boolean }): Script {
    yield* this.footing(); yield* this.charge(this.landing, o); yield* this.letGo();
    if (!o.next) yield* this.wait(.35);
  }
  /** Nobody is called to another lane over a deck that would run out under him on his way there: it runs out first. */
  private *footing(): Script {
    yield* this.afoot();
    yield* this.until(() => !this.riderUp || this.riderHeld || !this.track.deckAt(this.riderS) || this.track.deckAt(this.riderS + Math.max(this.pace, RUN) * CROSS), 2);
  }
  /** The lane he is in, or is coming down in. */
  private get landing(): number { return this.riderUp || this.riderHeld ? this.laneNow : laneOf(this.riderX + this.slide * .25); }

  /**
   * She gathers it. The lanes to be in are gold from the start, and then the barricades stand up in them: as far off as he can
   * come at a run to be close behind one when the light is let go. His being there is what lets it go, `early` before he is; or
   * her being ready, if he goes slower than that or has stopped: wherever he is in the gold, he is in its shade. Never before
   * they have stood long enough to be got to, unless he is in the shade of one already.
   */
  private *charge(own: number, o: { tell: number; stand: number }, early = 0, each: (t: number) => void = () => {}): Script {
    this.beat = 'charge'; this.setMood('charge'); voice.charge(o.tell);
    const shelter = this.shelter = { lanes: this.stand(o.stand, own), s: 0, deep: 0 }; let up = 0;
    for (let t = 0; ; t += 1 / 60) {
      if (shelter.deep) up += 1 / 60;
      else {
        // (one who stands still may go on doing so, and that is known at the last moment; a fast one needs a longer look down the line)
        const pace = this.pace < 2 ? 0 : Math.max(this.pace, RUN), deep = refuge(pace), want = pace * (o.tell - t) + deep, room = this.wagonS - 2 - this.riderS;
        this.lead = Math.max(LEAD, pace * FAIR + deep + 3); shelter.s = this.riderS + Math.min(want, room);
        if (pace && want < room || o.tell - t < FAIR) { shelter.deep = deep + 1; this.gaze.raise(this.origin, shelter.lanes, shelter.s, this.scraps); this.shake = Math.max(this.shake, .2); }
      }
      const at = this.riderS + this.pace * early, coming = this.lit > .5 && Math.abs(this.slide) > 1.5;
      if (shelter.deep && (up + early > FAIR || this.lit < .1) && (at > shelter.s - refuge(this.pace) + (coming ? HOP * this.pace : 0) || t + early > o.tell && !coming && (this.lit < .1 || at > shelter.s - .42 * (this.wagonS - at))) || t > o.tell + 2.5) break;
      this.gaze.power = clamp(t / o.tell, 0, 1); each(t / o.tell); yield;
    }
    this.lead = LEAD;
  }

  private *letGo(): Script {
    this.beat = 'flare'; this.setMood('flare'); this.moodT = 0; voice.flare(); this.gaze.power = 0; this.gaze.flare = FLARE; this.litFor = 0; this.hid = this.lit < .5; this.shake = Math.max(this.shake, .45);
    // (nothing painted on the line shows in it, so that the shade does)
    this.marks.clear();
    // (it is out before the first of them has to be down for him)
    const up = this.gaze.standing.length, over = (): boolean => this.gaze.standing.length < up;
    yield* this.until(over, FLARE); this.gaze.flare = 0; yield* this.until(over, FADE); this.gaze.lower(); this.shelter = null; this.beat = 'dark';
    // (one she has caught is worth a laugh: there is no more of it until he is back)
    yield* this.until(() => !this.riderDown);
  }

  /** How much of her light falls on him, 0..1. (A hop behind a barricade is behind it, and half way up the side of the line is no way round one.) */
  private get lit(): number { return this.gaze.open(this.origin + clamp(this.riderX, -LANE_GAP - 1, LANE_GAP + 1), Math.min(this.riderY, .9) + .9, -this.riderS); }

  /** In the light he is stone. (One who was behind something as it was let go is safe from all of it: it is over before he could do a thing about where he is.) */
  private meetGaze(dt: number, rider: EncounterRider): void {
    if (this.gaze.flare <= 0 || this.hid || rider.guarded || this.defeated || this.mount) return;
    this.litFor = this.lit > .5 ? this.litFor + dt : Math.max(0, this.litFor - dt);
    if (this.litFor > .075) this.petrify(rider);
  }

  /** The strike and the stare together: her own lock is the one thing out there with nothing in front of it. */
  private *stoneStrike(o: { tell: number; stand: number }, gaps: readonly (readonly [number, number])[]): Script {
    this.struck = false; yield* this.footing();
    const lane = this.landing, lock = this.nextLock(), fall = .2, warn = (fuse: number): void => this.marks.set(0, lane, this.riderS - 2.5, this.wagonS, fuse);
    this.yankLane = lane; lock.rear(lane, 10, 9.4); voice.hiss(o.tell, .8);
    yield* this.charge(lane, o, fall, warn);
    voice.strike(); lock.strike(lane, this.riderS + this.pace * fall + 1.2, fall);
    for (let t = 0; t < fall; t += 1 / 60) { warn(1); yield; }
    lock.petrify(gaps, this.uppers.slice(0, gaps.length), 2.5); voice.petrify(1);
    this.blow = { x: laneX(lane), s0: lock.headS - 2.4, s1: lock.headS + 9, live: true };
    this.haul = 'drag'; this.dragSpeed = 3;
    yield* this.letGo(); this.blow = null;
    this.bitten(lane, lock.headS); voice.brakes(1); voice.gasp(); this.setMood('yanked');
    this.beat = 'stone';
    for (let off = 1; !this.struck;) {
      const on = this.mount === lock;
      off = on ? 0 : off + 1 / 60; this.dragSpeed = off < .8 ? 2.2 : clamp(this.pace * .55, 1.6, 7.5);
      if (on && this.climbLeft < 14) this.leaves = WHOLE;
      this.furrow(lock, Math.max(4, this.wagonV));
      if (off > .8 && (lock.gone > lock.reachOut - 6 || this.wagonS - this.riderS < LOOSE_GAP - 2) && !(this.riderUp === false && this.riderHeld === false && lock.gone < 4)) {
        lock.thaw(); this.haul = 'bolt'; this.setMood('laugh'); voice.laugh(); yield* this.wait(1.0); return;
      }
      yield;
    }
    this.beat = 'torn'; yield* this.wait(.5);
  }

  // -------------------------------------------- round three: her hair down --

  private *roundThree(): Script {
    yield* this.letDown();
    const two = (): boolean => this.tresses.left.length < 3, one = (): boolean => this.tresses.left.length < 2;
    yield* this.until(() => !!this.ride, 4);
    yield* this.unless(two, this.torment([.9, 'whip', 1.1, 'hurl', 1.0, 'whip', 1.05, 'hurl', 1.15, 'hurl', 1.1]));
    yield* this.parted();
    yield* this.unless(one, this.torment([.4, 'hurl', 1.15, 'hurl', .9, 'whip', 1.05, 'hurl', .4, 'whip', 1.1]));
    yield* this.parted();
    yield* this.lastOfIt();
  }

  /** The three that are left go back over her head and down on the line, one to a lane, and the train runs out from under them. */
  private *letDown(): Script {
    this.beat = 'let down'; this.holdTo = -1; this.leaves = WHOLE; this.setMood('flip'); voice.hiss(1.2, 1); voice.laugh();
    const three = this.locks.filter(lock => lock.mode === 'hair').slice(-3), lanes = three.map(lock => { const x = LOCKS[lock.index][0]; return x < -.1 ? 0 : x > .1 ? 2 : 1; }), fall = .24, ahead = 18;
    three.forEach((lock, i) => lock.rear(lanes[i], 5, 14.5));
    for (let t = 0; t < 1.0; t += 1 / 60) { lanes.forEach((lane, i) => this.marks.set(i, lane, this.riderS + ahead - 2 + lane, this.wagonS, t)); yield; }
    const bites = lanes.map(lane => this.riderS + this.pace * fall + ahead + [1.5, 0, 2.6][lane]);
    voice.strike(); three.forEach((lock, i) => lock.strike(lanes[i], bites[i], fall));
    yield* this.wait(fall);
    three.forEach((lock, i) => { this.bitten(lanes[i], bites[i]); lock.lend(); this.tresses.all[i].lay(lock.index, lanes[i], laneX(lanes[i]), bites[i]); });
    this.shake = 1; this.haul = 'bolt'; this.lead = 33; this.held = WHOLE; this.holdTo = this.wagonS + TILE * 2.2; this.leaves = RAZED; voice.whistle(); voice.collapse(2.4);
    yield* this.wait(1.1); this.setMood('laugh');
  }

  /** A run of what she does to shake him: pauses (s), and blows. Round again until something gives. A hump takes 1.4 s to
   * come down to him, and nothing is marked until it is under him: he is never asked to be in the air and off it at once. A mark burns
   * for 1.15 s after her arm is down, and the next is not drawn before that is over: there is always one to be on. */
  private *torment(moves: readonly (number | 'whip' | 'hurl')[]): Script {
    for (let i = 0; ; i = (i + 1) % moves.length) {
      const move = moves[i];
      if (typeof move === 'number') { this.beat = 'torment'; yield* this.wait(move); }
      else if (move === 'whip') { yield* this.until(() => !!this.ride, 2); if (this.ride) { this.beat = 'whip'; this.lash(this.ride, 13); yield* this.wait(.35); } }
      // (she never marks the one he is on when there is no sound one left beside it)
      else if (!this.ride || this.tresses.left.some(tress => tress !== this.ride && tress.lifeLeft > .3 && Math.abs(tress.xAt(this.riderS) - this.riderX) < 4.6)) yield* this.hurl();
      else yield;
    }
  }

  /** She shakes one, and the hump of it comes down to him. */
  private lash(tress: Tress, v: number): void {
    this.rig.socket(tress.index, _v); tress.whip(-_v.z - .5, v); voice.squeal(.5); this.rig.headAt.rate.add(_w.set(0, 11, 3));
  }

  private thrown = 0;
  /** Off the table and at him: it comes down on whatever he was riding when she drew back her arm. */
  private *hurl(): Script {
    yield* this.afoot(); const x = this.across, tress = this.ride ?? this.tresses.nearest(this.riderX, this.riderS), kind = this.thrown++ % PROPS, slot = this.thrown % 4;
    this.beat = 'hurl'; this.armUp = x > 1 ? 'l' : x < -1 ? 'r' : this.thrown % 2 ? 'r' : 'l'; this.setMood('hurl'); this.moodT = 0;
    const span = 1.15, draw = .4, all = span + draw, at = (): number => tress ? tress.xAt(this.riderS) : x;
    let t = 0; const warn = (): void => { t += 1 / 60; tress?.threaten(t / all); this.marks.setAt(slot, at(), Math.max(.1, tress ? tress.over(this.riderS + 6, _w).y - .12 : .3), this.riderS - 2.5, this.riderS + 24, t / all); };
    while (t < draw) { warn(); yield; }
    voice.hurl();
    _v.copy(this.rig.hands[this.armUp].value).add(this.rig.at);
    this.props.hurl(kind, _v, () => _land.set(this.origin + at(), Math.max(0, this.riderY > 1.4 ? .4 : this.riderY) + .3, -(this.riderS + .6)), span, () => {
      this.blow = { x: at(), s0: this.riderS - 1.8, s1: this.riderS + 3, live: true }; this.shake = Math.max(this.shake, .45); this.blowFor = 3;
      puffs.burst('dustRing', this.origin + at(), .1, -this.riderS, { strength: .9, ambient: true });
    });
    // (the mark goes on burning while the script gets on with something else)
    this.warnings.push(() => { if (t >= all) return false; warn(); return true; });
  }
  private readonly warnings: (() => boolean)[] = [];
  private blowFor = 0;

  /** One of them has gone: a breath, a stretch of deck she was in too much pain to break, and the rest close up. (No rail
   * on it: there is one between the two that are left, and it goes nowhere.) */
  private *parted(): Script {
    this.beat = 'parted'; this.held = PLANKS; this.holdTo = this.wagonS + TILE * 3.4; this.tresses.gather();
    yield* this.wait(1.7);
    yield* this.until(() => { const left = this.tresses.left; return left.length < 2 || Math.abs(left[0].xAt(this.riderS) - left[1].xAt(this.riderS)) < 3.6; }, 4);
    yield* this.until(() => !!this.ride, 3);
  }

  /** The last of it. She has no more to let out: it comes up off the piers like a tow line, and he goes up it. */
  private *lastOfIt(): Script {
    const tress = this.tresses.left[0]; if (!tress) return;
    this.struck = false; this.beat = 'slack'; this.lead = 47; yield* this.wait(.8);
    tress.hauled = true; voice.strain(3); voice.brakes(1.2); this.setMood('haul');
    yield* this.until(() => tress.taut > .82, 3);
    this.beat = 'climb'; this.haul = 'drag'; let due = 0, i = 0;
    const down = [['whip', 9], ['roll', 6.5], ['roll', 6.5], ['whip', 9], ['roll', 6.5]] as const;
    for (let t = 0, off = 1; !this.struck; t += 1 / 60) {
      // (a hop is still a climb: she gains on him only when he has let go of it. At half his pace it is seven seconds long, and has room for four things at that beat)
      const on = this.ride === tress; off = on ? 0 : off + 1 / 60; this.dragSpeed = off < .8 ? Math.max(3.2, this.pace * .5) : this.pace;
      // One at a time as they get to him, whatever they were as they left her: each is nearer than the last, and has less far to come.
      const [what, v] = down[i % down.length], there = t + (this.wagonS - this.riderS) / (this.pace + v);
      if (off < .6 && t > .15 && there > due + BEAT && there > t + LOOK) {
        due = there; i++;
        if (what === 'whip') this.lash(tress, v);
        else { this.armUp = i % 2 ? 'r' : 'l'; this.setMood('hurl'); this.moodT = .3; this.rig.socket(tress.index, _v); this.props.roll(this.thrown++ % PROPS, -_v.z - 1.6, v, (s, out) => tress.over(s, out)); voice.hurl(); }
      }
      yield;
    }
    this.beat = 'bald'; yield* this.wait(1.2);
  }

  /** A piece of stone comes away. */
  private chip(at: THREE.Vector3, count: number): void {
    this.scraps.burst(at.x, at.y, at.z, { count, speed: 5, size: .3, up: 2, color: 0xaab0be, to: 0x656c82, life: 1.2, spread: .8, along: 5 });
    if (this.dice.next() < .35) voice.crack(.35);
  }

  /** Cut locks come home. The first time one comes alone, plain and slow, and then two, the tail of the one leading to the teeth of the other in the lane
   * beside it: that is where he learns them. The second time they are a stair of five. */
  private *sendBrood(name: string, wave: Wave): Script {
    if (this.shown.has(name)) return;
    this.beat = 'brood'; voice.whistle(); this.setMood('laugh'); this.leaves = WHOLE; this.lead = BROOD_LEAD;
    yield* this.wait(1.1);
    this.brood.start(wave);
    yield* this.until(() => !this.brood.busy);
    this.shown.add(name); this.lead = LEAD; this.beat = 'brood done'; yield* this.wait(1);
  }
}
const _land = new THREE.Vector3();
