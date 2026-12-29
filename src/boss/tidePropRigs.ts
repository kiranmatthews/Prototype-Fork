import * as THREE from 'three';
import { KING } from '../levels/king-tide';
import { BoneSet, Joints, Spring, type V3 } from './tideBones';
import { ease, rigPlan, type Colour, type RigSpec, type SkinBuilder } from './tideProxy';
import { SkinSlot } from './tideSkin';
import type { NutState, StoolState } from './tideTypes';

// WHAT GOES TO PIECES: the logs he comes down on, the three of his throne, and his coconuts. Each is a rig of closed pieces that
// lie together as one thing for as long as it is whole. Every piece is a leaf, so that all of them give together when something
// lands on it; and each flies by itself once it does not hold.
//
// A log hangs from the middle of its top. Whatever is done to it, that is where it is stood on: it gives downward only.

const { stool: LOG, throne: THRONE } = KING;
const TAU = Math.PI * 2;
export type Dice = () => number;
/** A small seeded generator. */
export function dice(seed: number): Dice { let n = Math.imul(seed | 0, 0x9e3779b1) | 1; return () => { n ^= n << 13; n ^= n >>> 17; n ^= n << 5; return (n >>> 0) / 4294967296; }; }

/** A face of something: a net of points, shaded round over itself, with a hard edge to whatever it meets. */
export function net(n: number, m: number, at: (i: number, j: number, out: THREE.Vector3) => void): THREE.BufferGeometry {
  const P = new Float32Array((n + 1) * (m + 1) * 3), F: number[] = [];
  for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { at(i, j, _v); _v.toArray(P, (i * (m + 1) + j) * 3); }
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + 1, c = a + m + 1, d = c + 1; F.push(a, c, b, b, c, d); }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(F); g.computeVertexNormals(); return g;
}

// ---- a log

/** Where it will come apart (degrees round it). */
const SPLITS = [0, 54, 121, 173, 239, 304];
const cut = (i: number): number => (SPLITS[i % 6] + (i >= 6 ? 360 : 0)) * Math.PI / 180;
/** The ropes round it: how far under the rim. The water swallows them one after the other as it goes down. */
const ROPES = [.45, .95], ROPE_R = .085;
/** Each piece goes this far into the next (rad), or daylight would show between them. */
const LAP = .004;
/** The faces inside keep this far under the bark, and this far under the top (m): seen edge on, from above, they would show through it as a dotted
 * line, and in the sun's shadow map as another. */
const INSET = .35, UNDER = .5;
/** Its edges are worn round by this much. */
const WORN = .075;
const TOP = new THREE.Color('#cdc5b6'), RING = new THREE.Color('#a89d8a'), HEART = new THREE.Color('#8d7f69'), BARK = new THREE.Color('#a39c90'), GROOVE = new THREE.Color('#85796a'), WET = new THREE.Color('#5d6157'), FRESH = new THREE.Color('#d9ceb4'), ROPE = '#453e35';
/** Years. */
const YEARS = [.32, .78, 1.22, 1.66, 2.02];

