import * as THREE from 'three';
import type {Level} from './level';
import type {Rail} from './rails';
import {PARK_SCALE} from './shopifySkate/riderScale';
import type {ShopifyConveyor, ShopifyParkVisual} from './shopifyParkVisual';

// What of the archived Shopify skate build's beach moves under its own simulation, run here in the level's own fixed
// steps (ShopifyParkLevel.update, from Level.update) so that a replay runs it again exactly:
//  - its twelve rope lines (eleven of bunting, one power line): each a damped swing across itself (the archive's
//    rope), sagging as it was strung, kicked across as a rider lands on it and back as he pops off; sparkless rope
//    rails of the level's (Level.isRopeRail);
//  - its two conveyors: a belt carries whoever stands on it along (the level's moving platforms: Level.movers), and
//    their cardboard boxes ride round on them, out of one hallway and into the other; the first belt's boxes are
//    solid and carry a rider too, the second's he passes through, as in the archive;
//  - its soccer ball, knocked about by a rider and put back on its spot when it goes into the sea.
// What it draws for the eye (the ropes, their pennants in the wind, the power line's arcs) is placed by the time the
// frame is drawn at, and nothing of that reaches the simulation. Everything here is in the level's metres, PARK_SCALE
// times the archive's own: its lengths, speeds and reaches are scaled by it, its times are not.

const K = PARK_SCALE;
const UP = new THREE.Vector3(0, 1, 0);
const TAU = Math.PI * 2;
const clamp = THREE.MathUtils.clamp;
const shape = (t: number) => 4 * t * (1 - t);
/** A colour as the archive gives one, in the working (linear) space. */
const linear = (hex: string) => new THREE.Color(hex);

// ---- rope lines (the archive's rope) -----------------------------------------------------------------------------
const ROPE_OMEGA = TAU, ROPE_DAMPING = .05, ROPE_REACH = .64 * K;
/** The rope's radius as drawn, and the pennants' width, drop, spacing and rounded tip (the archive's). */
const ROPE_RADIUS = .02 * K, PENNANT_WIDTH = .33 * K, PENNANT_DROP = .45 * K, PENNANT_SPACING = .48 * K, PENNANT_TIP = .06 * K;
/** The pennants' colours, in the order they hang (the archive's BFCM pairs). */
const PENNANTS = ['#076C01', '#FB6B58', '#003E2D', '#CAE5D7', '#2B0037', '#C288F7', '#F55706', '#DCCBF5', '#4F6BE0', '#F4E9C2'];
/** A bunting line's tan rope (its twist a little darker), and the power line's dark cable with its light strands. */
const ROPE_COLOURS = {bunting: linear('#e6d3ad').multiplyScalar(.9), powerline: linear('#3d4658').lerp(linear('#bebbb5'), .15)};
const ROPE_SEGMENTS = 48;

class Rope {
  u = 0; uDot = 0; uPrev = 0;
  readonly a: THREE.Vector3; readonly b: THREE.Vector3;
  readonly dir = new THREE.Vector3(); readonly across = new THREE.Vector3();
  readonly span: number; readonly sag: number; readonly length: number;
  readonly kind: 'bunting' | 'powerline';
  /** Where along it each of its rail's points lies, and what of each its swing does not account for. */
  private readonly ts: number[] = []; private readonly rest: THREE.Vector3[] = [];

  constructor(readonly rail: Rail, readonly name: string) {
    const points = rail.points, n = points.length;
    this.a = points[0].clone(); this.b = points[n - 1].clone();
    this.dir.subVectors(this.b, this.a).setY(0);
    this.span = Math.max(1e-6, this.dir.length()); this.dir.divideScalar(this.span);
    this.across.set(this.dir.z, 0, -this.dir.x);
    for (let i = 0; i < n; i++) this.ts.push(i === 0 ? 0 : i === n - 1 ? 1 : this.paramOf(points[i]));
    // (how far below its chord it hangs at its middle, as strung)
    let sum = 0, weight = 0;
    for (let i = 1; i < n - 1; i++) {
      const t = this.ts[i], s = shape(t);
      sum += (this.a.y + (this.b.y - this.a.y) * t - points[i].y) * s; weight += s * s;
    }
    this.sag = weight > 1e-9 ? Math.max(0, sum / weight) : 0;
    let length = 0;
    for (let i = 0; i < n; i++) {
      this.rest.push(points[i].clone().sub(this.pointAt(this.ts[i], 0, new THREE.Vector3())));
      if (i) length += points[i].distanceTo(points[i - 1]);
    }
    this.length = length;
    this.kind = /powerline/i.test(name) ? 'powerline' : 'bunting';
  }
  pointAt(t: number, u: number, out: THREE.Vector3): THREE.Vector3 {
    out.lerpVectors(this.a, this.b, t);
    const s = shape(t);
    out.x += this.across.x * u * s; out.z += this.across.z * u * s; out.y -= this.sag * s;
    return out;
  }
  paramOf(p: THREE.Vector3): number {
    return clamp(((p.x - this.a.x) * this.dir.x + (p.z - this.a.z) * this.dir.z) / this.span, 0, 1);
  }
  private capped(e: number): number {
    const room = Math.max(0, ROPE_REACH * ROPE_REACH - this.u * this.u), most = Math.max(ROPE_OMEGA * Math.sqrt(room), Math.abs(this.uDot));
    return clamp(e, -most, most);
  }
  /** A push across it, at `p`, by something moving at `v`. */
  kick(v: THREE.Vector3, p: THREE.Vector3): void {
    this.uDot = this.capped(this.uDot + 2 * (v.x * this.across.x + v.z * this.across.z) * shape(this.paramOf(p)));
  }
  /** A rider lands on it: it gives the way he crossed it, else away from the side he came from, two metres a second
   * at least (the archive's, in its metres). */
  catchKick(v: THREE.Vector3, beside: number, p: THREE.Vector3): void {
    const crossing = v.x * this.across.x + v.z * this.across.z;
    let way = -1;
    if (Math.abs(crossing) >= .5 * K) way = Math.sign(crossing);
    else if (Math.abs(beside) >= .05 * K) way = -Math.sign(beside);
    this.kick(KICK.copy(this.across).multiplyScalar(way * Math.max(2 * K, Math.abs(crossing))), p);
  }
  /** A rider pops off it: it springs back from him. */
  popKick(v: THREE.Vector3, p: THREE.Vector3): void { this.kick(KICK.copy(v).negate(), p); }
  step(dt: number): void {
    this.uPrev = this.u;
    this.uDot += (-ROPE_OMEGA * ROPE_OMEGA * this.u - 2 * ROPE_DAMPING * ROPE_OMEGA * this.uDot) * dt;
    this.u += this.uDot * dt;
    if (Math.abs(this.u) < 1e-5 && Math.abs(this.uDot) < 1e-5) this.u = this.uDot = 0;
    if (this.u === this.uPrev) return;
    // The grind line is the rope where it hangs now.
    const points = this.rail.points;
    for (let i = 0; i < points.length; i++) this.pointAt(this.ts[i], this.u, points[i]).add(this.rest[i]);
    this.rail.rebake();
  }
}
const KICK = new THREE.Vector3();

// ---- conveyors (the archive's belt path and boxes) ----------------------------------------------------------------
interface Frame { p: THREE.Vector3; t: THREE.Vector3; u: THREE.Vector3; a: THREE.Vector3 }
const frame = (): Frame => ({p: new THREE.Vector3(), t: new THREE.Vector3(), u: new THREE.Vector3(), a: new THREE.Vector3()});

