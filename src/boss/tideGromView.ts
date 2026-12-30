import * as THREE from 'three';
import { characterElasticityAmplitudes } from '../animation/elasticity';
import { BoneSet, Spring } from './tideBones';
import { CLIMB_RIM, HEIR, HOP_GATHER } from './tideGromMoves';
import { BUCKET_RIG, GROM_RIG, GromBody, URCHIN_RIG, wrap, type Channel, type Ground, type GromPose } from './tideGromRig';
import { TideArcs } from './tideMarks';
import { rigPlan, type RigSpec } from './tideProxy';
import { BAND_RIG } from './tideRegalia';
import { SkinSlot } from './tideSkin';
import type { GromAct, GromState, StoolState, TidePart, TideScene } from './tideTypes';

// THE GROMS, as they are seen: what each of them is about, said with the whole of its body. Where one is and which way it faces
// is the fight's (its hops are in `at` already); what is made here is how it gathers for a thing, what of it arrives first, and how
// long the rest goes on wobbling.
//
// From the lens a grom is a finger's breadth tall. So each act is one plain shape: a ball about to go, a plank in the air, a heap
// on its bottom, a star. And the one thing about it that kills has the one colour that says so, in its eyes, for as long as it
// gathers for it and while it flies, and not a moment longer.

export const RIGS: readonly RigSpec[] = [GROM_RIG, BUCKET_RIG, URCHIN_RIG];

const POOL = 8;
/** How much longer and shorter a jump makes anybody, by the game's own table; drawn larger, for a thing this small. */
const [TRUNK] = characterElasticityAmplitudes('jump'), [, , , , GIVE] = characterElasticityAmplitudes('land'), LONG = TRUNK * 2.6, SHORT = GIVE * 2;
/** Dizzy: the share of it that is spent on its bottom, and how long it slides first, having come in flat (s). */
const SITS = .76, SLIDES = .17;
/** The last of a flat one (s). */
const GOES = .13;

const { clamp, lerp } = THREE.MathUtils;
const smooth = (x: number): number => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
/** 0 before `a` and after `b`, and 1 in between them, soft on both sides. */
const during = (a: number, b: number, x: number, soft = .06): number => smooth((x - a) / soft) * (1 - smooth((x - b) / soft));
const TAU = Math.PI * 2;

/** What is known of one of them in this step, for the act to make a pose of. */
interface Told { t: number; u: number; span: number; /** Its own time: no two of them breathe together. */ clock: number; /** How fast it goes up (m/s), and over how high a floor it is (m). */ up: number; high: number; /** The rider, from where it looks: to its left, and above it (rad). */ aside: number; above: number; /** What it was about before. */ last: GromAct; id: number; urchin: boolean }
type Act = (w: GromPose, o: Told, p: Puppet) => void;

const arms = (w: GromPose, x: number, y: number, z: number, rx = x, ry = y, rz = z): void => { w.lx = x; w.ly = y; w.lz = z; w.rx = rx; w.ry = ry; w.rz = rz; };
const legs = (w: GromPose, x: number, y: number, z: number, rx = x, ry = y, rz = z): void => { w.flx = x; w.fly = y; w.flz = z; w.frx = rx; w.fry = ry; w.frz = rz; };
const mouth = (w: GromPose, wide: number, open: number): void => { w.wide = wide; w.open = open; };
/** Its head, and the rest of the way its eyes, go to him. */
const watch = (w: GromPose, o: Told, k = 1): void => { w.look = clamp(o.aside * .75, -.95, .95) * k; w.gx = clamp(o.aside - w.look, -.45, .45); w.nod -= clamp(o.above, -.4, .55) * .55 * k; w.gy = clamp(o.above * .5, -.3, .35); };
/** Up and down on the spot for joy; or on somebody. */
const jumping = (w: GromPose, o: Told): void => {
  const k = Math.sin(o.clock * 13 + o.id);
  if (o.high > .02) { w.long = LONG * clamp(o.up / 3, -.4, 1); arms(w, .24 + .05 * k, .22 + .05 * k, .02, .24 - .05 * k, .22 - .05 * k, .02); legs(w, .07, -.17, .03); w.toes = .7; } else { w.drop = .11; w.long = -SHORT * .7; arms(w, .23, .06, .06); }
  mouth(w, .95, 1.5);
};

