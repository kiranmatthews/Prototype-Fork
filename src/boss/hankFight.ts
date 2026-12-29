import { clamp, Dice, lerp, smooth } from './gorgonKit';
import type { KiteFlightSpan, KitePendulum } from '../kiteRoute';

// THE FIGHT WITH HANK HAYWIRE, as numbers: who does what, when, and whom it strikes. Nothing is drawn or heard here, and nothing
// here knows that anything is; what is seen and heard (hankEncounter) reads it, and so do the riders that test it.
//
// A scarecrow is two sticks and a rag, and so is a kite. Hank has stood in the wheat at Mayfield long enough. He has hung himself
// from a kite by his own baling wire, and the air over the field is his; and here comes somebody else hanging from one. He is no
// bigger than the rider is. All he does comes off the one reel: he swings on it, slings pumpkins on it, has his crows stretch it
// across the field, and gets himself wound up in it every time he misses.
//
// Red is air that is about to be struck, green is where to put his feet, and that is all there is to know. Red is lit on the side
// he is on, and as he tops out on it, so that leaving it is a push given at the right moment: the way out of every blow is the
// backswing of his own.
//
// Round 1, THE REAP. Lean. Hank draws back and comes through one half of the air with his scythe; the other half is clear. The scythe
//   takes him round and round after it, and he hangs there wound up in his wire where the rider swings back to.
// Round 2, THE PATCH. There and back. Strings of pumpkins at the side he is on, and each way out goes higher than the last. The last
//   pumpkin is a green one, and is sent back.
// Round 3, THE LIVE WIRE. Up. His crows bring it at the rider from hedge to hedge, the first time cold: Jump, at the bottom of the swing;
//   and with what that gives him over the side of an old tractor tyre with Hank sitting in it.
// Between them he is on the road: the crows come skimming at him, and then bales do.
// TWO STICKS AND A RAG. There is no straw left in him. He cuts the rider's lines, all four, and with the same sweep his own; the rider has
//   hold of the end of his wire; and the wind gets under his coat. He is the kite now. There is lightning on the side the rider tops out on; over the top, and over, faster and
//   faster, and the wire is wound round him with every one. The last of it throws him.
// THE POLE. It has stood there all along.
//
// Everything is measured from the point under the kite as it goes along: x across the field, + to the right; y over the road; z along
// it, ahead of him being -. The script is a coroutine: one yield, one step.

export type Side = -1 | 1;
type Script = Generator<void, void, void>;
const DEG = Math.PI / 180, STEP = 1 / 60, TURN = Math.PI * 2;
export const rad = (degrees: number): number => degrees * DEG;
/** An angle to within half a turn of hanging. */
const near = (angle: number): number => angle - Math.round(angle / TURN) * TURN;
const signOf = (v: number, other: Side = 1): Side => v > 0 ? 1 : v < 0 ? -1 : other;

export const MAX_HEALTH = 10;
/** Health at the start of each stop: the three rounds, and the last act. */
export const STOP_HEALTH = [10, 7, 4, 1] as const;

// ------------------------------------------------------------- the swing --

/** The line he hangs on (m), and how he hangs on it. (Held from rest he goes out to 40° and leans there at 23; turned back at the end of that, to 60; and
 * with every push that is given with the swing further. Against it he stops when he means to.) */
export const ROPE = 9;
export const HANG: Readonly<KitePendulum> = { lean: 22, rate: 2.35, damping: .07, brake: .5, drag: .03, height: 1.1, climb: { least: .9, after: .4, most: 1.7, by: 3.4 } };
/** His feet, as he is drawn: he turns about his own middle, `UP` over where he is, and they are `LEG` further out than that; his head is as far in. */
const UP = 1.3, LEG = 1.21;
/** The point his feet go round, and how far from it they are. All that is marked in the air, and all that strikes there, is measured from this. */
export const PIVOT_Y = HANG.height + ROPE + UP, FEET = ROPE + LEG;
export interface Spot { x: number; y: number }
/** Where his feet are at an angle from hanging (rad, + to the right), hauled up by `lift` (0..1), on so much line; and his head. */
export const feet = (angle: number, lift = 0, rope = ROPE): Spot => ({ x: (rope + LEG) * Math.sin(angle), y: PIVOT_Y - (rope + LEG) * Math.cos(angle) + lift * HANG.climb!.by });
const head = (angle: number, lift = 0, rope = ROPE): Spot => ({ x: (rope - LEG) * Math.sin(angle), y: PIVOT_Y - (rope - LEG) * Math.cos(angle) + lift * HANG.climb!.by });

// -------------------------------------------------------------- the blows --

/** Half the air is struck from this far past the middle (deg), and this much of the edge of it is let off. */
export const PAST = 15, MERCY = 3;
/** Hank's own swing: how far to his side of the field the point is that he swings from and how high (m), how much wire he is on, and how far from that
 * point the end of his scythe goes. From so far out (deg) he comes down, and so far past hanging he goes, in so many seconds. */
export const REAP = { out: 7.5, high: 10.1, wire: 8, far: 11.3, near: 3.2, from: 50, to: -70, seconds: 1.15 } as const;
/** ...where the front of it is, so far through it (deg, + being his own side of it). */
export const reaping = (u: number): number => { const { from, to } = REAP, k = clamp(u, 0, 1); return (from + to) / 2 + (from - to) / 2 * Math.cos(Math.PI * k); };
/** The live wire is so high (m), and he is over it from here. */
export const WIRE = 2.3, OVER_WIRE = 2.15;
/** From the string being let go to its being there (s). */
export const FLIGHT = .42;
/** From his head stopping dead to his coming, or letting go (s): he has aimed. */
export const AIMED = .55;
/** How fast the string goes round his head with so long to go, of so long in all (rad/s): faster and faster, and then he has aimed, and it is as fast as it gets. (His fist and what hangs from it both go by this.) */
export const whirling = (due: number, total: number): number => lerp(4.2, 9.2, smooth(1 - (due - AIMED) / Math.max(.2, total - AIMED)));

/** What there is to hit, on the way of the rider's feet: so many degrees from hanging, and within `r` of it. */
export interface Mark extends Spot { r: number }
const onArc = (side: Side, degrees: number, r: number, lift = 0): Mark => { const p = feet(rad(degrees) * side, lift); return { x: p.x, y: p.y, r }; };
/** Out of reach of one who only leans (he gets to 40°), and the first thing that one who swings across comes to. */
const WOUND = [57, 66, 87] as const, WOUND_R = 1.75;
/** Hank is hit wherever a pair of boots gets to him, hat, shins and all: how far it is from them to the nearest of him. */
const reach = (boots: Spot, him: Spot): number => Math.hypot(boots.x - him.x, boots.y - clamp(boots.y, him.y - 1.3, him.y + 1.5));
/** The tyre: how high the top of it is (m), how far out its near side, and where Hank is, over it. Jump at the bottom of the swing, where the wire has just had it, has him up in time however fast he
 * comes: his feet are then at 5.0, 5.7 and 6.6 m as he gets to the side of it, and without it at 3.5, 4.2 and 5.1, whatever his swing. (How wide he can swing has been asked in the round before: here it is how high.) */
export const TYRE = [{ high: 4.6, out: 5.8, at: 48 }, { high: 5.3, out: 6.5, at: 54 }, { high: 6.1, out: 7.2, at: 60 }] as const;

export type Act =
  // on his plank through the wheat; stiff as a post, from habit; what he does over somebody's end; and what he makes of the first sight of him
  | 'ride' | 'post' | 'notice' | 'cheer'
  // round one: drawing back, coming through, and what the scythe does to him after it
  | 'draw' | 'reap' | 'wind' | 'wound' | 'free' | 'gloat'
  // round two: the string whirled and let go; the green one served, and sent back, and what it comes to
  | 'whirl' | 'sling' | 'serve' | 'return' | 'swipe' | 'capped'
  // round three
  | 'conduct' | 'tyre' | 'boing'
  // a pair of boots, wherever they land
  | 'struck'
  // the last act: lines cut, a kite, wound in, thrown, home
  | 'cut' | 'kite' | 'lash' | 'thrown' | 'pole';

