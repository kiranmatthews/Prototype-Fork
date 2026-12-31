import * as THREE from 'three';
import type { Level } from '../level';
import { hollow, KING, STOOL_NAMES } from '../levels/king-tide';
import { NEXT } from './tideTimes';
import type { Rim, StoolState, TideEventKind } from './tideTypes';

// THE STOOLS: nine logs, and the three his throne is made of. Each is a mover of the level's that goes only where it is put
// from here.
//
// A log stands in the sand for as long as that holds it up, and floats as soon as the sea does. On top of that it is driven
// down by his staff or by him, kicked up when he comes down next door, leant on, and goes under whoever has stood on it for
// too long; in the race it runs along its row, goes under at the end of it and comes up again at the other. All of that is
// one height and one lean, worked out here once a step, and the rider, the groms and the picture are all given the same.

const { stool: LOG, throne: THRONE, race: RACE, rock: ROCK } = KING;
/** What brings a log back to where it floats, and what stills it; and the same for its lean. */
const STIFF = 90, STILL = 13, RIGHT = 70, STEADY = 9;
/** Whoever stands on one for longer than this (s) goes down with it at this pace, and it comes back at that one (m/s). */
export const PATIENCE = .9, SINKS = .65, RISES = 1.3;
/** How far under it goes at the end of its row (m), and over how much of the row; and how long before it begins to it says so (s). */
const AWASH = 3.4, SHORE = 2.2, WARNS = 1.4;
/** The pieces of a broken one are under water after so long (s). */
const SUNK = 3.4;
/** How long the one that is not wanted in the race boils before it goes down (s): time enough to be off it. */
const BOILS = 1.1;
/** How long the ring takes to turn into the two rows (s). */
const REGROUP = 2.8;
/** One that is on its way under in less than this (s) is no place to be sent to; and how far past where it begins to go it can still be stood on (m). */
const STAYS = 1.2, WADES = .35;
/** Where a mover is kept while there is nothing there to stand on. */
const AWAY = -160;

const { clamp, lerp } = THREE.MathUtils;
const ease = (t: number): number => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
const _v = new THREE.Vector3(), _e = new THREE.Euler();

type Mover = Level['movers'][number];
type Row = 'near' | 'far' | 'moored';
/** Says what happens as it happens. */
export type Tell = (kind: TideEventKind, at: THREE.Vector3, power?: number) => void;

export class Stool implements StoolState {
  readonly at = new THREE.Vector3();
  tiltX = 0; tiltZ = 0; readonly turn: number;
  rim: Rim = 'plain'; heat = 0; arcs = 0; cracked = 0; tired = 0;
  state: StoolState['state'] = 'whole'; t = 0;
  /** Where its middle belongs, and how high its top stands when nothing is done to it. */
  readonly home = new THREE.Vector2(); rest = 0;
  /** How far off that it is, how fast that changes, and where it is held. */
  y = 0; v = 0; private to = 0;
  /** The lean it is on its way to. */
  readonly lean = new THREE.Vector2(); private readonly leaning = new THREE.Vector2();
  /** How long somebody's weight has been on it (s). */
  load = 0;
  /** In the race: its row, its place there, and how far along it is from where it lay to that place (0..1). */
  row: Row | null = null; slot = 0; private share = 1; private readonly from = new THREE.Vector2();
  /** Spun away: how fast it flies, and how often it has skipped. */
  private readonly fling = new THREE.Vector3(); private skips = 0;
  /** It lies out in the shallows with only its end showing. */
  low = false;
  /** How far it has gone under by itself (m). */
  dive = 0;
  /** It has been put somewhere else in this step, and takes nobody along. */
  jumped = false;
  /** Whoever is on it has been told that it is going down. */
  told = false;
  private held = true;
  private net = false;
  bounce = 0;

  constructor(readonly id: number, readonly name: string, readonly kind: StoolState['kind'], readonly r: number, readonly tall: number, private readonly mover: Mover | null) {
    this.turn = id * 2.399 % (Math.PI * 2);
    if (mover) { mover.carry = new THREE.Matrix4(); if (kind === 'throne') mover.mesh.userData.ledgeGrab = false; }
  }

