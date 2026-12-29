import * as THREE from 'three';
import { hollow, KING, STOOL_NAMES } from '../levels/king-tide';
import { DIZZY, HEIR, HOP_GATHER, TAKES, WAYS } from './tideGromMoves';
import { ACT, acts, AT, BOUNCES, FLIGHT, LEAD, NEXT, REACH, ROUND } from './tideTimes';
import type { GromAct, GromKind, GromState, KingAct, KingState, NutState, StoolState, TideEventKind, TideMark, TideScene, WaveState } from './tideTypes';

// MADE-UP FIGHTS for the review page: a TideScene as the encounter would write it, for any act of his or of the groms', for whatever becomes of
// a log or a coconut, and for any row of them one after the other; with no rider, no rules and no level behind it. An act that follows on another
// begins with that one, so that whatever swings is already swinging; and the king goes where such an act takes him.
//
// How long an act takes is not said here: he is seen in it for as long as he is in the fight (tideTimes.ts). Only where he waits for something
// is he looked at for longer.

type P3 = readonly [number, number, number];
/** What to look at. Everything but `part` has a sensible value of its own. */
export interface ReviewShot {
  /** king, grom, props, sea, marks, fx; several with commas; or all. */
  part: string;
  act?: string;
  /** And after it these, each as soon as the one before is over. */
  then?: readonly string[];
  /** Seconds into the act, and how long it is to take. */
  t?: number; span?: number;
  /** Which of its kind: coconuts, leaps to come, logs that are gone, bounces. */
  count?: number; side?: 1 | -1;
  /** Which way he faces (degrees). */
  yaw?: number;
  round?: number;
  crown?: number;
  /** Of the groms only this one. */
  only?: GromKind;
  /** False: begin with the act itself, from a standstill. */
  lead?: boolean;
  /** A place, or a stool by its name. */
  at?: P3; from?: P3 | string; target?: P3 | string; rider?: P3 | string;
}

/** An act of his in a row: all of it, or so much of it (s). */
type Bit = KingAct | readonly [KingAct, number];
interface KingSheet {
  round: number;
  /** What comes before it. */
  after?: readonly Bit[];
  /** Where it goes to, or what it is aimed at, and from where; and which way he faces, if not there (degrees). */
  from?: P3 | string; to?: P3 | string; yaw?: number;
  /** For how long he is looked at, if that is longer than it takes (s). */
  look?: number;
}

const { stool: LOG, sea: SEA, rock: ROCK, throne: THRONE, lane: LANE } = KING;
/** A place in the sand between three stools; his seat; where he floats; and far out. */
const between = (n: keyof typeof KING.hollows): P3 => { const [a, b, c] = KING.hollows[n], [x, z] = hollow(KING.ring[a], KING.ring[b], KING.ring[c]); return [x, 0, z]; };
const N = between('N'), NE = between('NE'), SEAT: P3 = [ROCK.x, ROCK.top + THRONE.tall * THRONE.count, ROCK.z], LANE_AT: P3 = [0, SEA.race, LANE.z], FAR: P3 = KING.bank;
/** How deep his stool goes under him, and how high over the others' tops his bare crown is then; and how high his navel is over the water (m). */
const DOWN = 2.5, BARE = 2, NAVEL = 1.72;
const STUCK = ['slamUp', 'slam'] as const, LEAPT = ['pat', 'crouch', 'leap'] as const, SIT = ['sit'] as const, HIGH = [['throne', .6]] as const, AFLOAT = [['afloat', .9]] as const;
export const KING_SHEETS: Readonly<Record<KingAct, KingSheet>> = {
  heap: { round: 1 }, wake: { round: 1, after: [['heap', .4]] }, rise: { round: 1, after: [['heap', .2], 'wake', 'sitUp', 'sitBoom'] },
  idle: { round: 1, look: 2.4 }, squeeze: { round: 1, after: [['idle', .5]], from: N, to: NE },
  slamUp: { round: 1, after: [['idle', .5]], to: 'C' }, slam: { round: 1, after: ['slamUp'], to: 'C' }, wedged: { round: 1, after: STUCK, to: 'C' }, freed: { round: 1, after: [...STUCK, ['wedged', 1.4]], to: 'C' },
  sweepUp: { round: 1, after: [['idle', .5]] }, sweep: { round: 1, after: ['sweepUp'] },
  boomUp: { round: 1, after: [['idle', .5]] }, boom: { round: 1, after: ['boomUp'] },
  spun: { round: 1, after: [...STUCK, ['wedged', 1.4]], to: 'C' }, giveUp: { round: 1, after: [...STUCK, ['wedged', 1.4]], to: 'C' },
  pat: { round: 2, after: [['idle', .5]], from: 'NW', to: 'C' }, crouch: { round: 2, after: ['pat'], from: 'NW', to: 'C' }, leap: { round: 2, after: ['pat', 'crouch'], from: 'NW', to: 'C' },
  land: { round: 2, after: LEAPT, from: 'NW', to: 'C' }, winded: { round: 2, after: [...LEAPT, 'land'], from: 'NW', to: 'C' }, crowned: { round: 2, after: [...LEAPT, 'land', ['winded', 1]], from: 'NW', to: 'C' },
  flounder: { round: 2, from: 'C', to: 'NE' },
  sit: { round: 1, look: 1.6 }, sitUp: { round: 1, after: SIT }, sitBoom: { round: 1, after: [...SIT, 'sitUp'] },
  throne: { round: 3, look: 2.4 }, lobUp: { round: 3, after: HIGH, to: 'E' }, lob: { round: 3, after: [...HIGH, 'lobUp'], to: 'E' }, peek: { round: 3, after: HIGH }, dropped: { round: 3, after: HIGH }, thud: { round: 3, after: [...HIGH, 'dropped'] },
  topple: { round: 4, after: [['thud', .8]], from: [ROCK.x, ROCK.top, ROCK.z], to: LANE_AT }, afloat: { round: 4, look: 3 }, floatUp: { round: 4, after: AFLOAT }, floatBoom: { round: 4, after: [...AFLOAT, 'floatUp'] },
  bounced: { round: 4, after: AFLOAT }, swept: { round: 4, after: [['bounced', .3]], from: LANE_AT, to: FAR }, marooned: { round: 4, look: 8 },
  laugh: { round: 1, after: [['idle', .5]], look: 2.4 },
};
const { hop, climb, crouch: gathers, lunge, speed } = WAYS.grom;
export const GROM_SHEETS: Readonly<Record<Exclude<GromAct, 'off'>, { span: number; after?: GromAct; /** How far it goes, and how high at most (m). */ go?: number; up?: number }>> = {
  perch: { span: 2 }, climb: { span: climb }, idle: { span: 2 }, hop: { span: hop, after: 'idle', go: 3.4, up: 1.3 }, crouch: { span: gathers[0], after: 'idle' }, lunge: { span: (lunge + .4) / speed, after: 'crouch', go: lunge, up: .2 },
    dizzy: { span: DIZZY, after: 'lunge' },
  tossed: { span: 1.5, after: 'idle', go: .6, up: 3.6 }, spun: { span: TAKES.flung, after: 'dizzy', go: 22, up: 5 }, flat: { span: TAKES.flat, after: 'idle' }, cheer: { span: 2 }, gulped: { span: TAKES.gulped, after: 'idle' },
    yelp: { span: TAKES.flung, after: 'hop', go: 9, up: 4 }, heir: { span: HEIR.span + 1.3 },
};
/** What becomes of a log and of a coconut: come down on; going down under whoever will not leave it; cracked, and in pieces; spun out from under the throne; held, thrown and burst. */
export const THING_SHEETS: Readonly<Record<string, { round: number; span: number }>> = { rest: { round: 2, span: 3 }, struck: { round: 2, span: 1.6 }, tired: { round: 2, span: 3.4 },
  breaks: { round: 2, span: 3.2 }, spunOut: { round: 3, span: 1.6 }, coconut: { round: 3, span: 2.6 } };