const logJoints = (r: number, tall: number) => {
  const j = new Joints().root('stool_root', .3);
  for (let i = 0; i < 6; i++) { const a = (cut(i) + cut(i + 1)) / 2, out: V3 = [Math.sin(a), 0, Math.cos(a)]; j.vol(`chunk_0${i + 1}`, 'stool_root', [out[0] * r * .6, -tall / 2, out[2] * r * .6], .4, [0, 1, 0], out); }
  return j.table;
};
function logProxy(r: number, tall: number, seed: number): (b: SkinBuilder) => void {
  return b => {
    const roll = dice(seed), bumps = Array.from({ length: 7 }, (_, k) => [3 + k * 2, roll() * TAU, .034 / (1 + k * .55)] as const);
    const rough = (a: number): number => bumps.reduce((s, [n, at, k]) => s + k * Math.sin(n * a + at), 0), wobble = (a: number): number => 1 + .035 * Math.sin(2 * a + 1.1) + .02 * Math.sin(3 * a + 4);
    const last = r - WORN, rings: number[] = [0]; for (const y of YEARS) if (y < last - .1) rings.push(y - .05, y, y + .05); rings.push(last);
    const grain: Colour = (p, out) => {
      const d = Math.hypot(p.x, p.z), a = Math.atan2(p.x, p.z), own = d / wobble(a); let k = 0; for (const y of YEARS) k = Math.max(k, 1 - Math.abs(own - y) / .048);
      out.copy(TOP).lerp(HEART, .5 * ease(.34, .1, d)).lerp(RING, .8 * Math.max(0, k)).lerp(BARK, ease(last - .06, last, d) * .6);
    };
    const bark: Colour = (p, out) => { const a = Math.atan2(p.x, p.z), k = Math.hypot(p.x, p.z) - r; out.copy(BARK).lerp(GROOVE, ease(.02, -.035, k) * .9).lerp(TOP, .3 * ease(-WORN * 2, 0, p.y)).lerp(WET, tall > 3 ? ease(-LOG.out + .02 + .06 * Math.sin(a * 5), -LOG.out - .1, p.y) : 0); };
    const split: Colour = (p, out) => { out.copy(FRESH).lerp(RING, .35 + .35 * Math.sin(p.y * 9 + Math.hypot(p.x, p.z) * 5)).lerp(WET, .4 * ease(-LOG.out, -LOG.out - .5, p.y)); };
    const lower = tall > 3 ? [WORN, .3, .7, 1.2, 1.55, 1.7, 2.4, tall - WORN] : [WORN, .3, .7, 1.2, tall - WORN];
    for (let i = 0; i < 6; i++) {
      const from = cut(i), to = cut(i + 1), n = Math.max(4, Math.round((to - from) / TAU * 44)), leaf = `chunk_0${i + 1}`, a = (k: number): number => from - LAP + (to - from + LAP * 2) * k / n;
      const wall = (k: number, y: number): number => r + rough(a(k)) * ease(WORN, .5, y);
      const put = (out: THREE.Vector3, k: number, d: number, y: number): void => { out.set(Math.sin(a(k)) * d, -y, Math.cos(a(k)) * d); };
      b.solid('top', net(rings.length - 1, n, (g, k, out) => { const d = rings[g]; put(out, k, d >= last || d === 0 ? d : Math.min(last - .02, d * wobble(a(k))), 0); }), grain, leaf);
      b.solid('edge', net(2, n, (g, k, out) => { const t = g / 2 * Math.PI / 2; put(out, k, last + WORN * Math.sin(t), WORN * (1 - Math.cos(t))); }), bark, leaf);
      b.solid('bark', net(lower.length - 1, n, (g, k, out) => { put(out, k, wall(k, lower[g]), lower[g]); }), bark, leaf);
      b.solid('foot', net(2, n, (g, k, out) => { put(out, k, g === 0 ? wall(k, tall) : g === 1 ? last : 0, g === 0 ? tall - WORN : tall); }), bark, leaf);
      for (const end of [0, 1]) { // (the two faces nobody sees till it breaks)
        const k = end * n, ys = [UNDER, ...lower.filter(y => y > UNDER && y < tall - INSET), tall - INSET];
        b.solid('split', net(ys.length - 1, 1, (g, m, out) => { put(out, k, (end ? 1 - m : m) * (wall(k, ys[g]) - INSET), ys[g]); }), split, leaf);
      }
      for (const y of ROPES) b.tube('rope', Array.from({ length: 5 }, (_, k): V3 => { const t = from + (to - from) * k / 4; return [Math.sin(t) * (r + .035), -y, Math.cos(t) * (r + .035)]; }), ROPE_R, ROPE, leaf, { segs: 6, steps: Math.max(4, Math.round(n * .8)), caps: 'flat' });
    }
  };
}
export const STOOL_RIG: RigSpec = { id: 'stool', name: 'Stool', joints: logJoints(LOG.r, LOG.tall), proxy: logProxy(LOG.r, LOG.tall, 11) };
export const THRONE_RIG: RigSpec = { id: 'throne_log', name: 'A log of his throne', joints: logJoints(THRONE.r, THRONE.tall), proxy: logProxy(THRONE.r, THRONE.tall, 29) };

// ---- a coconut