const ACTS: Record<GromAct, Act> = {
  off: () => { /* nobody sees it */ },

  perch: (w, o) => { if (o.t < 1.1) { w.look = .7 * Math.sin(o.t * 4.2); w.tilt = .15 * Math.sin(o.t * 4.2); w.gx = .3 * Math.sin(o.t * 4.2 + .6); w.drop = .03; } else { jumping(w, o); w.nod = .3; } },

  // Two pulls up the bark, one hand and then the other; its belly on the rim, legs in the air; and up.
  climb: (w, o) => {
    const { u } = o;
    if (u < CLIMB_RIM) {
      const pull = u / CLIMB_RIM * 2, k = Math.sin(Math.PI * (pull % 1)), left = pull < 1, kick = Math.sin(o.t * 26);
      w.pitch = -.12; w.roll = (left ? 1 : -1) * .16 * k; w.long = LONG * (.35 + .5 * k); w.push = .06; w.nod = -.5; arms(w, .1, left ? .36 : .2, .2, .1, left ? .2 : .36, .2);
      legs(w, .05, -.17 + .05 * kick, .05, .05, -.17 - .05 * kick, .05); mouth(w, .5, .6); w.gy = .3;
    } else {
      const over = (u - CLIMB_RIM) / (1 - CLIMB_RIM), lies = during(-.2, .5, over, .3); w.pitch = 1.25 * lies; w.drop = .1 * lies; w.long = LONG * .5 * lies - SHORT * .4 * smooth((over - .6) / .3); w.nod = -.8 * lies;
      arms(w, .26, .1 * lies - .1, .12); legs(w, .06, -.22, -.06 + .14 * Math.sin(o.t * 30), .06, -.22, -.06 - .14 * Math.sin(o.t * 30)); w.toes = 1; mouth(w, .7, .5);
    }
  },

  // It cannot keep still: bobs on its toes, tail going, its head first on this side and then on that.
  idle: (w, o, p) => {
    const bob = .5 - .5 * Math.cos(o.clock * 7.2); w.drop = .02 + .035 * bob; w.long = .05 * (1 - bob) - .03; w.skull = -.02 * bob; w.taily = .45 * Math.sin(o.clock * 9.4); w.tailp = .1; w.nod = .05; w.tilt = p.whim * .2; w.roll = .05 * Math.sin(o.clock * 3.6); w.sway = .012 * Math.sin(o.clock * 3.6);
    arms(w, .2, -.13 + .05 * bob, .06, .2, -.13 + .05 * (1 - bob), .06); mouth(w, .9, .5 + .25 * smooth(Math.sin(o.clock * 1.9))); watch(w, o);
    if (o.urchin) { w.bristle = .12 + .08 * Math.sin(o.clock * 3); w.slant = .22; w.lidl = w.lidr = .22; mouth(w, .75, .3); }
  },

  // Down, arms back, a look at where it goes; long off its toes, arms out like wings; small at the top; feet first.
  hop: (w, o) => {
    const start = o.span * HOP_GATHER, small = o.span < .6 ? .5 : 1;
    if (o.t < start) { const k = smooth(o.t / start * 1.7), go = smooth((o.t - start * .78) / (start * .22)); w.drop = (.02 + .15 * k) * (1 - go) * small; w.long = -SHORT * k * (1 - go) * small + LONG * go * .5; w.pitch = .3 * k * small; w.nod = -.32 * k; arms(w, .15, -.06, -.2 * k); w.tailp = .5 * k; mouth(w, .6, .35); w.gy = .2; return; }
    const v = (o.t - start) / (o.span - start), flap = Math.sin(o.t * 34) * .05; w.long = LONG * (v < .5 ? 1 - v * 2.2 : .28 * smooth((v - .55) / .3)) * small; w.pitch = lerp(.3, -.22, smooth(v * 1.15)); w.nod = lerp(-.25, .3, v);
    arms(w, .23, lerp(.02, .2, v) + flap, -.02, .23, lerp(.02, .2, v) + flap, -.02); const tuck = Math.sin(Math.PI * v); legs(w, .05, -.21 + .1 * tuck - .03 * v, lerp(-.1, .1, v)); w.toes = lerp(1.1, -.05, v); mouth(w, .9, 1.1); w.lidl = w.lidr = 0;
  },

  // A cat behind a sofa: low in front, high behind, a wiggle; then it holds its breath.
  crouch: (w, o) => {
    const k = smooth(o.u * 3), still = smooth((o.u - .78) / .12), wiggle = Math.sin(o.t * 21) * k * (1 - still); w.drop = .19 * k; w.long = -SHORT * k - .06 * still; w.pitch = .5 * k; w.skull = -.08 * k; w.push = -.05 * k - .05 * still; w.sway = .035 * wiggle; w.roll = .12 * wiggle; w.turn = .1 * wiggle; w.taily = .7 * wiggle; w.tailp = .5 * k;
    watch(w, o); w.nod -= .42 * k; arms(w, .22, lerp(-.12, .02, k), .1 - .32 * k); w.lidl = w.lidr = .34 * k; w.slant = .5 * k; w.crown = -.12 * k; w.brim = -.1 * k; mouth(w, .8, .3 + .1 * still); w.bristle = k * .75 + .55 * still;
  },
  // All of it one way.
  lunge: (w, o) => {
    w.pitch = 1.38; w.drop = .1; w.long = LONG * (1.5 - .8 * o.u); w.skull = .08; w.nod = -.95; arms(w, .1, .36, .1); legs(w, .04, -.27, -.03 + .03 * Math.sin(o.t * 50), .04, -.27, -.03 - .03 * Math.sin(o.t * 50)); w.toes = 1.35; w.lidl = w.lidr = .12; w.slant = .45; mouth(w, 1.05, 1.7); w.bristle = 1; w.brim = .45; w.tailp = -.2; w.taily = .3 * Math.sin(o.t * 40);
  },
  // In on its belly, or down on its bottom. There it sits, and the world goes round.
  dizzy: (w, o) => {
    const flat = o.last === 'lunge' ? 1 - smooth((o.t - SLIDES * .6) / (SLIDES * .8)) : 0, up = smooth((o.u - SITS) / .16), sits = (1 - flat) * (1 - up), a = o.t * 8.4, k = 1 - .45 * o.u;
    w.pitch = 1.3 * flat - .2 * sits; w.drop = .16 * flat + .15 * sits; w.long = -SHORT * .55 * flat - .06 * sits; w.push = -.06 * sits; w.nod = -.55 * flat + .3 * k * Math.cos(a) * (1 - up); w.tilt = .38 * k * Math.sin(a) * (1 - up); w.lean = .14 * k * Math.sin(a - .5) * (1 - up); w.bend = .1 * Math.cos(a - .5) * sits;
    arms(w, .24, lerp(-.16, .3, flat), .06, .24, lerp(-.16, .3, flat), .06); legs(w, .08, lerp(-.1, -.24, flat), lerp(.26, -.05, flat)); w.toes = lerp(-.85, 1.2, flat); w.gx = .5 * Math.cos(a * 1.4); w.gy = .4 * Math.sin(a * 1.4); w.lidl = .5 - .2 * up; w.lidr = .22; w.slant = -.28 * (1 - up); mouth(w, .55, .55); w.cock = .22 * (1 - up); w.bristle = -.1;
  },

  tossed: (w, o) => { const k = Math.sin(o.t * 27); w.long = LONG * clamp(o.up / 9, -.2, 1.1); arms(w, .27, .12 + .16 * k, .03, .27, .12 - .16 * k, .03); legs(w, .1, -.2 + .05 * k, .1 * k, .1, -.2 - .05 * k, -.1 * k); w.toes = .8; w.lidl = w.lidr = -.1; mouth(w, .9, 2.1); w.nod = -.15; w.gx = .3 * k; w.bristle = .5; },
  spun: (w, o) => { w.long = LONG * .5; arms(w, .36, .05, -.02); legs(w, .17, -.18, 0); w.toes = .9; w.lidl = w.lidr = -.1; mouth(w, .9, 2.2); w.nod = -.1; w.bristle = .6; w.gx = .4 * Math.cos(o.t * 16); w.gy = .4 * Math.sin(o.t * 16); },
  // A pancake with two eyes and a hat.
  flat: (w) => { w.drop = .3; w.long = -.8; w.skull = -.66; w.crown = -.72; w.brim = .12; arms(w, .3, -.02, .03); w.lidl = w.lidr = -.1; mouth(w, 1.35, .3); w.gy = .5; w.nod = .06; w.bristle = -.3; },
  cheer: (w, o) => { jumping(w, o); watch(w, o, .8); w.lidl = w.lidr = .42; w.slant = -.3; },

  // Got it. Up it goes with its hands in the air.
  gulped: (w, o) => { const k = Math.sin(o.t * 30); w.long = LONG * 1.1; arms(w, .13 + .05 * k, .33, .05, .13 - .05 * k, .33, .05); legs(w, .05, -.24, 0); w.nod = -.6; mouth(w, .8, 2.1); w.lidl = w.lidr = -.1; w.gy = .4; w.toes = 1.2; },
  // Both hands where it hurts.
  yelp: (w, o) => { const k = o.t * 24, first = 1 - smooth(o.t / .16); w.long = LONG * (.3 + 1.2 * first); w.pitch = .35; w.nod = -.35; arms(w, .02, -.34, -.24); legs(w, .06, -.17 + .06 * Math.sin(k), .13 * Math.cos(k), .06, -.17 - .06 * Math.sin(k), -.13 * Math.cos(k)); mouth(w, .75, 2.2); w.lidl = w.lidr = -.15; w.slant = -.35; },

  // Under it, with only its feet to be seen; up with both hands; and then, since that is what kings do, its belly.
  heir: (w, o) => {
    const { t } = o, up = smooth((t - HEIR.push + .06) / .24), proud = smooth((t - HEIR.push - .45) / .3), back = during(HEIR.slap - .42, HEIR.slap - .17, t, .12), on = during(HEIR.slap - .17, HEIR.slap + .16, t, .1);
    w.drop = lerp(.17, .01, up); w.long = lerp(-SHORT * 1.1, LONG * .25, up) + .05 * proud; w.skull = -.12 * (1 - up); w.pitch = -.1 * proud; w.nod = lerp(.2, -.12, up) + .3 * on; w.gy = .2 * up;
    const push = up * (1 - proud); arms(w, lerp(lerp(.12, .2, push), .24, proud), lerp(lerp(-.05, .3, push), -.12, proud), lerp(.12, .02, proud), lerp(lerp(lerp(.12, .2, push), .24, proud), lerp(.36, -.16, on), Math.max(back, on)), lerp(lerp(lerp(-.05, .3, push), -.12, proud), lerp(.12, -.17, on), Math.max(back, on)), lerp(lerp(.12, .02, proud), lerp(.06, .37, on), Math.max(back, on)));
    mouth(w, lerp(.5, 1, up), lerp(.3, .7, up) + .7 * on); w.lidl = w.lidr = lerp(.5, .06, up) + .3 * proud * (1 - on); w.crown = -.55; w.brim = -.5; w.taily = .5 * proud * Math.sin(o.clock * 10);
  },
};

