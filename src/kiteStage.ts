import * as THREE from 'three';
import { kiteDramaElasticity } from './animation/elasticity';
import type { KiteDrama, KiteFatal } from './kiteDrama';
import { KITE_JOINTS, KitePicture, KitePuppet, KiteSpring, TRACK, WHEELS, kiteStance, type KiteStance } from './kitePuppet';
import type { KiteSwing } from './kiteRoute';
import type { KiteTowVisual } from './kiteTowVisual';
import { KiteWreck } from './kiteWreck';
import type { BreakApartStyle } from './character/breakApart';
import { KITE_FATE, type KiteFate } from './boss/encounter';
import type { SurfaceKind } from './puffs';
import type { WorldSolids } from './worldSolids';

const UP = new THREE.Vector3(0, 1, 0);
const TAU = Math.PI * 2;
const smooth = (x: number): number => { const t = THREE.MathUtils.clamp(x, 0, 1); return t * t * (3 - 2 * t); };
/** Up to 1 by `up`, held until `from`, gone by `off` (seconds). */
const beat = (t: number, up: number, from: number, off: number): number =>
  t < 0 || t >= off ? 0 : t < up ? smooth(t / up) : t < from ? 1 : 1 - smooth((t - from) / (off - from));

/** The step the game has just finished, as a picture needs it. */
export interface KiteStageFrame {
  dt: number; time: number;
  mode: 'tow' | 'foot' | 'dead';
  grounded: boolean; grinding: boolean;
  /** The wheels' contact, the way the route runs here and what is to the right of it. */
  pos: THREE.Vector3; forward: THREE.Vector3; right: THREE.Vector3;
  speed: number; climb: number; lateral: number;
  /** Height of the route here, and metres of flight still to come (0 on wheels). */
  road: number; flight: number;
}
export interface KiteContact { point: THREE.Vector3; normal: THREE.Vector3 }
/** What the picture may ask of the game. None of it changes the run. */
export interface KiteStageHost {
  readonly drama: KiteDrama; readonly swing: KiteSwing;
  rider(): THREE.Object3D | null;
  kite(): KiteTowVisual | null;
  ground(x: number, z: number, from: number): { y: number; normal: THREE.Vector3; mesh?: THREE.Object3D } | null;
  /** Where he will be seen to end up if the course has nothing under him: a street, or the sea. */
  below(at: THREE.Vector3): { y: number; wet: boolean } | null;
  wall(from: THREE.Vector3, to: THREE.Vector3, low: number, high: number): KiteContact | null;
  /** The press that has him under it. */
  press(at: THREE.Vector3): THREE.Box3 | null;
  sparks(count: number, colour: number, kick: number, at: THREE.Vector3): void;
  puff(preset: string, at: THREE.Vector3, count: number, strength: number, surface?: SurfaceKind): void;
  sound(name: string, volume: number, pitch: number): void;
  /** What the game's ragdoll is made from, and what it falls against. */
  joints(): readonly (THREE.Object3D | null)[];
  homes(): ReadonlyMap<THREE.Object3D, THREE.Vector3>;
  solids(): WorldSolids | null;
  throwBoard(velocity: THREE.Vector3, spin: THREE.Vector3): void;
  looseDeck(): THREE.Object3D | null;
  /** Knock it that way, at least this fast. */
  shoveDeck(away: THREE.Vector3, pace: number): void;
  shatter(style: BreakApartStyle, velocity: THREE.Vector3, origin?: THREE.Vector3): void;
  /** The drawn gloves take their fingers from the rig's. */
  gloves(): void;
  /** Close a hand (0 his right, 1 his left) round the bar: his own pose lets go of it as soon as he is dead. */
  grip(hand: number): void;
}

/** Everything a near miss can do to him, as [rate, damping]. Each beat only says where these would like to be; the
 * springs carry him there, past it and back, so one beat can cut into another without a jump. */
const SPRINGS = {
  // His trunk (radians): over to the right, over the front, chest round to the right.
  lean: [15, .5], pitch: [15, .55], twist: [18, .5],
  // His hips (metres): right, up, ahead.
  sway: [16, .55], rise: [21, .40], push: [16, .6],
  // The deck (radians): right edge down, nose down, nose to the right. (metres) Up.
  roll: [20, .5], nose: [21, .5], slew: [19, .5], sink: [18, .85],
  // The bar (metres): right, up, ahead. (radians) Right end down.
  barX: [22, .6], barY: [22, .5], barZ: [22, .6], barRoll: [21, .45],
  // Where he looks: right, down.
  look: [20, .85], nod: [20, .85],
  // Let go of the bar, right hand and left; off the deck, rear foot and front.
  open0: [40, 1], open1: [40, 1], rear: [32, .8], front: [32, .8],
  // Longer or shorter (-1..1, see kiteDramaElasticity).
  torso: [27, .38], arm0: [29, .4], arm1: [29, .4], legs: [29, .45],
  // Hung from the bar.
  fly: [13, 1], tuck: [15, .62], reach: [11, .75], swing: [8.4, .42], legSwing: [6.0, .30], deckSwing: [5.0, .27],
  trail: [7.5, .55], legTrail: [6.2, .42], plant: [26, .9],
  // Below the edge of the roof he missed.
  loose: [13, 1],
  // His skull, pressed flat (1: to half) or sprung out past its own shape.
  skull: [27, .30],
} as const;
type Channel = keyof typeof SPRINGS;
const CHANNELS = Object.keys(SPRINGS) as Channel[];

/** Off the bar at the end of the last flight: open off the line, wrapped tight, then long for the ground. */
const FLIP_OPEN = kiteStance({ spine: [-.25, 0, 0], chest: [-.15, 0, 0], arms: [-2.5, 0, .5], elbows: [-.2, 0, 0], legs: [-.5, 0, .12], knees: [.35, 0, 0] });
const FLIP_TUCK = kiteStance({ spine: [.55, 0, 0], chest: [.35, 0, 0], neck: [.2, 0, 0], arms: [-1.15, 0, .28], elbows: [-1.0, 0, 0], legs: [-2.05, 0, .2], knees: [2.25, 0, 0], feet: [.3, 0, 0] });
const FLIP_REACH = kiteStance({ spine: [.05, 0, 0], arms: [-.5, 0, 1.35], elbows: [-.35, 0, 0], legs: [-.55, 0, .14], knees: [.5, 0, 0], feet: [-.15, 0, 0] });

/**
 * WHAT NEARLY KILLS HIM, AND WHAT DOES. The movement code reports to KiteDrama; this draws it.
 *
 * It is the last thing done to the rider in a step, after contacts and bounds have been measured, and it is taken
 * off again before the next one (`restore`). With `on` false the course plays exactly the same.
 */
export class KiteStage {
  on = true;
  puppet: KitePuppet | null = null;
  readonly wreck: KiteWreck;
  readonly fate: KiteFates;
  private readonly picture = new KitePicture();
  private readonly s = Object.fromEntries(CHANNELS.map(c => [c, new KiteSpring(SPRINGS[c][0], SPRINGS[c][1])])) as Record<Channel, KiteSpring>;
  private readonly want = Object.fromEntries(CHANNELS.map(c => [c, 0])) as Record<Channel, number>;
  private wasGrounded = true; private fell = 0; private landAge = 9; private landForce = 0;
  private scrapeAge = 0;
  // How long he has been on the brink, which way it is, and how long since a wheel was last over it.
  private edgeHeld = 0; private edgeWay = 1; private edgeOff = 0; private sandAge = 0;
  private sandWas = 0; private bogged = false;
  // How far the wheels are let down into what he is on: all of them, and those on the side of a brink.
  private readonly give: [number, number] = [0, 0];
  private wall: KiteContact = { point: new THREE.Vector3(), normal: new THREE.Vector3() };
  private flipAge = -1; private flipTurn = 0;
  private readonly boardDrop = new THREE.Vector3(); private boardDropAge = 0;
  private chatter = 0;
  private flightAge = 0;
  // The press he is going under or has just been under: its underside a step ago and how fast that is coming down, and
  // how long since it struck.
  private press: THREE.Box3 | null = null; private pressOver = false; private pressLow = 0; private pressFall = 0; private pressIn = 0;
  private shockAge = 9;
  // The way things were drawn before any of this, in the world.
  private readonly hips = new THREE.Vector3(); private readonly shoulders = new THREE.Vector3();
  private readonly deck = new THREE.Vector3(); private readonly deckTurn = new THREE.Quaternion();
  private readonly headTurn = new THREE.Quaternion();
  private readonly ankle = [new THREE.Vector3(), new THREE.Vector3()]; private readonly ankleTurn = [new THREE.Quaternion(), new THREE.Quaternion()];
  private readonly knee = [new THREE.Vector3(), new THREE.Vector3()];
  private readonly bar = new THREE.Vector3(); private readonly barTurn = new THREE.Quaternion();
  private readonly away = [new THREE.Vector3(), new THREE.Vector3()] as const;
  private readonly palm = [0, 0];

  constructor(private readonly host: KiteStageHost) { this.wreck = new KiteWreck(host, this.picture); this.fate = new KiteFates(host, this.picture); }

  reset(): void {
    this.restore();
    for (const c of CHANNELS) this.s[c].stop();
    this.wreck.reset(); this.fate.reset(); this.picture.ready = false;
    this.wasGrounded = true; this.fell = this.landForce = this.scrapeAge = this.edgeHeld = this.edgeOff = this.sandAge = this.sandWas = this.give[0] = this.give[1] = 0;
    this.landAge = this.shockAge = 9; this.flipAge = -1; this.boardDropAge = 0; this.flightAge = 0;
    this.press = null; this.pressOver = false; this.pressFall = 0;
  }
  restore(): void { this.wreck.restore(); this.fate.restore(); this.puppet?.restore(); }
  /** The run is over. False if there is nothing of his to play it with. */
  end(kind: KiteFatal, side: number, velocity: THREE.Vector3, origin?: THREE.Vector3): boolean {
    return this.on && !!this.puppet && this.wreck.begin(this.puppet, kind, side, velocity, origin ?? null);
  }
  /** A fight has done for him, and has an end of its own for that. `middle` is the middle of the road he comes down on. */
  finish(kind: KiteFate, side: number, velocity: THREE.Vector3, middle: THREE.Vector3): boolean {
    return this.on && !!this.puppet && this.fate.begin(this.puppet, kind, side, velocity, middle);
  }
  /** Nothing left of any beat: he is drawn exactly as the game posed him. */
  get still(): boolean { return this.flipAge < 0 && !this.wreck.active && !this.fate.active && CHANNELS.every(c => this.s[c].x === 0 && this.s[c].v === 0); }
  get diagnostics() { return { still: this.still, wreck: this.wreck.diagnostics, fate: this.fate.active ? this.fate.kind : null, ...Object.fromEntries(CHANNELS.map(c => [c, this.s[c].x])) }; }