export const NUT_R = .5;
const HUSK = new THREE.Color('#7b6a5b'), HAIR = new THREE.Color('#a39482'), MEAT = '#f3efe4', NUT_UP = 5;
const nutJoints = () => { const j = new Joints().root('nut_root', .2); for (let i = 0; i < 4; i++) { const a = (i + .5) / 4 * TAU, d: V3 = [Math.sin(a), 0, Math.cos(a)]; j.vol(`shell_0${i + 1}`, 'nut_root', [d[0] * .2, 0, d[2] * .2], .2, [0, 1, 0], d); } return j.table; };
function nutProxy(b: SkinBuilder): void {
  // Four quarters of a shell, thick and white inside; a tuft at one end of it.
  const hair: Colour = (p, out) => { out.copy(HUSK).lerp(HAIR, .5 + .5 * Math.sin(Math.atan2(p.x, p.z) * 11 + p.y * 3)); };
  for (let i = 0; i < 4; i++) {
    const n = 6, m = 5, from = i / 4 * TAU - LAP * 3, a = (k: number): number => from + k / m * (TAU / 4 + LAP * 6), leaf = `shell_0${i + 1}`, up = (g: number): number => Math.PI * g / n;
    const at = (out: THREE.Vector3, g: number, k: number, r: number): void => { const t = up(g), s = Math.sin(t) * r * (1 - .05 * Math.cos(t)); out.set(Math.sin(a(k)) * s, Math.cos(t) * r * 1.06, Math.cos(a(k)) * s); };
    b.solid('husk', net(n, m, (g, k, out) => at(out, g, k, NUT_R)), hair, leaf); b.solid('meat', net(n, m, (g, k, out) => at(out, g, m - k, NUT_R * .78)), MEAT, leaf);
    for (const end of [0, 1]) b.solid('edge', net(n, 1, (g, k, out) => at(out, g, end * m, NUT_R * (k !== end ? 1 : .78))), MEAT, leaf);
  }
  for (let i = 0; i < NUT_UP; i++) { const t = i / NUT_UP * TAU; b.tube('tuft', [[Math.sin(t) * .06, NUT_R, Math.cos(t) * .06], [Math.sin(t) * .13, NUT_R + .13, Math.cos(t) * .13]], [[0, .035], [1, .006]], '#8b7b68', `shell_0${Math.floor(t / TAU * 4) % 4 + 1}`, { segs: 4 }); }
}
export const NUT_RIG: RigSpec = { id: 'coconut', name: 'Coconut', joints: nutJoints(), proxy: nutProxy };

// ---- the two of them, moving

/** A piece on its own: where it is and how it turns. */
interface Piece { readonly id: string; readonly home: THREE.Vector3; readonly at: THREE.Vector3; readonly way: THREE.Quaternion; readonly v: THREE.Vector3; readonly spin: THREE.Vector3; swims: boolean; readonly out: THREE.Vector3 }

