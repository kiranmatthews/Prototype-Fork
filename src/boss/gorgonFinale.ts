import * as THREE from 'three';
import { puffs } from '../puffs';
import { Rail } from '../rails';
import type { EncounterRider, EncounterShot } from './encounter';
import { glowAhead, type HitRing, type LaneMarks, type Motes, type RippleGlow } from './gorgonFx';
import { Beam, BRIDGE, Current, Giant, GIANT, LAUNCH, riderFigure, Tail } from './gorgonGiant';
import { LookingGlass } from './gorgonGlass';
import { clamp, type Dice, disposeTree, follow, Kit, LAST_NEEDLE, lerp, NEEDLE, smooth, Dice as Seeded } from './gorgonKit';
import { LANE_GAP, LANES, laneX } from './gorgonLanes';
import { type GorgonRig, MIRROR } from './gorgonRig';
import { LIP } from './gorgonSides';
import type { SnakeKit } from './gorgonSnake';
import { livingMaterial } from './gorgonSnake';
import { BARE, type GorgonTrack, RAZED, TILE, type TileState, WHOLE } from './gorgonTrack';
import { gorgonVoice as voice } from './gorgonVoice';
import type { GorgonWorld } from './gorgonWorld';

// THE LAST ACT: THE MIRROR. Bald, she goes over his head and into the sea, and what comes up behind him is what
// she was before the stage. He cannot turn round. What he can do is grind: every metre of rail makes current, the
// current runs up the line to her runaway wagon, and one by one the bulbs come on round her blacked-out mirror. The
// cleaner it burns, the more of her he can see in it, coming; and when it is clean, so can she.
//
// Her look comes down a lane from behind, and the lane goes to stone. Her tail comes over his head and takes out the
// lane ahead. When there is nothing left to stand on she reaches for him with it, and it is the last rail there is.

type Script = Generator<void, void, void>;
const BULBS = MIRROR.bulbs;
/** Metres of grinding a bulb takes. A hop from rail to rail is worth a part of one, a trick on the way a whole one. */
const COST = 16.5, HOP_SHARE = .4;
/** As many as the line can light. The last of them he gets off her own back. */
const CAP = 15;
const LEAD = 21;
/** How long everything stops for (s), and when in it the lens goes where. */
const LOOK = { all: 4.35, aghast: .3, stone: 1.05, turn: 1.85, back: 4.0 } as const;
const HEAD_HALF = 1.72 * GIANT;
/** On the bridge: from where on (m) she sends a hump down it, and where it is to meet him. */
const HUMPS = [[.4, 16], [43, 59.5]] as const;
/** How far over she is when her head meets the line. */
const TOPPLE = .84;

export interface Show {
  readonly root: THREE.Group; readonly track: GorgonTrack; readonly world: GorgonWorld; readonly rig: GorgonRig;
  readonly marks: LaneMarks; readonly ring: HitRing; readonly ripples: RippleGlow; readonly sparks: Motes; readonly scraps: Motes; readonly dice: Dice;
  origin: number; clock: number; wagonS: number; wagonV: number; lead: number; haul: 'lead' | 'drag' | 'bolt' | 'stand'; leaves: TileState; holdTo: number;
  riderX: number; riderY: number; riderS: number; across: number; above: number; pace: number; riderUp: boolean; riderHeld: boolean; riderDown: boolean; laneNow: number;
  shake: number; hitStop: number; beat: string; cut: boolean;
  /** To stone with him; and down with him, hit by something that comes from `from`. */
  petrify(rider: EncounterRider): void; fell(rider: EncounterRider, from: THREE.Vector3): void;
  /** A ripple has gone through under his trucks: his needle is thrown over. */
  jar(rider: EncounterRider): void;
  /** She is beaten; and the run may end, with him standing where he is. */
  win(): void; finish(): void;
}

type Mood = 'fury' | 'dive' | 'loom' | 'glower' | 'glare' | 'swing' | 'reach' | 'aghast' | 'stone';
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _c = new THREE.Vector3();

export class Finale {
  readonly glass: LookingGlass;
  private readonly giant: Giant;
  private readonly tail: Tail;
  private readonly current: Current;
  private readonly beams: Beam[];
  private readonly boulder: Boulder;
  private readonly chunks: Chunks;
  readonly terminus: Terminus;
  private readonly figure: THREE.Mesh;
  private readonly leaper = new THREE.Group();
  private readonly leapAt = new THREE.Vector3(); private readonly leapWas = new THREE.Vector3(); private leapPitch = 0; private leapPitchWas = 0;
  active = false;
  /** She has seen herself: from here there is only getting away. */
  stone = false;
  // The current.
  private lit = 0; private given = 0; private shown = 0; private charge = 0; private limit = CAP; private tick = 0; private tricks = -1; private lastLane = -1; private onTail = false;
  /** How long he has been about on the line and not ground it (s); and how nearly the next bulb is on for all that, 0..1, and going out again. */
  private afoot = 0; private glimmer = 0;
  private mood: Mood = 'loom'; private moodT = 0; private strikeSide = 1;
  // What is coming, for as long as it can hurt.
  private beamLanes: number[] = []; private beamFor = 0; private litFor = 0;
  private blow: { x: number; s0: number; s1: number; high: number; kills: boolean } | null = null; private blowFor = 0;
  private launched = false; private rideAt = 0;
  /** How far through going over his head she is. */
  private leapK = -1;
  private lookT = -1; private front = 0; private gleam = 0;
  private stopS = 1e9; private seat = 0;
  /** The mirror's lean, on its pivots. */
  private tip = 0; private tipV = 0; private wantTip = 0;
  private marked: { lane: number; s0: number; fuse: number }[] = [];

  constructor(private readonly show: Show, kit: SnakeKit) {
    const { rig, root } = show;
    this.glass = new LookingGlass(rig.glass, MIRROR.radius, root, show.world.night);
    this.giant = new Giant(rig, this.glass, root); this.tail = new Tail(kit, root, this.glass); this.current = new Current(root); this.beams = [new Beam(root), new Beam(root)];
    this.boulder = new Boulder(rig, root, this.glass); this.chunks = new Chunks(root); this.terminus = new Terminus(root);
    show.track.reflect(this.glass);
    this.figure = new THREE.Mesh(riderFigure(), this.glass.seen(new THREE.MeshLambertMaterial({ vertexColors: true }))); this.figure.scale.setScalar(.56); this.figure.name = 'The rider (in the mirror)'; this.glass.hold(this.figure);
    this.leaper.name = 'Over his head'; root.add(this.leaper);
    this.clear();
  }

  get rails(): Rail[] { return [this.tail.rail]; }

  /** Not the last act: the wagon as it was, she on it, and the mirror black. */
  clear(): void {
    const { rig } = this.show;
    this.active = false; this.stone = false; this.settle(); this.show.track.needle = NEEDLE; this.glass.working = false; this.glass.uniforms.uLit.value = 0; this.giant.leave(); this.tail.hide(); this.boulder.clear(); this.terminus.hide();
    rig.seat(); LookingGlass.release(rig.body); rig.stone = rig.glazed = 0; rig.flesh.living.uFront.value.w = -1e4;
  }
  private settle(): void {
    this.lit = this.given = this.shown = this.charge = this.tick = 0; this.limit = CAP; this.tricks = -1; this.lastLane = -1; this.onTail = false; this.afoot = this.glimmer = 0; this.mood = 'loom'; this.moodT = 0; this.beamLanes.length = 0; this.beamFor = this.litFor = 0; this.blow = null; this.blowFor = this.tail.heat = 0;
    this.launched = false; this.leapK = this.lookT = -1; this.front = 0; this.gleam = 0; this.tip = this.tipV = this.wantTip = 0; this.show.rig.mirror.rotation.x = 0; this.stopS = 1e9; this.seat = 0; this.marked.length = 0; this.current.clear(); this.chunks.clear(); for (const beam of this.beams) beam.heat = 0; this.tail.whips.length = 0; this.leaper.visible = false;
  }

