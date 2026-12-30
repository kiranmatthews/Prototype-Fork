// The rider's scripts. A leg is a generator over the verbs of a Rider: it asks for one stick-and-buttons sample per step and
// reads what the last one did. Nothing here places him, pushes him or skips anything. Runs in Node and in the page alike.
//
//   export const legs = [{ name: 'Over the vent', from: 0, to: 26, *go(r) {
//     yield* r.jump(14, { hold: 4 });          // run on, leave the ground at station 14, run on till he stands again
//     yield* r.run(26);
//   } }];
import { clamp, lerp } from './kit.mjs';

export const DT = 1 / 60;
const HELD = ['jump', 'spin', 'grind', 'grab', 'transfer'], near = (v, m) => Math.max(-m, Math.min(m, v)), round = v => Math.round(v * 100) / 100;
export class LegError extends Error {}

/** What a leg works with. Stations, offsets and heights are those of the section the leg belongs to. */
export class Rider {
  constructor(run) { this.run_ = run; this.p = run.p; this.l = run.l; this.doing = 'start'; }
  // --- what he is doing now ---
  get s() { return this.run_.S - this.leg.section.from; }
  get u() { return this.run_.u; }
  /** Metres above the line under him, and above the start of the section. */
  get up() { return this.run_.up; }
  get y() { return this.p.pos.y - this.run_.line.h(this.leg.section.from); }
  /** Station of a mark that the section set in lay(). A leg written on marks follows the drawing when it changes. */
  m(name) { const { section } = this.leg, s = this.run_.line.marks[`${section.key}/${name}`]; if (s === undefined) throw Error(`${section.key}: no mark "${name}"`); return s - section.from; }
  get speed() { return Math.abs(this.p.speed); }
  get board() { return !!this.p.freeSkate; }
  get clock() { return this.l.time; }
  get beat() { return this.run_.pulse.beat; }
  get bar() { return this.run_.pulse.bar; }
  get boxes() { return this.run_.boxes(); }
  get all() { return !!this.run_.options.all; }
  get trial() { return !!this.run_.options.trial; }
  /** ground, air, ladder, rope, rail, hang, kite, or the game's own word. */
  get on() { const p = this.p; return p.kiteFlying ? 'kite' : p.state === 'rope' ? p.heldLadder ? 'ladder' : 'rope' : p.state === 'grind' ? 'rail' : p.state === 'ride' ? p.grounded ? 'ground' : 'air' : p.state; }
  /** Seconds since `at` last came round, in turns of `period`. */
  since(at = 0, period = this.bar) { return (((this.clock - at) % period) + period) % period; }
  fail(why) { throw new LegError(why); }
  say(text) { this.doing = text; this.run_.move(text); }
  /** One step of input. `aim` is a world direction; x and y are the stick as it is held. */
  *hold(go = {}) { this.run_.go = go; yield; }

  /** World direction to a point a little way on along the course, `u` metres right of the line. */
  toward(to, u = 0) {
    const { line, options } = this.run_, S = this.run_.S, goal = this.leg.section.from + to, way = Math.sign(goal - S) || 1, off = typeof u === 'function' ? u(this.s) : u;
    const ahead = options.keys ? Math.max(1.3, this.speed * .18) : Math.max(2.2, this.speed * .32), at = clamp(S + way * ahead, 0, line.length), [x, , z] = line.world(at, off), dx = x - this.p.pos.x, dz = z - this.p.pos.z, d = Math.hypot(dx, dz) || 1;
    return [dx / d, dz / d];
  }
  forward(to, u, extra) { return { aim: this.toward(to, u), ...(this.board && this.p.grounded && !extra?.coast ? { jump: true } : {}), ...extra }; }

  /** A runner who hangs from an edge, or falls past it, has missed something. (A low step he only clambers over is a `hang` to the game too.) */
  afoot() { if (this.on === 'hang' && this.up < -.7) this.fail(`caught an edge at ${round(this.s)}, ${round(this.up)} m from the line`); if (this.on === 'air' && this.up < -2.5) this.fail(`fell at ${round(this.s)}`); }