/** What they are, for people. */
export const SAYS: Readonly<Record<'king' | 'grom' | 'props', Readonly<Record<string, string>>>> = {
  king: { heap: 'asleep under it', wake: 'sits up out of it', rise: 'on his feet', idle: 'watches', squeeze: 'between two logs', slamUp: 'staff up', slam: 'down on a log', wedged: 'it sticks, he tugs',
    freed: 'it comes out', sweepUp: 'draws it back', sweep: 'once round', boomUp: 'arms up', boom: 'both hands on his belly', spun: 'hit in the belly', giveUp: 'kicks his staff',
    pat: 'one slap, one leap', crouch: 'down', leap: 'in the air', land: 'down on a log', winded: 'out of breath', crowned: 'jumped on', flounder: 'in the water', sit: 'on his seat', sitUp: 'arms up',
      sitBoom: 'drums the tide in', throne: 'at ease', lobUp: 'lifts a coconut', lob: 'lets go', peek: 'looks for the rider', dropped: 'the log is gone', thud: 'and he after it',
    topple: 'off the rock', afloat: 'on his back', floatUp: 'arms up', floatBoom: 'a slap', bounced: 'on his belly', swept: 'out with the tide', marooned: 'far out', laugh: 'the rider is dead' } satisfies Record<KingAct, string>,
  grom: { perch: 'on the sleeping king', climb: 'over the rim', idle: 'waits', hop: 'to the next log', crouch: 'about to lunge', lunge: 'at the rider', dizzy: 'and after', tossed: 'thrown up',
    spun: 'spun away', flat: 'stamped on', cheer: 'the rider is dead', gulped: 'a fin has it', yelp: 'on the spines', heir: 'the new king' } satisfies Record<Exclude<GromAct, 'off'>, string>,
  props: { rest: 'afloat', struck: 'come down on, and its neighbours', tired: 'stood on too long', breaks: 'cracks, and breaks', spunOut: 'from under the throne', coconut: 'held, thrown, burst' },
};
/** On his back in the water; on his backside in the sand; on his throne; and coming down on a stool himself. */
const FLOATING = acts(a => a.rests === 'back' && !a.goes), SEATED = acts(a => a.rests === 'seat' && !a.throne && !a.leaps), HIGH_UP = acts(a => !!a.throne), LEAPING = acts(a => !!a.leaps);
const is = (of: ReadonlySet<KingAct>, act: string): boolean => of.has(act as KingAct);

const { clamp, lerp } = THREE.MathUtils;
const smooth = (x: number): number => { const k = clamp(x, 0, 1); return k * k * (3 - 2 * k); };
const out = (k: number): number => 1 - (1 - clamp(k, 0, 1)) ** 3;
const vec = (p: P3): THREE.Vector3 => new THREE.Vector3(p[0], p[1], p[2]);
type Loose<T> = { -readonly [K in keyof T]: T[K] };
/** What is only the rest of what he was about: it is for the same stool. */
const GOES_ON: ReadonlySet<KingAct> = new Set<KingAct>(['slam', 'wedged', 'spun', 'freed', 'giveUp', 'leap', 'land', 'winded', 'crowned', 'lob']);
/** Which of its kind an act is, if nobody asks for another, and it is not the first. */
const LAST: Partial<Record<KingAct, number>> = { land: 0, thud: 3, bounced: BOUNCES };
/** One act of the row that is played: what of its kind it is, and when the next begins. */
interface Turn { act: string; span: number; lasts: number; count: number; side: 1 | -1 }
/** How fast he turns on his feet (rad/s). */
const TURNS = 3.4;
/** What drives a log down and brings it back, as tideStools.ts has it. */
const STIFF = 90, STILL = 13, DRIVEN = 15;
/** He throws the second of a pair so long after the first (s); and lifts them from so far beside him to so high over his seat (m). */
const AGAIN = .45, BESIDE = 1.95, OVER = 5.25, APART = .8;
/** A sweep that comes back hangs there first, and goes so far past it (s, rad). */
const HANGS = .3, PAST = .34;

