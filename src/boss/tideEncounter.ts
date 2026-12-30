import * as THREE from 'three';
import type { CustomLevelData, Level } from '../level';
import { KING } from '../levels/king-tide';
import type { EncounterRider } from './encounter';
import { HEIR } from './tideGroms';
import { GROMS, HEALTH, type Nut, type Script, TideStage } from './tideStage';
import type { Stool } from './tideStools';
import { ACT, AT, BOUNCES, HANGS, hung, LEAD, NEXT, ROUND, SETS, TURNS_AT } from './tideTimes';
import type { GromKind } from './tideTypes';

// KING TIDE: a vain, lazy big baby of a sea ogre, king of whatever the tide washes up. He thinks the sea comes in because his
// belly tells it to. It does.
//
// One rule from end to end: something comes down on a stool, so be on the one next door, and that throws you.
// Round one, low tide. The sand is a net under it. He stands in it among the stools and drives them in with his staff; it
// sticks, and he is open to a spin in the belly: once after one blow, once after two. Then he loses the staff, and comes down
// on them himself: the stools next door throw whoever is on them over his head, and that is open as long as he is out of breath.
// Round two, the flood. The same over deep water: two leaps, then three, then four, as many as he has slapped his belly; and his
// groms before them.
// Round three, the race. The stools run past in two rows, and he sits on three more, out of reach, and throws coconuts. They
// are spun out from under him, one after the other, and each time he comes down so hard that whoever did it is back where he set out.
// The end. He is on his back in the water, and his own drum lies open. Five bounces on it beat the tide back out, and him with it:
// the first drives him under, and he has to be gone after; the next sends him off along the lane, and is to be had again in the same
// breath, and that drives him under the other way; and so on to the last.
//
// What the rider meets, and what is seen of it, is in tideStage.ts. Here is only what the king does, and when.

type Name = keyof typeof KING.hollows;
/** The hollows in the order he can get from one to the next: always between the stool in the middle and one of those round it. */
const WAY: readonly Name[] = ['N', 'NE', 'SE', 'S', 'SW', 'NW'];
/** Which of them he goes to for whoever is on a stool (by its number). With his staff over his head: never one that he stands in between the lens and that, or a stool next door to it.
 * And to go round with it: any that is near enough, and not between the lens and that. */
const SLAMS: readonly (readonly Name[])[] = [['N'], ['SW'], ['SE'], ['N'], ['N'], ['SW', 'S'], ['SE', 'S']], SWEEPS: readonly (readonly Name[])[] = [['N', 'NE', 'NW'], ['NW', 'SW'], ['NE', 'SE'], ['N'], ['N'], ['SW', 'S'], ['SE', 'S']];
/** The second squeeze in a row and the third take him so much less time: he is getting the hang of it. */
const HANG = .62;

/** His staff: how long it is over his head, and how long it sticks, the first time and the second (s); a little longer each time nobody comes. */
const SLAM = { warn: [1.6, 1.45], open: [3.3, 2.9], more: .4, most: 1.2 } as const;
/** Round with it (once round takes ROUND): how long he draws it back (s). It sets out away from the rider, and so comes all the way round before it gets to him; and goes on so much further, the last
 * time (rad). */
const SWEEP = { warn: 1.1, on: 1.2 };
/** Both hands on his belly: how long they are up, over sand and over water (s). */
const BOOM = { sand: 1.1, swell: 1 };
/** The grom that has seen the rider is off him this long before he sits up (s). And where his toe finds the staff: so far to his right, and in front of him (m). */
const STIRS = .65, TOE = [1.3, 1.15] as const;
/** One slap, one leap: how far apart the slaps are, and how long it takes his hand to get there for the first of them (s). How long he is down, and up, and out of breath at the end of
 * it (s): for the third hit, and then for the fourth, the fifth and the sixth. And for every leap of a chain but the first: how long he lies there before he is down on his haunches again; and how
 * long it is before the next is marked, for until then the stools next door still have to throw. */
const PAT = .45, HAND = .1, LEAPS = { crouch: [1.05, 1.05, .95, .9], fly: [.9, .9, .85, .85], open: [3.4, 3, 2.7, 2.4] } as const, LINK = { land: .26, marks: .15, crouch: .64, fly: .85 };
/** How high he goes (m). What his staff throws the stools next door at, what his landing does in the middle of a chain and at the end of it, and what his crown does, and the rock (m/s). */
const HIGH = 4.5, THROW = { staff: 17, link: 20, last: 26, crown: 20, ledge: 26 };
/** How far his stool goes down under him, and how high over the others' tops his crown is then (m). */
const DOWN = 2.5, BARE = 2;
/** How long he has patience with his groms, in the flood: before the second hit of it, and the third (s). */
const EGGS = [5, 6] as const;
/** Three ways the race runs: how fast (m/s), and how long it is from one coconut to the next, or from one pair of them to the next (s). */
const FLOW = [1.6, 2.3, 2.6] as const, NUTS = [2.95, 2.4, 2.7] as const;
/** How long he lifts one, or two, and looks after them; how long after the first of a pair the second goes (s). They come up from so far beside him, and so high over his seat; and when he has two, he
 * has them so far apart (m). */