const SHUT_UP: ReadonlySet<GromAct> = new Set<GromAct>(['lunge', 'tossed', 'spun', 'yelp', 'gulped', 'climb']);
/** How much faster than usual it is about a thing. */
const QUICK: Partial<Record<GromAct, number>> = { lunge: 2, crouch: 1.15, flat: 1.7, gulped: 1.4, yelp: 1.5, tossed: 1.3, spun: 1.4, dizzy: 1.1, heir: 1.5 };

/** One of the pool: its body, and what is needed to make up its mind for it. */
class Puppet {
  readonly body = new GromBody();
  private serial = -1; act: GromAct = 'off'; private last: GromAct = 'off';
  private clock: number; private seed: number; private blink = 1; private shy = 0; whim = 0; private fancy = 1;
  private readonly was = new THREE.Vector3(); private readonly heading = new Spring(); private to = 0; private readonly at = new THREE.Vector3();
  private worn: GromState['kind'] | null = null; private up = 0; private floor = 0; private down = true;
  /** How far over it has gone in the air, and round. */
  private over = 0; private round = 0; private ground: Ground = { stool: -1, at: new THREE.Vector3(), turn: new THREE.Quaternion(), lie: new THREE.Quaternion() };
  heat = 0; heatWas = 0; spines = 0; private size = 1; private sizeWas = 1;