/** A thing of pieces: whole, lying together; or each by itself. */
class Pieces {
  readonly set: BoneSet; readonly slot: SkinSlot; readonly pieces: readonly Piece[];
  constructor(spec: RigSpec) {
    this.set = new BoneSet(rigPlan(spec)); this.slot = new SkinSlot(spec, this.set); this.set.object.visible = false;
    this.pieces = spec.joints.filter(j => j.kind === 'vol').map(j => { const home = new THREE.Vector3(...j.head); return { id: j.id, home, at: new THREE.Vector3(), way: new THREE.Quaternion(), v: new THREE.Vector3(), spin: new THREE.Vector3(), swims: false, out: home.clone().setY(0).normalize() }; });
  }
  get shown(): boolean { return this.set.object.visible; } set shown(on: boolean) { this.set.object.visible = on; }
  /** As one: here, lying so, `flat` flatter than it was made and as much wider, its pieces `open` metres apart. */
  whole(at: THREE.Vector3, way: THREE.Quaternion, root: string, flat: number, open: number, roll: Dice | null = null): void {
    const { set } = this, tall = 1 - flat, wide = 1 / Math.sqrt(tall); set.begin(); set.place(root, at, way);
    for (const p of this.pieces) { p.at.copy(p.home).multiply(_c.set(wide, tall, wide)).addScaledVector(p.out, open * (roll ? .55 + .9 * roll() : 1)); p.at.applyQuaternion(way).add(at); p.way.copy(way); this.lay(p, wide, tall); }
    set.commit();
  }
  private lay(p: Piece, wide = 1, tall = 1): void { const { set } = this; set.place(p.id, p.at, _q.copy(p.way).multiply(set.plan.turned[set.id(p.id)])); set.swell(p.id, wide, tall, wide); }
  /** They fly by themselves, `fall` m/s² of weight on each; over water they float for a while, and what is left of them goes under. */
  fly(dt: number, root: string, at: THREE.Vector3, fall: number, sea: number, sinks: number): boolean {
    const { set } = this; set.begin(); set.place(root, at); let seen = false;
    for (const p of this.pieces) {
      const deep = sea - p.at.y;
      if (deep > -.2 && p.v.y < 0 || p.swims) {
        if (!p.swims) { p.swims = true; p.v.multiplyScalar(.42); p.spin.multiplyScalar(.5); }
        // Lies down on the water, bobs, and is swallowed.
        const to = sea - .7 - 5 * ease(0, 1.6, sinks); p.v.y += ((to - p.at.y) * 26 - p.v.y * 4.4) * dt; p.v.x *= Math.exp(-1.5 * dt); p.v.z *= Math.exp(-1.5 * dt); p.spin.multiplyScalar(Math.exp(-2.4 * dt));
        _u.set(0, 1, 0).applyQuaternion(p.way); _w.copy(_u).setY(_u.y * .12); if (_w.lengthSq() > .01) p.way.premultiply(_q.identity().slerp(_r.setFromUnitVectors(_u, _w.normalize()), Math.min(1, 2.6 * dt)));
      } else p.v.y -= fall * dt;
      p.at.addScaledVector(p.v, dt); const turns = p.spin.length() * dt; if (turns > 1e-6) p.way.premultiply(_q.setFromAxisAngle(_u.copy(p.spin).normalize(), turns)).normalize();
      if (p.at.y > sea - 3.4) seen = true; this.lay(p);
    }
    set.commit(); return seen;
  }
  dispose(): void { this.slot.dispose(); this.set.dispose(); }
}

/** One log. */
export class LogBody {
  readonly thing: Pieces; private readonly give = new Spring(); private readonly roll: Dice;
  private readonly was = new THREE.Vector3(); private readonly v = new THREE.Vector3(); private state: StoolState['state'] | null = null; private own = 0; private spin = 0; private over = false;
  constructor(readonly id: number, kind: StoolState['kind']) { this.thing = new Pieces(kind === 'log' ? STOOL_RIG : THRONE_RIG); this.roll = dice(id * 7 + 5); }
  forget(): void { this.state = null; }

  step(dt: number, s: StoolState, sea: number): void {
    const { thing, give } = this, cut = this.state === null, fresh = this.state !== s.state, before = this.state; this.state = s.state;
    if (fresh) { this.over = cut && s.state === 'broken'; if (s.state === 'flying') this.spin = 13; if (s.state === 'whole') this.own = 0; }
    if (s.state === 'away' || this.over) { thing.shown = false; this.was.copy(s.at); this.v.set(0, 0, 0); return; }
    const leapt = cut || !thing.shown || this.was.distanceToSquared(s.at) > 6; thing.shown = true;
    if (s.state === 'broken') {
      if (fresh) this.burst(s);
      if (!thing.fly(dt, 'stool_root', s.at, 21, Math.max(sea, -.4), s.t - 1.2) || s.t > 6) { this.over = true; thing.shown = false; }
      if (leapt) thing.set.snap(); this.was.copy(s.at); return;
    }
    if (leapt) { this.v.set(0, 0, 0); give.set(0); } else if (dt > 1e-4) {
      // What hits it, from above or from below, is seen in it: it gives, and comes back.
      _v.subVectors(s.at, this.was).divideScalar(dt); const jolt = Math.abs(_v.y - this.v.y); if (jolt > 2.2) give.kick(Math.min(16, jolt) * .11); this.v.copy(_v);
    }
    this.was.copy(s.at); if (s.state === 'flying') { this.own += this.spin * dt * (s.id % 2 ? 1 : -1); this.spin *= Math.exp(-.9 * dt); }
    give.step(0, 5.2, .26, dt); poise(s, _way); if (this.own) _way.multiply(_q.setFromAxisAngle(UP, this.own));
    const crack = s.cracked > 0 ? .02 + .07 * s.cracked : 0;
    thing.whole(s.at, _way, 'stool_root', THREE.MathUtils.clamp(give.x, -.05, .07), crack, crack ? dice(s.id + 3) : null);
    if (leapt || before === 'broken') thing.set.snap();
  }
  /** Apart: outward and up, end over end, from exactly where they lay. */
  private burst(s: StoolState): void {
    poise(s, _way); this.thing.whole(s.at, _way, 'stool_root', 0, .09, dice(s.id + 3));
    for (const p of this.thing.pieces) { const { roll } = this; p.swims = false; _u.copy(p.out).applyQuaternion(_way); p.v.copy(_u).multiplyScalar(2.3 + 1.5 * roll()).setY(3.4 + 4.2 * roll()); p.spin.crossVectors(UP, _u).multiplyScalar(1.6 + 2.2 * roll()).addScaledVector(UP, (roll() - .5) * 2); }
  }
  present(alpha: number): void { if (this.thing.shown) this.thing.set.present(alpha); }
  dispose(): void { this.thing.dispose(); }
}
/** How a log lies: turned about its own length, and that leant. */
export function poise(s: StoolState, out: THREE.Quaternion): THREE.Quaternion { return out.setFromEuler(_e.set(s.tiltX, 0, s.tiltZ)).multiply(_q.setFromAxisAngle(UP, s.turn)); }

