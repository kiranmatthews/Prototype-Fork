import * as THREE from 'three';
import { Rail } from '../rails';
import { clamp, Dice, disposeTree, follow, Kit, lerp, smooth, steady } from './gorgonKit';
import type { Motes } from './gorgonFx';
import type { Whip } from './gorgonHair';
import type { GorgonRig } from './gorgonRig';
import { crestHeight, humpOf, Snake, type SnakeKit } from './gorgonSnake';
import { gorgonVoice as voice } from './gorgonVoice';

// HER HAIR, LET DOWN. The last three locks have their teeth in the end of the line, and when she runs they pay
// out behind her for as long as she likes: three cables over the bare piers, and nothing else over the sea.
// Grinding one wears it: its gold goes grey under him, it starts to thrash, and it parts. What he stands on is
// what he is killing. What lies on the piers lies still; only the end that rises to her scalp goes with her.

const STEP = 2;
/** How far behind the wagon's rear the hair has come to rest (m): paid out, and pulled up off the piers at the last. */
const REST = 17, REST_TAUT = 43;
const TAIL = 14;
const NODES = 46, HANG = 13;
const RADIUS = .5;
/** Metres of grinding one lasts. */
export const TRESS_LIFE = 96;
const PIER = 24, ON_PIER = -.42, SAG = 1.0;

export type TressState = 'off' | 'lies' | 'dying';

const _a = new THREE.Vector3(), _c = new THREE.Vector3(), _d = new THREE.Vector3();

export class Tress {
  readonly snake: Snake;
  readonly rail: Rail;
  state: TressState = 'off';
  /** The lock this is, and the lane it was laid in. */
  index = 0; lane = 1;
  /** Seconds in this state. */
  t = 0;
  /** Metres ground off it. */
  worn = 0;
  /** The only one left: it cannot be worn through. */
  last = false;
  /** Out of slack: it comes up off the piers behind her, one long ramp to her scalp, 0..1. */
  taut = 0; hauled = false;
  /** Where it is making for, across the line. */
  aim = 0;
  readonly whips: Whip[] = [];
  /** A blow is coming to this one, 0..1. */
  alarm = 0;
  private alarmWant = 0;
  private s0 = 0;
  private readonly xs: number[] = []; private readonly ys: number[] = [];
  private readonly lies = new THREE.Vector3();
  private readonly root = new THREE.Vector3(); private readonly rootDir = new THREE.Vector3();
  private near = 0;
  private shake = 0;
  private fell = 0;
  private limp = 0;

  constructor(kit: SnakeKit, parent: THREE.Object3D, n: number) {
    this.snake = new Snake(kit, { name: `Tress ${n}`, radius: RADIUS, nodes: NODES, rings: 100, root: .84, neck: .9, head: 1.02 });
    this.snake.shown = false; parent.add(this.snake.group);
    this.rail = new Rail(Array.from({ length: TAIL + 1 }, (_, i) => new THREE.Vector3(0, -900, -i)), false);
    this.rail.grindable = this.rail.walkable = false; this.rail.object.name = `Tress ${n} back`; this.rail.slopeGravity = .35; this.rail.drive = 13; this.rail.drivePull = 9; this.rail.settle = 1.6; this.rail.magnet = .5; steady(this.rail, .25);
  }

  get alive(): boolean { return this.state === 'lies'; }
  get lifeLeft(): number { return this.last ? 1 : clamp(1 - this.worn / TRESS_LIFE, 0, 1); }

  /** Its teeth in the line at `s`. */
  lay(index: number, lane: number, x: number, s: number): void {
    this.index = index; this.lane = lane; this.s0 = s; this.aim = x; this.worn = 0; this.last = this.hauled = false; this.taut = 0; this.t = 0; this.fell = 0; this.shake = 0; this.alarm = this.alarmWant = 0;
    this.xs.length = this.ys.length = 0; this.xs.push(x); this.ys.push(.5); this.whips.length = 0;
    this.snake.mend(); this.snake.shown = true; this.state = 'lies'; this.near = s;
  }