  get diagnostics(): Record<string, unknown> | null {
    if (!this.active) return null;
    const at = (v: number): number => +v.toFixed(2);
    return { lit: this.lit, given: this.given, limit: this.limit, mood: this.mood, stone: this.stone, look: at(this.lookT), marked: this.marked.map(mark => ({ lane: mark.lane, s0: at(mark.s0), fuse: at(mark.fuse) })), beam: this.beamFor > 0 ? [...this.beamLanes] : [],
      tail: { pose: this.tail.pose, s0: at(this.tail.s0), t: at(this.tail.t), live: this.tail.rail.grindable, whips: this.tail.whips.filter(whip => whip.live).map(whip => at(whip.s)) }, on: this.onTail, boulder: this.boulder.live ? at(this.show.riderS - this.boulder.s) : null, stop: this.stopS < 1e8 ? at(this.stopS) : null };
  }

  // ------------------------------------------------------------ the script --

  private *wait(seconds: number): Script { for (let t = 0; t < seconds; t += 1 / 60) yield; }
  private *until(done: () => boolean, limit = 1e9): Script { for (let t = 0; t < limit && !done(); t += 1 / 60) yield; }
  private feel(mood: Mood): void { if (this.mood !== mood) { this.mood = mood; this.moodT = 0; } }

  /** `first`: straight out of the round before, she still in her seat. `stone`: she has been beaten already, and he was not quick enough getting away. */
  *play(first: boolean, stone: boolean): Script {
    const { show } = this;
    this.settle(); this.active = true; this.stone = stone; show.track.needle = LAST_NEEDLE; this.glass.working = true;
    if (stone) { this.alight(); yield* this.escape(true); yield* this.curtain(); return; }
    if (first) yield* this.leap(); else { show.rig.body.visible = false; show.leaves = WHOLE; yield* this.wait(.5); }
    yield* this.rise();
    const acts: (() => Script)[] = [
      () => this.glower(1.6), () => this.slam(1.35), () => this.island(), () => this.glower(1.2), () => this.glower(1.05), () => this.slam(1.15), () => this.slam(1.0),
      () => this.island(), () => this.skip(2), () => this.pincer(1.3), () => this.slam(1.0),
    ];
    for (const act of acts) { if (this.given >= CAP) break; yield* act(); }
    // (nothing is lit by waiting: if he has not ground enough for it, she has more where that came from)
    for (let i = 0; this.given < CAP; i++) { yield* [() => this.glower(1.05), () => this.slam(.95), () => this.skip(1), () => this.pincer(1.2), () => this.island()][i % 5](); }
    yield* this.reach();
    yield* this.sheSees();
    yield* this.escape(false);
    yield* this.curtain();
  }

  /** Up out of her seat, out of her gown, and over his head. */
  private *leap(): Script {
    const { show } = this, { rig } = show;
    show.beat = 'fury'; this.feel('fury'); voice.rage(1.1); show.leaves = WHOLE; show.lead = 30;
    yield* this.wait(1.15);
    show.beat = 'leap'; this.feel('dive'); voice.tear(); voice.swoop(1.2); rig.jolt = 1; show.shake = Math.max(show.shake, .6);
    _a.set(show.origin, 4, -(show.wagonS - 3)); for (const [color, n] of [[0x82256f, 26], [0x420f45, 18], [0xf3e6ee, 14]] as const) show.scraps.burst(_a.x, _a.y, _a.z, { count: n, speed: 11, size: .42, up: 6, color, to: color, life: 1.6, spread: 2.6, gravity: 9 });
    this.leaper.visible = true; rig.unseat(this.leaper);
    const all = 1.5, gap = show.wagonS - show.riderS; let passed = false;
    for (let t = 0; t < all; t += 1 / 60) {
      // (over the lens as well, by a good way: it tips up to see her go by)
      const k = this.leapK = t / all, z = lerp(gap, -46, k ** .9), y = 78 * k * (1 - k) - 36 * k ** 2.2;
      this.leapWas.copy(this.leapAt); this.leapPitchWas = this.leapPitch; this.leapAt.set(show.origin + show.riderX * k, y, -(show.riderS + z)); this.leapPitch = 1.75 * smooth(k / .62);
      if (t === 0) { this.leapWas.copy(this.leapAt); this.leapPitchWas = this.leapPitch; }
      if (!passed && z < 6) { passed = true; voice.swoop(1); show.shake = Math.max(show.shake, .45); }
      yield;
    }
    this.leapK = -1; this.leaper.visible = false; voice.splash(1); show.shake = Math.max(show.shake, .7);
    // (what she threw up comes down round him)
    for (let i = 0; i < 4; i++) { show.sparks.burst(show.origin + show.dice.range(-5, 5), 12 + i, -(show.riderS + 3 + i * 3), { count: 16, speed: 3, size: .13, up: -6, color: 0xbfe8ee, to: 0x3f8f8d, life: 1.4, spread: 9, gravity: 22, along: show.pace }); yield* this.wait(.07); }
    yield* this.wait(.5);
  }

  private *rise(): Script {
    const { show } = this;
    show.beat = 'rise'; show.lead = LEAD; show.leaves = BARE;
    this.enter(0); this.giant.rise(); voice.roar(2.1); voice.collapse(1.4); show.shake = Math.max(show.shake, .55); this.feel('loom');
    yield* this.wait(1.3); voice.splash(.6);
    yield* this.until(() => this.lit >= 2, 4);
  }

  private enter(up: number): void {
    const { rig } = this.show; rig.body.visible = true; rig.unseat(this.giant.frame); this.giant.begin(this.show.riderX * .35, this.show.riderS, up); this.tail.begin(this.show.origin, this.giant, this.show.clock);
    rig.snap();
  }
  private alight(): void { this.lit = this.given = this.limit = BULBS; this.shown = BULBS; }

  /** A stretch she leaves standing: he can put his feet down, and his needle straight. */
  private *island(): Script { const { show } = this; show.beat = 'island'; show.holdTo = show.wagonS + TILE * 3.4; yield* this.wait(1.5); }

  // ---------------------------------------------------------- what she does --

  /** The line in this lane stands, from where he could first be on it to where the blow is over. */
  private sound(lane: number, tell: number): boolean {
    const { show } = this; if (lane < 0 || lane >= LANES) return false;
    const from = show.riderS + show.pace * .4 + 1; return show.track.railEnd(lane, from) >= from + (tell + .5) * Math.max(10, show.pace);
  }
  /** Never at a man with nowhere to go: she waits till he is on a rail and there is a whole line beside him. (Five seconds: at a run he is off
   * the far end of her longest island by then.) */
  private *fair(tell: number): Script { yield* this.until(() => this.show.riderHeld && (this.sound(this.show.laneNow - 1, tell) || this.sound(this.show.laneNow + 1, tell)), 5); }

  /** Her eyes come up in the glass behind him, and look down the lane he is in. */
  private *glower(tell: number, also = -1): Script {
    if (also < 0) yield* this.fair(tell);
    const { show } = this, lanes = [show.laneNow]; if (also >= 0) lanes.push(also);
    show.beat = 'glower'; this.feel('glower'); voice.charge(tell);
    for (let t = 0; t < tell; t += 1 / 60) {
      const k = t / tell; this.giant.power = .3 + .75 * smooth(k) ** 1.4;
      this.marked = lanes.map(lane => ({ lane, s0: show.riderS - 2, fuse: k }));
      lanes.forEach((lane, i) => { show.marks.set(i, lane, show.riderS - 2.5, show.wagonS, k); show.track.petrify(lane, show.riderS - 24, show.riderS - 12 + 40 * k, k * .8); });
      yield;
    }
    show.beat = 'beam'; this.feel('glare'); voice.flare(); show.shake = Math.max(show.shake, .5); this.beamLanes = lanes; this.beamFor = .34; this.litFor = 0; this.giant.power = 1.5; show.world.glare = Math.max(show.world.glare, .35);
    lanes.forEach((lane, i) => { this.beams[i].heat = 1; show.track.petrify(lane, show.riderS - 24, show.wagonS, 1); });
    yield* this.wait(.34);
    // What her look has fallen on is stone, and stone does not carry a train.
    this.marked.length = 0;
    for (const lane of lanes) if (show.laneNow !== lane || !show.riderHeld) show.track.breakLane(lane, show.riderS - 16, show.riderS + 17, true);
    voice.crumble(1); voice.crack(.7); this.giant.power = .3; this.feel('loom');
    yield* this.wait(.3);
  }