export type Say =
  | 'lift' | 'pop' | 'pop-big' | 'land' | 'draw' | 'aimed' | 'reap' | 'miss' | 'whirl' | 'sling' | 'whiz' | 'struck-him' | 'tock' | 'near' | 'open' | 'shut'
  | 'boot' | 'bat' | 'wire' | 'let-go' | 'wire-by' | 'boing' | 'tyre' | 'ping' | 'twang' | 'whump' | 'bolt' | 'gust' | 'stair' | 'over' | 'throw' | 'thunk' | 'perch' | 'sigh'
  | 'skim' | 'bonk' | 'clip' | 'bale' | 'ramp' | 'slip' | 'dead' | 'round' | 'top';
export interface Note { say: Say; x: number; y: number; z: number; side: Side; n: number }

/** Air about to be struck. `reap` is about the point Hank swings from, `half` and `low` about the rider's. */
export interface Red {
  shape: 'reap' | 'half' | 'low'; side: Side; by: Death;
  /** Seconds to the blow, and how long it burns for once it has caught. */
  left: number; of: number; /** ...and how long it has been lit. */ age: number;
  /** Drawn in outline only: the one before it has not struck yet. */
  faint: boolean;
  done: boolean;
  /** The first of the wires comes cold: it trips him, and that is all. */
  cold?: boolean;
  /** A wire that has been let go at him: how long it takes from there (s). Till then it is on its way to where it hangs, or hangs there. */
  goes?: number;
}
/** Where his feet are to go. */
export interface Green extends Mark { side: Side; on: 'hank' | 'tyre' | 'pumpkin' | 'crow'; /** 0..1, as it comes up. */ up: number; /** Seconds left of it, and of how many. */ left: number; of: number; /** How long he has hung still with his thumb toward it (s): it wants a swing, and that starts on the other side. */ still?: number }
/** The green pumpkin: out to him (+) or back to Hank (-), 0 at the scythe and 1 at his feet. */
export interface Rally { side: Side; way: 1 | -1; t: number; x: number; y: number; n: number; live: boolean }
/** Something on the road: a bale that rolls at him, or a ramp of them that lies there. */
export interface Lump { kind: 'bale' | 'ramp'; z: number; high: number; gone: boolean }
/** A crow: skimming at him, with an end of the wire, or a step on the way up. */
export interface Crow { i: number; mode: 'off' | 'rise' | 'skim' | 'hit' | 'stair' | 'wire'; x: number; y: number; z: number; t: number; side: Side }

/** The rider, as of the last step he took. */
export interface RiderNow {
  /** In the swing; how far round he is (rad, + to the right), how fast (rad/s), how far hauled up (0..1), and whether his gloves are slipping. */
  flying: boolean; angle: number; spin: number; lift: number; slipping: boolean;
  /** The stick, -1..1; where he is across the field and over the road, and how fast he climbs. */
  stick: number; x: number; y: number; climb: number;
  /** How fast he goes along the road (m/s). */
  pace: number;
  onGround: boolean; alive: boolean; spinning: boolean; started: boolean;
}
export type Death = 'scythe' | 'pumpkin' | 'wire' | 'bolt' | 'bale';
/** Things to do to him, asked for here and done when he next steps. */
export type Order =
  | { do: 'push'; spin: number } | { do: 'kick'; side: Side; spin: number } | { do: 'launch'; speed: number }
  | { do: 'stagger'; side: Side; grace: number } | { do: 'kill'; how: Death; side: Side };

/** What the lens has to hold. (`cut`: up his lines, from behind him. `caught`: whose hands they are in.) */
export type View = 'road' | 'swing' | 'cut' | 'caught' | 'kite' | 'throw' | 'pole';

export const CROWS = 6;
/** How much faster than the road a bale comes at him that is rolled down it (m/s); and how fast the wire does. */
export const ROLLING = 4, WIRE_PACE = 17;
/** How far off (s) the wire hangs and waits for him. */
const HANGS = .88;
/** How far off his pole is at each stop (m); as he is thrown at it; and how long he is in the air (s). */
export const POLE = [380, 300, 230, 170] as const, THROW = 46, THROWN = 1.5;
/** How often he has to go over the top for all of the wire to be round Hank. */
export const LAPS = 5;

export class HankFight {
  health = MAX_HEALTH; stop = 0; beat = '';
  /** The last of his health is gone; and it is over, and the results may come. */
  beaten = false; over = false;
  readonly dice = new Dice(0x4a7);
  readonly rider: RiderNow = { flying: false, angle: 0, spin: 0, lift: 0, slipping: false, stick: 0, x: 0, y: 0, climb: 0, pace: 18, onGround: true, alive: true, spinning: false, started: false };
  readonly orders: Order[] = []; readonly notes: Note[] = [];
  /** Seconds of nearly nothing: a blow has landed. */
  hitStop = 0;

  // What the kite is told.
  flight: KiteFlightSpan | null = null; cruise = 18;
  readonly hang: KitePendulum = { ...HANG }; readonly line: KiteFlightSpan = { at: [0, 1e9], rope: ROPE, swing: 100, free: this.hang };
  /** The rider's own lines are cut, and it is Hank he hangs from; and he has let go of those as well. */
  cut = false; gone = false;
  view: View = 'road';

  // Hank.
  act: Act = 'ride'; actT = 0; actOf = 0; side: Side = 1;
  /** How long it still is till he comes, or lets go, or the wire is there (s): it may be brought forward. 99 when he is about nothing of the kind. */
  get due(): number {
    const red = this.act === 'draw' ? this.reds.find(one => one.shape === 'reap') : this.act === 'whirl' ? this.reds[this.reds.length - 1] : this.act === 'conduct' ? this.reds.find(one => one.shape === 'low') : undefined;
    return red ? red.left - (this.act === 'whirl' ? FLIGHT : 0) : 99;
  }
  /** Where his belt is. What he hangs from is `wire` metres from that, `lean` (rad) being how far he is from hanging straight below it; `wound` is how many times
   * he has been turned round on it. */
  readonly hank = { x: 5, y: 1.5, z: RIDE_Z, lean: 0, wire: 8, wound: 0 };
  private readonly move = { x0: 0, y0: 0, z0: 0, l0: 0, w0: 0, x: 0, y: 0, z: 0, lean: 0, wire: 0, t: 1, of: 1, dip: 0 };
  /** How many handfuls have come out of him: his legs and his hat; his arms; his belly and his chest, and then there is none. */
  get lost(): number { return MAX_HEALTH - this.health; }

  readonly reds: Red[] = [];
  green: Green | null = null;
  rally: Rally | null = null;
  /** The string of pumpkins last let go at him: seconds since, and the side. */
  readonly shot = { t: 99, side: 1 as Side };
  /** The wire, while there is one, and whether there is anything in it. */
  wire: { z: number; high: number; live: boolean } | null = null;
  /** Over it: where his feet are to be when it gets to him, and whether that is soon (0: it only hangs there; 1: it has been let go). */
  above: { x: number; y: number; now: number } | null = null;
  readonly lumps: Lump[] = [];
  readonly crows: Crow[] = Array.from({ length: CROWS }, (_, i) => ({ i, mode: 'off', x: 0, y: 0, z: -30, t: 0, side: 1 }));
  /** The last act: how often the wire has been round him, and how much of him is bound (0..1). */
  laps = 0; bound = 0;
  /** He has been over the top, and is to go on over it: which way. */
  round: Side | 0 = 0;
  /** Seconds since the last bolt fell, and the side. */
  readonly bolt = { t: 99, side: 1 as Side };
  /** How far ahead his pole is (m), once it stands still; and seconds since he was thrown at it. */
  poleZ = 380; thrown = 99;