  hide(): void { this.state = 'off'; this.snake.shown = false; this.rail.grindable = false; this.whips.length = 0; }
  threaten(fuse: number): void { this.alarmWant = Math.max(this.alarmWant, .35 + .65 * fuse); }
  whip(s: number, v: number, height = 1): void { this.whips.push({ s, v, height, live: true, heat: 0 }); }
  wear(metres: number): void { if (!this.last) this.worn += metres; }
  rest(): void { this.worn = Math.min(this.worn, TRESS_LIFE * .34); }
  /** It lies limp for so many seconds, still there to be ridden, and then it drops. */
  part(limp: number): void { this.state = 'dying'; this.t = 0; this.limp = limp; this.whips.length = 0; }

  /** Across the line, and up, where it lies at `s`. */
  xAt(s: number): number { const k = clamp((s - this.s0) / STEP, 0, this.xs.length - 1), i = Math.min(this.xs.length - 1, Math.floor(k)), j = Math.min(this.xs.length - 1, i + 1); return lerp(this.xs[i], this.xs[j], k - i); }
  private yAt(s: number): number { const k = clamp((s - this.s0) / STEP, 0, this.ys.length - 1), i = Math.min(this.ys.length - 1, Math.floor(k)), j = Math.min(this.ys.length - 1, i + 1); return lerp(this.ys[i], this.ys[j], k - i); }
  /** The top of it at `s`, in the level: where a rider's trucks go, on the piers or up the ramp. */
  over(s: number, out: THREE.Vector3): THREE.Vector3 {
    const { points } = this.rail; let i = points.length - 1; while (i > 1 && -points[i - 1].z > s) i--;
    const a = points[i - 1], b = points[i], run = -b.z + a.z; return out.lerpVectors(a, b, run > 1e-4 ? clamp((s + a.z) / run, 0, 1) : 0);
  }
  /** What is left to ride from `at` metres along its rail to her scalp. */
  leftFrom(at: number): number { return this.rail.totalLength - at; }

  step(dt: number, origin: number, rig: GorgonRig, riderS: number, wagonS: number, clock: number, deck: (s: number) => boolean): void {
    if (this.state === 'off') return;
    this.t += dt; const { snake } = this; snake.step(dt); snake.remember();
    rig.socket(this.index, this.root, this.rootDir);
    // Pay out: what has come to rest stays where it is.
    this.taut += ((this.hauled ? 1 : 0) - this.taut) * follow(2.6, dt);
    const out = wagonS - lerp(REST, REST_TAUT, smooth(this.taut));
    // (hauled taut, what lay on the piers comes up off them again)
    while (this.xs.length > 2 && this.s0 + (this.xs.length - 1) * STEP > out + STEP) { this.xs.pop(); this.ys.pop(); }
    while (this.s0 + this.xs.length * STEP < out) {
      const s = this.s0 + this.xs.length * STEP, i = this.xs.length - 1;
      const between = ((s + PIER / 2) % PIER + PIER) % PIER - PIER / 2, off = (PIER / 2 - Math.abs(between)) / (PIER / 2 - 1.6);
      // (where there is deck to come it is up on it before the edge)
      const want = deck(s) || deck(s + 8) ? .5 : ON_PIER - SAG * (Math.abs(between) < 1.6 ? 0 : 1 - Math.min(1, off) ** 2);
      this.xs.push(this.xs[i] + clamp(this.aim - this.xs[i], -.34, .34)); this.ys.push(this.ys[i] + clamp(want - this.ys[i], -.36, .5));
    }
    const n = this.xs.length - 1, end = this.s0 + n * STEP;
    this.lies.set(origin + this.xs[n], this.ys[n], -end);
    if (this.state === 'dying') {
      // Limp for a moment, then gone from under him.
      this.fell += dt * dt * 30 * (this.t > this.limp ? 1 : 0);
      if (this.t > this.limp) this.rail.grindable = false;
      if (this.t > this.limp + 1.4) { this.hide(); return; }
    }
    this.layRail(origin, n);
    this.pose(origin, riderS, end, clock);
    this.stepWhips(dt, riderS);
    this.alarm += (this.alarmWant - this.alarm) * follow(this.alarmWant > this.alarm ? 26 : 12, dt); this.alarmWant = 0;
    const left = this.lifeLeft, rough = this.state === 'dying' ? 1 : clamp((.36 - left) / .36, 0, 1);
    this.shake += (rough - this.shake) * follow(8, dt);
    snake.alarm = this.alarm; snake.drain += (this.state === 'dying' ? 1 - snake.drain : (1 - left) ** 1.25 * .9 - snake.drain) * follow(7, dt);
    snake.glow += ((this.state === 'lies' ? 1 : 0) - snake.glow) * follow(10, dt);
  }