  /** Two lanes at once, and one to be in. */
  private *pincer(tell: number): Script {
    // (which leaves the one next to him, and that has to be a whole one)
    const pick = (): number => { const here = this.show.laneNow; if (here !== 1) return this.sound(1, tell) ? 2 - here : -1; const left = this.sound(0, tell), right = this.sound(2, tell); return left && right ? (this.show.dice.next() < .5 ? 0 : 2) : left ? 2 : right ? 0 : -1; };
    yield* this.until(() => this.show.riderHeld && pick() >= 0, 5);
    // (no such lane, no such trick: the one he is in, then)
    yield* this.glower(tell, pick());
  }

  /** Her tail goes up over her shoulder in the glass, and comes down over his: the lane ahead of him is gone. */
  private *slam(tell: number): Script {
    yield* this.fair(tell);
    const { show, tail } = this, lane = show.laneNow, x = laneX(lane), reach = 9.5, long = TILE * 2;
    show.beat = 'slam'; this.feel('swing'); tail.side = this.strikeSide = lane === 0 ? -1 : lane === 2 ? 1 : show.dice.sign(); tail.x = x; tail.go('cock', tell * .55); voice.rattle(1); voice.windup(tell, -12);
    // (whole tiles go: it lands at the start of one)
    const from = (): number => Math.ceil((show.riderS + show.pace * .2 + reach) / TILE) * TILE;
    let s = from();
    for (let t = 0; t < tell; t += 1 / 60) { if (t < tell - .12) s = from(); this.marked = [{ lane, s0: s, fuse: t / tell }]; show.marks.set(0, lane, s - .6, s + long, t / tell); yield; }
    tail.s0 = s + .5; tail.s1 = s + long - .5; tail.go('slam', .17, .05); voice.swoop(1);
    for (let t = 0; t < .21; t += 1 / 60) { show.marks.set(0, lane, s - .6, s + long, 1); yield; }
    voice.thud(1.1); voice.bite(.9); show.shake = Math.max(show.shake, .85);
    this.blow = { x, s0: s - 1.2, s1: s + long, high: 2.4, kills: true }; this.blowFor = .1;
    show.track.breakLane(lane, s, s + long); for (let i = 0; i < 3; i++) puffs.burst('dustLandHeavy', show.origin + x, .1, -(s + 2 + i * 5), { strength: 1.3, count: 6, surface: 'stone', ambient: true });
    show.scraps.burst(show.origin + x, .4, -(s + 6), { count: 26, speed: 11, size: .3, up: 8, color: 0x8a90a6, to: 0x4a516a, life: 1.2, spread: 6, along: 4 });
    yield* this.wait(.3); this.marked.length = 0;
    tail.go('rest', .6, .2); this.feel('loom'); yield* this.wait(.35);
  }

  /** It comes in low across all three lanes. He knows what to do with a rope. */
  private *skip(times: number): Script {
    const { show, tail } = this;
    for (let n = 0; n < times; n++) {
      show.beat = 'skip'; this.feel('swing'); tail.side = this.strikeSide = n % 2 ? -this.strikeSide : show.dice.sign(); voice.rattle(.8);
      const ahead = 1.6, s = show.riderS + Math.max(11, show.pace) * ahead; tail.s0 = s; tail.s1 = s; tail.slung = show.track.sidesAt(s) && show.track.plan(Math.floor(s / TILE)).deck ? LIP.y : 0; tail.go('cross', .6, .2); voice.swoop(.8);
      for (let t = 0, lies = false; t < 2.4 && show.riderS < s + 2.4; t += 1 / 60) {
        const k = clamp(t / (ahead - .1), 0, 1); this.marked = [{ lane: -1, s0: s, fuse: k }];
        // (red, as whatever is to be hopped is, and all the way across: there is no lane to leave it for)
        tail.heat = clamp(t * 4, 0, 1);
        if (!lies && t > .8) { lies = true; this.blow = { x: 0, s0: s - .62, s1: s + .62, high: .5, kills: false }; this.blowFor = 1.6; }
        yield;
      }
      this.blow = null; tail.heat = this.marked.length = 0; tail.go('rest', .5, .15); this.feel('loom'); yield* this.wait(.3);
    }
  }

  /** There is no more line. She reaches for him with everything she has, and he goes up it. */
  private *reach(): Script {
    const { show, tail } = this;
    show.beat = 'reach'; this.feel('reach'); this.launched = false; this.limit = BULBS;
    // Whole tiles, from past the wagon on: what stands beyond them is where he comes down.
    const a = Math.ceil((show.wagonS + 13) / TILE) * TILE, b = a + Math.ceil((BRIDGE - 8) / TILE) * TILE;
    const plan = show.track.plan; show.track.plan = tile => { const s = tile * TILE; return s < a ? BARE : s < b ? RAZED : s < b + TILE * 6 ? WHOLE : BARE; };
    voice.roar(1.5); voice.rattle(1); tail.side = this.strikeSide = show.dice.sign(); tail.x = 0; tail.go('cock', .5);
    const near = a - 8; tail.s0 = near; tail.s1 = near + BRIDGE;
    const go = Math.max(.35, (near - show.riderS) / Math.max(10, show.pace) - 1.35);
    for (let t = 0; t < go; t += 1 / 60) { this.warnEnds(a, clamp(t / (go + 1), 0, 1)); yield; }
    voice.swoop(1.2); tail.go('bridge', .4, .12);
    for (let t = 0; t < .52; t += 1 / 60) { this.warnEnds(a, .6); yield; }
    voice.thud(1); show.shake = Math.max(show.shake, .7); puffs.burst('dustRing', show.origin, .4, -near, { strength: 1.2, ambient: true });
    let sent = 0, hump = 0;
    // (it lies there till he has been up it: off its end, or across by it. Nobody wins this by waiting)
    while (!this.launched && show.riderS < b) {
      if (!this.onTail && show.riderS < a) this.warnEnds(a, 1);
      const q = (show.riderS - tail.s0) / BRIDGE;
      if (this.onTail) {
        // The last three, off her own back.
        if (sent < 3 && q > [.2, .42, .64][sent]) { sent++; this.give(1); }
        if (hump < 2 && q * BRIDGE > HUMPS[hump][0]) { tail.whip(HUMPS[hump][1], show.riderS, show.pace); hump++; voice.squeal(.8); this.feel('swing'); }
      }
      yield;
    }
    show.track.plan = plan; show.holdTo = b + TILE * 6; show.leaves = BARE;
    while (sent < 3) { sent++; this.give(1); }
  }
  private warnEnds(a: number, fuse: number): void {
    const { show } = this; this.marked = [0, 2].map(lane => ({ lane, s0: a, fuse }));
    show.marks.setAt(0, laneX(0), .3, show.riderS - 2.5, a, fuse); show.marks.setAt(1, laneX(2), .3, show.riderS - 2.5, a, fuse); show.marks.setAt(2, 0, .32, show.riderS + 2, a, fuse, LANE_GAP * .84, true);
  }

  // ---------------------------------------------------------------- the look --

  /** Off the end of her, over everything, and the last bulb comes on. */
  private *sheSees(): Script {
    const { show } = this;
    show.beat = 'air'; this.marked.length = 0; this.feel('reach'); this.giant.wantLean = 1;
    yield* this.until(() => this.rideAt > .42 || show.riderUp || show.riderDown, 1.2); if (show.riderDown) { yield* this.wait(99); }
    this.current.clear(); this.alight(); voice.bulb(17); show.beat = 'look'; show.win(); this.stone = true;
    this.lookT = 0;
    // (the clock of this is the wall's, not the world's: see scale)
    yield* this.until(() => this.lookT < 0, .6); if (this.lookT >= 0) { this.lookStep(this.lookT, LOOK.all, 0); this.lookT = -1; }
  }

  get stopped(): boolean { return this.lookT >= 0; }

  /** How much of a frame's time the world gets. While she looks, next to none; and what does move is moved from here. */
  scale(dt: number): number {
    if (this.lookT < 0) return dt;
    const was = this.lookT; this.lookT += dt; this.lookStep(was, this.lookT, dt);
    if (this.lookT >= LOOK.all) { this.lookT = -1; return dt; }
    const t = this.lookT; return dt * (t < .16 ? lerp(1, .03, t / .16) : t < LOOK.back ? .03 : lerp(.03, 1, smooth((t - LOOK.back) / (LOOK.all - LOOK.back))));
  }

