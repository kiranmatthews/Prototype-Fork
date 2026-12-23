import { VOICE, type Cue, type Mouth, type SayOptions } from './types';
import { BUTTONS, CoachWatch, NO_PAD, thumbsToPad, type Air, type Button, type CoachPad, type CoachRider, type Thumbs } from './watch';

// THE FRIEND'S HEAD: when to talk, when to shut up, and what just went wrong. It reads numbers and answers with
// a line, a button to show, how fast the world should run, and (only once he has been asked) button presses of
// his own. It knows nothing of screens or sound and steps on the fixed clock, so a test can play a whole run.
//
// How he behaves, in order:
//   he says what is wanted before the player gets there, in one short sentence, and what he has begun he says to the end;
//   so nothing that can wait is begun when the next thing to be explained would come before it is over;
//   a mistake is answered once, a breath after it has played out, by its own cause, and never twice in the same words;
//   while he is still explaining one, the next is not counted: it was made without the advice;
//   after a second miss the world slows where the button is wanted;
//   after a third he offers to press the buttons for this one. Whoever just keeps going, or lets go altogether, has said yes; a button means no;
//   but he does not watch it go wrong for ever: the second time he says so, he does it.
// Stories and praise wait for a quiet moment that is long enough for them, and when he has been talking a lot he keeps
// them to himself. What the player has already done by himself is not explained to him, and somebody who plainly knows all this
// is left alone.

/** Lines that mean the same thing, gentlest first. He takes the next he has not used. */
export type Pool = readonly string[];

export interface Place {
  /** Metres along the course. */
  at: number;
  /** The course runs along +X here: the stick's way on is right. */
  sideways: boolean;
  /** He has his board. */
  board: boolean;
  /** Checkpoints opened so far. */
  saves: number;
}

export interface Now extends Place {
  rider: CoachRider;
  pad: CoachPad;
  hands: CoachWatch;
  /** Seconds in this lesson, and how often it has gone wrong. */
  t: number;
  tries: number;
  /** Seconds since he last said anything; nothing while he is about to. */
  quiet: number;
  /** Seconds since he said this line; Infinity if he never has. */
  ago(id: string): number;
  /** They have played all this through before. */
  before: boolean;
  /** This is not the first run of this visit. */
  back: boolean;
  /** What this lesson is about is no news to them: they have done it already, or plainly know it all. */
  knows: boolean;
  /** True once, when `on` has held for `seconds` without a break, and then every `again` seconds. He does not count while he is
   *  talking you through it. */
  held(name: string, on: boolean, seconds: number, again?: number): boolean;
}

export interface Lesson {
  id: string;
  /** The stretch of the course it belongs to, in metres. */
  from: number;
  to: number;
  /** Where the thumbs will be wanted. It then begins sooner than `from`, by the player's own pace: so soon that the words are
   *  over `lead` seconds before he is there. (Less than nothing: they may still be going when a wall has stopped him.) */
  spot?: number;
  lead?: number;
  /** Nobody gets there faster than this, whatever he is doing now: the ground slows him down on the way. */
  pace?: number;
  /** Said on the way there, or this many seconds after the lesson has begun. */
  ask?: Pool | ((now: Now) => Pool | null);
  askAfter?: number;
  /** It is happening this very moment: no more explaining. */
  doing?: (now: Now) => boolean;
  /** It is only taught while this holds (a log to grind, once he is on his board). */
  when?: (now: Now) => boolean;
  /** He has shown he can do this already, asked as he gets there: then it is `brief`, or nothing, and no button on the screen. */
  known?: (now: Now) => boolean;
  brief?: Pool;
  /** Said one after the other while nothing is being tried, the first after `patience` seconds. (null: nothing is wanted of him just now.) */
  nudges?: Pool | ((now: Now) => Pool | null);
  patience?: number;
  /** What the thumbs should do right now. */
  cue?: (now: Now) => Cue | null;
  /** Words while it is happening: "keep holding... and let go!" */
  live?: (now: Now) => Pool | null;
  /** All of those words: they are made ready as the lesson begins, for they cannot wait. */
  lives?: Pool;
  /** Seconds before the same words may be said again, where the moment comes round again. */
  liveAgain?: number;
  /** Seconds these words may wait for the end of what he is saying, for as long as they are still true. (Otherwise it is now or never.) */
  liveFor?: number;
  /** What just went wrong, by name. `air` is the trip through the air that ended on this very step. */
  wrong?: (now: Now, air: Air | null) => string | null;
  fixes?: Readonly<Record<string, Pool>>;
  passed: (now: Now) => boolean;
  praise?: Pool | ((now: Now) => Pool);
  /** Seconds of nothing before the praise: some things want a silence first. */
  after?: number;
  /** How fast the world should run now, once this has gone wrong twice, or `slowAfter` times (1 is as ever). */
  slow?: (now: Now) => number;
  slowAfter?: number;
  /** How the friend plays it. */
  drive?: (now: Now) => Thumbs;
  /** It may be needed more than once: every time he gets into it, it is still to be done. */
  again?: boolean;
}

