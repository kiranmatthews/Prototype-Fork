import * as THREE from 'three';
import type { CustomLevelData, Level } from '../level';
import { KING } from '../levels/king-tide';
import type { EncounterRider } from './encounter';
import { HEIR } from './tideGroms';
import { type Script, TideStage } from './tideStage';
import { MOVED, type Stool } from './tideStools';
import type { GromKind } from './tideTypes';

// KING TIDE: a vain, lazy big baby of a sea ogre, king of whatever the tide washes up. He thinks the sea comes in because his
// belly tells it to. It does.
//
// One rule from end to end: he comes down on a stool, so be on the one next door.
// Round one, low tide. The sand is a net under it. He stands in it among the stools and drives them in with his staff; it
// sticks, and he is open to a spin in the belly from either stool next door. Then he loses the staff, and comes down on them
// himself: the stools next door throw whoever is on them, over his head, and that is open as long as he is out of breath.
// Round two, the flood. The same over deep water: one leap, then two, then three, as many as he has slapped his belly.
// Round three, the race. The stools run past in two rows, and he sits on three more, out of reach, and throws coconuts. They
// are spun out from under him, one after the other.
// The end. He is on his back in the water, and his own drum lies open. Three bounces on it beat the tide back out, and him with it.
//
// What the rider meets, and what is seen of it, is in tideStage.ts. Here is only what the king does, and when.

type Name = keyof typeof KING.hollows;
/** The hollows in the order he can get from one to the next: always between the stool in the middle and one of those round it. */
const ROUND: readonly Name[] = ['N', 'NE', 'SE', 'S', 'SW', 'NW'];
/** Which of them he goes to for whoever is on a stool (by its number): never one between that and the lens. */
const FOR: readonly (readonly Name[])[] = [['N', 'NE', 'NW'], ['NW', 'SW'], ['NE', 'SE'], ['N'], ['N'], ['SW', 'S'], ['SE', 'S']];
const hollow = (n: Name): THREE.Vector3 => new THREE.Vector3(KING.hollows[n][0], 0, KING.hollows[n][1]);

/** His staff: how long it is over his head, and how long it sticks, the first time and the second (s); a little longer each time nobody comes. */
const SLAM = { warn: [1.6, 1.45], open: [3.3, 2.9], more: .4, most: 1.2 } as const;
/** Once round with it: how long he draws it back, how long it takes to go round, and how far ahead of it the light runs (s). */
const SWEEP = { warn: 1.1, round: .8, light: .45 };
/** Both hands on his belly: how long they are up, over sand and over water (s). */
const BOOM = { sand: 1.1, swell: 1 };
/** One slap, one leap: how far apart the slaps are; how long he is down, and up (s): for the first of a chain, by round, and for the others. */
const PAT = .45, LEAPS = { crouch: [1.05, 1.05, .95, .9], fly: [.9, .9, .85, .85], open: [3.4, 3, 2.7, 2.4] } as const, LINK = { land: .26, crouch: .64, fly: .85 };
/** How high he goes (m). What his landing throws the neighbours at, in the middle of a chain and at the end of it; and what his crown does (m/s). */
const HIGH = 4.5, THROW = { link: 20, last: 26, crown: 20, ledge: 26 };
/** How far his stool goes down under him, and how high over the others' tops his crown is then (m). */
const DOWN = 2.5, BARE = 2;
/** Three ways the race runs: how fast (m/s), and how often a coconut comes (s). */
const FLOW = [1.6, 2.2, 2.8] as const, NUTS = [2.4, 2.1, 1.8] as const;
/** How long he lifts one, and how long of that it is marked where it will come down (s). */
const LOB = { lift: .8, marked: .35 };
/** How long the rock is washed over after he has dropped on it (s). */
const FOAM = 4.5;
/** His belly throws at this, the first time, the second and the last (m/s), and how far along the lane that sends him (m). */
const BOUNCE = [22, 26, 30] as const, SHOOTS = [5.5, -7.5] as const;
/** How high his belly stands out of the water (m), and how often he slaps it for his tide (s). */
const NAVEL = 1.72, SLAPS = 3.4;

/** The band of his crown: how big it is (m), how long it is in the air and how high it goes, how long it rolls, and how high it lies on a grom. */
const BAND = { r: .82, air: 3.6, up: 26, rolls: 2, worn: .55 };

const { lerp } = THREE.MathUtils;
const out = (k: number): number => 1 - (1 - k) ** 3;
/** A clock that takes a moment to get going: what is hit is off at once, and yet not from one step to the next. */
const underway = (t: number): number => t - .05 * (1 - Math.exp(-t / .05));
const _v = new THREE.Vector3(), _bank = new THREE.Vector3();

export class TideEncounter extends TideStage {
  /** Seeded: the same try is the same try. */
  private seed = 1;
  private hollow: Name = 'N';
  /** Which side he leans out on next. */
  private peeks: 1 | -1 = -1;
  /** Where the level's end was before it was brought to the rider. */
  private gate: { x: number; y: number; z: number } | null = null;

  constructor(level: Level, root: THREE.Object3D, _data: CustomLevelData | null = null) { super(level, root); this.reset(true); }