/** One coconut. */
export class NutBody {
  readonly thing = new Pieces(NUT_RIG); private state: NutState['state'] = 'off'; private readonly give = new Spring(); private readonly from = new THREE.Vector3(); private readonly roll: Dice;
  constructor(id: number) { this.roll = dice(id * 13 + 41); }
  forget(): void { this.state = 'off'; this.thing.shown = false; }

  step(dt: number, n: NutState, sea: number): void {
    const { thing, give } = this, fresh = n.state !== this.state, was = this.state; this.state = n.state;
    if (n.state === 'off') { thing.shown = false; return; }
    if (n.state === 'burst') {
      if (fresh) for (const p of thing.pieces) { const { roll } = this; p.swims = false; _u.copy(p.at).sub(n.at).setY(0); if (_u.lengthSq() < 1e-4) _u.copy(p.out); _u.normalize(); p.v.copy(_u).multiplyScalar(4.5 + 2.5 * roll()).setY(4.5 + 3 * roll()); p.spin.set(roll() - .5, roll() - .5, roll() - .5).multiplyScalar(26); }
      thing.shown = thing.fly(dt, 'nut_root', n.at, 24, Math.max(sea, n.at.y - .1), n.t * 3 - .6) && n.t < .75; return;
    }
    thing.shown = true; if (fresh) { if (n.state === 'air') { this.from.copy(n.at); give.kick(-3); } else give.kick(4); }
    // It rolls the way it goes; and comes down on its shell, not on its middle.
    _u.set(n.to.x - this.from.x, 0, n.to.z - this.from.z); if (n.state !== 'air' || _u.lengthSq() < .01) _u.set(0, 0, 1); _w.crossVectors(UP, _u.normalize());
    give.step(0, 6, .3, dt); _v.copy(n.at).setY(n.at.y + (n.state === 'air' ? NUT_R * Math.min(1, n.t) : 0));
    thing.whole(_v, _q2.setFromAxisAngle(_w, n.spin).multiply(_r.setFromAxisAngle(FRONT, .5)), 'nut_root', THREE.MathUtils.clamp(give.x, -.12, .16), 0);
    if (was === 'off' || was === 'burst') thing.set.snap();
  }
  present(alpha: number): void { if (this.thing.shown) this.thing.set.present(alpha); }
  dispose(): void { this.thing.dispose(); }
}

const UP = new THREE.Vector3(0, 1, 0), FRONT = new THREE.Vector3(0, 0, 1);
const _v = new THREE.Vector3(), _c = new THREE.Vector3(), _u = new THREE.Vector3(), _w = new THREE.Vector3(), _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _r = new THREE.Quaternion(), _way = new THREE.Quaternion(), _e = new THREE.Euler();