  private lookStep(was: number, now: number, dt: number): void {
    const { show } = this, { rig } = show, at = (t: number): boolean => was <= t && now > t;
    if (at(0)) { voice.hush(3.7); this.gleam = .001; rig.jolt = 0; }
    if (at(LOOK.aghast)) { this.feel('aghast'); voice.gasp(); }
    if (at(LOOK.aghast + .32)) voice.finalNote(1.1);
    if (at(LOOK.stone)) voice.petrify(1);
    if (at(LOOK.turn)) { this.giant.appear(); show.cut = true; voice.spread(1.75); }
    if (at(LOOK.back)) { this.harden(); this.giant.reflect(); show.cut = true; this.placeTerminus(); }
    if (this.gleam > 0) this.gleam = Math.min(1, this.gleam + dt / .9);
    this.giant.power = now < LOOK.stone ? .3 * (1 - now / LOOK.stone) : 0; rig.glare.want = 0;
    const early = clamp((now - LOOK.stone) / (LOOK.turn - LOOK.stone), 0, 1), late = clamp((now - LOOK.turn) / 1.75, 0, 1);
    this.front = now < LOOK.stone ? 0 : 1.2 + early * 2.6 + late ** 1.7 * 40;
    // (her eyes first, then what she was going to say about it; and her tail last, from the root)
    rig.glazed = clamp((this.front - 1) / 4.4, 0, 1); this.tail.snake.stone = clamp((this.front - 13) / 24, 0, 1);
    if (dt > 0 && now < LOOK.turn + 1.0) { this.pose(dt); rig.step(dt, 0); }
  }

  private harden(): void { this.show.rig.stone = 1; this.front = 0; this.tail.snake.stone = 1; this.mood = 'stone'; }

  // -------------------------------------------------------------- getting away --

  /** She comes down like a chimney, and takes the line with her. Her head has further to go. */
  private *escape(standing: boolean): Script {
    const { show, giant, boulder } = this; show.beat = 'escape';
    if (standing) { this.stone = true; this.enter(1); this.feel('aghast'); this.moodT = 2; this.pose(0); show.rig.snap(); this.harden(); show.leaves = WHOLE; this.placeTerminus(); }
    const fall = standing ? 2.3 : 1.3, reach = Math.sin(TOPPLE) * 9.1 * GIANT;
    // (she stands where she stood, and he does not: where her head comes down is a little behind where he will be)
    giant.root(standing ? show.riderS - 27 : show.riderS + show.pace * fall - 12.5 - reach); show.lead = 18; this.wantTip = .078;
    this.limit = BULBS; voice.crack(1.3); voice.collapse(3.4); show.leaves = BARE; if (standing) show.holdTo = show.wagonS + TILE * 2;
    for (let t = 0; t < fall; t += 1 / 60) { giant.topple = smooth(t / fall) * (t / fall) * TOPPLE; if (t > fall * .5 && this.show.dice.next() < .12) voice.crack(.6); yield; }
    show.shake = 1; voice.thud(1.4); voice.crumble(1.4); show.hitStop = .05;
    boulder.begin(show.origin, 0, Math.min(giant.headS, show.riderS - 11), Math.max(9, show.pace)); giant.leave(); this.tail.hide(); this.tipV += .9;
    // Bits of her come down on the line ahead.
    const stop = this.stopS;
    for (let i = 0; show.riderS < stop - 58; i++) { yield* this.drop(i ? .95 : 1.1); yield* this.wait(.22); }
    yield* this.until(() => show.riderS > stop - 34);
  }

  /** A piece of her the size of a cart, on to the lane he is in. */
  private *drop(tell: number): Script {
    yield* this.until(() => this.sound(this.show.laneNow - 1, tell) || this.sound(this.show.laneNow + 1, tell), 2.5);
    const { show } = this, lane = show.laneNow, from = (): number => Math.ceil((show.riderS + show.pace * .1 + 9.5) / TILE) * TILE;
    let s = from(); this.chunks.fall(show.origin + laneX(lane), -(s + 5), tell);
    for (let t = 0; t < tell; t += 1 / 60) { if (t < tell - .3) { const next = from(); if (next !== s) { s = next; this.chunks.shift(-(s + 5)); } } this.marked = [{ lane, s0: s, fuse: t / tell }]; show.marks.set(0, lane, s - .6, s + TILE * 2, t / tell); yield; }
    this.marked.length = 0; voice.thud(.9); show.shake = Math.max(show.shake, .7); this.blow = { x: laneX(lane), s0: s - 1, s1: s + TILE * 2, high: 3, kills: true }; this.blowFor = .1;
    show.track.breakLane(lane, s, s + TILE * 2); show.scraps.burst(show.origin + laneX(lane), .6, -(s + 5), { count: 30, speed: 10, size: .36, up: 8, color: 0xaab0be, to: 0x656c82, life: 1.3, spread: 3 });
    puffs.burst('dustLandHeavy', show.origin + laneX(lane), .1, -(s + 4), { strength: 1.4, count: 8, surface: 'stone', ambient: true });
  }

  /** Where the line ends: a quay, a temple nobody finished, and buffers for a slower train than hers. */
  private placeTerminus(): void {
    const { show } = this; this.stopS = Math.ceil((show.riderS + 122) / TILE) * TILE; this.terminus.place(show.origin, this.stopS);
    const plan = show.track.plan, quay = this.stopS - TILE * 5; show.track.plan = tile => tile * TILE >= quay ? QUAY : plan(tile);
    show.track.open(quay);
  }

  /** The train finds the buffers. He rolls to a stand; her head goes over him, and comes to rest where it always wanted to be. */
  private *curtain(): Script {
    const { show, boulder } = this, { rig } = show; show.beat = 'curtain';
    yield* this.until(() => show.wagonS > this.stopS - 1.5, 9);
    show.haul = 'stand'; show.shake = 1; rig.jolt = 1.6; voice.thud(1.3); voice.brakes(.8); voice.crumble(1); voice.smash(1);
    show.sparks.burst(show.origin, 1.5, -this.stopS, { count: 40, speed: 13, size: .2, up: 8, color: 0xffe9a0, to: 0xff7a2a, life: .9, spread: 5 });
    // (what goes up where the engine went in is seen on both sides of her mirror and in the sky over it, or not at all)
    show.world.glare = .7; for (const k of [-1, 1]) {
      show.sparks.burst(show.origin + k * 7.5, 3, -(this.stopS + 9), { count: 40, speed: 15, size: .34, up: 13, color: 0xfff0b0, to: 0xff5a1a, life: 1.2, spread: 3 });
      show.scraps.burst(show.origin + k * 7.5, 4, -(this.stopS + 10), { count: 26, speed: 11, size: .8, up: 15, color: 0x8791a6, to: 0x474f66, life: 2, spread: 4, gravity: 22 });
    }
    yield* this.until(() => show.riderS > this.stopS - 31, 4);
    this.seat = 1; const rest = this.stopS - 10.5; boulder.hop(show.riderS, rest, -2.7);
    yield* this.until(() => boulder.landed, 4);
    show.shake = 1; voice.thud(1.5); voice.crack(1); puffs.burst('dustLandHeavy', show.origin - 2.7, .1, -rest, { strength: 2.2, count: 16, surface: 'stone', ambient: true }); puffs.burst('dustRing', show.origin - 2.7, .1, -rest, { strength: 2.4, ambient: true });
    show.scraps.burst(show.origin - 2.7, .6, -rest, { count: 34, speed: 10, size: .3, up: 7, color: 0xaab0be, to: 0x656c82, life: 1.2, spread: 5 });
    this.seat = 2; this.wantTip = 0; yield* this.wait(1.15);
    // They went up a long while ago.
    boulder.crown(); yield* this.until(() => boulder.crowned, 3);
    voice.tink(); this.gleam = .001; boulder.nose(_a); show.ring.fire(_a.x, _a.y, _a.z, 2.2, .5);
    for (let t = 0; t < .9; t += 1 / 60) { this.gleam = Math.min(1, this.gleam + 1 / 54); yield; }
    yield* this.wait(.5); show.finish();
    for (;;) yield;
  }

  // -------------------------------------------------------------- the rider --

