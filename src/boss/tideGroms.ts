import * as THREE from 'three';
import { crossesMovingTop, enemyHurtBox } from '../enemies/combat';
import { KING } from '../levels/king-tide';
import type { EncounterRider } from './encounter';
import { Footing, Grom, GROM_HALF, HEIR, RIM, turnTo, UNDER, upTo, type GromWorld } from './tideGromMoves';
import type { GromKind, GromState } from './tideTypes';

export { CLIMB_RIM, DIZZY, HEIR, HOP_GATHER, WAYS, type GromWorld } from './tideGromMoves';

// THE GROMS, and what they are up to. They come up over the rims, hop from stool to stool toward him, and once they are
// near enough they gather, look where he is, and go there. Whoever is no longer there has a dizzy grom before him.
//
// Nothing of them hurts but the lunge (and an urchin's spines, from above). One lunges at a time, and none while one of
// the king's own blows is about to land: a grom is there to be in his way, not to kill him while he looks elsewhere.

const POOL = 8;
/** What a hop to another stool can cross and how high it goes (m); the most of them on one stool. */
const REACH = 5.4, HIGH = 1.35, CROWD = 3;
/** Middles of stools this far apart are next door to each other. */
const NEXT = 9.2;
/** How near each other two may stand; how near him one comes down; and how near him it is pushed aside (m). */
const ROOM = 1.15, CLEAR = 1.5, TOUCH = .86;
/** A spin takes one whose edge is this near his middle: that is where they stop on his stool to gather for a lunge, and whoever spins at what stands glowing beside him means it. A lunge
 * has him when its middle is this near his body. */
const SPIN = 1.8, BITE = .3;
/** What a sole has of one for a stomp, and how far below its top it still counts; and what the spines have of him. */
const SOLE = .42, DEPTH = .17, SPINES = .15;
/** How high a landing next door throws one, how long a stool still throws whoever comes down on it (s), and how long after that it is let be. */
const TOSSED = 3, ARMED = .3, SPARED = 2.2;

const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3(), _spot = new THREE.Vector3();
const _hull = new THREE.Box3(), _hurt = new THREE.Box3(), HULL = new THREE.Vector3(1, .92, 1);
const { clamp } = THREE.MathUtils;
const flat = (a: { x: number; z: number }, b: { x: number; z: number }): number => Math.hypot(a.x - b.x, a.z - b.z);