  get mesh(): THREE.Mesh | null { return this.mover?.mesh ?? null; }
  /** There is something there to stand on. */
  get solid(): boolean { return this.state === 'whole'; }
  /** How far down it is from where it rests, for whatever reason (m). */
  get under(): number { return this.rest - this.at.y; }

  /** Driven so far down, at `hit` m/s, and held there. */
  drive(depth: number, hit: number): void { this.to = -depth; this.v = -hit; }
  /** Let go: it comes up like a cork. */
  release(): void { this.to = 0; }
  /** Kicked up, or knocked down (m/s). */
  knock(v: number): void { this.v += v; }

  /** As it stands, with no motion behind it. */
  settle(x: number, z: number): void {
    this.home.set(x, z); this.y = this.v = this.to = this.load = this.dive = this.tired = this.cracked = this.arcs = this.heat = this.t = this.skips = 0;
    this.lean.set(0, 0); this.leaning.set(0, 0); this.tiltX = this.tiltZ = 0; this.rim = 'plain'; this.state = 'whole'; this.low = this.net = false; this.row = null; this.share = 1; this.told = false;
  }
  /** To a place in a row, over a while or at once. */
  join(row: Row, slot: number, now: boolean, net = false): void { this.net = net; this.row = row; this.slot = slot; this.share = now ? 1 : 0; this.from.copy(this.home); }
  /** It has got to its place in its row. */
  get settled(): boolean { return this.share >= 1; }
  /** Whole again; `deep`: so far under the water that nobody has seen it come. */
  renew(deep = 0): void { this.state = 'whole'; this.y = this.v = this.to = this.load = this.cracked = 0; this.dive = deep; this.jumped = true; }

  /** Where its row has it by now. */
  ride(dt: number, x: number, z: number): void {
    const was = this.home.x, half = RACE.wrap / 2; this.share = Math.min(1, this.share + dt / REGROUP);
    const k = ease(this.share), way = x - this.from.x;
    this.home.set(this.share < 1 ? lerp(this.from.x, way > half ? x - RACE.wrap : way < -half ? x + RACE.wrap : x, k) : x, lerp(this.from.y, z, k));
    if (Math.abs(this.home.x - was) > half) this.jumped = true;
  }

  step(dt: number, sea: number, tell: Tell): void {
    this.t += dt;
    if (this.state === 'flying') { this.fly(dt, sea, tell); return; }
    this.v += (STIFF * (this.to - this.y) - STILL * this.v) * dt; this.y += this.v * dt;
    this.leaning.x += (RIGHT * (this.lean.x - this.tiltX) - STEADY * this.leaning.x) * dt; this.tiltX += this.leaning.x * dt;
    this.leaning.y += (RIGHT * (this.lean.y - this.tiltZ) - STEADY * this.leaning.y) * dt; this.tiltZ += this.leaning.y * dt;
    let gone = 0;
    if (this.kind === 'log') {
      const k = this.row ? ease(this.share) : 0, floats = LOG.out + Math.max(0, sea);
      this.rest = this.low ? sea + .25 : this.id < KING.ring.length ? floats : lerp(sea + .25, floats, this.row ? k : 1);
      gone = this.dive + Math.max(0, this.load - PATIENCE) * SINKS + (this.row && this.row !== 'moored' ? k * AWASH * ease((Math.abs(this.home.x) - RACE.awash) / SHORE) : 0);
    }
    this.at.set(this.home.x, this.rest + this.y - gone, this.home.y);
  }