  // The top of the rider's last swing: the side, how far out, how long ago.
  topSide: Side = 1; topAngle = 0; sinceTop = 99;
  private wasSpin = 0;
  private script: Script = this.idle();
  /** Openings he has let go by, one after the other: after two they get easier. */
  private missed = 0;
  /** How often he has died in this round. Every time he is given a little longer to see things in; whoever is quick never knows (`hurry`). */
  private deaths = 0;
  private long(seconds: number): number { return seconds * (1 + .11 * Math.min(3, this.deaths)); }
  /** What he has seen once and need not again. */
  private readonly shown = new Set<string>();
  /** Hank has had his fright. */
  get met(): boolean { return this.shown.has('overture'); }
  /** Asked for by the script: the start of this stop is his to come back to. */
  bankDue = false;
  /** Seconds since the start of the stop, and since he died. */
  clock = 0; deadT = 0;

  // ------------------------------------------------------------ lifecycle --

  reset(hard: boolean): void { if (hard) { this.stop = 0; this.shown.clear(); this.deaths = 0; } else if (!this.rider.alive) this.deaths++; this.begin(this.stop); }
  debugRound(round: number): void { this.shown.clear(); this.deaths = 0; this.begin(clamp(Math.round(round), 1, 4) - 1); }

  begin(stop: number): void {
    this.stop = stop; this.health = STOP_HEALTH[stop]; this.beaten = this.over = this.gone = false; this.cut = stop === 3; this.dice.reset(0x4a7 + stop * 977);
    this.orders.length = this.notes.length = this.reds.length = this.lumps.length = 0; this.hitStop = 0; this.green = this.rally = this.wire = this.above = null; this.round = 0;
    for (const crow of this.crows) Object.assign(crow, { mode: 'off', t: 0, z: -30 });
    this.flight = null; this.cruise = 18; this.easy(); this.view = 'road'; this.shot.t = this.bolt.t = this.thrown = 99;
    this.laps = 0; this.bound = 0; this.poleZ = POLE[stop]; this.missed = 0; this.clock = this.deadT = 0; this.wasSpin = 0; this.sinceTop = 99; this.topAngle = 0;
    Object.assign(this.hank, stop === 3 ? { x: 0, y: 12.5, z: -13, lean: 0, wire: 0, wound: 0 } : { x: 5, y: 1.5, z: RIDE_Z, lean: 0, wire: 8, wound: 0 }); this.move.t = this.move.of;
    this.rider.alive = true; this.rider.flying = this.rider.started = false; this.rider.angle = this.rider.spin = this.rider.lift = 0;
    this.bankDue = true; this.does(stop === 3 ? 'kite' : 'ride', 0, 1); this.script = this.play(stop); this.beat = '';
  }

  /** One step, after he has taken his. */
  step(dt: number): void {
    this.actT += dt; this.shot.t += dt; this.bolt.t += dt; this.thrown += dt;
    if (!this.rider.alive) {
      // (nothing goes on behind the picture of his end but Hank's pleasure in it)
      if (!this.deadT) {
        this.reds.length = 0; this.green = this.above = null; this.round = 0; this.rider.pace = 0; this.say('dead');
        // (a wire that was still on its way to him, when it was something else that had him, does not come: it would go right through the picture of that)
        if (this.wire && this.by !== 'wire') { this.wire = null; for (const crow of this.crows) if (crow.mode === 'wire') crow.mode = 'off'; }
        // (he comes and dances over him; but one who is stuck to the glass he need not come to: he has the whole picture between them)
        if (!this.beaten && this.stop < 3) { this.does('cheer'); if (this.by !== 'scythe') this.goTo(3.6 * signOf(this.hank.x || -this.rider.x), 4.2, -2.6, .55, { wire: 6 }); }
      }
      // (what was in the air comes down, all the same)
      this.deadT += dt; this.carry(dt); this.fly(dt); return;
    }
    if (!this.rider.started) return;
    this.clock += dt; this.watch(dt); this.carry(dt); this.burn(dt); this.fly(dt);
    this.script.next();
  }

  /** What there is to know of his swing: where he topped out last, and when. */
  private watch(dt: number): void {
    const r = this.rider; this.sinceTop += dt;
    if (r.flying && this.wasSpin && r.spin * this.wasSpin < 0 && Math.abs(near(r.angle)) > rad(8)) {
      this.topSide = signOf(near(r.angle)); this.topAngle = Math.abs(near(r.angle)); this.sinceTop = 0; this.say('top', { side: this.topSide, n: this.topAngle / DEG });
    }
    this.wasSpin = r.flying ? r.spin : 0;
    if (r.slipping && !this.slipped) this.say('slip', { x: r.x, y: r.y, z: 0 }); this.slipped = r.slipping;
  }
  private slipped = false;

  /** Hank on his way from one place to the next. */
  private carry(dt: number): void {
    const m = this.move, h = this.hank;
    if (this.act === 'ride' || this.act === 'cheer' && this.by === 'scythe') {
      // (through the wheat beside the road, first on the one side of it and then the other, never far from where he can look back at him)
      const want = signOf(this.side) * (8.2 + .5 * Math.sin(this.clock * 1.7)); h.x += clamp(want - h.x, -9 * dt, 9 * dt); h.y += (1.5 + .12 * Math.sin(this.clock * 5) - h.y) * Math.min(1, dt * 6); h.z += (RIDE_Z - h.z) * Math.min(1, dt * 3); h.lean += (0 - h.lean) * Math.min(1, dt * 5); h.wire += (8 - h.wire) * Math.min(1, dt * 4); h.wound *= Math.exp(-dt * 6); return;
    }
    if (m.t >= m.of) return;
    m.t = Math.min(m.of, m.t + dt); const k = smooth(m.t / m.of);
    h.x = lerp(m.x0, m.x, k); h.y = lerp(m.y0, m.y, k) - m.dip * Math.sin(Math.PI * k); h.z = lerp(m.z0, m.z, k); h.lean = lerp(m.l0, m.lean, k); h.wire = lerp(m.w0, m.wire, k);
  }
  private goTo(x: number, y: number, z: number, seconds: number, o: { lean?: number; wire?: number; dip?: number } = {}): void {
    const h = this.hank; Object.assign(this.move, { x0: h.x, y0: h.y, z0: h.z, l0: h.lean, w0: h.wire, x, y, z, lean: o.lean ?? 0, wire: o.wire ?? h.wire, dip: o.dip ?? 0, t: 0, of: Math.max(STEP, seconds) });
  }
  /** On his own swing: at so many degrees (+ being his side of it), about the point he swings from on that side. */
  private swung(side: Side, degrees: number): void {
    const h = this.hank, a = rad(degrees) * side; this.move.t = this.move.of; h.x = side * REAP.out + REAP.wire * Math.sin(a); h.y = REAP.high - REAP.wire * Math.cos(a); h.z = BESIDE; h.lean = a; h.wire = REAP.wire;
  }

  // ----------------------------------------------------------- what is lit --