  private curve(t: number, out: THREE.Vector3): THREE.Vector3 {
    // From where it rests, flat along the line, up to her scalp.
    const reach = Math.max(4, this.lies.z - this.root.z);
    const pull = smooth(this.taut);
    _c.set(this.lies.x, this.lies.y + reach * .05 * pull, this.lies.z - reach * lerp(.5, .3, pull)); _d.copy(this.root).addScaledVector(this.rootDir, lerp(1.2, .2, pull)); _d.z += reach * lerp(.22, .3, pull); _d.y -= pull * reach * .075;
    const q = 1 - t, a = q * q * q, b = 3 * q * q * t, c = 3 * q * t * t, d = t * t * t;
    return out.set(this.lies.x * a + _c.x * b + _d.x * c + this.root.x * d, this.lies.y * a + _c.y * b + _d.y * c + this.root.y * d, this.lies.z * a + _c.z * b + _d.z * c + this.root.z * d);
  }

  private layRail(origin: number, n: number): void {
    const { points } = this.rail, want = n + 1 + TAIL, lift = crestHeight(RADIUS);
    while (points.length < want) points.push(new THREE.Vector3());
    points.length = want;
    for (let i = 0; i <= n; i++) points[i].set(origin + this.xs[i], this.ys[i] + lift, -(this.s0 + i * STEP));
    for (let i = 1; i <= TAIL; i++) { this.curve(i / TAIL * .97, points[n + i]); points[n + i].y += lift; }
    this.rail.rebake();
    if (this.state === 'lies') this.rail.grindable = this.t > .1 && n > 1;
  }

  private pose(origin: number, riderS: number, end: number, clock: number): void {
    const { snake } = this, up = this.up;
    this.near = Math.min(end - 2, Math.max(this.s0, riderS - HANG)); snake.headless = this.near > this.s0 + .5;
    let travel = 0;
    for (let i = 0; i < NODES; i++) {
      const node = snake.nodes[i];
      if (i < up) {
        this.curve(1 - i / up, node); if (i) travel += node.distanceTo(snake.nodes[i - 1]);
        if (this.taut > .05) { node.x += Math.sin(clock * 44 + i) * .05 * this.taut; node.y += Math.sin(clock * 57 + i * 2) * .04 * this.taut; }
      }
      else {
        const s = lerp(end, this.near, (i - up) / (NODES - 1 - up)); node.set(origin + this.xAt(s), this.yAt(s), -s);
        if (i === up) travel += node.distanceTo(snake.nodes[i - 1]);
        if (this.shake > .02) { node.x += Math.sin(clock * 41 + s * .9) * .13 * this.shake; node.y += Math.sin(clock * 53 - s * 1.3) * .1 * this.shake; }
      }
      // (it goes from the far end first; the last of them is out by the root, and hides neither her bare head nor him)
      if (this.fell > 0) node.y -= this.fell * 28 * clamp(i / up, this.last ? 1 : .05, 1) * (1 + .35 * Math.sin(i * 1.7));
    }
    // (the scales stay with the hair, which is not moving: they are measured from the line, not from her)
    snake.travelBase = travel + end;
  }