/** A belt's middle line: where along it a length lands, which way it runs and which way is up there. */
class BeltPath {
  readonly p: THREE.Vector3[] = []; readonly t: THREE.Vector3[] = []; readonly u: THREE.Vector3[] = [];
  readonly s: Float64Array; readonly length: number; readonly speed: number;
  constructor(conveyor: ShopifyConveyor) {
    const n = conveyor.points.length;
    for (let i = 0; i < n; i++) { this.p.push(conveyor.points[i].clone().multiplyScalar(K)); this.u.push((conveyor.ups[i] ?? UP).clone()); }
    this.s = new Float64Array(n);
    for (let i = 1; i < n; i++) this.s[i] = this.s[i - 1] + this.p[i].distanceTo(this.p[i - 1]);
    this.length = this.s[n - 1];
    this.speed = conveyor.speed * K;
    for (let i = 0; i < n; i++) this.t.push(new THREE.Vector3().subVectors(this.p[Math.min(n - 1, i + 1)], this.p[Math.max(0, i - 1)]).normalize());
  }
  private segment(e: number): {k: number; f: number} {
    const s = this.s;
    let lo = 0, hi = s.length - 2;
    while (lo < hi) { const mid = (lo + hi + 1) >> 1; if (s[mid] <= e) lo = mid; else hi = mid - 1; }
    const span = s[lo + 1] - s[lo];
    return {k: lo, f: span > 0 ? (e - s[lo]) / span : 0};
  }
  frame(e: number, out: Frame): Frame {
    const n = this.p.length;
    if (e <= 0 || e >= this.length) {
      const end = e <= 0 ? 0 : n - 1;
      out.t.copy(this.t[end]); out.p.copy(this.p[end]).addScaledVector(out.t, e <= 0 ? e : e - this.length); out.u.copy(this.u[end]);
    } else {
      const {k, f} = this.segment(e);
      out.p.lerpVectors(this.p[k], this.p[k + 1], f);
      out.t.lerpVectors(this.t[k], this.t[k + 1], f).normalize();
      out.u.lerpVectors(this.u[k], this.u[k + 1], f);
    }
    out.u.addScaledVector(out.t, -out.u.dot(out.t)).normalize();
    out.a.crossVectors(out.u, out.t);
    return out;
  }
  /** How far along it lies the point of it nearest `e`. */
  nearest(e: THREE.Vector3): number {
    let best = Infinity, at = 0;
    const p = this.p;
    for (let i = 0; i + 1 < p.length; i++) {
      const a = p[i], b = p[i + 1], sx = b.x - a.x, sy = b.y - a.y, sz = b.z - a.z, ss = sx * sx + sy * sy + sz * sz;
      const dx = e.x - a.x, dy = e.y - a.y, dz = e.z - a.z, m = ss > 0 ? clamp((dx * sx + dy * sy + dz * sz) / ss, 0, 1) : 0;
      const hx = dx - sx * m, hy = dy - sy * m, hz = dz - sz * m, d = hx * hx + hy * hy + hz * hz;
      if (d < best) { best = d; at = this.s[i] + m * (this.s[i + 1] - this.s[i]); }
    }
    return at;
  }
}

/** The archive's ease a box grows in by as it comes out of its hallway: overshooting, and settling (an elastic). */
const elastic = (x: number) => x <= 0 ? 0 : x >= 1 ? 1 : 2 ** (-10 * x) * Math.sin((x * 10 - .75) * (TAU / 3)) + 1;
const GROW_TIME = 1.4;

interface MoverEntry {
  mesh: THREE.Mesh; base: THREE.Vector3; axisV: THREE.Vector3; amp: number; speed: number; phase: number;
  lastDelta: THREE.Vector3; carry?: THREE.Matrix4;
}
interface Belt { path: BeltPath; parts: {mesh: THREE.Mesh; rest: THREE.Vector3; mover: MoverEntry}[] }
interface Box {
  def: ShopifyConveyor['boxes'][number]; path: BeltPath; index: number; size: THREE.Vector3; half: number;
  at: {s: number; grow: number}; frame: Frame; x: THREE.Vector3; z: THREE.Vector3; foot: THREE.Vector3; pivot: THREE.Vector3;
  /** Where its end hallway's wall stands (level metres), if it has one: it is let go of before it goes in. */
  hallway: {s: number; normal: THREE.Vector3; d: number} | null;
  collider: THREE.Mesh | null; mover: MoverEntry | null; enabled: boolean; before: number;
}

// ---- the ball ----------------------------------------------------------------------------------------------------
const BALL_RADIUS = .5 * K, BALL_GRAVITY = 9.81 * K;
/** The archive's ball meets the park's colliders, which give no bounce or grip: their mean is what it gets. */
const BALL_RESTITUTION = (.7 + 0) / 2, BALL_DAMPING = .15, BALL_SPIN_DAMPING = .3;
/** Rolling, a solid ball is slowed by both its dampings and pulled down a slope by five sevenths of it. */
const BALL_ROLL_DAMPING = (BALL_DAMPING + .4 * BALL_SPIN_DAMPING) / 1.4;
/** Below this it falls out of the world (the archive's floor), or into the sea: it is put back on its spot. */
const BALL_FLOOR = -60 * K;
/** The rider as the ball meets him: his body's half width (the engine's), and a capsule as tall as he stands. */
const RIDER_RADIUS = .5, RIDER_TALL = 2.3;
const BALL_HOME = new THREE.Vector3(10.5, 10.5, -6).multiplyScalar(K);