  present(f: KiteStageFrame): void {
    if (!this.on) return;
    const root = this.host.rider();
    if (!root) return;
    if (this.puppet?.body !== root) this.puppet = new KitePuppet(root);
    const p = this.puppet;
    if (f.mode === 'dead') { if (this.fate.active) this.fate.present(f, p); else if (this.wreck.active) this.wreck.present(f, p); return; }
    this.feel(f);
    const moving = this.settle(f);
    if (f.mode === 'foot') this.dismount(f, p);
    else if (moving) this.compose(f, p);
    this.picture.take(p, f.forward, f.right, this.host.kite());
    this.picture.off[0] = this.s.open0.x; this.picture.off[1] = this.s.open1.x;
  }

  // ------------------------------------------------------------------------------------- what has just happened

  private feel(f: KiteStageFrame): void {
    const d = this.host.drama;
    // A moored kite just taken: neither hand is on its bar yet. They go to it from where they were.
    if (d.closeKind === 'catch' && d.closeAge < f.dt * 1.5) this.s.open0.x = this.s.open1.x = 1;
    this.chatter += f.dt;
    this.landAge += f.dt;
    if (!f.grounded) this.fell = Math.min(0, f.climb);
    if (f.grounded && !this.wasGrounded && f.mode === 'tow') {
      this.landAge = 0; this.landForce = THREE.MathUtils.clamp((-this.fell - 5) / 13, 0, 1);
      if (d.closeKind === 'landing' && d.closeAge < .05) this.landForce = Math.max(this.landForce, Math.min(1.15, .45 + d.closeStrength * .55));
      if (this.landForce > .55) this.host.puff('dustLandHeavy', f.pos, 5, this.landForce);
      this.fell = 0;
    }
    this.wasGrounded = f.grounded;
    const scraping = f.mode === 'tow' ? d.scrapeSide : 0;
    this.scrapeAge = scraping ? this.scrapeAge + f.dt : 0;
    // (a road can stop just short of the wall beside it: there is nothing there to fall off)
    const edge = f.mode === 'tow' && !scraping && d.edgeSide && !this.walled(f, d.edgeSide) ? d.edgeSide : 0;
    // (along a brink the wheel is on and off it from one moment to the next: he does not start again each time)
    if (edge) { this.edgeWay = edge; this.edgeOff = 0; } else this.edgeOff += f.dt;
    this.edgeHeld = edge || this.edgeHeld > 0 && f.grounded && !scraping && this.edgeOff < .2 ? this.edgeHeld + f.dt : 0;
    this.flightAge = this.host.swing.active ? this.flightAge + f.dt : 0;
    this.sandAge = f.mode === 'tow' && d.sandDepth > 0 ? this.sandAge + f.dt : 0;
    this.bogged = this.sandAge > 0 && d.sandDepth > this.sandWas; this.sandWas = d.sandDepth;
    this.underPress(f);
  }
  /** A press he will be under in a moment, or is; and what the last one did behind him. */
  private underPress(f: KiteStageFrame): void {
    this.shockAge += f.dt; this.pressOver = false;
    if (f.mode !== 'tow' || this.host.swing.active) { this.press = null; return; }
    for (let i = 0; i < 4 && !this.pressOver; i++) {
      const box = this.host.press(this.probe.copy(f.pos).addScaledVector(f.forward, f.speed * .07 * i));
      if (!box || box.isEmpty()) continue;
      if (box !== this.press) { this.press = box; this.pressLow = box.min.y; this.pressFall = 0; }
      this.pressOver = true; this.pressIn = .07 * i;
    }
    if (!this.press) return;
    const fall = this.press.isEmpty() ? 0 : (this.pressLow - this.press.min.y) / f.dt, off = this.press.distanceToPoint(this.probe.copy(f.pos).setY(this.press.min.y));
    if (this.pressFall > 3 && fall <= 0 && off < 7) { this.shockAge = 0; this.host.puff('dustStep', this.probe.copy(f.pos).addScaledVector(f.forward, -.4), 3, .8); }
    this.pressFall = fall; this.pressLow = this.press.min.y;
    if (off > 9) this.press = null;
  }

  private walled(f: KiteStageFrame, side: number): boolean {
    return !!this.host.wall(this.probe.copy(f.pos).addScaledVector(f.right, -side * .1), this.probe2.copy(f.pos).addScaledVector(f.right, side * 1.3), .4, 1.2);
  }

  /** Where each beat would have him, and the springs a step nearer to it. */
  private settle(f: KiteStageFrame): boolean {
    const w = this.want, d = this.host.drama;
    for (const c of CHANNELS) w[c] = 0;
    // (once round the kite is no turn at all: his body, his legs and the deck after them come out of it as they went in)
    const round = Math.round(this.s.swing.x / TAU) * TAU;
    if (round) for (const c of ['swing', 'legSwing', 'deckSwing'] as const) this.s[c].x -= round;
    if (f.mode === 'tow') {
      if (this.host.swing.active) this.swinging(f);
      else {
        if (d.scrapeSide) this.scraping(f);
        else if (this.edgeHeld > 0) this.teetering(f);
        if (d.sandDepth > 0) this.bogging(f);
        if (!f.grounded) this.falling(f);
      }
      if (this.pressOver) this.ducking(f);
      if (this.shockAge < 1) this.shocked(this.shockAge);
      if (d.closeKind === 'clip') this.clipped(d.closeAge, d.closeSide);
      if (d.closeKind === 'lip' || d.closeKind === 'catch') this.hauled(d.closeAge);
      if (d.closeKind === 'sand') this.freed(d.closeAge);
      if (d.closeKind === 'kick') this.kicking(f, d.closeAge, d.closeSide);
      this.landing();
    }
    let moving = false;
    for (const c of CHANNELS) { this.s[c].to(w[c], f.dt); if (this.s[c].x !== 0 || this.s[c].v !== 0) moving = true; }
    return moving;
  }

  /** Down the length of a wall: he shoves off it with the near hand and leans out from it, and the longer it has him
   * the worse he shakes. `scrapeSide` is the way the wall pushes him, so the wall itself is on the other. */
  private scraping(f: KiteStageFrame): void {
    const w = this.want, d = this.host.drama, s = d.scrapeSide, fear = THREE.MathUtils.clamp(d.scrapeSeconds / .5, 0, 1);
    const shake = (Math.sin(this.chatter * 61) + .6 * Math.sin(this.chatter * 97)) * (.25 + fear * fear);
    const slam = beat(this.scrapeAge, .05, .07, .26);
    w.lean = s * (-.30 * slam + .16 + .24 * fear) + shake * .05;
    w.sway = s * (-.05 * slam + .10 + .12 * fear);
    w.rise = -.07 - .13 * fear + shake * .012;
    w.twist = -s * (.28 + .30 * fear) + shake * .05;
    w.pitch = .06 + .12 * fear;
    w.roll = s * (.13 + .17 * fear) + shake * .03; w.slew = s * (.10 + .06 * fear) - shake * .03;
    w.barX = s * (.12 + .14 * fear); w.barY = .05 + .10 * fear; w.barRoll = s * (.20 + .22 * fear) + shake * .06;
    w.look = -s * (.75 - 1.15 * fear); w.nod = .12 + .10 * fear;
    w[s > 0 ? 'open1' : 'open0'] = 1;
    w[s > 0 ? 'arm1' : 'arm0'] = .25 + .5 * fear; w[s > 0 ? 'arm0' : 'arm1'] = .2 + .5 * fear;
    w.torso = -.35 * slam + .25 * fear + shake * .15;
    w.rear = smooth((fear - .45) / .4) * .30;
    const near = this.nearHand(s), ahead = f.forward;
    const from = this.probe.copy(f.pos).addScaledVector(ahead, -.15), to = this.probe2.copy(from).addScaledVector(f.right, -s * 1.5);
    const hit = this.host.wall(from, to, 1.05, 1.4);
    if (hit && Math.abs(hit.normal.dot(f.right)) > .6) { this.wall.point.copy(hit.point); this.wall.normal.copy(hit.normal); }
    else { this.wall.normal.copy(f.right).multiplyScalar(s); this.wall.point.copy(f.pos).addScaledVector(f.right, -s * .46); }
    this.palm[near] = 1;
    this.scrapePalm(f, near, fear, shake);
    // Where the palm and the edge of the deck are really on it.
    const every = fear > .5 ? 2 : 3;
    if (Math.floor(this.scrapeAge * 60) % every === 0) {
      this.host.sparks(1 + Math.round(fear * 2), 0xffd3a1, 1.6 + fear, this.away[near]);
      this.probe.copy(f.pos).addScaledVector(this.wall.normal, -this.probe2.copy(f.pos).sub(this.wall.point).dot(this.wall.normal));
      this.host.sparks(1, 0xffb060, 2.2, this.probe.addScaledVector(UP, .12));
      if (Math.floor(this.scrapeAge * 60) % 6 === 0) this.host.puff('dustSkid', this.away[near], 1, .5 + fear * .6);
    }
    if (this.scrapeAge <= f.dt * 1.5) this.host.sound('crateBounce', .35, .8);
  }
  private readonly probe = new THREE.Vector3(); private readonly probe2 = new THREE.Vector3();
  /** The near palm flat on the wall, dragged a little behind his shoulder and skipping as it goes. */
  private scrapePalm(f: KiteStageFrame, hand: number, fear: number, shake: number): void {
    const at = this.away[hand].copy(f.pos).addScaledVector(UP, 1.42 + shake * .05 + .16 * fear).addScaledVector(f.forward, -.10 - .30 * fear + shake * .03);
    at.addScaledVector(this.wall.normal, .07 - at.clone().sub(this.wall.point).dot(this.wall.normal));
  }
  private nearHand(side: number): number { return side > 0 ? 1 : 0; }

  /** One wheel over the brink. It takes him that way with it; he throws his hips back the other, swings the bar about
   * like a tightrope walker's pole, and every time his weight is safe a leg goes out over the drop to keep it so. */
  private teetering(f: KiteStageFrame): void {
    const w = this.want, e = this.edgeWay, t = this.edgeHeld, grip = smooth(t / .14), tip = beat(t, .05, .05, .17);
    // (+ is out over it)
    const out = Math.sin(t * TAU * 2.05 - .7) * grip * (.8 + .2 * smooth(t / .8)), quick = Math.sin(t * TAU * 3.7 + .8) * grip;
    w.roll = e * (.26 + .09 * out) * grip; w.nose = .05 * quick; w.slew = e * .07 * out;
    w.lean = e * (.24 * tip - .17 * grip + .30 * out); w.sway = -e * (.17 + .08 * out) * grip; w.rise = -(.15 + .05 * quick) * grip;
    w.twist = e * .20 * quick; w.pitch = .08 * grip;
    w.barRoll = e * (-.12 * grip + .58 * out); w.barX = -e * (.08 * grip + .10 * out); w.barY = (.13 + .05 * quick) * grip;
    w.look = e * .5 * grip; w.nod = .42 * grip;
    w.torso = .5 * tip + .25 * quick; w.arm0 = -.4 * e * out; w.arm1 = .4 * e * out;
    w.rear = .46 * smooth((-out - .12) / .6);
    if (this.edgeOff === 0 && Math.floor(t * 60) % 4 === 0) this.host.sparks(1, 0xffc98a, 1.3, this.probe.copy(f.pos).addScaledVector(f.right, e * .17).addScaledVector(UP, .05));
    if (t <= f.dt * 1.5) { this.host.sound('crateBounce', .3, 1.25); this.host.puff('dustStep', this.probe.copy(f.pos).addScaledVector(f.right, e * .2), 2, .7); }
  }