  private light(shape: Red['shape'], side: Side, seconds: number, by: Death): Red {
    const red: Red = { shape, side, by, left: seconds, of: seconds, age: 0, faint: this.reds.length > 0, done: false }; this.reds.push(red); return red;
  }
  private burn(dt: number): void {
    for (const red of [...this.reds]) {
      red.left -= dt; red.age += dt; this.hurry(red); if (red.left > 1e-6) continue;
      // (his scythe is not everywhere at once: it strikes as it gets there, and goes out when it has been)
      if (red.shape === 'reap') { red.left = 0; if (!red.done) continue; } else { red.done = true; this.falls(red); }
      this.reds.splice(this.reds.indexOf(red), 1);
    }
    // (what was only drawn in outline catches as the one before it goes out)
    const next = this.reds[0]; if (next?.faint) { next.faint = false; next.of = next.left; }
  }
  /** Once he is on his way out of it, and with enough of a swing to get there, there is nothing more to wait for: it falls as he tops out on the other side, and the next may
   * begin. So whoever is quick has a quick fight, and nobody is called back out of one through another. (Hank's head is still seen to stop first, and for as long as ever.) */
  private hurry(red: Red): void {
    // (and never before there has been time to see it, and for Hank to get there)
    const r = this.rider, reap = red.shape === 'reap', least = Math.max(reap ? AIMED : red.by === 'bolt' ? .1 : FLIGHT + AIMED, (reap ? .9 : 1.3) - red.age);
    // (only for one who means to go: his thumb is over that way, or he is clear of it already. Who is swinging out of it with his thumb still on the wrong side has all the time there was)
    if (red.shape === 'low' || !r.flying || red.left <= least || r.spin * red.side >= 0 || r.stick * red.side > -.3 && near(r.angle) * red.side > -rad(PAST)) return;
    const top = this.apex(-red.side as Side); if (top && Math.abs(top.angle) > rad(PAST + 13)) red.left = Math.max(least, Math.min(red.left, top.t - (reap ? .72 : 0)));
  }
  /** It strikes: is he in it? */
  private falls(red: Red): void {
    const r = this.rider; if (red.by === 'pumpkin') this.say('whiz', { side: red.side });
    if (red.by === 'bolt') { this.bolt.t = 0; this.bolt.side = red.side; this.say('bolt', { side: red.side }); }
    if (!r.flying) return;
    const at = feet(near(r.angle), this.cut ? 0 : r.lift, this.line.rope);
    if (!(red.shape === 'half' ? Math.atan2(at.x * red.side, PIVOT_Y - at.y) > -rad(PAST - MERCY) : at.y < OVER_WIRE)) return;
    if (red.cold) this.clip(signOf(r.spin)); else this.fells(red.by, red.side);
  }
  private fells(how: Death, side: Side): void {
    this.by = how; const r = this.rider, at = r.flying ? feet(r.angle, r.lift, this.line.rope) : r; this.say('struck-him', { x: at.x, y: at.y, side }); this.orders.push({ do: 'kill', how, side: -side as Side });
  }

  /** The side he is on, or is on his way to; one who only hangs there is dealt one. */
  private hisSide(): Side {
    const r = this.rider, lead = near(r.angle) + r.spin * .3;
    return Math.abs(lead) > rad(7) ? signOf(lead) : this.dice.sign() < 0 ? -1 : 1;
  }

  // --------------------------------------------------------- odds and ends --

  private does(act: Act, seconds = 0, side: Side = this.side): void { this.act = act; this.actT = 0; this.actOf = seconds; this.side = side; }
  private say(say: Say, o: Partial<Note> = {}): void { this.notes.push({ say, x: this.hank.x, y: this.hank.y, z: this.hank.z, side: this.side, n: 0, ...o }); }
  private *idle(): Script { for (;;) yield; }
  private *wait(seconds: number): Script { for (let t = 0; t < seconds - 1e-6; t += STEP) yield; }
  private *until(done: () => boolean, limit = 1e9): Script { for (let t = 0; t < limit && !done(); t += STEP) yield; }
  private easy(): void { Object.assign(this.hang, HANG, { over: false }); this.line.rope = ROPE; this.line.swing = 100; }

  // -------------------------------------------------------------- the script --

  private *play(stop: number): Script {
    // (a round is his as he takes the last of it, and not when he is down again)
    if (stop <= 0) { yield* this.overture(); yield* this.roundOne(); this.reached(1); yield* this.rest(); yield* this.down(); yield* this.skims(); }
    if (stop <= 1) { if (stop === 1) yield* this.again(); yield* this.roundTwo(); this.reached(2); yield* this.down(); yield* this.bales(); }
    if (stop <= 2) { if (stop === 2) yield* this.again(); yield* this.roundThree(); this.reached(3); }
    yield* this.twoSticks(stop === 3);
    yield* this.home();
  }
  private reached(stop: number): void { this.stop = stop; this.poleZ = POLE[stop]; this.bankDue = true; this.missed = this.deaths = 0; this.say('round', { n: stop }); }
  /** Back at the start of a round: on the road no longer than it takes to look up. */
  private *again(): Script { this.beat = 'again'; yield* this.road(this.back); }
  /** How long he is on the road before he is up again: not long, and the second time in the same round hardly at all. */
  private get back(): number { return this.deaths > 1 ? .9 : 1.7; }
  /** What he died of, last. */
  by: Death = 'scythe';
  /** How often he has come back to this round. */
  get tries(): number { return this.deaths; }

  /** On the road behind him for so long, and then a ramp that throws him up. Popped off the top of it with Jump, he starts out on a far wider swing than one it only carries. */
  private *road(seconds: number): Script {
    this.view = 'road'; this.beat = 'road'; const LONG = 2.4;
    // (over on the other side of the road from him, where neither is behind the other)
    if (this.act !== 'kite') this.does('ride', 0, Math.abs(this.rider.x) > 1.5 ? -signOf(this.rider.x) as Side : this.side);
    yield* this.wait(Math.max(0, seconds - LONG));
    // (what lies on the road lies there: he gets to it as soon as he likes)
    const ramp: Lump = { kind: 'ramp', z: -Math.min(seconds, LONG) * this.pace, high: 1.1, gone: false }; this.lumps.push(ramp); this.say('ramp', { x: 0, y: 1, z: ramp.z });
    yield* this.until(() => ramp.z >= -.4, 9); yield* this.lift();
  }
  private *lift(): Script {
    // (he has jumped as soon as he is on his way up, however low he is yet)
    const r = this.rider, big = !r.onGround && (r.y > .5 && r.climb > -4 || r.climb > 3), way = this.leaning();
    // (one who is on his way down from a hop is thrown up as well: the swing has no floor under it)
    if (!big || r.climb < -1) this.orders.push({ do: 'launch', speed: big ? 2 : 6.5 });
    this.say(big ? 'pop-big' : 'pop', { x: r.x, y: r.y, z: 0, side: way }); this.view = this.cut ? 'kite' : 'swing';
    yield* this.wait(.12); this.flight = this.line; yield* this.until(() => r.flying, 1);
    this.orders.push({ do: 'push', spin: way * (big ? 1.5 : .8) }); this.say('lift', { x: r.x, y: r.y, z: 0, side: way });
    // (off the end of the boards is as good as off the last of them)
    let late = !big; for (let t = 0; t < .35; t += STEP) { if (late && r.lift > .08) { late = false; this.orders.push({ do: 'push', spin: way * .7 }); this.say('pop-big', { x: r.x, y: r.y, z: 0, side: way }); } yield; }
  }
  private get pace(): number { return Math.max(9, this.rider.pace); }
  private leaning(): Side { const r = this.rider; return Math.abs(r.stick) > .3 ? signOf(r.stick) : Math.abs(r.x) > .6 ? signOf(r.x) : this.dice.sign() < 0 ? -1 : 1; }

  /** Let down on to the road, wherever he hangs; Hank goes off ahead through the wheat. */
  private *down(): Script {
    const r = this.rider; this.hang.damping = .5; this.hang.brake = .9;
    yield* this.until(() => Math.abs(r.spin) < 1 && Math.abs(r.angle) < rad(26), 1.6);
    this.flight = null; this.view = 'road'; this.does('ride', 0, signOf(this.hank.x, 1)); yield* this.until(() => r.onGround, 1.4); this.easy(); this.say('land', { x: r.x, y: 0, z: 0 });
  }