  /** Once a step, with him: what he makes, and what gets him. */
  meet(dt: number, rider: EncounterRider, moved: number): void {
    const { show, tail } = this, { rail } = rider, lane = rail ? show.track.laneOfRail(rail) : -1, was = this.onTail; this.onTail = !!rail && rail === tail.rail;
    // (whoever hops in the last few metres of it, where there is none of it left to come down on, has begun his leap early)
    if (was && !rail && !this.launched && !rider.supported && show.riderS > tail.s0 + BRIDGE - LAUNCH) this.leapOff(rider);
    if (this.tricks < 0) this.tricks = rider.trickLandings;
    // (whatever there is to grind makes it: a rail, the lip of a side where she has left one standing, or her)
    if (rail) {
      if (this.afoot) this.afoot = this.tick = 0; this.charge += Math.max(0, moved) + (lane >= 0 && this.lastLane >= 0 && lane !== this.lastLane ? COST * HOP_SHARE : 0);
      if (lane >= 0) this.lastLane = lane;
      while (rider.trickLandings > this.tricks) { this.tricks++; this.charge += COST; show.ring.fire(rider.position.x, rider.position.y + .8, rider.position.z - .6, 2.6, .3); }
      if (this.given >= this.limit) this.charge = Math.min(this.charge, COST * .9);
      else if (!this.onTail) while (this.charge >= COST && this.given < this.limit) { this.charge -= COST; this.give(1); }
      if ((this.tick -= dt) <= 0) { this.tick = .085; this.current.send(this.show.riderX, rider.position.y + .12, show.riderS + 1, show.pace + 34); }
    } else {
      this.tricks = rider.trickLandings; if (rider.supported || rider.walking) { this.lastLane = -1; this.afoot += dt; }
      // (his boots on a rail do it too, for what they are worth: it gets as far as the next bulb, which thinks better of it)
      if (rider.walking && this.given < CAP && (this.tick -= dt) <= 0) { this.tick = .45; this.current.send(show.riderX, rider.position.y + .12, show.riderS + 1, show.pace + 30, this.given, true); }
    }

    if (this.beamFor > 0 && !rider.guarded && !this.stone) {
      const open = this.beamLanes.some(at => Math.abs(show.across - laneX(at)) < 1.3) && show.above < 5; this.litFor = open ? this.litFor + dt : 0;
      if (this.litFor > .06) { show.petrify(rider); return; }
    }
    const { blow } = this;
    if (blow && !rider.guarded && !(this.stone && show.beat === 'curtain') && (blow.kills ? Math.abs(show.across - blow.x) < 1.35 : !!rail || rider.supported || !!rider.walking) && show.riderS > blow.s0 && show.riderS < blow.s1 && show.above < blow.high) {
      this.blow = null; if (blow.kills) { show.fell(rider, _a.set(show.origin + blow.x, .8, -blow.s1)); return; }
      // (what is red throws his needle if he lets it through under him; and once he has left the line he is over it, however late he left. So with this: it had him in the sea either way,
      // and it only ever comes to one who is in trouble)
      voice.boing(); if (!rail) { show.shake = Math.max(show.shake, .5); rider.tumble(-4); return; }
      show.jar(rider); show.scraps.burst(rider.position.x, rider.position.y, rider.position.z, { count: 20, speed: 7, size: .24, up: 6, color: 0x4fe08f, to: 0x127a55, life: .8, spread: 1, along: rider.speed * .6 });
    }
    if (this.onTail) {
      for (const whip of tail.whips) if (whip.live && Math.abs(whip.s - show.riderS) < .7) { whip.live = false; if (show.riderS - tail.s0 > 6 && !rider.guarded) { voice.boing(); show.jar(rider); } }
      if (tail.rail.totalLength - rider.railDistance < 1.1) this.leapOff(rider);
    } else if (tail.rail.grindable && !rider.guarded && show.track.laneOfRail(rail ?? rider.walking) >= 0) {
      // It lies along the middle lane: a grind that runs into it runs up on to it, and so does a man who walks the rail.
      const near = tail.rail.closest(rider.position); if (near.distance < 1.9 && Math.abs(near.point.x - rider.position.x) < .9 && near.point.y - rider.position.y > .1 && Math.abs(near.point.z - rider.position.z) < .7) rider.carryOnto(tail.rail);
    }
    if (this.launched) this.rideAt += dt; this.boulder.waits = rider.guarded;
    if (this.boulder.live && !this.seat && !rider.guarded && show.riderS - this.boulder.s < 4.2) { show.fell(rider, _a.set(show.origin, 2, -this.boulder.s)); return; }
    // (a long roll, and at the end of it the brake: two metres from a run, not one step)
    if (this.seat) { if (rider.rail) rider.throwOff(1.5, rider.speed); else rider.slow(show.riderS > this.stopS - 26.5 || rider.speed < 1.2 ? 1 - .7 / Math.max(.7, rider.speed) : .955); }
  }

  /** Off the end of her, over everything. */
  private leapOff(rider: EncounterRider): void {
    const { show } = this; rider.throwOff(13.5, 15.5);
    if (rider.verticalSpeed < 13) return; // (the needle has thrown him, and there is no more to be had from him but a fall)
    this.launched = true; this.rideAt = 0; voice.boing(); voice.swoop(1); show.shake = Math.max(show.shake, .4);
    show.sparks.burst(rider.position.x, rider.position.y, rider.position.z, { count: 26, speed: 9, size: .18, up: 6, color: 0xfff6c8, to: 0xffa53a, life: .8, along: 9 });
  }

  private give(n: number): void { const { show } = this; for (let i = 0; i < n && this.given < BULBS; i++) this.current.send(show.riderX, show.riderY + .15, show.riderS + 1, show.pace + 52, this.given++); }

  private lightUp(i: number): void {
    const { show } = this; this.lit = Math.max(this.lit, i + 1); voice.bulb(i); show.rig.bulbAt(i, _b);
    show.sparks.burst(_b.x, _b.y, _b.z, { count: 9, speed: 5, size: .13, up: 2, color: 0xfff6d0, to: 0xffa53a, life: .6, along: show.wagonV }); show.ring.fire(_b.x, _b.y, _b.z + .3, 1.9, .28);
  }

  /** Nothing is lit on foot. While he is not grinding the line under him is gold, as whatever is to be ridden is, from in front of him to her train: over whole track, off the end of it
   * and on; but for a lane that is marked, and while there is only her to look at. */
  private call(): void {
    const { show } = this, here = show.laneNow, bad = (at: number): boolean => this.marked.some(mark => mark.lane === at || mark.lane < 0) || this.beamFor > 0 && this.beamLanes.includes(at);
    if (this.afoot < .4 || this.given >= CAP || this.stone || show.riderDown || this.mood === 'fury' || this.mood === 'dive' || bad(here)) return;
    const lane = [here, here - 1, here + 1].find(at => this.sound(at, .6) && !bad(at)); if (lane === undefined) return;
    show.marks.setAt(3, laneX(lane), .3, show.riderS + 1.6, Math.min(show.wagonS, show.track.railEnd(lane, show.riderS + 3)), 1, .8, true);
  }

  /** The next one would, but has not enough to. */
  private sputter(i: number): void {
    const { show } = this; this.glimmer = 1; show.rig.bulbAt(i, _b);
    show.sparks.burst(_b.x, _b.y, _b.z, { count: 5, speed: 2.4, size: .2, up: 2, gravity: 13, color: 0xfff0c0, to: 0xff7a2a, life: .8, along: show.wagonV });
  }

  // --------------------------------------------------------------- the step --

  step(dt: number): void {
    if (!this.active) return;
    const { show } = this, { rig } = show, clock = show.clock;
    show.world.glare *= 1 - follow(4.5, dt);
    if (this.beamFor > 0) this.beamFor -= dt; if (this.blowFor > 0 && (this.blowFor -= dt) <= 0) this.blow = null;
    for (const beam of this.beams) beam.heat = this.beamFor > 0 && beam.heat > .5 ? 1 : beam.heat * (1 - follow(11, dt));
    if (!this.stopped) { this.giant.step(dt, show.riderX, show.riderS, clock); this.tail.step(dt, show.origin, this.giant, clock, show.riderS); }
    this.current.step(dt, show.origin, show.wagonS, (s, bead) => {
      // (off her back, it takes the way her back goes)
      const { tail } = this; if (tail.rail.grindable && s > tail.s0 + 1 && s < tail.s0 + BRIDGE) { tail.along(s, _bead); bead.x = _bead.x; bead.y = _bead.y; } else { bead.x += (clamp(bead.x, -LANE_GAP, LANE_GAP) - bead.x) * .3; bead.y += (.34 - bead.y) * .3; }
    }, (i, out) => rig.bulbAt(i, out), (i, faint) => { if (faint) this.sputter(i); else this.lightUp(i); });
    this.glimmer *= 1 - follow(3, dt); this.call();
    this.shown += (this.lit - this.shown) * follow(7, dt); if (this.lit >= BULBS && this.shown > BULBS - .1) this.shown = BULBS;
    this.boulder.step(dt, show, this.seat === 0); this.chunks.step(dt);
    this.tipV += ((this.wantTip - this.tip) * 60 - this.tipV * 5) * dt; this.tip += this.tipV * dt;
    if (this.stone && this.boulder.live) show.track.wreck(this.boulder.s - 9);
  }