  /** Soft sand has the wheels: it stops the deck and not him. He sits back against the bar with it snaking about under
   * him, lower and lower, until there is no holding it and he starts to go over the front. */
  private bogging(f: KiteStageFrame): void {
    const w = this.want, z = this.host.drama.sandDepth, k = smooth(z / .36), snake = Math.sin(this.sandAge * TAU * 2.7), chop = Math.sin(this.sandAge * TAU * 5.1);
    const over = smooth((z - .55) / .45), bite = beat(this.sandAge, .05, .06, .20);
    if (this.bogged) w.sink -= .13 * z;
    w.nose += .05 * k + .20 * over + .05 * chop * k + .15 * bite; w.slew += .27 * snake * k; w.roll += .14 * snake * k;
    w.rise += -.17 * k - .05 * bite; w.push += -.18 * k + .35 * over + .13 * bite; w.pitch += -.18 * k + .64 * over + .34 * bite;
    w.lean += -.19 * snake * k; w.sway += .07 * snake * k; w.twist += -.20 * snake * k;
    w.barZ += .12 * k + .10 * over; w.barY += .10 * k + .05 * bite; w.barRoll += .26 * snake * k;
    w.nod += .24 * k - .27 * over; w.torso += .30 * k * chop - .4 * bite; w.arm0 += .6 * k; w.arm1 += .6 * k;
    if (Math.floor(this.chatter * 60) % 4 === 0) this.host.puff('dustSkid', this.probe.copy(f.pos).addScaledVector(f.forward, .45), 1, .6 + z);
    if (this.sandAge <= f.dt * 1.5) { this.host.puff('dustLand', this.probe.copy(f.pos).addScaledVector(f.forward, .5), 4, 1, 'sand'); this.host.sound('skateHalt', .35, .7); }
  }
  /** Out of it: the deck pops up onto hard ground and he is late catching it. */
  private freed(t: number): void {
    const w = this.want;
    w.rise += .10 * beat(t, .06, .12, .3) - .11 * beat(t - .2, .08, .12, .4); w.pitch += -.26 * beat(t, .08, .16, .5); w.nose += -.13 * beat(t, .05, .10, .32);
    w.barY += .13 * beat(t, .07, .14, .45); w.torso += .6 * beat(t, .05, .12, .35); w.nod += -.2 * beat(t, .1, .2, .5);
  }

  /** Something is coming down on the road he is on: folded over his knees as low as that leaves him, bar and all. He is
   * a good deal taller than a press asks him to be, and what folding will not do is taken out of his skull. */
  private ducking(f: KiteStageFrame): void {
    // (as it will be when he gets there. One that is down, and staying down, is a wall: he does not bow to that)
    const w = this.want, fall = this.pressFall, room = this.press!.min.y - f.pos.y - fall * (fall > 0 ? .11 : .8 * this.pressIn);
    if (fall <= 0 && room < .7) return;
    const less = 2.80 - room, k = smooth(less / 1.25);
    w.rise += -.47 * smooth(less / 1.0); w.push += -.10 * k; w.pitch += 1.22 * k; w.nod += .85 * k; w.torso += -.55 * k;
    w.barY += -THREE.MathUtils.clamp(1.72 - room, 0, .72); w.barZ += .06 * k; w.arm0 += .3 * k; w.arm1 += .3 * k;
    w.lean += .05 * k * Math.sin(this.chatter * TAU * 6);
  }
  /** It struck just behind him: the road kicks the deck up under him, and he has to see how near that was. */
  private shocked(t: number): void {
    const w = this.want, kick = beat(t, .03, .06, .20), back = beat(t - .14, .10, .22, .45);
    w.rise += .09 * kick - .07 * beat(t - .12, .06, .08, .3); w.nose += -.12 * kick; w.barY += .10 * kick; w.torso += .6 * kick; w.arm0 += .3 * kick; w.arm1 += .3 * kick;
    w.look += 1.15 * back * (this.host.drama.closeSide || 1); w.twist += .22 * back * (this.host.drama.closeSide || 1); w.nod += -.25 * kick;
  }

  /** The corner has his shoulder: knocked round it, a hand and a foot off, and both put back. */
  private clipped(t: number, s: number): void {
    const w = this.want, hit = beat(t, .04, .09, .34), swing = beat(t, .10, .24, .62), near = this.nearHand(s);
    w.twist += -s * (1.05 * hit - .34 * beat(t - .3, .12, .18, .5)); w.lean += s * (.50 * swing - .16 * beat(t - .5, .1, .16, .4));
    w.sway += s * .15 * swing; w.rise += -.15 * swing + .06 * beat(t - .52, .08, .12, .35); w.pitch += -.16 * hit + .20 * swing;
    w.slew += s * .34 * swing; w.roll += s * .24 * swing; w.nose += -.10 * swing;
    w.barX += s * .10 * swing; w.barRoll += -s * .38 * hit + s * .2 * swing; w.barY += .10 * swing;
    w.look += -s * .9 * beat(t, .05, .12, .4); w.nod += .28 * hit;
    w[near ? 'open1' : 'open0'] = Math.max(w[near ? 'open1' : 'open0'], beat(t, .03, .30, .50));
    w[near ? 'arm1' : 'arm0'] += .8 * hit; w[near ? 'arm0' : 'arm1'] += .6 * swing; w.torso += -.7 * hit + .5 * swing;
    w.rear = Math.max(w.rear, .34 * beat(t, .10, .26, .52));
    if (t < .5) this.palm[near] = 0;
  }

  /** The lines have him by the arms and drag him up over the lip, feet scrabbling for the deck. */
  private hauled(t: number): void {
    const w = this.want, pull = beat(t, .05, .24, .52), climb = Math.sin(t * TAU * 4.2) * beat(t, .08, .34, .52);
    w.barY += .62 * pull; w.barZ += .10 * pull; w.arm0 += 1.0 * pull; w.arm1 += 1.0 * pull; w.torso += 1.1 * pull - .7 * beat(t - .46, .06, .12, .34);
    w.rise += .16 * pull; w.push += .13 * pull; w.pitch += .26 * beat(t, .06, .16, .4) - .14 * beat(t - .34, .1, .16, .4);
    w.nose += -.42 * beat(t, .04, .14, .36) + .12 * beat(t - .32, .06, .1, .3); w.roll += .12 * climb; w.nod += -.35 * pull;
    w.rear = Math.max(w.rear, .24 * Math.max(0, climb)); w.front = Math.max(w.front, .20 * Math.max(0, -climb)); w.lean += .10 * climb;
  }

  /** Down hard: everything folds onto the deck, the bar stays up where the kite has it, and he comes back past upright. */
  private landing(): void {
    const w = this.want, t = this.landAge, k = this.landForce;
    if (k <= 0 || t > 1) return;
    const down = beat(t, .05, .11, .34), back = beat(t - .24, .10, .15, .42);
    w.rise += -.40 * k * down + .07 * k * back; w.pitch += .42 * k * down - .12 * k * back; w.push += -.10 * k * down;
    w.barY += .16 * k * down - .04 * k * back; w.nod += .30 * k * down - .16 * k * back; w.nose += .05 * k * down;
    w.torso += -1.0 * k * down + .7 * k * back; w.arm0 += .8 * k * down - .3 * k * back; w.arm1 += .8 * k * down - .3 * k * back;
    w.lean += .05 * k * back * this.host.drama.closeSide;
  }

  /** In the air on wheels: legs long for the ground as it comes up, and all of him going if it never will. */
  private falling(f: KiteStageFrame): void {
    const w = this.want;
    if (f.climb > -3) return;
    const under = this.host.ground(f.pos.x, f.pos.z, f.pos.y + .5), gap = under ? f.pos.y - under.y : Infinity;
    if (gap < 40 && f.pos.y - gap > f.road - 7.5) {
      const soon = 1 - THREE.MathUtils.clamp(gap / (-f.climb * .30), 0, 1), force = THREE.MathUtils.clamp((-f.climb - 5) / 12, 0, 1);
      w.rise += .13 * soon * force; w.pitch += -.10 * soon * force; w.barY += .08 * soon * force; w.nod += .32 * soon * force; w.torso += .55 * soon * force;
      return;
    }
    // Nothing under him that will save him: he hangs off the lines, legs running on nothing.
    const lost = smooth((f.road - f.pos.y + .3) / 1.6);
    w.loose = lost; w.barY += .74 * lost; w.barZ += .05 * lost; w.arm0 += .9 * lost; w.arm1 += .9 * lost; w.torso += .7 * lost;
    w.nod += -.55 * lost; w.pitch += -.06 * lost; w.lean += .12 * lost * Math.sin(this.chatter * TAU * 1.7); w.twist += .2 * lost * Math.sin(this.chatter * TAU * 1.7 + 1);
  }