const LOB = { lift: .8, after: .55, again: .45, beside: 1.95, high: 5.25, apart: .8 };
/** How long the rock is washed over each time he has dropped on it (s). */
const FOAM = [6.4, 8, 4.6] as const;
/** His belly throws at this: as it goes under, as it goes off along the lane, and for the last time (m/s). And as high the sea still is before that (m). */
const BOUNCE = { under: 22, off: 26, last: 30 }, EBBS = .5;
/** Under he goes: how long it takes him to go down, and to come up, and all of it (s); how deep, and how far along the lane he gets (m). */
const DIVE = { down: .5, up: .3, time: 1.6, deep: 4.6, far: 8 };
/** Off he goes: so far back along it (m), in so long (s), and there he lies. */
const SHOOTS = { far: 7.5, time: 1.05 };
/** How high his belly stands out of the water (m). How long he is left alone before he slaps it for his tide: the first time, once he has come up again, and once he has been sent off; and how
 * often he does then (s). */
const NAVEL = 1.72, SLAPS = { first: 2, up: 3.2, off: 7, then: 3.4 };

/** The band of his crown: how big it is (m), how long it is in the air and how high it goes; when it is settled where it comes down (s); how long it rolls there,
 * how far round, and how far from the middle (s, rad, m); and how high it lies on a grom. */
const BAND = { r: .82, air: 3.6, up: 26, aims: 1.6, rolls: 2.2, round: Math.PI * 3.2, wide: 1.5, worn: .55 };