  /** What she does with herself, in her own space. */
  pose(dt: number): void {
    const { rig } = this.show, t = this.show.clock, { headAt, chestAt, hands } = rig; this.moodT += dt; if (this.mood === 'stone') return;
    const { show } = this, m = this.moodT;
    if (show.riderDown && this.mood !== 'aghast') { this.gloat(t); return; }
    rig.settle(); if (this.mood === 'fury') rig.look.want.set(show.riderX, 1.2, show.wagonS - show.riderS); else this.giant.toHers(show.riderX, show.riderY + 1.5, show.riderS, rig.look.want);
    let lid = .1, brow = -.75, gape = .3, smile = -.4, tilt = Math.sin(t * .8) * .07;
    headAt.want.x = Math.sin(t * .75) * .35; headAt.want.y = 9.1 + Math.sin(t * 1.4) * .14; hands.l.want.set(-3.5 + Math.sin(t * 1.3) * .3, 7.2 + Math.cos(t * 1.1) * .4, -.6); hands.r.want.set(3.5 + Math.cos(t * 1.2) * .3, 7.2 + Math.sin(t * 1.5) * .4, -.6);
    if (this.mood === 'fury') { const k = smooth(m / .5); headAt.want.set(Math.sin(t * 31) * .08, 9.1 + k * 1.1, -2.7 + k * 1.2); chestAt.want.y += k * .6; hands.l.want.set(-3.2, 9.6, -.4); hands.r.want.set(3.2, 9.6, -.4); rig.grip.l = rig.grip.r = m < .6; gape = .95; lid = 0; brow = -1; smile = -.6; }
    else if (this.mood === 'dive') { headAt.want.set(0, 9.6, -2.2); hands.l.want.set(-1.5, 12.4, -1.4); hands.r.want.set(1.5, 12.4, -1.4); rig.look.want.set(0, 20, 16); gape = 1; lid = 0; brow = -1; }
    else if (this.mood === 'glower') { const k = smooth(m / .4); headAt.want.z = -1.7; headAt.want.y = 8.9; hands.l.want.set(-2.1, 9.4, -1.6); hands.r.want.set(2.1, 9.4, -1.6); lid = lerp(.1, .5, k); brow = -1; gape = .1; tilt = 0; headAt.want.x += Math.sin(t * 45) * .03 * k; }
    else if (this.mood === 'glare') { headAt.want.z = -.4; headAt.want.y = 8.8; hands.l.want.set(-4, 8.8, -.5); hands.r.want.set(4, 8.8, -.5); lid = -.2; gape = .9; brow = -.9; }
    // (she sits facing him, so her left is on the right of the glass: the hand that goes up is on the side it comes down)
    else if (this.mood === 'swing') { const k = smooth(m / .45), s = -this.strikeSide; headAt.want.x = s * -.6 * k; tilt = s * .14 * k; const up = s > 0 ? hands.r : hands.l; up.want.set(s * 2.8, 11.4, -1.6 + k); lid = 0; gape = .7; }
    else if (this.mood === 'reach') { const k = smooth(m / .5); headAt.want.set(0, 9.2, -1.4 + k * .8); hands.l.want.set(-3.3, 11.2 - k, .8 + k * 1.6); hands.r.want.set(3.3, 11.2 - k, .8 + k * 1.6); lid = 0; gape = 1; brow = -1; }
    else if (this.mood === 'aghast') {
      // Not at him. Over him, at herself; and both hands to her face.
      const k = smooth(m / .5); headAt.want.set(0, 9.35, -1.6 - k * .7); hands.l.want.set(-1.42, lerp(9.6, 8.05, k), -1.35); hands.r.want.set(1.42, lerp(9.6, 8.05, k), -1.35); rig.look.want.set(0, 9.2, 30); lid = -.7; brow = 1.3; gape = lerp(.2, .92, smooth((m - .15) / .3)); smile = -.7; tilt = 0;
    }
    rig.lid.want = lid; rig.brow.want = brow; rig.gape.want = gape; rig.smile.want = smile; rig.tilt.want = tilt;
  }

  /** He is in the sea. */
  private gloat(t: number): void {
    const { rig } = this.show; rig.settle(); rig.headAt.want.set(0, 9.6 + Math.abs(Math.sin(t * 9)) * .5, -2.4); rig.hands.l.want.set(-3.4, 6.4, -.2); rig.hands.r.want.set(1.2, 7.8, -.6); rig.look.want.set(0, 6, 14);
    rig.lid.want = .55; rig.brow.want = .5; rig.gape.want = .6 + .35 * Math.sin(t * 20); rig.smile.want = 1; rig.tilt.want = .16;
  }

  // ------------------------------------------------------------- the picture --

  present(alpha: number): void {
    if (!this.active) { this.glass.uniforms.uLit.value = 0; return; }
    const { show } = this, { rig } = show, o = show.origin;
    rig.bulbsLit = this.lit + this.glimmer * (.6 + .4 * Math.sin(show.clock * 47)); this.glass.uniforms.uLit.value = this.shown; this.glass.uniforms.uGleam.value = this.gleam >= 1 ? 0 : this.gleam;
    this.leaper.position.lerpVectors(this.leapWas, this.leapAt, alpha); this.leaper.rotation.x = lerp(this.leapPitchWas, this.leapPitch, alpha);
    this.giant.present(o, this.stopped ? 1 : alpha, show.clock); this.tail.snake.present(alpha, .8 + .2 * Math.sin(show.clock * 9));
    const { heat, s0 } = this.tail; if (!heat) show.ripples.take(this.tail.snake, 3.4, show.riderS); else for (let lane = 0; lane < LANES; lane++) show.ripples.at(_c.set(o + laneX(lane), 1, -s0), 2.6, heat * glowAhead(s0 - show.riderS), -1.6);
    this.current.present(alpha); this.beams.forEach((beam, i) => beam.present(o + laneX(this.beamLanes[i] ?? 1), show.riderS - 11, show.wagonS + 2, show.clock));
    this.boulder.present(alpha); this.chunks.present(alpha);
    this.figure.position.set(o + show.riderX, show.riderY, -show.riderS); this.figure.visible = !show.riderDown;
    rig.mirror.rotation.x = this.tip; this.glass.present();
    if (this.front > 0) { this.giant.toLevel(o, rig.eyeIn(0, _c)); if (this.giant.mirrored.value > .5) this.glass.image(_c); rig.flesh.living.uFront.value.set(_c.x, _c.y, _c.z, this.front); }
    else rig.flesh.living.uFront.value.w = -1e4;
  }

  /** The lens, when it is not the chase's own. */
  shot(rider: THREE.Vector3, eye: THREE.Vector3, target: THREE.Vector3, aspect: number): EncounterShot | null {
    if (!this.active) return null;
    // (on a narrow screen, wider: what has to be in the picture has to be in it)
    const wide = clamp(1.6 / Math.max(.5, aspect), 1, 1.7), open = (fov: number): number => 2 * Math.atan(Math.tan(fov * Math.PI / 360) * wide) * 180 / Math.PI;
    const { show } = this, o = show.origin, t = this.lookT;
    if (t >= 0 && t < LOOK.turn) {
      // Up over his head and into the glass.
      const glass = this.glass.uniforms.uGlass.value, k = smooth(t / LOOK.turn);
      eye.set(o + 1.2 * (1 - k), 9.6, glass.z + lerp(27, 24, k)); target.set(o, glass.y - .3, glass.z); return { fov: open(lerp(30, 24, k)), response: 8 };
    }
    if (t >= LOOK.turn && t < LOOK.back) {
      const k = (t - LOOK.turn) / (LOOK.back - LOOK.turn); eye.set(rider.x + lerp(3.6, 2.2, k), rider.y - .5 + k * .3, rider.z - lerp(6.4, 5.4, k)); target.set(rider.x - .7, rider.y + 3.3, rider.z + 7); return { fov: open(64), response: 30 };
    }
    if (this.seat === 2) { eye.set(o + 4.5, 3.3, rider.z + 9.6); target.set(o - 1.7, 4.7, -(this.stopS - 9)); return { fov: open(48), response: 2.1 }; }
    // The chase's own, with room over it for all of the mirror.
    const x = rider.x - o, up = Math.max(0, rider.y); eye.set(o + x * .55, 5.3 + up * .35, rider.z + 9.2 * wide); target.set(o + x * .4, 1.0 + up * .35, rider.z - 14);
    if (this.leapK >= 0) target.y += 14 * Math.sin(Math.PI * clamp(this.leapK / .72, 0, 1));
    return { fov: 56, response: this.leapK >= 0 ? 11 : 7 };
  }