/** Something he says in passing, once: when there is time for it before the next thing he has to explain. */
export interface Remark {
  id: string; from: number; to: number; say: Pool;
  /** What he noticed. It is worth saying for `fresh` seconds from then on. */
  when?: (now: Now) => boolean;
  fresh?: number;
  /** Seconds of silence it wants before it. */
  rest?: number;
  /** Part of the story: said however much he has been talking, and through a tumble. */
  story?: boolean;
  /** Also while something is being tried. */
  during?: boolean;
}

export interface Script {
  lessons: readonly Lesson[];
  remarks: readonly Remark[];
  /** Somebody who has done this and this without being told does not need him: he says so, and stops explaining. */
  expert: (now: Now, results: ReadonlyMap<string, Result>) => boolean;
  /** What he says anywhere. */
  any: { died: Pool; offer: Pool; take: Pool; back: Pool; yours: Pool; relief: Pool; expert: Pool; wrong: (now: Now, air: Air | null) => string | null; fixes: Readonly<Record<string, Pool>>;
    /** What he has just landed, and how to cheer it: the first way to say it that he has not used yet, and none once he has used them all. */
    cheer?: (now: Now, air: Air) => Pool;
    /** Those of them that keep him from getting on. Told so this often, he is offered a hand, as with anything else. */
    stuck: readonly string[];
    /** What the thumbs should do right now, whatever is being taught here (he hangs from an edge). It goes first. */
    cue?: (now: Now) => Cue | null };
}
/** How a lesson was got through: on his own, with help, by the friend, or walked past. */
export type Result = 'alone' | 'helped' | 'played' | 'past';

/** What this device already knows (firstSteps.ts). */
export interface Memory { readonly done: boolean }

const SLOW_AFTER = 2, OFFER_AFTER = 3, OFFER_STANDS = 8, HANDS_OFF = 1.1, HANDS_ON = [.22, .7], REPEAT = 24, SAME_FAULT = 2.5, SINK_IN = .4, DRIVE_LIMIT = 16, HAMMERING = 2.5;
/** A breath before he answers a mistake: long enough to have seen it, and for the player to know it by himself. */
const BREATH = .45;
/** The share of a sentence that is left once the button in it has been named: what is begun from then on is a try. */
const NAMED = .35;
/** Seconds of pushing at a thing after which somebody is stuck at it. */
const STUCK = .8;
/** Talk weighs what it lasts and is forgotten half as fast. Over this he keeps to what is needed. */
const TALKATIVE = 7;
/** Seconds between the last word and the moment for the thumbs: time to take it in, too short to forget it. And the slowest
 *  pace he counts with: somebody who dawdles is told when he is near, not when he is at last on his way. */
const LEAD = 1, SLOWEST = 4.5;
/** The breath he takes between two lines (voice.ts). */
const BETWEEN = .3;

export class CoachBrain {
  readonly hands = new CoachWatch();
  /** The button to show beside him. */
  cue: Cue | null = null;
  /** How fast the world should run, eased: 1 is as ever. */
  scale = 1;
  /** The friend has the controls: these go in on the next step instead of the player's, until it is null again. */
  driving: CoachPad | null = null;
  /** Which lesson he is in. */
  lesson: Lesson | null = null;
  /** Lessons done with, and how. */
  readonly results = new Map<string, Result>();
  /** What he did himself in an earlier run of this visit: he need not be taught it again. */
  private readonly learned = new Set<string>();
  /** For tests and the debug readout: every mistake noticed, in order. */
  readonly faults: string[] = [];
  offered = false;
  private offeredAt = -99; private offers = 0;
  /** A correction is waiting to be said, or being said; and when the last one ended. */
  private explaining = false; private explainedAt = -99;
  private urging = false;
  /** What this very moment calls for. */
  private wanted: Pool | null = null;