  constructor(readonly id: number) { this.clock = id * 1.73; this.seed = Math.imul(id + 3, 0x9e3779b1) | 1; this.body.root.visible = false; }
  private dice(): number { let n = this.seed; n ^= n << 13; n ^= n >>> 17; n ^= n << 5; this.seed = n; return (n >>> 0) / 4294967296; }
  get shown(): boolean { return this.act !== 'off'; }

  step(dt: number, g: GromState, scene: TideScene): void {
    const { body } = this, w = body.want, fresh = g.serial !== this.serial, hidden = this.act === 'off';
    if (fresh) { this.last = this.act; this.act = g.act; this.serial = g.serial; }
    body.root.visible = g.act !== 'off'; if (g.act === 'off') { this.heat = this.heatWas = 0; return; }
    const gone = hidden || this.was.distanceToSquared(g.at) > 4; if (gone || this.worn !== g.kind) body.wear(this.worn = g.kind); if (gone) { this.over = this.round = this.up = 0; this.to = g.yaw; this.heading.set(g.yaw); this.was.copy(g.at); this.floor = g.at.y; }
    if (fresh && (g.act === 'perch' || g.act === 'cheer' && this.down)) this.floor = g.at.y;
    this.clock += dt; this.at.copy(g.at);
    const falls = this.up; if (dt > 0) this.up = clamp((g.at.y - this.was.y) / dt, -30, 30); this.was.copy(g.at);
    const high = this.stand(g, scene), down = this.feet(g, high);

    const { rider } = scene, dx = rider.at.x - g.at.x, dz = rider.at.z - g.at.z; this.to += wrap(g.yaw - this.to); const from = this.heading.x; this.heading.step(this.to, 7.5, .82, dt); this.heading.x = from + clamp(this.heading.x - from, -9 * dt, 9 * dt); this.heading.v = clamp(this.heading.v, -9, 9);
    const o = told; o.t = g.t; o.span = Math.max(.01, g.span); o.u = clamp(g.t / o.span, 0, 1); o.clock = this.clock; o.up = this.up; o.high = high; o.aside = wrap(Math.atan2(dx, dz) - g.yaw); o.above = Math.atan2(rider.at.y + 1.2 - g.at.y - .9, Math.max(.8, Math.hypot(dx, dz))); o.last = this.last; o.id = this.id; o.urchin = g.kind === 'urchin';
    body.relax(); ACTS[g.act](w, o, this);
    this.little(dt, g, w);
    // What was in the air comes down: legs, belly, head and hat, one after the other.
    if (down && !this.down || fresh && g.act === 'dizzy' && this.last !== 'lunge') this.landed(Math.min(11, -falls));
    if (fresh) this.begins(g);
    this.down = down; this.turnOver(dt, g);
    body.solve(dt, g.at, this.heading.x, down, this.ground, (QUICK[g.act] ?? 1) * (o.urchin ? .88 : 1));
    this.heatWas = this.heat; this.heat = g.heat; this.sizeWas = this.size; this.size = g.act === 'flat' ? Math.max(.02, 1 - smooth((g.t - g.span + GOES) / GOES)) : 1;
    if (gone) { body.snap(g.at, this.heading.x, down, this.ground); this.heatWas = this.heat; this.sizeWas = this.size; }
  }