  /** How many of its nodes stand between her and the piers: most of them, once it is a ramp. */
  private get up(): number { return Math.round(lerp(13, 34, smooth(this.taut))); }
  private stepWhips(dt: number, riderS: number): void {
    const { humps } = this.snake; humps.length = 0;
    for (let i = this.whips.length - 1; i >= 0; i--) {
      const whip = this.whips[i]; whip.s -= whip.v * dt;
      if (whip.s < this.near + 1) { this.whips.splice(i, 1); continue; }
      humps.push(humpOf(whip, whip.height * clamp((-this.root.z - whip.s) / 3, 0, 1), 1.25, riderS, dt));
    }
  }

  dispose(): void { this.snake.dispose(); }
}

/** Three of them, and which are left. */
export class Tresses {
  readonly all: Tress[];
  constructor(kit: SnakeKit, parent: THREE.Object3D) {
    this.all = [0, 1, 2].map(i => new Tress(kit, parent, i));
    // Over the sea there is nothing else to come down on; and nobody means to come down on the one she has marked.
    for (const { rail } of this.all) rail.hopsTo = () => { const { left } = this, safe = left.filter(tress => tress.alarm < .1); return (safe.length ? safe : left).map(tress => tress.rail); };
  }
  get rails(): Rail[] { return this.all.map(tress => tress.rail); }
  get left(): Tress[] { return this.all.filter(tress => tress.alive); }
  on(rail: Rail | null): Tress | null { return rail ? this.all.find(tress => tress.rail === rail && tress.state !== 'off') ?? null : null; }
  /** The nearest one still lying to a place across the line. */
  nearest(x: number, s: number): Tress | null { return this.left.reduce<Tress | null>((best, tress) => !best || Math.abs(tress.xAt(s) - x) < Math.abs(best.xAt(s) - x) ? tress : best, null); }
  /** Ground for `metres`. Only one of them at a time goes past halfway: that is the one that is dying, and any other is sound to hop to. */
  wear(on: Tress, metres: number): void {
    const half = TRESS_LIFE * .5, behind = on.worn >= half && this.left.some(tress => tress !== on && tress.worn > on.worn);
    on.wear(behind ? metres * .25 : metres);
  }
  /** As many as are left draw together, so there is always one within a hop. */
  gather(): void {
    const left = this.left.sort((a, b) => a.aim - b.aim);
    // (and what is left of her takes a fresh hold: no two of them go in one breath)
    for (const tress of left) tress.rest();
    if (left.length === 2) { left[0].aim = -1.6; left[1].aim = 1.6; } else if (left.length === 1) { left[0].aim = 0; left[0].last = true; }
  }
  clear(): void { for (const tress of this.all) tress.hide(); }
  present(alpha: number, pulse: number): void { for (const tress of this.all) tress.snake.present(alpha, pulse); }
  dispose(): void { for (const tress of this.all) tress.dispose(); }
}

// ------------------------------------------------------- the dressing table --
// When she is out of hair to throw she throws what is on the table.

export const PROPS = 5;
export interface Rolling { mesh: THREE.Group; kind: number; s: number; v: number; t: number; live: boolean; past: number; side: number; at: THREE.Vector3; was: THREE.Vector3; over: (s: number, out: THREE.Vector3) => THREE.Vector3; }
interface Thrown { mesh: THREE.Group; kind: number; from: THREE.Vector3; at: THREE.Vector3; was: THREE.Vector3; to: () => THREE.Vector3; t: number; span: number; high: number; spin: THREE.Vector3; live: boolean; onLand: (at: THREE.Vector3) => void; }