  private clock = 0;
  private readonly used = new Map<string, { times: number; at: number }>();
  private readonly timers = new Map<string, number>();
  /** How often each lesson has gone wrong so far: a trip back to the checkpoint forgets nothing. */
  private readonly missed = new Map<string, number>();
  private readonly remarked = new Set<string>();
  private readonly noticed = new Map<string, number>();
  /** Things he is about to say. */
  private soon: { at: number; say: () => void }[] = [];
  private load = 0;
  /** The player knows all this. */
  private expert = false;
  private asked = false;
  private spokeFirst = false;
  private nudged = 0;
  private nudgeAt = 0;
  private lastFault = ''; private faultAt = -99;
  private lastAirs = 0;
  private drove = 0;
  private overridden = 0;
  /** Buttons that were down already when he took over: holding on to those is not wanting it back. */
  private readonly kept = new Set<Button>();
  private was = { state: '', driving: false };
  /** Metres a second along the course, lately; and where he was when this lesson began. */
  private pace = 0; private lastPlace = NaN; private entered = 0;
  /** This lesson is no news to him. */
  private knows = false;
  private readonly now: Now;

  constructor(private readonly script: Script, private readonly mouth: Mouth, private readonly memory: Memory) {
    this.now = { at: 0, sideways: false, board: false, saves: 0, before: memory.done, back: false, knows: false, rider: null!, pad: NO_PAD, hands: this.hands, t: 0, tries: 0, quiet: 0, ago: id => this.clock - (this.used.get(id)?.at ?? -Infinity), held: (name, on, seconds, again = Infinity) => {
      const before = this.timers.get(name) ?? 0, after = on ? before + (this.explaining ? 0 : this.dt) : 0;
      this.timers.set(name, after);
      return after >= seconds && (before < seconds || Math.floor((after - seconds) / again) > Math.floor((before - seconds) / again));
    } };
  }
  private dt = 1 / 120;

  /** After the player's own step. `pad` is what the player's hands did, even while the friend has the controls. */
  step(dt: number, rider: CoachRider, pad: CoachPad, place: Place): void {
    this.dt = dt; this.clock += dt;
    const { now, hands, was } = this;
    Object.assign(now, place, { rider, pad });
    hands.step(dt, rider, this.driving ?? pad, place.sideways);
    now.t += dt; now.quiet = this.explaining || this.soon.length ? 0 : this.mouth.quietFor;
    this.load = Math.max(0, this.load + (this.mouth.speaking ? dt : -dt / 2));
    const back = was.state === 'dead' && rider.state !== 'dead';
    if (back) { hands.reset(); this.timers.clear(); }
    const air = hands.airs !== this.lastAirs ? hands.lastAir : null;
    this.lastAirs = hands.airs;
    const went = (place.at - this.lastPlace) / dt; // (a warp is no way of walking)
    this.lastPlace = place.at;
    if (Math.abs(went) < 60) this.pace += (Math.max(0, went) - this.pace) * (1 - Math.exp(-dt * 4));

    this.enter(this.lessonAt(place.at));
    // (Got past it, stepped back, and stands before it again: then it is still to be done, and he helps with it as he did before.)
    if (this.lesson && this.results.has(this.lesson.id) && now.t > 4 && this.pace < 1 && !this.lesson.passed(now)) this.results.delete(this.lesson.id);
    if (this.soon.length) { const due = this.soon.filter(s => s.at <= this.clock); this.soon = this.soon.filter(s => s.at > this.clock); for (const s of due) s.say(); }
    const lesson = this.lesson, open = lesson !== null && !this.results.has(lesson.id);
    if (air && !this.driving) this.cheer(this.script.any.cheer?.(now, air) ?? []);
    this.remark(open);
    if (rider.state === 'dead' && was.state !== 'dead') this.fail('died', this.script.any.died, null, true);
    if (open && lesson.passed(now)) this.pass(lesson);
    else if (rider.state !== 'dead') {
      if (open) this.teach(lesson, air);
      if (!this.driving) this.anywhere(air, open ? lesson : null);
    }
    const still = lesson !== null && !this.results.has(lesson.id);
    this.takeOver(still ? lesson : null, pad);
    this.cue = this.script.any.cue?.(now) ?? (still && this.showing(lesson) ? lesson.cue?.(now) ?? null : null);
    const wanted = still && !this.driving && now.tries >= (lesson.slowAfter ?? SLOW_AFTER) ? lesson.slow?.(now) ?? 1 : 1;
    this.scale += (wanted - this.scale) * (1 - Math.exp(-dt * (wanted < this.scale ? 30 : 9)));
    if (Math.abs(this.scale - 1) < .004) this.scale = 1;
    was.state = rider.state; was.driving = this.driving !== null;
  }