  /** Spun out from under him to one side: over the water, off it twice, and away on it. */
  spun(way: number): void { this.state = 'flying'; this.t = this.skips = this.arcs = 0; this.fling.set(way * 17, 5.5, 5); }
  private fly(dt: number, sea: number, tell: Tell): void {
    const f = this.fling, floats = sea + .5, afloat = this.skips > 2;
    if (afloat) { f.x *= Math.exp(-.5 * dt); f.z *= Math.exp(-dt); f.y = 0; } else f.y -= 24 * dt;
    this.at.addScaledVector(f, dt); this.tiltZ = afloat ? this.tiltZ * Math.exp(-3 * dt) : this.tiltZ - Math.sign(f.x) * 4.5 * dt;
    if (!afloat && f.y < 0 && this.at.y < floats) {
      this.at.y = floats; this.skips++; tell(this.skips > 2 ? 'splash' : 'skip', this.at, 1 - .2 * this.skips);
      if (this.skips < 3) { f.y = 9 - 2.2 * this.skips; f.x *= .8; } else this.tiltZ = Math.atan2(Math.sin(this.tiltZ), Math.cos(this.tiltZ));
    }
    if (Math.abs(this.at.x) > 40 || this.t > 9) this.state = 'away';
  }

  /** Its mover goes where it is, in the level's own next step, and carries whoever stands on it; or it is simply there. */
  put(cut = false, round = 0): void {
    // Use the mover’s own trampoline contact. The net is only taut once the row has formed.
    const bounce = this.net && this.settled && this.solid && round >= 3 && this.row && this.row !== 'moored'
      ? KING.nets[this.row] + (round === 4 ? KING.nets.finaleExtra : 0) : 0;
    const m = this.mover;
    if (this.bounce !== bounce) {
      this.bounce = bounce;
      if (m) {
        const pad = m.mesh.userData;
        if (bounce) { pad.trampolineBounce = bounce; pad.trampolineHeldMult = 1.25; }
        else { delete pad.trampolineBounce; delete pad.trampolineHeldMult; delete pad.trampolineVisualImpact; }
      }
    }
    if (!m) return;
    if (this.solid) { m.mesh.rotation.set(this.tiltX, 0, this.tiltZ); m.base.copy(this.at).add(_v.set(0, -this.tall / 2, 0).applyEuler(_e.set(this.tiltX, 0, this.tiltZ))); }
    else { m.mesh.rotation.set(0, 0, 0); m.base.set(this.at.x, AWAY - 6 * this.id, this.at.z); }
    if (cut || this.jumped || this.held !== this.solid) { m.mesh.position.copy(m.base); m.lastDelta.set(0, 0, 0); m.lastSpinYaw = 0; m.mesh.updateWorldMatrix(true, false); m.carry?.identity(); }
    this.held = this.solid; this.jumped = false;
  }
}

export class TideStools {
  /** In the order of `STOOL_NAMES`, and then those of the throne, the lowest first. */
  readonly all: readonly Stool[]; readonly logs: readonly Stool[]; readonly throne: readonly Stool[];
  /** How far the race has run (m), and where its near row lies (z), and is on its way to. */
  run = 0; near: number = RACE.near;
  /** How far what is left of the throne has come down (m). */
  dropped = 0;
  /** Whoever stands on one for too long goes down with it. */
  tires = false;
  private racing = false;
  /** The one that goes under where it lies, to come up in a row. */
  private ducks: Stool | null = null; private boils = 0;
  /** Where the level has them (x, z), in the order of `STOOL_NAMES`. */
  private readonly places: readonly (readonly [number, number])[];

  constructor(level: Level, private readonly tell: Tell) {
    const mover = (name: string): Mover | null => level.movers.find(m => m.mesh.name === name) ?? null;
    this.logs = STOOL_NAMES.map((name, i) => new Stool(i, name, 'log', LOG.r, LOG.tall, mover(`Stool ${name}`)));
    this.throne = Array.from({ length: THRONE.count }, (_, i) => new Stool(this.logs.length + i, `throne ${i + 1}`, 'throne', THRONE.r, THRONE.tall, mover(`Throne ${i + 1}`)));
    this.all = [...this.logs, ...this.throne];
    this.places = STOOL_NAMES.map((name, i) => { const at = mover(`Stool ${name}`)?.base; return at ? [at.x, at.z] : KING.ring[i] ?? [0, AWAY]; });
  }

