import * as THREE from 'three';
import { kiteDramaElasticity } from './animation/elasticity';
import type { KiteDrama, KiteFatal } from './kiteDrama';
import { KitePicture, KitePuppet, KiteSpring, TRACK, WHEELS, kiteStance, type KiteStance } from './kitePuppet';
import type { KiteSwing } from './kiteRoute';
import type { KiteTowVisual } from './kiteTowVisual';
import { KiteWreck } from './kiteWreck';
import type { BreakApartStyle } from './character/breakApart';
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

  constructor(private readonly host: KiteStageHost) { this.wreck = new KiteWreck(host, this.picture); }

  reset(): void {
    this.restore();
    for (const c of CHANNELS) this.s[c].stop();
    this.wreck.reset(); this.picture.ready = false;
    this.wasGrounded = true; this.fell = this.landForce = this.scrapeAge = this.edgeHeld = this.edgeOff = this.sandAge = this.sandWas = this.give[0] = this.give[1] = 0;
    this.landAge = this.shockAge = 9; this.flipAge = -1; this.boardDropAge = 0; this.flightAge = 0;
    this.press = null; this.pressOver = false; this.pressFall = 0;
  }
  restore(): void { this.wreck.restore(); this.puppet?.restore(); }
  /** The run is over. False if there is nothing of his to play it with. */
  end(kind: KiteFatal, side: number, velocity: THREE.Vector3, origin?: THREE.Vector3): boolean {
    return this.on && !!this.puppet && this.wreck.begin(this.puppet, kind, side, velocity, origin ?? null);
  }
  /** Nothing left of any beat: he is drawn exactly as the game posed him. */
  get still(): boolean { return this.flipAge < 0 && !this.wreck.active && CHANNELS.every(c => this.s[c].x === 0 && this.s[c].v === 0); }
  get diagnostics() { return { still: this.still, wreck: this.wreck.diagnostics, ...Object.fromEntries(CHANNELS.map(c => [c, this.s[c].x])) }; }

  present(f: KiteStageFrame): void {
    if (!this.on) return;
    const root = this.host.rider();
    if (!root) return;
    if (this.puppet?.body !== root) this.puppet = new KitePuppet(root);
    const p = this.puppet;
    if (f.mode === 'dead') { if (this.wreck.active) this.wreck.present(f, p); return; }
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
    const end = smooth((Math.abs(g.angle) - .45) / .4) * (1 - smooth((Math.abs(g.spin) - .25) / .9));
    w.fly = 1; w.tuck = Math.max(g.lift * .92, brace * .34) * (1 - end * .4); w.reach = end * (1 - g.lift) * (1 - brace);
    w.swing = -g.angle * .82; w.legSwing = this.s.swing.x - g.spin * .16; w.deckSwing = this.s.legSwing.x;
    w.trail = .16 + .010 * f.speed - .30 * brace - .16 * g.lift; w.legTrail = this.s.trail.x + .16 + .006 * f.speed - .42 * brace - .20 * g.lift;
    const breath = Math.sin(this.flightAge * TAU * .55);
    w.slew += .16 * breath; w.nose += -.05 + .06 * breath - .10 * brace; w.twist += -.18 * THREE.MathUtils.clamp(g.spin, -1.4, 1.4); w.look += .30 * THREE.MathUtils.clamp(g.angle * 1.2, -1, 1);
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
      barTurn.slerp(this.t2.copy(this.barTurn).premultiply(this.t1.setFromAxisAngle(F, over * .9)), fly);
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
    const carried = p.turnOf(p.head), level = this.headTurn.clone().slerp(carried, .22 + .25 * fly);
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