  /** An opening: his feet to it, before it shuts. True if they got there. */
  private *open(on: Green['on'], side: Side, mark: Mark, seconds: number, tyre?: (typeof TYRE)[number]): Generator<void, boolean, void> {
    const r = this.rider, h = this.hank, green: Green = { ...mark, side, on, up: 0, left: seconds, of: seconds }; this.green = green; this.beat = 'open'; this.say('open', { x: mark.x, y: mark.y, side });
    let best = 99, turned = r.spin * side > 0, off = 0, inside = false, high = tyre?.high ?? 0, sure = 0, was = 99;
    // (it does not shut in his face: if he is on his way up to it by then, he is let get there)
    const comes = (): boolean => green.left > -.9 && r.spin * side > .3 && near(r.angle) * side > 0;
    for (; green.left > 0 || sure || comes(); green.left -= STEP) {
      green.up = Math.min(1, green.up + STEP / .22); green.still = Math.max(0, Math.min(1.6, (green.still ?? 0) + (Math.abs(r.spin) < .6 && r.stick * side > .3 ? STEP : -4 * STEP))); off = Math.max(0, off - STEP); if (!off && this.act === 'boing') this.does('tyre', 0, side);
      // (whoever has hauled himself up is let reach down: only the side of the tyre asks how high he is)
      const at = feet(r.angle, tyre ? r.lift : Math.min(r.lift, .5)), d = tyre ? Math.hypot(at.x - mark.x, at.y - mark.y) : reach(at, h), gap = Math.hypot(at.x - h.x, at.y - h.y); best = Math.min(best, d);
      // (once there is no missing him the swing is let carry the boots all the way into him; and he hangs from a wire, and comes a little to meet them)
      if (sure) {
        sure += STEP; if (gap < 1 || gap > was || sure > .5) { yield* this.boot(side, at); return true; } was = gap;
        this.move.t = this.move.of; h.x += clamp(at.x - h.x, -3 * STEP, 3 * STEP); h.y += clamp(at.y + .4 - h.y, -3 * STEP, 3 * STEP); yield; continue;
      }
      if (tyre) {
        // With his boots over the side of it, it is Hank; into the side of it, it is a tyre: he is boinged off it, back to where a good swing starts from. (One it came down
        // under is not over it yet: he has to come to it.)
        inside ||= at.x * side < tyre.out - .5;
        if (!off && inside && r.spin * side > .2 && at.x * side > tyre.out - .3 && r.angle * side < Math.PI / 2) {
          if (at.y > high - .25) { sure = STEP; yield; continue; }
          // (and it comes down a notch on its rope: twice, at the most)
          off = .7; high = Math.max(tyre.high - .6, high - .3); this.goTo(h.x, high + .9, h.z, .6);
          this.orders.push({ do: 'kick', side: -side as Side, spin: 2.5 }); this.does('boing', .7, side); this.say('boing', { x: at.x, y: at.y, side });
        }
      } else if (d < mark.r) { sure = STEP; yield; continue; }
      // (short of it: he feels the draught)
      const out = r.spin * side > 0; if (turned && !out && r.angle * side > rad(18)) { if (best < mark.r + 2.6) this.say('near', { x: mark.x, y: mark.y, side, n: best - mark.r }); best = 99; } turned = out;
      yield;
    }
    this.green = null; this.missed++; this.say('shut', { side }); return false;
  }
  /** Boots to it, and another handful of straw out of him. It sends him out past the lens, where what he makes of that is to be seen. */
  private *boot(side: Side, at: Spot): Script {
    this.green = null; this.missed = 0; this.health--; this.hitStop = .09;
    this.say('tock', { x: at.x, y: at.y, z: 0, side, n: Math.abs(this.rider.spin) }); this.does('struck', 1.3, side); this.goTo(side * 7.4, clamp(this.hank.y, 6.8, 8.4), NEARER, .9, { lean: side * .08, dip: -1.6 });
    this.orders.push({ do: 'kick', side: -side as Side, spin: 2 }); yield* this.wait(.5);
  }
  /** After two that went by, he hangs lower to enjoy it. */
  private get ease(): number { return this.missed >= 2 ? 11 : 0; }

  // ------------------------------------------------------------- round one --

  /** Curtain up: Hank on his plank, going stiff as a post from habit with a crow on each arm; and then he sees who is behind him. */
  private *overture(): Script {
    if (!this.shown.has('overture')) {
      this.shown.add('overture'); this.beat = 'overture'; const r = this.rider, off = (): boolean => !r.onGround;
      this.does('post', 1.3); yield* this.until(off, 1.3); this.does('notice', 1.1); yield* this.until(off, 1.1); this.does('ride');
    }
    yield* this.road(this.deaths ? this.back : 1.9);
  }

  private *roundOne(): Script {
    // (the first time he hangs there, he is let find out what he hangs from; Hank comes up on his own wire and looks him over)
    if (!this.shown.has('hang')) { this.shown.add('hang'); this.beat = 'hang'; this.does('post', 0); this.goTo(4.5, 7, -7, 1.2, { wire: 6 }); yield* this.wait(1.6); }
    yield* this.reaps([1.75]); yield* this.rest();
    yield* this.reaps([1.45, 1.4]); yield* this.rest();
    yield* this.reaps([1.35, 1.25, 1.2]);
  }
  /** Nothing is asked of him: he swings as he likes, and Hank counts what there is left of himself, where it can be seen; and goes back to his place. (He is only let down when a round is over: the air is where this is fought.) */
  private *rest(): Script { this.beat = 'rest'; yield* this.wait(1.35); if (this.hank.z > 0) this.goTo(this.hank.x, 8, -2.5, .5, { wire: 6 }); yield* this.wait(.5); }

  /** A run of them, each on the side he is on as it is begun: there is no side to sit on. The last of them has Hank wound up in his own wire. */
  private *reaps(tells: readonly number[]): Script {
    for (;; tells = tells.slice(-1)) {
      let side: Side = 1; for (let i = 0; i < tells.length; i++) { this.beat = `reap ${i + 1}/${tells.length}`; side = yield* this.reap(tells[i]); }
      if (yield* this.windUp(side, WOUND[0])) return;
    }
  }

  /** He goes to the rider's side and draws back; his head stops; and through he comes. It strikes where the scythe is, when it is there. */
  private *reap(tell: number): Generator<void, Side, void> {
    const side = this.hisSide(), out = side * REAP.out + REAP.wire * Math.sin(rad(REAP.from)) * side, high = REAP.high - REAP.wire * Math.cos(rad(REAP.from));
    const red = this.light('reap', side, tell = this.long(tell), 'scythe'); this.does('draw', tell, side); this.say('draw', { side });
    // (round in front of him, if it is to be the other side: he is seen to cross)
    const cross = this.hank.x * side < 3 && this.hank.z > -6; this.goTo(cross ? side * 4 : out, cross ? high + 2.5 : high, cross ? -5.5 : BESIDE, cross ? .4 : Math.min(.85, tell - AIMED), { lean: side * rad(REAP.from) * (cross ? .4 : 1), wire: REAP.wire });
    if (cross) { yield* this.wait(.4); this.goTo(out, high, BESIDE, Math.min(.5, tell - AIMED - .4), { lean: side * rad(REAP.from), wire: REAP.wire }); }
    yield* this.until(() => red.left <= AIMED); this.say('aimed', { side }); yield* this.until(() => red.left <= 0);
    this.does('reap', REAP.seconds, side); this.say('reap', { side }); const r = this.rider, was = [0, 0];
    for (let t = 0; t <= REAP.seconds; t += STEP) {
      const front = reaping(t / REAP.seconds); this.swung(side, front);
      // (his feet and his head: how far round from hanging each is about the point Hank swings from, to the scythe's own way of going)
      if (r.flying) for (const [i, at] of [feet(near(r.angle), r.lift), head(near(r.angle), r.lift)].entries()) {
        const dx = (at.x - side * REAP.out) * side, dy = REAP.high - at.y, far = Math.hypot(dx, dy), to = Math.atan2(dx, dy) / DEG - front, before = was[i]; was[i] = to;
        if (t && before < 0 && to >= 0 && far < REAP.far - .4 && far > REAP.near) { red.done = true; this.fells('scythe', side); return side; }
      }
      yield;
    }
    red.done = true; this.say('miss', { side }); return side;
  }