  /** Where the king stands in the sand (x, z): as far from the one as from the other of the three stools round that place. */
  hollow(name: keyof typeof KING.hollows): [number, number] { const [a, b, c] = KING.hollows[name]; return hollow(this.places[a], this.places[b], this.places[c]); }

  // ---- which is which ------------------------------------------------------------------------------------------------

  /** One to stand on, and not on its way under. */
  up(s: Stool): boolean { return s.kind === 'log' && s.solid && !s.low && s !== this.ducks && s.under < .9; }
  /** Those next door to one. */
  beside(s: Stool): Stool[] { return this.logs.filter(o => o !== s && o.solid && !o.low && o.home.distanceTo(s.home) < NEXT); }
  /** How far along its row one will have got in so long (its x), the race running as it does; null for one that cannot be stood on then, or not for long. */
  ahead(s: Stool, seconds: number, flow: number): number | null {
    const { x } = s.home; if (!s.row || s.row === 'moored') return this.up(s) ? x : null;
    if (!s.solid || s.dive > 1.6) return null;
    const v = s.row === 'far' ? -flow : flow, at = x + v * seconds; return Math.max(Math.abs(at), Math.abs(at + v * STAYS)) < RACE.awash + WADES ? at : null;
  }
  /** How long it is until one of a row begins to go under at the end of it (s); Infinity for one that does not. */
  private leaves(s: Stool, flow: number): number { const x = s.row === 'far' ? -s.home.x : s.home.x; return !s.row || s.row === 'moored' || flow < .01 ? Infinity : Math.max(0, RACE.awash - x) / flow; }
  /** The one a mesh of the level's belongs to. */
  of(mesh: THREE.Object3D | null): Stool | null { return mesh ? this.all.find(s => s.mesh === mesh) ?? null : null; }
  /** The one under a point, or the nearest whose rim is no further from it than `past` (m). */
  below(x: number, z: number, past = 0): Stool | null {
    let best: Stool | null = null, least = past;
    for (const s of this.logs) { if (!s.solid || s.low) continue; const d = Math.hypot(s.at.x - x, s.at.z - z) - s.r; if (d < least) { least = d; best = s; } }
    return best;
  }
  /** The lowest that is left of his throne; and the one he sits on. */
  get lowest(): Stool | null { return this.throne.find(s => s.solid) ?? null; }
  get seat(): Stool | null { const whole = this.throne.filter(s => s.solid); return whole[whole.length - 1] ?? null; }

  // ---- how they lie --------------------------------------------------------------------------------------------------

  /** As a round begins: in their ring, or running in two rows (with room between them for him); and so many of his throne left. */
  cut(rows: boolean, sea: number, seats: number, room = false): void {
    this.run = 0; this.near = room ? KING.lane.near : RACE.near; this.racing = rows; this.tires = false; this.ducks = null;
    for (const s of this.logs) {
      s.settle(...this.places[s.id]); s.low = !rows && s.id >= KING.ring.length;
      // (one of the near row is on its way to where he can get on it)
      if (rows) s.join(s.id === 0 ? 'moored' : s.id < 5 ? 'near' : 'far', (s.id + 3) % 4 * RACE.gap - 11.2, true, s.id > 0 && s.id % 2 === 0);
    }
    for (const [i, s] of this.throne.entries()) { s.settle(ROCK.x, ROCK.z); if (i < THRONE.count - seats) s.state = 'away'; }
    this.dropped = (THRONE.count - seats) * THRONE.tall;
    if (rows) this.stream(0, 0);
    this.step(0, sea); for (const s of this.all) s.put(true, rows ? (room ? 4 : 3) : 0);
  }