/** One made-up fight, stepped by the page. */
export class ReviewFight {
  readonly scene: TideScene;
  /** What the lens looks at, and how big that is (m). */
  readonly focus = new THREE.Vector3(); size = 6.8;
  /** How the game films this part of the fight: how far down it looks (degrees), from how far off, and at what. */
  readonly lens = { down: 38, far: 24, at: new THREE.Vector3() };
  /** Does it go from one place to another? */
  readonly goes: boolean;
  /** Where in it the page is; below 0, in what leads up to it; and when all of it is over. */
  t = 0; readonly length: number;
  /** In this step he is suddenly somewhere else: what is drawn is to be cut to it. */
  cut = false;
  private readonly king: KingState; private readonly groms: Loose<GromState>[] = []; private readonly stools: Loose<StoolState>[] = [];
  private readonly turns: Turn[] = []; /** How many groms are about it. */ private readonly pack: number;
  private readonly sheet: KingSheet; private yaw: number; private readonly beasts: boolean; private readonly things: boolean;
  /** How many of the acts come after the one that was asked for, each with a place of its own; and where every log belongs. */
  private readonly more: number; private rest: number[] = [];
  /** How far each log is down from there, how fast it goes, and where to. */
  private readonly dips: { y: number; v: number; to: number }[] = [];
  private phase = 0; private inAct = 0; private wave = 0;
  /** The bearing a sweep sets out from; and where the coconut that is in the air was let go of. */
  private sets = 0; private readonly went = [0, 1, 2].map(() => new THREE.Vector3());