  override reset(hard: boolean): void {
    if (hard) this.seed = 0x51de;
    if (this.gate) { this.level.moveFinish(this.gate.x, this.gate.y, this.gate.z); this.gate = null; }
    super.reset(hard);
  }
  private roll(): number { this.seed = this.seed + 0x6d2b79f5 >>> 0; let t = Math.imul(this.seed ^ this.seed >>> 15, this.seed | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return ((t ^ t >>> 14) >>> 0) / 4294967296; }

  protected enter(opening: boolean): void {
    const { king: k, stools, round } = this;
    this.hollow = 'N';
    if (round === 1) { k.stand(hollow('N'), 0, null); k.play(opening ? 'heap' : 'idle', 1); }
    else if (round === 2) { const s = stools.logs[4]; k.stand(s.at, -.6, s); k.play('idle', 1); }
    else if (round === 3) { const s = stools.seat!; k.stand(s.at, 0, s); k.play('throne', 1); }
    else { k.stand(_v.set(0, this.water.state.level, KING.lane.z), Math.PI / 2, null); k.turns = false; k.play('afloat', 1); this.floats(); }
  }

  protected *fight(opening: boolean): Script {
    this.beat = 'ready';
    if (opening) yield* this.wakes(); else yield* this.wait(1);
    if (this.round === 1) { yield* this.lowTide(); yield* this.comesIn(); }
    if (this.round === 2) { yield* this.flood(); yield* this.runs(); }
    if (this.round === 3) { yield* this.race(); yield* this.topples(); }
    yield* this.bellyUp();
    yield* this.goesOut();
    for (;;) yield;
  }

  /** What he has got through he has got through, whatever becomes of him on the way to the next. */
  private reached(round: number): void { this.round = round; this.bankDue = true; }

  // ---- where the rider is --------------------------------------------------------------------------------------------

  /** The stool he is on, or over, or nearest to. */
  private his(): Stool {
    const { at } = this.scene.rider, { stools } = this;
    if (this.on?.kind === 'log') return this.on;
    const under = stools.below(at.x, at.z, .8); if (under) return under;
    let best = stools.logs[0], least = Infinity;
    for (const s of stools.logs) { if (!stools.up(s)) continue; const d = Math.hypot(s.at.x - at.x, s.at.z - at.z); if (d < least) { least = d; best = s; } }
    return best;
  }
  /** One of these, by the dice. */
  private one<T>(of: readonly T[]): T { return of[Math.min(of.length - 1, Math.floor(this.roll() * of.length))]; }
  /** Stools for groms to come up on: none near him, the furthest first. */
  private far(): Stool[] {
    const { at } = this.scene.rider, { stools, king } = this;
    return stools.logs.filter(s => stools.up(s) && s !== king.seat && Math.hypot(s.at.x - at.x, s.at.z - at.z) > 5).sort((a, b) => Math.hypot(b.at.x - at.x, b.at.z - at.z) - Math.hypot(a.at.x - at.x, a.at.z - at.z));
  }

  // ---- the opening ---------------------------------------------------------------------------------------------------

  /** Asleep under what the tide left. A grom wakes him, and he shows what his belly does. */
  private *wakes(): Script {
    const { king: k, groms, lens, scene: { rider } } = this, start = rider.at.clone(); this.beat = 'opening';
    const comes = (): boolean => Math.hypot(rider.at.x - start.x, rider.at.z - start.z) > 2.6;
    this.tasks.push(this.later(.9, this.over(2, t => { lens.opening = t; })));
    groms.perch(_v.copy(k.at).setY(1.7));
    k.play('heap', 2.2); for (let t = 0; t < 2.2 && !comes(); t += this.dt) yield;
    groms.scatter(); k.play('wake', 1.4); yield* this.wait(1.4);
    k.play('sitUp', .5); yield* this.wait(.5);
    k.play('sitBoom', .6, { count: 1 }); this.tell('boom', k.at); this.jolt(.5);
    this.water.ring('sand', k.at.x, k.at.z, 1.4, Math.max(2.4, Math.hypot(rider.at.x - k.at.x, rider.at.z - k.at.z) - 1));
    yield* this.wait(.6);
    k.play('rise', 1); k.staff = 'hand'; this.arriving = false; yield* this.wait(1);
    k.play('idle', 1); lens.opening = 1;
  }

  // ---- round one: low tide -------------------------------------------------------------------------------------------

  private *lowTide(): Script {
    const { king: k } = this;
    for (let miss = 0; this.health > 9; miss++) {
      this.beat = 'slam 1'; yield* this.offSand(); yield* this.goes(this.his());
      // (the first is a look at it: at the stool next door)
      const his = this.his(), free = this.once('slam 1'), beside = KING.ring.map((_, i) => this.stools.logs[i]).filter(s => s !== his && this.stools.up(s) && this.reaches(s));
      yield* this.slam(free && beside.length ? this.one(beside) : his, 0, miss);
    }
    yield* this.reels();
    this.beat = 'temper'; this.summons('groms 1', [['grom', .9], ['grom', 1.7], ['grom', 2.5]]); yield* this.boom('sand');
    yield* this.outlasts('groms 1', 8.5);
    for (let miss = 0; this.health > 8; miss++) {
      this.beat = 'sweep'; yield* this.offSand(); yield* this.goes(this.his(), true);
      yield* this.swings(); yield* this.wait(.3);
      this.beat = 'slam 2'; yield* this.goes(this.his()); yield* this.slam(this.his(), 1, miss);
    }
    // The staff is in to stay. He goes on at it all the same.
    this.summons('groms 2', [['grom', .3], ['lesson', 1]]); yield* this.reels(); k.play('wedged', 60); yield* this.outlasts('groms 2', 10, () => k.play('wedged', 60));
    this.beat = 'toe'; k.play('giveUp', 2.1); k.staff = 'left'; yield* this.wait(1); this.tell('toe', k.at, .7); yield* this.wait(1.1);
    for (let miss = 0; this.health > 7; miss++) {
      this.beat = 'leap 3'; yield* this.offSand();
      const free = this.once('leap 3');
      yield* this.leaps(1, 0, miss, () => { const his = this.his(), by = this.stools.beside(his).filter(s => this.stools.up(s)).sort((a, b) => a.home.y - b.home.y); return free && by.length ? by[0] : his; });
    }
  }

  /** Whether this is the first time. */
  private once(what: string): boolean { if (this.past.has(what)) return false; this.past.add(what); return true; }
  /** His staff reaches this one from where he stands. */
  private reaches(s: Stool): boolean { return Math.hypot(s.home.x - this.king.at.x, s.home.y - this.king.at.z) < 4.8; }

  /** Nobody stays on the sand for long: he is sent back up. (Twice; after that he is aimed at all the same.) */
  private *offSand(): Script { for (let n = 0; n < 2 && this.sandFor > 1.2; n++) yield* this.boom('sand'); }

  /** From hollow to hollow to one of those next to a stool. `moves`: not to the one he is in, if there is another. */
  private *goes(to: Stool, moves = false): Script {
    const good = FOR[to.id] ?? ROUND; if (good.includes(this.hollow) && !(moves && good.length > 1)) return;
    const at = ROUND.indexOf(this.hollow), n = ROUND.length;
    let best = n, way = 1, goal = good[0];
    for (const name of good) for (const d of [1, -1]) { const steps = ((ROUND.indexOf(name) - at) * d + n) % n; if (steps && (steps < best || steps === best && this.roll() < .5)) { best = steps; way = d; goal = name; } }
    while (this.hollow !== goal) yield* this.squeezes(ROUND[(ROUND.indexOf(this.hollow) + way + n) % n]);
  }

  /** Between two stools that stand closer together than he is wide: up to them, stuck, and through with a pop. */
  private *squeezes(to: Name): Script {
    const { king: k } = this, from = k.at.clone(), goal = hollow(to), by = this.stools.logs.filter(s => Math.hypot(s.home.x - (from.x + goal.x) / 2, s.home.y - (from.z + goal.z) / 2) < 4.3);
    this.hollow = to; k.facing.copy(goal).addScaledVector(_v.subVectors(goal, from), 2); k.play('squeeze', 1.7, { target: goal });
    let popped = false;
    yield* this.over(1.7, t => {
      const s = t < .34 ? .42 * out(t / .34) : t < .68 ? .42 + .1 * (t - .34) / .34 : lerp(.52, 1, out((t - .68) / .32));
      k.at.lerpVectors(from, goal, s);
      if (!popped && t >= .68) { popped = true; this.tell('squeezePop', k.at); for (const o of by) o.knock(3.5); }
    });
    k.play('idle', 1);
  }
  /** He keeps his eyes on him. */
  private faces(): void { this.king.facing.copy(this.scene.rider.at); }

  /** The staff over his head; down on a stool; and stuck in it. */
  private *slam(stool: Stool, k: 0 | 1, miss: number): Script {
    const { king, stools, water } = this, warn = SLAM.warn[k], open = SLAM.open[k] + Math.min(SLAM.most, SLAM.more * miss);
    yield* this.mercy(); this.struck = false; king.facing.copy(stool.at); king.play('slamUp', warn, { target: stool.at });
    this.threat = { stool, t: 0, span: warn, throws: false }; yield* this.wait(warn); this.threat = null;
    king.turns = false; king.play('slam', .2, { target: stool.at });
    this.fallsOn(stool); this.groms.crush(stool.id); stool.drive(KING.stool.out - .06, 15); for (const s of stools.beside(stool)) s.knock(9.5);
    this.tell('slam', stool.at); this.tell('wedge', stool.at); this.jolt(.55); water.ring('splash', stool.at.x, stool.at.z, stool.r);
    king.staff = 'wedged'; yield* this.wait(.2);
    king.play('wedged', open); king.open = 'belly'; king.openFor = open;
    for (; king.openFor > 0 && !this.struck; king.openFor -= this.dt) { king.staffHead.copy(stool.at); king.openAt.set(king.at.x + Math.sin(king.yaw) * .9, king.at.y + 2.7, king.at.z + Math.cos(king.yaw) * .9); yield; }
    if (this.struck) { this.struck = false; if (k === 0) this.tasks.push(this.later(1.1, this.frees(stool))); return; }
    king.open = 'no'; king.play('freed', .9); yield* this.frees(stool); yield* this.wait(.6); king.turns = true; king.play('idle', 1); this.faces();
  }
  /** Out with it, and the log comes up after it like a cork. */
  private *frees(stool: Stool): Script { yield* this.wait(.3); this.king.staff = 'hand'; stool.release(); this.tell('squeezePop', stool.at, .7); }

  /** Spun in the belly: round with it, until he knows again where he is. */
  private *reels(): Script { while (this.king.act === 'spun' && this.king.t < this.king.span) yield; this.king.turns = true; this.king.play('idle', 1); this.faces(); }

  /** The staff once round over the stools, and before it a light that says when. */
  private *swings(): Script {
    const { king: k, scene: { rider } } = this, side = this.roll() < .5 ? 1 : -1 as const, rate = Math.PI * 2 / SWEEP.round;
    // (it sets out on the far side of him, so that he has seen the light go by under him before it comes)
    const from = Math.atan2(rider.at.x - k.at.x, rider.at.z - k.at.z) - side * 2.4;
    k.facing.copy(rider.at); k.swing = from; k.play('sweepUp', SWEEP.warn, { side });
    const w = this.sweep = { was: from, light: from, lit: 0, met: false };
    for (let t = 0; t < SWEEP.warn; t += this.dt) { const ahead = t - SWEEP.warn + SWEEP.light; if (ahead > 0) { w.lit = 1; w.light = from + side * rate * ahead; } yield; }
    k.turns = false; k.play('sweep', SWEEP.round, { side }); this.tell('whoosh', k.at);
    for (let t = 0; t < SWEEP.round; t += this.dt) { k.swing = from + side * rate * t; w.lit = t + SWEEP.light < SWEEP.round ? 1 : 0; w.light = k.swing + side * rate * SWEEP.light; yield; }
    this.sweep = null; k.turns = true; k.play('idle', 1); this.faces();
  }

  /** Both hands on his belly, and it runs out from him: over the sand, or over the water. */
  private *boom(kind: 'sand' | 'swell'): Script {
    const { king: k } = this; this.faces(); k.play('boomUp', BOOM[kind]); yield* this.wait(BOOM[kind]);
    k.play('boom', .85); this.tell('boom', k.at); this.jolt(.5); k.seat?.knock(-5); yield* this.wait(.1);
    this.water.ring(kind, k.at.x, k.at.z, 1.2); yield* this.wait(.75); k.play('idle', 1); this.faces();
  }

  /** Some of his groms, each after so long (s). Those that have been beaten do not come again. */
  private summons(name: string, who: readonly (readonly [GromKind | 'lesson', number])[]): void {
    if (this.past.has(name)) return;
    const at = this.far(), { groms } = this; groms.pace((this.round - 1) / 2);
    for (const [i, [kind, delay]] of who.entries()) {
      const s = at[i % Math.max(1, Math.min(3, at.length))] ?? this.stools.logs[0];
      if (kind !== 'lesson') groms.send(kind, s.id, delay); else if (this.once('lesson')) this.tasks.push(this.later(delay, this.teaches())); else groms.send('urchin', s.id, delay);
    }
  }
  /** The time it takes to be rid of them, or as long as he waits for that. */
  private *outlasts(name: string, patience: number, after?: () => void): Script {
    if (this.past.has(name)) return;
    this.beat = name;
    for (let t = 0; t < patience && this.groms.alive > 0; t += this.dt) { if (this.round === 1 && this.sandFor > 1.2) { yield* this.boom('sand'); after?.(); } if (this.king.turns) this.faces(); yield; }
    this.tasks.push(this.beaten(name));
  }
  /** Whoever is rid of them, sooner or later, is rid of them for good. */
  private *beaten(name: string): Script { while (this.groms.alive > 0) yield; this.past.add(name); }
  private *teaches(): Script { this.groms.lesson((this.far()[1] ?? this.far()[0] ?? this.stools.logs[0]).id); }

  // ---- he comes down on them himself ---------------------------------------------------------------------------------

  /** As many slaps as there are leaps to come; then those, one on the heels of the other; and after the last he is out of breath. */
  private *leaps(n: number, k: 0 | 1 | 2 | 3, miss: number, pick: () => Stool = () => this.his()): Script {
    const { king, stools, water } = this; this.struck = false; this.faces();
    for (let i = n; i > 0; i--) { king.play('pat', PAT, { count: i }); this.tell('pat', king.at); king.seat?.knock(-2); this.faces(); yield* this.wait(PAT); }
    yield* this.mercy(); for (let t = 0; t < 1.5 && stools.beside(pick()).filter(s => s.under < .3 && s !== king.seat).length < 2; t += this.dt) yield; // (never without somewhere to go)
    for (let i = 0; i < n; i++) {
      const stool = pick(), last = i === n - 1, down = i ? LINK.crouch : LEAPS.crouch[k], up = i ? LINK.fly : LEAPS.fly[k];
      this.threat = { stool, t: 0, span: (i ? LINK.land : 0) + down + up, throws: true }; king.facing.copy(stool.at); if (i) yield* this.wait(LINK.land);
      king.play('crouch', down, { target: stool.at }); yield* this.wait(down);
      const from = king.at.clone(); king.seat?.release(); king.seat?.knock(-6); king.seat = null; king.turns = false;
      king.play('leap', up, { target: stool.at }); this.tell('whoosh', from, .8);
      yield* this.over(up, t => { king.at.lerpVectors(from, stool.at, t); king.at.y += 4 * HIGH * t * (1 - t); });
      this.threat = null; king.seat = stool; king.turns = true; king.play('land', LINK.land, { count: n - 1 - i });
      this.fallsOn(stool); this.groms.crush(stool.id); stool.drive(last ? DOWN : DOWN - .6, 15); this.lands(stool, last ? THROW.last : THROW.link);
      water.ring('splash', stool.at.x, stool.at.z, stool.r); this.tell('land', stool.at); if (this.round > 1) this.tell('plunge', stool.at); this.jolt(.6);
    }
    yield* this.winded(LEAPS.open[k] + Math.min(1.2, .4 * miss));
  }

  /** All the breath gone out of him, on a stool deep down, his bare crown a jump over the others. */
  private *winded(seconds: number): Script {
    const { king: k, scene: { rider, plumb } } = this, seat = k.seat!;
    k.openAt.set(seat.home.x, this.deck + BARE, seat.home.y); k.open = 'crown'; k.openFor = seconds;
    // (whoever is over him as he gets his breath back comes down on him yet)
    const over = (): boolean => plumb.on && rider.at.y > k.openAt.y - .3;
    for (let t = 0, late = .8; !this.struck && (k.openFor > 0 || late > 0 && over()); t += this.dt) {
      k.openFor -= this.dt; if (k.openFor <= 0) { k.openFor = 0; late -= this.dt; }
      if (k.act === 'land' && t >= LINK.land) k.play('winded', seconds - t);
      this.faces(); yield;
    }
    if (this.struck) { this.struck = false; return; }
    k.open = 'no'; seat.release(); k.play('idle', 1); yield* this.wait(.7);
  }

  /** The log he has been knocked about on goes to pieces under him, if the others can spare it, and he makes for another. */
  private *sinks(): Script {
    const { king: k, stools } = this, seat = k.seat!;
    const rest = stools.logs.filter(s => s !== seat && stools.up(s)), spare = seat.id > 0 && rest.every(s => stools.beside(s).some(o => o !== seat && o.home.distanceTo(s.home) < 7.4));
    yield* this.over(.75, t => { if (spare) seat.cracked = t; });
    if (!spare) { seat.release(); yield* this.wait(.4); k.play('idle', 1); return; }
    const to = stools.beside(seat).filter(s => stools.up(s)).sort((a, b) => this.off(b) - this.off(a))[0], from = seat.at.clone();
    stools.break(seat); k.seat = null; k.facing.copy(to.at); k.play('flounder', 1.7, { target: to.at }); this.tell('splash', from);
    // (it is deep enough to be up to his chest in it, and he has the bottom under him)
    yield* this.over(1.7, (t, s) => { const up = Math.max(0, (t - .72) / .28); k.at.lerpVectors(from, to.at, s); k.at.y = lerp(lerp(from.y, 0, Math.min(1, t * 6)), to.at.y, up * up * (3 - 2 * up)) + 1.6 * Math.sin(Math.PI * up); });
    k.seat = to; to.knock(-7); this.tell('splash', to.at, .7); k.play('idle', 1); this.faces();
  }
  private off(s: Stool): number { const { at } = this.scene.rider; return Math.hypot(s.at.x - at.x, s.at.z - at.z); }

  // ---- the sea comes in ----------------------------------------------------------------------------------------------

  /** On his backside in the sand: three slaps, and at each the sea is a step higher. */
  private *comesIn(): Script {
    const { king: k, water, groms, stools } = this, seat = k.seat!;
    this.reached(2); this.beat = 'turn 2'; yield* this.wait(.9);
    groms.scatter(); this.calls = true; seat.drive(KING.stool.out - .05, 0); k.play('sit', .7); this.tell('land', k.at, .5);
    const x = this.scene.rider.at.x > 0 ? -2.2 : 2.2; groms.late(x, 9.4); yield* this.wait(.7);
    for (const [i, level] of [-.16, .8, KING.sea.flood].entries()) {
      k.play('sitUp', .72, { count: i }); yield* this.wait(.72);
      k.play('sitBoom', .6, { count: i + 1 }); this.tell('boom', k.at); this.tell('tideIn', k.at, (i + 1) / 3); this.jolt(.55);
      water.rise(level, 1.15); if (i === 1) { water.come(1.5); water.fins = 1; } if (i === 2) { for (const s of stools.logs) s.release(); k.staff = 'gone'; }
      yield* this.wait(.6); if (i === 1) this.tasks.push(this.later(.5, this.gulps()));
    }
    yield* this.wait(.55); this.fences(); this.calls = false; k.play('idle', 1); this.faces(); yield* this.wait(.5);
  }
  private *gulps(): Script { this.groms.gulp(); }

  // ---- round two: the flood ------------------------------------------------------------------------------------------

  private *flood(): Script {
    for (const [hit, n, who] of [[4, 1, []], [5, 2, [['grom', .5], ['grom', 1.3]]], [6, 3, [['grom', .5], ['urchin', 1.2], ['grom', 2]]]] as const) {
      if (hit > 4) { this.summons(`groms ${hit}`, who); yield* this.sinks(); this.stools.tires = true; yield* this.outlasts(`groms ${hit}`, .3); }
      for (let miss = 0; this.health > 10 - hit; miss++) {
        if (hit > 4 && miss % 2 === 0) { this.beat = `swell ${hit}`; yield* this.boom('swell'); yield* this.wait(.5); }
        this.beat = `leap ${hit}`; yield* this.leaps(n, hit - 3 as 1 | 2 | 3, miss);
      }
    }
  }

  /** He cannot swim. Out of the water like a cork, on to his throne, and there he drums until it is as high as it goes, and runs. */
  private *runs(): Script {
    const { king: k, water, stools, groms } = this, seat = k.seat!;
    this.reached(3); this.fences(); this.beat = 'turn 3'; stools.tires = false; groms.scatter();
    yield* this.over(.75, t => { seat.cracked = t; });
    const from = seat.at.clone(), throne = stools.seat!;
    stools.break(seat); k.seat = null; k.facing.copy(throne.at); k.play('flounder', .8, { target: from }); this.tell('splash', from);
    yield* this.over(.8, t => { k.at.copy(from).y = lerp(from.y, 0, Math.min(1, t * 4)); });
    from.copy(k.at); k.play('leap', 1.1, { target: throne.at }); this.tell('splash', from, .8);
    yield* this.over(1.1, t => { k.at.lerpVectors(from, throne.at, t); k.at.y += 4 * 4.5 * t * (1 - t); });
    k.seat = throne; k.facing.set(0, 0, 40); this.tell('land', throne.at); this.jolt(.5); k.play('sit', .4); this.calls = true;
    stools.regroup(this.his()); yield* this.wait(.4);
    for (const [i, level] of [2.2, 2.6, KING.sea.race].entries()) {
      k.play('sitUp', .6, { count: i }); yield* this.wait(.6);
      k.play('sitBoom', .5, { count: i + 1 }); this.tell('boom', k.at); this.tell('tideIn', k.at, (i + 1) / 3); this.jolt(.55); water.rise(level, 1); if (i === 2) water.flow = FLOW[0];
      yield* this.wait(.5);
    }
    this.calls = false; k.play('throne', 1);
  }

  // ---- round three: the race -----------------------------------------------------------------------------------------

  private *race(): Script {
    const { king: k, water } = this;
    while (this.health > 1) {
      const n = 4 - this.health; water.flow = FLOW[n]; this.beat = `throne ${n + 1}`; this.struck = false;
      if (n) this.tasks.push(this.later(1.4, this.boards(n)));
      let next = n ? 1.2 : .6;
      while (!this.struck) {
        this.loose = this.foam <= 0;
        if (this.sheltered) { if (k.act !== 'peek' || k.t >= k.span) { this.peeks = -this.peeks as 1 | -1; k.play('peek', 1.15, { side: this.peeks }); } next = Math.max(next, .5); yield; continue; }
        if (k.act === 'peek') k.play('throne', 1);
        if ((next -= this.dt) > 0) { yield; continue; }
        next = NUTS[n] - LOB.lift; yield* this.lobs();
      }
      this.struck = this.loose = false; yield* this.drops(n + 1);
    }
  }
  /** Under his belly, where he cannot see him. */
  private get sheltered(): boolean { const { at } = this.scene.rider, { rock } = KING; return Math.hypot(at.x - rock.x, at.z - rock.z) < rock.r + .4 && at.y > rock.top - 1.6; }

  /** A coconut for whatever stool he is on: it comes down there, wherever that has got to. */
  private *lobs(): Script {
    const { king: k } = this, nut = this.nuts.find(n => n.state === 'off'); if (!nut) return;
    k.play('lobUp', LOB.lift, { target: this.his().at }); nut.state = 'held'; nut.t = 0; nut.stool = null;
    const hands = (t: number): THREE.Vector3 => nut.at.set(k.at.x, k.at.y + 4.9 * Math.min(1, .45 + t * 1.4), k.at.z + .7);
    for (let t = 0; t < LOB.lift; t += this.dt) {
      hands(t); if (!nut.stool && t >= LOB.lift - LOB.marked) { if (this.sheltered || this.struck) { nut.state = 'off'; k.play('throne', 1); return; } nut.stool = this.his(); nut.to.copy(nut.stool.at); nut.t = 0; k.target.copy(nut.to); }
      yield;
    }
    nut.from.copy(hands(LOB.lift)); nut.state = 'air'; nut.t = 0; k.play('lob', .55, { target: nut.to }); this.tell('whoosh', nut.from, .5);
    yield* this.wait(.55); if (!this.struck) k.play('throne', 1);
  }

  /** Groms that ride along on every other stool of the far row; the last time one of them is an urchin. */
  private *boards(n: number): Script {
    if (this.past.has(`riders ${n}`)) return;
    const { stools, groms } = this, row = stools.logs.filter(s => s.row === 'far').sort((a, b) => a.slot - b.slot), his = this.on, first = row.indexOf(his!) % 2 === 0 ? 1 : 0;
    groms.ride(true); groms.pace(1); groms.send('grom', row[first].id); groms.send(n > 1 ? 'urchin' : 'grom', row[first + 2].id, .3);
    yield* this.wait(1); yield* this.beaten(`riders ${n}`);
  }

  /** The bottom log is out. He has not noticed; then he has. Down he comes with the rest, and the rock throws whoever is on it. */
  private *drops(n: number): Script {
    const { king: k, stools, scene: { rider } } = this, { rock, throne } = KING, was = stools.dropped, log = stools.lowest!;
    log.spun(rider.at.x > rock.x + .2 ? -1 : rider.at.x < rock.x - .2 ? 1 : this.roll() < .5 ? 1 : -1); this.tell('spunOut', log.at); this.stop(.07); this.jolt(.35);
    for (const nut of this.nuts) if (nut.state === 'held') { nut.state = 'off'; nut.stool = null; }
    k.play('dropped', .65, { count: n }); const last = !stools.seat; if (last) k.seat = null; const top = k.at.y; yield* this.wait(.3);
    yield* this.over(.35, t => { stools.dropped = was + throne.tall * t * t; if (last) k.at.y = top - throne.tall * t * t; });
    this.health -= 1; k.play('thud', 1.5, { count: n }); this.wound(k.at); this.struck = false; this.tell('thud', k.at); this.jolt(.7);
    this.lands(null, THROW.ledge); for (const s of stools.logs) s.knock(s.row === 'far' ? 5 : 3); this.water.ring('splash', rock.x, rock.z + rock.r, 1);
    yield* this.wait(.4); this.foam = FOAM; yield* this.wait(1.1); if (this.health > 1) k.play('throne', 1);
  }

  // ---- the end -------------------------------------------------------------------------------------------------------

  /** On his face into the race, and up again on his back: stuck. */
  private *topples(): Script {
    const { king: k, water } = this, from = k.at.clone(), to = new THREE.Vector3(0, 0, KING.lane.z);
    this.reached(4); this.beat = 'topple'; this.groms.ride(false); this.groms.scatter(); water.flow = FLOW[0];
    yield* this.wait(.3); k.turns = false; k.play('topple', 1.25, { target: to.setY(water.state.level) });
    yield* this.over(1.25, t => { k.at.lerpVectors(from, to, t); k.at.y += 4 * 3.6 * t * (1 - t); });
    this.tell('splash', to, 1.5); this.jolt(.8); water.ring('splash', to.x, to.z, 1.5); this.tasks.push(this.shoves());
    yield* this.over(.45, t => { k.at.y = water.state.level - 4.5 * t; });
    k.yaw = Math.PI / 2; k.play('afloat', 1); yield* this.over(.7, t => { k.at.y = water.state.level - 4.5 * (1 - out(t)); });
    this.tell('splash', k.at);
  }
  /** The wave he makes puts the near row further off, and makes room for him. */
  private *shoves(): Script { const { stools } = this, a = stools.near, b = stools.moored; yield* this.over(1, (_, s) => { stools.near = lerp(a, KING.lane.near, s); stools.moored = lerp(b, MOVED, s); }); }
  /** He lies in the water, and his navel is as high over it as it is. */
  private floats(): void { const k = this.king; k.at.y = this.water.state.level; k.openAt.set(k.at.x, k.at.y + NAVEL, k.at.z); }

  /** Three bounces. Between them he goes off along the lane; and left alone, he slaps for his tide. */
  private *bellyUp(): Script {
    const { king: k, water } = this;
    for (let n = 1; n <= 3; n++) {
      this.beat = `belly ${n}`; this.struck = false; let slap = n > 1 ? SLAPS - .4 : SLAPS - 1.4;
      const from = k.at.x, to = n > 1 ? from + SHOOTS[n - 2] : from; let t = 0;
      while (!this.struck) {
        t += this.dt; if (n > 1) k.at.x = lerp(from, to, out(Math.min(1, underway(t) / 1.05)));
        this.floats(); if (n === 1 || t > .3) k.open = 'navel';
        slap -= this.dt;
        if (k.act === 'bounced' && k.t >= k.span) k.play('afloat', 1);
        if (k.act === 'afloat' && slap <= 1) k.play('floatUp', 1);
        if (k.act === 'floatUp' && slap <= 0) { k.play('floatBoom', .6); this.tell('boom', k.openAt); this.jolt(.45); water.ring('swell', k.at.x, k.at.z, 1.2); slap = SLAPS; }
        if (k.act === 'floatBoom' && k.t >= k.span) k.play('afloat', 1);
        yield;
      }
    }
    this.struck = false;
  }

  /** What the rider gets at of him. */
  protected hit(rider: EncounterRider, at: THREE.Vector3): void {
    const { king: k, water, stools } = this;
    if (k.open === 'belly') { this.health -= 1; this.wound(at); k.play('spun', 1.35); k.staff = 'wedged'; this.tell('boom', at); water.draw(); for (const s of stools.logs) if (s.solid && s !== this.on) s.knock(2.5); return; }
    if (k.open === 'crown') { this.health -= 1; this.fling(rider, THROW.crown); this.wound(at); k.play('crowned', 1); return; }
    const n = 4 - this.thirds; this.thirds -= 1; this.fling(rider, BOUNCE[n - 1]); if (n === 3) { this.health = 0; this.defeated = true; this.fences(1); }
    this.wound(at, rider.slamming ? 1.4 : 1); k.play('bounced', .9, { count: n }); this.tell('boom', at, 1 + n / 6); this.tell('tideOut', at, n / 3); this.jolt(.5 + n * .15, true);
    this.ebb = n / 3; water.ring('splash', at.x, at.z, 1.7); if (n < 3) water.rise(lerp(KING.sea.race, KING.sea.low, n / 3), 1.1); else water.leave(2.5);
  }

  /** The tide goes out, and takes him with it. What he leaves behind has already found somebody. */
  private *goesOut(): Script {
    const { king: k, scene: { band, rider } } = this, bank = _bank.set(...KING.bank), from = k.at.clone(); this.beat = 'ebb';
    // Out round the rock on the first of it, on his back, and still at it. (He is clear of the bar before it is dry.)
    this.tasks.push(this.crowns(new THREE.Vector3(k.at.x - 2.6, k.at.y + 1.05, k.at.z - .2)), this.strands(), this.looksOut());
    yield* this.wait(.3); k.play('swept', 2.4, { target: bank });
    yield* this.over(2.4, t => { const u = underway(t), s = Math.min(1, u * (2 - u)), a = 1 - s; k.at.set(a * a * from.x + 2 * a * s * 13 + s * s * bank.x, 0, a * a * from.z - 2 * a * s * 9 + s * s * bank.z); k.at.y = Math.max(this.water.state.level, lerp(from.y, bank.y, s)); });
    k.at.copy(bank); k.facing.copy(rider.at); k.turns = true; k.play('marooned', 4.6); yield* this.wait(1); this.tell('boom', k.at, .15);
    while (band.state !== 'worn') yield;
    yield* this.wait(HEIR.slap + .8);
    // (the results find him where he stands)
    while (!rider.supported) yield;
    this.gate ??= this.level.moveFinish(rider.at.x, rider.at.y, rider.at.z); this.level.moveFinish(rider.at.x, rider.at.y, rider.at.z); this.canFinish = true;
  }

  /** Once he is on his feet the lens comes down behind him, to look out to sea with him. */
  private *looksOut(): Script { while (!this.scene.rider.supported) yield; yield* this.over(2.6, t => { this.lens.ending = t; }); }

  /** A log that is under water at the end of its row as the sea goes is nowhere to be seen when it has gone. */
  private *strands(): Script { const { logs } = this.stools; while (this.water.state.level > 0) yield; for (const s of logs) if (s.at.y < .5) s.state = 'away'; }

  /** The bare band of his crown: it has been in the air all this time. It lands on its rim, rolls along the lane he lay in, round, and down over a grom that has come to look. */
  private *crowns(at: THREE.Vector3): Script {
    const { scene: { band, rider }, groms } = this, from = at.clone(), side = rider.at.x > 0 ? -1 : 1, z = KING.lane.z, up = BAND.up;
    band.state = 'air'; band.at.copy(from); band.lean = 0; const heir = new THREE.Vector3(), land = new THREE.Vector3();
    for (let t = 0; t < BAND.air; t += this.dt) {
      if (t < 1.9) { heir.set(THREE.MathUtils.clamp(rider.at.x, -7, 7) + side * 3.1, 0, z); land.set(heir.x + side * 6.2, BAND.r, z - 1.15); } else if (t - this.dt < 1.9) groms.heir(heir);
      const k = t / BAND.air; band.at.lerpVectors(from, land, k); band.at.y += 4 * up * k * (1 - k); band.turn += this.dt * 9; band.lean = .5 * Math.sin(t * 3) * (1 - k); yield;
    }
    this.tell('bandDrop', land, .6);
    // Along the lane, with a hop or two; past the grom, and round it closer and closer; and flat.
    const run = Math.abs(land.x - heir.x), round = Math.PI * 3.5, circle = 1.15; let s = 0; const all = run + round * circle * .62;
    for (let t = 0; t < BAND.rolls; t += this.dt) {
      s = all * (1 - (1 - t / BAND.rolls) ** 1.7); band.state = 'rolling'; band.turn -= side * this.dt * all / BAND.rolls;
      if (s < run) { band.at.set(land.x - side * s, BAND.r + Math.abs(Math.sin(t * 9)) * .5 * Math.exp(-t * 5), land.z); band.lean = 0; }
      else { const k = (s - run) / (all - run), a = k * round, r = circle * (1 - k * k * .97), lies = k ** 3; band.at.set(heir.x - side * Math.sin(a) * r, lerp(BAND.r, BAND.worn, lies), heir.z - Math.cos(a) * r); band.lean = lerp(.35 * k, Math.PI / 2, lies); }
      yield;
    }
    band.at.copy(heir).y = BAND.worn; band.lean = Math.PI / 2; band.state = 'worn'; this.tell('bandDrop', band.at); groms.crownHeir();
  }
}