  /** Under the lifted kite he hangs from the bar. The line he hangs on leans with the swing; his legs, and the board
   * after them, come round late. */
  private swinging(f: KiteStageFrame): void {
    const w = this.want, g = this.host.swing, brace = smooth((17 - f.flight) / 12) * (f.flight > 0 ? 1 : 0);
    // (under a free swing he may be anywhere round it, and hangs along the line wherever that is)
    const at = g.free ? g.angle - Math.round(g.angle / TAU) * TAU : g.angle;
    const end = smooth((Math.abs(at) - .45) / .4) * (1 - smooth((Math.abs(g.spin) - .25) / .9));
    w.fly = 1; w.tuck = Math.max(g.lift * .92, brace * .34) * (1 - end * .4); w.reach = end * (1 - g.lift) * (1 - brace);
    w.swing = g.free ? -at + Math.round((this.s.swing.x + at) / TAU) * TAU : -g.angle * .82; w.legSwing = this.s.swing.x - g.spin * .16; w.deckSwing = this.s.legSwing.x;
    w.trail = .16 + .010 * f.speed - .30 * brace - .16 * g.lift; w.legTrail = this.s.trail.x + .16 + .006 * f.speed - .42 * brace - .20 * g.lift;
    const breath = Math.sin(this.flightAge * TAU * .55);
    w.slew += .16 * breath; w.nose += -.05 + .06 * breath - .10 * brace; w.twist += -.18 * THREE.MathUtils.clamp(g.spin, -1.4, 1.4); w.look += .30 * THREE.MathUtils.clamp(at * 1.2, -1, 1);
    w.nod += .20 * brace; w.torso += .9 * w.reach - .8 * g.lift + .1 * breath; w.arm0 += .75 * w.reach + .25 - .3 * g.lift; w.arm1 += .75 * w.reach + .25 - .3 * g.lift; w.legs += .8 * w.reach;
    // A wall coming at him: his feet go to it first.
    const side = Math.sign(f.lateral), pace = Math.abs(f.lateral);
    if (pace > 2.5 && g.knock < .35) {
      const reach = .5 + pace * .24, hit = this.host.wall(this.probe.copy(f.pos), this.probe2.copy(f.pos).addScaledVector(f.right, side * reach), .7, 1.5);
      if (hit && Math.abs(hit.normal.dot(f.right)) > .6) {
        const near = 1 - THREE.MathUtils.clamp((Math.abs(this.probe.copy(hit.point).sub(f.pos).dot(f.right)) - .45) / (reach - .45), 0, 1);
        this.wall.point.copy(hit.point); this.wall.normal.copy(hit.normal);
        w.plant = near * .8; w.tuck = Math.max(w.tuck, near * .75);
      }
    }
  }
  /** Both wheels on the wall, knees right up, and away off it with everything he has. */
  private kicking(f: KiteStageFrame, t: number, s: number): void {
    const w = this.want;
    if (t < f.dt * 1.5) {
      const hit = this.host.wall(this.probe.copy(f.pos).addScaledVector(f.right, s * .3), this.probe2.copy(f.pos).addScaledVector(f.right, -s * 1.6), .7, 1.5);
      if (hit && Math.abs(hit.normal.dot(f.right)) > .6) { this.wall.point.copy(hit.point); this.wall.normal.copy(hit.normal); }
      else { this.wall.normal.copy(f.right).multiplyScalar(s); this.wall.point.copy(f.pos).addScaledVector(f.right, -s * .45); }
      this.host.puff('dustLand', this.probe.copy(this.wall.point).setY(f.pos.y + .7), 4, .9); this.host.sound('crateBounce', .4, .55);
    }
    const on = beat(t, .02, .22, .36);
    w.plant = Math.max(w.plant, on); w.tuck = Math.max(w.tuck * (1 - on), beat(t, .02, .07, .20) * .95);
    w.legs += -.9 * beat(t, .02, .06, .14) + 1.2 * beat(t - .12, .06, .12, .3); w.torso += -.7 * beat(t, .02, .07, .16) + .9 * beat(t - .14, .08, .14, .4);
    w.lean += s * .28 * beat(t - .08, .1, .2, .5); w.arm0 += .5 * on; w.arm1 += .5 * on; w.nod += .3 * beat(t, .02, .08, .25);
  }

  // -------------------------------------------------------------------------------------------------- drawing it

  private readonly t1 = new THREE.Quaternion(); private readonly t2 = new THREE.Quaternion(); private readonly t3 = new THREE.Quaternion();
  private readonly a = new THREE.Vector3(); private readonly b = new THREE.Vector3(); private readonly c = new THREE.Vector3();
  /** A turn over to the right, over the front and round to the right, in the route's frame. */
  private turned(f: KiteStageFrame, over: number, forward: number, round: number, out: THREE.Quaternion): THREE.Quaternion {
    return out.setFromAxisAngle(f.forward, over).multiply(this.t3.setFromAxisAngle(f.right, -forward)).multiply(this.t3.setFromAxisAngle(UP, -round));
  }

  private read(p: KitePuppet, kite: KiteTowVisual): void {
    this.hips.setFromMatrixPosition(p.hips.matrixWorld);
    this.shoulders.setFromMatrixPosition(p.arms[0].root.matrixWorld).add(this.a.setFromMatrixPosition(p.arms[1].root.matrixWorld)).multiplyScalar(.5);
    if (p.board) { this.deck.setFromMatrixPosition(p.board.matrixWorld); p.turnOf(p.board, this.deckTurn); }
    p.turnOf(p.head, this.headTurn);
    for (let i = 0; i < 2; i++) {
      this.ankle[i].setFromMatrixPosition(p.legs[i].end.matrixWorld); p.turnOf(p.legs[i].end, this.ankleTurn[i]);
      this.knee[i].setFromMatrixPosition(p.legs[i].mid.matrixWorld);
    }
    kite.bar.updateWorldMatrix(true, false);
    this.bar.setFromMatrixPosition(kite.bar.matrixWorld); p.turnOf(kite.bar, this.barTurn);
  }

  private compose(f: KiteStageFrame, p: KitePuppet): void {
    const kite = this.host.kite(), s = this.s;
    if (!kite || !p.board) return;
    p.save();
    p.body.updateWorldMatrix(true, true);
    this.read(p, kite);
    const F = f.forward, R = f.right, fly = THREE.MathUtils.clamp(s.fly.x, 0, 1), loose = THREE.MathUtils.clamp(s.loose.x, 0, 1);
    const tuck = s.tuck.x, plant = THREE.MathUtils.clamp(s.plant.x, 0, 1);
    p.stretch(kiteDramaElasticity(fly > .5 ? 'kite-flight' : 'kite-jolt', s.torso.x, [s.arm0.x, s.arm1.x], [s.legs.x, s.legs.x]));

    // Where the whole of him hangs, or stands. Under the kite he turns about his own middle, so what is drawn stays
    // on what the game can hit.
    const over = s.swing.x * fly, ahead = s.trail.x * fly;
    const hipsAt = this.a.copy(this.hips).addScaledVector(R, s.sway.x).addScaledVector(F, s.push.x);
    hipsAt.y = Math.max(hipsAt.y + s.rise.x, Math.min(hipsAt.y, this.deck.y + .56)) + s.sink.x;
    // (going down he sits back off his heels and brings his chest over his knees: straight down, they would have to go
    // through the deck)
    const squat = (1 - fly) * (1 - loose) * Math.max(0, .93 - (hipsAt.y - s.sink.x - this.deck.y)) * THREE.MathUtils.clamp(-s.rise.x / .12, 0, 1), sitting = new THREE.Vector3(), sat = new THREE.Quaternion();
    if (squat > 0) {
      for (let i = 0; i < 2; i++) sitting.add(this.knee[i]).sub(this.ankle[i]);
      hipsAt.addScaledVector(sitting.setY(0).normalize(), -.62 * squat);
      sitting.set(sitting.z, 0, -sitting.x);
    }
    const sit = (share: number) => sat.setFromAxisAngle(sitting, .85 * squat * share);
    const axis = new THREE.Vector3(0, 1, 0).applyQuaternion(this.turned(f, over, ahead, 0, this.t1));
    if (fly > 0) {
      const middle = this.b.copy(f.pos).addScaledVector(UP, 1.30);
      if (plant > 0) middle.addScaledVector(this.wall.normal, plant * .16);
      hipsAt.lerp(this.c.copy(middle).addScaledVector(axis, -.17).addScaledVector(R, s.sway.x).setY(this.c.y), fly);
    }
    // (feet to the wall: he lies out from it)
    const wallLean = plant * fly * .95 * Math.sign(this.wall.normal.dot(R) || 1);
    p.carry(this.turned(f, over + s.lean.x * .4 + wallLean, ahead + s.pitch.x * .4, s.twist.x * .2, this.t1).premultiply(sit(.5)), this.hips, this.b.copy(hipsAt).sub(this.hips));
    p.turn(p.spine, this.turned(f, s.lean.x * .3 - wallLean * .22, s.pitch.x * .3, s.twist.x * .4, this.t1).premultiply(sit(.3)));
    p.turn(p.chest, this.turned(f, s.lean.x * .3 - wallLean * .22, s.pitch.x * .3, s.twist.x * .4, this.t1).premultiply(sit(.2)));

    // The deck: under his feet, wherever those are.
    const deckAt = this.b.copy(this.deck), deckTurn = this.t2.copy(this.deckTurn);
    const wobble = this.turned(f, s.roll.x, s.nose.x, s.slew.x, this.t1);
    const rim = s.roll.x === 0 ? 0 : -Math.sign(s.roll.x) * TRACK; // it tips on the wheels that are still on something
    deckAt.addScaledVector(R, rim).sub(this.c.copy(R).multiplyScalar(rim).applyQuaternion(this.t3.setFromAxisAngle(F, s.roll.x)));
    deckTurn.premultiply(wobble); deckAt.y += s.sink.x;
    if (fly < 1) this.wheelsOut(f, deckAt, deckTurn, 1 - fly);
    if (fly > 0) {
      const legOver = s.legSwing.x, legAhead = s.legTrail.x, long = .88 * (1 + .09 * s.legs.x) * (1 - .56 * tuck);
      const down = this.c.set(0, -1, 0).applyQuaternion(this.turned(f, legOver, legAhead, 0, this.t1));
      const hung = hipsAt.clone().addScaledVector(down, long), under = new THREE.Quaternion().copy(this.deckTurn)
        .premultiply(this.turned(f, s.deckSwing.x + s.roll.x, legAhead * 1.15 + s.nose.x, s.slew.x, this.t1));
      if (plant > 0) {
        // Wheels flat on the face, level with his hips, and there until he has pushed himself away from it.
        const on = hipsAt.clone().addScaledVector(F, .05); on.y -= .22;
        on.addScaledVector(this.wall.normal, -on.clone().sub(this.wall.point).dot(this.wall.normal) + .29);
        const far = smooth((1.12 - on.distanceTo(hipsAt)) / .2);
        hung.lerp(on, plant * far);
        under.slerp(new THREE.Quaternion().setFromUnitVectors(UP, this.wall.normal).multiply(this.deckTurn), plant * far);
      }
      deckAt.lerp(hung.addScaledVector(new THREE.Vector3(0, -.28, 0).applyQuaternion(under), 1), fly);
      deckTurn.slerp(under, fly);
    }
    if (loose > 0) this.dropDeck(f, deckAt, deckTurn, loose); else this.boardDropAge = 0;
    p.body.updateMatrixWorld(true);

    // His soles stay where they stood on it. Legs only go so far: under the kite the deck is drawn up to them, and
    // on the ground he gives at the hips.
    const back = this.deckTurn.clone().invert(), rear = this.ankle[0].dot(F) < this.ankle[1].dot(F) ? 0 : 1;
    const moved = new THREE.Vector3(), aim = new THREE.Vector3(), foot = new THREE.Quaternion(), hip = new THREE.Vector3();
    if (loose === 0) for (let pass = 0; pass < 3; pass++) for (let i = 0; i < 2; i++) {
      if ((i === rear ? s.rear.x : s.front.x) > .02) continue;
      moved.copy(this.ankle[i]).sub(this.deck).applyQuaternion(back).applyQuaternion(deckTurn).add(deckAt);
      p.legs[i].root.getWorldPosition(hip).sub(moved);
      const over = hip.length() - p.length(p.legs[i]) * .992;
      if (over <= 0) continue;
      hip.setLength(over);
      deckAt.addScaledVector(hip, fly);
      if (fly < 1) p.lift(hip.multiplyScalar(fly - 1));
    }
    p.putBoard(deckAt, deckTurn);
    p.body.updateMatrixWorld(true);
    for (let i = 0; i < 2; i++) {
      const leg = p.legs[i], off = i === rear ? s.rear.x : s.front.x;
      moved.copy(this.ankle[i]).sub(this.deck).applyQuaternion(back).applyQuaternion(deckTurn).add(deckAt);
      foot.copy(back).premultiply(deckTurn).multiply(this.ankleTurn[i]);
      if (off > 1e-3) { moved.y += off * .7; moved.addScaledVector(R, Math.sign(s.lean.x || 1) * -off * .55).addScaledVector(F, -off * .4); }
      leg.root.getWorldPosition(hip);
      if (loose > 0) {
        // Running on nothing.
        const phase = this.chatter * TAU * 2.6 + i * Math.PI, step = Math.sin(phase), lift = Math.max(0, Math.cos(phase));
        aim.copy(hip).addScaledVector(F, step * .42).addScaledVector(UP, -.80 + lift * .34).addScaledVector(R, (i === 0 ? 1 : -1) * .10);
        moved.lerp(aim, loose);
      }
      // (a knee goes on pointing the way it was drawn pointing; under the kite, ahead of him)
      aim.copy(this.knee[i]).sub(this.ankle[i]).add(this.c.copy(this.knee[i]).sub(this.hips)).multiplyScalar(.5);
      aim.addScaledVector(this.c.copy(moved).sub(hip).normalize(), -aim.dot(this.c));
      if (aim.lengthSq() < .003) aim.copy(F).multiplyScalar(.3);
      aim.normalize().multiplyScalar(1.2);
      if (fly > 0 || loose > 0) aim.addScaledVector(F, Math.max(fly * .5, loose * 1.6));
      p.reach(leg, moved, aim.add(hip).addScaledVector(this.c.copy(moved).sub(hip), .5));
      if (loose < .5) p.setTurn(leg.end, foot);
    }

    // The bar follows his shoulders a little and the kite the rest of the way.
    const now = new THREE.Vector3().setFromMatrixPosition(p.arms[0].root.matrixWorld).add(this.c.setFromMatrixPosition(p.arms[1].root.matrixWorld)).multiplyScalar(.5);
    const barAt = this.bar.clone().addScaledVector(this.c.copy(now).sub(this.shoulders), .75)
      .addScaledVector(R, s.barX.x).addScaledVector(F, s.barZ.x).addScaledVector(UP, s.barY.x);
    const barTurn = this.barTurn.clone().premultiply(this.t1.setFromAxisAngle(F, s.barRoll.x));
    if (fly > 0) {
      const above = new THREE.Vector3(0, 1, 0).applyQuaternion(this.turned(f, over + s.lean.x * .3, ahead * .5, 0, this.t1));
      barAt.lerp(this.c.copy(now).addScaledVector(above, .67 + .08 * s.reach.x - .12 * Math.max(0, tuck)).addScaledVector(F, .43), fly);
      barTurn.slerp(this.t2.copy(this.barTurn).premultiply(this.t1.setFromAxisAngle(F, this.host.swing.free ? over : over * .9)), fly);
    }
    const open: [number, number] = [THREE.MathUtils.clamp(s.open0.x, 0, 1), THREE.MathUtils.clamp(s.open1.x, 0, 1)];
    this.reachBar(p, kite, barAt, barTurn, open);
    for (let i = 0; i < 2; i++) if (open[i] > 0 && this.palm[i] === 0) {
      if (this.host.drama.closeKind === 'catch') this.away[i].setFromMatrixPosition(p.arms[i].tip.matrixWorld);
      else this.flung(f, p, i);
    }
    this.handsOn(p, kite, barAt, barTurn, open);

    // His head keeps its own level while the rest of him is thrown about under it.
    p.body.updateMatrixWorld(true);
    // (upside down over the kite there is no level to keep)
    const tipped = fly > 0 && this.host.swing.free ? .53 * fly * smooth((Math.abs(over) - 1.1) / .9) : 0;
    const carried = p.turnOf(p.head), level = this.headTurn.clone().slerp(carried, .22 + .25 * fly + tipped);
    p.setTurn(p.head, level.premultiply(this.turned(f, 0, s.nod.x, s.look.x, this.t1)));
    p.body.updateMatrixWorld(true);
    this.pressSkull(f, p);
    this.host.gloves();
  }