  constructor(shot: ReviewShot) {
    const parts = shot.part.split(','), beasts = this.beasts = parts.includes('grom') && !parts.includes('king');
    const act = shot.act ?? 'idle', things = this.things = parts.includes('props') && !parts.includes('king') && !parts.includes('grom') && act in THING_SHEETS,
      known: Readonly<Record<string, unknown>> = things ? THING_SHEETS : beasts ? GROM_SHEETS : KING_SHEETS, then = shot.then ?? [];
    for (const name of [act, ...then]) if (!(name in known)) throw new Error(`there is no act "${name}": ${Object.keys(known).join(' ')}`);
    this.sheet = things ? THING_SHEETS[act] : beasts ? { round: 1 } : KING_SHEETS[act as KingAct];
    const sheet = this.sheet, round = shot.round ?? sheet.round, dry = act === 'marooned', water = round === 1 || dry ? SEA.low : round === 2 ? SEA.flood : SEA.race;
    this.stools = stools(dry ? 1 : round, water); this.dips = this.stools.map(() => ({ y: 0, v: 0, to: 0 }));
    // What leads up to it, and then the act itself, for as long as anybody looks.
    if (shot.lead !== false && !things) this.turns.push(...beasts ? lead(act as GromAct) : (sheet.after ?? []).map(bit => this.turn(bit, act, shot)));
    for (const a of this.turns) this.t -= a.lasts;
    const row = [act, ...then].map((name, i): Turn => {
      if (beasts || things) { const span = i ? undefined : shot.span, all = span ?? (known[name] as { span: number }).span; return { act: name, span: all, lasts: all, count: 1, side: 1 }; }
      const one = this.turn(name as KingAct, act, shot); if (!i && shot.span) one.span = one.lasts = shot.span; if (!i || i === then.length) one.lasts = Math.max(one.lasts, KING_SHEETS[name as KingAct].look ?? 0); return one;
    });
    // (of two coconuts the one goes after the other; and what is swung round once more comes back the way it went, once it has hung there)
    if (act === 'lob' && row[0].count > 1) row.unshift({ ...row[0], side: -1, count: 1, lasts: AGAIN }); for (const o of row) if (o.act === 'lob' && o.lasts !== AGAIN) o.count = 0;
    row.forEach((o, i) => { const before = row[i - 1]; if (o.act === 'sweep' && before?.act === 'sweep') { before.lasts += HANGS; o.side = -before.side as 1 | -1; } });
    this.turns.push(...row); this.more = then.length; this.length = row.reduce((sum, a) => sum + a.lasts, 0);
    this.rest = this.stools.map(o => o.at.y);
    const home = is(FLOATING, act) ? LANE_AT : is(HIGH_UP, act) ? SEAT : act === 'marooned' ? FAR : round === 1 ? N : [0, water + LOG.out, 0] as P3;
    const from = this.where(shot.from ?? shot.at ?? sheet.from ?? home), target = this.where(shot.target ?? sheet.to ?? from), aim = Math.atan2(target.x - from.x, target.z - from.z);
    this.goes = !beasts && !!sheet.from && from.distanceTo(target) > .5;
    if (is(HIGH_UP, act) && sheet.from === undefined) from.y -= THRONE.tall * Math.max(0, (shot.count ?? 1) - 1) * (act === 'dropped' || act === 'thud' ? 1 : 0);
    if (act === 'flounder') from.y -= DOWN;
    this.yaw = shot.yaw !== undefined ? THREE.MathUtils.degToRad(shot.yaw) : sheet.yaw !== undefined ? THREE.MathUtils.degToRad(sheet.yaw) : is(FLOATING, act) ? Math.PI / 2 : is(HIGH_UP, act) || target.distanceTo(from) < .5 ? 0 : aim;
    const rider = this.where(shot.rider ?? (round === 1 ? /^sweep/.test(act) ? 'C' : 'NE' : round === 2 ? things ? 'NW' : 'SE' : act === 'peek' ? [0, ROCK.top, ROCK.z + ROCK.r - 1] : dry || things ? 'C' : 'E'));
    this.king = { at: from.clone(), yaw: this.yaw, act: 'idle', t: 0, span: 1, serial: 0, from, target, side: shot.side ?? 1, count: shot.count ?? 1, swing: 0,
      look: rider.clone().add(new THREE.Vector3(0, 1.3, 0)), open: 'no', openAt: new THREE.Vector3(), openFor: 0,
      crown: shot.crown ?? (round === 1 ? 9 : round === 2 ? 6 : round === 3 ? 3 : 0), staff: 'hand', staffHead: new THREE.Vector3(), shown: !beasts && !things };
    const kinds: GromKind[] = shot.only ? [shot.only] : ['grom', 'urchin']; this.pack = beasts ? kinds.length : 0;
    if (beasts) for (const [i, kind] of kinds.entries()) this.groms.push({ id: i, kind, act: 'idle', t: 0, span: 1, serial: 0, at: new THREE.Vector3(), yaw: shot.yaw === undefined ? .25 : THREE.MathUtils.degToRad(shot.yaw), heat: 0 });
    for (let i = this.groms.length; i < 4; i++) this.groms.push({ id: i, kind: 'grom', act: 'off', t: 0, span: 1, serial: 0, at: new THREE.Vector3(), yaw: 0, heat: 0 });
    const nut = (id: number): NutState => ({ id, state: 'off', t: 0, at: new THREE.Vector3(), to: target.clone(), spin: 0 });
    this.scene = { time: 0, round, king: this.king, groms: this.groms, stools: this.stools, nuts: [nut(0), nut(1), nut(2)], waves: [], marks: [], events: [],
      water: { level: water, before: water, race: round >= 3 && !dry ? 1.6 : 0, deep: round === 1 || dry ? 0 : 1, fins: round === 1 ? 0 : 1, front: null },
      plumb: { on: false, at: rider.clone(), y: 0, over: false }, rider: { at: rider, v: new THREE.Vector3(), alive: act !== 'laugh' && act !== 'cheer', supported: true }, band: { state: 'off', at: new THREE.Vector3(), lean: 0, turn: 0 } };
    if (beasts) { const { go = 0, up = 0 } = GROM_SHEETS[act as 'idle']; this.size = 2.1 + Math.min(3, go * .3 + up * .45); this.focus.set(0, LOG.out + .75 + up * .4, .3); }
    else if (this.goes) { this.size = 6.8 + from.distanceTo(target) * .55; this.focus.copy(from).lerp(target, .5).y += 2.6; }
    else if (things) {
      this.size = act === 'coconut' ? 12 : act === 'spunOut' ? 9 : 6.6;
      this.focus.copy(act === 'spunOut' ? vec([ROCK.x, ROCK.top + 2, ROCK.z]) : act === 'coconut' ? this.where('E').add(new THREE.Vector3(-3, 3, -5)) : this.where('C').add(new THREE.Vector3(0, -.8, 0)));
    }
    else this.focus.copy(from).y += is(FLOATING, act) ? .5 : is(SEATED, act) ? 1.7 : act === 'winded' || act === 'crowned' ? 1.6 : 2.8;
    this.lens.at.copy(this.focus); if (beasts) this.lens.at.z = 0;
    else if (is(HIGH_UP, act)) { this.lens.at.set(0, water + LOG.out + 2.4, -7.5); this.lens.down = 26; this.lens.far = 29; }
    else if (is(FLOATING, act) || act === 'topple') { this.lens.at.set(0, water + 1.5, act === 'topple' ? -5 : LANE.z); this.lens.down = 34; }
    else if (is(LEAPING, act)) this.lens.down = 48;
    this.begin(); this.write(0);
  }

  /** One act of a row, as the fight plays it. */
  private turn(bit: Bit, asked: string, shot: ReviewShot): Turn {
    const [act, some] = typeof bit === 'string' ? [bit] : bit, { span } = ACT[act], own = act === asked || act === 'lobUp' && asked === 'lob' || act === 'dropped' && asked === 'thud' || act === 'sweepUp' && asked === 'sweep';
    // (what is seen of the others is the last of their kind: the last leap, the last log, the last bounce; and he is right-handed)
    return { act, span, lasts: some ?? span, count: own && shot.count !== undefined ? shot.count : LAST[act] ?? 1, side: own && shot.side ? shot.side : act === 'lob' && (shot.count ?? 1) < 2 ? -1 : 1 };
  }
  /** The act it is in follows on the one that was asked for. */
  private get later(): boolean { return this.phase >= this.turns.length - this.more; }
  private where(p: P3 | string | THREE.Vector3): THREE.Vector3 {
    if (typeof p !== 'string') return p instanceof THREE.Vector3 ? p.clone() : vec(p);
    const s = this.stools.find(o => o.name === p); if (!s) throw new Error(`there is no stool "${p}": ${this.stools.map(o => o.name).join(' ')}`); return s.at.clone();
  }

  /** A fixed step. */
  step(dt: number): void {
    const s = this.scene; s.events.length = 0; s.time += dt; this.t += dt; this.inAct += dt;
    this.cut = false; const now = this.turns[this.phase];
    if (this.phase < this.turns.length - 1 && this.inAct >= now.lasts - 1e-6) { this.inAct -= now.lasts; this.phase++; if (this.later && !this.beasts && !this.things) this.goesOn(now.act); this.begin(); }
    this.write(dt);
    for (const w of s.waves) w.r += w.speed * dt;
    for (let i = s.waves.length - 1; i >= 0; i--) if (s.waves[i].r > s.waves[i].reach) s.waves.splice(i, 1);
  }

