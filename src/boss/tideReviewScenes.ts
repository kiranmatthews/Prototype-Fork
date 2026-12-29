import * as THREE from 'three';
import { KING, STOOL_NAMES } from '../levels/king-tide';
import type { GromAct, GromKind, GromState, KingAct, KingState, NutState, StoolState, TideEventKind, TideMark, TideScene, WaveState } from './tideTypes';

// MADE-UP FIGHTS for the review page: a TideScene as the encounter would write it, for any act of his or of the groms', for whatever becomes of
// a log or a coconut, and for any row of them one after the other; with no rider, no rules and no level behind it. An act that follows on another
// begins with that one, so that whatever swings is already swinging; and the king goes where such an act takes him.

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

interface KingSheet { round: number; span: number; /** What comes before it, and how much of that. */
  after?: readonly (readonly [KingAct, number])[]; /** Where it goes to, or what it is aimed at, and from where. */ from?: P3 | string; to?: P3 | string; yaw?: number }

const { stool: LOG, sea: SEA, rock: ROCK, throne: THRONE, lane: LANE, hollows } = KING;
const N: P3 = [hollows.N[0], 0, hollows.N[1]], NE: P3 = [hollows.NE[0], 0, hollows.NE[1]], SEAT = ROCK.top + THRONE.tall * THRONE.count, LANE_AT: P3 = [0, SEA.race, LANE.z], FAR: P3 = KING.bank;
const throne: P3 = [ROCK.x, SEAT, ROCK.z], SLAM = [['slamUp', 1.6]] as const, LEAP = [['pat', .45], ['crouch', .95]] as const, SIT = [['sit', .6]] as const, HIGH = [['throne', .6]] as const, AFLOAT = [['afloat', .9]] as const;
export const KING_SHEETS: Readonly<Record<KingAct, KingSheet>> = {
  heap: { round: 1, span: 2 }, wake: { round: 1, span: 1.8, after: [['heap', .4]] }, rise: { round: 1, span: 1.4, after: [['heap', .2], ['wake', 1.8]] },
  idle: { round: 1, span: 2.4 }, squeeze: { round: 1, span: 1.7, after: [['idle', .5]], from: N, to: NE },
  slamUp: { round: 1, span: 1.6, after: [['idle', .5]], to: 'C' }, slam: { round: 1, span: .35, after: SLAM, to: 'C' }, wedged: { round: 1, span: 3.3, after: [...SLAM, ['slam', .35]], to: 'C' },
    freed: { round: 1, span: .9, after: [...SLAM, ['slam', .35], ['wedged', 1.4]], to: 'C' },
  sweepUp: { round: 1, span: 1.1, after: [['idle', .5]] }, sweep: { round: 1, span: .8, after: [['sweepUp', 1.1]] },
  boomUp: { round: 1, span: 1.1, after: [['idle', .5]] }, boom: { round: 1, span: .7, after: [['boomUp', 1.1]] },
  spun: { round: 1, span: 1, after: [...SLAM, ['slam', .35], ['wedged', .8]], to: 'C' }, giveUp: { round: 1, span: 2.8, after: [...SLAM, ['slam', .35], ['wedged', .8]], to: 'C' },
  pat: { round: 2, span: .45, after: [['idle', .5]], from: 'NW', to: 'C' }, crouch: { round: 2, span: 1.05, after: [['pat', .45]], from: 'NW', to: 'C' },
    leap: { round: 2, span: .9, after: LEAP, from: 'NW', to: 'C' }, land: { round: 2, span: .7, after: [...LEAP, ['leap', .9]], from: 'NW', to: 'C' },
  winded: { round: 2, span: 3, after: [...LEAP, ['leap', .9], ['land', .26]], from: 'NW', to: 'C' }, crowned: { round: 2, span: 1, after: [['crouch', .3], ['leap', .9], ['land', .26], ['winded', 1]], from: 'NW', to: 'C' },
  flounder: { round: 2, span: 2.4, from: [0, SEA.flood - 1.7, 0], to: [0, ROCK.top, -12.6], yaw: 180 },
  sit: { round: 1, span: 2 }, sitUp: { round: 1, span: .8, after: SIT }, sitBoom: { round: 1, span: .6, after: [...SIT, ['sitUp', .8]] },
  throne: { round: 3, span: 2.4 }, lobUp: { round: 3, span: .8, after: HIGH, to: 'E' }, lob: { round: 3, span: .4, after: [...HIGH, ['lobUp', .8]], to: 'E' }, peek: { round: 3, span: 1.6, after: HIGH },
  dropped: { round: 3, span: .68, after: HIGH }, thud: { round: 3, span: .9, after: [...HIGH, ['dropped', .68]] },
  topple: { round: 4, span: 1.3, after: [['throne', .3]], from: [0, ROCK.top, ROCK.z], to: LANE_AT }, afloat: { round: 4, span: 3 }, floatUp: { round: 4, span: 1, after: AFLOAT },
    floatBoom: { round: 4, span: .6, after: [...AFLOAT, ['floatUp', 1]] },
  bounced: { round: 4, span: 1.2, after: AFLOAT }, swept: { round: 4, span: 3, after: [['bounced', 1]], from: LANE_AT, to: KING.bank }, marooned: { round: 4, span: 6 },
  laugh: { round: 1, span: 2.4, after: [['idle', .5]] },
};
export const GROM_SHEETS: Readonly<Record<Exclude<GromAct, 'off'>, { span: number; after?: GromAct; /** How far it goes, and how high at most (m). */ go?: number; up?: number }>> = {
  perch: { span: 2 }, climb: { span: 1.3 }, idle: { span: 2 }, hop: { span: .95, after: 'idle', go: 3.4, up: 1.3 }, crouch: { span: .8, after: 'idle' }, lunge: { span: .46, after: 'crouch', go: 3.2, up: .35 },
    dizzy: { span: 1, after: 'lunge' },
  tossed: { span: 1.5, after: 'idle', go: .6, up: 3.6 }, spun: { span: 1.4, after: 'dizzy', go: 22, up: 5 }, flat: { span: .7, after: 'idle' }, cheer: { span: 2 }, gulped: { span: 1.3, after: 'idle' },
    yelp: { span: 1.2, after: 'hop', go: 9, up: 4 }, heir: { span: 5 },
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
    topple: 'off the rock', afloat: 'on his back', floatUp: 'arms up', floatBoom: 'a slap', bounced: 'on his belly', swept: 'out with the tide', marooned: 'far out', laugh: 'the rider is dead' },
  grom: { perch: 'on the sleeping king', climb: 'over the rim', idle: 'waits', hop: 'to the next log', crouch: 'about to lunge', lunge: 'at the rider', dizzy: 'and after', tossed: 'thrown up',
    spun: 'spun away', flat: 'stamped on', cheer: 'the rider is dead', gulped: 'a fin has it', yelp: 'on the spines', heir: 'the new king' },
  props: { rest: 'afloat', struck: 'come down on, and its neighbours', tired: 'stood on too long', breaks: 'cracks, and breaks', spunOut: 'from under the throne', coconut: 'held, thrown, burst' },
};
const LYING: ReadonlySet<string> = new Set(['afloat', 'floatUp', 'floatBoom', 'bounced', 'swept']), SEATED: ReadonlySet<string> = new Set(['heap', 'wake', 'sit', 'sitUp', 'sitBoom', 'marooned']),
  HIGH_UP: ReadonlySet<string> = new Set(['throne', 'lobUp', 'lob', 'peek', 'dropped', 'thud']), LEAPING: ReadonlySet<string> = new Set(['pat', 'crouch', 'leap', 'land', 'winded', 'crowned']);