  /** The whole course again from the top: he has seen it now, and says less. */
  restart(): void {
    for (const [id, how] of this.results) if (how === 'alone' || how === 'helped') this.learned.add(id);
    this.results.clear(); this.missed.clear(); this.timers.clear(); this.remarked.clear(); this.noticed.clear(); this.hands.again();
    this.soon = []; this.explaining = this.urging = false; this.load = 0;
    this.lesson = null; this.driving = null; this.offered = false; this.cue = null; this.scale = 1; this.was.state = '';
    this.pace = this.entered = 0; this.lastPlace = NaN;
  }

  private knowing(lesson: Lesson): boolean { return this.memory.done || this.expert || this.learned.has(lesson.id) || lesson.known?.(this.now) === true; }

  private lessonAt(at: number): Lesson | null {
    let found: Lesson | null = null;
    const busy = this.lesson !== null && at < this.lesson.to && !this.results.has(this.lesson.id);
    for (const lesson of this.script.lessons) {
      // One thing at a time: the next does not begin early while this one is still to be done.
      const from = lesson === this.lesson ? Math.min(lesson.from, this.entered - 3) : busy ? lesson.from : this.beginning(lesson);
      if (at >= from && at < lesson.to && lesson.when?.(this.now) !== false) found = lesson;
    }
    return found;
  }

  /** What he would explain it with, if it needs explaining. */
  private opening(lesson: Lesson): string | null {
    if (this.results.has(lesson.id) || this.knowing(lesson)) return null;
    return (typeof lesson.ask === 'function' ? lesson.ask(this.now) : lesson.ask)?.[0] ?? null;
  }

  /** Where he has to start talking to be done in time, as fast as the player is going now, and when he has said what he is saying. */
  private beginning(lesson: Lesson, left = this.mouth.left): number {
    const words = lesson.spot === undefined ? null : this.opening(lesson);
    return words === null ? lesson.from : Math.min(lesson.from, lesson.spot! - Math.min(lesson.pace ?? Infinity, Math.max(SLOWEST, this.pace)) * (left + this.mouth.takes(words) + (lesson.lead ?? LEAD)));
  }

  /** Is there time for this before the next thing that has to be explained? He would not break off for it. */
  private room(words: Pool): boolean {
    const { now, lesson } = this, id = this.pick(words);
    if (id === null) return false;
    const takes = this.mouth.left + this.mouth.takes(id) + BETWEEN;
    if (lesson && !this.asked && this.opening(lesson) !== null && (lesson.askAfter ?? 0) - now.t < takes) return false;
    const next = this.script.lessons.find(l => l.from > now.at && l !== lesson && this.opening(l) !== null);
    return !next || (this.beginning(next, 0) - now.at) / Math.max(3, Math.min(next.pace ?? Infinity, this.pace)) > takes;
  }

  private enter(lesson: Lesson | null): void {
    if (lesson === this.lesson) return;
    const left = this.lesson, gone = left !== null && (this.now.at >= left.to || (lesson !== null && lesson.from > left.from));
    if (left && !this.results.has(left.id)) {
      if (left.passed(this.now) || (gone && this.driving)) this.pass(left);
      else if (gone) this.results.set(left.id, 'past'); // gone by without ever needing it: no comment
    }
    this.lesson = lesson; this.entered = this.now.at;
    if (lesson?.again) this.results.delete(lesson.id);
    this.now.t = this.nudged = this.nudgeAt = 0; this.now.before = this.memory.done; this.now.back = this.learned.size > 0;
    this.now.tries = lesson ? this.missed.get(lesson.id) ?? 0 : 0;
    this.asked = this.spokeFirst = this.offered = false; this.offers = 0; this.driving = null; this.lastFault = '';
    this.explainedAt = Math.min(this.explainedAt, this.clock - SINK_IN);
    this.timers.clear(); this.wanted = null;
    this.knows = this.now.knows = lesson !== null && this.knowing(lesson);
    if (lesson) this.mouth.warm([lesson.brief, lesson.ask, lesson.lives, lesson.praise, ...Object.values(lesson.fixes ?? {}), lesson.nudges].flatMap(pool => typeof pool === 'function' ? [] : pool ?? []));
  }