  /** What it stands on, or over; and how high over that it is. */
  private stand(g: GromState, scene: TideScene): number {
    let best: StoolState | null = null, high = 0, near = .55;
    for (const s of scene.stools) {
      if (s.state !== 'whole' || Math.hypot(s.at.x - g.at.x, s.at.z - g.at.z) > s.r + .1) continue;
      _q.setFromEuler(_e.set(s.tiltX, 0, s.tiltZ)); const h = _v.copy(g.at).sub(s.at).applyQuaternion(_q.invert()).y; if (h > -.35 && h < near) { near = h; best = s; high = h; }
    }
    const under = this.ground;
    if (best) { (under as { stool: number }).stool = best.id; under.at.copy(best.at); under.lie.setFromEuler(_e.set(best.tiltX, 0, best.tiltZ)); under.turn.copy(under.lie).multiply(_q.setFromAxisAngle(UP, best.turn)); return Math.max(0, high); }
    (under as { stool: number }).stool = -1; if (g.act !== 'perch' && g.act !== 'cheer') this.floor = g.at.y; under.at.set(0, this.floor, 0); under.lie.identity(); under.turn.identity(); return Math.max(0, g.at.y - this.floor);
  }
  private feet(g: GromState, high: number): boolean {
    switch (g.act) {
      case 'idle': case 'crouch': case 'flat': case 'heir': return true;
      case 'hop': return g.t < g.span * HOP_GATHER;
      case 'climb': return g.t > g.span * .94;
      case 'dizzy': return g.t > g.span * (SITS + .08);
      case 'perch': case 'cheer': return high < .025;
      default: return false;
    }
  }

  private landed(speed: number): void { if (speed < .5) return; const { body } = this; body.kick('drop', speed * 1.05); body.kick('long', -speed * 1.7); body.kick('skull', -speed * 1.15); body.kick('crown', -speed * 1.4); body.kick('brim', -speed * 1.6); body.kick('ly', -speed * .8); body.kick('ry', -speed * .8); body.kick('tailp', -speed * 1.2); }
  /** The first of an act, where it is a knock and not a thought. */
  private begins(g: GromState): void {
    const { body } = this, all = (o: Partial<Record<Channel, number>>): void => { for (const n in o) body.kick(n as Channel, o[n as Channel]!); };
    if (g.act === 'lunge') all({ long: 9, brim: 5, bristle: 6 }); if (g.act === 'tossed') all({ long: 6, hat: 2.4, brim: -6 }); if (g.act === 'spun') all({ hat: 3, long: 5, skull: -4 }); if (g.act === 'yelp') all({ long: 12, hat: 4.5, skull: 5 });
    if (g.act === 'flat') all({ long: -14, skull: -12, crown: -16, brim: 6, drop: 6 }); if (g.act === 'heir') all({ long: -8, skull: -7, drop: 3 }); if (g.act === 'gulped') all({ long: 8, hat: 3.4 }); if (g.act === 'dizzy' && this.last === 'lunge') all({ long: -9, skull: -9, brim: -4 });
  }