const smooth = (x: number): number => { const k = Math.min(1, Math.max(0, x)); return k * k * (3 - 2 * k); };
const vec = (p: P3): THREE.Vector3 => new THREE.Vector3(p[0], p[1], p[2]);
type Loose<T> = { -readonly [K in keyof T]: T[K] };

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
  private readonly acts: { act: string; span: number }[] = []; /** How many groms are about it. */ private readonly pack: number;
  private readonly sheet: KingSheet; private yaw: number; private readonly beasts: boolean; private readonly things: boolean;
  /** How many of the acts come after the one that was asked for, each with a place of its own; and where every log belongs. */
  private readonly more: number; private rest: number[] = [];
  private phase = 0; private inAct = 0; private wave = 0;

  constructor(shot: ReviewShot) {
    const parts = shot.part.split(','), beasts = this.beasts = parts.includes('grom') && !parts.includes('king');
    const act = shot.act ?? 'idle', things = this.things = parts.includes('props') && !parts.includes('king') && !parts.includes('grom') && act in THING_SHEETS,
      known: Readonly<Record<string, { span: number }>> = things ? THING_SHEETS : beasts ? GROM_SHEETS : KING_SHEETS, then = shot.then ?? [];
    for (const name of [act, ...then]) if (!(name in known)) throw new Error(`there is no act "${name}": ${Object.keys(known).join(' ')}`);
    this.sheet = things ? THING_SHEETS[act] : beasts ? { round: 1, span: GROM_SHEETS[act as 'idle'].span } : KING_SHEETS[act as KingAct];
    const sheet = this.sheet, round = shot.round ?? sheet.round, dry = act === 'marooned', water = round === 1 || dry ? SEA.low : round === 2 ? SEA.flood : SEA.race;
    this.stools = stools(dry ? 1 : round, water);
    // What leads up to it, and then the act itself, for as long as anybody looks.
    if (shot.lead !== false && !things) for (const [name, span] of beasts ? lead(act as GromAct) : sheet.after ?? []) this.acts.push({ act: name, span });
    for (const a of this.acts) this.t -= a.span; const row = [{ act, span: shot.span ?? sheet.span }, ...then.map(name => ({ act: name, span: known[name].span }))]; this.acts.push(...row);
    this.more = then.length; this.length = row.reduce((sum, a) => sum + a.span, 0);
    this.rest = this.stools.map(o => o.at.y);
    const home = LYING.has(act) ? LANE_AT : HIGH_UP.has(act) ? throne : act === 'marooned' ? FAR : round === 1 ? N : [0, water + LOG.out, 0] as P3;
    const from = this.where(shot.from ?? shot.at ?? sheet.from ?? home), target = this.where(shot.target ?? sheet.to ?? from), aim = Math.atan2(target.x - from.x, target.z - from.z);
    this.goes = !beasts && !!sheet.from && from.distanceTo(target) > .5;
    if (round >= 3 && !beasts && sheet.from === undefined && HIGH_UP.has(act)) from.y -= THRONE.tall * Math.max(0, (shot.count ?? 1) - 1) * (act === 'dropped' || act === 'thud' ? 1 : 0);
    this.yaw = shot.yaw !== undefined ? THREE.MathUtils.degToRad(shot.yaw) : sheet.yaw !== undefined ? THREE.MathUtils.degToRad(sheet.yaw) : LYING.has(act) ? Math.PI / 2 : HIGH_UP.has(act) || target.distanceTo(from) < .5 ? 0 : aim;
    const rider = this.where(shot.rider ?? (round === 1 ? 'NE' : round === 2 ? things ? 'NW' : 'SE' : act === 'peek' ? [0, ROCK.top, ROCK.z + ROCK.r - 1] : dry || things ? 'C' : 'E'));
    this.king = { at: from.clone(), yaw: this.yaw, act: 'idle', t: 0, span: 1, serial: 0, from, target, side: shot.side ?? 1, count: shot.count ?? 1, swing: 0,
      look: rider.clone().add(new THREE.Vector3(0, 1.3, 0)), open: 'no', openAt: new THREE.Vector3(), openFor: 0,
      crown: shot.crown ?? (round === 1 ? 9 : round === 2 ? 6 : round === 3 ? 3 : 0), staff: 'hand', staffHead: new THREE.Vector3(), wade: 0, shown: !beasts && !things };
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
    else this.focus.copy(from).y += LYING.has(act) ? .5 : SEATED.has(act) ? 1.7 : act === 'winded' || act === 'crowned' ? 1.6 : 2.8;
    this.lens.at.copy(this.focus); if (beasts) this.lens.at.z = 0;
    else if (HIGH_UP.has(act)) { this.lens.at.set(0, water + LOG.out + 2.4, -7.5); this.lens.down = 26; this.lens.far = 29; }
    else if (LYING.has(act) || act === 'topple') { this.lens.at.set(0, water + 1.5, act === 'topple' ? -5 : LANE.z); this.lens.down = 34; }
    else if (LEAPING.has(act)) this.lens.down = 48;
    this.begin(); this.write(0);
  }

  /** The act it is in follows on the one that was asked for. */
  private get later(): boolean { return this.phase >= this.acts.length - this.more; }
  private where(p: P3 | string | THREE.Vector3): THREE.Vector3 {
    if (typeof p !== 'string') return p instanceof THREE.Vector3 ? p.clone() : vec(p);
    const s = this.stools.find(o => o.name === p); if (!s) throw new Error(`there is no stool "${p}": ${this.stools.map(o => o.name).join(' ')}`); return s.at.clone();
  }

  /** A fixed step. */
  step(dt: number): void {
    const s = this.scene; s.events.length = 0; s.time += dt; this.t += dt; this.inAct += dt;
    this.cut = false; const now = this.acts[this.phase];
    if (this.phase < this.acts.length - 1 && this.inAct >= now.span - 1e-6) { this.inAct -= now.span; this.phase++; if (this.later && !this.beasts && !this.things) this.goesOn(now.act); this.begin(); }
    this.write(dt);
    for (const w of s.waves) w.r += w.speed * dt;
    for (let i = s.waves.length - 1; i >= 0; i--) if (s.waves[i].r > s.waves[i].reach) s.waves.splice(i, 1);
  }

  /** The next of a row of acts: from where he is, if it is an act for there; or else where it belongs, and everything with him. */
  private goesOn(before: string): void {
    const act = this.acts[this.phase].act as KingAct, sheet = KING_SHEETS[act], k = this.king, s = this.scene,
      where = (a: string): string => LYING.has(a) ? 'lane' : HIGH_UP.has(a) ? 'throne' : a === 'marooned' ? 'bank' : `${KING_SHEETS[a as KingAct].round === 1 ? 'sand' : 'logs'}`;
    if (where(act) !== where(before)) {
      const next = new ReviewFight({ part: 'king', act, lead: false }).scene; s.round = next.round; k.from.copy(next.king.from); k.target.copy(next.king.target); this.yaw = next.king.yaw;
      k.crown = Math.min(k.crown, next.king.crown); Object.assign(s.water, next.water);
      next.stools.forEach((o, i) => { const { at, ...more } = o; Object.assign(this.stools[i], more); this.stools[i].at.copy(at); }); this.rest = next.stools.map(o => o.at.y); s.waves.length = 0;
      this.cut = true; return;
    }
    const here = this.stools.find(o => Math.hypot(o.at.x - k.at.x, o.at.z - k.at.z) < .1); k.from.copy(k.at); if (here && where(act) === 'logs') k.from.y = this.rest[here.id]; k.target.copy(k.from);
    if (sheet.to !== undefined) {
      k.target.copy(this.where(sheet.to)); if (k.target.distanceTo(k.from) < .5 || (act === 'squeeze' && k.target.distanceTo(k.from) < 1)) k.target.copy(this.where(sheet.from ?? sheet.to));
      if (k.target.distanceTo(k.from) > .5) this.yaw = Math.atan2(k.target.x - k.from.x, k.target.z - k.from.z);
    }
  }

  /** An act begins: what it sets off. */
  private begin(): void {
    const { act, span } = this.acts[this.phase], k = this.king, s = this.scene, tell = (kind: TideEventKind, at: THREE.Vector3, power = 1): void => { s.events.push({ kind, at: at.clone(), power }); };
    if (this.things) return; if (this.beasts) { for (const g of this.groms.slice(0, this.pack)) { g.act = act as GromAct; g.t = this.inAct; g.span = span; g.serial++; } return; }
    k.act = act as KingAct; k.t = this.inAct; k.span = span; k.serial++;
    const ring = (kind: WaveState['kind'], at: THREE.Vector3, speed: number, reach: number): void => {
      s.waves.push({ id: ++this.wave, kind, x: at.x, z: at.z, r: 1.2, speed, deep: .4, tall: kind === 'sand' ? .55 : .5, reach, hurts: kind !== 'splash' });
    };
    if (act === 'slam') tell('slam', k.target); if (act === 'wedged') tell('wedge', k.target); if (act === 'pat') tell('pat', k.at, .5); if (act === 'sweep') tell('whoosh', k.at);
    if (act === 'land') { tell('land', k.target); ring('splash', k.target, 11, 9); }
    if (act === 'boom') { tell('boom', k.at); ring(s.round === 1 ? 'sand' : 'swell', k.at, s.round === 1 ? 16 : 12, 12); } if (act === 'sitBoom') { tell('boom', k.at); tell('tideIn', k.at); }
    if (act === 'floatBoom') { tell('boom', k.at); ring('swell', k.at, 12, 14); }
    if (act === 'spun' || act === 'crowned' || act === 'bounced') { tell('hit', k.at); if (k.crown > 0) { k.crown--; tell('crownOff', k.at); } } if (act === 'thud') tell('thud', k.at);
  }

  /** The scene as it stands at this moment. */
  private write(dt: number): void {
    const s = this.scene, k = this.king, t = this.inAct, { act, span } = this.acts[this.phase], u = Math.min(1, t / Math.max(.01, span)), marks: TideMark[] = s.marks; marks.length = 0;
    s.water.before = s.water.level; if (act === 'sitBoom') s.water.level += dt * 1.2 * (1 - u);
    if (act === 'swept') { s.water.level = Math.max(SEA.low, s.water.level - dt * 1.4); s.water.race = 5; for (const o of this.stools) if (o.kind === 'log') o.at.y = Math.max(0, s.water.level) + LOG.out; }
    if (this.beasts) return this.gromsAt(act as GromAct, t, u); if (this.things) return this.thingsAt(act, t, dt);
    k.t = t; const stool = this.stools.find(o => Math.hypot(o.at.x - k.target.x, o.at.z - k.target.z) < .1), top = s.round === 1 ? LOG.out : s.water.level + LOG.out;
    const mark = (kind: TideMark['kind'], at: THREE.Vector3, r: number, heat = u): void => { marks.push({ key: `${kind}`, kind, at: at.clone(), r, heat, turn: s.time * 3 }); };
    for (const o of this.stools) { o.rim = 'plain'; o.heat = 0; o.t += dt; if (this.later && o.state === 'whole' && act !== 'swept') o.at.y += THREE.MathUtils.clamp(this.rest[o.id] - o.at.y, -4 * dt, 4 * dt); }
    k.open = 'no'; k.openFor = 0; k.staff = staffOf(act, t, k.staff, s.round);
    // Where he is.
    if (act === 'squeeze') k.at.lerpVectors(k.from, k.target, smooth(u));
    else if (act === 'leap') { k.at.lerpVectors(k.from, k.target, u); k.at.y += 4 * 3.4 * u * (1 - u); }
    else if (act === 'land' || act === 'winded' || act === 'crowned') { k.at.copy(k.target); k.at.y = top - 2.5 * smooth(act === 'land' ? t / .4 : 1); if (stool) stool.at.y = k.at.y; }
    else if (act === 'flounder') { k.at.lerpVectors(k.from, k.target, smooth(u)); k.at.y = THREE.MathUtils.lerp(k.from.y, k.target.y, smooth((u - .66) / .3)); }
    else if (act === 'topple') { k.at.lerpVectors(k.from, k.target, smooth(u)); k.at.y = k.from.y + (k.target.y - k.from.y) * u * u + 2 * u * (1 - u); }
    else if (act === 'swept') { k.at.lerpVectors(k.from, k.target, u * u); k.at.y = s.water.level; }
    else if (act === 'bounced') { k.at.copy(k.from); k.at.y -= .7 * Math.exp(-3 * t) * Math.sin(Math.PI * Math.min(1, t * 3)); }
    else if (act === 'dropped' || act === 'thud') this.fall(act === 'thud' ? 1 : t, act === 'thud');
    else k.at.copy(k.from);
    k.wade = Math.max(0, s.water.level - k.at.y); k.yaw = this.yaw;
    // What he is aiming at, and what of him is open.
    if (act === 'slamUp') { mark('danger', k.target, 2.6); if (stool) { stool.rim = 'danger'; stool.heat = u; } }
    if (act === 'slam' || act === 'wedged' || act === 'freed') { const y = LOG.out + (.12 - LOG.out) * smooth(act === 'slam' ? t / .1 : 1); if (stool) stool.at.y = y; k.staffHead.set(k.target.x, y + .1, k.target.z); }
    if (act === 'wedged' || act === 'giveUp') k.staffHead.set(k.target.x, .22, k.target.z);
    if (act === 'wedged') { k.open = 'belly'; k.openAt.set(k.at.x + Math.sin(this.yaw) * .9, k.at.y + 2.7, k.at.z + Math.cos(this.yaw) * .9); k.openFor = span - t; mark('arcs', k.openAt, 2.1, 1); }
    if (act === 'pat' || act === 'crouch' || act === 'leap') {
      mark('danger', k.target, 2.6, act === 'pat' ? 0 : act === 'crouch' ? u * .55 : .55 + u * .45);
      for (const o of this.stools) if (o.kind === 'log' && o !== stool && o.at.distanceTo(k.target) < 9) { o.rim = 'chance'; o.heat = 1; } if (stool) { stool.rim = 'danger'; stool.heat = u; }
    }
    if (act === 'winded') { k.open = 'crown'; k.openAt.set(k.at.x, top + 2, k.at.z); k.openFor = span - t; mark('ripples', k.openAt, 1.5, 1); }
    if (act === 'afloat' || act === 'floatUp' || act === 'floatBoom') { k.open = 'navel'; k.openAt.copy(k.at).y += 1.72; k.openFor = 9; mark('ripples', k.openAt, 1.7, 1); }
    if (act === 'sweepUp') k.swing = this.yaw - k.side * 1.7;
    if (act === 'sweep') {
      k.swing = this.yaw - k.side * (1.7 - Math.PI * 2 * Math.min(1, t / .8));
      if (t < .8) marks.push({ key: 'edge', kind: 'edge', at: new THREE.Vector3(k.at.x, top, k.at.z), r: 8, heat: 1, turn: k.swing + k.side * 3.5 });
    }
    const nut = s.nuts[0]; nut.state = act === 'lobUp' ? 'held' : act === 'lob' ? 'air' : 'off'; nut.t = t;
    if (act === 'lob') {
      nut.at.copy(k.at).y += 5; nut.at.lerp(nut.to, Math.min(1, t)); nut.at.y += 9 * t * (1 - t); nut.spin = t * 7; mark('aim', nut.to, 1.6, Math.min(1, t));
    } else nut.at.copy(k.at).y += 5.6;
  }

  /** The bottom log of his throne goes; three tenths of a second later so does he. */
  private fall(t: number, down: boolean): void {
    const k = this.king, drop = Math.min(THRONE.tall, down ? 9 : 12 * Math.max(0, t - .3) ** 2), logs = this.stools.filter(o => o.kind === 'throne'), first = Math.min(2, Math.max(0, k.count - 1));
    k.at.copy(k.from); k.at.y -= drop;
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
    if (act === 'spunOut') { this.king.from.set(ROCK.x, SEAT, ROCK.z); this.fall(t, false); }
    if (act === 'coconut') {
      const to = nut.to.copy(this.where('E')), from = _v.set(ROCK.x, SEAT + 4.6, ROCK.z), k = t - .6; nut.state = k < 0 ? 'held' : k < 1 ? 'air' : 'burst'; nut.t = k < 0 ? t : k < 1 ? k : k - 1;
      nut.at.lerpVectors(from, to, Math.min(1, Math.max(0, k)));
      if (k > 0 && k < 1) { nut.at.y += 9 * k * (1 - k); nut.spin = k * 7; s.marks.push({ key: 'nut', kind: 'aim', at: to.clone(), r: 1.6, heat: k, turn: 0 }); }
    }
  }

  private gromsAt(act: GromAct, t: number, u: number): void {
    // (one act goes on where the one before has ended; and the whole way of them lies with its middle where it stands)
    const sheet = GROM_SHEETS[act as 'idle'], goes = (a: string): number => GROM_SHEETS[a as 'idle'].go ?? 0,
      far = this.acts.slice(0, this.phase).reduce((sum, a) => sum + goes(a.act), 0) - this.acts.reduce((sum, a) => sum + (goes(a.act) < 5 ? goes(a.act) : 0), 0) / 2;
    this.groms.slice(0, this.pack).forEach((g, i) => {
      const x = this.pack < 2 ? 0 : i ? 1.05 : -1.05; g.t = t; g.at.set(x, LOG.out, .2);
      const fly = act === 'hop' ? Math.max(0, (u - .37) / .63) : u, go = sheet.go ?? 0;
      const along = far + go * fly; g.at.x += Math.sin(g.yaw) * along; g.at.z += Math.cos(g.yaw) * along; g.at.y += 4 * (sheet.up ?? 0) * fly * (1 - fly);
      if (act === 'climb') { g.at.y = LOG.out - 1.9 * (1 - smooth(u / .7)); g.at.z = LOG.r + .35 - 1.4 * smooth((u - .6) / .4); }
      if (act === 'gulped') g.at.y = -2.4 * smooth((u - .3) / .7);
      if (act === 'perch' || act === 'cheer') g.at.y += .45 * Math.abs(Math.sin(t * 7));
      g.heat = act === 'crouch' ? u : act === 'lunge' ? 1 : 0;
    });
    if (act === 'heir') { const b = this.scene.band, g = this.groms[0]; b.state = t < .5 ? 'air' : 'worn'; b.at.copy(g.at).y += .35 + Math.max(0, .5 - t) * 8; }
  }
}

/** His staff as the fight has it: he loses it in round one. */
function staffOf(act: string, t: number, was: KingState['staff'], round: number): KingState['staff'] {
  return act === 'heap' || act === 'wake' ? 'heap' : act === 'rise' || act === 'slamUp' || act === 'sweepUp' || act === 'sweep' ? 'hand' : act === 'slam' || act === 'wedged' || act === 'spun' ? 'wedged'
    : act === 'freed' ? t < .3 ? 'wedged' : 'hand' : act === 'giveUp' || was === 'left' ? 'left' : round > 1 ? 'gone' : 'hand';
}
const _v = new THREE.Vector3();

function lead(act: GromAct): [GromAct, number][] {
  const out: [GromAct, number][] = []; for (let a = GROM_SHEETS[act as 'idle'].after; a; a = GROM_SHEETS[a as 'idle'].after) out.unshift([a, a === 'idle' ? .5 : GROM_SHEETS[a as 'idle'].span]); return out;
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