  private teach(lesson: Lesson, air: Air | null): void {
    const { now, hands, mouth } = this;
    const here = (): boolean => this.lesson === lesson && !this.results.has(lesson.id) && lesson.doing?.(now) !== true;
    if (!this.asked && now.t > (lesson.askAfter ?? 0)) {
      this.asked = true;
      const ask = typeof lesson.ask === 'function' ? lesson.ask(now) : lesson.ask;
      const words = this.knows ? lesson.brief ?? null : ask ?? null;
      if (words && !now.tries) this.spokeFirst = this.lecture(words, { priority: VOICE.teach, ttl: 5, still: here });
    }
    if (this.driving) return;
    this.wanted = this.leftToHim ? null : lesson.live?.(now) ?? null;
    this.urge(this.wanted, lesson.liveAgain, lesson.liveFor);
    const fault = lesson.wrong?.(now, air && air.t <= now.t ? air : null) ?? null; // a jump that began before this was asked of him is no try at it
    if (fault) { this.fail(fault, lesson.fixes?.[fault] ?? [], air); return; }
    // Nothing is being tried, or nothing comes of it: say it another way. Longer each time, and never on top of anything.
    const said = typeof lesson.nudges === 'function' ? lesson.nudges(now) : lesson.nudges, ways = said ?? [], nudges = Math.min(ways.length, this.carried ? 1 : 9), patience = (lesson.patience ?? 4.5) + Math.min(this.nudged, nudges) * 2;
    // (Pushing at something that does not give is waited out half as long: there is nothing in it to be found out.)
    if (said === null || now.rider.state === 'hang' || this.offered || this.explaining || mouth.quietFor <= Math.min(patience, hands.jammed > STUCK ? .5 : 9) || Math.min(now.t - this.nudgeAt, Math.max(hands.idle, hands.stuck, hands.jammed * 2)) <= patience) return;
    this.nudgeAt = now.t; this.nudged++;
    // Said every way there is, and he is still at it: that is where a friend holds out a hand. (Nobody there? Then he waits.)
    if ((this.nudged > nudges || !this.lecture(ways, { priority: VOICE.nudge, ttl: 1, still: here })) && this.nudged > 1 && lesson.drive && (hands.idle < 2 || hands.idle < 15 && BUTTONS.some(b => hands.buttons[b].since < now.t))) this.offer(here);
  }

  /** He has said that he would press it, and since then nobody else has: it is up to him now, and what goes wrong is not the player's doing. */
  private get leftToHim(): boolean {
    const { jump, grab, spin, grind } = this.hands.buttons;
    return this.offered && !jump.down && !grab.down && !spin.down && !grind.down && Math.min(jump.since, grab.since, spin.since, grind.since) > this.clock - this.offeredAt;
  }

  /** Somebody he has played a few things for already is not kept waiting for the next. */
  private get carried(): boolean { let n = 0; for (const how of this.results.values()) n += +(how === 'played'); return n > 1; }

  /** A word for this very moment, one at a time, and as often as the moment comes back. */
  private urge(words: Pool | null, again = 9, waits = 0): void {
    if (!words || this.urging || words.some(id => this.now.ago(id) < again)) return;
    this.urging = true;
    if (!this.tell(words, { priority: VOICE.live, ttl: Math.max(.15, waits), cooldown: again, still: waits ? () => this.wanted?.some(id => words.includes(id)) === true : undefined, done: () => { this.urging = false; } })) this.urging = false;
  }

  private offer(still?: () => boolean): void {
    this.explain(this.script.any.offer, still, () => { this.offered = true; this.offers++; this.offeredAt = this.clock; this.timers.delete('hands off'); });
  }