  /** Round and round after his scythe, until he hangs there with his arms to his sides, no more to be feared than a parcel. How much of it is still to come undone is how long there is. */
  private *windUp(side: Side, degrees: number): Generator<void, boolean, void> {
    const mark = onArc(side, degrees - this.ease, WOUND_R); this.does('wind', .85, side); this.goTo(mark.x, mark.y - .2, BESIDE, .85, { lean: 0, wire: 4.2, dip: 1.6 });
    for (let t = 0; t < .85; t += STEP) { this.hank.wound = 6 * smooth(t / .85); yield; }
    this.does('wound', 0, side); this.hank.wound = 6; const green = this.open('hank', side, mark, 6);
    for (;;) { const go = green.next(); if (go.done) { if (go.value) { this.hank.wound = 0; return true; } break; } if (this.green) this.hank.wound = 6 * Math.sqrt(clamp(this.green.left / 6, 0, 1)); yield; }
    this.hank.wound = 0; this.does('free', .8, side); yield* this.wait(.8); return false;
  }

  // ------------------------------------------------------------- round two --

  private *roundTwo(): Script {
    yield* this.patch(1); yield* this.rest();
    yield* this.patch(2); yield* this.rest();
    yield* this.greenOne();
  }
  private overPatch(seconds: number): void { this.goTo(0, 8.2, -6, seconds, { lean: 0, wire: 5.5 }); }

  /** String after string at the side he is on. The next is lit as he tops out on the one he ran to: whoever leaves it as he sees it has given his swing a push at the best moment there is.
   * Returns the side the last of them took. */
  private *volley(tells: readonly number[], by: 'pumpkin' | 'bolt' = 'pumpkin'): Generator<void, Side, void> {
    let side: Side = 1, before: Red | null = null;
    for (let i = 0; i < tells.length; i++) {
      const was = side, last: Red | null = before; this.beat = `string ${i + 1}/${tells.length}`;
      if (last) yield* this.until(() => last.done || last.left < .3 && this.sinceTop < STEP * 1.5 && this.topSide === -was && this.topAngle > rad(14));
      side = this.hisSide(); const red: Red = before = this.light('half', side, this.long(tells[i]), by); this.does('whirl', red.left - FLIGHT, side); this.say('whirl', { side });
      yield* this.until(() => red.left <= AIMED + FLIGHT); this.say('aimed', { side });
      yield* this.until(() => red.left <= FLIGHT); this.shot.t = 0; this.shot.side = side; this.does('sling', .5, side); this.say('sling', { side });
    }
    const end = before!; yield* this.until(() => end.left <= .1 || end.done); return side;
  }

  private *patch(step: 1 | 2): Script {
    let tells: readonly number[] = step === 2 ? [1.75, 1.6, 1.55, 1.5] : [1.95, 1.65, 1.6];
    for (;; tells = [1.9]) { this.overPatch(.7); yield* this.wait(.4); const side = yield* this.volley(tells); if (yield* this.windUp(side, WOUND[step])) return; }
  }

  /** His own swing, run on ahead of him until it comes to something, or null if it does not in that time. `thumb`: what he does with the stick meanwhile, going so fast. */
  private ahead(seconds: number, thumb: (w: number) => number, is: (t: number, a: number, w: number, before: number, turned: number) => boolean): { t: number; angle: number; spin: number } | null {
    const r = this.rider, h = this.hang, lean = Math.sin(rad(h.lean)), top = h.over ? 1e9 : rad(this.line.swing!); let a = near(r.angle), w = r.spin;
    for (let t = 0; t < seconds; t += STEP) {
      const a0 = a, w0 = w; w += (h.rate * h.rate * (lean * thumb(w) - Math.sin(a)) - 2 * h.damping * h.rate * w - h.drag * w * Math.abs(w)) * STEP; a += w * STEP; if (Math.abs(a) > top) { a = Math.sign(a) * top; w *= .5; }
      if (is(t, a, w, a0, w0)) return { t, angle: a, spin: w };
    }
    return null;
  }
  /** When he will next top out on that side, and how far out. (He is taken at his word that he means to go where he is going.) */
  private apex(side: Side): { t: number; angle: number } | null { return this.ahead(2.6, w => Math.sign(w) || side, (_t, a, w, _a, w0) => w0 * side > 0 && w * side <= 0 && a * side > 0); }

  /** There is one left, and it is not ripe. It has the green on it: sent back at the top of his swing, three times, it is Hank who is late, and then he has it on for a hat. Every time it is further up, and does not hang there as long. */
  private *greenOne(): Script {
    const r = this.rider, HIGH = [60, 76, 86];
    for (let tries = 0;; tries++) {
      this.overPatch(.7); yield* this.wait(.4);
      let side = yield* this.volley([2]); const turns = tries >= 2 ? 1 : 2; let won = false; this.beat = 'green one'; this.does('serve', .3, side); yield* this.wait(.3);
      for (let n = 0; ; n++) {
        const ball: Rally = this.rally = { side, way: 1, t: 0, x: 0, y: 6, n, live: true }; this.say('bat', { side, n });
        const high = HIGH[n] - this.ease, green: Green = this.green = { ...onArc(side, high, 2.2), side, on: 'pumpkin', up: 0, left: 99, of: 99 }; let met = false;
        const hangs = this.long([1.6, 1.42, 1.3][n]) + this.missed * .12;
        for (let t = 0; t < hangs; t += STEP) {
          green.up = Math.min(1, green.up + STEP / .2); ball.t = Math.min(1, t); ball.x = green.x; ball.y = green.y;
          const at = feet(r.angle, Math.min(r.lift, .4)); if (ball.t > .82 && Math.hypot(at.x - green.x, at.y - green.y) < green.r) { met = true; break; }
          yield;
        }
        this.green = null;
        if (!met) { ball.live = false; this.say('whiz', { side }); break; }
        this.say('boot', { x: ball.x, y: ball.y, z: 0, side, n }); this.orders.push({ do: 'push', spin: -side * .35 }); ball.way = -1; ball.t = 1; const last = n >= turns;
        this.does(last ? 'swipe' : 'return', .5, -side as Side); for (let t = 0; t < .5; t += STEP) { ball.t = 1 - t / .5; yield; }
        if (last) { won = true; break; } side = -side as Side;
      }
      this.rally = null;
      if (won) { this.missed = 0; this.health--; this.hitStop = .09; this.does('capped', 1.6); this.say('tock', { side, n: 3 }); yield* this.wait(1.2); break; }
      this.missed++; this.does('gloat', .9); yield* this.wait(.9);
    }
  }

  // ----------------------------------------------------------- round three --

  private *roundThree(): Script {
    yield* this.liveWire(0); yield* this.rest();
    yield* this.liveWire(1); yield* this.rest();
    yield* this.liveWire(2);
  }

  /** When he will next be at the bottom of his swing; null if he will not. (If he is swinging at all, he is taken at his word that he goes with it: by then he has turned his thumb.) */
  private bottom(): number | null { const on = Math.abs(this.rider.stick) > .3 ? 1 : 0; return this.ahead(1.7, w => on * Math.sign(w), (_t, a, w, a0) => a0 * a <= 0 && Math.abs(w) > .5)?.t ?? null; }
  /** Which side of the road he will be over by then, with his thumb where it is. */
  private sideIn(seconds: number): Side { const { stick } = this.rider, at = this.ahead(seconds + 1, () => stick, t => t >= seconds)!; return signOf(Math.abs(at.angle) > rad(8) ? at.angle : at.spin); }