  /** The next of a row of acts: from where he is, if it is an act for there; or else where it belongs, and everything with him. */
  private goesOn(before: string): void {
    const act = this.turns[this.phase].act as KingAct, sheet = KING_SHEETS[act], k = this.king, s = this.scene,
      where = (a: string): string => a === 'marooned' ? 'bank' : is(FLOATING, a) ? 'lane' : is(HIGH_UP, a) ? 'throne' : KING_SHEETS[a as KingAct].round === 1 ? 'sand' : 'logs';
    if (where(act) !== where(before)) {
      const next = new ReviewFight({ part: 'king', act, lead: false }).scene; s.round = next.round; k.from.copy(next.king.from); k.target.copy(next.king.target); this.yaw = k.yaw = next.king.yaw;
      k.crown = Math.min(k.crown, next.king.crown); Object.assign(s.water, next.water);
      next.stools.forEach((o, i) => { const { at, ...more } = o; Object.assign(this.stools[i], more); this.stools[i].at.copy(at); this.dips[i].y = this.dips[i].v = this.dips[i].to = 0; }); this.rest = next.stools.map(o => o.at.y); s.waves.length = 0;
      this.cut = true; return;
    }
    const here = this.stools.find(o => Math.hypot(o.at.x - k.at.x, o.at.z - k.at.z) < .1); k.from.copy(k.at); if (here && where(act) === 'logs') k.from.y = this.rest[here.id];
    // (one blow on the heels of another is for the stool next door)
    if (act === 'slamUp' && before === 'slam') { const next = this.stools.find(o => o.kind === 'log' && Math.hypot(o.at.x - k.target.x, o.at.z - k.target.z) > 1 && Math.hypot(o.at.x - k.at.x, o.at.z - k.at.z) < 4.8); if (next) k.target.copy(next.at).setY(this.rest[next.id]); }
    else if (sheet.to !== undefined && !(GOES_ON.has(act) && KING_SHEETS[before as KingAct].to !== undefined)) {
      k.target.copy(this.where(sheet.to)); if (k.target.distanceTo(k.from) < .5 || (act === 'squeeze' && k.target.distanceTo(k.from) < 1)) k.target.copy(this.where(sheet.from ?? sheet.to));
    } else if (sheet.to === undefined) k.target.copy(k.from);
    if (k.target.distanceTo(k.from) > .5) this.yaw = Math.atan2(k.target.x - k.from.x, k.target.z - k.from.z);
  }

  /** An act begins: what it sets off. */
  private begin(): void {
    const { act, span, count, side } = this.turns[this.phase], k = this.king, s = this.scene, tell = (kind: TideEventKind, at: THREE.Vector3, power = 1): void => { s.events.push({ kind, at: at.clone(), power }); };
    if (this.things) return; if (this.beasts) { for (const g of this.groms.slice(0, this.pack)) { g.act = act as GromAct; g.t = this.inAct; g.span = span; g.serial++; } return; }
    k.act = act as KingAct; k.t = this.inAct; k.span = span; k.count = count; k.side = side; k.serial++;
    const ring = (kind: WaveState['kind'], at: THREE.Vector3, speed: number, reach: number): void => {
      s.waves.push({ id: ++this.wave, kind, x: at.x, z: at.z, r: 1.2, speed, deep: .4, tall: kind === 'sand' ? .55 : .5, reach, hurts: kind !== 'splash' });
    }, stool = this.stools.findIndex(o => Math.hypot(o.at.x - k.target.x, o.at.z - k.target.z) < .1), dip = this.dips[stool];
    if (act === 'sweepUp' || act === 'sweep' && !this.phase) this.sets = this.yaw - side * 2.4; else if (act === 'sweep' && this.turns[this.phase - 1].act === 'sweep') this.sets = k.swing;
    if (act === 'lob') { const n = s.nuts[side < 0 ? 0 : 1]; this.raises(n, 9, count > 0 || side > 0); this.went[n.id].copy(n.at); n.state = 'air'; n.t = n.spin = 0; }
    // (nobody to throw it at: into the sea behind the rock with it)
    if (act === 'throne') for (const n of s.nuts) if (n.state === 'held') { this.went[n.id].copy(n.at); n.to.set(k.at.x + 5 * Math.sign(n.at.x - k.at.x || 1), s.water.level, ROCK.z - 8); n.state = 'air'; n.t = n.spin = 0; }
    if (act === 'slam') { tell('slam', k.target); if (dip) { dip.to = .06 - LOG.out; dip.v = -DRIVEN; } } if (act === 'wedged') tell('wedge', k.target); if (act === 'pat') tell('pat', k.at, .5); if (act === 'sweep') tell('whoosh', k.at);
    if (act === 'slamUp') for (const d of this.dips) d.to = 0;
    if (act === 'land') { tell('land', k.target); ring('splash', k.target, 11, 9); if (dip) { dip.to = count ? .6 - DOWN : -DOWN; dip.v = -DRIVEN; } }
    if (act === 'boom') { tell('boom', k.at); ring(s.round === 1 ? 'sand' : 'swell', k.at, s.round === 1 ? 16 : 12, 12); } if (act === 'sitBoom') { tell('boom', k.at); tell('tideIn', k.at); }
    if (act === 'floatBoom') { tell('boom', k.at); ring('swell', k.at, 12, 14); }
    if (act === 'spun' || act === 'crowned' || act === 'bounced') { tell('hit', k.at); if (k.crown > 0) { k.crown--; tell('crownOff', k.at); } } if (act === 'thud') tell('thud', k.at);
  }

