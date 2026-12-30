import * as THREE from 'three';
import type { Checkpoint, Level } from '../level';
import { KING } from '../levels/king-tide';
import { touchControlsRequested } from '../touch';
import { CONST, TUNING } from '../tuning';
import type { BossEncounter, EncounterMood, EncounterRider, EncounterShot } from './encounter';
import { BossPlate } from './plate';
import { KingBody } from './tideBody';
import { type GromWorld, TideGroms } from './tideGroms';
import { TideMood } from './tideMood';
import { TideShot } from './tideShot';
import { type Stool, TideStools } from './tideStools';
import { ACT, AT, BOUNCES, FLIGHT, LEAD, REACH } from './tideTimes';
import type { NutState, TideEventKind, TideMark, TidePart, TideScene, WaveState } from './tideTypes';
import { tideParts } from './tideViews';
import { TideVoice } from './tideVoice';
import { TideWater } from './tideWater';

// KING TIDE'S STAGE: everything of the fight but what he does and when (tideEncounter.ts). The stools, the sea, the king and his
// groms are stepped here, the rider is met here by all of them, and what is to be seen of it is written into one scene, which
// the parts that draw it, the lens and the voice only read.
//
// Three rules of the fight live here and nowhere else. A thing hurts for as long as it is orange and no longer. A blow is settled
// the moment it falls, by where the rider is. And whoever is thrown by a stool, a crown or a belly gets the whole of the throw,
// whatever his thumb did in that moment, and comes down on what is open, if he makes for that, or else on a stool: which of them,
// is his to say, and it is by that that he lives or dies, and not by a hand's breadth of water.

/** Health at the start of each round, and of the finale: three hits a round, and as many bounces as end it. */
export const HEALTH = [BOUNCES + 9, BOUNCES + 6, BOUNCES + 3, BOUNCES] as const;
/** A stool is thrown up this long after he has come down next door (s), and throws whoever is on it, or comes down on it, for so long. */
const KICKS = .12, ARMED = .45;
/** A tap of Jump in this long after a throw does not take the place of it (s). */
const KEPT = .4;
/** A throw to a stool. Its own way runs out over the last of it (s), or he would slide on with it when he lands. He comes down
 * this near the middle (m), and so much short of it for each m/s of his own, for he runs on a little; and how fast it may be (m/s), and change (m/s²).
 * Off his own stool, straight up: how fast it helps him to another, and how fast if it is late (m/s); how near the middle is on it all the same (m); and he
 * means to be off it if he would come down further than this from there, and so much further than that from where he was (m).
 * What is open is as good as a stool to whoever makes for it, if he would come by it this near (m). Another stool than the one he is on his way to has to be nearer by this
 * much (m), and by that much in the last of it (s): then there is no time for a third. And so fast he comes down when he has had enough of it (m/s). */
const AIM = { fades: .36, near: .9, short: .1, most: 24, turns: 130, helps: 9, saves: 14, rim: 1.9, stays: 1.3, asks: 1, open: 2.6, keeps: 1, settles: 9, last: .6, drops: 26 };
/** Under his staff, or him: how wide, how high over the stool's own top (m), and for how many steps. */
const CRUSH = { r: 2.6, hang: 3.1, high: 2.3, steps: 2 };
/** How near his middle a spin has to be for his belly, and how high over his soles it still gets at it; and how high over the stools his staff goes round (m). */
const BELLY = { r: 3.05, high: 5.8 }, SHIN = 1;
/** The foam takes this long to draw off the rock (s). In the flood it lies there all the time, and is orange for whoever is nearer to the edge than this (m), as plainly as can be at that. */
const DRAWS = 1.1, NEARS = [7.5, 4.5] as const;
/** No grom starts for the rider in this long before one of his own blows (s); and there are never more of them than this. */
const CLEAR = .55; export const GROMS = 3;
/** Half of the rider, for whatever comes along the ground at him (m); and going up faster than this he has jumped (m/s). */
const CORE = .4, LEAPS = 4;
/** A spin takes a thing whose side is this near him. */
const SPUN = 1.3;
/** A coconut bursts over the whole of the stool it comes down on, and so high (m). */
const NUT = { r: 2.6, high: 2 };
/** What throws him off his shoulders, his crown when it is shut, and a belly that is not hit. */
const DULL = 14;
/** Walls nobody sees: the shore on every side, and the rock; each up to the round it is there for. */
const { bar: BAR, rock: ROCK } = KING;
const FENCES = [
  { x: [-BAR.x - 3, -BAR.x + 1.5], z: [-BAR.z - 9, BAR.z + 3], last: 1 }, { x: [BAR.x - 1.5, BAR.x + 3], z: [-BAR.z - 9, BAR.z + 3], last: 1 },
  { x: [-BAR.x, BAR.x], z: [-BAR.z - 9, -BAR.z + 1.6], last: 1 }, { x: [-BAR.x, BAR.x], z: [BAR.z - 1.6, BAR.z + 3], last: 1 },
  { x: [ROCK.x - ROCK.r, ROCK.x + ROCK.r], z: [-23, ROCK.z + ROCK.r + .1], last: 1 },
] as const;
/** Where the lowest log of his throne was, until the next has come down on it: nobody is to be in there then (half its width, m). When it was the last one, it is he who comes down there, and his legs
 * take so much more in front (m). */
const GAP = 1.8, LEGS = .8;

/** A piece of choreography: resumed once a fixed step until it is done. */
export type Script<T = void> = Generator<void, T, void>;
export interface Nut extends NutState { stool: Stool | null; readonly from: THREE.Vector3; }
/** How long it is until a coconut that is meant for a stool bursts on it (s). */
const bursts = (n: Nut): number => n.state === 'air' ? FLIGHT - n.t : n.state === 'held' ? FLIGHT + LEAD - n.t : Infinity;
/** What is about to come down on a stool. `throws`: and its neighbours will throw whoever is on them. */
interface Threat { stool: Stool; t: number; span: number; throws: boolean; }
/** A throw: how fast it was, and how long ago; and if it is to a stool, where that is. */
interface Throw { power: number; t: number; aim: Aim | null; }
/** The way it has before it by itself (x, z), in how long, and how fast it takes him along now; what is open meanwhile, if anything is, and where that will be; and which of
 * all of them he is on his way to. `up`: it went straight up, off this one, and he comes down on that again, whatever is to become of it, for as long as he does not steer clear of it. */
