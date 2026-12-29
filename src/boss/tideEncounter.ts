import * as THREE from 'three';
import type { CustomLevelData, Level } from '../level';
import { KING } from '../levels/king-tide';
import type { EncounterRider } from './encounter';
import { HEIR } from './tideGroms';
import { LEAD, type Script, TideStage } from './tideStage';
import { MOVED, type Stool } from './tideStools';
import type { GromKind } from './tideTypes';

// KING TIDE: a vain, lazy big baby of a sea ogre, king of whatever the tide washes up. He thinks the sea comes in because his
// belly tells it to. It does.
//
// One rule from end to end: he comes down on a stool, so be on the one next door.
// Round one, low tide. The sand is a net under it. He stands in it among the stools and drives them in with his staff; it
// sticks, and he is open to a spin in the belly from either stool next door. Then he loses the staff, and comes down on them
// himself: the stools next door throw whoever is on them, over his head, and that is open as long as he is out of breath.
// Round two, the flood. The same over deep water: two leaps, then three, then four, as many as he has slapped his belly; and his
// groms before them.
// Round three, the race. The stools run past in two rows, and he sits on three more, out of reach, and throws coconuts. They
// are spun out from under him, one after the other, and each time he comes down so hard that whoever did it is back where he set out.
// The end. He is on his back in the water, and his own drum lies open. Three bounces on it beat the tide back out, and him with it:
// the first drives him under, and he has to be gone after; the last two are to be had in one breath.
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
/** Once round with it: how long he draws it back, how long it takes to go round, and how far ahead of it the light runs (s). And when it comes back
 * again: how long it hangs there first, and how far past it goes (s, rad). */
const SWEEP = { warn: 1.1, round: .8, light: .45, hangs: .3, past: .34 };
/** Both hands on his belly: how long they are up, over sand and over water (s). */
const BOOM = { sand: 1.1, swell: 1 };
/** One slap, one leap: how far apart the slaps are, and how long it takes his hand to get there for the first of them; how long he is down, and up (s): for the first of a chain, by round, and for the others. */
const PAT = .45, HAND = .1, LEAPS = { crouch: [1.05, 1.05, .95, .9], fly: [.9, .9, .85, .85], open: [3.4, 3, 2.7, 2.4] } as const, LINK = { land: .26, crouch: .64, fly: .85 };
/** How high he goes (m). What his landing throws the neighbours at, in the middle of a chain and at the end of it; and what his crown does (m/s). */
const HIGH = 4.5, THROW = { link: 20, last: 26, crown: 20, ledge: 26 };
/** How far his stool goes down under him, and how high over the others' tops his crown is then (m). */
const DOWN = 2.5, BARE = 2;
/** How long he has patience with his groms, in the flood: before the second hit of it, and the third (s). */
const EGGS = [5, 6] as const;
/** Three ways the race runs: how fast (m/s), and how long it is from one coconut to the next, or from one pair of them to the next (s). */
const FLOW = [1.6, 2.3, 3] as const, NUTS = [2.95, 2.4, 2.7] as const;
/** How long he lifts one, and looks after it; how long after the first of a pair the second comes (s); and how far apart stools are that one jump goes between (m). */
const LOB = { lift: .8, after: .55, again: .45, hop: 8.6 };
/** How long the rock is washed over each time he has dropped on it (s). */
const FOAM = [6.4, 8, 4.6] as const;
/** His belly throws at this, the first time, the second and the last (m/s). */
const BOUNCE = [22, 26, 30] as const;
/** The first drives him under: how long it takes him to go down, and to come up, and all of it (s); how deep, and how far along the lane he gets (m). */
const DIVE = { down: .5, up: .3, time: 1.6, deep: 4.6, far: 8 };
/** The second sends him so far back along it (m), in so long (s), and there he lies. */
const SHOOTS = { far: 7.5, time: 1.05 };
/** How high his belly stands out of the water (m); how long he is left alone, each time, before he slaps it for his tide, and how often he does then (s). */
const NAVEL = 1.72, SLAPS = { first: [2, 3.2, 7], then: 3.4 } as const;

/** The band of his crown: how big it is (m), how long it is in the air and how high it goes; when it is settled where it comes down (s); how long it rolls there,
 * how far round, and how far from the middle (s, rad, m); and how high it lies on a grom. */
const BAND = { r: .82, air: 3.6, up: 26, aims: 1.6, rolls: 2.2, round: Math.PI * 3.2, wide: 1.5, worn: .55 };