  dispose(): void { this.tail.dispose(); this.boulder.dispose(); this.terminus.dispose(); this.glass.world.removeFromParent(); disposeTree(this.glass.world); for (const beam of this.beams) { beam.mesh.removeFromParent(); disposeTree(beam.mesh); } this.leaper.removeFromParent(); }
}
const _bead = { x: 0, y: 0 };
/** The end of the line: ground, and nothing on it to grind him past his mark. */
const QUAY: TileState = { deck: true, rails: [false, false, false], frame: true };

// ------------------------------------------------------------- her head --

/** The way it faces at the last: at him. */
const REST_YAW = .2;
/** What is left of her: it rolls after him the way the last thing you want to see in a mirror does. */
class Boulder {
  private readonly frame = new THREE.Group(); private readonly twin = new THREE.Group();
  private readonly pairs: [THREE.Object3D, THREE.Object3D][] = [];
  live = false; s = 0; landed = false; crowned = false;
  /** He is not to be touched just now. */
  waits = false;
  private x = 0; private y = 0; private v = 0; private turn = 0; private origin = 0;
  private readonly at = new THREE.Vector3(); private readonly was = new THREE.Vector3(); private turnWas = 0; private rock = 0;
  private hopT = -1; private hopFrom = 0; private hopTo = 0; private turnFrom = 0; private hopX = 0; private rest = -1; private beat = 0; private yaw = Math.PI; private shown = false;
  private crownT = -1;
  constructor(private readonly rig: GorgonRig, parent: THREE.Object3D, glass: LookingGlass) {
    this.frame.name = 'Her head'; this.frame.scale.setScalar(GIANT); this.twin.scale.setScalar(GIANT); this.twin.name = 'Her head (in the mirror)'; this.frame.visible = this.twin.visible = false;
    // The same head again for the mirror, in stone from the start: both sides of it are in the picture at the last.
    const flesh = glass.seen(livingMaterial(false)); flesh.living.uStone.value = 1; const [, light, white, throat, shades] = rig.skins as [THREE.Material, THREE.MeshBasicMaterial, THREE.MeshPhongMaterial, THREE.MeshBasicMaterial, THREE.MeshPhongMaterial];
    const swap = new Map<THREE.Material, THREE.Material>([[rig.flesh, flesh], [light, glass.seen(new THREE.MeshBasicMaterial({ color: 0x959cac, vertexColors: true }))], [white, glass.seen(new THREE.MeshLambertMaterial({ color: 0xaab0bd }))],
      [throat, glass.seen(new THREE.MeshBasicMaterial({ vertexColors: true }))], [shades, glass.seen(new THREE.MeshPhongMaterial({ vertexColors: true, specular: 0xffffff, shininess: 120 }))]]);
    const copy = rig.head.clone(true), real: THREE.Object3D[] = [], image: THREE.Object3D[] = []; rig.head.traverse(part => real.push(part)); copy.traverse(part => image.push(part)); real.forEach((part, i) => { this.pairs.push([part, image[i]]); (image[i] as THREE.Mesh).morphTargetInfluences = (part as THREE.Mesh).morphTargetInfluences; });
    for (const part of image) { const mesh = part as THREE.Mesh; if (mesh.isMesh) { mesh.material = swap.get(mesh.material as THREE.Material) ?? mesh.material; mesh.castShadow = mesh.receiveShadow = false; } }
    this.twin.add(copy); glass.hold(this.twin); parent.add(this.frame);
  }
  clear(): void { this.live = this.landed = this.crowned = false; this.hopT = this.rest = this.crownT = -1; this.rock = 0; this.yaw = Math.PI; this.shown = false; this.frame.visible = this.twin.visible = false; }
  begin(origin: number, x: number, s: number, v: number): void {
    this.clear(); this.live = true; this.origin = origin; this.x = x; this.s = s; this.v = v; this.y = HEAD_HALF; this.turn = this.turnWas = 0; this.frame.add(this.rig.head); LookingGlass.release(this.rig.head); this.rig.head.position.set(0, 0, 0); this.rig.head.quaternion.identity(); this.rig.head.scale.setScalar(1); this.twin.visible = true; this.frame.visible = false;
    this.at.set(origin + x, this.y, -s); this.was.copy(this.at); this.rig.glasses.visible = false;
  }
  hop(riderS: number, to: number, x: number): void { this.hopT = 0; this.hopFrom = Math.min(this.s, riderS - 15); this.hopTo = to; this.hopX = x; this.turnFrom = this.turn; voice.swoop(1.3); }
  /** The glasses come down. */
  crown(): void { this.crownT = 0; const { glasses } = this.rig; this.frame.add(glasses); glasses.visible = true; glasses.scale.setScalar(1); }
  nose(out: THREE.Vector3): THREE.Vector3 { return out.copy(this.at).add(_c.set(Math.sin(this.yaw) * 1.7 * GIANT, .2 * GIANT, Math.cos(this.yaw) * 1.7 * GIANT)); }

  step(dt: number, show: Show, chase: boolean): void {
    if (!this.live) return;
    this.was.copy(this.at); this.turnWas = this.turn;
    if (this.hopT >= 0 && !this.landed) {
      const all = 1.3; this.hopT += dt; const k = clamp(this.hopT / all, 0, 1); this.yaw = lerp(Math.PI, REST_YAW, smooth(k)); this.s = lerp(this.hopFrom, this.hopTo, k); this.x = lerp(this.x, this.hopX, smooth(k)); this.y = HEAD_HALF + 44 * k * (1 - k);
      // (over and over, and right way up)
      const end = -Math.PI * 2 * Math.ceil(-this.turnFrom / (Math.PI * 2) + .6); this.turn = lerp(this.turnFrom, end, k); if (k >= 1) { this.landed = true; this.rest = 0; this.turn = this.turnWas = 0; }
    } else if (this.landed) {
      this.rest += dt; const t = this.rest; this.y = HEAD_HALF - .35 + Math.abs(Math.sin(t * 5.2)) * 1.3 * Math.exp(-t * 3.6); this.rock = Math.sin(t * 6.4) * .16 * Math.exp(-t * 2.2); this.turn = Math.sin(t * 5.1 + 1) * .1 * Math.exp(-t * 2.4);
    } else {
      // (it keeps off one who has been knocked down: it would be over him while nothing can touch him, and he dead on his feet the moment something can)
      const gap = show.riderS - this.s, want = chase ? Math.max(this.waits ? 0 : 9.4, show.pace + (gap - 11.5) * .55) : Math.max(6, this.v - 9 * dt); this.v += clamp(want - this.v, -16 * dt, 9 * dt); this.s += this.v * dt; this.turn -= this.v * dt / HEAD_HALF; this.x += (show.riderX * .4 - this.x) * follow(1.4, dt);
      // (a head is no ball: it goes up on its crown and down on its cheek)
      const a = this.turn; this.y = Math.hypot(Math.cos(a) * 1.75, Math.sin(a) * 1.42) * GIANT + .25; if ((this.beat -= dt) <= 0) { this.beat = .3; const near = clamp(1 - (gap - 6) / 18, .2, 1); voice.roll(near); show.shake = Math.max(show.shake, .16 + .2 * near); }
    }
    this.at.set(this.origin + this.x, this.y, -this.s);
    // (seen in the glass and nowhere else, as she always was: till it goes over him, or gets him)
    this.shown = this.hopT >= 0 ? this.s > show.riderS - 5 : show.riderS - this.s < 6;
    if (this.crownT >= 0 && !this.crowned) {
      this.crownT += dt; const k = clamp(this.crownT / 1.05, 0, 1), { glasses } = this.rig; glasses.position.set(0, .16 + (1 - k * k) * 7.5, 1.42 + (1 - k) * .4); glasses.rotation.set((1 - k) * 9, 0, (1 - k) * 5);
      if (k >= 1) { this.crowned = true; glasses.position.set(0, .16, 1.42); glasses.rotation.set(0, 0, 0); }
    }
  }
  present(alpha: number): void {
    if (!this.live) return;
    this.frame.position.lerpVectors(this.was, this.at, alpha); this.frame.rotation.set(0, 0, 0); this.frame.rotateX(lerp(this.turnWas, this.turn, alpha)); this.frame.rotateZ(this.rock); this.frame.rotateY(this.yaw); this.frame.visible = this.shown;
    this.twin.position.copy(this.frame.position); this.twin.quaternion.copy(this.frame.quaternion);
    for (const [real, image] of this.pairs) { if (real === this.rig.glasses) { image.position.copy(real.position); image.quaternion.copy(real.quaternion); image.visible = real.visible; continue; } image.position.copy(real.position); image.quaternion.copy(real.quaternion); image.scale.copy(real.scale); image.visible = real.visible; }
  }
  dispose(): void { this.frame.removeFromParent(); }
}