interface Aim { readonly way: THREE.Vector2; readonly span: number; readonly v: THREE.Vector2; readonly goal: THREE.Vector3 | null; to: Stool | THREE.Vector3 | null; readonly up?: { readonly stool: Stool; readonly x: number; readonly z: number }; }

const { clamp } = THREE.MathUtils;
const wrapPi = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _own = new THREE.Vector2(), _ask = new THREE.Vector2(), _to = new THREE.Vector2();
/** How near the straight way from one place (x, z) to another goes by a third. */
function passes(x: number, z: number, toX: number, toZ: number, at: THREE.Vector3): number {
  const dx = toX - x, dz = toZ - z, k = clamp(((at.x - x) * dx + (at.z - z) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(at.x - x - dx * k, at.z - z - dz * k);
}
/** How long a throw with so much time to go would take over what is left of its way (s), as fast as it goes now. */
const runs = (down: number): number => Math.max(down - AIM.fades / 2, down / 2);
/** Seconds until a rider at a height, going up at `v`, has come down to another: he goes up slowly, and comes down like a stone. */
function falls(y: number, v: number, to: number, dt: number): number {
  let t = 0; for (; v > 0 || y > to; t += dt) { v = Math.max(-CONST.maxFallSpeed, v - (v > 0 ? TUNING.riseGravity : TUNING.fallGravity) * dt); y += v * dt; } return t;
}

export abstract class TideStage implements BossEncounter {
  readonly maxHealth: number = HEALTH[0];
  health: number = HEALTH[0];
  defeated = false; canFinish = false; shake = 0; arriving = false;
  readonly deathWatch = 1.6;
  readonly straight = true;
  readonly plate = new BossPlate({ id: 'tide' });
  readonly ready: Promise<void>;
  readonly frameMatrix = new THREE.Matrix4(); readonly frameInverse = new THREE.Matrix4(); readonly frameQuaternion = new THREE.Quaternion();

  readonly king = new KingBody();
  readonly stools: TideStools;
  readonly water: TideWater;
  readonly groms = new TideGroms(0x71de);
  readonly lens = new TideShot(typeof window !== 'undefined' && touchControlsRequested());
  readonly scene: TideScene;
  private readonly world = new THREE.Group();
  private readonly parts: TidePart[] = tideParts();
  private readonly voice = new TideVoice();
  private readonly mood = new TideMood();
  private readonly checkpoints: Checkpoint[];
  private readonly fence = FENCES.map(() => new THREE.Box3()); private readonly gap = new THREE.Box3();

  /** 1 to 3, and 4 for the finale. */
  protected round = 1;
  /** What the fight is doing, for a test to read. */
  protected beat = '';
  /** What he has already got past since the fight was begun: sent back over it, he does not get it again. */
  protected readonly past = new Set<string>();
  protected script: Script | null = null;
  protected tasks: Script[] = [];
  protected dt = 1 / 60;
  protected bankDue = true; private arrived = false; private cut = true; private hitStop = 0;
  /** This step's events have been heard. */
  private heard = false;

  // The rider, as of his last step.
  readonly before = new THREE.Vector3();
  /** The stool he stands on or hangs from; and the last one he was on. */
  protected on: Stool | null = null; protected last: Stool | null = null;
  protected onSand = false; protected onRock = false;
  /** How long he has been on the sand (s); and that he has been knocked off his feet, and is not on them again. */
  protected sandFor = 0; protected downed = false;
  private fresh = true; private dead = false; private guarded = false; private fallen = 0; private dulled = false;

  // What is there to meet.
  protected threat: Threat | null = null;
  private crush: { x: number; z: number; top: number; left: number; whole: boolean } | null = null;
  /** He has come down on a stool (or, with none, on the rock), so long ago, and those next to it throw at that speed. */
  private landing: { stool: Stool | null; t: number; power: number; done: boolean } | null = null;
  private flung: Throw | null = null;
  /** The staff on its way round: the bearing it had a step ago, and whether the rider has been met by it. */
  protected sweep: { was: number; met: boolean } | null = null;
  protected readonly nuts: Nut[] = Array.from({ length: 3 }, (_, id) => ({ id, state: 'off', t: 0, at: new THREE.Vector3(), to: new THREE.Vector3(), spin: 0, stool: null, from: new THREE.Vector3() }));
  /** The lowest log of his throne can be spun out. The rock is washed over for so long yet (s); and as long as this is so it does not begin to draw off it. */
  protected loose = false; protected foam = 0; protected surf = false;
  /** The stools say: be on one of us. */
  protected calls = false;
  /** Set by the hit that lands; the script waits for it. */
  protected struck = false;
  /** How far the sea has run out in the end (0..1). */
  protected ebb = 0;
  private readonly marks = new Map<string, TideMark>();
  private readonly gromWorld: { -readonly [K in keyof GromWorld]: GromWorld[K] };

  constructor(protected readonly level: Level, root: THREE.Object3D) {
    this.world.name = 'King Tide';
    this.water = new TideWater(level); this.stools = new TideStools(level, this.tell);
    this.scene = {
      time: 0, round: 1, king: this.king, groms: this.groms.states, stools: this.stools.all, nuts: this.nuts, waves: this.water.waves, water: this.water.state, marks: [],
      plumb: { on: false, at: new THREE.Vector3(), y: 0, over: false, to: null }, events: [], rider: { at: new THREE.Vector3(), v: new THREE.Vector3(), alive: true, supported: true },
      band: { state: 'off', at: new THREE.Vector3(), lean: 0, turn: 0 },
    };
    this.gromWorld = { stools: this.scene.stools, sand: 0, sea: KING.sea.low, rider: { at: this.scene.rider.at, v: this.scene.rider.v, alive: true, guarded: false }, hold: false, events: this.scene.events, taken: null };
    for (const part of this.parts) this.world.add(part.root);
    // (what is only light throws no shadow: the game knows light by its material, and these are of their own making. Nor does the sea; nor what is drawn
    // many times over from one shape, for in the shadow it lies where that shape was made)
    this.world.traverse(o => {
      const { material: m, geometry: g } = o as THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
      if (m?.isShaderMaterial) o.userData.noShadow = true; else if (m?.userData?.waterSurface || g?.isInstancedBufferGeometry) o.userData.castShadow = false;
    });
    root.add(this.world);
    // (what is stood on is the level's, and what is seen of it is drawn here, between the steps. From the first picture on: the level is shown before it is played)
    for (const mesh of level.groundMeshes) mesh.visible = false;
    for (const box of [this.king.wall, this.gap, ...this.fence]) level.addEncounterWall(box);
    // The checkpoints are the rounds' starts, not crates: never seen, and banked by the fight itself.
    this.checkpoints = level.checkpoints.slice(0, 3);
    for (const cp of this.checkpoints) {
      const { art } = cp; if (!art) continue;
      const hide = (): void => { art.root.visible = false; };
      hide(); void art.ready.then(hide, hide);
    }
    this.ready = Promise.all([this.plate.ready, ...this.parts.map(part => part.ready?.catch(() => undefined))]).then(() => undefined);
  }

  // ---- what the game reads -------------------------------------------------------------------------------------------

  get phase(): number { return this.round; }
  get checkpointStop(): number { return this.round - 1; }
  get plumbs(): boolean { return this.scene.plumb.on; }
  /** How many pieces are left on his crown: a hit takes one, until it is bare. */
  private get pieces(): number { return Math.max(0, this.health - BOUNCES); }
  get lighting(): EncounterMood { return this.mood.mood; }
  scaleTime(dt: number): number { if (this.hitStop <= 0) return dt; this.hitStop -= dt; return dt * .05; }
  setViewport(_height: number): void { /* the shot fits the picture to any screen */ }
  consumeCameraCut(): boolean { const { cut } = this; this.cut = false; return cut; }
  shot(rider: THREE.Vector3, eye: THREE.Vector3, target: THREE.Vector3, aspect: number): EncounterShot { return this.lens.solve(this.scene, rider, eye, target, aspect); }
  worldDirectionToLevel(direction: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 { return out.copy(direction); }
  carryDelta(): THREE.Vector3 | null { return null; }
  seaAt(x: number, z: number): number | null { return this.water.at(x, z); }

  present(alpha: number): void {
    this.lens.alpha = alpha;
    for (const part of this.parts) part.present(alpha, this.scene);
    this.unveil();
  }

  /** While the loading screen is up: what is hidden or out of the frame when the level opens, and how it was. */
  private readonly unveiled: { o: THREE.Object3D; visible: boolean; frustumCulled: boolean }[] = [];
  warm(on: boolean): void {
    if (!on) { for (const { o, visible, frustumCulled } of this.unveiled.splice(0)) Object.assign(o, { visible, frustumCulled }); return; }
    this.world.traverse(o => { if (!o.visible || o.frustumCulled) this.unveiled.push({ o, visible: o.visible, frustumCulled: o.frustumCulled }); });
    this.unveil();
  }
  private unveil(): void { for (const { o } of this.unveiled) { o.visible = true; o.frustumCulled = false; } }

  // ---- lifecycle -----------------------------------------------------------------------------------------------------

  reset(hard: boolean): void {
    if (hard) { this.round = 1; this.past.clear(); }
    this.start(hard && !this.arrived);
  }

  debugRound(round: number): void {
    this.round = clamp(Math.round(round), 1, 4); this.past.clear();
    this.start(false);
  }

  /** Cut to the start of the round the fight is in. The rider is put on it after this. */
  private start(opening: boolean): void {
    const { round, king, stools, water, scene } = this, sea = round < 2 ? KING.sea.low : round < 3 ? KING.sea.flood : KING.sea.race;
    // (a log that is out from under his throne is out for good)
    const out = round === 3 ? this.logsOut : 0;
    this.plate.restart++;
    this.health = HEALTH[round - 1] - out; this.ebb = 0; this.defeated = this.canFinish = false;
    // Nothing he was at:
    this.tasks.length = 0; this.threat = this.crush = this.landing = this.flung = this.sweep = null;
    this.struck = this.loose = this.calls = this.surf = false; this.foam = this.hitStop = this.shake = 0;
    for (const nut of this.nuts) { nut.state = 'off'; nut.stool = null; }
    // nothing of the rider's:
    this.on = this.last = null; this.sandFor = this.fallen = 0;
    this.onSand = this.onRock = this.dead = this.guarded = this.downed = false;
    this.fresh = this.bankDue = this.cut = true;
    // and everything where it belongs.
    water.cut(sea, round > 2 ? 1.6 : 0); stools.cut(round > 2, sea, round > 3 ? 0 : KING.throne.count - out, round > 3); this.groms.clear();
    Object.assign(scene, { round }); Object.assign(scene.band, { state: 'off', lean: 0, turn: 0 }); Object.assign(scene.plumb, { on: false, over: false, to: null }); Object.assign(scene.rider, { alive: true, supported: true });
    scene.events.length = 0; scene.rider.v.set(0, 0, 0); scene.rider.at.copy(round > 1 ? this.checkpoints[round - 2]?.spawnPos ?? this.level.spawnPos : this.level.spawnPos); this.before.copy(scene.rider.at);
    king.crown = this.pieces; king.staff = opening ? 'heap' : round > 1 ? 'gone' : 'hand';
    this.arriving = opening; this.lens.opening = opening ? 0 : 1; this.lens.ending = 0;
    this.enter(opening); this.fences();
    this.script = this.fight(opening); this.script.next();
    king.follow(0, scene.rider.at); this.dress(); stools.put();
    this.mood.cut(round, 0); this.lens.cut(scene); this.voice.hush(); for (const part of this.parts) part.cut(scene);
  }
  /** How many logs have been spun out from under his throne since the fight was begun: that many of `log 1`, `log 2` he has got past. */
  private get logsOut(): number { return Array.from({ length: KING.throne.count - 1 }, (_, i) => this.past.has(`log ${i + 1}`)).filter(Boolean).length; }
  /** Where he is, and what he is about, as a round begins. */
  protected abstract enter(opening: boolean): void;
  protected abstract fight(opening: boolean): Script;

  /** Round the sandbar while there is one. As long as he does not sit on his rock, nobody else gets up there either: over dry land there is a wall before it, and in the flood the foam
   * throws whoever tries it back, and there is no rim of it to hang from. (Up out of the ground, and back into it: a wall that is moved to one side takes along whatever it passes.) */
  protected fences(round = this.round): void {
    for (const [i, { x, z, last }] of FENCES.entries()) { const y = round <= last ? 0 : -300; this.fence[i].min.set(x[0], y - 4, z[0]); this.fence[i].max.set(x[1], y + 60, z[1]); }
    for (const mesh of this.level.groundMeshes) if (mesh.name === 'The rock') mesh.userData.ledgeGrab = round > 2;
  }

  dispose(): void {
    for (const part of this.parts) part.dispose();
    this.groms.dispose(); this.voice.hush(); this.world.removeFromParent();
  }

  // ---- the fixed step ------------------------------------------------------------------------------------------------

  readonly tell = (kind: TideEventKind, at: THREE.Vector3, power = 1): void => { this.scene.events.push({ kind, at: at.clone(), power }); };
  /** What happened in the last step has been seen and heard. */
  private hear(): void { if (this.heard) { this.heard = false; this.scene.events.length = 0; } }
  /** The lens is knocked: less while the rider is in the air and has something to aim at. */
  protected jolt(v: number, all = false): void { this.shake = Math.max(this.shake, all ? v : Math.min(v, this.scene.rider.supported ? .6 : .4)); }
  protected stop(seconds: number): void { this.hitStop = Math.max(this.hitStop, seconds); }

  update(dt: number): void {
    const { scene, king, stools, water, groms } = this;
    this.hear(); if (dt > 0) this.arrived = true; this.dt = dt; scene.time += dt; scene.round = this.round; this.shake = Math.max(0, this.shake - dt * 1.7);
    king.tick(dt); if (this.threat) this.threat.t += dt;
    if (this.script?.next().done) this.script = null;
    for (const task of this.tasks.splice(0)) if (!task.next().done) this.tasks.push(task); // (one may set off another)
    water.update(dt);
    for (const w of water.waves) if (w.kind === 'swell') stools.heave(w.x, w.z, w.r, dt);
    stools.update(dt, water.state.level, water.state.race, this.on, scene.rider.at, !this.dead);
    this.kick(dt); this.fly(dt);
    king.follow(dt, scene.rider.at, !this.dead && !this.crush?.whole);
    this.foam = this.surf || this.round === 2 && water.state.level > 1 ? DRAWS : Math.max(0, this.foam - dt);
    const y = king.act === 'dropped' ? ROCK.top : -300, legs = stools.seat ? 0 : LEGS * Math.min(1, king.t / AT.falls);
    this.gap.min.set(ROCK.x - GAP, y, ROCK.z - GAP); this.gap.max.set(ROCK.x + GAP, y + KING.throne.tall, ROCK.z + GAP + legs);
    const g = this.gromWorld; g.sand = water.top; g.sea = water.state.level; g.hold = this.busy; g.taken = king.seat?.id ?? null; g.king = this.round === 1 && !king.seat ? king.at : null; Object.assign(g.rider, { alive: !this.dead, guarded: this.guarded });
    groms.update(dt, g);
    this.dress(); stools.put();
    this.mood.set(this.round, this.ebb); this.mood.update(dt); this.lens.update(dt, scene);
    for (const part of this.parts) part.update(dt, scene);
    this.voice.hear(dt, scene);
    for (const cp of this.checkpoints) { if (cp.art) cp.art.root.visible = false; if (!cp.box.isEmpty()) cp.box.makeEmpty(); }
    this.heard = true;
  }

  /** A blow of his is about to fall, or has just fallen, or he is open: no grom sets out for the rider now. */
  private get busy(): boolean {
    const { threat, king: k, water, scene: { rider } } = this, soon = k.span - k.t < CLEAR;
    const near = (w: WaveState): boolean => { const left = (Math.hypot(rider.at.x - w.x, rider.at.z - w.z) - w.r) / w.speed; return w.hurts && left < CLEAR && left > -.2; };
    return k.open !== 'no' || !!this.landing
      || !!threat && threat.span - threat.t < CLEAR
      || k.act === 'sweep' || k.act === 'sweepUp' && soon
      || k.act === 'boomUp' && soon || water.waves.some(near)
      || this.nuts.some(n => n.state === 'air' && n.t > FLIGHT - CLEAR);
  }

  /** He has come down: the stools next door dip as the hump of it gets to them, and are thrown up. */
  private kick(dt: number): void {
    const l = this.landing; if (!l) return;
    const was = l.t; l.t += dt;
    if (l.stool && was < KICKS && l.t >= KICKS) for (const s of this.stools.beside(l.stool)) { s.knock(13); this.groms.toss(s.id); this.tell('kick', s.at, l.power / 26); }
    if (l.t > KICKS + ARMED) this.landing = null;
  }

  private fly(dt: number): void {
    for (const n of this.nuts) {
      if (n.state === 'off') continue;
      n.t += dt; if (n.stool && n.state !== 'burst') n.to.copy(n.stool.at);
      if (n.state === 'air') {
        const k = Math.min(1, n.t / FLIGHT); n.at.lerpVectors(n.from, n.to, k); n.at.y += 4 * 2.6 * k * (1 - k); n.spin += dt * 9;
        if (n.t >= FLIGHT) { n.state = 'burst'; n.t = 0; this.tell('nutBurst', n.at); n.stool?.knock(-3); }
      } else if (n.state === 'burst' && n.t > .8) { n.state = 'off'; n.stool = null; }
    }
  }

  // ---- what is to be seen of it --------------------------------------------------------------------------------------

  private mark(key: string, kind: TideMark['kind'], x: number, y: number, z: number, r: number, heat = 1): void {
    let m = this.marks.get(key); if (!m) this.marks.set(key, m = { key, kind, at: new THREE.Vector3(), r, heat });
    m.kind = kind; m.at.set(x, y, z); m.r = r; m.heat = heat; this.scene.marks.push(m);
  }

  /** The rims and the marks say what is so in this step, and nothing is left over from the one before. */
  private dress(): void {
    const { scene, stools, king, threat } = this; scene.marks.length = 0;
    for (const s of stools.all) { s.rim = 'plain'; s.heat = 0; if (s.solid) s.arcs = 0; }
    if (this.calls) for (const s of stools.logs) if (stools.up(s) && s !== king.seat) { s.rim = 'call'; s.heat = .5 + .5 * Math.sin(scene.time * 7); }
    if (threat) {
      const { stool, span } = threat, heat = clamp(threat.t / span, 0, 1);
      stool.rim = 'danger'; stool.heat = heat; this.mark('threat', 'danger', stool.at.x, stool.at.y, stool.at.z, stool.r, heat);
      if (threat.throws) for (const s of stools.beside(stool)) if (stools.up(s) && s !== king.seat) { s.rim = 'chance'; s.heat = heat; }
    }
    const { x, y, z } = king.openAt;
    if (king.open === 'belly') this.mark('belly', 'arcs', x, y, z, 1.9);
    else if (king.open !== 'no') this.mark('open', 'ripples', x, y, z, king.open === 'crown' ? 1.5 : 1.7);
    for (const n of this.nuts) if (n.stool && n.state !== 'burst') this.mark(`nut ${n.id}`, 'aim', n.to.x, n.to.y, n.to.z, n.stool.r, clamp((n.state === 'air' ? n.t + LEAD : n.t) / (FLIGHT + LEAD), 0, 1));
    const { plumb, rider } = scene;
    // (what lies there in the flood is surf to whoever is far off, also while it draws off the rock as he sits down on it; what he brings down on it himself is meant)
    const far = this.round === 2 || this.health === HEALTH[2]; if (this.foam > 0) this.mark('foam', 'foam', ROCK.x, ROCK.top, ROCK.z, this.washed, far ? THREE.MathUtils.smoothstep(ROCK.r - Math.hypot(rider.at.x - ROCK.x, rider.at.z - ROCK.z), -NEARS[0], -NEARS[1]) : 1);
    if (this.spins && stools.lowest) stools.lowest.arcs = 1;
    const to = this.flung?.aim?.to ?? null; plumb.on = !!this.flung && !this.dead; plumb.to = !plumb.on || !to ? null : to instanceof THREE.Vector3 ? to : to.at; if (!plumb.on) return;
    plumb.at.copy(rider.at);
    if (king.open === 'crown' || king.open === 'navel') { plumb.y = y; plumb.over = Math.hypot(rider.at.x - x, rider.at.z - z) < (king.open === 'crown' ? 1.5 : 1.7); return; }
    // (over one that something is about to come down on it does not say that this is the place; and in the end there is the sand to come down on)
    const under = stools.below(rider.at.x, rider.at.z); plumb.y = this.defeated ? under?.at.y ?? 0 : this.deck;
    plumb.over = !!under && under !== threat?.stool && !this.nuts.some(n => n.stool === under && n.state !== 'burst');
  }

  /** How high the stools' tops stand that nobody has done anything to; and how high they will, once the sea is where it is going. */
  protected get deck(): number { return KING.stool.out + Math.max(0, this.water.state.level); }
  private get soon(): number { return KING.stool.out + Math.max(0, this.water.goal); }

  // ---- the rider -----------------------------------------------------------------------------------------------------

  interact(dt: number, rider: EncounterRider): void {
    this.hear();
    rider.frame(0, 0, dt); // (what he was pushed with is spent once he lands: it does not wait for his next jump)
    const p = rider.position, s = this.scene.rider;
    if (this.fresh) { s.at.copy(p); this.fresh = false; }
    this.before.copy(s.at); s.v.copy(p).sub(s.at).divideScalar(Math.max(1e-4, dt)); s.at.copy(p); s.supported = rider.supported;
    if (this.bankDue) { this.bankDue = false; rider.bank(this.round > 1 ? this.checkpoints[this.round - 2] ?? null : null); }
    if (!rider.alive) { this.fell(); return; }
    this.dead = false; s.alive = true; this.guarded = rider.guarded;
    this.stand(dt, rider);
    if (this.defeated) { this.keep(dt, rider); return; }
    const sea = this.water.at(p.x, p.z);
    if (rider.holding && sea !== null && p.y < sea - .4) rider.kill('water');
    for (const meet of this.meets) { if (!rider.alive) break; meet(rider); }
    if (rider.alive) this.keep(dt, rider); else this.fell();
  }

  /** How far out from its middle the rock is washed over: all of it, until the foam draws off it. */
  private get washed(): number { return KING.rock.r * Math.min(1, .4 + this.foam / DRAWS); }
  /** The lowest log of his throne can be spun out from under him now: not while the rock is washed over. */
  private get spins(): boolean { return this.loose && this.foam <= 0; }
  /** What he stands on, or hangs from. */
  private stand(dt: number, rider: EncounterRider): void {
    const mesh = rider.supported ? rider.groundMesh : rider.grip, was = this.on; if (rider.supported) this.downed = false;
    this.on = this.stools.of(mesh); this.onSand = rider.supported && !!mesh && mesh === this.water.sand; this.onRock = rider.supported && !this.on && !this.onSand;
    this.sandFor = this.onSand ? this.sandFor + dt : 0;
    if (this.on) { if (this.on !== was && rider.supported && this.water.state.level > .1) this.on.knock(-Math.min(2.2, this.fallen * .07)); this.last = this.on; }
    this.fallen = Math.max(0, -rider.verticalSpeed);
  }

  /** Thrown up by something that gives. */
  protected fling(rider: EncounterRider, power: number): void {
    rider.bounce(power); if (this.flung?.aim) rider.rebound(0, power, 0); // (the way of the throw before it is not the way of this one)
    this.flung = { power, t: 0, aim: null }; this.tell('throw', rider.position, power / 26);
  }
  /** Thrown to a stool: with no thumb on the stick, to the one that will be nearest to (x, z) by the time he is down. `goal`: what he may make for instead, and
   * where that will be by then. */
  protected sends(rider: EncounterRider, power: number, x: number, z: number, goal: THREE.Vector3 | null = null): void {
    this.fling(rider, power); const p = rider.position, span = falls(p.y, power, this.soon, this.dt), to = this.nearest(x, z, span);
    if (to) this.flung!.aim = { way: new THREE.Vector2(_to.x - p.x, _to.y - p.z), span, v: new THREE.Vector2(), goal: goal?.clone() ?? null, to };
  }
  /** Thrown straight up, off a stool over deep water: down on it again if he does nothing, and on another if he makes for one. */
  private tosses(rider: EncounterRider, power: number, up: Stool): void {
    this.fling(rider, power); this.flung!.aim = { way: new THREE.Vector2(), span: falls(rider.position.y, power, this.soon, this.dt), v: new THREE.Vector2(), goal: null, to: null, up: { stool: up, x: rider.position.x, z: rider.position.z } };
  }
  /** A tap of Jump now would take the place of the throw, and be weaker: he gets it back, and his second jump with it. */
  private keep(dt: number, rider: EncounterRider): void {
    const f = this.flung; if (!f) return;
    if (f.t > 0 && (rider.supported || rider.holding)) { this.flung = null; return; }
    f.t += dt; const want = f.power - TUNING.riseGravity * f.t;
    if (f.t < KEPT && !rider.slamming && rider.verticalSpeed < want - .8) rider.bounce(want);
    this.guides(dt, rider);
  }

  /** The stool he comes down on is his to choose, and he does come down on one. Where his thumb and what is left of the throw would take him between them, if
   * all stayed as it is: the stool that is nearest to that is the one he wants, and the throw gives or takes what there is between the two. */
  private guides(dt: number, rider: EncounterRider): void {
    const a = this.flung?.aim, p = rider.position, { v } = this.scene.rider; if (!a) return; const { goal } = a; _own.set(v.x - a.v.x, v.z - a.v.y);
    // (a body slam would take the way he has on with it, past whatever he pressed it for: so it is a drop, straight down, and the throw is over. On what is open it is a slam.)
    if (rider.slamming) { if (goal && Math.hypot(goal.x - p.x, goal.z - p.z) < AIM.open) return; a.way.set(0, 0); a.v.set(0, 0); a.to = null; rider.rebound(0, -AIM.drops, 0); }
    const down = falls(p.y, rider.verticalSpeed, this.soon, dt); if (down < dt) return; const left = Math.min(1, down < AIM.fades ? down * down / (2 * AIM.fades * runs(a.span)) : runs(down) / runs(a.span)) * (goal ? Math.max(0, 1 - _own.length() / TUNING.walkSpeed) : 1);
    _ask.set(p.x + _own.x * down + a.way.x * left, p.z + _own.y * down + a.way.y * left);
    const keeps = AIM.keeps + AIM.settles * Math.max(0, 1 - down / AIM.last), to = this.nearest(_ask.x, _ask.y, down, a.to, keeps); let time = down, near: number = AIM.near, most: number = AIM.most;
    const off = goal ? passes(p.x, p.z, _ask.x, _ask.y, goal) - (a.to === goal ? keeps : 0) : Infinity;
    if (goal && off < Math.min(AIM.open, to ? _to.distanceTo(_ask) - (a.to === to ? keeps : 0) : Infinity)) { a.to = goal; _to.set(goal.x, goal.z); time = Math.max(dt, falls(p.y, rider.verticalSpeed, goal.y, dt)); }
    else if (a.up) {
      // Off his own, straight up. It is his own again as long as he does not make for another; if something is about to come down on that one, a push is enough; and when there is no more
      // time for the other, it is whichever is nearer.
      const { stool, x, z } = a.up, own = stool.solid ? Math.hypot(_ask.x - stool.at.x, _ask.y - stool.at.z) : Infinity, far = to ? _to.distanceTo(_ask) : Infinity, late = far - AIM.rim > AIM.helps * runs(down);
      const goes = this.threat?.stool === stool && own > AIM.stays && Math.hypot(_ask.x - x, _ask.y - z) > AIM.asks, room = Math.max(goes ? 0 : stool.r + .2, late ? far : 0);
      most = late ? AIM.saves : AIM.helps;
      if (own < room) { a.to = null; _to.set(stool.at.x, stool.at.z); near = AIM.rim; most = AIM.saves; } else if (to) { a.to = to; _to.addScaledVector(_own, -AIM.short); } else return;
    } else if (to) { a.to = to; _to.addScaledVector(_own, -AIM.short); } else return;
    _ask.sub(_to).clampLength(0, near).add(_to);
    _ask.set(_ask.x - p.x - _own.x * time, _ask.y - p.z - _own.y * time).divideScalar(runs(time)).clampLength(0, most).sub(a.v);
    if (a.v.lengthSq() > 0) _ask.clampLength(0, AIM.turns * dt); a.v.add(_ask); rider.rebound(a.v.x, rider.verticalSpeed, a.v.y);
  }
  /** The stool that will be nearest to (x, z) in so long, of those that can be stood on then (none that he sits on or is about to come down on, and rather one with nothing on
   * it that hurts); `kept` is as good as that much nearer. Its middle is put into `_to`. */
  private nearest(x: number, z: number, down: number, kept: Aim['to'] = null, keeps = 0): Stool | null {
    const { stools, king, threat, nuts, water: { state: { race } } } = this; let least = Infinity, best: Stool | null = null;
    for (const s of stools.logs) {
      const at = stools.ahead(s, down, race); if (at === null || s === king.seat || threat?.stool === s && threat.span - threat.t < down + 1) continue;
      const lies = stools.depth(s), d = Math.hypot(at - x, lies - z) - (s === kept ? keeps : 0) + (this.groms.spines(s.id) || nuts.some(n => n.stool === s && bursts(n) < down + .8) ? 6 : 0);
      if (d < least) { least = d; best = s; _to.set(at, lies); }
    }
    return best;
  }

  /** Off his feet, and so fast across (m/s). It turns him the way it pushes him, or, if it does not push, the way it was going (`wx`, `wz`). */
  private knock(rider: EncounterRider, x: number, z: number, up: number, wx = x, wz = z): void {
    this.flung = null; if (up > 0) rider.rebound(x, up, z);
    if (rider.tumble(Math.abs(wx) > Math.abs(wz) ? -Math.sign(wx) * 9 : Math.sign(wz) * 9, Math.abs(wx) > Math.abs(wz) ? 'z' : 'x')) { this.downed = true; this.tell('knock', rider.position); this.jolt(.4); }
  }

  /** Something comes down on a stool, now: whoever is on it is under it. `whole`: it is all of him, and nothing would be seen of a man who lay under that: what is left of him flies out toward the lens. */
  protected fallsOn(stool: Stool, whole = false): void { this.crush = { x: stool.home.x, z: stool.home.y, top: Math.max(stool.at.y, stool.rest - .4), left: CRUSH.steps, whole }; }
  private readonly meetCrush = (rider: EncounterRider): void => {
    const c = this.crush, p = rider.position; if (!c) return;
    if (--c.left <= 0) this.crush = null;
    if (rider.guarded || Math.hypot(p.x - c.x, p.z - c.z) > (rider.holding ? CRUSH.hang : CRUSH.r) || p.y > c.top + CRUSH.high || p.y < c.top - 2) return;
    if (c.whole) rider.kill('blast', _v.set(c.x, c.top - .2, c.z - 1.8)); else rider.kill('crush', _v.set(c.x, c.top + 3, c.z));
  };

  private readonly meetNuts = (rider: EncounterRider): void => {
    const p = rider.position;
    for (const n of this.nuts) if (n.state === 'burst' && n.t < .05 && !rider.guarded && Math.hypot(p.x - n.at.x, p.z - n.at.z) < NUT.r && Math.abs(p.y - n.at.y) < NUT.high) { rider.kill('blast', _v.copy(n.at)); return; }
  };

  /** He has come down on a stool: whoever is on one next door, or only just over it, or comes down on it now, is thrown. */
  protected lands(stool: Stool | null, power: number): void { this.landing = { stool, t: stool ? 0 : KICKS, power, done: false }; }
  private readonly meetThrow = (rider: EncounterRider): void => {
    const l = this.landing, p = rider.position; if (!l || l.done || l.t < KICKS || rider.holding) return;
    const s = l.stool ? this.stools.below(p.x, p.z, .3) : null; if (l.stool ? !s || s === l.stool || !this.stools.beside(l.stool).includes(s) : Math.hypot(p.x - KING.rock.x, p.z - KING.rock.z) > KING.rock.r + .3) return;
    const over = p.y - (s ? s.at.y : KING.rock.top); if (over > 1.4 || over < -.8 || !rider.supported && rider.verticalSpeed > 6 && l.t > KICKS + .05) return;
    // Off a stool, straight up, and down on it again if he does nothing: over the sand, that is all there is to it. Off one next door to the last leap, at the crown that is open there for whoever
    // makes for it, or else down on a stool. And off the rock, all the way back over both rows to where he set out.
    l.done = true; const { king } = this;
    if (!l.stool) this.sends(rider, l.power, ...KING.race.moored);
    else if (king.open === 'crown') this.sends(rider, l.power, p.x, p.z, king.openAt);
    else if (s && this.water.top === null) this.tosses(rider, l.power, s);
    else this.fling(rider, l.power);
  };

  /** The staff goes round at the height of his shins: by its bearing, for its head goes more than a metre in a step. */
  private readonly meetStaff = (rider: EncounterRider): void => {
    const w = this.sweep, k = this.king, p = rider.position; if (!w || k.act !== 'sweep') return;
    const gone = Math.abs(k.swing - w.was), mid = (k.swing + w.was) / 2; w.was = k.swing;
    const x = p.x - k.at.x, z = p.z - k.at.z, d = Math.hypot(x, z), low = p.y < this.deck + SHIN && p.y + rider.height > this.deck + .1;
    if (w.met || rider.guarded || rider.holding || d > REACH + CORE || d < .6 || !low || Math.abs(wrapPi(Math.atan2(x, z) - mid)) > gone / 2 + Math.asin(Math.min(1, (CORE + .2) / d))) return;
    w.met = true; const out = 4 / d, on = 7.5 * k.side / d; this.knock(rider, x * out + z * on, z * out - x * on, 6.5);
  };

  private readonly meetWaves = (rider: EncounterRider): void => {
    const p = rider.position;
    for (const w of this.water.waves) {
      const d = Math.hypot(p.x - w.x, p.z - w.z); if (rider.guarded || rider.holding || !this.water.meets(w, d, CORE)) continue;
      // (it goes by under whoever has just jumped, though his soles are hardly off the wood)
      const over = p.y - this.floorOf(p); if (over > w.tall || over < -1.2 || !rider.supported && rider.verticalSpeed > LEAPS) continue;
      this.water.spend(w); const out = w.kind === 'sand' ? 5 / (d || 1) : 0; this.knock(rider, (p.x - w.x) * out, (p.z - w.z) * out, w.kind === 'sand' ? 5 : 0, p.x - w.x, p.z - w.z);
    }
  };
  /** What a ring runs over where he is: the stools' tops, each as high as it stands, and between them the sand, or the sea, far under whoever is on his way from one to another. */
  private floorOf(p: THREE.Vector3): number { return this.onSand ? 0 : (this.on ?? this.stools.below(p.x, p.z, .4))?.at.y ?? this.water.top ?? this.water.state.level; }

  private readonly meetKing = (rider: EncounterRider): void => {
    const k = this.king, p = rider.position; if (rider.holding || this.downed) return; // (a man who is falling over himself hits nobody)
    // (a spin at him when nothing of him is open: a dull thump, once a spin, and that is all he has to say to it)
    if (!rider.spinning) this.dulled = false; else if (!this.dulled && k.open === 'no' && k.stands && Math.hypot(p.x - k.at.x, p.z - k.at.z) < BELLY.r - .4 && Math.abs(p.y - k.at.y) < 4) { this.dulled = true; this.tell('bounce', p, .5); }
    if (k.open === 'belly' && rider.spinning) {
      const x = p.x - k.at.x, z = p.z - k.at.z; if (Math.hypot(x, z) > BELLY.r || p.y > k.at.y + BELLY.high) return;
      // (he goes round the way the spin goes past him)
      k.side = x * Math.cos(k.yaw) - z * Math.sin(k.yaw) > 0 ? -1 : 1; this.hit(rider, k.openAt); return;
    }
    const part = k.under(this.before, p, rider.verticalSpeed < 0 || rider.slamming); if (!part) return;
    // (beside what is open he is to have another try at it; when it is not, or not any more, he is sent off to a stool)
    if (part === 'back') { if (k.open === 'no' || k.openFor <= 0 && k.open === 'crown') this.sends(rider, DULL, p.x, p.z); else this.fling(rider, DULL); this.tell('bounce', p, .6); return; }
    this.hit(rider, k.openAt);
  };
  /** The rider has got at what was open of him. */
  protected abstract hit(rider: EncounterRider, at: THREE.Vector3): void;
  /** What every hit does. */
  protected wound(at: THREE.Vector3, power = 1): void {
    const k = this.king; k.open = 'no'; k.openFor = 0; this.struck = true; this.threat = null;
    this.stop(.12); this.jolt(.7, true); this.tell('hit', at, power); if (k.crown > this.pieces) { k.crown = this.pieces; this.tell('crownOff', _w.set(k.at.x, k.at.y + 5.9, k.at.z)); }
  }

  /** The bottom log of his throne, and the foam that comes over the rock once he has dropped on it. And nobody sits in his lap: he is shoved off. */
  private readonly meetThrone = (rider: EncounterRider): void => {
    const { rock, throne } = KING, p = rider.position, d = Math.hypot(p.x - rock.x, p.z - rock.z);
    // (whoever comes at it under its brim is up against its side, and further out)
    if (this.foam > 0 && d < this.washed + (p.y < rock.top ? .6 : .3) && p.y < rock.top + .6 && p.y > rock.top - .8 && !rider.holding && !rider.guarded && (rider.supported || rider.verticalSpeed < 0)) { this.sends(rider, 15, p.x, KING.race.far); this.tell('splash', p); return; }
    if (rider.supported && this.on?.kind === 'throne') { const out = 3.5 / (d || 1); rider.rebound((p.x - rock.x) * out, 10, (p.z - rock.z) * out); this.flung = { power: 10, t: KEPT, aim: null }; this.tell('bounce', p, .6); return; }
    if (this.spins && rider.spinning && d < throne.r + SPUN && Math.abs(p.y - rock.top) < 1.7) { this.loose = false; this.struck = true; }
  };

  private readonly meetGroms = (rider: EncounterRider): void => { Object.assign(this.gromWorld.rider, { alive: true, guarded: rider.guarded }); this.groms.contact(rider, this.before, this.gromWorld); };

  /** In this order: what kills him first. */
  private readonly meets = [this.meetCrush, this.meetNuts, this.meetThrow, this.meetStaff, this.meetWaves, this.meetKing, this.meetThrone, this.meetGroms];

  /** The rider is dead: the sea stays as it is, and he laughs, once he has done with what he was doing. */
  private fell(): void {
    if (this.dead) return;
    this.dead = true; this.scene.rider.alive = false; this.flung = this.landing = null; this.on = null;
    if (this.defeated) return;
    this.water.halt(); this.groms.cheer(); this.tasks.length = 0; this.script = this.gloat(this.script);
  }
  private *gloat(going: Script | null): Script {
    const k = this.king;
    // (nor does he laugh under water)
    while (going && (ACT[k.act].ends || this.round === 4 && this.water.state.level - k.at.y > .1) && !going.next().done) yield;
    this.threat = this.sweep = null; k.open = 'no'; this.loose = false; for (const n of this.nuts) if (n.state === 'held') { n.state = 'off'; n.stool = null; }
    if (k.act !== 'afloat' && k.act !== 'floatUp') k.play('laugh'); else k.play('floatBoom');
    for (;;) yield;
  }

  // ---- for a script --------------------------------------------------------------------------------------------------

  protected *wait(seconds: number): Script { for (let t = 0; t < seconds - 1e-6; t += this.dt) yield; }
  /** Something from 0 to 1 over a while: even, and eased. */
  protected *over(seconds: number, f: (k: number, eased: number) => void): Script { for (let t = 0; t < seconds; t += this.dt) { const k = t / seconds; f(k, k * k * (3 - 2 * k)); yield; } f(1, 1); }
  /** Nothing is aimed at a man who lies on his back. */
  protected *mercy(): Script { for (let t = 0; t < 5 && this.downed; t += this.dt) yield; }
  protected *later(seconds: number, script: Script): Script { yield* this.wait(seconds); yield* script; }

  // ---- for a test ----------------------------------------------------------------------------------------------------

  get diagnostics(): Record<string, unknown> {
    const { scene, king: k, stools, water } = this, n = (v: number): number => Math.round(v * 1000) / 1000, at = (v: THREE.Vector3): number[] => [n(v.x), n(v.y), n(v.z)];
    return {
      kind: 'king-tide', round: this.round, beat: this.beat, health: this.health, bounces: this.round === 4 ? this.health : BOUNCES, defeated: this.defeated, canFinish: this.canFinish, arriving: this.arriving,
      act: k.act, t: n(k.t), span: n(k.span), serial: k.serial, count: k.count, side: k.side, king: at(k.at), yaw: n(k.yaw), swing: n(k.swing), staff: k.staff, crown: k.crown, open: k.open, openAt: at(k.openAt), openFor: n(k.openFor),
      threat: this.threat ? { stool: this.threat.stool.id, left: n(this.threat.span - this.threat.t), throws: this.threat.throws } : null, sweep: this.sweep ? { met: this.sweep.met } : null,
      sea: n(water.state.level), race: n(water.state.race), front: water.state.front, deck: n(this.deck), calls: this.calls, foam: n(this.foam), loose: this.spins,
      stools: stools.all.map(s => ({ id: s.id, name: s.name, at: at(s.at), rest: n(s.rest), up: stools.up(s), rim: s.rim, state: s.state, load: n(s.load), row: s.row, next: s.kind === 'log' ? stools.beside(s).map(o => o.id) : [] })),
      waves: water.waves.map(w => ({ id: w.id, kind: w.kind, x: n(w.x), z: n(w.z), r: n(w.r), speed: w.speed, hurts: w.hurts })),
      nuts: this.nuts.filter(o => o.state !== 'off').map(o => ({ id: o.id, state: o.state, t: n(o.t), at: at(o.at), stool: o.stool?.id ?? -1 })),
      groms: this.groms.states.filter(g => g.act !== 'off').map(g => ({ id: g.id, kind: g.kind, act: g.act, t: n(g.t), span: n(g.span), at: at(g.at), heat: n(g.heat) })), alive: this.groms.alive,
      marks: scene.marks.map(m => ({ key: m.key, kind: m.kind, at: at(m.at), r: m.r, heat: n(m.heat) })), plumb: scene.plumb.on ? { y: n(scene.plumb.y), over: scene.plumb.over } : null,
      on: this.on?.id ?? -1, last: this.last?.id ?? -1, downed: this.downed, sand: this.onSand, rock: this.onRock, flung: this.flung ? n(this.flung.power) : 0, band: scene.band.state,
    };
  }
}