const { lerp } = THREE.MathUtils;
const out = (k: number): number => 1 - (1 - k) ** 3;
/** A clock that takes a moment to get going: what is hit is off at once, and yet not from one step to the next. */
const underway = (t: number): number => t - .05 * (1 - Math.exp(-t / .05));
const _v = new THREE.Vector3(), _bank = new THREE.Vector3(), _goal = new THREE.Vector3();

export class TideEncounter extends TideStage {
  /** Seeded: the same try is the same try. */
  private seed = 1;
  private hollow: Name = 'NE';
  /** Which side he leans out on next; and which way along the lane the first bounce drives him. */
  private peeks: 1 | -1 = -1; private way: 1 | -1 = 1;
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
    // (next to the rider, where he is seen past him; and his face the way the rider is, for a heap does not turn round)
    this.hollow = 'NE'; this.peeks = -1; k.facing.copy(this.scene.rider.at);
    if (round === 1) { k.stand(hollow('NE'), -1, null); k.turns = !opening; k.play(opening ? 'heap' : 'idle', 1); }
    else if (round === 2) { const s = stools.logs[4]; k.stand(s.at, -.6, s); k.play('idle', 1); }
    else if (round === 3) { const s = stools.seat!; k.stand(s.at, 0, s); k.facing.set(0, 0, 40); k.play('throne', 1); }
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
  /** Stools for groms to come up on: neither his nor the king's, nor the one the king is on his way to. The furthest first, or in the flood the nearest: there they have less time. */
  private far(): Stool[] {
    const { stools, king } = this, way = this.round > 1 ? 1 : -1;
    return stools.logs.filter(s => stools.up(s) && s !== king.seat && Math.hypot(s.at.x - king.target.x, s.at.z - king.target.z) > 1 && this.off(s) > 5).sort((a, b) => way * (this.off(a) - this.off(b)));
  }

  // ---- the opening ---------------------------------------------------------------------------------------------------