  /** How long the next wire will be on its way (s): never so short that there is no time to see it, and the first time longer. And how far off it starts from, for that (m). */
  private get wireIn(): number { return this.long(this.health === STOP_HEALTH[2] ? 2.4 : 1.7); }
  get wireFrom(): number { return this.wireIn * WIRE_PACE; }
  /** Something to have him swinging (the last time, everything there has been); then the wire. And when he is over that there is Hank in his tyre, coming down on the other side of the road, and it takes the same again:
   * a whole swing, and hauled up at the end of it. */
  private *liveWire(step: 0 | 1 | 2): Script {
    let tyre: (typeof TYRE)[number] = TYRE[step];
    for (let first = true;; first = false) {
      if (first && step === 2) { this.beat = 'reap'; yield* this.reap(1.35); }
      this.overPatch(.7); yield* this.wait(.4);
      // (what it wants of him he is let find out for nothing)
      if (!this.shown.has('wire')) { this.shown.add('wire'); yield* this.bring(false); yield* this.wait(.35); }
      if (step) yield* this.volley([step === 2 && first ? 1.7 : 1.9]);
      yield* this.bring(true); yield* this.wait(.1); if (this.missed >= 2) tyre = TYRE[Math.max(0, step - 1)];
      const side = -this.sideIn(.4) as Side, mark = onArc(side, tyre.at, 2, .6); this.does('tyre', 0, side); this.goTo(mark.x, tyre.high + .9, BESIDE, .5, { lean: 0, wire: 5 }); this.say('tyre', { x: mark.x, y: tyre.high, side });
      yield* this.wait(.4); if (yield* this.open('tyre', side, mark, 6.4, tyre)) return;
      this.does('free', .8, side); yield* this.wait(.5);
    }
  }
  /** The wire, from hedge to hedge between two crows, and gone by. It comes to where there is no missing it, and hangs there and spits, until he falls back from the top of his swing; and then it comes, to be there as he goes
   * through the bottom of it, where Jump is the only way over. (One who hardly swings has not long to wait for it. And it keeps its eye on him till the last: he may yet change his mind.) */
  private *bring(live: boolean): Script {
    const r = this.rider, red = this.light('low', this.side, this.wireIn * (live ? 1 : .8), 'wire'), above = this.above = { x: 0, y: WIRE + 2.2, now: 0 }; red.cold = !live; this.beat = 'wire'; this.does('conduct', red.left);
    this.wire = { z: -red.left * WIRE_PACE, high: WIRE, live }; this.say('wire', { x: 0, y: WIRE, z: this.wire.z, n: live ? 1 : 0 });
    for (const side of [-1, 1] as const) Object.assign(this.crows[side < 0 ? 4 : 5], { mode: 'wire', t: 0, side, x: side * 13, y: WIRE, z: this.wire.z });
    // (where it gets to him is the bottom of his swing; or right where he is, if he hardly has one)
    const far = (left: number): void => { if (this.wire) this.wire.z = -left * WIRE_PACE; }, still = (): boolean => Math.abs(r.spin) < .8 && Math.abs(near(r.angle)) < rad(26), over = (): void => { above.x += ((still() ? feet(r.angle).x : 0) - above.x) * .12; }; let hung = 0, comes = .7;
    yield* this.until(() => { far(red.left); over(); return red.left <= HANGS; });
    yield* this.until(() => {
      red.left = HANGS; far(HANGS); hung += STEP; over(); const to = this.bottom(); if (to !== null && to > .45 && to < HANGS) { comes = to; return true; }
      return hung > 2.2 || hung > .3 && still();
    });
    red.left = red.goes = comes; above.now = 1; this.say('let-go', { x: 0, y: WIRE, z: -HANGS * WIRE_PACE, n: live ? 1 : 0 });
    yield* this.until(() => {
      if (red.left > .25) { const to = this.bottom(); if (to !== null) red.left += clamp(to - red.left, -.5 * STEP, .8 * STEP); }
      over(); if (!red.done) far(HANGS * red.left / comes); return red.done;
    });
    this.above = null; this.say('wire-by', { x: 0, y: WIRE, z: 0, n: live ? 1 : 0 });
  }

  // ------------------------------------------------------- between the rounds --

  /** The crows, up out of the wheat and along the road at him. Hopped, or spun through; one that gets him only knocks him about. */
  private *skims(): Script {
    this.view = 'road'; this.beat = 'skims'; yield* this.wait(.8); let n = 0;
    for (const at of [[0], [-1, 1]]) {
      const x = clamp(this.rider.x, -3, 3);
      for (const off of at) { const crow = this.crows[n++ % CROWS]; Object.assign(crow, { mode: 'rise', t: 0, x: clamp(x + off, -6.6, 6.6), y: .6, z: -30, side: off < 0 ? -1 : 1 }); }
      this.say('skim', { n: at.length, x, y: 1, z: -30 }); yield* this.wait(2.5);
    }
    yield* this.wait(.3); yield* this.road(2.6);
  }
  /** Bales, bound in hot wire and rolled at him down the road from hedge to hedge, to be jumped; and then ones that lie there, and are a ramp. */
  private *bales(): Script {
    this.view = 'road'; this.beat = 'bales'; yield* this.wait(.6);
    for (let i = 0; i < 2; i++) { const z = -2.4 * (this.pace + ROLLING); this.lumps.push({ kind: 'bale', z, high: 1.15, gone: false }); this.say('bale', { x: 0, y: 1, z }); yield* this.wait(1.9); }
    yield* this.road(2.4);
  }

  /** What comes at him, along the road and over it. */
  private fly(dt: number): void {
    const r = this.rider; if (this.wire) { this.wire.z += WIRE_PACE * 1.25 * dt; if (this.wire.z > 10) this.wire = null; }
    for (const lump of [...this.lumps]) {
      const before = lump.z; lump.z += (r.pace + (lump.kind === 'bale' ? r.alive ? ROLLING : ROLLING * 3 : 0)) * dt; if (lump.z > 14) this.lumps.splice(this.lumps.indexOf(lump), 1);
      if (lump.kind === 'bale' && !lump.gone && before < 0 && lump.z >= 0) { lump.gone = true; if (r.y < lump.high - .5) this.fells('bale', this.dice.sign() < 0 ? -1 : 1); }
    }
    for (const crow of this.crows) {
      if (crow.mode === 'off') continue; crow.t += dt;
      if (crow.mode === 'rise') { crow.y = .6 + 2.6 * Math.sin(Math.PI * smooth(crow.t / .9)); if (crow.t > .9) { crow.mode = 'skim'; crow.t = 0; } }
      else if (crow.mode === 'wire') { if (this.wire) { crow.z = this.wire.z; crow.y = this.wire.high + .3 * Math.sin(crow.t * 13); } else crow.mode = 'off'; }
      else if (crow.mode === 'skim') {
        const before = crow.z; crow.z += 21 * dt; crow.y += (.8 - crow.y) * Math.min(1, dt * 6);
        if (before < .9 && crow.z > -.9 && Math.abs(crow.x - r.x) < (r.spinning ? 2 : 1.2) && r.y < 1.35) {
          if (r.spinning) { crow.side = crow.x < r.x ? -1 : 1; this.say('bonk', { x: crow.x, y: crow.y, z: crow.z, side: crow.side }); } else this.clip(crow.x < r.x ? 1 : -1);
          crow.mode = 'hit'; crow.t = 0;
        } else if (crow.z > 12) crow.mode = 'off';
      } else if (crow.mode === 'hit') { crow.x += crow.side * 7 * dt; crow.y += (7 - 16 * crow.t) * dt; crow.z -= 6 * dt; if (crow.t > 1.4) crow.mode = 'off'; }
    }
  }
  private clip(side: Side): void { this.orders.push({ do: 'stagger', side, grace: 1.1 }); this.say('clip', { x: this.rider.x, y: this.rider.y, z: 0, side }); }

  // ------------------------------------------------------------ the last act --