  /** What to do. Until the button has been named, he counts nothing against anybody. */
  private lecture(words: Pool, options: SayOptions): boolean {
    const takes = this.mouth.takes(this.pick(words) ?? '');
    const told = this.tell(words, { ...options, done: how => { this.explaining = false; if (how !== 'dropped') this.explainedAt = this.clock - takes * NAMED; } });
    this.explaining = told;
    return told;
  }

  /** What went wrong, a breath later. */
  private explain(words: Pool, still?: () => boolean, said?: () => void): void {
    this.explaining = true;
    this.soon.push({ at: this.clock + BREATH, say: () => {
      if (still?.() !== false && this.lecture(words, { priority: VOICE.fix, ttl: 2.8, still })) said?.(); else this.explaining = false;
    } });
  }

  /** Things worth a word wherever they happen. */
  private anywhere(air: Air | null, lesson: Lesson | null): void {
    const { any } = this.script, fault = any.wrong(this.now, air);
    if (!fault || this.explaining || this.clock - this.faultAt < SAME_FAULT) return;
    this.faults.push(fault); this.faultAt = this.clock; this.lastFault = fault;
    // (It holds up the lesson as well: these count together with what is said about that.)
    if (lesson?.drive && any.stuck.includes(fault) && ++this.nudged >= OFFER_AFTER - +this.carried) this.offer(() => this.lesson === lesson && !this.results.has(lesson.id));
    else this.explain(any.fixes[fault] ?? []);
  }

  /** One mistake, named. */
  private fail(fault: string, words: Pool, air: Air | null, always = false): void {
    const { now } = this, lesson = this.lesson, began = this.clock - (air?.t ?? SINK_IN);
    if (!always && (this.explaining || this.leftToHim || began < this.explainedAt)) return;
    if (fault === this.lastFault && this.clock - this.faultAt < (air ? .4 : SAME_FAULT)) return;
    this.lastFault = fault; this.faultAt = this.clock; this.faults.push(fault);
    if (this.driving) this.driving = null;
    now.tries++; this.offered = false;
    if (lesson) this.missed.set(lesson.id, now.tries);
    // (Somebody who does it over and over, and wrong, is told in the middle of it: there is no other time.)
    const still = lesson ? () => this.lesson === lesson && !this.results.has(lesson.id) && (now.tries >= OFFER_AFTER || lesson.doing?.(now) !== true) : undefined;
    const enough = now.tries - OFFER_AFTER + +this.carried;
    if (lesson?.drive && enough >= 0 && enough % 2 === 0 && !this.results.has(lesson.id)) this.offer(still);
    else if (!this.knows || now.tries > 1 || always || this.hands.jammed > STUCK) this.explain(words, always ? undefined : still); // once is no reason to tell somebody who knows
  }

  private pass(lesson: Lesson): void {
    const played = this.driving !== null, tries = this.missed.get(lesson.id) ?? 0, { any } = this.script;
    this.results.set(lesson.id, played ? 'played' : tries ? 'helped' : 'alone');
    this.offered = false; this.soon = []; this.explaining = false; this.wanted = null;
    if (played) { this.tell(any.back, { priority: VOICE.fix, ttl: 1.5 }, true); return; } // (once in so many words; after that he just lets go)
    if (!this.expert && !this.memory.done && this.script.expert(this.now, this.results)) { this.expert = true; this.soon.push({ at: this.clock + .8, say: () => void this.tell(any.expert, { priority: VOICE.teach, ttl: 2 }) }); return; }
    // The praise that belongs to it, or relief where it was hard work. Not every time: it would stop meaning anything.
    const relief = tries >= 2, own = (typeof lesson.praise === 'function' ? lesson.praise(this.now) : lesson.praise) ?? [];
    if (!relief && (!own.length || this.load > TALKATIVE && lesson.after === undefined)) return;
    const words = relief && lesson.after === undefined ? [...any.relief, ...own] : own;
    this.soon.push({ at: this.clock + (lesson.after ?? .1), say: () => { if (this.room(words)) this.tell(words, { priority: VOICE.praise, ttl: 1.5 }, true); } });
  }