  // --- verbs ---
  /** Run (or ride: on the board Jump is held, for speed) to station `to`; back, if it lies behind him. */
  *run(to, { u = 0, stick = 1, by = Math.abs(to - this.s) / 4 + 2.5, until, ...extra } = {}) {
    this.say(`run to ${round(to)}`); const back = to < this.s; let n = 0;
    while (until ? !until(this) : back ? this.s > to : this.s < to) {
      if (++n * DT > by) this.fail(`no nearer than ${round(this.s)} after ${by.toFixed(1)} s`); this.afoot();
      const go = this.forward(back ? to - 9 : to + 9, u, extra); if (stick !== 1) go.aim = go.aim.map(v => v * stick); yield* this.hold(go);
    }
  }
  /** Runs on and comes to a stand at station `at`. From a full run it takes him 1.9 m to stop. */
  *stop(at, { u = 0, by = Math.abs(at - this.s) / 4 + 2.5 } = {}) {
    this.say(`stop at ${round(at)}`); let n = 0; while (this.s < at - this.speed ** 2 / 42) { if (++n * DT > by) this.fail(`no nearer than ${round(this.s)}`); this.afoot(); yield* this.hold(this.forward(at + 9, u)); }
    for (n = 0; this.speed > .2; n++) { if (n > 90) this.fail('did not come to a stand'); yield* this.hold(); }
  }
  /** Stands still. */
  *stand(seconds = .3) { this.say(`stand for ${seconds} s`); for (let n = 0; n < seconds / DT; n++) yield* this.hold(); }
  /** Stands still until `test(r)` says so. */
  *until(test, { by = 8, what = 'its moment', go = {} } = {}) { this.say(`wait for ${what}`); let n = 0; while (!test(this)) { this.afoot(); if (++n * DT > by) this.fail(`${what} did not come in ${by} s`); yield* this.hold(typeof go === 'function' ? go(this) : go); } }
  /** Stands still until the clock is `at` seconds into its period. */
  *wait(at = 0, period = this.bar) { let last = this.since(at, period); yield* this.until(() => { const now = this.since(at, period), hit = now < last || now < DT; last = now; return hit; }, { by: period + .2, what: `${round(at)} s in the ${round(period)} s bar` }); if (this.run_.options.shaky) for (let n = this.run_.slip(); n > 0; n--) yield* this.hold(); }
  /**
   * Leaves the ground at station `at`: Jump goes down `hold` frames before and up at the mark. The jump goes with the
   * release, and a longer hold (up to 24 frames) goes higher. `double`: frames after take-off to the second press.
   * Runs on, holding the line, until he stands (or has caught hold of something); then says what he came down on. Without a
   * station he goes from where he is, and `still` leaves the stick alone till he is up. `want: 'ground'` fails it if he only
   * catches the edge.
   */
  *jump(at, { hold = 4, double, u = 0, land = true, spin, still = false, want, by = 3 } = {}) {
    const { options } = this.run_, go = jump => still ? { jump } : this.forward(mark + 9, u, { jump }), shift = this.run_.slip();
    if (at !== undefined && options.slow && !this.leg.flow && !this.board && this.on === 'ground' && at - this.s > .5) { yield* this.run(Math.max(this.s, at - 4.5), { u }); yield* this.stand(.5); }
    this.say(`jump at ${at === undefined ? 'once' : round(at)} (hold ${hold}${double ? `, double after ${double}` : ''})`);
    const mark = at ?? this.s, limit = Math.abs(mark - this.s) / 4 + 3; let n = 0, over = 0;
    while (at !== undefined && this.s < mark - (hold + .5 - shift) * this.speed * DT) {
      if (++n * DT > limit) this.fail(`never came to the mark, stood at ${round(this.s)}`);
      // An unsteady finger may be late: the game takes the press for another .28 s after he has run off the edge.
      if (this.on !== 'ground' && (this.on !== 'air' || shift <= 0 || ++over * DT > .28)) this.fail(`off the ground before the mark, at ${round(this.s)}`);
      yield* this.hold(this.forward(mark + 9, u, { jump: false }));
    }
    for (n = 0; n < hold; n++) yield* this.hold(go(true));
    yield* this.hold(go(false));
    for (n = 0; this.on === 'ground'; n++) { if (n > 4) this.fail('Jump did not lift him'); yield* this.hold(go(false)); }
    if (over && this.p.vVel <= 0) this.fail(`pressed too late, ${round(over * DT)} s after the edge`); this.run_.mark('jump'); if (double) yield* this.second(double, { u, to: mark + 9 });
    if (land) return yield* this.land({ u, to: mark + 30, spin, want, by });
  }
  /** The second jump of a flight, `after` frames from now. */
  *second(after = 18, { u = 0, to = this.s + 9 } = {}) { for (let n = 0; n < after; n++) yield* this.hold(this.forward(to, u, { jump: false })); for (let n = 0; n < 4; n++) yield* this.hold(this.forward(to, u, { jump: true })); }
  /** Flies on till he stands or hangs on something. `want` names what it has to be. */
  *land({ u = 0, to = this.s + 30, want, by = 3, spin, aim } = {}) {
    let n = 0; for (; this.on === 'air'; n++) { if (n * DT > by) this.fail(`still in the air after ${by} s`); yield* this.hold({ ...this.forward(to, u, { jump: false }), ...(aim ? { aim } : {}), spin: spin && n % 12 < 5 }); }
    if (want && ![want].flat().includes(this.on)) this.fail(`came to ${this.on}, not ${want}`); this.run_.mark(this.on === 'ground' ? 'land' : `catch ${this.on}`); return this.on;
  }
  /** Reaches for a ladder, net, rope or rail he is running or flying at. From the floor a ladder is only taken with the stick up the screen, so that is held too. */
  *grab(want = 'ladder', { u = 0, by = 2.5, up = want === 'ladder' } = {}) { this.say(`grab the ${want}`); for (let n = 0; this.on !== want; n++) { if (n * DT > by) this.fail(`no ${want} in reach, ${this.on} at ${round(this.s)}, ${round(this.y)} m up`); yield* this.hold({ ...this.forward(this.s + 9, u, { jump: false }), ...(up ? { y: 1 } : {}), grind: want === 'rail' }); } this.run_.mark(`catch ${want}`); }
  /** Up (or down) a ladder or net to `y` metres above the start of the section, or 'top': over its lip and onto the deck behind it. */
  *climb(y = 'top', { by = 14, x = 0 } = {}) {
    this.say(`climb to ${y}`); if (this.on !== 'ladder') this.fail(`holds no ladder (${this.on})`); const up = y === 'top' || y > this.y;
    for (let n = 0; y === 'top' ? this.on !== 'ground' : up ? this.y < y : this.y > y; n++) { if (n * DT > by) this.fail(`only ${round(this.y)} m up after ${by} s`); if (y !== 'top' && this.on !== 'ladder') this.fail(`left the ladder ${round(this.y)} m up`); yield* this.hold({ x, y: up ? 1 : -1 }); }
  }
  /** Leaps from a ladder, net or rope: Jump for `hold` frames, going with the release, the stick over to `x` (or on along the course). */
  *leap({ hold = 4, x, u = 0, land = true, to = this.s + 20, want, by = 3 } = {}) {
    if (this.on !== 'ladder' && this.on !== 'rope') this.fail(`nothing to leap from (${this.on})`); this.say(`leap from the ${this.on} (hold ${hold})`);
    const go = jump => x === undefined ? this.forward(to, u, { jump }) : { x, jump }; for (let n = 0; n < hold; n++) yield* this.hold(go(true)); yield* this.hold(go(false));
    for (let n = 0; this.on !== 'air'; n++) { if (n > 4) this.fail('Jump did not free him'); yield* this.hold(go(false)); } this.run_.mark('leap'); if (land) return yield* this.land({ u, to, want, by });
  }
  /** Rides the swing rope he holds, and lets go on the way out once it stands past `far` of its swing (1 is the end of it). */
  *swing({ far = .7, hold = 4, u = 0, climb = 0, ...rest } = {}) {
    if (this.on !== 'rope') this.fail(`holds no rope (${this.on})`); const { options } = this.run_, rope = this.p.ropeObj, shift = this.run_.slip(); this.say(`swing to ${far} of the way`);
    const [ax, az] = [Math.cos(rope.yaw), -Math.sin(rope.yaw)], [fx, fz] = this.toward(this.s + 9, u), sign = Math.sign(ax * fx + az * fz) || 1; let n = 0;
    const lead = t => sign * rope.amp * Math.sin(rope.speed * (this.clock + t) + rope.phase), t = (hold - shift) * DT;
    while (n < 14 || !(lead(t) > rope.amp * far && lead(t) > lead(t - DT))) { if (++n * DT > 9) this.fail('the rope never came round'); yield* this.hold({ y: climb }); }
    return yield* this.leap({ hold, u, ...rest });
  }
  /** Pulls himself up from a hang. */
  *pull({ by = 2.5 } = {}) { this.say('pull up'); if (this.on !== 'hang') this.fail(`hangs from nothing (${this.on})`); for (let n = 0; this.on !== 'ground'; n++) { if (n * DT > by) this.fail(`still ${this.on} after ${by} s`); yield* this.hold({ ...this.forward(this.s + 9, 0), jump: n % 20 > 7 && n % 20 < 11 }); } }
  /** Kicks from wall to wall, `times` over: he flies at a face, and Jump goes down as he meets it. `side`: where the first face is, 1 right, -1 left, 0 ahead. */
  *kick(times = 1, { side = 0, by = 1.6 } = {}) {
    const { line } = this.run_, late = Math.max(0, this.run_.slip());
    for (let k = 0; k < times; k++) {
      const h = line.plan.at(this.run_.S).h * Math.PI / 180 + side * Math.PI / 2, way = k % 2 ? -1 : 1, aim = [Math.sin(h) * way, -Math.cos(h) * way], chain = this.p.wallPlantChain; this.say(`wall kick ${k + 1} of ${times}`);
      for (let n = 0; this.p.wallPlantContactT <= 0; n++) { if (n * DT > by) this.fail(`met no wall in ${by} s, ${this.on} at ${round(this.s)}, ${round(this.y)} m up`); yield* this.hold({ aim }); }
      for (let n = 0; n < late; n++) yield* this.hold({ aim });
      for (let n = 0; this.p.wallPlantChain === chain || this.p.wallPlantStickT > 0; n++) { if (n > 20) this.fail('the wall did not take the kick'); yield* this.hold({ aim, jump: n < 3 }); } this.run_.mark('kick');
    }
  }
  /** Gets on the board: Jump held on the run until it is under him. */
  *mount({ u = 0, by = 1.6 } = {}) { this.say('mount'); for (let n = 0; !this.board; n++) { if (n * DT > by) this.fail(`on foot after ${by} s`); yield* this.hold(this.forward(this.s + 9, u, { jump: true })); } }
  *dismount({ u = 0, by = 1.6 } = {}) { this.say('step off'); for (let n = 0; this.board; n++) { if (n * DT > by) this.fail(`on the board after ${by} s`); yield* this.hold(this.forward(this.s + 9, u, { jump: true, grab: n > 1 })); } }
  /** On the board: lets go of Jump at `at`, the way it has been held for speed. `grind` holds the button for a rail he comes down on. */
  *ollie(at, { u = 0, land = true, grind = false, by = 3 } = {}) {
    const { options } = this.run_, shift = this.run_.slip(); this.say(`ollie at ${round(at)}`); if (!this.board) this.fail('has no board under him');
    for (let n = 0; this.s < at + (shift - .5) * this.speed * DT; n++) { if (n * DT > 8) this.fail(`never came to the mark, stood at ${round(this.s)}`); yield* this.hold(this.forward(at + 9, u, { jump: true })); }
    for (let n = 0; this.on === 'ground' && n < 5; n++) yield* this.hold(this.forward(at + 9, u, { jump: false, grind })); if (this.on === 'ground') this.fail('the ollie did not lift him'); this.run_.mark('ollie');
    if (land) { for (let n = 0; this.on === 'air'; n++) { if (n * DT > by) this.fail(`still in the air after ${by} s`); yield* this.hold({ ...this.forward(at + 30, u, { jump: false }), grind }); } this.run_.mark(this.on === 'rail' ? 'catch rail' : 'land'); return this.on; }
  }
  /** Balances along the rail he is on, to station `to` (then pops off it, if told to) or off its end. */
  *grind({ to = Infinity, pop = false, by = 12, u = 0 } = {}) {
    this.say(`grind${to < Infinity ? ` to ${round(to)}` : ''}`); if (this.on !== 'rail') this.fail(`on no rail (${this.on})`); const { p } = this;
    for (let n = 0; this.on === 'rail' && this.s < to; n++) { if (n * DT > by) this.fail(`still on the rail after ${by} s`); const lean = -3.2 * p.balance - .18 * p.balanceVel; yield* this.hold({ x: this.run_.options.keys ? Math.abs(lean) < .38 ? 0 : Math.sign(lean) : near(lean, .9), y: 0, jump: pop, grind: true }); }
    if (this.p.isBailing) this.fail('fell off the rail'); if (pop && this.on === 'rail') { yield* this.hold({ jump: false }); this.run_.mark('pop'); } if (this.on === 'air') yield* this.land({ u });
  }
  /** Spins till `boxes` more are broken (or for `seconds`), going on along the course or standing. */
  *spin({ boxes, seconds = .5, to, u = 0, by = 2 } = {}) { this.say(`spin${boxes ? ` for ${boxes} boxes` : ''}`); const want = this.boxes + (boxes ?? 0); for (let n = 0; boxes ? this.boxes < want : n * DT < seconds; n++) { if (n * DT > by) this.fail(`${want - this.boxes} of ${boxes} boxes left`); yield* this.hold({ ...(to === undefined ? {} : this.forward(to, u)), spin: n % 14 < 5 }); } }
  /** Stomps: Crouch in the air, straight down. */
  *slam({ by = 2 } = {}) { this.say('slam'); if (this.on !== 'air') this.fail(`not in the air (${this.on})`); for (let n = 0; this.on === 'air'; n++) { if (n * DT > by) this.fail('never came down'); yield* this.hold({ grab: true }); } this.run_.mark('slam'); }
  /** Under something low: Crouch on the run, held to station `to`. A slide from a full run carries him about 2.7 m; from there on he crawls, at 1.1 m/s. */
  *slide(to, { u = 0, by = 2 + Math.abs(to - this.s) } = {}) { this.say(`slide to ${round(to)}`); for (let n = 0; this.s < to; n++) { if (n * DT > by) this.fail(`stopped at ${round(this.s)}`); yield* this.hold(this.forward(to + 9, u, { grab: true, jump: false })); } }
  /** In a --trial run: fetches the stopwatch from [s, u]. In any other it does nothing. */
  *watch(s, u = 0, { by = 4 } = {}) { if (!this.trial) return; this.say('fetch the stopwatch'); const [x, , z] = this.run_.line.world(this.leg.section.from + s, u); for (let n = 0; !this.p.ttActive; n++) { if (n * DT > by) this.fail('the stopwatch did not start'); const dx = x - this.p.pos.x, dz = z - this.p.pos.z, d = Math.hypot(dx, dz) || 1; yield* this.hold({ aim: [dx / d, dz / d] }); } this.run_.mark('land'); }
  /** Goes through the checkpoint box at `at` and sees that the game has banked it. Nothing to do if he starts from it, or has hit it already. */
  *bank(at, { u = 0 } = {}) {
    if (this.trial) return; const { line } = this.run_, S = this.leg.section.from + at, box = this.l.checkpoints.find(c => Math.abs(line.locate(c.spawnPos).s - S) < 2.5); if (!box) this.fail(`there is no checkpoint at ${round(at)}`);
    if (!box.active && (this.s < at - 1.6 || this.s > at + .3)) yield* this.run(at - 1.6, { u }); this.say(`bank the checkpoint at ${round(at)}`);
    for (let n = 0; !box.active; n++) { // (straight at it, as long as it stands before him)
      if (n > 90) this.fail('the checkpoint did not take'); const dx = box.spawnPos.x - this.p.pos.x, dz = box.spawnPos.z - this.p.pos.z, d = Math.hypot(dx, dz), aside = this.s < at && Math.abs(this.u - u) > .4;
      yield* this.hold({ ...(aside ? { aim: [dx / d, dz / d], jump: false } : this.forward(at + 9, u, { jump: false })), spin: n % 14 < 5 });
    }
  }
  /**
   * Under a flying kite, to station `to`. `line` gives [s, u] or [s, u, 1] points: where he should hang, and whether Jump holds
   * him high there. The stick leans the swing (src/kiteRoute.ts), so he is steered by where the pendulum will be, not where it is.
   * After a restart under tow the kite waits for a button: he gives it one.
   */
  *fly(to, line = [[0, 0]], { by = 60 } = {}) {
    this.say(`fly to ${round(to)}`); const at = s => { const i = line.findIndex(k => k[0] > s); if (i === 0) return line[0]; if (i < 0) return line.at(-1); const [a, b] = [line[i - 1], line[i]], t = (s - a[0]) / (b[0] - a[0]); return [s, lerp(a[1], b[1], t * t * (3 - 2 * t)), a[2]]; };
    for (let n = 0; this.s < to; n++) { if (n * DT > by) this.fail(`only at ${round(this.s)} after ${by} s`); const v = this.p.kiteMotion?.wind ?? 0, [, u, high] = at(this.s + this.speed * (this.on === 'kite' ? .45 : .1)); yield* this.hold({ x: near(((u - this.u) * 5 - v * 1.9) / 9, 1), y: 0, jump: !!high, spin: this.p.kiteTowing && !this.p.kiteMotion?.started && n % 20 > 10 }); }
  }
}