  /** Asleep under what the tide left. A grom wakes him, and he shows what his belly does. */
  private *wakes(): Script {
    const { king: k, groms, lens, scene: { rider } } = this, start = rider.at.clone(); this.beat = 'opening';
    const comes = (): boolean => Math.hypot(rider.at.x - start.x, rider.at.z - start.z) > 2.6;
    this.tasks.push(this.later(.9, this.over(2, t => { lens.opening = t; })));
    groms.perch(_v.copy(k.at).setY(1.7));
    k.play('heap', 2.2); for (let t = 0; t < 2.2 && !comes(); t += this.dt) yield;
    groms.scatter(); k.turns = true; this.faces(); k.play('wake', 1.4); yield* this.wait(1.4);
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
      // (the first is a look at it: at the stool next door, and of those the one nearest to the lens, which he does not stand in front of)
      const his = this.his(), free = this.once('slam 1'), beside = KING.ring.map((_, i) => this.stools.logs[i]).filter(s => s !== his && this.stools.up(s) && this.reaches(s));
      yield* this.slam(free && beside.length ? beside.sort((a, b) => b.home.y - a.home.y)[0] : his, 0, miss);
    }
    yield* this.reels();
    this.beat = 'temper'; this.summons('groms 1', [['grom', .9], ['grom', 1.7], ['grom', 2.5]]); yield* this.boom('sand');
    yield* this.outlasts('groms 1', 8.5);
    for (let miss = 0; this.health > 8; miss++) {
      this.beat = 'sweep'; yield* this.offSand(); yield* this.goes(this.his(), true);
      // (once round, for whoever does not know it yet; and when he is on his feet again there and back)
      if (this.once('sweep')) { yield* this.swings(); yield* this.wait(.2); yield* this.mercy(); yield* this.offSand(); yield* this.goes(this.his()); }
      this.beat = 'sweep back'; yield* this.swings(true); yield* this.wait(.3);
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

  /** The staff once round over the stools, and before it a light that says when. `back`: and then as far round the other way. */
  private *swings(back = false): Script {
    const { king: k, scene: { rider } } = this, side = this.roll() < .5 ? 1 : -1 as const, rate = side * Math.PI * 2 / SWEEP.round, again = SWEEP.round + SWEEP.hangs;
    // (it sets out on the far side of him, so that he has seen the light go by under him before it comes)
    const from = Math.atan2(rider.at.x - k.at.x, rider.at.z - k.at.z) - side * 2.4, round = from + side * Math.PI * 2;
    k.facing.copy(rider.at); k.swing = from; k.play('sweepUp', SWEEP.warn, { side });
    const w = this.sweep = { was: from, light: from, lit: 0, met: false };
    /** Where the light is, so long after the staff first set out: always as far ahead of it, and off the other way while that still hangs there. */
    const shines = (t: number): void => {
      const returns = back && t > SWEEP.round - SWEEP.light, at = t + SWEEP.light - (returns ? again : 0);
      w.lit = at > 0 && at < SWEEP.round ? 1 : 0; if (w.lit) w.light = returns ? round - rate * at : from + rate * at;
    };
    for (let t = -SWEEP.warn; t < 0; t += this.dt) { shines(t); yield; }
    k.turns = false; k.play('sweep', SWEEP.round, { side }); this.tell('whoosh', k.at);
    for (let t = 0; t < SWEEP.round; t += this.dt) { k.swing = from + rate * t; shines(t); yield; }
    if (back) {
      for (let t = 0; t < SWEEP.hangs; t += this.dt) { k.swing = round + side * SWEEP.past * Math.sin(Math.PI * t / SWEEP.hangs); shines(SWEEP.round + t); yield; }
      w.met = false; k.play('sweep', SWEEP.round, { side: -side as 1 | -1 }); this.tell('whoosh', k.at);
      for (let t = 0; t < SWEEP.round; t += this.dt) { k.swing = round - rate * t; shines(again + t); yield; }
    }
    this.sweep = null; k.turns = true; k.play('idle', 1); this.faces();
  }

  /** Both hands on his belly, and it runs out from him: over the sand, or over the water. `times`: and up with them again as it sets out, for the next. */
  private *boom(kind: 'sand' | 'swell', times = 1): Script {
    const { king: k } = this; this.faces();
    for (let i = 0; i < times; i++) {
      k.play('boomUp', BOOM[kind]); yield* this.wait(BOOM[kind]);
      k.play('boom', .85); this.tell('boom', k.at); this.jolt(.5); k.seat?.knock(-5); yield* this.wait(.1); this.water.ring(kind, k.at.x, k.at.z, 1.2);
    }
    yield* this.wait(.75); k.play('idle', 1); this.faces();
  }

  /** Some of his groms, each after so long (s). Those that have been beaten do not come again. */
  private summons(name: string, who: readonly (readonly [GromKind | 'lesson', number])[]): void {
    if (this.past.has(name)) return;
    const at = this.far(), { groms } = this; groms.pace(this.round > 1 ? 1 : 0);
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
    // (for the first of them his hand has to get there: the others it is there for as they begin)
    for (let i = n; i > 0; i--) { const comes = i === n ? HAND : 0; king.play('pat', PAT, { count: i }); this.faces(); yield* this.wait(comes); this.tell('pat', king.at); king.seat?.knock(-2); yield* this.wait(PAT - comes); }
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
    // (whoever is over him as he gets his breath back comes down on him yet: on his crown, or beside it, and that is one more than he can bear)
    const over = (): boolean => plumb.on && rider.at.y > k.openAt.y - (Math.hypot(rider.at.x - k.openAt.x, rider.at.z - k.openAt.z) < 2.6 ? 1.6 : .3);
    for (let t = 0, late = .8; !this.struck && (k.openFor > 0 || late > 0 && over()); t += this.dt) {
      k.openFor -= this.dt; if (k.openFor <= 0) { k.openFor = 0; late -= this.dt; }
      if (k.act === 'land' && t >= LINK.land) k.play('winded', seconds - t);
      this.faces(); yield;
    }
    if (this.struck) { this.struck = false; return; }
    k.open = 'no'; seat.release(); k.play('idle', 1); yield* this.wait(.7);
  }

  /** The log he has been knocked about on goes to pieces under him, if the others can spare it, and he makes for another. `calls`: what he does as he gets up on that. */
  private *sinks(calls: () => void): Script {
    const { king: k, stools } = this, seat = k.seat!;
    // (every one of them is still to have two beside it: he may be on the one, and is to have the other to go to)
    const rest = stools.logs.filter(s => s !== seat && stools.up(s)), spare = seat.id > 0 && rest.every(s => stools.beside(s).filter(o => o !== seat).length > 1);
    yield* this.over(.75, t => { if (spare) seat.cracked = t; });
    if (!spare) { seat.release(); calls(); yield* this.wait(.4); k.play('idle', 1); return; }
    // (well away from the rider; and up the picture if he can, where he is seen from the front and hides nobody)
    const away = (s: Stool): number => this.off(s) - (s.home.y > 1 ? 9 : 0), to = stools.beside(seat).filter(s => stools.up(s)).sort((a, b) => away(b) - away(a))[0], from = seat.at.clone();
    stools.break(seat); k.seat = null; k.facing.copy(to.at); k.play('flounder', 1.7, { target: to.at }); this.tell('splash', from);
    // (it is deep enough to be up to his chest in it, and he has the bottom under him)
    let called = false;
    yield* this.over(1.7, (t, s) => { const up = Math.max(0, (t - .72) / .28); if (up > 0 && !called) { called = true; calls(); } k.at.lerpVectors(from, to.at, s); k.at.y = lerp(lerp(from.y, 0, Math.min(1, t * 6)), to.at.y, up * up * (3 - 2 * up)) + 1.6 * Math.sin(Math.PI * up); });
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
    for (const [hit, n, who] of [[4, 2, []], [5, 3, [['grom', 0], ['grom', .7], ['grom', 1.6]]], [6, 4, [['grom', 0], ['urchin', .6], ['grom', 1.3]]]] as const) {
      // (first he sees to himself; then he stands there and lets them have their turn)
      if (hit > 4) { yield* this.sinks(() => this.summons(`groms ${hit}`, who)); this.stools.tires = true; yield* this.outlasts(`groms ${hit}`, EGGS[hit - 5]); }
      for (let miss = 0; this.health > 10 - hit; miss++) {
        if (hit > 4 && miss % 2 === 0) { this.beat = `swell ${hit}`; yield* this.boom('swell', hit - 4); yield* this.wait(.5); }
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
      const n = 4 - this.health; water.flow = FLOW[n]; this.beat = `throne ${n + 1}`; this.struck = false; this.loose = true;
      if (n) this.tasks.push(this.later(1.4, this.boards(n)));
      let next = n ? .7 : .6;
      while (!this.struck) {
        if (this.sheltered) { if (k.act !== 'peek' || k.t >= k.span) { this.peeks = -this.peeks as 1 | -1; k.play('peek', 1.15, { side: this.peeks }); } next = Math.max(next, .5); yield; continue; }
        if (k.act === 'peek') k.play('throne', 1);
        if ((next -= this.dt) > 0) { yield; continue; }
        const from = this.scene.time; yield* this.lobs(n > 1); next = NUTS[n] - (this.scene.time - from);
      }
      this.struck = this.loose = false; yield* this.drops(n + 1);
    }
  }
  /** Under his belly, where he cannot see him. */
  private get sheltered(): boolean { const { at } = this.scene.rider, { rock } = KING; return Math.hypot(at.x - rock.x, at.z - rock.z) < rock.r + .4 && at.y > rock.top - 1.6; }

  /** A coconut for whatever stool he is on: it comes down there, wherever that has got to. `pair`: and on its heels another, for the one he will most likely go to. */
  private *lobs(pair: boolean): Script {
    const his = yield* this.lob(LOB.lift, () => this.his()); if (!his) return;
    if (pair) {
      yield* this.unless(LOB.again - LEAD); const next = this.next(his);
      if (next && !this.sheltered) yield* this.lob(LEAD, () => next);
    }
    yield* this.unless(LOB.after); if (!this.struck) this.king.play('throne', 1);
  }
  /** One of them: up over his head in so long, marked on the way where it is to come down, and let go of. It says for which stool; none, if it has come to nothing. */
  private *lob(lift: number, whose: () => Stool): Script<Stool | null> {
    const { king: k } = this, nut = this.nuts.find(n => n.state === 'off'); if (!nut) return null;
    const hands = (t: number): THREE.Vector3 => nut.at.set(k.at.x, k.at.y + 4.9 * Math.min(1, .45 + t * 1.4), k.at.z + .7);
    k.play('lobUp', lift, { target: this.his().at }); nut.state = 'held'; nut.t = 0; nut.stool = null;
    for (let t = 0; t < lift; t += this.dt) {
      hands(t); if (this.struck) return null;
      if (!nut.stool && t >= lift - LEAD) { if (this.sheltered) { nut.state = 'off'; k.play('throne', 1); return null; } nut.stool = whose(); nut.to.copy(nut.stool.at); nut.t = 0; k.target.copy(nut.to); }
      yield;
    }
    nut.from.copy(hands(lift)); nut.state = 'air'; nut.t = 0; k.play('lob', LOB.after, { target: nut.to }); this.tell('whoosh', nut.from, .5); return nut.stool;
  }
  /** So long, unless what he sits on goes from under him. */
  private *unless(seconds: number): Script { for (let t = 0; t < seconds - 1e-6 && !this.struck; t += this.dt) yield; }
  /** Of those a jump goes to from this stool, the one he will most likely make for: on up the picture, or the way he is off to already. None, if it is the only one he has. */
  private next(his: Stool): Stool | null {
    const { stools, water: { state: { race } }, scene: { rider } } = this, soon = .5, from = stools.ahead(his, soon, race) ?? his.home.x;
    const near = stools.logs.filter(s => { const x = s === his ? null : stools.ahead(s, soon, race); return x !== null && Math.hypot(x - from, s.home.y - his.home.y) < LOB.hop; });
    const far = (s: Stool): number => Math.hypot(s.at.x - rider.at.x - rider.v.x * soon, s.at.z - rider.at.z - rider.v.z * soon) + (s.home.y < his.home.y - 1 ? 0 : 2.5);
    return near.length > 1 ? near.sort((a, b) => far(a) - far(b))[0] : null;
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
    this.groms.scatter(); yield* this.wait(.4); this.foam = FOAM[n - 1]; yield* this.wait(1.1); if (this.health > 1) k.play('throne', 1);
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

  /** Three bounces. The first drives him under, and he comes up again further along the lane; the second sends him back along it. And left alone, he slaps for his tide. */
  private *bellyUp(): Script {
    const { king: k, water } = this;
    for (let n = 1; n <= 3; n++) {
      this.beat = `belly ${n}`; this.struck = false; if (n === 2) yield* this.dives();
      const from = k.at.x, to = n > 2 ? from - this.way * SHOOTS.far : from; let slap: number = SLAPS.first[n - 1];
      for (let t = 0; !this.struck; t += this.dt) {
        if (n > 2) k.at.x = lerp(from, to, out(Math.min(1, underway(t) / SHOOTS.time)));
        this.floats(); if (n < 3 || t > .3) k.open = 'navel';
        slap -= this.dt;
        if (k.act === 'bounced' && k.t >= k.span) k.play('afloat', 1);
        if (k.act === 'afloat' && slap <= 1) k.play('floatUp', 1);
        if (k.act === 'floatUp' && slap <= 0) { k.play('floatBoom', .6); this.tell('boom', k.openAt); this.jolt(.45); water.ring('swell', k.at.x, k.at.z, 1.2); slap = SLAPS.then; }
        if (k.act === 'floatBoom' && k.t >= k.span) k.play('afloat', 1);
        yield;
      }
    }
    this.struck = false;
  }
  /** Down with him, and along under the lane, a boil of bubbles over him all the way; and where that stops he comes up like a cork, belly first. */
  private *dives(): Script {
    const { king: k, water } = this, from = k.at.x, rises = DIVE.time - DIVE.up, at = new THREE.Vector3(); let next = .25, n = 0;
    for (let t = 0; t < rises; t += this.dt) {
      const down = Math.min(1, underway(t) / DIVE.down), on = Math.min(1, t / (rises - .1));
      k.at.x = from + this.way * DIVE.far * on * on * (3 - 2 * on); k.at.y = water.state.level - DIVE.deep * down * down; k.openAt.set(k.at.x, k.at.y + NAVEL, k.at.z);
      if (t >= next) { next += .1; at.set(k.at.x, water.state.level, k.at.z); this.tell('boil', at, .5 + .5 * on); if (n++ % 2) this.tell('splash', at, .16); }
      yield;
    }
    k.play('afloat', 1); this.tell('splash', at.set(k.at.x, water.state.level, k.at.z), .5); water.ring('splash', k.at.x, k.at.z, 1.5);
    yield* this.over(DIVE.up, t => { k.at.y = water.state.level - DIVE.deep * (1 - out(t)) + .5 * Math.sin(Math.PI * t); k.openAt.set(k.at.x, k.at.y + NAVEL, k.at.z); });
  }

  /** What the rider gets at of him. */
  protected hit(rider: EncounterRider, at: THREE.Vector3): void {
    const { king: k, water, stools } = this;
    if (k.open === 'belly') { this.health -= 1; this.wound(at); k.play('spun', 1.35); k.staff = 'wedged'; this.tell('boom', at); water.draw(); for (const s of stools.logs) if (s.solid && s !== this.on) s.knock(2.5); return; }
    if (k.open === 'crown') {
      // (on over his head, the way the rider was going: from the stool he came from to one on the other side)
      const { x, z } = k.at, dx = x - (this.last?.at.x ?? x), dz = z - (this.last?.at.z ?? z), on = 7.6 / (Math.hypot(dx, dz) || 1);
      this.health -= 1; this.sends(rider, THROW.crown, x + dx * on, z + dz * on); this.wound(at); k.play('crowned', 1); return;
    }
    const n = 4 - this.thirds; this.thirds -= 1; if (n === 3) { this.health = 0; this.defeated = true; this.fences(1); }
    this.wound(at, rider.slamming ? 1.4 : 1); k.play('bounced', .9, { count: n }); this.tell('boom', at, 1 + n / 6); this.tell('tideOut', at, n / 3); this.jolt(.5 + n * .15, true);
    this.ebb = n / 3; water.ring('splash', at.x, at.z, 1.7); if (n < 3) water.rise(lerp(KING.sea.race, KING.sea.low, n / 3), 1.1); else water.leave(2.5);
    // Off he goes: the first time from under the rider, who is thrown to the row that runs the same way; then back again, and there he can be had in the same breath.
    if (n === 1) { this.way = this.roll() < .5 ? 1 : -1; this.sends(rider, BOUNCE[0], k.at.x, this.way > 0 ? stools.near : KING.race.far); }
    else if (n === 2) this.sends(rider, BOUNCE[1], k.at.x, k.at.z, _goal.set(k.at.x - this.way * SHOOTS.far, water.goal + NAVEL, k.at.z));
    else this.fling(rider, BOUNCE[2]);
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

  /** The bare band of his crown: it has been in the air all this time. It lands on its rim on a stool where a grom has come to look, runs round it closer and closer,
   * and down over it. */
  private *crowns(at: THREE.Vector3): Script {
    const { scene: { band }, groms } = this, from = at.clone(), land = new THREE.Vector3(); let stool = this.shown(), side = 1;
    /** On that stool, so far from the middle, so far round (from the side it comes down on), and so high over the top. */
    const on = (out: THREE.Vector3, r: number, a: number, y: number): THREE.Vector3 => out.set(stool.at.x + side * Math.cos(a) * r, stool.at.y + y, stool.at.z + Math.sin(a) * r);
    band.state = 'air'; band.at.copy(from); band.lean = 0;
    for (let t = 0; t < BAND.air; t += this.dt) {
      if (t < BAND.aims) { stool = this.shown(); side = stool.at.x > this.scene.rider.at.x ? 1 : -1; } else if (t - this.dt < BAND.aims) groms.heir(stool.id);
      const k = t / BAND.air; band.at.lerpVectors(from, on(land, BAND.wide, 0, BAND.r), k); band.at.y += 4 * BAND.up * k * (1 - k); band.turn += this.dt * 9; band.lean = .5 * Math.sin(t * 3) * (1 - k); yield;
    }
    this.tell('bandDrop', land, .6); let was = 0; band.state = 'rolling';
    for (let t = 0; t < BAND.rolls; t += this.dt) {
      const k = 1 - (1 - t / BAND.rolls) ** 1.7, a = k * BAND.round, r = BAND.wide * (1 - k * k * .97), lies = k ** 5; band.turn -= side * (a - was) * r / BAND.r; was = a;
      on(band.at, r, a, lerp(BAND.r + Math.abs(Math.sin(t * 9)) * .5 * Math.exp(-t * 5), BAND.worn, lies)); band.lean = lerp(.35 * k, Math.PI / 2, lies); yield;
    }
    on(band.at, 0, 0, BAND.worn); band.lean = Math.PI / 2; band.state = 'worn'; this.tell('bandDrop', band.at); groms.crownHeir();
  }
  /** The stool the last picture shows best: not the one the rider is on, but one to one side of him, near enough and not behind him or before him; the more level with him the better,
   * for what is further off is small. */
  private shown(): Stool {
    const { stools, on, scene: { rider: { at } } } = this, cost = (s: Stool): number => { const x = Math.abs(s.at.x - at.x), z = s.at.z - at.z; return Math.abs(x - 5.5) + (x < 3.2 ? 6 : 0) + Math.max(.5 * z, -.35 * z); };
    return stools.logs.filter(s => stools.up(s) && s !== on).sort((a, b) => cost(a) - cost(b))[0] ?? stools.logs[0];
  }
}