  /** What it does without thinking: blinks, tilts its head, and lets its hat and its tail come after it. */
  private little(dt: number, g: GromState, w: GromPose): void {
    if ((this.blink -= dt) < 0) { this.shy = .11; this.blink = 1.2 + 2.6 * this.dice(); } this.shy = Math.max(0, this.shy - dt); if (this.shy > 0 && g.act !== 'dizzy' && g.heat < .1) w.lidl = w.lidr = 1;
    if ((this.fancy -= dt) < 0) { this.whim = this.dice() * 2 - 1; this.fancy = .7 + 1.3 * this.dice(); }
    if (g.act !== 'flat') { const v = clamp(this.up, -9, 9); w.brim += -v * .055; w.tailp += -v * .05; w.hat += Math.max(0, -v - 3) * .022; w.crown += clamp(v * .008, -.05, .06); }
    if (g.act === 'heir' && g.t < .5) this.shy = 0; // (nobody sees them)
    if (SHUT_UP.has(g.act)) this.shy = 0;
    if (g.act === 'heir' && g.t >= HEIR.slap && g.t - dt < HEIR.slap) { this.body.kick('long', -3.4); this.body.kick('push', -.9); this.body.kick('skull', 2.6); }
  }

  /** Head over heels, and round: whole turns, so that one that comes down does so on its feet, or near them. */
  private turnOver(dt: number, g: GromState): void {
    if (g.act === 'tossed') { const left = g.span - g.t, goal = g.span > .7 || this.over > 1 ? TAU : 0; if (left > dt) this.over += (goal - this.over) * Math.min(1, dt / left); else this.over = goal; }
    else if (g.act === 'spun') { this.round += dt * 12; this.over += dt * 3.6; }
    else if (g.act === 'yelp') { this.round += dt * 5; this.over += dt * 1.2 * smooth((g.t - .4) / .3); }
    else if (g.act === 'gulped') this.round += dt * 6;
    else { this.over = upright(this.over, dt); this.round = upright(this.round, dt); }
    this.body.tumble.setFromEuler(_e.set(this.over * (this.id % 2 ? 1 : -1), this.round * (this.id % 2 ? 1 : -1), 0, 'YXZ'));
  }

  present(alpha: number): void { const { root } = this.body, k = lerp(this.sizeWas, this.size, alpha); this.body.present(alpha); root.scale.setScalar(k); root.visible = k > .03; root.position.copy(this.at).multiplyScalar(1 - k); }
  forget(): void { this.serial = -1; this.act = this.last = 'off'; this.down = true; this.size = this.sizeWas = 1; this.up = 0; }
}
/** Back the right way up, the short way, and no faster than can be followed. */
function upright(a: number, dt: number): number { const left = wrap(a), by = Math.min(Math.abs(left) * (1 - Math.exp(-16 * dt)), 11 * dt); return Math.abs(left) < 1e-3 ? 0 : left - Math.sign(left) * by; }
const told: Told = { t: 0, u: 0, span: 1, clock: 0, up: 0, high: 0, aside: 0, above: 0, last: 'off', id: 0, urchin: false };

// ---- what is seen of its temper: not skin, so that no skin can hide it