  /** Out of straw, he has the rider's lines, and now they are his own; and the wind gets under his coat. Over the top, and over, until there is no wire left. */
  private *twoSticks(fresh: boolean): Script {
    const r = this.rider; this.beat = 'cut'; const CATCH = ROPE + UP + HANG.height + .8;
    if (fresh) { yield* this.road(this.back); this.goTo(0, CATCH, -.8, .8, { wire: 0 }); this.does('kite'); }
    else {
      this.view = 'cut'; this.does('cut', 1.7); this.goTo(0, CATCH + 1.5, -2.5, 1.1, { wire: 3 }); Object.assign(this.hang, { damping: .75, brake: .75, lean: 7 });
      // Line after line; for a moment he has nothing; and then he has the end of Hank's wire.
      yield* this.wait(1.1); for (let i = 0; i < 4; i++) { this.say('ping', { x: 0, y: CATCH - 1, z: 0, n: i }); yield* this.wait(.13); }
      // (and that was his own as well: there go two kites)
      this.cut = true; this.view = 'caught'; this.say('twang', { x: 0, y: CATCH + 2, z: -2 }); for (let t = 0; t < .34; t += STEP) { this.hang.height = HANG.height - .8 * smooth(t / .34); yield; }
      this.goTo(0, CATCH, -.8, .35, { wire: 0 }); this.does('kite'); this.say('whump', { x: 0, y: CATCH, z: 0 }); this.hitStop = .05;
      for (let t = 0; t < .3; t += STEP) { this.hang.height = HANG.height - .8 + .8 * smooth(t / .3); yield; } this.hang.height = HANG.height;
    }
    this.cruise = 22; this.beat = 'kite'; Object.assign(this.hang, HANG, { over: true, drag: .02, climb: { ...HANG.climb!, by: 1.6, along: true } });
    if (fresh) this.say('whump', { x: 0, y: CATCH, z: 0 });
    // (that is to be seen: he has the lines in his own two hands, and the wind has him)
    yield* this.wait(fresh ? 0 : .45); this.view = 'kite'; yield* this.wait(fresh ? .35 : .55);
    // The crows are steps on the way up: one that a good push gets to, one past the level, one at the very top. Each shows as the one before it is trodden on.
    // Lightning is on the side he tops out on: the same law as ever, and it takes him over. While he goes round and round there is neither; if he does not, there is both again.
    const STEPS = [50, 104, 180], STALLED = 1.9; let step = 0, stair: Crow | null = null, turn = Math.floor((r.angle + Math.PI) / TURN), rope = ROPE, want = ROPE, bolt: Red | null = null, bolts = 0, since = STALLED, rest = 1, still = fresh ? 0 : .3;
    const away = (): void => { if (stair?.mode === 'stair') { stair.mode = 'hit'; stair.t = 0; } stair = null; this.green = null; };
    // (never in the red: it is always the way out of that which leads to one. So there is none before there is something to get out of)
    const place = (side: Side): void => {
      const p = feet(rad(STEPS[step]) * side, 0, rope), crow = stair = this.crows[step]; Object.assign(crow, { mode: 'stair', t: 0, x: p.x, y: p.y, z: -.3, side });
      this.green = { x: p.x, y: p.y, r: 2.2, side, on: 'crow', up: 0, left: 99, of: 99 };
    };
    while (this.laps < LAPS) {
      const at = feet(r.angle, 0, rope), mine = stair as Crow | null; since += STEP; if (this.green) this.green.up = Math.min(1, this.green.up + STEP / .25);
      // (once he is over he falls, and comes up again on the other side with all that he had: a thumb that is still the wrong way round does not stop him in that)
      const falls = this.laps > 0 && since < 1.4; this.hang.brake = falls ? HANG.damping : HANG.brake; this.round = this.laps && since < STALLED ? signOf(r.spin) : 0;
      if (falls && r.stick * r.spin < 0) this.orders.push({ do: 'push', spin: signOf(r.spin) * Math.abs(r.stick) * HANG.rate ** 2 * Math.sin(rad(HANG.lean)) * STEP });
      if (since >= STALLED && !mine && step < STEPS.length && this.reds.length < 2 && (step || this.reds.length)) place(-(this.reds[0]?.side ?? signOf(near(r.angle))) as Side);
      if (mine?.mode === 'stair' && Math.hypot(at.x - mine.x, at.y - mine.y) < 2.2) { this.say('stair', { x: mine.x, y: mine.y, z: 0, side: mine.side, n: step }); away(); this.orders.push({ do: 'push', spin: signOf(r.spin) * .5 }); step++; }
      // (whoever is late for one after the other has the wind take him under the arms, every time a little more)
      if (bolt?.done) { bolt = null; rest = 1.2; if (++bolts > 3) { this.orders.push({ do: 'push', spin: signOf(r.spin) * Math.min(1.5, (bolts - 3) * .3) }); this.say('gust', { x: at.x, y: at.y, z: 0, side: signOf(r.spin), n: Math.min(5, bolts - 3) }); } } rest -= STEP;
      // (and at first there is only that to look at: that Hank is the kite)
      if ((still -= STEP) <= 0 && since >= STALLED && this.reds.length < 2 && (this.sinceTop < STEP * 1.5 && this.topAngle > rad(14) && this.topSide !== bolt?.side && (bolt?.left ?? 0) < .3 || !bolt && rest <= 0)) {
        const side = this.sinceTop < .1 ? this.topSide : this.hisSide(); bolt = this.light('half', side, this.long(this.shown.has('bolt') ? 1.8 : 2.2), 'bolt'); this.shown.add('bolt'); this.say('aimed', { x: side * 7, y: 18, z: -2, side });
        const waits = stair as Crow | null; if (waits?.mode === 'stair' && waits.side === side && step < 2) { if (this.reds.length > 1) away(); else place(-side as Side); }
      }
      const now = Math.floor((r.angle + Math.PI) / TURN);
      if (now !== turn) {
        turn = now; since = 0; step = 1; this.laps++; want = ROPE - this.laps * 1.35; this.poleZ = lerp(POLE[3], THROW, this.laps / LAPS); this.hitStop = .07; this.reds.length = 0; bolt = null; bolts = 0; rest = 0; away();
        this.say('over', { x: at.x, y: at.y, z: 0, n: this.laps }); this.does('lash', .7); this.orders.push({ do: 'push', spin: signOf(r.spin) * .5 });
      }
      if (rope !== want) { const before = rope; rope = Math.max(want, rope - 4 * STEP); this.onWire(rope); this.orders.push({ do: 'push', spin: r.spin * (before / rope - 1) * .8 }); }
      this.bound += clamp(this.laps / LAPS - this.bound, -.05, .05); if (this.act === 'lash' && this.actT > .7) this.does('kite'); yield;
    }
    // And in: there is no more wire.
    this.round = 0; this.beat = 'thrown'; for (let t = 0; t < .3; t += STEP) { this.onWire(lerp(rope, 1.6, smooth(t / .3))); yield; }
    this.health = 0; this.beaten = true; this.hitStop = .16; this.bound = 1; this.thrown = 0; this.view = 'throw'; this.poleZ = THROW; this.does('thrown', THROWN); this.say('throw', { x: 0, y: CATCH, z: 0 });
    this.flight = null; this.gone = true;
  }

  /** So much of it left (m). The end of it is where Hank is, and stays there. */
  private onWire(rope: number): void { this.line.rope = rope; this.hang.height = HANG.height + ROPE - rope; }

  /** He goes back where he came from; and the rider comes down on his own two feet, with nothing more to do than go and look. */
  private *home(): Script {
    yield* this.until(() => this.thrown >= THROWN); this.view = 'pole'; this.does('pole'); this.say('thunk', { x: POLE_X, y: 3, z: -this.poleZ }); yield* this.wait(1.1);
    this.say('perch'); yield* this.wait(1.5); this.say('sigh'); yield* this.wait(1.9); this.over = true; yield* this.idle();
  }
}

/** Where Hank is on the road (m ahead), and beside the rider in the air; so far behind him, and that much nearer to the lens, is what he does when he has been hit; and which side of the road his pole is on. */
const RIDE_Z = -7, BESIDE = -.6, NEARER = 5.2;
export const POLE_X = 8.4;