export class Props {
  private readonly all: Thrown[] = [];
  readonly rolls: Rolling[] = [];
  private readonly root = new THREE.Group();
  private readonly dice = new Dice(0x3a7);
  constructor(parent: THREE.Object3D, private readonly motes: Motes) {
    this.root.name = 'Things from her table'; parent.add(this.root);
    const paint = new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0x887799, shininess: 60 }), shapes = [brush(), perfume(), powder(), shoe(), glass()];
    const thing = (): THREE.Group => {
      const mesh = new THREE.Group(); for (const shape of shapes) { const part = new THREE.Mesh(shape, paint); part.castShadow = true; part.visible = false; mesh.add(part); }
      mesh.visible = false; this.root.add(mesh); return mesh;
    };
    for (let i = 0; i < 3; i++) this.rolls.push({ mesh: thing(), kind: 0, s: 0, v: 0, t: 0, live: false, past: 0, side: 1, at: new THREE.Vector3(), was: new THREE.Vector3(), over: (_s, out) => out });
    for (let i = 0; i < 4; i++) {
      const mesh = thing();
      this.all.push({ mesh, kind: 0, from: new THREE.Vector3(), at: new THREE.Vector3(), was: new THREE.Vector3(), to: () => _a, t: 0, span: 1, high: 4, spin: new THREE.Vector3(), live: false, onLand: () => {} });
    }
  }
  /** From her hand to wherever `to` says it is by then, in `span` seconds. */
  hurl(kind: number, from: THREE.Vector3, to: () => THREE.Vector3, span: number, onLand: (at: THREE.Vector3) => void): void {
    const one = this.all.find(thing => !thing.live); if (!one) return;
    one.kind = kind; one.from.copy(from); one.at.copy(from); one.was.copy(from); one.to = to; one.t = 0; one.span = span; one.high = this.dice.range(3.4, 5); one.live = true; one.onLand = onLand;
    one.spin.set(this.dice.range(5, 11) * this.dice.sign(), this.dice.range(-4, 4), this.dice.range(-3, 3));
    one.mesh.children.forEach((part, i) => { part.visible = i === kind; }); one.mesh.visible = true;
  }
  /** Let one roll down a line of hers: `v` along it, toward him; `over` says where the top of it is at `s`. */
  roll(kind: number, s: number, v: number, over: (s: number, out: THREE.Vector3) => THREE.Vector3): void {
    const one = this.rolls.find(thing => !thing.live); if (!one) return;
    Object.assign(one, { kind, s, v, over, live: true, t: 0, past: 0, side: -one.side }); one.mesh.children.forEach((part, i) => { part.visible = i === kind; }); one.mesh.visible = true;
    this.place(one); one.was.copy(one.at);
  }
  private place(one: Rolling): void {
    one.over(one.s, one.at); one.at.y += .82 + Math.abs(Math.sin(one.t * 7)) * .22;
    // (what he has cleared bounces off her hair and into the sea, out of the lens's way)
    if (one.past > 0) { one.at.x += one.side * one.past * 11; one.at.y += one.past * (5 - one.past * 13); }
  }
  /** `carried` is how far the train has come this step: what has just left her hand goes with it. */
  step(dt: number, carried: number, riderS = -1e9): void {
    for (const one of this.rolls) {
      if (!one.live) continue;
      one.t += dt; one.s -= one.v * dt; if (one.past > 0 || one.s < riderS - .9) one.past += dt;
      one.was.copy(one.at); this.place(one);
      if (one.past > 1.1) { one.live = false; one.mesh.visible = false; }
    }
    for (const one of this.all) {
      if (!one.live) continue;
      one.t += dt; one.was.copy(one.at); one.from.z -= carried * (1 - clamp(one.t / one.span, 0, 1));
      const u = clamp(one.t / one.span, 0, 1); one.at.lerpVectors(one.from, one.to(), u); one.at.y += Math.sin(u * Math.PI) * one.high;
      if (u >= 1) { one.live = false; one.mesh.visible = false; this.smash(one); one.onLand(one.at); }
    }
  }
  private smash(one: { at: THREE.Vector3; kind: number }): void {
    const { x, y, z } = one.at, tint = [0xf0b64a, 0x72e0d2, 0xff9ac4, 0xe0246e, 0xbfd8ff][one.kind];
    this.motes.burst(x, y + .3, z, { count: 22, speed: 9, size: .22, up: 6, color: tint, to: 0x4a2350, life: 1, spread: .6, along: 6 });
    voice.smash(one.kind);
  }
  clear(): void { for (const one of [...this.all, ...this.rolls]) { one.live = false; one.mesh.visible = false; } }
  /** What rolls bursts where it is: he hopped it, or it hit him. */
  burst(one: Rolling): void { one.live = false; one.mesh.visible = false; this.smash(one); }
  fumble(): void { for (const one of this.all) if (one.live) { one.live = false; one.mesh.visible = false; this.smash(one); } }
  get flying(): { x: number; s: number; left: number }[] { return this.all.filter(one => one.live).map(one => { const to = one.to(); return { x: to.x, s: -to.z, left: one.span - one.t }; }); }
  present(alpha: number): void {
    for (const one of this.rolls) if (one.live) { one.mesh.position.lerpVectors(one.was, one.at, alpha); one.mesh.rotation.set(one.t * (one.v + 6) / .8, Math.sin(one.t * 5) * .2, 0); }
    for (const one of this.all) if (one.live) { one.mesh.position.lerpVectors(one.was, one.at, alpha); const t = one.t; one.mesh.rotation.set(one.spin.x * t, one.spin.y * t, one.spin.z * t); }
  }
  dispose(): void { this.root.removeFromParent(); disposeTree(this.root); }
}