  private readonly wheel = new THREE.Vector3(); private readonly lift = new THREE.Vector3();
  /** Up, until none of its wheels is in the road (which goes through where they all stood). Soft sand gives under them,
   * and beyond a brink there is nothing: from either they come back up over a few steps, not at once. */
  private wheelsOut(f: KiteStageFrame, at: THREE.Vector3, turn: THREE.Quaternion, much: number): void {
    const up = this.lift.set(0, 1, 0).applyQuaternion(this.deckTurn), low = [0, 0], give = this.give;
    for (const along of [WHEELS, -WHEELS]) for (const across of [TRACK, -TRACK]) {
      const wheel = this.wheel.set(across, 0, along).applyQuaternion(turn).add(at).sub(this.deck), out = wheel.dot(f.right) * this.edgeWay > 0 ? 1 : 0;
      low[out] = Math.max(low[out], -wheel.dot(up));
    }
    give[0] = this.bogged ? .5 : Math.max(0, Math.min(give[0], Math.max(...low)) - 5 * f.dt);
    give[1] = this.edgeHeld > 0 ? .5 : Math.max(0, Math.min(give[1], low[1]) - 1.6 * f.dt);
    at.addScaledVector(up, Math.max(0, low[0] - give[0], low[1] - Math.max(give[0], give[1])) * much);
  }
  /** His head never goes up through a press: tucked in, then squeezed into what is left, and it takes its shape again
   * with a wobble when that has gone over him. */
  private pressSkull(f: KiteStageFrame, p: KitePuppet): void {
    const box = this.press, at = p.skull.getWorldPosition(this.a), spring = this.s.skull, height = 1 - .5 * spring.x;
    if (height !== 1) p.pressHead(height);
    if (!this.pressOver || box!.min.y < f.pos.y + .5 || at.x < box!.min.x - .4 || at.x > box!.max.x + .4 || at.z < box!.min.z - .4 || at.z > box!.max.z + .4) return;
    const less = 2 - 2 * p.headUnder(box!.min.y - .03, height);
    if (less > spring.x) { spring.x = less; spring.v = 0; }
  }
  /** Bring the bar within reach of every hand still on it. */
  private reachBar(p: KitePuppet, kite: KiteTowVisual, at: THREE.Vector3, turn: THREE.Quaternion, open: readonly number[]): void {
    for (let pass = 0; pass < 3; pass++) for (let i = 0; i < 2; i++) {
      if (open[i] > .5) continue;
      kite.placeBar(at, turn);
      const from = this.c.setFromMatrixPosition(p.arms[i].root.matrixWorld), to = kite.gripPoint(i, new THREE.Vector3()).sub(from);
      const far = to.length() - p.length(p.arms[i], p.arms[i].tip) * .985;
      if (far > 0) at.addScaledVector(to.normalize(), -far);
    }
  }
  private handsOn(p: KitePuppet, kite: KiteTowVisual, at: THREE.Vector3, turn: THREE.Quaternion, open: readonly [number, number]): void {
    const arms = p.arms.map(a => ({ root: a.root, mid: a.mid, end: a.end, grip: a.tip })) as unknown as Parameters<KiteTowVisual['hold']>[2];
    kite.hold(at, turn, arms, open, this.away);
    let flat = false;
    for (let i = 0; i < 2; i++) {
      if (open[i] <= 0) continue;
      p.openHand(i, open[i] * (this.palm[i] ? 1 : .75));
      if (!this.palm[i]) continue;
      flat = true;
      // Palm to the wall (its back is +Z), fingers up and behind.
      const z = this.wall.normal, y = this.c.set(0, -1, 0).addScaledVector(z, z.y).normalize();
      const flatTurn = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3().crossVectors(y, z), y, z));
      p.setTurn(p.arms[i].end, p.turnOf(p.arms[i].end).slerp(flatTurn, open[i] * .9));
    }
    if (flat) kite.hold(at, turn, arms, open, this.away);
  }
  /** A hand knocked off the bar: out and behind his shoulder. */
  private flung(f: KiteStageFrame, p: KitePuppet, i: number): void {
    const out = i === 0 ? 1 : -1;
    this.away[i].setFromMatrixPosition(p.arms[i].root.matrixWorld).addScaledVector(f.right, out * .56).addScaledVector(f.forward, -.34).addScaledVector(UP, .12);
  }
  /** Gone from under him, turning over. */
  private dropDeck(f: KiteStageFrame, at: THREE.Vector3, turn: THREE.Quaternion, loose: number): void {
    if (this.boardDropAge === 0) this.boardDrop.set(0, 0, 0);
    const t = this.boardDropAge += f.dt * loose;
    at.addScaledVector(f.forward, 1.5 * t).addScaledVector(f.right, .8 * t).addScaledVector(UP, -.5 * t - 3.2 * t * t);
    turn.premultiply(this.t1.setFromAxisAngle(f.forward, 5.2 * t)).premultiply(this.t1.setFromAxisAngle(f.right, -2.1 * t));
  }

  /** The kite let go of in mid-air: a flyaway off the bar, back over himself and down onto his feet. */
  private dismount(f: KiteStageFrame, p: KitePuppet): void {
    const d = this.host.drama;
    if (d.closeKind === 'dismount' && d.closeAge < f.dt * 1.5 && this.flipAge < 0) { this.flipAge = 0; this.flipTurn = 0; }
    if (this.flipAge < 0) return;
    this.flipAge += f.dt;
    const under = this.host.ground(f.pos.x, f.pos.z, f.pos.y + .5), high = under ? Math.max(0, f.pos.y - under.y) : 4;
    // Time until his feet are down, from how he is falling now.
    const g = 24, left = f.grounded ? 0 : (f.climb + Math.sqrt(Math.max(0, f.climb * f.climb + 2 * g * high))) / g;
    const total = this.flipAge + left, at = f.grounded ? 1 : THREE.MathUtils.clamp(this.flipAge / Math.max(.3, total * .86), 0, 1);
    const goal = smooth((at - .08) / .90);
    this.flipTurn = Math.max(this.flipTurn, goal);
    const wear = beat(this.flipAge, .07, total * .80, total + .10) * (f.grounded ? Math.max(0, 1 - (this.landedFor += f.dt) / .22) : 1);
    if (!f.grounded) this.landedFor = 0;
    if (f.grounded && this.landedFor > .24) { this.flipAge = -1; return; }
    p.save();
    p.body.updateWorldMatrix(true, true);
    const pose = at < .22 ? this.blend(FLIP_OPEN, FLIP_TUCK, smooth((at - .06) / .16)) : this.blend(FLIP_TUCK, FLIP_REACH, smooth((at - .60) / .28));
    p.joints.forEach((node, i) => { if (i !== 0 && i !== 6 && i !== 7) node.quaternion.slerp(pose[i], wear); });
    p.body.updateMatrixWorld(true);
    const spin = this.flipTurn >= 1 ? 0 : this.flipTurn * TAU;
    const middle = this.a.setFromMatrixPosition(p.hips.matrixWorld).addScaledVector(UP, .12);
    if (spin > 0) p.carry(this.t1.setFromAxisAngle(f.right, spin), middle, this.b.set(0, 0, 0));
    this.host.gloves();
  }
  private landedFor = 0;
  private readonly mixed = Array.from({ length: 20 }, () => new THREE.Quaternion());
  private blend(a: KiteStance, b: KiteStance, u: number): KiteStance { a.forEach((q, i) => this.mixed[i].slerpQuaternions(q, b[i], u)); return this.mixed; }
}