/** The archive's soccer ball: twelve black pentagons and twenty white hexagons, inset with a grey seam. */
function soccerBall(radius: number): THREE.BufferGeometry {
  const phi = (1 + Math.sqrt(5)) / 2, corners: THREE.Vector3[] = [];
  for (const [a, b] of [[1, phi], [1, -phi], [-1, phi], [-1, -phi]]) corners.push(new THREE.Vector3(0, a, b), new THREE.Vector3(a, b, 0), new THREE.Vector3(b, 0, a));
  const touches = (i: number, j: number) => i !== j && Math.abs(corners[i].distanceTo(corners[j]) - 2) < 1e-6;
  const third = (a: THREE.Vector3, b: THREE.Vector3) => a.clone().lerp(b, 1 / 3);
  const round = (points: THREE.Vector3[]) => {
    const centre = points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(points.length);
    const n = centre.clone().normalize(), r = points[0].clone().sub(centre).normalize(), s = n.clone().cross(r);
    return points.map(p => ({p, a: Math.atan2(p.clone().sub(centre).dot(s), p.clone().sub(centre).dot(r))})).sort((x, y) => x.a - y.a).map(e => e.p);
  };
  const polygons: {points: THREE.Vector3[]; black: boolean}[] = [];
  for (let i = 0; i < 12; i++) {
    const ring: THREE.Vector3[] = [];
    for (let j = 0; j < 12; j++) if (touches(i, j)) ring.push(third(corners[i], corners[j]));
    polygons.push({points: round(ring), black: true});
  }
  for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) {
    if (!touches(i, j) || !touches(j, k) || !touches(i, k)) continue;
    const [a, b, c] = [corners[i], corners[j], corners[k]];
    polygons.push({points: round([third(a, b), third(b, a), third(b, c), third(c, b), third(c, a), third(a, c)]), black: false});
  }
  const srgb = (v: number) => new THREE.Color().setRGB(v / 255, v / 255, v / 255, THREE.SRGBColorSpace);
  const black = srgb(22), white = srgb(238), seamIn = srgb(80), seamOut = srgb(40);
  const positions: number[] = [], colours: number[] = [], STEPS = 3;
  const put = (p: THREE.Vector3, c: THREE.Color) => { const n = p.clone().normalize(); positions.push(n.x * radius, n.y * radius, n.z * radius); colours.push(c.r, c.g, c.b); };
  const triangle = (a: THREE.Vector3, b: THREE.Vector3, c: THREE.Vector3, ca: THREE.Color, cb: THREE.Color, cc: THREE.Color) => {
    // (wound to face out of the ball)
    if (b.clone().sub(a).cross(c.clone().sub(a)).dot(a.clone().add(b).add(c)) < 0) { put(a, ca); put(c, cc); put(b, cb); }
    else { put(a, ca); put(b, cb); put(c, cc); }
  };
  const fan = (centre: THREE.Vector3, p: THREE.Vector3, q: THREE.Vector3, c: THREE.Color) => {
    const at = (i: number, j: number) => centre.clone().add(p.clone().sub(centre).multiplyScalar(i / STEPS)).add(q.clone().sub(centre).multiplyScalar(j / STEPS));
    for (let i = 0; i < STEPS; i++) for (let j = 0; j < STEPS - i; j++) {
      triangle(at(i, j), at(i + 1, j), at(i, j + 1), c, c, c);
      if (j < STEPS - i - 1) triangle(at(i + 1, j), at(i + 1, j + 1), at(i, j + 1), c, c, c);
    }
  };
  for (const {points, black: dark} of polygons) {
    const centre = points.reduce((sum, p) => sum.add(p), new THREE.Vector3()).divideScalar(points.length);
    const inner = dark ? points : points.map(p => centre.clone().lerp(p, .95));
    for (let i = 0; i < points.length; i++) {
      const j = (i + 1) % points.length;
      fan(centre, inner[i], inner[j], dark ? black : white);
      if (dark) continue;
      for (let s = 0; s < STEPS; s++) {
        const f0 = s / STEPS, f1 = (s + 1) / STEPS;
        const u0 = inner[i].clone().lerp(inner[j], f0), u1 = inner[i].clone().lerp(inner[j], f1);
        const o0 = points[i].clone().lerp(points[j], f0), o1 = points[i].clone().lerp(points[j], f1);
        triangle(u0, o0, o1, seamIn, seamOut, seamOut); triangle(u0, o1, u1, seamIn, seamOut, seamIn);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.Float32BufferAttribute(positions.map(v => v / radius), 3));
  geometry.setAttribute('_uber_color', new THREE.Float32BufferAttribute(colours, 3));
  return geometry;
}
/** The archive's ease a ball grows back in by on its spot (an ease out that overshoots). */
const backOut = (x: number) => 1 + 2.70158 * (x - 1) ** 3 + 1.70158 * (x - 1) ** 2;

// ---- the power line's arcs (the archive's rope arcs) ----------------------------------------------------------------
/** The arcs' white core and blue glow, bright enough to bloom (the archive's, times its three). */
const ARC_CORE = linear('#eef5ff').multiplyScalar(3), ARC_GLOW = linear('#3d7dff').multiplyScalar(.8 * 3);
const ARC_KINDS = {
  contact: {bright: 1, width: 1, jag: .2, share: .45, branches: 3, branchLength: .35, flash: 1.5},
  pop: {bright: 1, width: 1, jag: .2, share: .45, branches: 3, branchLength: .35, flash: 1.5},
  catch: {bright: 1.5, width: 1.4, jag: .25, share: 1, branches: 5, branchLength: .45, flash: 4},
} as const;
type ArcKind = keyof typeof ARC_KINDS;
const ARC_SLOTS = 12, ARC_MAIN = 16, ARC_BRANCH = 8, ARC_ACROSS = 5, ARC_BRANCHES = ARC_KINDS.catch.branches;
const ARC_VERTICES = (ARC_MAIN + 1 + ARC_BRANCHES * (ARC_BRANCH + 1)) * ARC_ACROSS;
const ARC_INDICES = (ARC_MAIN + ARC_BRANCHES * ARC_BRANCH) * (ARC_ACROSS - 1) * 6;
interface Arc {
  alive: boolean; kind: ArcKind; born: number; life: number; seed: number; from: THREE.Vector3; to: THREE.Vector3;
  /** Along the line, how far from the board's own place it strikes. */
  shift: number; snapped: number;
}

export interface ShopifyParkMotionDiagnostics {
  ropes: number; ropeRails: number; buntings: number; powerlines: number; pennants: number; swinging: number; maxSwing: number;
  ridden: string | null; catches: number; pops: number; arcs: number;
  belts: number; beltParts: number; boxes: number; solidBoxes: number; boxesEnabled: number; boxTravel: number;
  /** How far the belts carried a rider on them in the last step (the level's metres; the most of any belt). */
  beltCarry: number;
  ball: {x: number; y: number; z: number; speed: number; respawns: number; asleep: boolean} | null;
  steps: number; time: number;
}

/** What the motion of a park needs from its adoption: its rope rails, its colliders' parts by name, and its sea. */
export interface ShopifyParkMotionSources {
  ropes: {rail: Rail; name: string}[];
  parts: Map<string, THREE.Mesh[]>;
  sea: (x: number, z: number) => number | null;
}

export class ShopifyParkMotion {
  readonly group = new THREE.Group();
  private readonly ropes: Rope[] = [];
  private readonly ropeOf = new Map<Rail, Rope>();
  private ridden: Rope | null = null;
  private riding: Rope | null = null;
  private readonly last = new THREE.Vector3();
  private hasLast = false;
  private readonly velocity = new THREE.Vector3();
  private readonly before = new THREE.Vector3();
  private catches = 0; private pops = 0;
  /** Where the rider left the power line last, for the arc that snaps after him. */
  private readonly popFrom = new THREE.Vector3();
  private readonly belts: Belt[] = [];
  private readonly boxes: Box[] = [];
  private boxGeometry: THREE.BufferGeometry | null = null;
  private boxLocal: {position: Float32Array; normal: Float32Array} | null = null;
  private time = 0;
  private steps = 0;
  private pennantCount = 0;
  private readonly ball: {mesh: THREE.Mesh; at: THREE.Vector3; velocity: THREE.Vector3; spin: THREE.Quaternion; age: number;
    ground: THREE.Vector3 | null; respawns: number; asleep: boolean} | null;
  private readonly sea: (x: number, z: number) => number | null;
  private readonly owned: {dispose(): void}[] = [];
  private readonly ray = new THREE.Raycaster();
  // (the arcs: drawn only, by the time the frame is drawn at)
  private readonly arcSlots: Arc[] = [];
  private arcClock = -1; private arcSeen = {catches: 0, pops: 0}; private arcOwed = 0; private arcJag = -1;
  private arcRiding: Rope | null = null; private arcsStruck = 0; private arcDrawn = 0;

  constructor(private readonly level: Level, sources: ShopifyParkMotionSources, private readonly visual: ShopifyParkVisual | null) {
    this.group.name = 'Shopify park motion';
    (this.ray as THREE.Raycaster & {firstHitOnly?: boolean}).firstHitOnly = true;
    this.sea = sources.sea;
    for (const {rail, name} of sources.ropes) {
      if (rail.points.length < 3) continue;
      const rope = new Rope(rail, name);
      this.ropes.push(rope); this.ropeOf.set(rail, rope);
    }
    if (visual) this.drawRopes();
    for (const conveyor of visual?.conveyors ?? []) this.conveyor(conveyor, sources.parts.get(conveyor.name) ?? []);
    if (this.boxes.length) this.drawBoxes();
    this.ball = visual && level.shopifyPark?.name === 'beach' ? this.makeBall() : null;
  }

  isRopeRail(rail: Rail): boolean { return this.ropeOf.has(rail); }
  /** The rider grinds `rail` this step (Level.grindRope). */
  grindRope(rail: Rail): void { const rope = this.ropeOf.get(rail); if (rope) this.ridden = rope; }
  /** On-foot tightrope walk on a park rope: kicks the line on landing impact and reports sway. */
  pressTightropeRope(rail: Rail, position: THREE.Vector3, impactSpeed = 0): { isRope: boolean; moving: boolean; motion: number } | null {
    const rope = this.ropeOf.get(rail);
    if (!rope) return null;
    if (impactSpeed > 0.4) {
      const line = rope.pointAt(rope.paramOf(position), rope.u, ROPE_POINT);
      const beside = (position.x - line.x) * rope.across.x + (position.z - line.z) * rope.across.z;
      const way = Math.abs(beside) >= .05 * K ? -Math.sign(beside) : 1;
      rope.kick(KICK_TEST.copy(rope.across).multiplyScalar(way * Math.max(1.5 * K, impactSpeed * .6)), position);
    }
    const motion = clamp(Math.abs(rope.u) / (.25 * K) + Math.abs(rope.uDot) / (1.2 * K), 0, 1);
    const moving = Math.abs(rope.u) > 1e-4 || Math.abs(rope.uDot) > 1e-4 || motion > 0.03;
    return { isRope: true, moving, motion };
  }

  /** One of the level's fixed steps, after the rider's own and before its moving platforms are moved. */
  step(dt: number): void {
    this.time += dt; this.steps++;
    const at = this.level.playerPos;
    if (this.hasLast && dt > 0) this.velocity.subVectors(at, this.last).divideScalar(dt); else this.velocity.set(0, 0, 0);
    // (a rider put somewhere else did not get there by moving)
    if (this.velocity.lengthSq() > 60 * 60) this.velocity.set(0, 0, 0);
    const now = this.ridden;
    this.ridden = null;
    if (now !== this.riding) {
      if (this.riding && this.velocity.y > .5) {
        this.riding.popKick(this.velocity, this.last); this.pops++;
        this.riding.pointAt(this.riding.paramOf(this.last), this.riding.u, this.popFrom);
      }
      if (now) {
        // (the way he came at it is the step before he was put on it)
        const line = now.pointAt(now.paramOf(this.last), now.u, ROPE_POINT);
        now.catchKick(this.before, (this.last.x - line.x) * now.across.x + (this.last.z - line.z) * now.across.z, at);
        this.catches++;
      }
    }
    this.riding = now;
    this.before.copy(this.velocity);
    this.last.copy(at); this.hasLast = true;
    for (const rope of this.ropes) rope.step(dt);
    this.stepBelts(dt, at);
    this.stepBoxes();
    this.stepBall(dt, at);
  }

  // ---- ropes, drawn ------------------------------------------------------------------------------------------------
  private drawRopes(): void {
    if (!this.ropes.length) return;
    // Each rope a ribbon turned to the eye, three points across so that it reads round (the archive's).
    const perRope = (ROPE_SEGMENTS + 1) * 3, count = this.ropes.length * perRope;
    const ropeGeometry = new THREE.BufferGeometry(), index: number[] = [];
    const ropeColours = new Float32Array(count * 3);
    this.ropes.forEach((rope, r) => {
      const first = r * perRope;
      for (let i = 0; i < perRope; i++) ROPE_COLOURS[rope.kind].toArray(ropeColours, (first + i) * 3);
      for (let i = 0; i < ROPE_SEGMENTS; i++) for (let k = 0; k < 2; k++) {
        const a = first + i * 3 + k, b = a + 3;
        index.push(a, b, a + 1, a + 1, b, b + 1);
      }
    });
    ropeGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
    ropeGeometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(count * 3), 3).setUsage(THREE.DynamicDrawUsage));
    ropeGeometry.setAttribute('_uber_color', new THREE.BufferAttribute(ropeColours, 3));
    ropeGeometry.setIndex(index);
    const lines = this.piece(ropeGeometry, true, 'Shopify park ropes', false);
    // Pennants: a flag with a rounded tip every so far along a bunting line, in the archive's run of colours.
    const outline = pennantOutline(), flags: {rope: Rope; from: number; i: number; seed: number}[] = [];
    for (const rope of this.ropes) {
      if (rope.kind !== 'bunting') continue;
      const many = Math.max(1, Math.min(256, Math.floor((rope.length - PENNANT_WIDTH) / PENNANT_SPACING) + 1));
      const start = Math.max(0, (rope.length - ((many - 1) * PENNANT_SPACING + PENNANT_WIDTH)) / 2);
      for (let i = 0; i < many; i++) flags.push({rope, from: start + i * PENNANT_SPACING, i, seed: hash(flags.length * 7.13 + rope.length)});
    }
    this.pennantCount = flags.length;
    const flagGeometry = new THREE.BufferGeometry(), per = outline.length, flagIndex: number[] = [], flagColours = new Float32Array(flags.length * per * 3);
    flags.forEach((flag, f) => {
      const colour = linear(PENNANTS[flag.i % PENNANTS.length]);
      for (let k = 0; k < per; k++) colour.toArray(flagColours, (f * per + k) * 3);
      for (let k = 0; k + 2 < per; k++) flagIndex.push(f * per, f * per + k + 1, f * per + k + 2);
    });
    flagGeometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(flags.length * per * 3), 3).setUsage(THREE.DynamicDrawUsage));
    flagGeometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(flags.length * per * 3), 3).setUsage(THREE.DynamicDrawUsage));
    flagGeometry.setAttribute('_uber_color', new THREE.BufferAttribute(flagColours, 3));
    flagGeometry.setIndex(flagIndex);
    const pennants = flags.length ? this.piece(flagGeometry, true, 'Shopify park pennants', false) : null;
    const arcs = this.drawArcs();

    const point = new THREE.Vector3(), before = new THREE.Vector3(), after = new THREE.Vector3(), tangent = new THREE.Vector3();
    const toEye = new THREE.Vector3(), side = new THREE.Vector3(), front = new THREE.Vector3(), eye = new THREE.Vector3();
    const flat = new THREE.Vector3();
    let drawnFrame = -1, drawnFor: THREE.Camera | null = null;
    // Placed by the time the frame is drawn at, for the camera it is drawn for: the rope where it swings, each
    // pennant turned about it by the wind across it and its rope's swing.
    const place = (renderer: THREE.WebGLRenderer, camera: THREE.Camera) => {
      const frame = renderer.info.render.frame;
      if (frame === drawnFrame && camera === drawnFor) return;
      drawnFrame = frame; drawnFor = camera;
      const now = performance.now();
      eye.setFromMatrixPosition(camera.matrixWorld);
      const position = ropeGeometry.getAttribute('position') as THREE.BufferAttribute, normal = ropeGeometry.getAttribute('normal') as THREE.BufferAttribute;
      this.ropes.forEach((rope, r) => {
        const first = r * perRope;
        for (let i = 0; i <= ROPE_SEGMENTS; i++) {
          rope.pointAt(i / ROPE_SEGMENTS, rope.u, point);
          rope.pointAt(Math.max(0, (i - 1) / ROPE_SEGMENTS), rope.u, before);
          rope.pointAt(Math.min(1, (i + 1) / ROPE_SEGMENTS), rope.u, after);
          tangent.subVectors(after, before).normalize();
          toEye.subVectors(eye, point).normalize();
          side.crossVectors(tangent, toEye).normalize();
          front.crossVectors(side, tangent).normalize();
          const v = first + i * 3;
          position.setXYZ(v, point.x - side.x * ROPE_RADIUS, point.y - side.y * ROPE_RADIUS, point.z - side.z * ROPE_RADIUS);
          position.setXYZ(v + 1, point.x, point.y, point.z);
          position.setXYZ(v + 2, point.x + side.x * ROPE_RADIUS, point.y + side.y * ROPE_RADIUS, point.z + side.z * ROPE_RADIUS);
          normal.setXYZ(v, -side.x, -side.y, -side.z); normal.setXYZ(v + 1, front.x, front.y, front.z); normal.setXYZ(v + 2, side.x, side.y, side.z);
        }
      });
      position.needsUpdate = normal.needsUpdate = true;
      if (pennants) {
        const fp = flagGeometry.getAttribute('position') as THREE.BufferAttribute, fn = flagGeometry.getAttribute('normal') as THREE.BufferAttribute;
        const t = now / 1000;
        flags.forEach((flag, f) => {
          const rope = flag.rope, u = rope.u, centre = (flag.from + PENNANT_WIDTH / 2) / rope.length;
          rope.pointAt(centre, u, point);
          const theta = pennantSwing(t, point.x, point.z, rope, centre, flag.seed);
          const c = Math.cos(theta), s = Math.sin(theta);
          for (let k = 0; k < per; k++) {
            const [x, y] = outline[k];
            rope.pointAt(clamp((flag.from + x * PENNANT_WIDTH) / rope.length, 0, 1), u, point);
            const d = y * PENNANT_DROP;
            fp.setXYZ(f * per + k, point.x + rope.across.x * d * s, point.y - d * c - ROPE_RADIUS, point.z + rope.across.z * d * s);
          }
          // (one face to the flag, turned with it)
          flat.set(rope.across.x * s, -c, rope.across.z * s);
          side.crossVectors(rope.dir, flat).normalize();
          for (let k = 0; k < per; k++) fn.setXYZ(f * per + k, side.x, side.y, side.z);
        });
        fp.needsUpdate = fn.needsUpdate = true;
      }
    };
    lines.onBeforeRender = (renderer, _scene, camera) => place(renderer, camera);
    if (pennants) pennants.onBeforeRender = (renderer, _scene, camera) => place(renderer, camera);
    if (arcs) arcs.onBeforeRender = (_renderer, _scene, camera) => this.placeArcs(arcs, camera);
  }

  // ---- the power line's arcs ---------------------------------------------------------------------------------------
  private drawArcs(): THREE.Mesh | null {
    if (!this.ropes.some(rope => rope.kind === 'powerline')) return null;
    for (let i = 0; i < ARC_SLOTS; i++) this.arcSlots.push({alive: false, kind: 'contact', born: 0, life: 0, seed: 1, from: new THREE.Vector3(), to: new THREE.Vector3(), shift: 0, snapped: -1});
    const geometry = new THREE.BufferGeometry(), total = ARC_SLOTS * ARC_VERTICES, index: number[] = [];
    // (each run of points across a stroke joined to the next, in every slot; what is drawn of it is chosen each frame)
    const strokes = [ARC_MAIN + 1, ...Array<number>(ARC_BRANCHES).fill(ARC_BRANCH + 1)];
    for (let slot = 0; slot < ARC_SLOTS; slot++) {
      let first = slot * ARC_VERTICES;
      for (const points of strokes) {
        for (let i = 0; i + 1 < points; i++) for (let k = 0; k + 1 < ARC_ACROSS; k++) {
          const a = first + i * ARC_ACROSS + k, b = a + ARC_ACROSS;
          index.push(a, b, a + 1, a + 1, b, b + 1);
        }
        first += points * ARC_ACROSS;
      }
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(total * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('color', new THREE.BufferAttribute(new Float32Array(total * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setIndex(index);
    // (nothing is drawn of it while nothing strikes: no draw at all, but its program is made with the rest)
    geometry.setDrawRange(0, 0);
    // Drawn in light alone, over whatever is behind: the toon frame takes it as colour only, and the bloom finds it.
    const material = new THREE.MeshBasicMaterial({vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false,
      side: THREE.DoubleSide, fog: false, toneMapped: false});
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = 'Shopify park power line arcs'; mesh.frustumCulled = false; mesh.renderOrder = 3;
    this.group.add(mesh); this.owned.push(geometry, material);
    return mesh;
  }

  private strike(kind: ArcKind, line: Rope, from: THREE.Vector3, now: number): Arc | null {
    const slot = this.arcSlots.find(arc => !arc.alive);
    if (!slot) return null;
    slot.alive = true; slot.kind = kind; slot.born = now; slot.snapped = -1; slot.seed = 1 + Math.floor(Math.random() * 2147483645);
    slot.life = kind === 'catch' ? .22 : kind === 'pop' ? .5 : .05 + .07 * Math.random();
    slot.shift = kind === 'contact' ? (Math.random() * 2 - 1) * .8 * K : 0;
    slot.from.copy(from);
    line.pointAt(clamp(line.paramOf(from) + slot.shift / line.span, 0, 1), line.u, slot.to);
    this.arcsStruck++;
    return slot;
  }

  /** The arcs as the frame is drawn: struck from the board to the line while he rides it, flaring as he lands on it
   * and snapping after him as he leaves it, each re-jagged thirty times a second (the archive's). */
  private placeArcs(mesh: THREE.Mesh, camera: THREE.Camera): void {
    const now = performance.now() / 1000;
    const fresh = now !== this.arcClock, dt = this.arcClock < 0 ? 0 : clamp(now - this.arcClock, 0, .1);
    this.arcClock = now;
    const line = this.riding?.kind === 'powerline' ? this.riding : null;
    const board = ARC_BOARD.copy(this.level.playerPos).addScaledVector(UP, .1 * K);
    if (fresh) {
      if (this.catches !== this.arcSeen.catches && line) this.strike('catch', line, board, now);
      if (this.pops !== this.arcSeen.pops && this.arcRiding) this.strike('pop', this.arcRiding, board, now)?.to.copy(this.popFrom);
      this.arcSeen.catches = this.catches; this.arcSeen.pops = this.pops;
      if (line) {
        this.arcOwed += dt * (12 + this.velocity.length() / K);
        let alive = this.arcSlots.filter(arc => arc.alive && arc.kind === 'contact').length;
        while (this.arcOwed >= 1 && alive < 6 && this.strike('contact', line, board, now)) { this.arcOwed--; alive++; }
        this.arcOwed = Math.min(this.arcOwed, 1);
      } else this.arcOwed = 0;
      this.arcRiding = line;
      for (const arc of this.arcSlots) {
        if (!arc.alive) continue;
        if (arc.kind === 'pop') {
          // (it holds on to him until it is stretched too far, and snaps)
          arc.from.copy(board);
          if (arc.snapped < 0 && arc.from.distanceTo(arc.to) >= 2 * K) arc.snapped = now;
          if (arc.snapped >= 0 && now - arc.snapped >= .08) arc.alive = false;
        } else if (line && arc.kind === 'contact') {
          arc.from.copy(board);
          line.pointAt(clamp(line.paramOf(board) + arc.shift / line.span, 0, 1), line.u, arc.to);
        }
        if (now - arc.born >= arc.life) arc.alive = false;
      }
      if (now - this.arcJag >= 1 / 30) {
        this.arcJag = now;
        for (const arc of this.arcSlots) if (arc.alive) arc.seed = 1 + (arc.seed * 48271) % 2147483646;
      }
    }
    const position = mesh.geometry.getAttribute('position') as THREE.BufferAttribute, colour = mesh.geometry.getAttribute('color') as THREE.BufferAttribute;
    const eye = ARC_EYE.setFromMatrixPosition(camera.matrixWorld);
    let used = 0;
    for (const arc of this.arcSlots) {
      if (!arc.alive) continue;
      const look = ARC_KINDS[arc.kind], age = now - arc.born;
      const fade = arc.snapped >= 0 ? 1 - (now - arc.snapped) / .08 : 1 - (age / arc.life) ** 2;
      const glow = Math.max(0, fade) * look.bright * (1 + look.flash * Math.exp(-30 * Math.max(0, age - .02)));
      const slot = used++;
      let random = arc.seed;
      const next = () => { random = (random * 16807) % 2147483647; return random / 2147483647; };
      let first = slot * ARC_VERTICES;
      const stroke = (from: THREE.Vector3, to: THREE.Vector3, segments: number, jag: number, width: number, bright: number) => {
        const length = from.distanceTo(to), dir = ARC_DIR.subVectors(to, from);
        if (length > 1e-6) dir.divideScalar(length); else dir.set(0, 1, 0);
        ARC_T.copy(Math.abs(dir.y) < .9 ? UP : ARC_X).cross(dir).normalize(); ARC_E.crossVectors(dir, ARC_T);
        // (a line broken at its middles, each break half the last: the jag of a spark)
        const offsets = ARC_OFFSETS;
        for (let i = 0; i <= segments; i++) offsets[i * 2] = offsets[i * 2 + 1] = 0;
        for (let step = segments; step > 1; step >>= 1) {
          const reach = jag * length * step / segments, half = step >> 1;
          for (let i = half; i < segments; i += step) {
            offsets[i * 2] = (offsets[(i - half) * 2] + offsets[(i + half) * 2]) / 2 + (next() * 2 - 1) * reach;
            offsets[i * 2 + 1] = (offsets[(i - half) * 2 + 1] + offsets[(i + half) * 2 + 1]) / 2 + (next() * 2 - 1) * reach;
          }
        }
        for (let i = 0; i <= segments; i++) {
          const f = i / segments;
          ARC_POINT.lerpVectors(from, to, f).addScaledVector(ARC_T, offsets[i * 2]).addScaledVector(ARC_E, offsets[i * 2 + 1]);
          ARC_SIDE.subVectors(eye, ARC_POINT);
          const core = Math.max(.006 * K * width, ARC_SIDE.length() * 6e-4) * (1 - f * .35);
          ARC_SIDE.cross(dir).normalize();
          const v = first + i * ARC_ACROSS, ends = Math.min(1, f * 10, (1 - f) * 10) * .7 + .3, b = bright * ends;
          for (let k = 0; k < ARC_ACROSS; k++) {
            const across = (k - 2) / 2, far = Math.abs(across), r = (far === 0 ? 0 : far < 1 ? core : core * 5) * Math.sign(across);
            position.setXYZ(v + k, ARC_POINT.x + ARC_SIDE.x * r, ARC_POINT.y + ARC_SIDE.y * r, ARC_POINT.z + ARC_SIDE.z * r);
            const c = far === 0 ? ARC_CORE : far < 1 ? ARC_GLOW : null;
            if (c) colour.setXYZ(v + k, c.r * b, c.g * b, c.b * b); else colour.setXYZ(v + k, 0, 0, 0);
          }
        }
        first += (segments + 1) * ARC_ACROSS;
      };
      stroke(arc.from, arc.to, ARC_MAIN, look.jag, look.width, glow);
      const length = arc.from.distanceTo(arc.to);
      for (let b = 0; b < ARC_BRANCHES; b++) {
        const shown = b < look.branches && next() < look.share;
        const start = ARC_BRANCH_FROM.lerpVectors(arc.from, arc.to, .15 + .6 * next());
        const turn = (20 + 30 * next()) * Math.PI / 180, around = next() * TAU;
        ARC_DIR.subVectors(arc.to, arc.from).normalize();
        ARC_T.copy(Math.abs(ARC_DIR.y) < .9 ? UP : ARC_X).cross(ARC_DIR).normalize(); ARC_E.crossVectors(ARC_DIR, ARC_T);
        ARC_BRANCH_TO.copy(ARC_DIR).multiplyScalar(Math.cos(turn))
          .addScaledVector(ARC_T, Math.sin(turn) * Math.cos(around)).addScaledVector(ARC_E, Math.sin(turn) * Math.sin(around))
          .multiplyScalar(shown ? length * look.branchLength * (.5 + .5 * next()) : 0).add(start);
        stroke(ARC_BRANCH_A.copy(start), ARC_BRANCH_B.copy(ARC_BRANCH_TO), ARC_BRANCH, look.jag * 1.3, look.width * .6, shown ? glow * .75 : 0);
      }
    }
    if (used > 0 || this.arcDrawn > 0) {
      if (used > 0) position.needsUpdate = colour.needsUpdate = true;
      mesh.geometry.setDrawRange(0, used * ARC_INDICES);
      this.arcDrawn = used;
    }
  }

  // ---- conveyors ---------------------------------------------------------------------------------------------------
  private conveyor(conveyor: ShopifyConveyor, parts: THREE.Mesh[]): void {
    if (conveyor.points.length < 2) return;
    const path = new BeltPath(conveyor);
    // The belt: each part of its collider one of the level's moving platforms, which stays where it lies and tells a
    // rider on it how far the belt carries him this step (the archive's carry: along the belt where he is nearest it).
    const belt: Belt = {path, parts: []};
    for (const mesh of parts) {
      mesh.matrixAutoUpdate = false;
      const mover: MoverEntry = {mesh, base: mesh.position.clone(), axisV: UP.clone(), amp: 0, speed: 0, phase: 0, lastDelta: new THREE.Vector3()};
      mesh.userData.moverId = this.level.movers.length;
      mesh.userData.conveyorBelt = true;
      this.level.movers.push(mover);
      belt.parts.push({mesh, rest: mesh.position.clone(), mover});
    }
    if (belt.parts.length) this.belts.push(belt);
    const end = path.speed > 0 ? conveyor.hallways.find(h => h.end === 'end') : undefined;
    const hallway = end ? {s: end.s * K, normal: new THREE.Vector3(end.plane[0], end.plane[1], end.plane[2]), d: end.plane[3] * K} : null;
    const mine: Box[] = [], solids: THREE.Mesh[] = [];
    conveyor.boxes.forEach((def, i) => {
      const size = new THREE.Vector3(...def.size).multiplyScalar(K);
      const box: Box = {def, path, index: i, size, half: (Math.abs(Math.cos(def.yaw)) * size.z + Math.abs(Math.sin(def.yaw)) * size.x) / 2,
        at: {s: def.s * K, grow: 1}, frame: frame(), x: new THREE.Vector3(), z: new THREE.Vector3(), foot: new THREE.Vector3(), pivot: new THREE.Vector3(),
        hallway, collider: null, mover: null, enabled: true, before: 0};
      if (conveyor.solid) {
        // (a solid box is ground and a moving platform he rides; the second belt's are not)
        const geometry = new THREE.BoxGeometry(size.x, size.y, size.z).translate(0, size.y / 2, 0);
        const collider = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({visible: false}));
        collider.name = `Shopify ${conveyor.name} box ${i}`;
        collider.userData = {authoredGround: true, solidSides: true, solidDynamic: true, smoothCollision: true, vert: false, edgeGrinding: false,
          moverId: this.level.movers.length};
        box.collider = collider;
        box.mover = {mesh: collider, base: new THREE.Vector3(), axisV: UP.clone(), amp: 0, speed: 0, phase: 0, lastDelta: new THREE.Vector3(), carry: new THREE.Matrix4()};
        this.level.movers.push(box.mover);
        this.owned.push(geometry, collider.material as THREE.Material);
        solids.push(collider);
      }
      mine.push(box); this.boxes.push(box);
    });
    this.poseBoxes(mine);
    for (const box of mine) { box.before = box.at.s; if (box.collider) this.placeCollider(box); }
    if (solids.length) {
      this.level.addCollisionSurfaces(solids, []);
      for (const mesh of solids) this.level.parkSurfaces?.add(mesh);
      for (const box of mine) if (box.collider && !this.boxOpen(box)) this.setEnabled(box, false);
    }
  }

  /** Where each of a belt's boxes is at the time of this step (the archive's: each along its belt, round from its
   * start, a box stood on another carried with it). */
  private poseBoxes(boxes: Box[]): void {
    for (const box of boxes) {
      const {def, path} = box, under = def.on && def.on.box < box.index ? boxes.find(b => b.index === def.on!.box) : undefined;
      if (def.on && under) {
        box.at.s = under.at.s; box.at.grow = under.at.grow;
        box.frame.p.copy(under.frame.p); box.frame.t.copy(under.frame.t); box.frame.u.copy(under.frame.u); box.frame.a.copy(under.frame.a);
        const c = Math.cos(def.on.yaw), s = Math.sin(def.on.yaw), [ax, ay, az] = def.on.at, grow = under.at.grow;
        box.foot.copy(under.foot).addScaledVector(under.x, ax * K * grow).addScaledVector(under.frame.u, ay * K * grow).addScaledVector(under.z, az * K * grow);
        box.z.copy(under.z).multiplyScalar(c).addScaledVector(under.x, s);
        box.x.copy(under.x).multiplyScalar(c).addScaledVector(under.z, -s);
        box.pivot.copy(under.pivot);
        continue;
      }
      if (path.speed > 0 && path.length > 0) {
        const o = def.s * K - box.half + path.speed * this.time, s = o - path.length * Math.floor(o / path.length);
        box.at.s = s + box.half;
        const since = s / path.speed;
        box.at.grow = since < GROW_TIME ? elastic(since / GROW_TIME) : 1;
      } else { box.at.s = def.s * K; box.at.grow = 1; }
      path.frame(box.at.s, box.frame);
      const c = Math.cos(def.yaw), s = Math.sin(def.yaw);
      box.z.copy(box.frame.t).multiplyScalar(c).addScaledVector(box.frame.a, s);
      box.x.copy(box.frame.a).multiplyScalar(c).addScaledVector(box.frame.t, -s);
      box.foot.copy(box.frame.p).addScaledVector(box.frame.a, def.offset * K).addScaledVector(box.frame.u, def.lift * K);
      box.pivot.copy(box.foot);
    }
  }

  /** Whether a box is clear of its end hallway: one come within a metre of its wall is let go of (the archive's). */
  private boxOpen(box: Box): boolean {
    const hall = box.hallway;
    if (!hall || box.at.s < hall.s - 3 * K) return true;
    const n = hall.normal, grow = Math.max(box.at.grow, .001);
    const nx = n.dot(box.x), nu = n.dot(box.frame.u), nz = n.dot(box.z);
    const reach = Math.abs(nx) * box.size.x / 2 + Math.max(0, nu * box.size.y) + Math.abs(nz) * box.size.z / 2;
    return n.dot(box.foot) + hall.d + reach * grow <= -K;
  }

  private placeCollider(box: Box): void {
    const mesh = box.collider!;
    mesh.position.copy(box.foot);
    mesh.quaternion.setFromRotationMatrix(BOX_BASIS.makeBasis(box.x, box.frame.u, box.z));
    mesh.scale.setScalar(Math.max(box.at.grow, .001));
    mesh.updateMatrixWorld(true);
    box.mover!.base.copy(box.foot);
  }

  private setEnabled(box: Box, enabled: boolean): void {
    box.enabled = enabled;
    const mesh = box.collider!;
    const ground = this.level.groundMeshes, at = ground.indexOf(mesh);
    if (enabled) {
      if (at < 0) ground.push(mesh);
      this.level.parkSurfaces?.add(mesh);
    } else {
      if (at >= 0) ground.splice(at, 1);
      this.level.parkSurfaces?.remove(mesh);
    }
  }

  private stepBelts(dt: number, rider: THREE.Vector3): void {
    for (const belt of this.belts) {
      belt.path.frame(belt.path.nearest(rider), BELT_FRAME);
      BELT_STEP.copy(BELT_FRAME.t).multiplyScalar(belt.path.speed * dt);
      for (const part of belt.parts) { part.mesh.position.copy(part.rest); part.mover.base.copy(part.rest).add(BELT_STEP); }
    }
  }

  private stepBoxes(): void {
    if (!this.boxes.length) return;
    for (const path of new Set(this.boxes.map(box => box.path))) this.poseBoxes(this.boxes.filter(box => box.path === path));
    for (const box of this.boxes) {
      if (!box.collider) continue;
      const open = this.boxOpen(box), wrapped = box.at.s < box.before;
      box.before = box.at.s;
      if (!open) { if (box.enabled) this.setEnabled(box, false); continue; }
      if (!box.enabled || wrapped) {
        // (back out of its hallway: put there at once, carrying nothing there with it)
        this.placeCollider(box);
        this.setEnabled(box, true);
        continue;
      }
      // Moved by the level's own platforms after this: turned and grown here, put in place there.
      box.collider.quaternion.setFromRotationMatrix(BOX_BASIS.makeBasis(box.x, box.frame.u, box.z));
      box.collider.scale.setScalar(Math.max(box.at.grow, .001));
      box.mover!.base.copy(box.foot);
    }
    this.placeBoxes();
  }

  /** The boxes' picture: one shape of all of them, each its own surface (and so its own ink line). */
  private drawBoxes(): void {
    const cardboard = linear('#c79f74'), shapes = this.boxes.map(box => new THREE.BoxGeometry(box.size.x, box.size.y, box.size.z).translate(0, box.size.y / 2, 0));
    const total = shapes.reduce((n, g) => n + g.getAttribute('position').count, 0), index: number[] = [];
    const local = {position: new Float32Array(total * 3), normal: new Float32Array(total * 3)}, colours = new Float32Array(total * 3);
    let at = 0;
    for (const piece of shapes) {
      local.position.set(piece.getAttribute('position').array as Float32Array, at * 3);
      local.normal.set(piece.getAttribute('normal').array as Float32Array, at * 3);
      for (const i of piece.index!.array) index.push(at + i);
      at += piece.getAttribute('position').count;
      piece.dispose();
    }
    for (let i = 0; i < total; i++) cardboard.toArray(colours, i * 3);
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(new Float32Array(total * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(total * 3), 3).setUsage(THREE.DynamicDrawUsage));
    geometry.setAttribute('_uber_color', new THREE.BufferAttribute(colours, 3));
    geometry.setIndex(index);
    this.boxGeometry = geometry; this.boxLocal = local;
    this.piece(geometry, false, 'Shopify park conveyor boxes', true, this.boxes.map(() => 24));
    this.placeBoxes();
  }

  private placeBoxes(): void {
    const geometry = this.boxGeometry, local = this.boxLocal;
    if (!geometry || !local) return;
    const position = geometry.getAttribute('position') as THREE.BufferAttribute, normal = geometry.getAttribute('normal') as THREE.BufferAttribute;
    let v = 0;
    for (const box of this.boxes) {
      const grow = Math.max(box.at.grow, .001), x = box.x, u = box.frame.u, z = box.z, foot = box.foot;
      for (let k = 0; k < 24; k++, v++) {
        const lx = local.position[v * 3] * grow, ly = local.position[v * 3 + 1] * grow, lz = local.position[v * 3 + 2] * grow;
        const nx = local.normal[v * 3], ny = local.normal[v * 3 + 1], nz = local.normal[v * 3 + 2];
        position.setXYZ(v, foot.x + x.x * lx + u.x * ly + z.x * lz, foot.y + x.y * lx + u.y * ly + z.y * lz, foot.z + x.z * lx + u.z * ly + z.z * lz);
        normal.setXYZ(v, x.x * nx + u.x * ny + z.x * nz, x.y * nx + u.y * ny + z.y * nz, x.z * nx + u.z * ny + z.z * nz);
      }
    }
    position.needsUpdate = normal.needsUpdate = true;
  }

  // ---- the ball ----------------------------------------------------------------------------------------------------
  private makeBall(): ShopifyParkMotion['ball'] {
    const mesh = this.piece(soccerBall(BALL_RADIUS), false, 'Shopify park ball', true);
    mesh.position.copy(BALL_HOME);
    return {mesh, at: BALL_HOME.clone(), velocity: new THREE.Vector3(), spin: new THREE.Quaternion(), age: 10, ground: null, respawns: 0, asleep: false};
  }

  /** The ground near a point the ball can meet: the park's own and the level's, but no sea floor and no box let go. */
  private surfaces(x: number, z: number, reach: number): THREE.Object3D[] {
    const nearby = this.level.parkSurfaces?.nearby(x, z, reach) ?? this.level.groundMeshes;
    return nearby.filter(mesh => !mesh.userData.outOfBounds && (!mesh.userData.solidDynamic || this.level.groundMeshes.includes(mesh)));
  }

  private stepBall(dt: number, rider: THREE.Vector3): void {
    const ball = this.ball;
    if (!ball) return;
    const {at, velocity} = ball;
    ball.age += dt;
    // The rider shoves it as he meets it: his body a capsule, the ball pushed off it at his speed and some more.
    const bottom = rider.y + RIDER_RADIUS, top = rider.y + RIDER_TALL - RIDER_RADIUS;
    BALL_NEAR.set(rider.x, clamp(at.y, bottom, top), rider.z);
    const away = BALL_NORMAL.subVectors(at, BALL_NEAR), apart = away.length();
    if (apart < BALL_RADIUS + RIDER_RADIUS) {
      if (apart > 1e-5) away.divideScalar(apart); else away.set(1, 0, 0);
      if (ball.ground && away.y < 0) {
        away.y = 0;
        if (away.lengthSq() > 1e-6) away.normalize(); else away.set(1, 0, 0);
      }
      at.copy(BALL_NEAR).addScaledVector(away, BALL_RADIUS + RIDER_RADIUS);
      const closing = BALL_MOVE.subVectors(this.velocity, velocity).dot(away);
      if (closing > 0) velocity.addScaledVector(away, closing * (1 + BALL_RESTITUTION));
      ball.asleep = false;
    }
    if (ball.asleep) return;
    // Pulled down, and rolling down whatever slope it stands on; slowed as the archive's is damped.
    if (ball.ground) {
      const n = ball.ground;
      BALL_MOVE.set(0, -BALL_GRAVITY, 0).addScaledVector(n, BALL_GRAVITY * n.y);
      velocity.addScaledVector(BALL_MOVE, 5 / 7 * dt);
      const into = velocity.dot(n);
      if (into < 0) velocity.addScaledVector(n, -into);
      velocity.multiplyScalar(1 / (1 + dt * BALL_ROLL_DAMPING));
    } else {
      velocity.y -= BALL_GRAVITY * dt;
      velocity.multiplyScalar(1 / (1 + dt * BALL_DAMPING));
    }
    const move = BALL_MOVE.copy(velocity).multiplyScalar(dt), travel = move.length();
    const near = this.surfaces(at.x, at.z, BALL_RADIUS + travel + 1);
    // What it would run into on its way it bounces off, as much as the park's colliders give back.
    if (travel > 1e-6) {
      this.ray.set(at, BALL_DIRECTION.copy(move).divideScalar(travel));
      this.ray.near = 0; this.ray.far = travel + BALL_RADIUS;
      const hit = this.ray.intersectObjects(near, false).find(h => h.face);
      if (hit?.face) {
        const normal = BALL_NORMAL.copy(hit.face.normal).transformDirection(hit.object.matrixWorld);
        if (normal.dot(BALL_DIRECTION) > 0) normal.negate();
        const into = velocity.dot(normal);
        if (into < 0) velocity.addScaledVector(normal, -(1 + BALL_RESTITUTION) * into);
        move.copy(BALL_DIRECTION).multiplyScalar(Math.max(0, hit.distance - BALL_RADIUS));
      }
    }
    at.add(move);
    // Whatever is under it holds it up: it rests on that, and bounces off it if it came down hard.
    this.ray.set(BALL_ORIGIN.copy(at).addScaledVector(UP, BALL_RADIUS), DOWN);
    this.ray.near = 0; this.ray.far = BALL_RADIUS * 2 + .05;
    const ground = this.ray.intersectObjects(near, false).find(h => h.face);
    ball.ground = null;
    if (ground?.face) {
      const normal = BALL_NORMAL.copy(ground.face.normal).transformDirection(ground.object.matrixWorld);
      if (normal.y < 0) normal.negate();
      const sink = BALL_RADIUS * 2 - ground.distance;
      if (sink > -.03) {
        if (sink > 0) at.y += sink;
        const into = velocity.dot(normal);
        if (into < -1.5) velocity.addScaledVector(normal, -(1 + BALL_RESTITUTION) * into);
        else {
          if (into < 0) velocity.addScaledVector(normal, -into);
          if (normal.y > .5) ball.ground = BALL_GROUND.copy(normal);
        }
      }
    }
    // Put back on its spot when it goes into the sea or out of the world, and grown back in there.
    const sea = this.sea(at.x, at.z);
    if (at.y < BALL_FLOOR || (sea !== null && at.y < sea)) {
      at.copy(BALL_HOME); velocity.set(0, 0, 0); ball.spin.identity(); ball.age = 0; ball.ground = null; ball.respawns++;
    }
    // It rolls as far as it goes over the ground.
    const roll = Math.hypot(move.x, move.z);
    if (roll > 1e-6) ball.spin.premultiply(BALL_TURN.setFromAxisAngle(BALL_AXIS.set(move.z, 0, -move.x).normalize(), roll / BALL_RADIUS));
    // (at rest it sleeps, as the archive's does, until something moves it)
    if (ball.ground && velocity.lengthSq() < .02 * .02) { velocity.set(0, 0, 0); ball.asleep = ball.age > 1; }
    ball.mesh.position.copy(at); ball.mesh.quaternion.copy(ball.spin);
    ball.mesh.scale.setScalar(ball.age < .45 ? Math.max(.001, backOut(ball.age / .45)) : 1);
  }

  /** A shape drawn as the park's own pieces are, in its light and with its ink line (or plainly, without a picture). */
  private piece(geometry: THREE.BufferGeometry, double: boolean, name: string, casts: boolean, parts?: readonly number[]): THREE.Mesh {
    const material = this.visual ? this.visual.wear(geometry, double, parts)
      : new THREE.MeshLambertMaterial({color: 0xcccccc, side: double ? THREE.DoubleSide : THREE.FrontSide});
    if (!this.visual) this.owned.push(material);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = name; mesh.frustumCulled = false; mesh.castShadow = casts; mesh.receiveShadow = true;
    this.group.add(mesh); this.owned.push(geometry);
    return mesh;
  }

  get diagnostics(): ShopifyParkMotionDiagnostics {
    let swinging = 0, maxSwing = 0;
    for (const rope of this.ropes) { if (rope.u !== 0) swinging++; maxSwing = Math.max(maxSwing, Math.abs(rope.u)); }
    const ball = this.ball;
    return {ropes: this.ropes.length, ropeRails: this.ropes.filter(rope => this.level.isRopeRail(rope.rail)).length,
      buntings: this.ropes.filter(rope => rope.kind === 'bunting').length, powerlines: this.ropes.filter(rope => rope.kind === 'powerline').length,
      pennants: this.pennantCount, swinging, maxSwing, ridden: this.riding?.name ?? null, catches: this.catches, pops: this.pops, arcs: this.arcsStruck,
      belts: this.belts.length, beltParts: this.belts.reduce((n, belt) => n + belt.parts.length, 0), boxes: this.boxes.length,
      solidBoxes: this.boxes.filter(box => box.collider).length, boxesEnabled: this.boxes.filter(box => box.collider && box.enabled).length,
      boxTravel: this.boxes.length ? this.boxes[0].path.speed * this.time : 0,
      beltCarry: this.belts.reduce((most, belt) => Math.max(most, belt.parts[0]?.mover.lastDelta.length() ?? 0), 0),
      ball: ball ? {x: ball.at.x, y: ball.at.y, z: ball.at.z, speed: ball.velocity.length(), respawns: ball.respawns, asleep: ball.asleep} : null,
      steps: this.steps, time: this.time};
  }

  /** (for checks) A push on a rope, as a rider's landing on its middle across it at `speed` gives one. */
  kickRope(index: number, speed: number): boolean {
    const rope = this.ropes[index];
    if (!rope) return false;
    rope.catchKick(KICK_TEST.copy(rope.across).multiplyScalar(speed), 0, rope.pointAt(.5, rope.u, new THREE.Vector3()));
    return true;
  }

  dispose(): void {
    this.group.removeFromParent();
    for (const box of this.boxes) if (box.collider) {
      const at = this.level.groundMeshes.indexOf(box.collider);
      if (at >= 0) this.level.groundMeshes.splice(at, 1);
      box.collider.removeFromParent();
    }
    for (const item of this.owned) item.dispose();
    this.owned.length = 0;
  }
}

/** A pennant's outline, across its width and down its drop (each 0 to 1): its top edge, and its tip rounded (the
 * archive's). */
function pennantOutline(): [number, number][] {
  const width = PENNANT_WIDTH, drop = PENNANT_DROP, half = width / 2, side = Math.hypot(half, drop), angle = Math.atan2(drop, half);
  const radius = Math.min(PENNANT_TIP, side * half / drop), points: [number, number][] = [[0, 0], [1, 0]];
  const centre = drop - radius * side / half;
  for (let n = 0; n <= 4; n++) {
    const a = angle * (1 - 2 * n / 4);
    points.push([(half + radius * Math.sin(a)) / width, (centre + radius * Math.cos(a)) / drop]);
  }
  return points;
}

const hash = (n: number) => { const s = Math.sin(n * 12.9898) * 43758.5453; return s - Math.floor(s); };
/** How far a pennant swings about its rope (radians): the archive's wind across it, gusting and veering a little,
 * its breath and bob, and its rope's own swing; softly held short of a hundred and twenty degrees. */
function pennantSwing(t: number, x: number, z: number, rope: Rope, along: number, seed: number): number {
  const gust = Math.sin(TAU * t / 5 - (x + z) * .04), veer = Math.sin(TAU * t / 23 + x * .01) * 14 * Math.PI / 180;
  const w = clamp(1.25 * (.0192 + .25 * gust + .5), 0, 2.2), psi = veer + .06 * gust;
  const across = Math.sin(psi) * rope.across.x - Math.cos(psi) * rope.across.z;
  const breathe = Math.sin(t * 1.25 * 2.1 + seed * TAU) * .15 + .85;
  const amp = (Math.min(1, w / .9) ** 1.2 * .8 + .2) * .75;
  const bob = (Math.sin(t * 1.25 * 1.9 + seed * 8.1) * .04 + Math.sin(t * 1.25 * 3.1 + seed * 5.3) * .015) * amp;
  const sway = clamp((rope.u / K * 10 - rope.uDot / K * 25) * Math.PI / 180 * shape(along) * ((seed * 2 - 1) * .35 + 1), -Math.PI / 3, Math.PI / 3);
  const e = across * w * breathe * 1.25 + bob + sway, n = Math.PI / 3, r = Math.abs(e);
  return Math.sign(e) * (Math.min(r, n) + n * Math.tanh(Math.max(r - n, 0) / n));
}

const DOWN = new THREE.Vector3(0, -1, 0), ROPE_POINT = new THREE.Vector3(), KICK_TEST = new THREE.Vector3();
const BELT_FRAME = frame(), BELT_STEP = new THREE.Vector3(), BOX_BASIS = new THREE.Matrix4();
const BALL_NORMAL = new THREE.Vector3(), BALL_MOVE = new THREE.Vector3(), BALL_DIRECTION = new THREE.Vector3(), BALL_ORIGIN = new THREE.Vector3();
const BALL_NEAR = new THREE.Vector3(), BALL_TURN = new THREE.Quaternion(), BALL_AXIS = new THREE.Vector3(), BALL_GROUND = new THREE.Vector3();
const ARC_BOARD = new THREE.Vector3(), ARC_EYE = new THREE.Vector3(), ARC_DIR = new THREE.Vector3(), ARC_T = new THREE.Vector3(), ARC_E = new THREE.Vector3();
const ARC_X = new THREE.Vector3(1, 0, 0), ARC_POINT = new THREE.Vector3(), ARC_SIDE = new THREE.Vector3();
const ARC_BRANCH_FROM = new THREE.Vector3(), ARC_BRANCH_TO = new THREE.Vector3(), ARC_BRANCH_A = new THREE.Vector3(), ARC_BRANCH_B = new THREE.Vector3(), ARC_OFFSETS = new Float32Array((ARC_MAIN + 1) * 2);