const GOLD = 0xf0b64a, PLUM = 0x8a1f6b;
function brush(): THREE.BufferGeometry {
  const kit = new Kit(); kit.block(.9, 1.25, .3, .14, PLUM, { y: .7 }).block(.26, 1.5, .24, .08, GOLD, { y: -.55 }).ball(.22, GOLD, { y: -1.35 }, [10, 8]);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 5; j++) kit.tube(.025, .035, .34, 5, 0xf3e6ee, { x: -.28 + i * .19, y: .26 + j * .22, z: .3, rx: Math.PI / 2 }); return kit.build();
}
function perfume(): THREE.BufferGeometry { return new Kit().block(1.15, 1.2, .62, .2, 0x52cdbd).block(.4, .3, .34, .06, GOLD, { y: .74 }).ball(.34, 0xff7db4, { x: .62, y: .96 }, [10, 8]).tube(.05, .05, .5, 6, GOLD, { x: .3, y: .9, rz: Math.PI / 2 }).build(); }
function powder(): THREE.BufferGeometry { return new Kit().tube(.86, .82, .6, 20, 0xffc2da).tube(.92, .92, .16, 20, GOLD, { y: .3 }).ball(.62, 0xfff3f8, { y: .5, sy: .6 }, [12, 9]).build(); }
function shoe(): THREE.BufferGeometry { return new Kit().block(.52, .24, 1.0, .1, 0xe0246e, { z: .42, y: -.24 }).block(.5, .2, .95, .08, 0xe0246e, { z: -.32, y: .1, rx: .72 }).block(.48, .5, .42, .1, 0xe0246e, { z: -.72, y: .56 }).tube(.09, .05, 1.0, 7, GOLD, { z: -.82, y: -.02 }).ball(.16, GOLD, { z: .8, y: -.08 }, [8, 6]).build(); }
function glass(): THREE.BufferGeometry { return new Kit().tube(.78, .78, .16, 22, GOLD, { y: .55, rx: Math.PI / 2 }).tube(.64, .64, .2, 22, 0xd6ecff, { y: .55, rx: Math.PI / 2 }).block(.22, 1.1, .16, .06, GOLD, { y: -.72 }).ball(.18, 0xff4f9e, { y: -1.3 }, [8, 6]).build(); }