  /** The scene as it stands at this moment. */
  private write(dt: number): void {
    const s = this.scene, k = this.king, t = this.inAct, { act, span, lasts } = this.turns[this.phase], u = Math.min(1, t / Math.max(.01, span)), marks: TideMark[] = s.marks; marks.length = 0;
    s.water.before = s.water.level; if (act === 'sitBoom') s.water.level += dt * 1.2 * (1 - u);
    if (act === 'swept') { s.water.level = Math.max(SEA.low, s.water.level - dt * 1.4); s.water.race = 5; for (const o of this.stools) if (o.kind === 'log') o.at.y = Math.max(0, s.water.level) + LOG.out; }
    if (this.beasts) return this.gromsAt(act as GromAct, t, u); if (this.things) return this.thingsAt(act, t, dt);
    k.t = t; const stool = this.stools.find(o => Math.hypot(o.at.x - k.target.x, o.at.z - k.target.z) < .1), top = s.round === 1 ? LOG.out : s.water.level + LOG.out;
    const mark = (kind: TideMark['kind'], at: THREE.Vector3, r: number, heat = u): void => { marks.push({ key: `${kind}`, kind, at: at.clone(), r, heat, turn: s.time * 3 }); };
    for (const o of this.stools) {
      o.rim = 'plain'; o.heat = 0; o.t += dt; if (o.kind !== 'log' || o.state !== 'whole' || act === 'swept') continue;
      const d = this.dips[o.id]; d.v += (STIFF * (d.to - d.y) - STILL * d.v) * dt; d.y += d.v * dt; o.at.y = this.rest[o.id] + d.y;
    }
    k.open = 'no'; k.openFor = 0; k.staff = staffOf(act, t, k.staff, s.round, this.turns[this.phase + 1]?.act);
    // Where he is.
    if (act === 'squeeze') k.at.lerpVectors(k.from, k.target, u < .34 ? .42 * smooth(u / .34) : u < .68 ? .42 + .1 * (u - .34) / .34 : lerp(.52, 1, out((u - .68) / .32)));
    else if (act === 'leap') { k.at.lerpVectors(k.from, k.target, u); k.at.y += 4 * 4.5 * u * (1 - u); }
    else if (act === 'land' || act === 'winded' || act === 'crowned') { k.at.copy(k.target); if (stool) k.at.y = stool.at.y; }
    else if (act === 'flounder') this.swims(u);
    else if (act === 'topple') { k.at.lerpVectors(k.from, k.target, u); k.at.y += 4 * 3.6 * u * (1 - u); }
    else if (act === 'swept') this.leaves(underway(t), s.water.level);
    else if (act === 'bounced' && k.count < BOUNCES) this.bounces(t, s.water.level);
    else if (act === 'dropped' || act === 'thud') this.fall(act === 'thud' ? 1 : (t - AT.falls) / (span - AT.falls));
    else k.at.copy(k.from);
    if (dt) k.yaw += clamp(Math.atan2(Math.sin(this.yaw - k.yaw), Math.cos(this.yaw - k.yaw)), -TURNS * dt, TURNS * dt); else k.yaw = this.yaw;
    // What he is aiming at, and what of him is open.
    if (act === 'slamUp') { mark('danger', k.target, 2.6); if (stool) { stool.rim = 'danger'; stool.heat = u; } this.throwing(stool, k.target); }
    if (act === 'slam' || act === 'wedged' || act === 'freed' || act === 'spun' || act === 'giveUp') k.staffHead.copy(k.target).setY(stool ? stool.at.y : .06);
    if (act === 'freed' && t >= AT.out && stool) this.dips[stool.id].to = 0; if (act === 'spun' && t >= AT.cork && stool) this.dips[stool.id].to = 0;
    if (act === 'wedged') { k.open = 'belly'; k.openAt.set(k.at.x + Math.sin(k.yaw) * .9, k.at.y + 2.7, k.at.z + Math.cos(k.yaw) * .9); k.openFor = span - t; mark('arcs', k.openAt, 2.1, 1); }
    if (act === 'pat' || act === 'crouch' || act === 'leap') { mark('danger', k.target, 2.6, act === 'pat' ? 0 : act === 'crouch' ? u * .55 : .55 + u * .45); if (stool) { stool.rim = 'danger'; stool.heat = u; } this.throwing(stool, k.target); }
    if (act === 'winded' || act === 'land' && k.count === 0) { k.open = 'crown'; k.openAt.set(k.at.x, this.rest[stool?.id ?? 0] + BARE, k.at.z); k.openFor = act === 'land' ? 3 : span - t; mark('ripples', k.openAt, 1.5, 1); }
    if (act === 'afloat' || act === 'floatUp' || act === 'floatBoom' || act === 'bounced' && k.count % 2 === 0 && t > .3) { k.open = 'navel'; k.openAt.copy(k.at).y += NAVEL; k.openFor = 9; mark('ripples', k.openAt, 1.7, 1); }
    if (act === 'sweepUp') k.swing = this.sets;
    if (act === 'sweep') {
      const w = k.side * Math.PI * 2; k.swing = this.sets + (t < ROUND ? w * t / ROUND : w + k.side * PAST * Math.sin(Math.PI * Math.min(1, (t - ROUND) / Math.max(.01, lasts - ROUND))));
      if (t < ROUND - .45) marks.push({ key: 'edge', kind: 'edge', at: new THREE.Vector3(k.at.x, top, k.at.z), r: REACH, heat: 1, turn: this.sets + w * (t + .45) / ROUND });
    }
    this.nuts(act, t, dt);
  }

  /** The stools next door throw whoever is on them. */
  private throwing(stool: Loose<StoolState> | undefined, at: THREE.Vector3): void { for (const o of this.stools) if (o.kind === 'log' && o !== stool && o.at.distanceTo(at) < NEXT) { o.rim = 'chance'; o.heat = 1; } }