// Whole figures again, his front to +Z and his crown up.
const FATE_POSES = {
  /** On the bar with a few thousand volts through him, and the other half of the same. */
  stiff: kiteStance({ spine: [-.20, 0, 0], chest: [-.12, 0, 0], arms: [-2.70, 0, .42], elbows: [0, 0, 0], legs: [-.02, 0, .62], knees: [0, 0, 0], feet: [.85, 0, 0], neck: [-.25, 0, 0], head: [-.30, 0, .10] }),
  stiffer: kiteStance({ spine: [.10, 0, 0], chest: [.06, 0, 0], arms: [-2.95, 0, .22], elbows: [0, 0, 0], legs: [-.34, 0, .40], knees: [.16, 0, 0], feet: [.30, 0, 0], neck: [.05, 0, 0], head: [.05, 0, -.14] }),
  /** Nobody at home. */
  limp: kiteStance({ spine: [.34, 0, 0], chest: [.16, 0, 0], arms: [-2.55, 0, .55], elbows: [-.45, 0, 0], legs: [-.80, 0, .24], knees: [.85, 0, 0], feet: [.7, 0, 0], neck: [.35, 0, 0], head: [.30, 0, .12] }),
  heap: kiteStance({ spine: [.70, 0, 0], chest: [.42, 0, 0], arms: [-.75, 0, .62], elbows: [-.35, 0, 0], legs: [-1.75, 0, .52], knees: [2.05, 0, 0], feet: [.1, 0, 0], neck: [.45, 0, 0], head: [.30, 0, .15] }),
  sack: kiteStance({ spine: [-.05, 0, .06], chest: [-.04, 0, .05], rArm: [.05, 0, -2.10], rElbow: [-.55, 0, 0], lArm: [.10, 0, 1.15], lElbow: [-.30, 0, 0], rLeg: [-.85, 0, -.30], rKnee: [1.45, 0, 0], rFoot: [.2, 0, 0], lLeg: [-.06, 0, .26], lKnee: [.12, 0, 0], lFoot: [.6, 0, 0], neck: [-.1, .25, 0], head: [-.05, .55, 0] }),
  /** Bent round what hit him; then head over heels. */
  fold: kiteStance({ spine: [.70, 0, 0], chest: [.45, 0, 0], arms: [-1.45, 0, .30], elbows: [-.15, 0, 0], legs: [-1.25, 0, .22], knees: [.35, 0, 0], neck: [.3, 0, 0], head: [.2, 0, 0] }),
  flail: kiteStance({ spine: [-.12, 0, 0], arms: [-.2, 0, 1.85], elbows: [-.35, 0, 0], legs: [-.55, 0, .78], knees: [.55, 0, 0], feet: [.4, 0, 0], neck: [-.2, 0, 0], head: [-.2, 0, 0] }),
  /** Set down in the road like a bear on a shelf. */
  sat: kiteStance({ spine: [.18, 0, 0], chest: [.14, 0, 0], arms: [.30, 0, .52], elbows: [-.20, 0, 0], legs: [-1.46, 0, .46], knees: [.12, 0, 0], feet: [.10, 0, 0], neck: [.12, 0, 0], head: [.10, 0, 0] }),
  jarred: kiteStance({ spine: [.34, 0, 0], chest: [.25, 0, 0], arms: [-.35, 0, 1.55], elbows: [-.95, 0, 0], legs: [-1.66, 0, .56], knees: [.10, 0, 0], feet: [-.25, 0, 0], neck: [.05, 0, 0] }),
  /** Both hands to it: what is this? */
  feels: kiteStance({ spine: [.12, 0, 0], chest: [.10, 0, 0], arms: [-1.62, 0, .72], elbows: [-1.62, 0, 0], legs: [-1.46, 0, .46], knees: [.14, 0, 0], feet: [.12, 0, 0], neck: [.05, 0, 0] }),
  /** Cut out of card. */
  flat: kiteStance({ arms: [0, 0, 1.62], elbows: [0, 0, -.10], wrists: [0, 0, .1], legs: [0, .35, .40], knees: [0, 0, 0], feet: [.75, .3, 0] }),
  says: kiteStance({ rArm: [-1.45, 0, -.55], rElbow: [-.35, 0, 0], lArm: [0, 0, 1.62], legs: [0, .35, .40], feet: [.75, .3, 0], neck: [.25, 0, 0], head: [.25, 0, 0] }),
} satisfies Record<string, KiteStance>;
/** Whoever has asked for less to move is shown his bones, and they do not flicker. */
const CALM = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
/** How much nearer the lens than the middle of the stage he comes to rest (m). */
const NEAR = 1.3;
/** All of him white; his bones, and the rest of him a shadow round them; what is left when it has gone out. */
type Look = 'white' | 'bones' | 'soot';

/**
 * WHAT A FIGHT ENDS HIM WITH. Three ways to go, and each is told from start to finish: he does not lie where some physics has left him, for
 * there is a lens down there that waits for him, and somebody who comes to dance over him. So he comes down in the middle of the road and in
 * front of it, whatever he was hanging over, always in the same time.
 *
 * It starts from the last picture of him alive, as `KiteWreck` does, and like that it is only a picture. But it says where he is as well
 * (`carry`): the lens and the stage go by that, and they are to run out along the road and not to stop dead with him.
 */
export class KiteFates {
  active = false; kind: KiteFate = 'shock';
  private t = 0; private side = 1;
  private readonly F = new THREE.Vector3(0, 0, -1); private readonly R = new THREE.Vector3(1, 0, 0); private readonly B = new THREE.Vector3(0, 0, 1);
  // Where the run ended, the middle of the road there, and how fast it was; how far it has come since, and how far off the middle he was.
  private readonly from = new THREE.Vector3(); private readonly middle = new THREE.Vector3(); private carried = 0; private pace = 0; private run = 0; private runFor = 0; private off = 0; private road = 0;
  // His hips, how he is turned, and both as they were when it had him.
  private readonly at = new THREE.Vector3(); private readonly turn = new THREE.Quaternion(); private readonly rel = new THREE.Vector3(); private high = 0;
  private readonly crown = new THREE.Vector3(); private readonly front = new THREE.Vector3(); private readonly turn0 = new THREE.Quaternion(); private readonly bar0 = new THREE.Quaternion();
  private readonly turns = KITE_JOINTS.map(() => new THREE.Quaternion()); private readonly rates = KITE_JOINTS.map(() => new THREE.Vector3());
  private readonly own = KITE_JOINTS.map(() => new THREE.Vector3()); private readonly homes = KITE_JOINTS.map(() => new THREE.Vector3());
  private goal: KiteStance = FATE_POSES.stiff; private rate = 20; private damping = .6;
  private readonly torso = new KiteSpring(30, .34); private readonly arms = [new KiteSpring(26, .4), new KiteSpring(26, .4)] as const; private readonly legs = [new KiteSpring(26, .4), new KiteSpring(26, .4)] as const; private readonly skull = new KiteSpring(30, .30);
  private long = { torso: 0, arms: 0, legs: 0, skull: 0 };
  private held = false; private dangles = false; private length = 0; private readonly barV = new THREE.Vector3(); private readonly bar = new THREE.Vector3(); private readonly barTurn = new THREE.Quaternion(); private readonly kiteFrom = new THREE.Vector3(); private readonly hipsFrom = new THREE.Vector3();
  private readonly palms = [new THREE.Vector3(), new THREE.Vector3()] as const;
  /** What he is painted with, and which of it is bone. */
  private readonly paint = new Map<THREE.MeshStandardMaterial, { color: THREE.Color; glow: THREE.Color; bone: boolean }>(); private painted = false;
  private readonly a = new THREE.Vector3(); private readonly b = new THREE.Vector3(); private readonly c = new THREE.Vector3(); private readonly q = new THREE.Quaternion(); private readonly q2 = new THREE.Quaternion();

  constructor(private readonly host: KiteStageHost, private readonly picture: KitePicture) {}

  reset(): void { this.restore(); this.active = false; }
  /** Before he is put back himself. */
  restore(): void {
    if (!this.painted) return;
    this.painted = false; for (const [m, was] of this.paint) { m.color.copy(was.color); m.emissive.copy(was.glow); }
  }

  /** (called between two pictures: the rider is as the game has him) */
  begin(rider: KitePuppet, kind: KiteFate, side: number, velocity: THREE.Vector3, middle: THREE.Vector3): boolean {
    const p = this.picture, kite = this.host.kite(), own = this.host.homes();
    if (!p.ready || !kite) return false;
    rider.joints.forEach((node, i) => this.own[i].copy(own.get(node) ?? node.position));
    this.active = true; this.kind = kind; this.side = side || 1; this.t = this.carried = 0;
    this.F.copy(p.forward); this.R.copy(p.right); this.B.copy(this.F).negate();
    this.at.copy(p.hipsAt); this.hipsFrom.copy(p.hipsAt); this.high = p.hipsAt.y; this.turn.copy(p.bodyTurn); this.turn0.copy(p.bodyTurn); this.bar0.copy(p.barTurn);
    p.turns.forEach((q, i) => { this.turns[i].copy(q); this.rates[i].set(0, 0, 0); this.homes[i].copy(p.places[i]); });
    for (const s of [this.torso, ...this.arms, ...this.legs, this.skull]) s.stop();
    this.long = { torso: 0, arms: 0, legs: 0, skull: 0 };
    this.held = true; this.dangles = !kite.sail.visible; this.bar.copy(p.barAt); this.barTurn.copy(p.barTurn); this.kiteFrom.copy(kite.root.position);
    // (a bale stops him where he is. What gets him in the air has his way on it still to run out)
    this.pace = Math.max(0, velocity.dot(this.F)); this.runFor = kind === 'bale' ? .16 : kind === 'shock' ? KITE_FATE.dropped : KITE_FATE.seated; this.road = middle.y; this.middle.copy(middle); this.run = 0;
    this.paint.clear();
    rider.body.traverse(o => {
      const mesh = o as THREE.Mesh; if (!mesh.isMesh) return;
      for (const one of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        const m = one as THREE.MeshStandardMaterial; if (!m.emissive || !m.color || rider.board && this.within(o, rider.board)) continue;
        this.paint.set(m, { color: m.color.clone(), glow: m.emissive.clone(), bone: /bone|head|hand-surface/.test(o.name) });
      }
    });
    return true;
  }
  private within(o: THREE.Object3D, root: THREE.Object3D): boolean { for (let n: THREE.Object3D | null = o; n; n = n.parent) if (n === root) return true; return false; }