  /** The ring turns into the two rows. Those at the back of it are the far one, those across the middle the near one; of the two in
   * front one is moored for him to start from, the one he is on if he is on either, and the other goes under and comes up at the end of a row.
   * For every one that was broken the sea brings up another, once its pieces are gone. */
  regroup(his: Stool | null): Stool {
    const front = this.logs.slice(5, 7), whole = front.filter(s => s.solid), moored = whole.find(s => s === his) ?? whole[0] ?? front[0], other = front.find(s => s !== moored)!;
    this.racing = true; this.run = 0;
    for (const [i, row, slot, net] of [[1, 'near', -7.2], [0, 'near', 0, true], [2, 'near', 7.2], [3, 'far', -3.6, true], [4, 'far', 3.6], [7, 'far', -10.8], [8, 'far', 10.8, true], [moored.id, 'moored', 0]] as const) {
      const s = this.logs[i]; s.low = false; s.join(row, slot, !s.solid, net);
    }
    this.ducks = other; this.boils = BOILS; return moored;
  }

  // ---- the fixed step ------------------------------------------------------------------------------------------------

  /** `on`: the one with the rider's weight on it, whether he stands on it or hangs from it, and where he is. `alive`: when he is not, what he died of stays as it is. */
  update(dt: number, sea: number, flow: number, on: Stool | null, rider: THREE.Vector3, alive = true): void {
    for (const s of this.logs) {
      const weight = s === on, left = this.leaves(s, flow);
      if (weight && this.tires) s.load += dt; else if (alive) s.load = Math.max(0, s.load - dt * RISES / SINKS);
      s.tired = s.solid ? s === this.ducks ? 1 : clamp(Math.max((s.load - .5) / 2.8, 1 - left / WARNS), 0, 1) : 0;
      const tells = weight && (s.load >= PATIENCE || left < WARNS || s === this.ducks); if (tells && !s.told) this.tell('sink', s.at, 1); s.told = tells;
      // (afloat, it gives under him)
      const give = weight && sea > .1 ? .042 / s.r : 0; s.lean.set((rider.z - s.at.z) * give, -(rider.x - s.at.x) * give);
    }
    if (this.racing) this.stream(dt, flow);
    this.step(dt, sea);
  }

  private step(dt: number, sea: number): void {
    let top = ROCK.top - this.dropped;
    for (const s of this.throne) { top += THRONE.tall; s.rest = top; }
    for (const s of this.all) s.step(dt, sea, this.tell);
  }

  private stream(dt: number, flow: number): void {
    this.run += flow * dt; const half = RACE.wrap / 2;
    // (it boils for a moment, as any other does, and only then goes down)
    const { ducks } = this; if (ducks && (this.boils -= dt) <= 0 && (!ducks.solid || (ducks.dive += dt * (.6 + 1.6 * ducks.dive)) > AWASH)) { ducks.join('near', half, true, true); ducks.renew(); this.ducks = null; }
    for (const s of this.logs) {
      if (!s.row || s === this.ducks) continue;
      if (s.dive > 0) s.dive = Math.max(0, s.dive - dt * (.5 + 1.5 * s.dive));
      if (s.row === 'moored') { s.ride(dt, ...RACE.moored); continue; }
      const far = s.row === 'far', x = THREE.MathUtils.euclideanModulo(s.slot + (far ? -this.run : this.run) + half, RACE.wrap) - half;
      s.ride(dt, x, far ? RACE.far : this.near);
      if (!s.solid && s.t > SUNK) s.renew(AWASH);
    }
  }

  /** A swell goes by under them, its front `r` from (x, z): each is lifted, tipped back, and tipped over the other way. */
  heave(x: number, z: number, r: number, dt: number): void {
    for (const s of this.logs) {
      const dx = s.at.x - x, dz = s.at.z - z, d = Math.hypot(dx, dz) || 1, u = (r - d) / (s.r * 1.5); if (Math.abs(u) > 1) continue;
      const tip = -.17 * Math.sin(Math.PI * u) / d; s.lean.x += dz * tip; s.lean.y -= dx * tip; s.v += 26 * Math.cos(Math.PI * u / 2) * dt;
    }
  }

  put(round: number): void { for (const s of this.all) s.put(false, round); }

  break(s: Stool): void { s.state = 'broken'; s.t = s.load = s.arcs = 0; s.rim = 'plain'; this.tell('break', s.at, 1); }
}