/** A small seeded generator: the same try is the same try. */
function dice(seed: number): () => number {
  let a = seed >>> 0 || 1;
  return () => { a = a + 0x6d2b79f5 >>> 0; let t = Math.imul(a ^ a >>> 15, a | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

export class TideGroms {
  private readonly pool: Grom[] = Array.from({ length: POOL }, (_, i) => new Grom(i));
  readonly states: readonly GromState[] = this.pool;
  private readonly f = new Footing();
  private roll: () => number;
  /** Round three: each keeps to its own stool. */
  private riding = false;
  /** How quick they are to lunge: 0 as the first of them, 1 as the last. */
  private quick = 0;
  /** Which of them lunged last (the others go first), and how long till the next may hop. */
  private turn = 0; private gap = 0;
  /** How long each stool still throws whoever comes down on it (s), and how many hops it is from him. */
  private readonly armed: number[] = []; private readonly far: number[] = [];

  constructor(private readonly seed: number) { this.roll = dice(seed); }

  /** Those still to be beaten, those on their way included. */
  get alive(): number { let n = 0; for (const g of this.pool) if (g.role === 'wave' && (g.due >= 0 || g.lives)) n++; return n; }

  /** There is one on this stool, or on its way there, that nobody can come down on. */
  spines(stool: number): boolean { return this.pool.some(g => g.kind === 'urchin' && g.lives && (g.stool === stool || g.goal === stool)); }

  // ---- what the fight asks of them -----------------------------------------------------------------------------------

  private fresh(kind: GromKind): Grom | null {
    const g = this.pool.find(o => o.act === 'off' && o.due < 0); if (!g) return null;
    g.off(); g.kind = kind; g.wait = g.calm = g.yaw = 0; g.way = this.roll() < .5 ? -1 : 1; return g;
  }
  /** One comes up over that stool's rim in so many seconds, from the sand or the sea: or over one near it, if that is no place to be by then. */
  send(kind: GromKind, stool: number, delay = 0): void { const g = this.fresh(kind); if (g) { g.goal = stool; g.due = delay; } }
  /** The opening: one is on the sleeping king, and jumps on him. */
  perch(at: THREE.Vector3): void {
    const g = this.fresh('grom'); if (!g) return;
    g.role = 'perch'; g.place.copy(at); g.at.copy(at); g.rest = at.y; g.set('perch'); g.measure(true);
  }
  /** Off with all of them, the one on the king and any there are on the stools: down into the sand, or the sea. */
  scatter(): void {
    for (const g of this.pool) {
      if (g.role === 'heir') continue;
      if (g.due >= 0) g.off();
      if (!g.lives && g.act !== 'perch') continue;
      const perched = g.role === 'perch';
      g.role = 'bolt'; g.home = -1; g.hops = 0; g.other = null; g.wait = .1 * (g.id % 4);
      if (perched) { g.slack.set(0, g.at.y - g.place.y, 0); this.bolt(g, 3.6, 1.1, .8); } else if (g.act === 'crouch') g.set('idle');
    }
  }
  /** The first urchin: a grom hops on its spines, yelps, and is off over the sea. Then it turns to the rider. */
  lesson(stool: number): Grom | null {
    const urchin = this.fresh('urchin'); if (!urchin) return null; urchin.goal = stool; urchin.due = 0;
    const pupil = this.fresh('grom'); if (!pupil) return null; pupil.goal = stool; pupil.due = .5;
    pupil.role = 'pupil'; pupil.other = urchin; urchin.other = pupil; return pupil;
  }
  /** The turn: one comes up out of the sand too late, and looks for a stool it can get on to. The fin has it. */
  late(x: number, z: number): void { const g = this.fresh('grom'); if (g) { g.role = 'late'; this.surface(g, x, z); } }
  gulp(): void { for (const g of this.pool) if (g.role === 'late' && g.lives) g.gulp(); }
  /** The ending: one climbs on to this stool, and out to the middle of it, to look at what is coming down there; and then it is king. */
  heir(stool: number): void { const g = this.fresh('grom'); if (g) { g.role = 'heir'; g.goal = stool; g.due = 0; } }
  crownHeir(): void { const g = this.pool.find(o => o.role === 'heir' && o.lives); if (g) { if (g.act !== 'idle') g.settle(this.f, g.stool); g.set('heir', HEIR.span); } }
  /** Round three: they stay on their own drifting stool, and lunge from it. */
  ride(on: boolean): void { this.riding = on; for (const g of this.pool) if (g.role === 'wave') g.home = on ? g.stool : -1; }
  /** How quick they are to lunge: 0 as the first of them, 1 as the last. */
  pace(quick: number): void { this.quick = clamp(quick, 0, 1); }
  /** He has landed next door: whoever is on this stool goes up, and comes down dizzy. */
  toss(stool: number): void { this.armed[stool] = Math.max(this.armed[stool] ?? 0, ARMED); }
  /** He has come down on this very one. */
  crush(stool: number): void { for (const g of this.pool) if (g.stool === stool && g.lives && !g.airborne) { this.f.tell('gromFlat', g.at, .6); g.flatten(this.f); } }
  /** The rider is dead. */
  cheer(): void { for (const g of this.pool) if (g.stands && g.act !== 'cheer' && (g.role === 'wave' || g.role === 'pupil')) g.set('cheer'); }
  clear(): void {
    for (const g of this.pool) g.off();
    this.f.forget(); this.armed.length = 0; this.riding = false; this.quick = this.turn = this.gap = 0; this.roll = dice(this.seed);
  }
  dispose(): void { this.clear(); }

  // ---- the fixed step ------------------------------------------------------------------------------------------------

  update(dt: number, world: GromWorld): void {
    const { f, pool } = this, { rider } = world, off = world.hold || !rider.alive || rider.guarded;
    f.take(dt, world); this.gap = Math.max(0, this.gap - dt);
    for (const g of pool) {
      if (g.act === 'off') { if (g.due >= 0 && (g.due = Math.max(0, g.due - dt)) === 0) this.arrive(g); continue; }
      // (called off: he is not to be lunged at now)
      if (g.act === 'crouch' && off) { g.set('idle'); g.wait = .2; }
      g.move(dt, f);
      if (g.act === 'lunge') this.bump(g);
    }
    for (const [i, left] of this.armed.entries()) if (left > 0) { this.throws(i); this.armed[i] = left - dt; }
    if (!rider.alive) this.cheer(); else for (const g of pool) if (g.act === 'cheer') { g.set('idle'); g.wait = .3; }
    this.part(dt);
    if (!pool.some(g => g.act === 'idle')) return;
    this.survey();
    // (the one that lunged last asks last)
    for (let k = 1; k <= POOL; k++) { const g = pool[(this.turn + k) % POOL]; if (g.act === 'idle') this.think(g, dt); }
  }

  /** Up over the rim it was sent to: on the side away from him, and rather on the lens's side than behind the log. */
  private arrive(g: Grom): void {
    const { f } = this, { stools, rider, king } = f.world; let i = g.goal;
    if (this.riding) {
      if (!stools[i] || stools[i].state === 'broken') { g.off(); return; }
      if (!f.holds(i) || f.out(i) < 1.1 || f.v[i].y < -.1) return;
      g.home = i;
    } else if (!f.fit(i)) {
      const want = stools[i]?.at ?? _a.set(0, 0, 0); let best = Infinity; i = -1;
      for (const [k, s] of stools.entries()) {
        const d = flat(s.at, want) + (flat(s.at, rider.at) < s.r ? 6 : 0); if (f.fit(k) && d < best) { best = d; i = k; }
      }
      if (i < 0) return;
    }
    const s = stools[i]; let best = -Infinity, bearing = 0;
    for (let k = 0; k < 12; k++) {
      const a = k / 12 * Math.PI * 2, x = Math.sin(a) * (s.r - .8), z = Math.cos(a) * (s.r - .8);
      _a.set(s.at.x + x * 2, 0, s.at.z + z * 2); if (!this.free(i, x, z, g) || king && flat(_a, king) < 2.2) continue;
      const score = Math.min(4.5, flat(_a.set(s.at.x + x, 0, s.at.z + z), rider.at)) + .7 * Math.cos(a) + .2 * this.roll();
      if (score > best) { best = score; bearing = a; }
    }
    if (best > -Infinity) g.climb(f, i, bearing);
  }
  /** Out of the sand with a jump. */
  private surface(g: Grom, x: number, z: number): void {
    g.place.set(x, 0, z); g.at.set(x, -UNDER, z); g.rest = -UNDER; g.hop('sand', -1, x, z, 1.1, .8); g.measure(true);
  }

  /** Up with whoever is on this stool, or has just come down on it. */
  private throws(i: number): void {
    for (const g of this.pool) {
      if (g.stool !== i || g.calm > SPARED - ARMED || !(g.stands || g.act === 'hop' && !g.airborne || g.act === 'climb' && g.t > g.span * .8)) continue;
      if (g.act === 'climb') g.settle(this.f, i);
      g.calm = SPARED; g.toss(upTo(TOSSED)); this.f.tell('gromYelp', g.at, .5);
    }
  }
  /** One in the way of a lunge stops it, but not over a gap. */
  private bump(g: Grom): void {
    if (g.goal >= 0 && g.gone > g.leave - .1 && g.gone < g.enter + .1) return;
    if (this.pool.some(o => o !== g && o.stands && Math.abs(o.at.y - g.at.y) < 1 && flat(o.at, g.at) < 1 && (o.at.x - g.at.x) * g.dirX + (o.at.z - g.at.z) * g.dirZ > 0)) g.spent(this.f);
  }

  /** Nobody stands in anybody: they give way to each other, and to him, the quicker the faster he comes. */
  private part(dt: number): void {
    const { f, pool } = this, { rider, stools } = f.world;
    for (const g of pool) {
      if (g.act !== 'idle' && g.act !== 'dizzy' || g.stool < 0 || g.other) continue;
      let x = 0, z = 0, most = 3.6;
      const from = (at: THREE.Vector3, room: number): boolean => {
        const d = flat(g.at, at); if (d >= room) return false;
        const a = d < .05 ? g.id * 2.4 : Math.atan2(g.at.x - at.x, g.at.z - at.z); x += Math.sin(a) * (room - d); z += Math.cos(a) * (room - d); return true;
      };
      if (rider.alive && Math.abs(rider.at.y - g.at.y) < 1.1 && from(rider.at, TOUCH)) most += .7 * Math.hypot(rider.v.x, rider.v.z);
      for (const o of pool) if (o !== g && o.stool === g.stool && (o.stands || o.act === 'climb' && o.t > o.span * .7)) from(o.at, 1);
      const push = Math.hypot(x, z); if (push < 1e-4) continue;
      const s = stools[g.stool], k = Math.min(most * dt, push) / push; f.top(g.stool, g.place.x, g.place.z, _a);
      f.place(g.stool, _a.x + x * k - s.at.x, _a.z + z * k - s.at.z, g.place).clampLength(0, s.r - RIM);
    }
  }

  // ---- what next -----------------------------------------------------------------------------------------------------

  /** How many hops it is to him from each stool, over those that can be hopped on to. His is the nearest. */
  private survey(): void {
    const { f, far } = this, { stools, rider } = f.world; let near = Infinity, his = -1;
    for (const [i, s] of stools.entries()) if (f.holds(i) && flat(s.at, rider.at) < near) { near = flat(s.at, rider.at); his = i; }
    far.length = stools.length; far.fill(99); if (his < 0) return; far[his] = 0;
    for (let n = 0, more = true; more; n++) {
      more = false;
      for (const [i, a] of stools.entries()) if (far[i] === n) for (const [k, b] of stools.entries()) {
        if (far[k] > n + 1 && f.fit(k) && flat(a.at, b.at) < NEXT) { far[k] = n + 1; more = true; }
      }
    }
  }
  /** Nobody is gathering or lunging there. */
  private quiet(i: number): boolean { return !this.pool.some(o => (o.act === 'crouch' || o.act === 'lunge') && (o.stool === i || o.goal === i)); }

  private think(g: Grom, dt: number): void {
    const { f } = this, { rider, stools } = f.world, i = g.stool; g.wait -= dt;
    if (g.role === 'heir') { const { at } = stools[i]; if (g.wait <= 0 && g.place.length() > .1) { _spot.copy(at); this.leap(g, i); } else g.yaw = turnTo(g.yaw, 0, 6 * dt); return; }
    if (g.role === 'bolt') { if (g.wait <= 0) { if (i >= 0 || g.hops > 2) this.dive(g); else this.bolt(g, 1.9, .5, .4); } return; }
    if (i < 0) { this.ashore(g, dt); return; }
    // Its own stool is going under, or is about to be come down on.
    if (this.riding) { if (f.sinking(i) || this.leaving(i)) { this.dive(g); return; } } else if (!f.safe(i) && this.flee(g)) return;
    if (g.other) { this.teach(g, dt); return; }
    this.look(g, rider.at, dt);
    if (g.wait > 0 || !rider.alive) return;
    // He is down, or only just up: he is given room.
    if (rider.guarded) { if (flat(g.at, rider.at) < 2.6 && this.quiet(i)) this.giveRoom(g); return; }
    if (this.aim(g)) { this.turn = g.id; g.crouch(this.quick); return; }
    if (this.gap > 0 || !this.quiet(i)) return;
    if (!this.riding) { if (!this.approach(g)) g.wait = .15; return; }
    // (on its own stool it stands in the middle, so as to be in the way)
    const { at, r } = stools[i], x = (g.at.x - at.x) * .2, z = (g.at.z - at.z) * .2;
    if (g.place.length() > 1.1 && flat(at, rider.at) > r + 1 && this.free(i, x, z, g)) { _spot.set(at.x + x, at.y, at.z + z); this.leap(g, i); }
  }
  /** Its row takes this stool out of the picture, and under, in the time a dive wants. */
  private leaving(i: number): boolean { const { x } = this.f.world.stools[i].at, out = this.f.v[i].x * Math.sign(x); return out > .1 && (KING.race.awash - Math.abs(x)) / out < .4; }
  private look(g: Grom, at: THREE.Vector3, dt: number): void { if (flat(at, g.at) > .3) g.yaw = turnTo(g.yaw, Math.atan2(at.x - g.at.x, at.z - g.at.z), 9 * dt); }

  /** How far (x, z), from where it is, lies from the next `run` metres of its lunge. */
  private beside(o: Grom, x: number, z: number, run: number): number { const on = clamp(x * o.dirX + z * o.dirZ, 0, run); return Math.hypot(x - o.dirX * on, z - o.dirZ * on); }
  /** Whether there is room for one at (x, z) from the middle of a stool: none stands there, is on its way there, or is about to go through it. */
  private free(i: number, x: number, z: number, g: Grom): boolean {
    const { f } = this, { at } = f.world.stools[i]; f.place(i, x, z, _c);
    return this.pool.every(o => {
      if (o === g || !o.lives) return true;
      if ((o.act === 'crouch' || o.act === 'lunge') && this.beside(o, at.x + x - o.at.x, at.z + z - o.at.z, o.run - o.gone) < ROOM) return false;
      return !(o.act === 'hop' && o.goal === i && flat(o.spot, _c) < ROOM || o.stool === i && flat(o.place, _c) < ROOM);
    });
  }
  /** The best place on a stool for one that comes from `at`: near that, and not on him or anybody else. It is left in `_spot`; how far it is, or null. */
  private room(i: number, at: { x: number; z: number }, g: Grom, clear = CLEAR): number | null {
    const s = this.f.world.stools[i], { rider } = this.f.world; let best = Infinity, how: number | null = null;
    for (let k = 0; k < 25; k++) {
      const a = k * Math.PI / 6, r = k === 24 ? 0 : k < 12 ? s.r - .75 : s.r - 1.4, x = Math.sin(a) * r, z = Math.cos(a) * r;
      _a.set(s.at.x + x, s.at.y, s.at.z + z); const his = flat(_a, rider.at), d = flat(_a, at), cost = d + 2.5 * Math.max(0, 2 - his);
      if (his >= clear && cost < best && this.free(i, x, z, g)) { best = cost; how = d; _spot.copy(_a); }
    }
    return how;
  }

  /** Off to a stool, to the place in `_spot`: unless somebody is in the way up there. On its own stool it is a waddle. */
  private leap(g: Grom, i: number): boolean {
    const { f } = this, { at } = f.world.stools[i], { hop, waddle } = g.ways, short = i === g.stool, far = clamp(flat(_spot, g.at) / 1.4, 1, 1.9);
    const { goal, span } = g; g.end = 'stool'; g.goal = i; f.place(i, _spot.x - at.x, _spot.z - at.z, g.spot);
    g.span = short ? waddle * far : hop; g.lift = short ? .3 * far : HIGH + .5 * Math.max(0, at.y - g.at.y);
    // (looked at beforehand, a tenth of a second at a time)
    const clash = this.pool.some(o => {
      if (o === g || !o.lives) return false;
      for (let t = .1; t <= g.span; t += .1) if (g.ahead(t, f, _a).distanceTo(o.act === 'hop' ? o.ahead(t, f, _b) : o.at) < (o.act === 'hop' ? 1.05 : .85)) return true;
      return false;
    });
    if (clash) { g.goal = goal; g.span = span; return false; }
    g.hop('stool', i, g.spot.x, g.spot.z, g.lift, g.span); this.gap = .2; return true;
  }
  /** Down off a rim, or into the sand, and out of sight. */
  private dive(g: Grom): void {
    const i = g.stool; if (i < 0) { g.hop('under', -1, g.at.x + Math.sin(g.yaw) * 1.4, g.at.z + Math.cos(g.yaw) * 1.4, 1.2, .7); return; }
    const a = Math.atan2(g.place.x + .01, g.place.z), r = this.f.world.stools[i].r + 1.3; g.hop('under', i, Math.sin(a) * r, Math.cos(a) * r, 1, .7);
  }
  /** Away from him over the sand, round whatever stands there. */
  private bolt(g: Grom, step: number, lift: number, span: number): void {
    const { stools, rider } = this.f.world, away = Math.atan2(g.at.x - rider.at.x, g.at.z - rider.at.z);
    for (let k = 0; k < 12; k++) {
      const a = away + g.way * (k % 2 ? 1 : -1) * Math.ceil(k / 2) * .3; _a.set(g.at.x + Math.sin(a) * step, 0, g.at.z + Math.cos(a) * step);
      if (Math.abs(_a.x) < KING.bar.x - 1 && _a.z > KING.rock.z + KING.rock.r + .9 && _a.z < KING.bar.z - 1 && stools.every(s => s.state !== 'whole' || flat(s.at, _a) > s.r + .7)) break;
    }
    g.hop('sand', -1, _a.x, _a.z, lift, span);
  }

  /** The next stool on the way to him, and on to it. (To his own only while he is not busy with the king.) */
  private approach(g: Grom): boolean {
    const { f, far, pool } = this, { stools, rider, hold } = f.world, i = g.stool; let best = Infinity, to = -1;
    for (const [k, o] of stools.entries()) {
      if (k === i || far[k] >= far[i] || far[k] === 0 && hold || !f.fit(k) || flat(o.at, stools[i].at) >= NEXT || !this.quiet(k)) continue;
      const crowd = pool.filter(p => p !== g && p.lives && (p.act === 'hop' ? p.goal : p.stool) === k).length, cost = far[k] * 20 + flat(o.at, rider.at) + crowd * 5;
      if (crowd < CROWD && cost < best) { best = cost; to = k; }
    }
    if (to < 0) return false;
    const d = this.room(to, g.at, g); if (d !== null && d <= REACH) return this.leap(g, to);
    // (too far from where it stands: first over to the side of its own that is nearest)
    const { at } = stools[to]; return this.room(i, at, g, .9) !== null && flat(_spot, at) < flat(g.at, at) - .4 && this.leap(g, i);
  }
  /** Off a stool that is no place to be, to the nearest that is. */
  private flee(g: Grom): boolean {
    const { f } = this, { stools } = f.world; let best = NEXT + 4, to = -1;
    for (const [k, o] of stools.entries()) {
      const d = flat(o.at, g.at) + (this.quiet(k) ? 0 : 4);
      if (k !== g.stool && f.fit(k) && d < best && this.room(k, g.at, g, .9) !== null) { best = d; to = k; }
    }
    return to >= 0 && this.room(to, g.at, g, .9) !== null && this.leap(g, to);
  }
  /** Over to the far side of the stool, or on to another. */
  private giveRoom(g: Grom): void {
    const { f } = this, { stools, rider } = f.world, i = g.stool, { at } = stools[i], d = flat(g.at, rider.at), a = Math.atan2(at.x - rider.at.x, at.z - rider.at.z);
    if (this.room(i, { x: at.x + Math.sin(a) * 6, z: at.z + Math.cos(a) * 6 }, g) !== null && flat(_spot, rider.at) > d + .5) { this.leap(g, i); return; }
    if (this.riding || d > 1.9) return;
    for (const [k, o] of stools.entries()) {
      if (k === i || !f.fit(k) || !this.quiet(k) || flat(o.at, at) >= NEXT || flat(o.at, rider.at) < 5) continue;
      const far = this.room(k, g.at, g); if (far !== null && far < REACH + 1 && this.leap(g, k)) return;
    }
  }

  /** Whether it can get at him from where it stands; and the line it takes, if it can. */
  private aim(g: Grom): boolean {
    const { f, pool } = this, { rider, stools, hold } = f.world, i = g.stool, s = stools[i], reach = g.ways.lunge, d = flat(g.at, rider.at);
    if (hold || g.calm > 0 || d > reach + .5 || Math.abs(rider.at.y - g.at.y) > 2.3) return false;
    if (pool.some(o => o.act === 'crouch' || o.act === 'lunge' || o.act === 'hop' && (o.goal === i || o.stool === i))) return false;
    const yaw = d > .3 ? Math.atan2(rider.at.x - g.at.x, rider.at.z - g.at.z) : g.yaw; if (Math.abs(turnTo(0, yaw - g.yaw, 9)) > .3) return false;
    const x = g.dirX = Math.sin(yaw), z = g.dirZ = Math.cos(yaw);
    /** Where that way goes in over a circle round `at`, and out of it again. */
    const cross = (at: THREE.Vector3, r: number): [number, number] => {
      const ox = g.at.x - at.x, oz = g.at.z - at.z, on = -(ox * x + oz * z), half = Math.sqrt(Math.max(0, on * on - ox * ox - oz * oz + r * r));
      return [on - half, on + half];
    };
    const rim = cross(s.at, s.r - RIM)[1]; let run = Math.min(reach, rim), goal = -1, enter = 0;
    // Over the gap, if the next stool is where it would come down, and goes along with this one.
    if (reach > rim && !this.riding) {
      _b.set(g.at.x + x * reach, 0, g.at.z + z * reach);
      const k = stools.findIndex((o, n) => n !== i && f.fit(n) && flat(_b, o.at) < o.r - RIM - .05 && Math.abs(o.at.y - s.at.y) < .9 &&
        f.v[n].distanceTo(f.v[i]) < .6 && !pool.some(p => p.act === 'hop' && (p.goal === n || p.stool === n)));
      if (k >= 0) { run = reach; goal = k; enter = cross(stools[k].at, stools[k].r)[0]; }
    }
    if (run < .35 || d > run + .55) return false;
    for (const o of pool) {
      if (o === g || !o.lives || Math.abs(o.at.y - g.at.y) > 1.4) continue;
      const px = o.at.x - g.at.x, pz = o.at.z - g.at.z; if (this.beside(g, px, pz, run) > 1) continue;
      // (one who stands past him: it stops short of that one. One who stands before him: it waits)
      const on = px * x + pz * z; run = on - Math.sqrt(Math.max(0, 1.1 - (px * px + pz * pz - on * on)));
      if (goal >= 0 && run < enter + .4 || d > run + .4) return false;
    }
    g.run = run; g.goal = goal; g.leave = rim; g.enter = enter; return true;
  }

  /** On the sand: over to the nearest stool with small hops, and up it. */
  private ashore(g: Grom, dt: number): void {
    const { f } = this, { stools, rider, sand } = f.world, late = g.role === 'late'; if (sand === null && !late) { g.gulp(); return; }
    let to = -1, near = Infinity;
    for (const [k, s] of stools.entries()) { const d = flat(s.at, g.at) - s.r; if ((late ? f.holds(k) : f.fit(k)) && d < near) { near = d; to = k; } }
    if (to < 0) { this.look(g, rider.at, dt); return; }
    const s = stools[to], a = Math.atan2(g.at.x - s.at.x, g.at.z - s.at.z), left = near - .55, foot = s.r + .55; this.look(g, s.at, dt);
    if (g.wait > (late ? .1 : 0)) return;
    const beside = (by: number, lift: number, span: number): void => g.hop('sand', -1, s.at.x + Math.sin(a + by) * foot, s.at.z + Math.cos(a + by) * foot, lift, span);
    if (left > .1) { const step = Math.min(left, 1.3); g.hop('sand', -1, g.at.x - Math.sin(a) * step, g.at.z - Math.cos(a) * step, .4, g.ways.waddle); return; }
    // (too late: it jumps for the rim, now here, now there, and never gets it)
    if (late) { if (g.hops % 5 === 0) g.way = -g.way; if (g.hops % 3) beside(0, 1, .52); else beside(g.way * .32, .5, .52); return; }
    if (this.free(to, Math.sin(a) * (s.r - .8), Math.cos(a) * (s.r - .8), g)) g.climb(f, to, a, true); else beside(.5, .4, g.ways.waddle);
  }

  /** The lesson. The urchin waits; the grom looks at it, likes the look of it, and hops on. */
  private teach(g: Grom, dt: number): void {
    const other = g.other!; this.look(g, other.at, dt);
    if (other.other !== g || other.due < 0 && !other.lives || other.act === 'tossed' || !this.f.safe(g.stool)) {
      // (it has come to nothing: the one goes home, and the other goes to work)
      if (other.other === g) other.other = null; g.other = null; g.wait = .2; if (g.role === 'pupil') g.role = 'bolt'; return;
    }
    if (g.role === 'pupil' && other.act === 'idle' && other.stool === g.stool && g.wait < -.2) g.hop('head', g.stool, 0, 0, 1.1, .95);
  }

  // ---- the rider -----------------------------------------------------------------------------------------------------

  /** His step against all of them, once a step: the first he comes down on; those he spins; the one that lunges into him.
   * `before`: where his feet were a step ago. */
  contact(rider: EncounterRider, before: THREE.Vector3, world: GromWorld): void {
    if (!rider.alive) return; this.f.world = world;
    const { pool, f } = this, p = rider.position, strikes = rider.spinning || rider.sliding; let under: Grom | null = null;
    for (const g of pool) {
      const spines = g.kind === 'urchin'; if (rider.holding || !this.open(g) || g.act === 'climb' && g.t < g.span * .7 || spines && strikes) continue;
      if (crossesMovingTop(g.box, g.was, before, p, spines ? SPINES : SOLE, spines ? .05 : DEPTH) && (!under || g.box.max.y > under.box.max.y)) under = g;
    }
    if (under?.kind === 'grom') { f.tell('gromFlat', under.at, 1); under.flatten(f); rider.stomped(); rider.takedown(true); return; }
    if (under) {
      // Spines. (One that is hardly up, or a man who has only just been hurt: he is off it again with a fright.)
      if (under.act !== 'climb' && under.calm <= 0 && !rider.guarded) { rider.kill('contact', _a.copy(under.at).setY(under.at.y + .8)); return; }
      rider.bounce(14);
    }
    if (strikes) for (const g of pool) if (this.open(g) && flat(g.at, p) - GROM_HALF < SPIN && g.at.y < p.y + 1.9 && g.box.max.y > p.y - .3) this.spin(g, rider);
    if (rider.guarded) return;
    enemyHurtBox(_hurt, _hull.setFromCenterAndSize(_a.copy(p).setY(p.y + HULL.y / 2), HULL));
    for (const g of pool) {
      if (g.act !== 'lunge' || g.at.y + .95 < _hurt.min.y || g.at.y + .05 > _hurt.max.y) continue;
      if (flat(_hurt.clampPoint(g.at, _b), g.at) < BITE) { rider.kill('contact', _a.copy(g.at).setY(g.at.y + .5)); return; }
    }
  }
  /** One that he can do something to: there, in sight, and not done for. */
  private open(g: Grom): boolean { return g.lives && g.role !== 'heir' && g.at.y > this.f.floor - .5; }

  /** Up and away over the sea, past the end of the bar, and past the rock the king sits on. */
  private spin(g: Grom, rider: EncounterRider): void {
    const { at } = g, p = rider.position, { rock, bar } = KING, side = at.x > -.01 ? 1 : -1;
    let a = (flat(at, p) > .1 ? Math.atan2(at.x - p.x, at.z - p.z) : g.yaw + Math.PI) + (this.roll() - .5) * .24;
    for (let k = 0; k < 12; k++) {
      const dx = rock.x - at.x, dz = rock.z - at.z, on = Math.max(0, dx * Math.sin(a) + dz * Math.cos(a));
      if (Math.hypot(dx - Math.sin(a) * on, dz - Math.cos(a) * on) > rock.r + 1.4) break;
      a -= side * .15;
    }
    const x = Math.sin(a), z = Math.cos(a);
    const edge = Math.min((bar.x + 1.5 - at.x * Math.sign(x)) / Math.max(.01, Math.abs(x)), (bar.z + 2 - at.z * Math.sign(z)) / Math.max(.01, Math.abs(z)));
    const up = 12 + this.roll(), falls = (up + Math.sqrt(up * up + 60 * Math.max(0, at.y - this.f.world.sea))) / 30, v = clamp(edge / falls, 14, 24);
    this.f.tell('gromSpun', at, 1); rider.takedown(false); g.fling('spun', x * v, up, z * v);
  }

  get diagnostics(): { id: number; kind: GromKind; act: string; role: string; stool: number; at: number[] }[] {
    return this.pool.filter(g => g.act !== 'off' || g.due >= 0).map(g => ({ id: g.id, kind: g.kind, act: g.act, role: g.role, stool: g.stool, at: g.at.toArray().map(v => +v.toFixed(2)) }));
  }
}