  /** Where the run is a step further on: out along the road and in to the middle of it, and down on it. Says how fast that still goes. */
  carry(dt: number, pos: THREE.Vector3): number {
    if (!this.run) { this.from.copy(pos); this.off = this.a.copy(pos).sub(this.middle).dot(this.R); }
    this.run += dt; const left = Math.max(0, 1 - this.run / this.runFor), k = smooth(this.run / (this.kind === 'bale' ? .3 : this.runFor));
    this.carried += this.pace * left * dt;
    pos.copy(this.from).addScaledVector(this.F, this.carried).addScaledVector(this.R, -this.off * k); pos.y = THREE.MathUtils.lerp(this.from.y, this.road, k);
    return this.pace * left;
  }

  present(f: KiteStageFrame, p: KitePuppet): void {
    if (this.t === 0) this.rel.copy(this.at).sub(f.pos);
    this.t += f.dt; p.save();
    this[this.kind](f, p);
    p.body.updateMatrixWorld(true); this.host.gloves();
    const kite = this.host.kite();
    if (kite) { if (!this.held && this.dangles) kite.dangle(this.bar, this.barTurn, this.barV, this.length, f.dt); kite.root.visible = this.held || this.dangles || kite.flyingAway; }
  }
  /** Is this the step on which it is that late? */
  private now(at: number, dt: number): boolean { return this.t >= at && this.t - dt < at; }

  // ------------------------------------------------------------------------------------------------ his body

  private go(pose: KiteStance, rate: number, damping = .6): void { this.goal = pose; this.rate = rate; this.damping = damping; }
  /** Every joint a step nearer the pose, and every segment to its length; and he is put where he has got to. */
  private figure(dt: number, p: KitePuppet): void {
    const h = dt / 2, w = this.c;
    for (let i = 0; i < this.turns.length; i++) {
      const cur = this.turns[i], rate = this.rates[i], k = this.rate * (i > 7 && (i - 8) % 3 > 0 ? .86 : 1);
      for (let n = 0; n < 2; n++) {
        const e = this.q.copy(this.goal[i]).multiply(this.q2.copy(cur).invert()); if (e.w < 0) e.set(-e.x, -e.y, -e.z, -e.w);
        const sine = Math.hypot(e.x, e.y, e.z), angle = 2 * Math.atan2(sine, e.w);
        rate.addScaledVector(w.set(e.x, e.y, e.z).multiplyScalar(sine > 1e-6 ? angle / sine : 2), k * k * h).multiplyScalar(Math.max(0, 1 - 2 * this.damping * k * h)).clampLength(0, 34);
        const speed = rate.length(); if (speed > 1e-5) cur.premultiply(this.q.setFromAxisAngle(w.copy(rate).divideScalar(speed), speed * h)).normalize();
      }
    }
    // (what the ride had made of his proportions is let go of in the first moments)
    const l = this.long, ease = Math.exp(-14 * this.t); this.homes.forEach((home, i) => home.lerpVectors(this.own[i], this.picture.places[i], ease));
    this.torso.to(l.torso, dt); this.skull.to(l.skull, dt); for (const i of [0, 1]) { this.arms[i].to(l.arms, dt); this.legs[i].to(l.legs, dt); }
    const part = (s: KiteSpring): number => THREE.MathUtils.clamp(s.x, -1.3, 1.4);
    p.pose(this.turns, this.homes, kiteDramaElasticity('kite-wreck', part(this.torso), [part(this.arms[0]), part(this.arms[1])], [part(this.legs[0]), part(this.legs[1])]));
    p.rider.position.lerpVectors(p.riderHome, this.picture.riderAt, ease); p.rider.quaternion.identity().slerp(this.picture.riderTurn, ease);
    const k = this.skull.x; if (k !== 0) p.squashHead(1 + .22 * k, 1 + .14 * k, 1 - .42 * k);
    p.setTurn(p.body, this.turn); p.standHips(this.at);
  }
  private bear(front: THREE.Vector3, crown: THREE.Vector3, rate: number, dt: number): void { this.turn.slerp(KitePuppet.facing(front, crown, this.q), 1 - Math.exp(-rate * dt)).normalize(); }
  /** Hands and feet out of the road, and his head if he is lying on it. */
  private clear(p: KitePuppet, head: boolean): void {
    for (const limb of [...p.arms, ...p.legs]) { const at = limb.tip.getWorldPosition(new THREE.Vector3()); if (at.y < this.road + .45) p.keepOut(limb, UP, at.setY(this.road)); }
    if (head) p.headOut(UP, p.skull.getWorldPosition(new THREE.Vector3()).setY(this.road), 1);
  }
  /** The bar goes where he takes it, no further than his arms are long, and his hands are on it. */
  private hang(p: KitePuppet, toward: THREE.Vector3, turn: THREE.Quaternion, dt: number, rate: number): void {
    const kite = this.host.kite(); if (!kite) return;
    if (!this.dangles) { kite.root.position.copy(this.kiteFrom).add(this.a.copy(this.at).sub(this.hipsFrom)); kite.root.updateMatrixWorld(true); }
    const ease = 1 - Math.exp(-rate * dt); this.bar.lerp(toward, ease); this.barTurn.slerp(turn, ease);
    for (let pass = 0; pass < 3; pass++) for (const i of [0, 1]) {
      kite.placeBar(this.bar, this.barTurn);
      const from = this.a.setFromMatrixPosition(p.arms[i].root.matrixWorld), to = kite.gripPoint(i, this.b).sub(from), far = to.length() - p.length(p.arms[i], p.arms[i].tip) * .99;
      if (far > 0) this.bar.addScaledVector(to.normalize(), -far);
    }
    const arms = p.arms.map(a => ({ root: a.root, mid: a.mid, end: a.end, grip: a.tip })) as unknown as Parameters<KiteTowVisual['hold']>[2];
    kite.hold(this.bar, this.barTurn, arms, [0, 0], this.palms);
    for (const i of [0, 1]) this.host.grip(i);
    // (he lets go of it from just how he had it)
    for (let i = 8; i < 14; i++) this.turns[i].copy(p.joints[i].quaternion);
  }
  private letGo(volume: number): void {
    if (!this.held) return;
    this.held = false; if (!this.dangles) this.host.kite()?.beginFlyaway(); else { this.length = this.host.kite()!.reach(this.bar); this.barV.set(0, 0, 0); }
    this.host.sound('woosh', volume, 1.2);
  }
  private thump(volume: number, count: number, strength: number, pitch = 1): void { this.host.puff('dustLandHeavy', this.a.copy(this.at).setY(this.road + .05), count, strength); this.host.sound('bodySlam', volume, pitch); }
  /** What he is seen by. (It is his own paint, turned up or down: nothing is put on him, and nothing is made for it.) */
  private look(as: Look, k = 1): void {
    this.painted = true;
    for (const [m, { color, glow, bone }] of this.paint) {
      if (as === 'soot') { m.color.copy(color).multiplyScalar(THREE.MathUtils.lerp(1, bone ? .30 : .22, k)); m.emissive.copy(glow); }
      else if (as === 'white' || bone) { m.color.copy(color); m.emissive.setRGB(.80 * k, .92 * k, 1.1 * k); }
      else { m.color.copy(color).multiplyScalar(.03); m.emissive.setRGB(.030, .022, .11); }
    }
  }

  // ------------------------------------------------------------------------------------------- how it happens

  /** Across from where it had him to where he is to lie, `k` of the way (0..1); `x` and `z` are how far that is from the middle of the lens, to the right and ahead. */
  private across(f: KiteStageFrame, k: number, x: number, z: number): void {
    const y = this.at.y; this.at.copy(f.pos).addScaledVector(this.R, THREE.MathUtils.lerp(this.rel.dot(this.R), x, k)).addScaledVector(this.F, THREE.MathUtils.lerp(this.rel.dot(this.F), z, k)); this.at.y = y;
  }

  /** SHOCK. Stiff as a board on the bar, turned about to face us, there and not there; and then somebody drops a sack. */
  private shock(f: KiteStageFrame, p: KitePuppet): void {
    const dt = f.dt, t = this.t, s = this.side, { held, dropped } = KITE_FATE, LOW = this.road + 3.7;
    if (t <= dt * 1.5) {
      this.host.throwBoard(this.a.copy(this.F).multiplyScalar(this.pace * .35).addScaledVector(this.R, s * 3.4).addScaledVector(UP, 3.5), this.b.copy(this.F).multiplyScalar(s * 9).addScaledVector(this.R, -5));
      for (const l of [this.torso, ...this.arms, ...this.legs]) l.v = 26; this.host.sparks(22, 0xdff2ff, 1.6, this.at);
    }
    if (t < held) {
      const beat = Math.floor(t * 60 / 2) % 2, wild = 1 - .35 * t / held, u = smooth(t / held);
      this.go(beat ? FATE_POSES.stiff : FATE_POSES.stiffer, 62, .55); this.long = { torso: beat ? 1 : .2, arms: beat ? .9 : .4, legs: beat ? 1 : .3, skull: beat ? -.5 : .2 };
      this.across(f, smooth(t / dropped), -s * .5, -NEAR); this.at.y = THREE.MathUtils.lerp(this.high, LOW, u);
      // (it is in all of him at once, and every way)
      this.at.addScaledVector(this.R, Math.sin(t * 167) * .055 * wild).addScaledVector(UP, Math.sin(t * 211 + 1) * .045 * wild);
      const about = Math.PI * .94 * smooth(t / .13), upright = smooth(t / held);
      this.crown.set(0, 1, 0).applyQuaternion(this.turn0).lerp(UP, upright).addScaledVector(this.R, Math.sin(t * 143) * .07 * wild).normalize();
      this.front.set(0, 0, 1).applyQuaternion(this.turn0).setY(0).applyAxisAngle(UP, s * about); if (this.front.lengthSq() < .05) this.front.copy(this.B);
      this.bear(this.front, this.crown, 60, dt); this.figure(dt, p);
      this.hang(p, this.a.copy(this.at).addScaledVector(this.crown, 2.1).clone(), this.q.setFromAxisAngle(UP, s * about).multiply(this.bar0).clone(), dt, 60);
      // Himself, his bones, himself, a flash.
      const show = CALM?.matches ? 1 : Math.floor(t * 60 / 3) % 4; if (show === 1 || show === 3) this.look(show === 1 || t < .1 ? 'bones' : 'white'); else if (t < .06) this.look('white');
      if (Math.floor(t * 60) % 4 === 0) this.host.sparks(3, 0xdff2ff, 1.8, this.a.setFromMatrixPosition(p.joints[[5, 10, 13, 16, 19][Math.floor(t * 15) % 5]].matrixWorld));
      return;
    }
    if (this.now(held, dt)) { this.letGo(.6); for (const l of [this.torso, ...this.arms, ...this.legs]) l.v = -16; }
    this.look('soot', smooth((t - held) / .12)); if (t < held + .10) this.look('white', .55 * (1 - (t - held) / .10));
    if (t < dropped) {
      const u = (t - held) / (dropped - held);
      this.go(FATE_POSES.limp, 12, .5); this.long = { torso: .35, arms: .45, legs: .3, skull: 0 };
      this.across(f, smooth(t / dropped), -s * .5, -NEAR); this.at.y = THREE.MathUtils.lerp(LOW, this.road + .62, u * u);
      this.bear(this.front.copy(this.B).addScaledVector(this.R, s * .35), this.crown.copy(UP).addScaledVector(this.R, -s * .16 * u), 8, dt); this.figure(dt, p);
      return;
    }
    // Down on his feet, which are of no use to him; so on his seat, and over on his back, across the picture.
    if (this.now(dropped, dt)) { this.thump(.9, 9, 1.5, .85); this.torso.v = -30; for (const l of this.legs) l.v = -24; this.skull.v = 10; }
    const since = t - dropped, sink = smooth(since / .09), over = smooth((since - .05) / .20) ** 1.4, a = over * Math.PI / 2;
    this.go(over < .35 ? FATE_POSES.heap : FATE_POSES.sack, over < .35 ? 24 : 12, .52); this.long = { torso: over < .5 ? -.7 : 0, arms: 0, legs: over < .5 ? -.5 : 0, skull: 0 };
    this.across(f, 1, -s * (.5 + .15 * over), -NEAR); this.at.y = THREE.MathUtils.lerp(THREE.MathUtils.lerp(this.road + .62, this.road + .34, sink), this.road + .20, over) + .10 * Math.sin(Math.PI * THREE.MathUtils.clamp((since - .27) / .16, 0, 1));
    this.bear(this.front.copy(this.B).addScaledVector(this.R, s * .35 * (1 - over)).multiplyScalar(Math.cos(a) + .30 * over).addScaledVector(UP, Math.sin(a)), this.crown.copy(UP).multiplyScalar(Math.cos(a)).addScaledVector(this.R, -s * (Math.sin(a) + .16 * (1 - over))), 40, dt);
    if (this.now(dropped + .27, dt)) { this.thump(.55, 5, 1, 1.1); this.torso.v = -14; for (const i of [8, 11, 14, 17]) this.rates[i].x -= 9; }
    // There is still some of it in him, and it goes out by the one leg.
    for (const [at, hard] of [[dropped + .52, 17], [dropped + .60, 9], [dropped + 1.05, 10]]) if (this.now(at, dt)) { this.rates[14].x -= hard; this.rates[15].x -= hard * .8; this.rates[8].z -= hard * .4; this.host.sparks(7, 0xdff2ff, 1.4, this.a.setFromMatrixPosition(p.joints[16].matrixWorld)); }
    this.figure(dt, p); this.clear(p, over > .6);
  }