/** An eye all of light. It lies over the white of it, and over the pupil, which stands out of that, a little higher and in finer facets, or that would show through in rags; and all of it under the lid, whose own facets come down to .1756 m. */
const hotEye = (): THREE.LatheGeometry => new THREE.LatheGeometry([180, 150, 125, 105, 90, 75, 62, 52, 46, 40, 34, 28, 22, 16, 10, 5, 0].map(a => { const t = a * Math.PI / 180, r = a < 50 ? .1753 : .172; return new THREE.Vector2(Math.sin(t) * r, Math.cos(t) * r); }), 36);
const hotVertex = /* glsl */`
attribute vec4 aAt; attribute vec4 aWay; varying float vOut; varying float vHeat;
void main() {
  // Its pole looks where the eye does; how it is turned about that is all one.
  vec3 to = aWay.xyz, side = normalize(cross(to, abs(to.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.)));
  vOut = normalize(position).y; vHeat = aWay.w; gl_Position = projectionMatrix * modelViewMatrix * (aAt + vec4(side * position.x + to * position.y + cross(side, to) * position.z, 0.));
}`;
const hotFragment = /* glsl */`
varying float vOut, vHeat; uniform float uTime;
void main() {
  // From the middle of the eye outward, till there is nothing else in it.
  float open = mix(1.02, -1., pow(vHeat, .7)); if (vOut < open) discard;
  float beat = .5 + .5 * sin(uTime * 34.), core = smoothstep(.78, .97, vOut);
  gl_FragColor = vec4(mix(vec3(1., .17, .006), vec3(1., .80, .42), core * (.55 + .45 * beat) * smoothstep(.3, .9, vHeat)), 1.);
  #include <colorspace_fragment>
}`;
const glowVertex = /* glsl */`
attribute vec4 aAt; varying vec2 vAt; varying float vHeat;
void main() { vAt = position.xy; vHeat = aAt.w; vec4 c = modelViewMatrix * vec4(aAt.xyz, 1.); c.xy += position.xy * mix(.4, .68, vHeat); c.xyz *= 1. + .62 / min(-1., c.z); gl_Position = projectionMatrix * c; }`;
const glowFragment = /* glsl */`
varying vec2 vAt; varying float vHeat;
void main() { float r = length(vAt), k = pow(max(0., 1. - r), 1.8) * vHeat * .72; if (k < .004) discard; gl_FragColor = vec4(vec3(1., .17, .006) * k, 1.);
  #include <colorspace_fragment>
  gl_FragColor.a = min(1., k * .7); }`;

export class TideGromView implements TidePart {
  readonly root = new THREE.Group();
  readonly ready: Promise<void>;
  private readonly pool = Array.from({ length: POOL }, (_, i) => new Puppet(i));
  private readonly arcs = new TideArcs(POOL);
  private readonly hot: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>; private readonly glow: THREE.Mesh<THREE.InstancedBufferGeometry, THREE.ShaderMaterial>;
  private readonly hotAt = attr(POOL * 2); private readonly hotWay = attr(POOL * 2); private readonly glowAt = attr(POOL);
  private readonly hoop: { set: BoneSet; slot: SkinSlot }; private hooped = false; private readonly rolls = new THREE.Vector3(1, 0, 0); private readonly hoopWas = new THREE.Vector3(); private readonly lid = new Spring(); private readonly rides = new Spring(.55);
  private time = 0; private dt = 0;