  /** Up to the bark of the next one, out of the water beside it, and only then across on to it. */
  private swims(u: number): void {
    const { from, target: to, at } = this.king, rim = 1 - 4 / Math.max(4.5, Math.hypot(to.x - from.x, to.z - from.z)), low = lerp(from.y, 0, Math.min(1, u * 6));
    at.lerpVectors(from, to, u < .74 ? rim * smooth(u / .72) : lerp(rim, 1, smooth((u - .74) / .24))); at.y = lerp(low, to.y, smooth((u - .66) / .2)) + 1.4 * Math.sin(Math.PI * clamp((u - .72) / .28, 0, 1));
  }
  /** Out round the rock with the tide, over the far row. */
  private leaves(t: number, sea: number): void {
    const { from, target: to, at } = this.king, s = Math.min(1, t * (2 - t)), a = 1 - s; at.set(a * a * from.x + 2 * a * s * 13 + s * s * to.x, 0, a * a * from.z - 2 * a * s * 9 + s * s * to.z);
    at.y = Math.max(sea, lerp(from.y, to.y, s)) + 4.6 * Math.sin(Math.PI * clamp((from.z - at.z) / 9.6, 0, 1) ** .7);
  }
  /** Every other time under and along the lane, and every other time off along it. */
  private bounces(t: number, sea: number): void {
    const { from, at, count, side } = this.king; at.copy(from);
    if (count % 2) { const on = Math.min(1, t / 1.2); at.x += side * 8 * smooth(on); at.y = sea - 4.6 * Math.min(1, underway(t) / .5) ** 2; } else at.x -= side * 7.5 * out(underway(t) / 1.05);
  }

  /** A coconut in both his hands, or one in each, and off with it to where it is marked. */
  private nuts(act: string, t: number, dt: number): void {
    const { king: k, nuts, marks } = this.scene, marked = (n: NutState, t: number): void => { marks.push({ key: `nut ${n.id}`, kind: 'aim', at: n.to.clone(), r: LOG.r, heat: clamp(t / (LEAD + FLIGHT), 0, 1), turn: 0 }); };
    for (const n of nuts) {
      if (act === 'lobUp') { n.state = n.id < Math.max(1, k.count) ? 'held' : 'off'; n.t = t; } else if (act !== 'lob' && n.state === 'held') n.state = 'off';
      if (n.state === 'held') { this.raises(n, act === 'lob' ? 9 : t, act === 'lob' || k.count > 1); if (act === 'lob' || t > k.span - LEAD) marked(n, act === 'lob' ? LEAD : t - k.span + LEAD); }
      if (n.state !== 'air') continue; n.t += dt; const u = Math.min(1, n.t / FLIGHT); n.at.lerpVectors(this.went[n.id], n.to, u).y += 4 * 2.6 * u * (1 - u); n.spin = n.t * 9; if (u >= 1) n.state = 'off'; else if (n.to.z > ROCK.z) marked(n, n.t + LEAD);
    }
  }
  /** Up in an arc from beside him to over his head; two of them so far apart. */
  private raises(n: NutState, t: number, two: boolean): void {
    const { at } = this.king, e = smooth(t / (.62 * ACT.lobUp.span)) * Math.PI / 2; n.at.set(at.x + (n.id ? 1 : -1) * (BESIDE * Math.cos(e) + (two ? APART * Math.sin(e) : 0)), at.y + .6 + (OVER - .6) * Math.sin(e), at.z + 1.5 - .45 * Math.sin(e));
  }

  /** The bottom log of his throne goes; and a moment later so does he, so far (0..1). */
  private fall(way: number): void {
    const k = this.king, drop = THRONE.tall * clamp(way, 0, 1) ** 2, logs = this.stools.filter(o => o.kind === 'throne'), first = clamp(k.count - 1, 0, 2);
    k.at.copy(k.from); if (this.sheet !== KING_SHEETS.topple) k.at.y -= drop; // (he goes off the rock from where he has come down on it)
    logs.forEach((o, i) => { if (i < first) o.state = 'away';
    else if (i === first) {
      if (o.state !== 'flying') { o.state = 'flying'; o.t = 0; } o.at.x = 14 * o.t; o.at.y = ROCK.top + THRONE.tall - 6 * o.t * o.t; o.turn = o.t * 14;
    } else o.at.y = ROCK.top + THRONE.tall * (i - first + 1) - drop; });
  }

  /** What becomes of a log, and of a coconut. */
  private thingsAt(act: string, t: number, dt: number): void {
    const s = this.scene, log = this.stools[0], nut = s.nuts[0]; let c = 0;
    for (const o of this.stools) {
      o.t += dt;
      if (o.kind === 'log' && s.round > 1) { o.at.y = this.rest[o.id] + .05 * Math.sin(s.time * 1.6 + o.id * 2); o.tiltX = .025 * Math.sin(s.time * 1.2 + o.id); o.tiltZ = .025 * Math.cos(s.time * 1.4 + o.id); }
    }
    if (act === 'struck') { log.at.y -= 2.4 * smooth(t / .1) * (1 - smooth((t - .5) / .9)); for (const o of this.stools.slice(1, 7)) { const k = t - .12; if (k > 0) o.at.y += 1.1 * Math.exp(-3.4 * k) * Math.sin(k * 9); } }
    if (act === 'tired') { log.tired = Math.min(1, t / 3); log.at.y -= .65 * Math.max(0, t - .9); }
    if (act === 'breaks') { c = t / 1.1; if (c < 1) log.cracked = c; else if (log.state === 'whole') { log.state = 'broken'; log.t = 0; s.events.push({ kind: 'break', at: log.at.clone(), power: 1 }); } }
    if (act === 'spunOut') { this.king.from.set(...SEAT); this.fall((t - AT.falls) / (ACT.dropped.span - AT.falls)); }
    if (act === 'coconut') {
      const to = nut.to.copy(this.where('E')), from = _v.set(ROCK.x, SEAT[1] + OVER, ROCK.z + 1.05), k = (t - .6) / FLIGHT; nut.state = k < 0 ? 'held' : k < 1 ? 'air' : 'burst'; nut.t = k < 0 ? t : k < 1 ? k * FLIGHT : (k - 1) * FLIGHT;
      nut.at.lerpVectors(from, to, clamp(k, 0, 1));
      if (k > 0 && k < 1) { nut.at.y += 4 * 2.6 * k * (1 - k); nut.spin = k * 9; s.marks.push({ key: 'nut', kind: 'aim', at: to.clone(), r: LOG.r, heat: k, turn: 0 }); }
    }
  }