  private takeOver(lesson: Lesson | null, pad: CoachPad): void {
    // Pushing on the way it goes is not taking it back: that is all he asked of the player.
    const { now } = this, [along, across] = now.sideways ? [pad.moveX, pad.moveY] : [pad.moveY, pad.moveX], steering = along > .3 && Math.abs(across) < .6;
    for (const button of this.kept) if (!pad[`${button}Held`]) this.kept.delete(button);
    const touched = Math.hypot(along, across) > .3 && !steering || BUTTONS.some(button => pad[`${button}Held`] && !(this.driving && this.kept.has(button)));
    if (!lesson?.drive) { this.driving = null; return; }
    if (this.driving) {
      this.drove += this.dt; this.overridden = touched ? this.overridden + this.dt : 0;
      // He wants it back: it is his at once, and no hard feelings.
      const wanted = this.overridden > HANDS_ON[+(this.offers > 1)];
      if (wanted || this.drove > DRIVE_LIMIT) {
        this.driving = null; this.offered = false;
        if (wanted) this.tell(this.script.any.yours, { priority: VOICE.fix, ttl: .8 });
        return;
      }
    // Somebody who only hammers the buttons is not trying anything he could be kept from. And where it has been offered before, he waits less for a yes.
    } else if (!(this.offered &&= this.explaining || this.clock - this.offeredAt < OFFER_STANDS) || !now.held('hands off', (this.offers > 1 && along > -.3 || now.hands.hammer > HAMMERING || !touched && (now.rider.grounded || now.rider.vertAir || steering)) && !now.rider.tumbling && !this.mouth.busy, HANDS_OFF / this.offers ** 2)) return;
    else { this.drove = this.overridden = 0; this.kept.clear(); for (const button of BUTTONS) if (pad[`${button}Held`]) this.kept.add(button); if (!steering) this.tell(this.script.any.take, { priority: VOICE.teach, ttl: 1 }); }
    this.driving = thumbsToPad(lesson.drive(now), now.sideways, this.driving ?? NO_PAD);
  }

  /** The button stays off the screen for somebody who does not need it. */
  private showing(lesson: Lesson): boolean {
    const { now, hands } = this;
    if (this.driving) return true;
    if (this.knows) return now.tries > 0 || Math.max(hands.idle, hands.stuck) > 3;
    return this.spokeFirst || !lesson.ask || now.t > .6;
  }

  private cheer(words: Pool): void { if (words.length && !this.mouth.busy && !this.soon.length && this.room(words)) this.tell(words, { priority: VOICE.praise, ttl: .8 }, true); }

  private remark(open: boolean): void {
    const { now, mouth } = this, trying = open && (!this.knows || now.tries > 0);
    if (this.driving) return; // (while he plays it himself he says what he is doing, and no more)
    for (const r of this.script.remarks) {
      if (this.remarked.has(r.id) || now.at < r.from || now.at >= r.to) continue;
      const seen = this.noticed.get(r.id) ?? (r.when && !r.when(now) ? null : this.clock);
      if (seen === null) continue;
      this.noticed.set(r.id, seen);
      if (this.clock - seen > (r.fresh ?? 99)) { this.remarked.add(r.id); continue; } // its moment has passed
      if (mouth.busy || this.soon.length || mouth.quietFor < (r.rest ?? 1) || (open && !r.story && this.hands.jammed > .3) || (trying && !r.during) || (!r.story && this.load > TALKATIVE) || !this.room(r.say)) continue;
      this.remarked.add(r.id); // (if he does get it out)
      if (this.tell(r.say, { priority: VOICE.chat, ttl: .5, done: how => { if (how === 'dropped') this.remarked.delete(r.id); } }, true)) return;
    }
  }

  /** The first of these that he has not used, or the least used once he has used them all. */
  private pick(pool: Pool): string | null {
    let best: string | null = null, least = Infinity;
    for (const id of pool) { const times = this.used.get(id)?.times ?? 0; if (times < least) { least = times; best = id; } }
    return best;
  }

  /** Say one of these. */
  private tell(pool: Pool, options: SayOptions, fresh = false): boolean {
    const best = this.pick(pool);
    if (best === null) return false;
    const last = this.used.get(best);
    // Out of ways to put it. Better nothing than the same words again.
    if (last && (fresh || this.clock - last.at < (options.cooldown ?? REPEAT))) return false;
    const id = best;
    if (!this.mouth.say(id, { ...options, done: how => {
      // Its moment passed before he could say it: it is as good as new.
      if (how === 'dropped') { if (last) this.used.set(id, last); else this.used.delete(id); }
      options.done?.(how);
    } })) return false;
    this.used.set(id, { times: (last?.times ?? 0) + 1, at: this.clock });
    return true;
  }
}