  constructor() {
    this.root.name = 'King Tide groms';
    const eye = new THREE.InstancedBufferGeometry().copy(hotEye() as unknown as THREE.InstancedBufferGeometry); eye.setAttribute('aAt', this.hotAt); eye.setAttribute('aWay', this.hotWay); eye.instanceCount = 0;
    const card = new THREE.InstancedBufferGeometry(); card.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); card.setIndex([0, 1, 2, 0, 2, 3]); card.setAttribute('aAt', this.glowAt); card.instanceCount = 0;
    const uniforms = { uTime: { value: 0 } };
    this.hot = new THREE.Mesh(eye, new THREE.ShaderMaterial({ name: 'tide-hot', vertexShader: hotVertex, fragmentShader: hotFragment, uniforms, toneMapped: false, fog: false })); this.hot.name = 'Hot eyes';
    this.glow = new THREE.Mesh(card, new THREE.ShaderMaterial({ name: 'tide-hot-glow', vertexShader: glowVertex, fragmentShader: glowFragment, transparent: true, depthWrite: false, toneMapped: false, fog: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); this.glow.name = 'Glow of them'; this.glow.renderOrder = 8;
    for (const m of [this.hot, this.glow]) { m.frustumCulled = false; m.visible = false; m.userData.visualOnly = true; }
    const set = new BoneSet(rigPlan(BAND_RIG)); this.hoop = { set, slot: new SkinSlot(BAND_RIG, set) }; set.object.visible = false;
    this.root.add(...this.pool.map(p => p.body.root), this.hot, this.glow, this.arcs.mesh, set.object);
    this.ready = Promise.all([...this.pool.map(p => p.body.ready), this.hoop.slot.ready]).then(() => undefined);
  }

  update(dt: number, scene: TideScene): void {
    this.time += dt; this.dt = dt;
    for (const [i, p] of this.pool.entries()) { const g = scene.groms[i]; if (g) p.step(dt, g, scene); }
    this.crown(dt, scene);
  }

  /** What is left of a crown: up in the air, along the sand on its rim, round and down; and then on somebody it is far too big for. */
  private crown(dt: number, scene: TideScene): void {
    const { band } = scene, { set } = this.hoop, on = band.state !== 'off', fresh = on && !this.hooped; set.object.visible = on; this.hooped = on; if (!on) return;
    const heir = this.pool.find(p => p.act === 'heir' && p.shown), at = _p.copy(band.at); if (fresh) this.hoopWas.copy(at);
    _v.subVectors(at, this.hoopWas).setY(0); if (_v.lengthSq() > 1e-6) this.rolls.lerp(_v.normalize(), .4).normalize(); this.hoopWas.copy(at);
    _q.setFromAxisAngle(_a.crossVectors(UP, this.rolls).normalize(), 0); // (which way it rolls: its hole is across that)
    if (band.state === 'worn') {
      const t = heir ? scene.groms[this.pool.indexOf(heir)].t : 0, back = smooth((t - HEIR.push + .02) / .22);
      this.lid.step(-1.02 * back, 4.4, .3, dt); this.rides.step(lerp(.5, .76, back), 5.5, .32, dt); at.y = band.at.y - .55 + this.rides.x; if (t <= dt * 1.5) this.rides.kick(-2.4);
      if (heir) { const yaw = scene.groms[this.pool.indexOf(heir)].yaw; at.addScaledVector(_a.set(Math.sin(yaw), 0, Math.cos(yaw)), -.36 * back); _q.setFromEuler(_e.set(this.lid.x, yaw, 0, 'YXZ')); }
    } else { const tip = Math.PI / 2 - band.lean; _q.setFromAxisAngle(this.rolls, tip).multiply(_r.setFromAxisAngle(UP, band.turn)); this.lid.set(0); this.rides.set(band.at.y); }
    if (band.state === 'worn' && !fresh) _q.copy(_r.copy(set.q[0]).slerp(_q, 1 - Math.exp(-26 * dt))); // (down flat, however it was turned)
    set.begin(); set.place('band_root', at, _q); set.commit(); if (fresh) set.snap();
  }

  present(alpha: number, scene: TideScene): void {
    const a = clamp(alpha, 0, 1), time = this.time - (1 - a) * this.dt; let n = 0, m = 0;
    for (const [i, p] of this.pool.entries()) {
      if (!p.shown) continue; p.present(a); const heat = lerp(p.heatWas, p.heat, a), g = scene.groms[i], [l, r] = p.body.eyes;
      if (g.kind === 'urchin' && g.act !== 'spun' && g.act !== 'flat') this.arcs.put((l.position.x + r.position.x) / 2, (l.position.y + r.position.y) / 2 + .02, (l.position.z + r.position.z) / 2, .92, g.act === 'climb' ? smooth(g.t / g.span * 2 - .8) : 1);
      if (heat < .01) continue;
      for (const e of [l, r]) { _v.set(0, 1, 0).applyQuaternion(e.quaternion); this.hotAt.setXYZW(n, e.position.x, e.position.y, e.position.z, 1); this.hotWay.setXYZW(n++, _v.x, _v.y, _v.z, heat); }
      this.glowAt.setXYZW(m++, (l.position.x + r.position.x) / 2, (l.position.y + r.position.y) / 2, (l.position.z + r.position.z) / 2, heat);
    }
    this.hot.geometry.instanceCount = n; this.glow.geometry.instanceCount = m; this.hot.visible = this.glow.visible = n > 0; this.hot.material.uniforms.uTime.value = time; if (n) this.hotAt.needsUpdate = this.hotWay.needsUpdate = this.glowAt.needsUpdate = true;
    this.arcs.draw(time); if (this.hoop.set.object.visible) this.hoop.set.present(a);
  }

  cut(scene: TideScene): void { for (const p of this.pool) p.forget(); this.hooped = false; this.update(0, scene); }
  dispose(): void {
    for (const p of this.pool) p.body.dispose(); this.hoop.slot.dispose(); this.hoop.set.dispose(); this.arcs.dispose();
    for (const m of [this.hot, this.glow]) { m.geometry.dispose(); m.material.dispose(); } this.root.removeFromParent();
  }
}

function attr(count: number): THREE.InstancedBufferAttribute { return new THREE.InstancedBufferAttribute(new Float32Array(count * 4), 4).setUsage(THREE.DynamicDrawUsage); }
const UP = new THREE.Vector3(0, 1, 0), _v = new THREE.Vector3(), _p = new THREE.Vector3(), _a = new THREE.Vector3(), _q = new THREE.Quaternion(), _r = new THREE.Quaternion(), _e = new THREE.Euler();