/** Pieces of her, on their way down. */
class Chunks {
  private readonly all: { mesh: THREE.Mesh; t: number; span: number; spin: THREE.Vector3 }[] = []; private next = 0; private last: { mesh: THREE.Mesh } | null = null;
  constructor(parent: THREE.Object3D) {
    const stone = new THREE.MeshLambertMaterial({ vertexColors: true });
    for (let i = 0; i < 3; i++) {
      const kit = new Kit(new Seeded(700 + i)), pale = 0xa9afbd, dark = 0x7d8498;
      // A finger, a hoop out of her ear, a slab of shoulder.
      if (i === 0) kit.block(1.5, 3.2, 1.5, .4, pale).block(1.4, 2.4, 1.4, .4, dark, { y: 2.4, z: .5, rx: .5 }).tube(.1, .7, 1.8, 7, dark, { y: 4.1, z: 1.3, rx: .7 });
      else if (i === 1) kit.ring(1.9, .5, pale, {}, [8, 18]).ball(.7, dark, { y: -2.2 }, [10, 8]); else kit.block(3.2, 2.2, 3, .5, pale).block(2, 1.4, 2.2, .4, dark, { x: .9, y: 1.4, z: -.4, rz: .5 });
      const mesh = new THREE.Mesh(kit.build(), stone); mesh.visible = false; mesh.castShadow = true; mesh.name = 'A piece of her'; parent.add(mesh); this.all.push({ mesh, t: -1, span: 1, spin: new THREE.Vector3(2.1 + i, 1.3, -1.7) });
    }
  }
  fall(x: number, z: number, span: number): void { const one = this.all[this.next++ % this.all.length]; one.t = 0; one.span = span; one.mesh.position.set(x, 40, z); one.mesh.visible = true; this.last = one; }
  shift(z: number): void { if (this.last) this.last.mesh.position.z = z; }
  clear(): void { for (const one of this.all) { one.t = -1; one.mesh.visible = false; } }
  step(dt: number): void { for (const one of this.all) if (one.t >= 0) { one.t += dt; if (one.t >= one.span + .02) { one.t = -1; one.mesh.visible = false; } } }
  present(alpha: number): void { for (const one of this.all) if (one.t >= 0) { const t = one.t + (alpha - 1) / 60, k = clamp(t / one.span, 0, 1); one.mesh.position.y = lerp(44, .6, k * k); one.mesh.rotation.set(one.spin.x * t, one.spin.y * t, one.spin.z * t); } }
}

/** The end of the line. */
class Terminus {
  private readonly group = new THREE.Group();
  /** Ground either side of the line, for a rider who gets off it. */
  readonly ground: THREE.Mesh;
  constructor(parent: THREE.Object3D) {
    this.group.name = 'The end of the line'; this.group.visible = false; parent.add(this.group);
    const mesh = new THREE.Mesh(terminusGeometry(), new THREE.MeshLambertMaterial({ vertexColors: true })); mesh.castShadow = mesh.receiveShadow = true; this.group.add(mesh);
    this.ground = new THREE.Mesh(new THREE.BoxGeometry(34, 1.2, 96), new THREE.MeshBasicMaterial({ visible: false })); this.ground.name = 'Quay'; this.ground.visible = false;
    Object.assign(this.ground.userData, { smoothCollision: true, vert: false, edgeGrinding: false, ledgeGrab: false, authoredGround: true, noCameraBlock: true }); this.ground.position.y = -900; this.ground.updateMatrixWorld(true);
  }
  place(origin: number, s: number): void { this.group.visible = true; this.group.position.set(origin, 0, -s); this.ground.position.set(origin, -.62, -(s + 8)); this.ground.updateMatrixWorld(true); }
  hide(): void { this.group.visible = false; this.ground.position.y = -900; this.ground.updateMatrixWorld(true); }
  dispose(): void { this.group.removeFromParent(); disposeTree(this.group); this.ground.removeFromParent(); }
}

function terminusGeometry(): THREE.BufferGeometry {
  const kit = new Kit(new Seeded(2026)), pale = 0x8791a6, stone = 0x6b758d, dark = 0x474f66;
  // (its origin is where her wagon stops; +z comes back along the line to him)
  for (const k of [-1, 1]) {
    for (let i = 0; i < 12; i++) kit.block(11.4, 1.4, 7.8, .14, i % 3 ? stone : dark, { x: k * 11.15, y: -.72, z: 36 - i * 8 }, .09);
    for (let i = 0; i < 12; i++) kit.block(1.1, .34, 7.4, .1, pale, { x: k * 16.2, y: .15, z: 36 - i * 8 }, .1);
    for (let i = 0; i < 6; i++) {
      const z = 30 - i * 12, broken = (i * 5 + (k > 0 ? 2 : 0)) % 7 === 3, high = broken ? 3 : 6;
      kit.block(4.2, 1, 4.2, .2, dark, { x: k * 12, y: .5, z }).tube(1.6, 1.75, .6, 14, pale, { x: k * 12, y: 1.3, z });
      for (let j = 0; j < high; j++) kit.tube(1.36 - j * .03, 1.4 - j * .03, 2.7, 14, j % 2 ? pale : stone, { x: k * 12, y: 2.95 + j * 2.75, z, ry: j }, .06);
      if (!broken) kit.tube(1.9, 1.3, .8, 14, pale, { x: k * 12, y: 1.6 + high * 2.75 + .4, z }).block(3.8, .7, 3.8, .14, pale, { x: k * 12, y: 1.6 + high * 2.75 + 1.1, z });
    }
    kit.block(3.4, 1.8, 13, .3, pale, { x: k * 12, y: 19.8, z: 24 }, .05).block(3.4, 1.8, 11, .3, stone, { x: k * 12, y: 19.8, z: -20 }, .05);
  }
  // The front of the temple it was all leading up to.
  kit.block(40, 1.8, 7, .3, dark, { y: .2, z: -46 }).block(38, 22, 3, .4, 0x39405a, { y: 11, z: -52 });
  for (let i = 0; i < 6; i++) if (i !== 2 && i !== 3) for (let j = 0; j < 7; j++) kit.tube(1.6 - j * .03, 1.64 - j * .03, 2.7, 14, j % 2 ? pale : stone, { x: -15 + i * 6, y: 2.4 + j * 2.75, z: -47, ry: j }, .06);
  kit.block(40, 3, 6, .4, pale, { y: 22.6, z: -48 }, .04).add(new THREE.CylinderGeometry(20, 20, 6, 3), stone, { y: 27.4, z: -48, rx: Math.PI / 2, sz: .36 }).block(9, 13, 1.4, .2, 0x151a2c, { y: 7.4, z: -50.2 });
  // Buffers, that were never going to be enough.
  for (const x of [-2.6, 2.6]) kit.block(1, 3, 2, .1, 0x7a3b33, { x, y: 1.5, z: -40.6, rx: -.3 }).tube(.7, .7, .5, 14, 0x2b3149, { x, y: 1.9, z: -39.2, rx: Math.PI / 2 }); kit.block(7, .8, .9, .1, 0x7a3b33, { y: 2.6, z: -40.8 });
  return kit.build();
}