  /** SMASHED. Clean off his lines and head over heels, down on his seat, and there he sits. And then the rest of it comes down. */
  private smashed(f: KiteStageFrame, p: KitePuppet): void {
    const dt = f.dt, t = this.t, s = this.side, { seated, hatted } = KITE_FATE, SEAT = this.road + .24;
    if (t <= dt * 1.5) {
      this.letGo(.7); this.torso.v = -30; this.skull.v = 26; this.host.sound('bodySlam', .9, 1); this.host.sound('crunch', .5, 1.2);
      this.host.throwBoard(this.a.copy(this.F).multiplyScalar(this.pace * .4).addScaledVector(this.R, -s * 3).addScaledVector(UP, 3), this.b.copy(this.F).multiplyScalar(s * 11).addScaledVector(this.R, -7));
    }
    if (t < seated) {
      const u = t / seated, fall = this.high - SEAT;
      this.go(t < .09 ? FATE_POSES.fold : u < .82 ? FATE_POSES.flail : FATE_POSES.sat, t < .09 ? 34 : 17, .45); this.long = t < .09 ? { torso: -.6, arms: .4, legs: .4, skull: .5 } : { torso: .45, arms: .8, legs: .6, skull: 0 };
      this.across(f, u, -s * .25, -NEAR); this.at.y = this.high - fall * u + (fall / 4 + .55) * 4 * u * (1 - u);
      // (over and over the way he was hit, and about to face us on the way)
      const goes = 1 - (1 - u) ** 1.35, facing = this.q.slerpQuaternions(this.turn0, KitePuppet.facing(this.front.copy(this.B).addScaledVector(this.R, s * .22), UP, this.q2), smooth(u * 1.1));
      this.turn.copy(facing).premultiply(this.q2.setFromAxisAngle(this.a.copy(this.F).addScaledVector(this.R, .35 * s).normalize(), s * goes * TAU * (fall > 2.5 ? 2 : 1)));
      this.figure(dt, p); if (u > .8) this.clear(p, false);
      return;
    }
    const since = t - seated;
    if (this.now(seated, dt)) { this.thump(.95, 9, 1.5, .9); this.torso.v = -34; this.skull.v = 12; for (const i of [14, 17]) this.rates[i].x -= 9; for (const i of [8, 11]) this.rates[i].x += 8; }
    if (this.now(hatted, dt)) {
      // It is a heavy thing, and all of him gives under it.
      this.torso.v = -44; this.skull.v = 0; for (const i of [14, 17]) this.rates[i].x -= 13; for (const i of [15, 18]) this.rates[i].x += 6;
      this.host.sound('crateBounce', .8, .62); this.host.sound('bouncyBounce', .5, .7); this.host.puff('dustLand', this.a.copy(this.at).setY(this.road + .05), 6, 1.1);
    }
    const hat = t - hatted, on = hat >= 0, feels = on && hat > .34 && hat < 1.02;
    this.go(!on ? FATE_POSES.sat : hat < .13 ? FATE_POSES.jarred : feels ? FATE_POSES.feels : FATE_POSES.sat, !on ? 15 : hat < .13 ? 30 : 11, .46);
    this.long = { torso: on ? hat < .1 ? -1 : -.12 : 0, arms: 0, legs: 0, skull: 0 };
    // A hop on his seat, and then there is no more hop in him. Under the weight of it his head goes round after what is outside.
    this.across(f, 1, -s * .25, -NEAR); this.at.y = SEAT + .20 * Math.sin(Math.PI * THREE.MathUtils.clamp(since / .20, 0, 1)) - .05 * beat(hat, .04, .06, .22);
    const daze = on ? .16 * Math.sin(hat * 8.5) * Math.exp(-1.6 * hat) : .22 * Math.sin(since * 17) * Math.exp(-3 * since), slump = smooth((hat - 1.05) / .3);
    this.bear(this.front.copy(this.B).addScaledVector(this.R, s * .22), this.crown.copy(UP).addScaledVector(this.R, daze).addScaledVector(this.B, -.10 + .10 * slump), 26, dt);
    this.figure(dt, p);
    if (on) {
      const about = .62 * s * (beat(hat - .30, .14, .30, .46) - beat(hat - .64, .16, .36, .56)), tip = .10 * Math.sin(hat * 13) * Math.exp(-2.6 * hat) + .34 * slump;
      p.turn(p.head, this.q.setFromAxisAngle(UP, about)); p.turn(p.joint('neck'), this.q.setFromAxisAngle(this.a.crossVectors(UP, this.front).normalize(), tip)); p.joint('neck').updateMatrixWorld(true);
    }
    this.clear(p, false);
  }

  /** BALE. It does not stop for him. He is under it and as flat as the road; he comes up off that all in one piece, like a rake that has been trodden on, stands there and
   * hums, and goes over again. */
  private bale(f: KiteStageFrame, p: KitePuppet): void {
    const dt = f.dt, t = this.t, s = this.side, { rolled, peeled, flopped } = KITE_FATE;
    if (t <= dt * 1.5) {
      this.letGo(.7); this.host.sound('bodySlam', 1, .75); this.host.sound('crunch', .7, .85); this.host.puff('dustRing', this.a.copy(this.at).setY(this.road + .05), 3, 1.5);
      this.host.throwBoard(this.a.copy(this.B).multiplyScalar(2).addScaledVector(this.R, -s * 6.5).addScaledVector(UP, 8.5), this.b.copy(this.R).multiplyScalar(-14).addScaledVector(UP, 5 * s));
      this.torso.v = 20; for (const l of [...this.arms, ...this.legs]) l.v = 28; this.skull.v = 34;
    }
    // He lies with his heels to us, and it is his heels that he comes up on.
    const HEEL = -2.35, LEG = 1.18, THIN = .12, down = smooth(t / .09), up = smooth((t - rolled) / (peeled - rolled)), back = THREE.MathUtils.clamp((t - (flopped - .24)) / .24, 0, 1) ** 2.2;
    const hums = t > rolled ? Math.sin((t - rolled) * TAU * 5.2) * Math.exp(-1.7 * (t - rolled)) * (1 - back) : 0, lean = Math.PI / 2 * (1 - up + back) - .20 * Math.sin(Math.PI * THREE.MathUtils.clamp((t - peeled + .05) / .3, 0, 1)) + .22 * hums;
    // (one hand is still for saying something, and then it is not)
    const says = t > flopped + .34 && t < flopped + .74; this.go(says ? FATE_POSES.says : FATE_POSES.flat, says || t > flopped + .74 ? 13 : 34, .6); const flat = 1 - smooth((t - flopped - .16) / .2);
    this.long = { torso: .55 * flat, arms: 1.1 * flat, legs: 1.0 * flat, skull: 1.35 * flat };
    if (this.now(flopped, dt)) { this.thump(.8, 8, 1.3, 1.15); this.host.sound('crateBounce', .5, .7); for (const i of [8, 11, 14, 17]) this.rates[i].x -= 7; }
    if (this.now(rolled, dt)) this.host.sound('bouncyBounce', .55, .8);
    if (this.now(flopped + .18, dt)) { this.torso.v = -22; this.skull.v = -30; this.host.sound('bouncyBounce', .4, 1.25); }
    this.crown.copy(UP).multiplyScalar(Math.cos(lean)).addScaledVector(this.F, Math.sin(lean)); this.front.copy(this.B).multiplyScalar(Math.cos(lean)).addScaledVector(UP, Math.sin(lean));
    const heel = this.b.copy(f.pos).addScaledVector(this.F, HEEL).addScaledVector(this.R, -s * .3).setY(this.road + THIN), to = heel.addScaledVector(this.crown, LEG);
    this.at.copy(f.pos).add(this.rel).lerp(to, down);
    // (what is as thin as that hums from end to end)
    this.front.addScaledVector(this.R, .85 * hums).normalize(); this.bear(this.front, this.crown, t < .09 ? 40 : 90, dt); this.figure(dt, p);
    if (Math.abs(hums) > .02) { p.turn(p.chest, this.q.setFromAxisAngle(this.crown, -1.3 * hums)); p.turn(p.joint('neck'), this.q.setFromAxisAngle(this.R, .35 * hums)); p.chest.updateMatrixWorld(true); }
    this.clear(p, lean > 1.2);
  }
}