/** One run over a list of legs: keeps the books, turns intentions into a pad's input, and says what became of it. */
export class Run {
  constructor(plan, { player, level }, { legs, options = {}, log = () => {} }) {
    Object.assign(this, { line: plan.line, pulse: plan.pulse, sections: plan.sections, p: player, l: level, legs, options, log });
    if (!player.diesOf) { const die = player.die; player.diesOf = 'nothing yet'; player.die = function (cause, ...rest) { this.diesOf = cause ?? 'a hit'; return die.call(this, cause, ...rest); }; } // (only listened to)
    this.frame = 0; this.index = -1; this.held = {}; this.go = {}; this.r = new Rider(this); this.out = []; this.deaths = []; this.splits = []; this.notes = []; this.still = 0; this.settle = options.settle ?? 20; this.done = false; this.failed = null;
    Object.assign(this, this.line.locate(player.pos)); this.S = this.s; this.cp = this.checkpoint(); this.was = { x: player.pos.x, y: player.pos.y, z: player.pos.z }; this.began = this.boxes(); this.moved = '';
  }
  boxes() { return this.p.cratesBroken; }
  /** By how many frames this press comes too late (or too early, below 0): the same for all of them, or with `shaky` a new throw of the dice for each. */
  slip() { const { late = 0, early = 0, shaky = 0 } = this.options; return late - early + Math.round((this.dice() + this.dice() - 1) * shaky); }
  dice() { let t = this.seed = (this.seed ?? Math.imul(this.options.seed ?? 1, 0x9E3779B1)) + 0x6D2B79F5 | 0; t = Math.imul(t ^ t >>> 15, 1 | t); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
  checkpoint() { return this.l.checkpoints.indexOf(this.l.activeCheckpoint) + 1; }
  time() { return this.frame * DT; }
  where() { const { p } = this, leg = this.r.leg, s = leg ? this.S - leg.section.from : this.S; return `${this.time().toFixed(2).padStart(6)} s  ${s.toFixed(1).padStart(6)} m  u ${this.u.toFixed(1).padStart(5)}  up ${this.up.toFixed(1).padStart(5)}  ${Math.abs(p.speed).toFixed(1).padStart(4)} m/s  ${this.r.on}${p.freeSkate ? ' on the board' : ''}${p.isBailing ? ', thrown' : ''}`; }
  move(text) { this.doing = text; if (this.options.trace) this.log(`${this.where()}   > ${text}`); }
  /** Something with a moment to it: how far off the nearest beat was it? */
  mark(kind) { const { beat } = this.pulse, k = this.l.time / beat, off = (k - Math.round(k)) * beat; this.leg?.marks.push({ kind, clock: this.l.time, at: this.r.s }); if (this.options.trace) this.log(`${this.where()}     ${kind}, ${Math.abs(off).toFixed(2)} s ${off < 0 ? 'before' : 'after'} the beat`); }
  begin() {
    const leg = this.legs[++this.index]; if (!leg) { this.done = true; return false; }
    this.r.leg = leg; this.leg = { leg, from: this.frame, box: this.boxes(), marks: [], waited: 0, top: 0 }; this.out.push(this.leg); if (this.options.trace) this.log(`-- ${leg.section.key} · ${leg.name}`);
    this.script = leg.go(this.r); return true;
  }
  end(why) { const k = this.leg; if (k && k.time === undefined) { k.time = (this.frame - k.from) * DT; k.boxes = this.boxes() - k.box; k.why = why; } if (why) { this.failed = { leg: k?.leg, move: this.doing, why, where: this.where() }; this.done = true; } }
  /** The next sample, or null once the run is over. */
  input() {
    const { p } = this; this.go = {};
    if (p.state === 'finished') { this.end(); return null; }
    if (this.frame < this.settle) { if (this.frame === this.settle - 1 && !p.grounded && !p.kiteTowing) this.end('nothing under him where he starts'); return this.done ? null : this.press({}); }
    if (this.missing) return this.press(this.missed());
    if (this.options.miss !== undefined && this.S >= this.options.miss && !this.missedAt) { this.missing = { from: this.S, frame: this.frame }; this.missedAt = this.S; if (this.leg) { this.leg.missed = true; this.end(); } this.log(`   lets it go at ${this.S.toFixed(1)} m (${this.doing})`); return this.press(this.missed()); }
    try {
      for (let turns = 0; !this.done; turns++) {
        if (!this.script && !this.begin()) return null;
        const { done } = this.script.next(); if (!done) break;
        const { leg } = this.r; if (leg.to !== undefined && this.r.s < leg.to - .75 && p.state !== 'finished') throw new LegError(`the leg ends at ${leg.to}, and he is at ${round(this.r.s)}`);
        this.end(); this.script = null; if (turns > 50) throw Error('fifty legs without a step');
      }
    } catch (error) { if (!(error instanceof LegError)) throw error; this.end(error.message); return null; }
    return this.done ? null : this.press(this.go);
  }
  /** After --miss: straight on for a second and a half with every button up (off a rope or ladder he lets go), then hands off, until he is dead and back, or stands somewhere for a second. */
  missed() {
    const m = this.missing, { p } = this, n = this.frame - m.frame; m.stood = p.grounded && n > 60 ? (m.stood ?? 0) + 1 : 0; if (p.state === 'dead') { m.died = true; return {}; }
    if (m.died && p.grounded || m.stood > 60 || n > 900) {
      const back = this.S, i = this.legs.findIndex(k => k.section.from + k.from > back - 3), secs = (n * DT).toFixed(1); m.stood || m.died || (this.failed = { move: 'let it go', why: `neither fell nor stood in ${secs} s`, where: this.where() });
      this.notes.push(m.died ? `missed at ${m.from.toFixed(1)} m: died of ${p.diesOf}, and stands again at ${back.toFixed(1)} m, ${(m.from - back).toFixed(1)} m back, ${secs} s later` : `missed at ${m.from.toFixed(1)} m: no death; he stands at ${back.toFixed(1)} m, ${this.up.toFixed(1)} m from the line there`);
      this.missing = null; this.script = null; this.cp = this.checkpoint(); if (!m.died || i < 0 || this.legs[i].section.from + this.legs[i].from > back + 12) { this.end(); this.done = true; } else { this.index = i - 1; this.leg = null; } return {};
    }
    if (p.state === 'rope') return { jump: n % 24 < 2 }; const [x, , z] = this.line.world(Math.min(this.line.length, this.S + 6)), d = Math.hypot(x - p.pos.x, z - p.pos.z) || 1; return n < 90 ? { aim: [(x - p.pos.x) / d, (z - p.pos.z) / d] } : {};
  }
  /** World direction to the stick: screen-up is up the course on the lane, and north in a zone. */
  stick([wx, wz]) { const { p, l } = this, f = l.zoneAt(p.pos.x, p.pos.z) ? null : l.cameraViews.length ? p.camDir : l.laneDirAt(p.pos.x, p.pos.y, p.pos.z, { s: p.laneCursor?.s ?? -1 }), fx = f?.x ?? 0, fz = f?.z ?? -1; return [wz * fx - wx * fz, wx * fx + wz * fz]; }
  press(go) {
    let [x, y] = go.aim ? this.stick(go.aim) : [0, 0]; x = go.x ?? x; y = go.y ?? y;
    if (this.options.keys) { const size = Math.hypot(x, y); [x, y] = [x, y].map(v => size > .15 && Math.abs(v) > .38 * size ? Math.sign(v) : 0); }
    const size = Math.hypot(x, y); if (size > 1) { x /= size; y /= size; }
    const out = { moveX: round(x), moveY: round(y) }; for (const k of HELD) { const now = !!go[k], was = !!this.held[k]; out[`${k}Held`] = now; out[`${k}Pressed`] = now && !was; out[`${k}Released`] = !now && was; } this.held = go; return out;
  }
  /** To be called when the step is over. */
  after() {
    const { p } = this; this.frame++; const at = this.line.locate(p.pos, p.state === 'dead' || this.dead ? undefined : this.S); Object.assign(this, { S: at.s, u: at.u, up: at.up });
    if (p.state === 'dead') { if (!this.dead) { this.dead = true; if (!this.missing) { this.deaths.push(this.where()); this.end(`died of ${p.diesOf}`); } } return; }
    this.dead = false; const step = Math.hypot(p.pos.x - this.was.x, p.pos.y - this.was.y, p.pos.z - this.was.z); this.was = { x: p.pos.x, y: p.pos.y, z: p.pos.z };
    if (p.isBailing && !this.missing && !this.options.bails && !this.done) this.end('thrown');
    if (this.leg && this.frame > this.settle) { this.leg.top = Math.max(this.leg.top, step / DT); if (step < .004) this.leg.waited += DT; }
    if (this.r.leg && this.r.on === 'kite') { const way = Math.sign(this.u - (this.lastU ?? this.u)); if (way && this.way && way !== this.way && Math.abs(this.u) > 1.5) this.mark('swing out'); this.way = way || this.way; this.lastU = this.u; }
    const cp = this.checkpoint(); if (cp !== this.cp) { this.splits.push({ cp, at: this.S, time: this.time(), jumped: cp !== this.cp + 1 }); this.cp = cp; if (this.options.trace) this.log(`${this.where()}     checkpoint ${cp}`); if (this.options.until === cp) { this.end(); this.done = true; } }
    if (this.options.stop !== undefined && this.S >= this.options.stop) { this.end(); this.done = true; }
    if (this.options.trace > 1 && this.frame % this.options.trace === 0) this.log(this.where());
  }
  /**
   * Did he keep time? What he does on his own account (jumps, ollies, leaps, kicks) against a tick of the leg's `grid` seconds, or of the
   * beat: the steady lead or lag he keeps, and how many of his moves fall within .12 s of it.
   */
  rhythm(k) {
    const own = k.marks.filter(m => !/^(land|catch)/.test(m.kind)), g = k.leg.grid ?? this.pulse.beat, turn = 2 * Math.PI / g; if (own.length < 2) return '';
    const mean = Math.atan2(own.reduce((a, m) => a + Math.sin(m.clock * turn), 0), own.reduce((a, m) => a + Math.cos(m.clock * turn), 0)) / turn, off = own.map(m => { const d = m.clock - mean; return d - Math.round(d / g) * g; }), on = off.filter(v => Math.abs(v) <= .12).length, worst = off.reduce((a, v, i) => Math.abs(v) > Math.abs(off[a]) ? i : a, 0);
    return `time ${on}/${own.length} on a ${round(g)} s tick, ${Math.abs(mean).toFixed(2)} s ${mean < 0 ? 'ahead of' : 'behind'} it${on < own.length ? ` (worst ${off[worst].toFixed(2)} s: ${own[worst].kind} at ${own[worst].at.toFixed(1)})` : ''}`;
  }
  /** One line for each leg. */
  report() {
    return this.out.map(k => `${k.why ? 'FAIL' : k.missed ? 'miss' : ' ok '} ${`${k.leg.section.key} · ${k.leg.name}`.padEnd(34)} ${(k.time ?? 0).toFixed(2).padStart(6)} s  ${String(k.boxes ?? 0).padStart(2)} boxes  stood ${k.waited.toFixed(1)} s  ${this.rhythm(k)}${k.why ? `\n       ${this.failed.move}: ${k.why}\n       ${this.failed.where}` : ''}`).join('\n');
  }
}

/** A fresh level with its clock at `clock`: he stands at the start, on checkpoint `cp`, or is set down at a station (from the start of the course). */
export function enter(plan, { player: p, level: l, scene }, { cp = 0, at, clock = 0 } = {}) {
  p.competitionMode = false; p.endlessDeaths = true; p.setCampaignRelics({ crystal: false, gem: false, combo: false }); l.time = clock; l.update(0); scene.updateMatrixWorld(true);
  if (at !== undefined) { const h = plan.line.plan.at(at).h * Math.PI / 180, V = p.pos.constructor, [x, y, z] = plan.line.world(at); p.respawn(l, true, false, { position: new V(x, y + .1, z), heading: new V(Math.sin(h), 0, -Math.cos(h)) }); } else p.respawn(l, true);
  l.setRunModesEnabled(true); if (cp) { l.activateCheckpoint(l.checkpoints[cp - 1], 0, 0, 0, 'silent'); p.respawn(l, false); } l.time = clock; l.update(0); scene.updateMatrixWorld(true);
}
/** Which legs a set of flags asks for, and where he starts: one list for Node and the page. */
export function choose(plan, legs, level, { text, has }) {
  const S = k => k.section.from + k.from, stations = level.checkpoints.map(c => plan.line.locate(c.spawnPos).s), first = s => { const i = legs.findIndex(k => S(k) > s - 3); return i < 0 ? legs.length : i; }, names = text('leg'), last = level.checkpoints.length;
  // Set down where a leg begins: on the checkpoint that stands there, if one does (its box would be in his way), and never half off the first edge of a section.
  const down = leg => { const cp = stations.findIndex(s => Math.abs(s - S(leg)) < 2.5) + 1; return cp ? { cp } : { at: S(leg) + (leg.from < .8 ? .8 : 0) }; };
  if (has('restarts')) return [...stations.keys(), last].map(cp => ({ ...(cp && !(S(legs[first(stations[cp - 1])] ?? { section: { from: 1e9 }, from: 0 }) < stations[cp - 1] + 12) ? { hint: `no leg begins at checkpoint ${cp} (${stations[cp - 1].toFixed(1)} m): give one that start` } : {}), name: `${cp ? `checkpoint ${cp}` : 'start'} to ${cp < last ? cp + 1 : 'the gate'}`, legs: legs.slice(cp ? first(stations[cp - 1]) : 0), start: { cp }, until: cp + 1, whole: cp === last }));
  if (names) return legs.filter(q => q.section.key.startsWith(names) || q.name.includes(names)).map(leg => ({ name: leg.name, legs: [leg], start: down(leg) }));
  const from = text('from', '0'), to = text('to'), spot = /[@:]/.test(from) ? station(plan, from) : undefined, i = spot === undefined ? Number(from) ? first(stations[Number(from) - 1]) : 0 : Math.max(0, legs.findLastIndex(q => S(q) <= spot + .01));
  return [{ name: 'run', legs: legs.slice(i), start: spot === undefined ? { cp: Number(from) } : down(legs[i]), ...(to ? /[@:]/.test(to) ? { stop: station(plan, to) } : { until: Number(to) } : { whole: true }) }];
}
/** '@131', '04:75' or a bare number, in metres from the start of the course. */
export function station(plan, t) { if (t === undefined) return undefined; const [, key, v] = /^(\d\d)[\w-]*:(.+)$/.exec(t) ?? [], k = key && plan.sections.find(q => q.key.startsWith(key)); if (key && !k) throw Error(`No section ${key}`); return k ? k.from + Number(v) : Number(String(t).replace('@', '')); }

/** All legs of a course in order, each knowing its section. */
export function legsOf(plan, modules) { return plan.sections.flatMap((section, i) => (modules[i].legs ?? modules[i].module.legs ?? []).map(leg => ({ ...leg, section, from: leg.from ?? 0 }))); }