const { clamp, lerp } = THREE.MathUtils;
const out = (k: number): number => 1 - (1 - k) ** 3;
const smooth = (t: number): number => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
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
    // (asleep, he lies next to the rider, where he is seen past him, with his face the way the rider is, for a heap does not turn round; and later he begins where he strikes from)
    this.hollow = opening ? 'NE' : 'N'; this.peeks = -1; k.facing.copy(this.scene.rider.at);
    if (round === 1) { k.stand(this.place(this.hollow), opening ? -1 : 0, null); k.turns = !opening; k.play(opening ? 'heap' : 'idle'); }
    else if (round === 2) { const s = stools.logs[4]; k.stand(s.at, -.6, s); k.play('idle'); }
    else if (round === 3) { const s = stools.seat!; k.stand(s.at, 0, s); k.facing.set(0, 0, 40); k.play('throne'); }
    else { k.stand(_v.set(0, this.water.state.level, KING.lane.z), Math.PI / 2, null); k.turns = false; k.play('afloat'); this.floats(); }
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
  private landings(): Stool[] {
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
    k.play('heap'); for (let t = 0; t < k.span - STIRS && !comes(); t += this.dt) yield;
    // (the grom has seen him first, and is off; and has got clear of his head by the time that comes up)
    groms.scatter(); yield* this.wait(STIRS); k.turns = true; this.faces(); k.play('wake'); yield* this.wait(k.span);
    k.play('sitUp', .5); yield* this.wait(.5);
    k.play('sitBoom', undefined, { count: 1 }); this.tell('boom', k.at); this.jolt(.5);
    this.water.ring('sand', k.at.x, k.at.z, 1.4, Math.max(2.4, Math.hypot(rider.at.x - k.at.x, rider.at.z - k.at.z) - 1));
    yield* this.wait(k.span);
    k.play('rise'); k.staff = 'hand'; this.arriving = false; yield* this.wait(k.span);
    k.play('idle'); lens.opening = 1;
  }

  // ---- round one: low tide -------------------------------------------------------------------------------------------

  private *lowTide(): Script {
    const { king: k } = this;
    for (let miss = 0; this.health > HEALTH[0] - 1; miss++) {
      this.beat = 'slam 1'; yield* this.offSand();
      // (the first is a look at it, from where he stands: at a stool next door, and of those the one nearest to the lens; and whoever is where he is, is thrown for the first time)
      const free = this.once('slam 1'); if (!free || this.his().home.y < k.at.z) yield* this.goes(this.his());
      const his = this.his(), beside = free ? this.within().filter(s => s !== his).sort((a, b) => b.home.y - a.home.y) : [];
      yield* this.slam(beside[0] ?? his, 0, miss);
    }
    yield* this.reels();
    this.beat = 'temper'; this.summons('groms 1', [['grom', .9], ['grom', 1.7], ['grom', 2.5]]); yield* this.boom('sand');
    yield* this.outlasts('groms 1', 8.5);
    for (let miss = 0; this.health > HEALTH[0] - 2; miss++) {
      this.beat = 'sweep'; yield* this.offSand(); yield* this.goes(this.his(), true);
      // (once round, for whoever does not know it yet; and when he is on his feet again there and back)
      if (this.once('sweep')) { yield* this.swings(); yield* this.wait(.2); yield* this.mercy(); yield* this.offSand(); yield* this.goes(this.his()); }
      this.beat = 'sweep back'; yield* this.swings(true); yield* this.wait(.3);
      // Two blows, one on the heels of the other: thrown by the first, he comes down knowing where the second will be. (That one goes to where he is by then, or as near to it as the staff reaches.)
      this.beat = 'slam 2'; yield* this.goes(this.his()); yield* this.slam(this.his(), 1, miss, true);
      yield* this.slam(this.within().sort((a, b) => this.off(a) - this.off(b))[0] ?? this.his(), 1, miss);
    }
    // The staff is in to stay. He leaves it there and lets his groms have their turn. (Nothing of him is open, and so he does nothing that would look like it: no more tugging.) Then he goes back to it.
    const stuck = k.target.clone(); this.summons('groms 2', [['grom', .3], ['lesson', 1]]); yield* this.reels(); yield* this.outlasts('groms 2', 10);
    this.beat = 'toe'; k.facing.copy(stuck); for (let t = 0; t < 1 && k.off(stuck) > .12; t += this.dt) yield;
    k.turns = false; k.play('giveUp', undefined, { target: stuck }); k.staff = 'left'; yield* this.wait(AT.toe); this.tell('toe', _v.set(k.at.x - Math.cos(k.yaw) * TOE[0] + Math.sin(k.yaw) * TOE[1], k.at.y, k.at.z + Math.sin(k.yaw) * TOE[0] + Math.cos(k.yaw) * TOE[1]), .7); yield* this.wait(k.span - AT.toe); k.turns = true;
    for (let miss = 0; this.health > HEALTH[1]; miss++) {
      this.beat = 'leap 3'; yield* this.offSand();
      const free = this.once('leap 3');
      yield* this.leaps(1, 0, miss, () => { const his = this.his(), by = this.stools.beside(his).filter(s => this.stools.up(s)).sort((a, b) => a.home.y - b.home.y); return free && by.length ? by[0] : his; });
    }
  }

  /** Whether this is the first time. */
  private once(what: string): boolean { if (this.past.has(what)) return false; this.past.add(what); return true; }
  /** The stools his staff comes down on from where he stands. */
  private within(): Stool[] { const { king: k, stools } = this; return stools.logs.filter(s => stools.up(s) && Math.hypot(s.home.x - k.at.x, s.home.y - k.at.z) < 4.8); }
  /** A place between three stools, in the sand. */
  private place(n: Name): THREE.Vector3 { const [x, z] = this.stools.hollow(n); return new THREE.Vector3(x, 0, z); }

  /** Nobody stays on the sand for long: he is sent back up. (Twice; after that he is aimed at all the same.) */
  private *offSand(): Script { for (let n = 0; n < 2 && this.sandFor > 1.2; n++) yield* this.boom('sand'); }

  /** From hollow to hollow to one of those next to a stool. `sweeps`: to go round with his staff there; then not to the one he is in, if there is another. */
  private *goes(to: Stool, sweeps = false): Script {
    const good = (sweeps ? SWEEPS : SLAMS)[to.id] ?? WAY; if (good.includes(this.hollow) && !(sweeps && good.length > 1)) return;
    const at = WAY.indexOf(this.hollow), n = WAY.length;
    let best = n, way = 1, goal = good[0];
    for (const name of good) for (const d of [1, -1]) { const steps = ((WAY.indexOf(name) - at) * d + n) % n; if (steps && (steps < best || steps === best && this.roll() < .5)) { best = steps; way = d; goal = name; } }
    for (let i = 0; this.hollow !== goal; i++) yield* this.squeezes(WAY[(WAY.indexOf(this.hollow) + way + n) % n], i ? HANG : 1);
  }

  /** Between two stools that stand closer together than he is wide: up to them, stuck, and through with a pop. */
  private *squeezes(to: Name, pace = 1): Script {
    const { king: k } = this, from = k.at.clone(), goal = this.place(to), by = this.stools.logs.filter(s => Math.hypot(s.home.x - (from.x + goal.x) / 2, s.home.y - (from.z + goal.z) / 2) < 4.3);
    this.hollow = to; k.facing.copy(goal).addScaledVector(_v.subVectors(goal, from), 2); k.play('squeeze', ACT.squeeze.span * pace, { target: goal });
    let popped = false;
    yield* this.over(k.span, t => {
      const s = t < .34 ? .42 * smooth(t / .34) : t < .68 ? .42 + .1 * (t - .34) / .34 : lerp(.52, 1, out((t - .68) / .32));
      k.at.lerpVectors(from, goal, s);
      if (!popped && t >= .68) { popped = true; this.tell('squeezePop', k.at); for (const o of by) o.knock(3.5); }
    });
    k.play('idle');
  }
  /** He keeps his eyes on him. */
  private faces(): void { this.king.facing.copy(this.scene.rider.at); }

  /** The staff over his head, and down on a stool, and those next door throw whoever is on them. Then it is stuck; or `again`: it is not, and goes up at once for the next. */
  private *slam(stool: Stool, k: 0 | 1, miss: number, again = false): Script {
    const { king, water } = this, warn = SLAM.warn[k], open = SLAM.open[k] + Math.min(SLAM.most, SLAM.more * miss);
    if (this.downed) king.play('idle'); yield* this.mercy();
    this.struck = false; king.turns = true; king.facing.copy(stool.at); king.play('slamUp', warn, { target: stool.at });
    this.threat = { stool, t: 0, span: warn, throws: true }; yield* this.wait(warn); this.threat = null;
    king.turns = false; king.play('slam', undefined, { target: stool.at });
    this.fallsOn(stool); this.groms.crush(stool.id); stool.drive(KING.stool.out - .06, 15); this.lands(stool, THROW.staff);
    this.tell('slam', stool.at); this.jolt(.55); water.ring('splash', stool.at.x, stool.at.z, stool.r);
    if (again) { yield* this.wait(king.span); stool.release(); return; }
    this.tell('wedge', stool.at); king.staff = 'wedged'; king.staffHead.copy(stool.at); this.tasks.push(this.sticks(stool)); yield* this.wait(king.span);
    king.play('wedged', open); king.open = 'belly'; king.openFor = open;
    for (; king.openFor > 0 && !this.struck; king.openFor -= this.dt) { king.openAt.set(king.at.x + Math.sin(king.yaw) * .9, king.at.y + 2.7, king.at.z + Math.cos(king.yaw) * .9); yield; }
    if (this.struck) { this.struck = false; if (k === 0) this.tasks.push(this.later(AT.cork, this.frees(stool))); return; }
    king.open = 'no'; king.play('freed'); yield* this.wait(AT.out); yield* this.frees(stool); yield* this.wait(king.span - AT.out); king.turns = true; king.play('idle'); this.faces();
  }
  /** As long as it is stuck in that one, and for the first of the way when the sea takes it, it goes wherever that one goes. */
  private *sticks(stool: Stool): Script { const { king: k } = this; for (let t = 0; k.staff === 'wedged' || k.staff === 'left' || k.staff === 'gone' && (t += this.dt) < .5;) { k.staffHead.copy(stool.at); yield; } }
  /** Out with it, and the log comes up after it like a cork. */
  private *frees(stool: Stool): Script { this.king.staff = 'hand'; stool.release(); this.tell('squeezePop', stool.at, .7); }

  /** Spun in the belly: round with it, until he knows again where he is. */
  private *reels(): Script { while (this.king.act === 'spun' && this.king.t < this.king.span) yield; this.king.turns = true; this.king.play('idle'); this.faces(); }

  /** The staff round over the stools. `back`: and then the other way again. He who is to jump it sees it go, and sees it come. */
  private *swings(back = false): Script {
    const { king: k, scene: { rider } } = this, rate = Math.PI * 2 / ROUND, from = Math.atan2(rider.at.x - k.at.x, rider.at.z - k.at.z) + SETS, end = from - Math.PI * 2 - SETS - (back ? TURNS_AT : SWEEP.on);
    k.facing.copy(rider.at); k.swing = from; k.play('sweepUp', SWEEP.warn, { side: -1 }); const w = this.sweep = { was: from, met: false }; yield* this.wait(SWEEP.warn);
    k.turns = false; k.play('sweep', (from - end) / rate, { side: -1 }); this.tell('whoosh', k.at);
    for (let t = 0; t < k.span; t += this.dt) { k.swing = from - rate * t; yield; }
    if (back) {
      for (let t = 0; t < HANGS; t += this.dt) { k.swing = end - hung(t / HANGS); yield; }
      w.met = false; k.play('sweep', (TURNS_AT + SWEEP.on) / rate, { side: 1 }); this.tell('whoosh', k.at);
      for (let t = 0; t < k.span; t += this.dt) { k.swing = end + rate * t; yield; }
    }
    this.sweep = null; k.turns = true; k.play('idle'); this.faces();
  }

  /** Both hands on his belly, and it runs out from him: over sand or water, and over every stool on its way. `times`: and up with them again as it sets out, for the next. */
  private *boom(kind: 'sand' | 'swell', times = 1): Script {
    const { king: k } = this; this.faces();
    for (let i = 0; i < times; i++) {
      k.play('boomUp', BOOM[kind]); yield* this.wait(BOOM[kind]);
      k.play('boom'); this.tell('boom', k.at); this.jolt(.5); k.seat?.knock(-5); yield* this.wait(.1); this.water.ring(kind, k.at.x, k.at.z, 1.2);
    }
    yield* this.wait(k.span - .1); k.play('idle'); this.faces();
  }

  /** Some of his groms, each after so long (s), and never more than there may be with those that are still about. Those that have been beaten do not come again. */
  private summons(name: string, who: readonly (readonly [GromKind | 'lesson', number])[]): void {
    if (this.past.has(name)) return;
    const at = this.landings(), { groms } = this; groms.pace(this.round > 1 ? 1 : 0); let room = GROMS - groms.alive;
    for (const [i, [kind, delay]] of who.entries()) {
      if ((room -= kind === 'lesson' ? 2 : 1) < 0) break; // (a lesson takes two)
      const s = at[i % Math.max(1, Math.min(3, at.length))] ?? this.stools.logs[0];
      if (kind !== 'lesson') groms.send(kind, s.id, delay); else if (!this.past.has('lesson')) this.tasks.push(this.later(delay, this.teaches())); else groms.send('urchin', s.id, delay);
    }
  }
  /** The time it takes to be rid of them, or as long as he waits for that. */
  private *outlasts(name: string, patience: number): Script {
    if (this.past.has(name)) return;
    this.beat = name;
    for (let t = 0; t < patience && this.groms.alive > 0; t += this.dt) { if (this.round === 1 && this.sandFor > 1.2) yield* this.boom('sand'); if (this.king.turns) this.faces(); yield; }
    this.tasks.push(this.beaten(name));
  }
  /** Whoever is rid of them, sooner or later, is rid of them for good. */
  private *beaten(name: string): Script { while (this.groms.alive > 0) yield; this.past.add(name); }
  /** (It has been learned once it has been seen: whoever dies before that is shown it again.) */
  private *teaches(): Script {
    const at = this.landings(), pupil = this.groms.lesson((at[1] ?? at[0] ?? this.stools.logs[0]).id);
    while (pupil?.role === 'pupil' && pupil.act !== 'yelp') yield; if (pupil?.act === 'yelp') this.past.add('lesson');
  }

  // ---- he comes down on them himself ---------------------------------------------------------------------------------

  /** As many slaps as there are leaps to come; then those, one on the heels of the other; and after the last he is out of breath. */
  private *leaps(n: number, k: 0 | 1 | 2 | 3, miss: number, pick: () => Stool = () => this.his()): Script {
    const { king, stools, water } = this; this.struck = false; this.faces();
    // (for the first of them his hand has to get there: the others it is there for as they begin. One is as long after the other all the same: they are to be counted)
    for (let i = n; i > 0; i--) { const comes = i === n ? HAND : 0; king.play('pat', comes + PAT, { count: i }); this.faces(); yield* this.wait(comes); this.tell('pat', king.at); king.seat?.knock(-2); yield* this.wait(PAT); }
    yield* this.mercy(); for (let t = 0; t < 1.5 && stools.beside(pick()).filter(s => s.under < .3 && s !== king.seat).length < 2; t += this.dt) yield; // (never without somewhere to go)
    for (let i = 0; i < n; i++) {
      if (i) yield* this.wait(LINK.marks);
      const stool = pick(), last = i === n - 1, down = i ? LINK.crouch : LEAPS.crouch[k], up = i ? LINK.fly : LEAPS.fly[k], lies = i ? LINK.land - LINK.marks : 0;
      this.threat = { stool, t: 0, span: lies + down + up, throws: true }; king.facing.copy(stool.at); yield* this.wait(lies);
      king.play('crouch', down, { target: stool.at }); yield* this.wait(down);
      const from = king.at.clone(); king.seat?.release(); king.seat?.knock(-6); king.seat = null; king.turns = false;
      king.play('leap', up, { target: stool.at }); this.tell('whoosh', from, .8);
      yield* this.over(up, t => { king.at.lerpVectors(from, stool.at, t); king.at.y += 4 * HIGH * t * (1 - t); });
      this.threat = null; king.seat = stool; king.turns = true; king.play('land', LINK.land, { count: n - 1 - i });
      this.fallsOn(stool, true); this.groms.crush(stool.id); stool.drive(last ? DOWN : DOWN - .6, 15); this.lands(stool, last ? THROW.last : THROW.link);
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
    k.open = 'no'; seat.release(); k.play('idle'); yield* this.wait(.7);
  }

  /** The log he has been knocked about on goes to pieces under him, if the others can spare it, and he makes for another. `calls`: what he does as he gets up on that. */
  private *sinks(calls: () => void): Script {
    const { king: k, stools } = this, seat = k.seat!;
    // (every one of them is still to have two beside it: he may be on the one, and is to have the other to go to)
    const rest = stools.logs.filter(s => s !== seat && stools.up(s)), spare = seat.id > 0 && rest.every(s => stools.beside(s).filter(o => o !== seat).length > 1);
    yield* this.over(.75, t => { if (spare) seat.cracked = t; });
    if (!spare) { seat.release(); calls(); yield* this.wait(.4); k.play('idle'); return; }
    // (well away from the rider; and up the picture if he can, where he is seen from the front and hides nobody)
    const away = (s: Stool): number => this.off(s) - (s.home.y > 1 ? 9 : 0), to = stools.beside(seat).filter(s => stools.up(s)).sort((a, b) => away(b) - away(a))[0], from = seat.at.clone();
    stools.break(seat); k.seat = null; k.facing.copy(to.at); k.play('flounder', undefined, { target: to.at }); this.tell('splash', from);
    // Up to his chest in it, with the bottom under him, as far as the bark of the next; out of the water beside that, and only then across on to it.
    let called = false; const rim = 1 - 4 / Math.hypot(to.at.x - from.x, to.at.z - from.z);
    yield* this.over(k.span, t => {
      const up = clamp((t - .72) / .28, 0, 1); if (up > 0 && !called) { called = true; calls(); }
      k.at.lerpVectors(from, to.at, t < .74 ? rim * smooth(t / .72) : lerp(rim, 1, smooth((t - .74) / .24)));
      k.at.y = lerp(lerp(from.y, 0, Math.min(1, t * 6)), to.at.y, smooth((t - .66) / .2)) + 1.4 * Math.sin(Math.PI * up);
    });
    k.seat = to; to.knock(-7); this.tell('splash', to.at, .7); k.play('idle'); this.faces();
  }
  private off(s: Stool): number { const { at } = this.scene.rider; return Math.hypot(s.at.x - at.x, s.at.z - at.z); }

  // ---- the sea comes in ----------------------------------------------------------------------------------------------

  /** On his backside in the sand: three slaps, and at each the sea is a step higher. */
  private *comesIn(): Script {
    const { king: k, water, groms, stools } = this, seat = k.seat!;
    this.reached(2); this.beat = 'turn 2'; yield* this.wait(.5);
    groms.scatter(); this.calls = true; seat.drive(KING.stool.out - .05, 0); k.play('sit'); this.tell('land', k.at, .5);
    const x = this.scene.rider.at.x > 0 ? -2.2 : 2.2; groms.late(x, 9.4); yield* this.wait(k.span);
    for (const [i, [level, up, after]] of ([[-.16, .6, .5], [.8, .58, .45], [KING.sea.flood, .5, .45]] as const).entries()) {
      k.play('sitUp', up, { count: i }); yield* this.wait(up);
      k.play('sitBoom', undefined, { count: i + 1 }); this.tell('boom', k.at); this.tell('tideIn', k.at, (i + 1) / 3); this.jolt(.55);
      water.rise(level, 1.15); if (i === 1) { water.come(1.5); water.fins = 1; this.tasks.push(this.later(1.1, this.gulps())); } if (i === 2) { for (const s of stools.logs) s.release(); k.staff = 'gone'; }
      yield* this.wait(after);
    }
    yield* this.wait(.35); this.fences(); this.calls = false; k.play('idle'); this.faces(); yield* this.wait(.3);
  }
  private *gulps(): Script { this.groms.gulp(); }

  // ---- round two: the flood ------------------------------------------------------------------------------------------

  private *flood(): Script {
    for (const [hit, n, who] of [[4, 2, []], [5, 3, [['grom', 0], ['grom', .7], ['grom', 1.6]]], [6, 4, [['grom', 0], ['urchin', .6], ['grom', 1.3]]]] as const) {
      // (first he sees to himself; then he stands there and lets them have their turn)
      if (hit > 4) { yield* this.sinks(() => this.summons(`groms ${hit}`, who)); this.stools.tires = true; yield* this.outlasts(`groms ${hit}`, EGGS[hit - 5]); }
      for (let miss = 0; this.health > HEALTH[1] + 3 - hit; miss++) {
        if (hit > 4 && miss % 2 === 0) { this.beat = `swell ${hit}`; yield* this.boom('swell', hit - 4); yield* this.wait(.5); }
        this.beat = `leap ${hit}`; yield* this.leaps(n, hit - 3 as 1 | 2 | 3, miss);
      }
    }
  }

  /** He cannot swim. Out of the water like a cork, on to his throne, and there he drums until it is as high as it goes, and runs. */
  private *runs(): Script {
    const { king: k, water, stools, groms } = this, seat = k.seat!;
    // (the surf stays on the rock until the stools run: nobody walks over to him while they still lie there)
    this.reached(3); this.fences(); this.beat = 'turn 3'; this.surf = true; stools.tires = false; groms.scatter();
    yield* this.over(.75, t => { seat.cracked = t; });
    const from = seat.at.clone(), throne = stools.seat!;
    stools.break(seat); k.seat = null; k.facing.copy(throne.at); k.play('flounder', .8, { target: from }); this.tell('splash', from);
    yield* this.over(.8, t => { k.at.copy(from).y = lerp(from.y, 0, Math.min(1, t * 4)); });
    from.copy(k.at); k.play('leap', 1.1, { target: throne.at }); this.tell('splash', from, .8);
    yield* this.over(1.1, t => { k.at.lerpVectors(from, throne.at, t); k.at.y += 4 * 4.5 * t * (1 - t); });
    k.seat = throne; k.facing.set(0, 0, 40); this.tell('land', throne.at); this.jolt(.5); k.play('sit', .4); this.calls = true;
    stools.regroup(this.his()); yield* this.wait(.4);
    for (const [i, level] of [2.2, 2.6, KING.sea.race].entries()) {
      k.play('sitUp', .48, { count: i }); yield* this.wait(k.span);
      k.play('sitBoom', .42, { count: i + 1 }); this.tell('boom', k.at); this.tell('tideIn', k.at, (i + 1) / 3); this.jolt(.55); water.rise(level, 1); if (i === 2) water.flow = FLOW[0];
      yield* this.wait(k.span);
    }
    this.calls = this.surf = false; k.play('throne');
  }

  // ---- round three: the race -----------------------------------------------------------------------------------------

  private *race(): Script {
    const { king: k, water } = this;
    while (this.health > BOUNCES) {
      const n = HEALTH[2] - this.health; water.flow = FLOW[n]; this.beat = `throne ${n + 1}`; this.struck = false; this.loose = true;
      if (n) this.tasks.push(this.later(1.4, this.boards(n)));
      let next = n ? .7 : .6;
      while (!this.struck) {
        if (this.sheltered) { if (k.act !== 'peek' || k.t >= k.span) { this.peeks = -this.peeks as 1 | -1; k.play('peek', undefined, { side: this.peeks }); } next = Math.max(next, .5); yield; continue; }
        if (k.act === 'peek') k.play('throne');
        if ((next -= this.dt) > 0) { yield; continue; }
        const from = this.scene.time; yield* this.lobs(n > 1); next = NUTS[n] - (this.scene.time - from);
      }
      this.struck = this.loose = false; yield* this.drops(n + 1);
    }
  }
  /** Under his belly, where he cannot see him. */
  private get sheltered(): boolean { const { at } = this.scene.rider, { rock } = KING; return Math.hypot(at.x - rock.x, at.z - rock.z) < rock.r + .4 && at.y > rock.top - 1.6; }

  /** A coconut for whatever stool he is on: it comes down there, wherever that has got to. `pair`: one in each hand, and the second for the stool he will most likely go to. Both are marked at
   * once, so that he knows of the one as he leaves for the other; and it is a moment later that it comes. */
  private *lobs(pair: boolean): Script {
    const { king: k } = this, up = this.nuts.filter(n => n.state === 'off').slice(0, pair ? 2 : 1); let marked = false;
    k.play('lobUp', LOB.lift, { target: this.his().at, count: up.length }); for (const n of up) { n.state = 'held'; n.t = 0; n.stool = null; }
    /** Out from beside him, and in an arc up over his head. (He is right-handed: that one is the first.) */
    const raises = (n: Nut, t: number): void => {
      const e = smooth(t / (.62 * LOB.lift)) * Math.PI / 2, side = n === up[0] ? -1 : 1, apart = up.length > 1 ? LOB.apart : 0;
      n.at.set(k.at.x + side * (LOB.beside * Math.cos(e) + apart * Math.sin(e)), k.at.y + .6 + (LOB.high - .6) * Math.sin(e), k.at.z + 1.5 - .45 * Math.sin(e));
    };
    /** It is for this one, and comes so much later than the first (s). */
    const goes = (n: Nut, stool: Stool, later: number): void => { n.stool = stool; n.to.copy(stool.at); n.t = -later; };
    for (let t = 0; t < LOB.lift; t += this.dt) {
      for (const n of up) raises(n, t); if (this.struck) return;
      if (!marked && t >= LOB.lift - LEAD) {
        // (nobody to throw it at: over his shoulder with it, into the sea behind the rock)
        if (this.sheltered) { for (const n of up) { n.from.copy(n.at); n.to.set(k.at.x + 5 * Math.sign(n.at.x - k.at.x || 1), this.water.state.level, KING.rock.z - 8); n.state = 'air'; n.t = 0; } k.play('throne'); return; }
        marked = true; const his = this.his(); goes(up[0], his, 0); if (up[1]) goes(up[1], this.next(his) ?? his, LOB.again); k.target.copy(his.at);
      }
      yield;
    }
    for (const n of up) {
      if (n !== up[0]) for (let t = 0; t < LOB.again; t += this.dt) { raises(n, LOB.lift); if (this.struck) return; yield; }
      n.from.copy(n.at); n.state = 'air'; n.t = 0; k.play('lob', undefined, { target: n.to, side: n === up[0] ? -1 : 1, count: up.length - 1 - up.indexOf(n) }); this.tell('whoosh', n.from, .5);
    }
    yield* this.unless(LOB.after); if (!this.struck) k.play('throne');
  }
  /** So long, unless what he sits on goes from under him. */
  private *unless(seconds: number): Script { for (let t = 0; t < seconds - 1e-6 && !this.struck; t += this.dt) yield; }
  /** Of those a jump goes to from this stool, the one he will most likely make for: on up the picture, or the way he is off to already. None, if it is the only one he has. */
  private next(his: Stool): Stool | null {
    const { stools, water: { state: { race } }, scene: { rider } } = this, soon = .5, from = stools.ahead(his, soon, race) ?? his.home.x;
    const near = stools.logs.filter(s => { const x = s === his ? null : stools.ahead(s, soon, race); return x !== null && Math.hypot(x - from, s.home.y - his.home.y) < NEXT; });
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
    const { king: k, stools, scene: { rider } } = this, { rock, throne } = KING, was = stools.dropped, log = stools.lowest!; this.past.add(`log ${n}`);
    log.spun(rider.at.x > rock.x + .2 ? -1 : rider.at.x < rock.x - .2 ? 1 : this.roll() < .5 ? 1 : -1); this.tell('spunOut', log.at); this.stop(.07); this.jolt(.35);
    for (const nut of this.nuts) if (nut.state === 'held') { nut.state = 'off'; nut.stool = null; }
    k.play('dropped', undefined, { count: n }); const last = !stools.seat; if (last) k.seat = null; const top = k.at.y; yield* this.wait(AT.falls);
    yield* this.over(k.span - AT.falls, t => { stools.dropped = was + throne.tall * t * t; if (last) k.at.y = top - throne.tall * t * t; });
    this.health -= 1; k.play('thud', undefined, { count: n }); this.wound(k.at); this.struck = false; this.tell('thud', k.at); this.jolt(.7);
    this.lands(null, THROW.ledge); for (const s of stools.logs) s.knock(s.row === 'far' ? 5 : 3); this.water.ring('splash', rock.x, rock.z + rock.r, 1);
    if (last) this.tasks.push(this.shoves());
    this.groms.scatter(); yield* this.wait(.4); this.foam = FOAM[n - 1]; yield* this.wait(1.1); if (this.health > BOUNCES) k.play('throne');
  }

  /** The last time it goes through the water too, and pushes the near row off, while the rider is still over it: there will be room for him to lie in. */
  private *shoves(): Script { const { stools } = this, a = stools.near; stools.nearTo = KING.lane.near; yield* this.over(.9, (_, s) => { stools.near = lerp(a, stools.nearTo, s); }); }

  // ---- the end -------------------------------------------------------------------------------------------------------

  /** On his face into the race, and up again on his back: stuck. */
  private *topples(): Script {
    const { king: k, water } = this, from = k.at.clone(), to = new THREE.Vector3(0, 0, KING.lane.z);
    this.reached(4); this.beat = 'topple'; this.groms.ride(false); this.groms.scatter(); water.flow = FLOW[0];
    yield* this.wait(.3); k.turns = false; k.play('topple', undefined, { target: to.setY(water.state.level) });
    yield* this.over(k.span, t => { k.at.lerpVectors(from, to, t); k.at.y += 4 * 3.6 * t * (1 - t); });
    this.tell('splash', to, 1.5); this.jolt(.8); water.ring('splash', to.x, to.z, 1.5);
    yield* this.over(.45, t => { k.at.y = water.state.level - 4.5 * t; });
    // (it splashes as he comes up through it: by the time his belly can be had there is nothing over that any more)
    k.yaw = Math.PI / 2; k.play('afloat'); this.tell('splash', _v.set(k.at.x, water.state.level, k.at.z), .5); yield* this.over(.7, t => { k.at.y = water.state.level - 4.5 * (1 - out(t)); });
  }
  /** He lies in the water, and his navel is as high over it as it is. */
  private floats(): void { const k = this.king; k.at.y = this.water.state.level; k.openAt.set(k.at.x, k.at.y + NAVEL, k.at.z); }

  /** Five bounces. The first drives him under, and he comes up again further along the lane; the second sends him back along it, belly up, and can be had again in the same breath: and that one drives
   * him under the other way. And left alone, he slaps for his tide. */
  private *bellyUp(): Script {
    const { king: k, water } = this;
    for (let n = 1; n <= BOUNCES; n++) {
      const under = n % 2 === 0, off = n > 1 && !under; this.beat = `belly ${n}`; this.struck = false; if (under) yield* this.dives();
      const from = k.at.x, to = off ? from - this.way * SHOOTS.far : from; let slap = under ? SLAPS.up : off ? SLAPS.off : SLAPS.first;
      for (let t = 0; !this.struck; t += this.dt) {
        if (off) k.at.x = lerp(from, to, out(Math.min(1, underway(t) / SHOOTS.time)));
        this.floats(); if (!off || t > .3) k.open = 'navel';
        slap -= this.dt;
        if (k.act === 'bounced' && k.t >= k.span) k.play('afloat');
        if (k.act === 'afloat' && slap <= ACT.floatUp.span) k.play('floatUp');
        if (k.act === 'floatUp' && slap <= 0) { k.play('floatBoom'); this.tell('boom', k.openAt); this.jolt(.45); water.ring('swell', k.at.x, k.at.z, 1.2); slap = SLAPS.then; }
        if (k.act === 'floatBoom' && k.t >= k.span) k.play('afloat');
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
    k.play('afloat'); this.tell('splash', at.set(k.at.x, water.state.level, k.at.z), .5); water.ring('splash', k.at.x, k.at.z, 1.5);
    yield* this.over(DIVE.up, t => { k.at.y = water.state.level - DIVE.deep * (1 - out(t)) + .5 * Math.sin(Math.PI * t); k.openAt.set(k.at.x, k.at.y + NAVEL, k.at.z); });
  }

  /** What the rider gets at of him. */
  protected hit(rider: EncounterRider, at: THREE.Vector3): void {
    const { king: k, water, stools } = this;
    if (k.open === 'belly') { this.health -= 1; this.wound(at); k.play('spun'); k.staff = 'wedged'; this.tell('boom', at); water.draw(); for (const s of stools.logs) if (s.solid && s !== this.on) s.knock(2.5); return; }
    if (k.open === 'crown') {
      // (on over his head, the way the rider was going: from the stool he came from to one on the other side)
      const { x, z } = k.at, dx = x - (this.last?.at.x ?? x), dz = z - (this.last?.at.z ?? z), on = 7.6 / (Math.hypot(dx, dz) || 1);
      this.health -= 1; this.sends(rider, THROW.crown, x + dx * on, z + dz * on); this.wound(at); k.play('crowned'); return;
    }
    const n = BOUNCES + 1 - this.health, last = n === BOUNCES; this.health -= 1; if (last) { this.defeated = true; this.fences(1); }
    this.wound(at, rider.slamming ? 1.4 : 1); k.play('bounced', undefined, { count: n }); this.tell('boom', at, 1 + n / 10); this.tell('tideOut', at, n / BOUNCES); this.jolt(.55 + n * .09, true);
    this.ebb = n / BOUNCES; water.ring('splash', at.x, at.z, 1.7); if (last) water.leave(2.5); else water.rise(lerp(KING.sea.race, EBBS, n / (BOUNCES - 1)), 1.1);
    // Off he goes. Either from under the rider, who is thrown to the row that runs the same way (and the second time it is the other way); or back again, and there he can be had in the same breath.
    if (last) this.fling(rider, BOUNCE.last);
    else if (n % 2) { this.way = n > 1 ? -this.way as 1 | -1 : this.roll() < .5 ? 1 : -1; this.sends(rider, BOUNCE.under, k.at.x, this.way > 0 ? stools.near : KING.race.far); }
    else this.sends(rider, BOUNCE.off, k.at.x, k.at.z, _goal.set(k.at.x - this.way * SHOOTS.far, water.goal + NAVEL, k.at.z));
  }

  /** The tide goes out, and takes him with it. What he leaves behind has already found somebody. */
  private *goesOut(): Script {
    const { king: k, scene: { band, rider } } = this, bank = _bank.set(...KING.bank), from = k.at.clone(); this.beat = 'ebb';
    // Out round the rock on the first of it, on his back, and still at it. (He is clear of the bar before it is dry.)
    this.tasks.push(this.crowns(new THREE.Vector3(k.at.x - 2.6, k.at.y + 1.05, k.at.z - .2)), this.strands(), this.looksOut());
    yield* this.wait(.3); k.play('swept', undefined, { target: bank });
    yield* this.over(k.span, t => {
      const u = underway(t), s = Math.min(1, u * (2 - u)), a = 1 - s; k.at.set(a * a * from.x + 2 * a * s * 13 + s * s * bank.x, 0, a * a * from.z - 2 * a * s * 9 + s * s * bank.z);
      // (over the far row, not through it)
      k.at.y = Math.max(this.water.state.level, lerp(from.y, bank.y, s)) + 4.6 * Math.sin(Math.PI * clamp((from.z - k.at.z) / 9.6, 0, 1) ** .7);
    });
    k.at.copy(bank); k.facing.copy(rider.at); k.turns = true; k.play('marooned'); yield* this.wait(1); this.tell('boom', k.at, .15);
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