  private gromsAt(act: GromAct, t: number, u: number): void {
    // (one act goes on where the one before has ended; and the whole way of them lies with its middle where it stands)
    const sheet = GROM_SHEETS[act as 'idle'], goes = (a: string): number => GROM_SHEETS[a as 'idle'].go ?? 0,
      far = this.turns.slice(0, this.phase).reduce((sum, a) => sum + goes(a.act), 0) - this.turns.reduce((sum, a) => sum + (goes(a.act) < 5 ? goes(a.act) : 0), 0) / 2;
    this.groms.slice(0, this.pack).forEach((g, i) => {
      const x = this.pack < 2 ? 0 : i ? 1.05 : -1.05; g.t = t; g.at.set(x, LOG.out, .2);
      const fly = act === 'hop' ? Math.max(0, (u - HOP_GATHER) / (1 - HOP_GATHER)) : u, go = sheet.go ?? 0;
      const along = far + go * fly; g.at.x += Math.sin(g.yaw) * along; g.at.z += Math.cos(g.yaw) * along; g.at.y += 4 * (sheet.up ?? 0) * fly * (1 - fly);
      if (act === 'climb') { g.at.y = LOG.out - 1.9 * (1 - smooth(u / .7)); g.at.z = LOG.r + .35 - 1.4 * smooth((u - .6) / .4); }
      if (act === 'gulped') g.at.y = -2.4 * smooth((u - .3) / .7);
      if (act === 'perch' || act === 'cheer') g.at.y += .45 * Math.abs(Math.sin(t * 7));
      g.heat = act === 'crouch' ? u : act === 'lunge' ? 1 : 0;
    });
    if (act === 'heir') { const b = this.scene.band, g = this.groms[0]; b.state = t < .5 ? 'air' : 'worn'; b.at.copy(g.at).y += .35 + Math.max(0, .5 - t) * 8; }
  }
}

/** His staff as the fight has it: a blow does not stick if there is another on its heels, and the last one of round one sticks for good. `next`: what he does after this. */
export function staffOf(act: string, t: number, was: KingState['staff'], round: number, next?: string): KingState['staff'] {
  if (act === 'heap' || act === 'wake' || act !== 'rise' && was === 'heap') return 'heap';
  if (act === 'slam') return next === 'slamUp' ? 'hand' : 'wedged';
  if (act === 'rise' || act === 'slamUp' || act === 'sweepUp' || act === 'sweep') return 'hand';
  if (act === 'wedged') return 'wedged'; if (act === 'spun') return t < AT.cork ? 'wedged' : 'hand'; if (act === 'freed') return t < AT.out ? 'wedged' : 'hand';
  return act === 'giveUp' || was === 'left' ? 'left' : round > 1 ? 'gone' : 'hand';
}
/** A clock that takes a moment to get going: what is hit is not off from one step to the next. */
const underway = (t: number): number => t - .05 * (1 - Math.exp(-t / .05));
const _v = new THREE.Vector3();

function lead(act: GromAct): Turn[] {
  const out: Turn[] = []; for (let a = GROM_SHEETS[act as 'idle'].after; a; a = GROM_SHEETS[a as 'idle'].after) { const { span } = GROM_SHEETS[a as 'idle'], lasts = a === 'idle' ? .5 : span; out.unshift({ act: a, span, lasts, count: 1, side: 1 }); } return out;
}

/** The logs as each round has them. */
function stools(round: number, water: number): Loose<StoolState>[] {
  const make = (id: number, name: string, x: number, y: number, z: number, kind: StoolState['kind'] = 'log'): Loose<StoolState> => ({ id, name, kind, r: kind === 'log' ? LOG.r : THRONE.r,
    tall: kind === 'log' ? LOG.tall : THRONE.tall, at: new THREE.Vector3(x, y, z), tiltX: 0, tiltZ: 0, turn: id * 1.3, rim: 'plain', heat: 0, arcs: 0, cracked: 0, state: 'whole', t: 0 });
  const { near, far, gap, moored } = KING.race, top = round === 1 ? LOG.out : water + LOG.out, row = round >= 4 ? LANE.near : near;
  const logs = round <= 2 ? KING.ring.map(([x, z], i) => make(i, STOOL_NAMES[i], x, top, z))
    : STOOL_NAMES.map((name, i) => i === 0 ? make(0, name, moored[0], top, moored[1]) : i <= 4 ? make(i, name, (i - 2.5) * gap + 2, top, row) : make(i, name, (i - 6.5) * gap - 2, top, far));
  if (round >= 4) logs[0].state = 'away';
  if (round <= 2) logs.push(make(7, STOOL_NAMES[7], -22, water + .25, -8), make(8, STOOL_NAMES[8], 22, water + .25, -9));
  for (let i = 0; i < THRONE.count; i++) logs.push(make(9 + i, `throne ${i + 1}`, ROCK.x, ROCK.top + THRONE.tall * (i + 1), ROCK.z, 'throne'));
  return logs;
}
