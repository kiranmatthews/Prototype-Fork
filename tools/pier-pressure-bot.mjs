// A scripted player for Pier Pressure (src/levels/pier-pressure.ts): one hand for every phrase of the course, doing what a
// person would there with the real Player, and timing it off what moves (a rope's angle, a ball's place), never off a clock.
//
//   node tools/pier-pressure-bot.mjs                      the whole ride, spawn to gate, as beats between its accents
//   node tools/pier-pressure-bot.mjs ropes+uphill         those phrases, from the first one's checkpoint
//   node tools/pier-pressure-bot.mjs balls --rounds       a phrase started at eight points of the swings' round
//   node tools/pier-pressure-bot.mjs --late=6             with every button that many steps late (all of it, or some phrases)
//   node tools/pier-pressure-bot.mjs --foot=1             with the right foot in front whenever he gets on the board (he has the left there, until a half turn)
//   node tools/pier-pressure-bot.mjs count* --left        a phrase with every box of it, on and off the way, and what it has left standing
//   node tools/pier-pressure-bot.mjs --all --left         the whole course that way
//   node tools/pier-pressure-bot.mjs --fruit              the table RIDE of the level: where he is on every half beat
//   ... --trace                                           every event of the ride, with its place and speed
//   ... --even                                            how many steps each fruit was taken from its half beat
//
// The course is written in beats of 28 steps (BEAT), and what tells a listener where the beat is are the ACCENTS: a net's
// throw, hands closing on a rope, a leap off it, a rail caught and left, a landing, a kick. A ride's score is the time
// between them in beats: whole numbers and halves are the course keeping time.
//
// What stands in his way and can be spun he spins (`reflex`), one Spin a beat at the most, as a person's other thumb does it.
//
// The moves, as the game has them: a jump leaves the ground when Jump is LET GO; walked up to a pipe's lip he is put on the
// board and waits there, and Jump drops him in; out of a hang over a pipe's lip Jump pops him out over it, always at the
// same 4.5 m/s; a rope takes the board out from under him and a ladder lets him keep it; Grind catches a rail in reach.
import { pathToFileURL } from 'node:url';

export const BEAT = 28 / 60;
/** Half a beat, in steps of the simulation. */
const HALF = 14;

const at = p => `x${p.pos.x.toFixed(2)} y${p.pos.y.toFixed(2)} z${p.pos.z.toFixed(2)} v${p.speed.toFixed(1)} vV${p.vVel.toFixed(1)} ${p.state}${p.freeSkate ? ' on the board' : ''}${p.grounded ? '' : ' in the air'}${p.isBailing ? ' BAILING' : ''}`;
/** What he has in his hands. */
const holding = p => p.state !== 'rope' ? null : p.ladderGrip ?? p.ropeObj;

/** Anything he can spin: when its Spin has to begin is told by when he will be in reach of it. */
const SPIN = { reach: .8, soon: 11, every: 28, press: 3 };
/**
 * A Spin at whatever stands in his way, for hands that do not say anything about Spin themselves (`want.spin`): an enemy he is
 * about to come in reach of, on foot or on the board, or a box or checkpoint before his feet, which on foot is a wall. Never
 * with a TNT or a Nitro near enough to go off with it. `mind` is what it remembers from one step to the next.
 */
export function reflex(p, level, want, mind) {
  mind.n = (mind.n ?? 0) + 1;
  const v = mind.at ? [p.pos.x - mind.at[0], p.pos.y - mind.at[1], p.pos.z - mind.at[2]] : [0, 0, 0], went = mind.foes ?? new Map();
  mind.at = [p.pos.x, p.pos.y, p.pos.z]; mind.foes = new Map();
  for (const e of level.enemies) if (e.alive) mind.foes.set(e, e.box.getCenter(p.pos.clone()));
  if ('spin' in want) { if (want.spin) mind.next = mind.n + SPIN.every; return want; }
  if (mind.n < (mind.held ?? 0)) return { ...want, spin: true };
  if (mind.n < (mind.next ?? 0)) return want;
  const tall = 1.7, half = .35;
  /** Will it be within his Spin's reach in `soon` steps, going the way it goes? */
  const met = (box, w, soon) => { for (let k = 0; k <= soon; k++) {
    const x = p.pos.x + (v[0] - w[0]) * k, y = p.pos.y + (v[1] - w[1]) * k, z = p.pos.z + (v[2] - w[2]) * k, near = half + SPIN.reach - .1;
    if (x > box.min.x - near && x < box.max.x + near && z > box.min.z - near && z < box.max.z + near && y < box.max.y && y + tall > box.min.y) return true; } return false; };
  const place = c => c.mesh?.position ?? c.pos ?? c.group?.position;
  if (level.crates.some(c => c.alive && !c.pending && (c.tnt || c.nitro) && met(c.box, [0, 0, 0], 22))) return want;
  let now = level.enemies.some(e => { if (!e.alive || !e.spinKill) return false; const to = mind.foes.get(e), from = went.get(e) ?? to; return met(e.box, [to.x - from.x, to.y - from.y, to.z - from.z], SPIN.soon); });
  if (!now && p.grounded && !p.freeSkate && p.state === 'ride' && !want.jump && (want.x || want.y)) {
    const wx = want.x ?? 0, wz = -(want.y ?? 0), l = Math.hypot(wx, wz), far = 1.8 + Math.hypot(v[0], v[2]) * 7;
    const ahead = c => { const q = place(c); if (!q || Math.abs(q.y - p.pos.y) > 1.4) return false; const dx = q.x - p.pos.x, dz = q.z - p.pos.z, on = (dx * wx + dz * wz) / l; return on > .3 && on < far && Math.abs(dx * wz - dz * wx) / l < 1; };
    now = level.crates.some(c => c.alive && !c.pending && !c.metal && !c.metalBounce && !c.bangUsed && ahead(c)) || level.checkpoints.some(c => !c.active && ahead(c));
  }
  if (!now) return want;
  mind.held = mind.n + SPIN.press; mind.next = mind.n + SPIN.every;
  return { ...want, spin: true };
}

/** The moves. Each is a generator that gives one step's input at a time, and throws, with where he was, when what it waits for never comes. */
export function hands(p, level) {
  const M = {
    p, level,
    /** (Hands that are `late` with a button wait for it to have come before they go on to the next thing.) */
    *hold(input, steps) {
      for (let i = 0; i < steps; i++) yield input;
      if (input.jump) for (let i = 0; i < (M.late ?? 0); i++) yield { ...input, jump: false };
    },
    *until(met, input = {}, most = 300, what = 'it') {
      for (let i = 0; i < most; i++) { if (met(i)) return i; yield typeof input === 'function' ? input(i) : input; }
      throw new Error(`${what} never came: ${at(p)}`);
    },
    /** Run or roll until x is passed. */
    *to(x, input = { x: 1 }) { yield* M.until(() => p.pos.x >= x, input, 600, `x ${x}`); },
    *jump(steps = 2, aim = { x: 1 }) {
      M.left = holding(p);
      const way = i => typeof aim === 'function' ? aim(i) : aim;
      for (let i = 0; i < steps; i++) yield { ...way(i), jump: true };
      for (let i = 0; i <= (M.late ?? 0); i++) yield way(steps + i);
    },
    /** Off an edge: the button comes up `short` metres before it, whatever his speed. */
    *brink(edge, steps = 3, aim = { x: 1 }, short = .6) {
      yield* M.until(() => p.pos.x >= edge - short - (steps + 1) * p.speed / 60, aim, 500, `the edge at ${edge}`);
      yield* M.jump(steps, aim);
    },
    *land(aim = { x: 1 }, most = 300) { yield* M.until(() => p.grounded, aim, most, 'a landing'); },
    /** Until his hands close on something, and not on what he has just let go. */
    left: undefined,
    *caught(aim = { x: 1, y: 1 }, most = 180) {
      const from = M.left === undefined ? holding(p) : M.left;
      M.left = undefined;
      yield* M.until(() => holding(p) && holding(p) !== from, aim, most, 'a hold');
    },
    /** Up what he has caught for a moment, and at least as high as the lip he came over. */
    *climb(y) { yield* M.hold({ x: 1, y: 1 }, 10); yield* M.until(() => p.pos.y > y - .6, { x: 1, y: 1 }, 200, `as high as ${y}`); },
    /** One Spin, whatever else he does meanwhile. */
    *spin(input = { x: 1 }) { yield* M.hold({ ...input, spin: true }, SPIN.press); yield { ...input, spin: false }; },
    /** A move without a Spin in it, whatever it leads him past: `yield* b.calmly(b.to(12))`. */
    *calmly(move) { for (const want of move) yield { spin: false, ...want }; },
    /** A move with a Spin begun as soon as `met` says so. */
    *spinning(move, met) { let left = 0, done = false; for (const want of move) { if (!done && met()) { done = true; left = SPIN.press; } yield left-- > 0 ? { ...want, spin: true } : want; } },
    /** Off a ladder, rope or chain: braced for `steps` while he aims, then let go. */
    *leap(steps = 3, aim = { x: 1 }) { M.left = holding(p); yield {}; yield* M.hold({ ...aim, jump: true }, steps); yield aim; },
    /** Down on a net, until it has thrown him. */
    *bounce(aim = { x: 1 }) { const last = p.trampolineLaunchId; yield* M.until(() => p.trampolineLaunchId !== last, aim, 240, 'the net'); },
    /** Into a pipe over its near lip: walked up to (put on the board, a breath, dropped in) or ridden straight over. */
    *enter(lip) {
      yield* M.until(() => p.dropInPerch || p.vertAir || p.pos.x > lip + 1.2, { x: 1 }, 400, `the lip at ${lip}`);
      if (p.dropInPerch) { yield* M.hold({ x: 1 }, 6); yield* M.hold({ x: 1, jump: true }, 3); }
    },
    /** On to the right; and if he came to the next pipe on foot after all, and is stood on its lip, a press to drop in. (Not before he is stood
     *  there for a second and a half: a press of his that comes late is still on its way.) */
    perched: 0,
    across: () => { M.perched = p.dropInPerch ? M.perched + 1 : 0; const n = M.perched % 90; return { x: 1, jump: n > 80 && n < 84 }; },
    /** Ridden up the far wall, and out of the hang over it. */
    *popOut(from) {
      M.left = null;
      yield* M.until(() => p.vertAir && p.pos.x > from, M.across, 400, `a hang past ${from}`);
      yield* M.hold({ x: 1 }, 3); yield* M.hold({ x: 1, jump: true }, 4); yield { x: 1 };
    },
    /** The same where the far wall stands higher than the near one: he waits until he is over it. */
    *over(lip, y, wait = 2, out = () => false) {
      M.left = null;
      yield* M.until(() => out() || p.vertAir && p.pos.x > lip - 6 && p.pos.y > y - .2 && p.vVel > 0, M.across, 700, `over the lip at ${y}`);
      if (out()) return; // (he has climbed out by hand)
      yield* M.hold({ x: 1 }, wait); yield* M.hold({ x: 1, jump: true }, 4); yield { x: 1 };
    },
    /** Out of a hang onto the rail over the lip, and along it. */
    *rail(from) {
      yield* M.until(() => p.vertAir && p.pos.x > from, M.across, 400, 'the hang under the rail');
      yield* M.until(() => p.state === 'grind', { x: 1, grind: true }, 90, 'the rail');
      yield* M.balance();
    },
    /** Along a rail to its end, the needle kept in the middle. */
    *balance(on = () => true) {
      for (let i = 1; p.state === 'grind' && on(); i++) {
        const lean = p.balance + p.balanceVel * .12;
        yield { x: i < 4 || Math.abs(lean) < .05 ? 0 : -Math.sign(lean), grind: true };
      }
    },
    /** Grind tapped, as a person taps it, until a rail has him. */
    *tapRail(aim, most, what) { yield* M.until(() => p.state === 'grind', i => ({ ...aim(i), grind: i > 2 && i % 6 < 3 }), most, what); },
    // ---- a rope swing, by its index: which sign of its angle is the way the course goes (told once from the rope itself)
    way(q) {
      if (q.wayOn === undefined) {
        const o = p.pos.clone(); level.ropePointAt(q, q.len, o);
        const along = Math.abs(Math.cos(q.yaw)) > .5 ? o.x - q.anchor.x : q.anchor.z - o.z;
        if (Math.abs(along) > .05) q.wayOn = Math.sign(along) * Math.sign(q.theta);
      }
      return q.wayOn ?? 1;
    },
    angle: (q, ahead) => q.amp * Math.sin(q.speed * (level.time + ahead) + q.phase),
    /** It is coming to this side of the gap. */
    near(i, ahead = .75, part = .35) { const q = level.ropeSwings[i]; return M.angle(q, ahead) * M.way(q) < -part * q.amp; },
    /** It has him at the far side, or all but. */
    far(i, part = .82) {
      const q = level.ropeSwings[i], out = Math.cos(q.speed * (level.time + .05) + q.phase) * M.way(q);
      return M.angle(q, .05) * M.way(q) > part * q.amp && out > -.25;
    },
  };
  return M;
}

/** The phrases of the course, in its order: what he does in each. `marks` are the places the level gives for it (PHRASES). */
export function phrases(b, course) {
  const { p, level } = b, m = Object.fromEntries(course.PHRASES.map(q => [q.id, q.marks]));
  // On the pier: how far along it he is, and a stick that runs on while it draws him in to `dx` across it.
  const along = () => m.bend.end - p.pos.z;
  // (`aside`: a hand that is that many metres off all the way)
  const steer = (dx, y = 1) => () => ({ x: Math.max(-1, Math.min(1, (m.bend.turn + dx + (b.aside ?? 0) - p.pos.x) * 1.2)), y });
  const run = (s, dx = 0) => b.until(() => along() >= s, steer(dx), 500, `${s} m of pier`);
  /** Of all of these the one nearest to a place on the pier (enemies by their kind, boxes by theirs). */
  const nearestOf = (list, where, s) => { const off = e => { const q = where(e); return Math.abs(m.bend.end - q.z - s) + Math.abs(q.x - m.bend.turn) / 9; }; return list.sort((e, f) => off(e) - off(f))[0]; };
  const nearest = (kind, s) => nearestOf(level.enemies.filter(e => e.kind === kind), e => e.group.position, s), nearest_ = (kind, s) => nearestOf(level.crates.filter(c => c[kind]), c => c.mesh.position, s);
  const on = { y: 1 }, right = { x: 1 };
  /** Out of a net's side of a cloth: along it until it goes no further. */
  let was = 0, still = 0;
  const stuck = () => { still = p.pos.x - was < .012 ? still + 1 : 0; was = p.pos.x; return still > 5; };
  const alongNet = () => b.until(stuck, { x: 1, y: .45 }, 240, 'the far side of the net');
  /** On a rope he climbs, and lets go at the far end of it. */
  const swungOver = (i, part, least = 4, high = -Infinity) => b.until(k => k >= least && b.far(i, part) && p.pos.y >= high, on, 600, 'the far end of the rope');
  /** Down on an arrow with Jump held, and long enough for the whole of its throw. (Not until he lands: let go of on the ground it is a hop.) */
  const thrown = function* () { yield* b.until(() => p.vVel > 14.5, { x: 1, jump: true }, 200, 'the arrow'); yield* b.hold({ x: 1, jump: true }, 14); };
  /** The marlin that leaps at x, and waiting until it has been spouting for so many steps. */
  const marlinAt = x => level.enemies.find(q => q.fish && Math.abs(q.group.position.x - x) < 2);
  const spouting = (x, steps) => { const e = marlinAt(x); return b.until(() => e.state === 'spout' && Math.round(e.stateT * 60) >= steps - 1, {}, 400, `the spout at ${x}`); };
  /** Up the wall of a pipe and back into it: the stick held, and no Jump in the hang. */
  const swung = function* (there) { yield* b.until(() => p.vertAir && there(p.pos.x), right, 300, 'the hang'); yield* b.until(() => p.grounded, right, 200, 'the wall again'); };
  /** Grind held along whatever comes, a rail or a line of boxes, one after the other and the needle kept in the middle, until `met`. */
  const held = function* (met, most = 500) {
    for (let i = 0, rides = 0; i < most; i++) {
      if (met()) return;
      const lean = p.balance + p.balanceVel * .12;
      rides = p.state === 'grind' ? rides + 1 : 0;
      yield { x: !rides ? 1 : rides < 4 || Math.abs(lean) < .05 ? 0 : -Math.sign(lean), grind: true };
    }
    throw new Error(`the end of the grind never came: ${at(p)}`);
  };
  const F = {
    // (a Spin on the last pad, half a beat after the landing: at the pin the ball does not reach)
    *count() { for (let i = 0; i < 4; i++) { const edge = m.count[`edge${i}`]; if (i === 3) { yield* b.to(edge - 2.3); yield* b.spin(); } yield* b.to(edge - 1); yield* b.jump(2); yield* b.land(); } yield* F.sprung(); },
    /** The fifth hop, onto the spring. (`meanwhile`: what he does on it.) */
    *sprung(meanwhile = null) { yield* b.to(m.count.spring - 5); yield* b.jump(2); yield* b.until(() => p.vVel > 15, right, 60, 'the spring'); if (meanwhile) yield* meanwhile(); yield* b.land(); },
    // (off the second marlin's back, a beat after its spout has begun, up to the bait; and the stick let go on the spring, which plays the five hits by itself)
    *'count*'() {
      const t = m.count;
      for (let i = 0; i < 3; i++) { yield* b.to(t[`edge${i}`] - 1); yield* b.jump(2); yield* b.land(); }
      yield* b.to(t.edge3 - 2.2); yield* b.spin({}); yield* b.hold({}, 26); yield* spouting(32.9, 28);
      yield* b.jump(2, { spin:false }); yield* b.until(() => p.pos.x > 32.5, { x: 1, spin:false }, 30, 'the middle of the gap');
      // Save the airborne spin for later. The reflex would now hit the spread fins before the landing pad.
      yield* b.until(() => p.vVel > 13, { spin:false }, 60, 'its back'); yield* b.hold({}, 22); yield* b.jump(3, {}); yield* b.until(() => p.vVel < 0, {}, 60, 'the bait');
      yield* b.land(); yield* F.sprung(() => { const five = level.crates.find(c => c.multiHit && Math.abs(c.mesh.position.x - t.spring) < 1.2); return b.until(() => !five.alive, () => ({ x: Math.max(-1, Math.min(1, (five.mesh.position.x - p.pos.x) * 2)) }), 400, 'the fifth hit'); });
    },
    *refrain() { yield* b.enter(m.refrain.lip); yield* b.popOut(m.refrain.out - 3); yield* b.land(); },
    *triple() { const t = m.triple; yield* b.enter(t.lip); for (const lip of [t.ridge1, t.ridge2, t.out]) { yield* b.popOut(lip - 3); yield* b.land(); } },
    // (the pipe between is a swing: at the second ridge he does not jump, and comes up over the first one twice as high)
    *'triple*'() {
      const t = m.triple;
      yield* b.enter(t.lip); yield* b.popOut(t.ridge1 - 3); yield* b.land();
      yield* swung(x => x > t.ridge2 - 3); yield* swung(x => x < t.ridge1 + 3);
      // (out of the last pipe he comes so fast that he would be over its top note, and thrown off its lid across the next boxes: a Spin in passing)
      for (const lip of [t.ridge2, t.out]) { yield* b.popOut(lip - 3); if (lip === t.out) { yield* b.hold(right, 6); yield* b.spin(); } yield* b.land(); }
    },
    *net() { const t = m.net; yield* b.enter(t.lip); yield* b.popOut(t.out - 3); yield* b.bounce(); yield* b.land(); yield* b.popOut(t.out2 - 3); yield* b.land(); },
    // (Jump held as he comes down on the net)
    *'net*'() {
      const t = m.net, up = { x: 1, jump: true };
      yield* b.enter(t.lip); yield* b.popOut(t.out - 3); yield* b.bounce(up); yield* b.hold(up, 22); yield* b.spin(up); yield* b.land();
      // (the pipe swings him up higher than its near lip; or, come down in it without his board, he climbs out)
      const out = () => p.grounded && p.pos.x > t.out2 + .4;
      if (!out()) { yield* b.over(t.out2, 4, 2, out); if (!out()) yield* b.land(); }
    },
    *ladder() {
      const t = m.ladder;
      yield* b.enter(t.lip); yield* b.popOut(t.out - 3); yield* b.caught(); yield* b.hold(on, 10); yield* b.leap(); yield* b.land();
      yield* b.popOut(t.out2 - 3); yield* b.land();
    },
    // (above its reach until the marlin has snapped and the ladder is on its way over, then down to the last rung, and off through the boxes)
    *'ladder*'() {
      const t = m.ladder, fish = marlinAt(t.ladder), down = { y: -1 };
      yield* b.enter(t.lip); yield* b.popOut(t.out - 3); yield* b.caught(); yield* b.until(() => p.pos.y < 6.2, down, 100, 'its reach');
      let x = p.pos.x; const over = () => { const on = p.pos.x > x; x = p.pos.x; return on && x > t.ladder - .3; };
      yield* b.until(() => over() && (!fish.alive || fish.state === 'leap' && fish.vy < -6), {}, 700, 'the snap'); yield* b.until(() => p.pos.y < 4.62, down, 200, 'the last rung');
      yield* b.leap(); yield* b.land(); yield* b.enter(t.in); yield* b.popOut(t.out2 - 3); yield* b.land();
    },
    /** The rail over the low deck, and on along both lines of boxes: one Grind, held from the hang to the wall. */
    *grind() {
      const t = m.grind;
      yield* b.enter(t.lip); yield* b.until(() => p.vertAir && p.pos.x > t.out - 3, right, 400, 'the hang under the rail'); yield* b.hold(right, 3);
      yield* held(() => p.pos.x > t.in + 1); yield* b.popOut(t.out2 - 3); yield* b.land();
    },
    /** Every box of it: down under the rail instead and through the one the cargo bot carries. The same held Grind takes him up onto
     * the rail's end from there, and along both lines. */
    *'grind*'() {
      const t = m.grind;
      yield* b.enter(t.lip); yield* b.popOut(t.out - 3); yield* b.land();
      yield* held(() => p.pos.x > t.in + 1); yield* b.popOut(t.out2 - 3); yield* b.land();
    },
    *chain() {
      const t = m.chain;
      yield* b.enter(t.lip); yield* b.popOut(t.out - 3); yield* b.bounce(); yield* b.caught(); yield* b.hold(on, 10); yield* b.leap();
      yield* b.bounce(); yield* b.land(); yield* b.popOut(t.out2 - 3); yield* b.land();
    },
    /** A Spin at the '!' behind the ladder, and over the aerial crossing along the line it fills in. */
    *'chain*'() {
      const t = m.chain;
      yield* b.enter(t.lip); yield* b.popOut(t.out - 3); yield* b.bounce(); yield* b.caught(); yield* b.hold(on, 4); yield* b.spin({}); yield* b.hold(on, 8);
      yield* b.leap(); yield* b.calmly(held(() => p.pos.x > t.ladder + 10)); yield* b.land(); yield* b.popOut(t.out2 - 3); yield* b.land();
    },
    *bend() { const t = m.bend; yield* b.enter(t.lip); yield* b.rail(t.out - 3); yield* b.land(on); yield* b.hold(on, 30); },
    /** Under the rail: straight through the boxes on the boardwalk, and with a jump and a held Grind up to it before it turns away. */
    *'bend*'() {
      const t = m.bend;
      yield* b.enter(t.lip); yield* b.popOut(t.out - 3); yield* b.land(); yield* b.to(t.low - 2.2); yield* b.jump(14);
      yield* b.until(() => p.state === 'grind', { grind: true }, 60, 'the rail'); yield* b.balance(); yield* b.land(on);
      // (by this way he comes off the rail at twenty metres a second, and would meet the pursuer before its windup: so he brakes)
      for (let i = 0; i < 24; i++) yield p.speed > 13 ? { y: -1 } : {};
    },
    // ---------------------------------------------------------------- the pier
    *slalom() {
      const t = m.slalom, side = i => t[`side${i}`];
      if (!p.freeSkate) { yield* b.hold({}, 6); yield* b.hold({ y: 1, jump: true }, 40); yield* b.hold(on, 4); yield* b.land(on); }
      yield* b.until(() => along() >= t.first - .24 * p.speed, steer(side(0)), 400, 'the first rail'); yield* b.jump(3, on);
      for (let i = 0; i < t.n; i++) {
        const from = i ? Math.sign(side(i) - side(i - 1)) : 0, to = i < t.n - 1 ? Math.sign(side(i + 1) - side(i)) : 0;
        yield* b.tapRail(k => ({ x: k < 14 ? from : 0, y: 1 }), 70, `rail ${i + 1}`);
        yield* b.balance(() => along() < t[`end${i}`] - .8 - 6 * p.speed / 60);
        yield* b.hold({ x: to, y: 1, jump: true }, 4); yield { x: to, y: 1 };
      }
      yield* b.land(on);
    },
    /** Straight on instead of up onto the first rail: down to the pursuer, which can be spun into the boxes behind it; what it leaves is taken in passing; and from below up to the third rail. */
    *'slalom*'() {
      const t = m.slalom, pursuer = nearest('hunter', t.pursuer);
      if (!p.freeSkate) { yield* b.hold({}, 6); yield* b.hold({ y: 1, jump: true }, 40); yield* b.hold(on, 4); yield* b.land(on); }
      yield* b.calmly(b.until(() => along() > 24, steer(0), 400, 'the low deck'));
      yield* b.calmly(b.until(() => pursuer.spinKill && pursuer.group.position.distanceTo(p.pos) < 2.35, steer(0), 200, 'the pursuer within reach'));
      yield* b.spin(on); yield* b.until(() => along() > t.top - 5, steer(0), 400, 'the ramp'); yield* b.jump(3, on); yield* b.tapRail(() => on, 70, 'the line of boxes');
      // (to the end of the row, for the last of its ten; late, he hops at its very last lid)
      yield* b.balance(() => along() < t.end2 + 1.3 - 4 * p.speed / 60); yield* b.hold({ x: 1, y: 1, jump: true }, 4); yield { x: 1, y: 1 };
      yield* b.tapRail(k => ({ x: k < 14 ? 1 : 0, y: 1 }), 70, 'rail 4'); yield* b.balance(() => along() < t.end3 - .8 - 6 * p.speed / 60); yield* b.hold({ y: 1, jump: true }, 4); yield on;
      yield* b.land(on);
    },
    /** Over a pipe that lies across the pier: in over its near lip, and out of the hang over its far one. */
    *lanePipe(t) {
      const middle = () => p.grounded ? steer(0)() : on; // (in the air on a board the stick would only spin it)
      yield* b.until(() => p.dropInPerch || p.vertAir || along() > t.lip + 1.2, middle, 500, 'the near lip');
      if (p.dropInPerch) { yield* b.hold(on, 6); yield* b.hold({ y: 1, jump: true }, 3); }
      b.left = null;
      yield* b.until(() => p.vertAir && along() > t.out - 3, middle, 400, 'the far wall');
      yield* b.hold(on, 3); yield* b.hold({ y: 1, jump: true }, 4); yield on;
    },
    /** (`meanwhile`: what he does on a rope before he looks for the end of its swing.) */
    *swings(meanwhile = null) {
      const t = m.swings;
      yield* F.lanePipe(t);
      // He takes hold of what comes and lets go of it at the end of a swing. Past a rope, he makes for the next one.
      for (let i = 0; !(p.grounded && along() > t.land - .5); i++) {
        if (i > 600) throw new Error(`the deck after the ropes never came: ${at(p)}`);
        const n = level.ropeSwings.indexOf(holding(p));
        if (n >= 0) { if (meanwhile) yield* meanwhile(n); yield* b.until(k => k >= (n || meanwhile ? 4 : 16) && b.far(n, .8), {}, 400, 'the far end of the rope'); yield* b.leap(3, { x: n ? -.2 : .4, y: 1 }); }
        yield steer(along() > t.out + 7 && along() < t.out + 13.6 ? t.side : 0)();
      }
    },
    /** A Spin at the far end of either swing, climbed or slid to where it reaches: on the first the box beside it, on the second the aerial crossing and what it watches, both in one. */
    *'swings*'() {
      const t = m.swings, foe = nearest('airlane', t.land), box = level.crates.filter(c => c.mesh.position.y > t.high - .1).sort((a, c) => Math.abs(m.bend.end - a.mesh.position.z - t.behind) - Math.abs(m.bend.end - c.mesh.position.z - t.behind))[0];
      yield* F.swings(function* (n) {
        yield* b.hold({}, 8);
        const y = (n ? t.high : t.low) + .576 - .9, there = () => b.far(n, n ? .9 : .7) && Math.abs(p.pos.y - y) < .5;
        do { yield* b.until(there, () => ({ y: Math.abs(p.pos.y - y) < .3 ? 0 : Math.sign(y - p.pos.y) }), 600, 'the end of the swing'); yield* b.spin({}); yield* b.hold({}, n ? 12 : 0); } while (n && (foe.alive || box.alive));
      });
    },
    /** Left, right, left, right; and two beats up, at the top, his thumb, for the two that are boxes. (`lid`: he holds Jump for the third net.) */
    *zigzag(lid = null) {
      const t = m.zigzag, over = i => steer(i % 2 ? t.side : -t.side);
      yield* run(t.edge - 1, 0); yield* b.jump(3, over(0)); yield* b.bounce(over(0));
      for (let i = 1; i < 3; i++) { let k = 0; yield* b.spinning(b.bounce(k => ({ ...over(i)(), jump: !!lid && i === 2 && k > 62 })), () => ++k > 50); }
      yield* lid ? lid() : b.bounce(over(3)); yield* b.land(steer(0));
    },
    /** With Jump held the third net throws him over the TNT, and he comes down on its lid: that lights it, and throws him straight to the deck. */
    *'zigzag*'() {
      const t = m.zigzag, tnt = nearest_('tnt', t.tnt);
      // (from the checkpoint, or late, the crab does not fly quite straight: what it leaves of the wall he takes himself)
      const wall = level.crates.filter(c => c.alive && Math.abs(m.bend.end - c.mesh.position.z - t.pins) < 2);
      yield* run(t.crab + 1, 0);
      while (wall.some(c => c.alive)) { const c = wall.find(q => q.alive), dx = c.mesh.position.x - m.bend.turn; yield* b.until(() => !c.alive || c.mesh.position.distanceTo(p.pos) < 1.9, () => ({ x: steer(dx)().x, y: Math.sign(m.bend.end - c.mesh.position.z - along()) * .7 }), 200, 'the rest of the wall'); if (c.alive) yield* b.spin({}); yield* b.hold({}, 12); }
      yield* F.zigzag(() => b.until(() => tnt.fuse !== undefined, () => ({ x: steer(t.side + 1.3)().x, y: Math.max(-1, Math.min(1, (t.tnt - along()) * .45)) }), 140, 'the lid of the TNT'));
    },
    *wave(before = null) {
      const t = m.wave, q = level.pendulums[0];
      yield* run(t.edge - 6);
      // (is the first ball far enough out as he passes it? then all are, and he runs on; else he stands until it is right out)
      const out = () => -Math.sin(q.speed * (level.time + 6 / 9 + .42) + q.phase); if (out() < .5 || b.waveLate) yield* b.until(() => out() > .95, {}, 600, 'the wave'); yield* b.hold({}, b.waveLate ?? 0);
      // (the last pad is a bed of arrows: he comes down on it with Jump held, and is thrown over the last gap)
      for (let i = 0; i < t.n - 1; i++) { yield* run(t.edge + i * t.step - 1); yield* b.jump(2, steer(0)); if (i < t.n - 2) yield* b.land(steer(0)); }
      let k = 0; yield* b.until(() => p.vVel > 15, () => ({ ...steer(0)(), jump: !b.noHold && ++k > 6 }), 90, 'the bed of arrows'); yield* b.hold({ ...on, jump: !b.noHold }, 4); yield* b.land(steer(0));
      if (before) yield* before(); yield* run(t.quay + 1.5);
    },
    /** Before he goes over the plank he jumps on the TNT beside it, is thrown back to the deck, and waits for the last bang. */
    *'wave*'() {
      const t = m.wave, tnt = nearest_('tnt', t.fuse), last = nearest_('nitro', t.quay);
      yield* F.wave(function* () {
        const over = () => ({ x: steer(t.aside)().x, y: Math.max(-1, Math.min(1, (t.fuse - along()) * .6)) });
        yield* b.calmly(run(t.fuse - 4, t.aside)); yield* b.calmly(b.jump(4, steer(t.aside))); yield* b.calmly(b.until(() => tnt.fuse !== undefined, over, 120, 'the lid of the TNT'));
        yield* b.until(() => p.grounded, steer(t.aside + 1.5, -1), 120, 'the deck again'); yield* b.calmly(b.until(() => along() < t.fuse - 4, { y: -1 }, 90, 'a safe place')); yield* b.until(() => !last.alive, {}, 400, 'the last bang'); yield* b.hold({}, 20);
      });
    },
    *upTheWall(leaps) {
      const t = m.wall, side = i => i % 2 ? 1 : -1;
      yield* run(t.face - 1.6, -t.side); yield* b.jump(6, steer(-t.side)); yield* b.caught(steer(-t.side));
      for (let i = 1; i < leaps; i++) { yield* b.hold(on, 20); yield* b.leap(8, { x: side(i) }); yield* b.caught({ x: side(i), y: .3 }, 90); }
    },
    *wall() { yield* F.upTheWall(m.wall.n); yield* b.until(() => p.grounded, on, 600, 'the top of the wall'); },
    /** Round to the sentry on the quay and a Spin at it, another at the boxes it keeps, and to the foot of the first ladder. */
    *silence() {
      const t = m.wall, gun = nearest('sentry', t.gun), pull = q => Math.max(-1, Math.min(1, q * 1.2)), to = (s, dx) => () => ({ x: pull(m.bend.turn + dx - p.pos.x), y: pull(s - along()) });
      yield* run(t.gun - .6, -3.8); yield* b.until(() => !gun.alive || gun.group.position.distanceTo(p.pos) < 2.1, to(t.gun + .1, -9), 120, 'the sentry'); if (gun.alive) yield* b.spin({});
      yield* b.calmly(b.until(k => along() > t.face - 1.3 || k > 60, to(t.face, -7.3), 90, 'its boxes')); yield* b.hold({}, 4); yield* b.spin({}); yield* b.hold({}, 8);
      yield* b.until(() => p.pos.x > m.bend.turn - 2.6, to(t.face - 3.4, -1.5), 120, 'the foot of the ladder');
    },
    *'wall*'() { yield* F.silence(); yield* F.wall(); },
    /** The way out to the crystal, for which he has to hang about: so the sentry first. Then from the third ladder to the LEFT, not the right, when the ladder out there is on its way back. */
    *crystal() {
      const { line } = level.ladders.find(q => q.anchor.x < m.bend.turn - 6 && Math.abs(q.anchor.z - m.bend.end + m.wall.face) < 2);
      yield* F.silence(); yield* F.upTheWall(3); yield* b.hold(on, 20);
      // (without climbing on: from its top rung he would reach the fifth, which hangs over it)
      yield* b.until(() => line.theta > .2 && line.thetaV < 0, {}, 260, 'the ladder out there'); yield* b.leap(8, { x: -1 }); yield* b.hold({ x: -1 }, 4);
      yield* b.until(() => p.state === 'rope' || p.state === 'hang', { x: -1, y: .3 }, 90, 'the ladder, or the edge over it'); yield* b.until(() => p.grounded, on, 600, 'the top of the shoulder'); b.mark('shoulder');
      yield* b.until(() => p.hasCrystal, steer(-8.6), 240, 'the crystal'); b.mark('crystal');
      yield* b.until(() => p.pos.x > m.bend.turn - 2.1, { x: 1, y: -.2 }, 240, 'the way back'); yield* b.hold(right, 20);
    },
    *turn(first = F.lanePipe(m.turn)) {
      const t = m.turn;
      yield* first; yield* b.bounce(on); yield* b.land(steer(0));
      yield* b.until(() => p.dropInPerch || along() > t.in + 1.8, on, 200, 'the pipe after the net');
      if (p.dropInPerch) { yield* b.hold(on, 6); yield* b.hold({ y: 1, jump: true }, 3); }
      yield* b.until(() => p.vertAir && along() > t.out2 - 3, on, 400, 'the last wall'); yield* b.until(() => p.state === 'grind', { y: 1, grind: true }, 220, 'the rail round the turn');
      yield* b.balance(() => along() < t.steel - 4.65 - .9); yield* b.hold({ jump: true, grind: true }, 3); yield* b.until(() => p.state !== 'grind', {}, 20, 'the hop over the steel');
      yield* b.until(() => p.state === 'grind', i => ({ grind: i > 2 && i % 6 < 3 }), 60, 'the rail behind the steel');
      let far = along(), px = p.pos.x, pz = p.pos.z; // (how far along the rail he is, round the turn as well)
      const gone = () => { far += Math.hypot(p.pos.x - px, p.pos.z - pz); px = p.pos.x; pz = p.pos.z; return far; };
      for (const at of [t.spin0, t.spin1]) { yield* b.balance(() => gone() < at - 2.4); yield* b.spinning(b.balance(() => gone() < at + 1), () => true); }
      yield* b.balance(); yield* b.land(right); yield* b.hold(right, 20);
    },
    /** Leaning to the right from the drop on, he takes the whole line; with a Spin on it costs him no speed. The net has him at its edge, and he is back in the middle with the bounce. */
    *'turn*'() {
      const t = m.turn, lean = { x: 1, y: 1 };
      yield* F.turn(function* () {
        yield* b.until(() => p.dropInPerch || along() > t.lip + 1.2, steer(0), 500, 'the near lip');
        if (p.dropInPerch) { yield* b.hold(on, 6); yield* b.hold({ y: 1, jump: true }, 3); }
        b.left = null; yield* b.spinning(b.until(() => p.vertAir && along() > t.out - 3, lean, 400, 'the far wall'), () => along() > t.lip + (b.spinFrom ?? 1.5));
        yield* b.hold(on, 3); yield* b.hold({ y: 1, jump: true }, 4); yield on;
      }());
    },
    // --------------------------------------------------------------- the climb
    *cargo(nest = false) {
      const t = m.cargo;
      if (!p.freeSkate) { yield* b.hold({}, 6); yield* b.hold({ x: 1, jump: true }, 40); yield* b.hold(right, 2); }
      yield* b.until(() => p.speed > 30, right, 400, 'the pad'); b.mark('pad');
      yield* b.until(() => p.pos.x > t.ring + 9, right, 400, 'the way out of the loop'); b.mark('round');
      yield* b.to(t.lip - .9); yield* b.caught(); b.mark('net');
      yield* b.until(() => p.pos.x > t.edge - .8, { x: 1, y: .45 }, 400, 'the far side of the net');
      for (let i = 0; i < 3; i++) {
        yield* b.leap(); yield* b.caught({ x: 1, y: .6 }, 90); yield* b.hold(on, 10);
        // (off the ladder on the spot, down past it onto the TNT, and what that throws him up to is the ladder he left)
        if (nest && !i) { yield* b.leap(3, {}); yield* b.until(() => p.vVel > 13, {}, 120, 'the TNT'); b.left = null; yield* b.caught(on, 90); yield* b.hold(on, 10); }
      }
      yield* b.leap(6); yield* b.land();
    },
    *'cargo*'() { yield* F.cargo(true); },
    *ropes() {
      const t = m.ropes, struck = move => b.spinning(move, () => level.crates.some(c => c.alive && c.mesh.position.z < p.pos.z - 1 && c.mesh.position.distanceTo({ x: p.pos.x, y: p.pos.y + .9, z: p.pos.z }) < 1.86));
      if (!p.freeSkate) { yield* b.to(t.edge - 2.4); yield* b.until(() => b.near(2, .75), {}, 400, 'the rope'); }
      // (up to the height of the box that hangs behind the far end of each, and no further: a Spin there, and off)
      const at = y => p.pos.y < y - .1 ? 1 : p.pos.y > y + .5 ? -1 : 0, out = (i, y) => struck(b.until(k => k >= 6 && b.far(i, .82) && Math.abs(p.pos.y - y) < .9, () => ({ y: at(y) }), 600, 'the far end of the rope'));
      yield* b.brink(t.edge, 10); yield* b.caught(right, 90); yield* out(2, t.one); yield* b.leap(12); yield* b.caught(right, 120); b.mark('net');
      yield* struck(b.until(() => stuck() || p.pos.x > t.net - .3, () => ({ x: 1, y: at(t.between) * .45 }), 240, 'the far side of the net')); yield* b.leap(); yield* b.caught(right, 120);
      yield* out(3, t.two); yield* b.leap(12);
      // (down on the arrow, up to the box over it, and on)
      yield* thrown(); yield* struck(b.land());
    },
    *uphill(high = false) {
      const t = m.uphill;
      yield* b.enter(t.lip); yield* b.over(t.out, t.outY); yield* b.caught(); yield* b.climb(t.outY);
      if (high) yield* b.until(() => p.pos.y > t.outY + 3.9, on, 200, 'the top rung'); // (from there the leap goes through two boxes)
      yield* b.leap(); yield* b.land(); yield* b.enter(t.in);
      yield* b.over(t.out2, t.outY2); yield* b.caught(); yield* b.hold(on, 10);
      yield* b.until(() => p.pos.y > t.top - 2.2, on, 400, 'the top of the ladder'); yield* b.leap(8); yield* b.land();
    },
    *'uphill*'() { yield* F.uphill(true); },
    *balls() {
      const t = m.balls; yield* held(() => p.pos.x > t.last - 1.1); yield* b.jump(3); for (let i = 0; i < t.n; i++) { yield* b.caught(right, 90); yield* b.hold(on, 24); yield* b.leap(8); }
      // (down on the arrow, and up on to the last step)
      yield* thrown(); yield* b.land();
    },
    // (back to the ladder he came up. From it he watches the robot, and leaps as it comes to the end of its walk: down on its arrow, up under the
    // boxes while it drives on, and home over the ladder)
    *'balls*'() {
      const t = m.balls, bot = level.enemies.find(e => e.kind === 'carrier' && Math.abs(e.group.position.x - t.quay + 5) < 6), arrow = () => bot.cargo.mesh.position.x, to = x => Math.max(-1, Math.min(1, (x - p.pos.x) * 4));
      const box = () => level.crates.filter(c => c.alive && !c.cargo && Math.abs(c.mesh.position.x - t.quay + 5) < 4 && c.mesh.position.y > t.y + 5).sort((q, w) => w.mesh.position.x - q.mesh.position.x)[0];
      if (p.freeSkate) yield* b.until(() => !p.freeSkate, { grab: true }, 200, 'his feet'); // (on the board he could not steer in the air)
      yield* b.until(() => p.pos.x < t.back + .7, { x: -1 }, 200, 'the edge'); yield* b.leap(6, { x: -1 }); yield* b.caught({ x: -1, y: .3 }, 90); yield* b.until(() => p.pos.y > t.y + 1.5, on, 200, 'over the floor');
      yield* b.until(() => bot.dir > 0 && bot.state === 'patrol' && Math.abs(bot.group.position.x - bot.x1 + 1.45) < .16, {}, 900, 'the robot'); yield* b.leap(3, { x: -1 });
      while (box()) {
        for (;;) {
          yield* b.calmly(b.until(() => p.grounded || p.vVel > 14.5, () => ({ x: to(arrow()), jump: !p.grounded && p.vVel < 0 }), 200, 'the arrow under him'));
          if (!p.grounded) break;
          // (it came down beside it: a step back, and up onto it)
          yield* b.calmly(b.until(() => Math.abs(arrow() - p.pos.x) > 1.4, () => ({ x: Math.sign(p.pos.x - arrow()) || 1 }), 60, 'room for a jump')); yield {}; yield* b.calmly(b.hold({ jump: true }, 12));
        }
        b.mark('arrow'); const x = box().mesh.position.x;
        // (one still too far to come up under: he lets the arrow take him there)
        yield* Math.abs(x - p.pos.x) < 2.9 ? b.spinning(b.until(() => p.vVel < 0, () => ({ x: to(x), jump: true }), 100, 'the top'), () => p.vVel < 4.5) : b.calmly(b.until(() => p.vVel < 0, () => ({ x: to(arrow() - .3), jump: true }), 100, 'the top'));
      }
      // (down behind it, if it walks away from the ladder; or else in front of it, and over the two of them to the edge)
      if (bot.dir < 0) yield* b.calmly(b.until(() => p.grounded, () => ({ x: to(bot.group.position.x + 2) }), 200, 'the floor'));
      else {
        yield* b.calmly(b.until(() => p.grounded, () => ({ x: to(arrow() - 2) }), 200, 'the floor')); yield* b.calmly(b.until(() => arrow() - p.pos.x < 1.9, {}, 200, 'the robot'));
        yield* b.calmly(b.hold({ x: 1, jump: true }, 14)); yield* b.calmly(b.until(() => p.grounded, () => ({ x: to(t.quay - .8) }), 200, 'the far side of it'));
      }
      yield* b.until(() => p.pos.x > t.quay - .6, right, 400, 'the edge'); b.left = null; yield* b.leap(6); yield* b.caught({ x: 1, y: .3 }, 120);
      yield* b.until(() => p.pos.y > t.y, on, 300, 'over the floor'); yield* b.leap(6); yield* b.land(); yield* F.balls();
    },
    *tower(all = false) {
      const t = m.tower, net = i => t.mid + (i % 2 ? -t.side : t.side), to = x => () => ({ x: Math.max(-1, Math.min(1, (x + (b.aside ?? 0) - p.pos.x) * 1.2)) }), over = i => to(net(i));
      // (Straight up until he is past the rim of the next net, and only then over it: who steers at once catches its edge, and climbs.)
      const past = i => () => { const at = p.pos.x - (b.aside ?? 0) - net(i), rim = Math.sign(at) * 2.8; return to(p.pos.y > t.low - 3.9 + i * t.up ? net(i) : net(i) + (Math.abs(at) > 2.8 ? rim : at))(); };
      // What the bot holds comes to meet him, and throws him onto the first net: he jumps so that it is under him as he comes down.
      // (If it is walking away, or about to, he waits until it has turned.)
      const bot = level.enemies.find(e => e.bot && Math.abs(e.x1 - t.end) < .1), turns = () => bot.state === 'turn' ? (bot.bot.turn - bot.stateT) * 60 : 0;
      const lid = n => bot.group.position.x - 1.16 - Math.max(0, n - turns()) * bot.speed / 60, comes = () => !bot.alive || ((bot.state === 'turn' ? bot.bot.next : bot.dir) < 0 && lid(31) > bot.x0 - 1);
      yield* b.until(() => bot.alive ? comes() && p.pos.x + .15 * 31 > lid(31) - .1 : p.pos.x > net(0) - 4, () => ({ x: comes() || p.pos.x < t.wait ? 1 : 0 }), 600, 'the bot');
      yield* b.jump(2);
      const first = function* () { const last = p.trampolineLaunchId; while (p.trampolineLaunchId === last) { yield p.pos.x > net(0) - .5 ? over(0)() : right; if (p.grounded && Math.abs(p.pos.x - net(0)) < 3.4) yield* b.jump(2, over(0)); } };
      yield* first();
      if (all) {
        // Every box: he stays on the first net until it has gone off under him, and spins at the top of every throw. Should he have
        // come down on the bot's head, he goes back for the box it dropped; and what that is too far away for, a slam does.
        const tnt = bot.cargo, bang = level.crates.find(c => c.bang && Math.abs(c.mesh.position.x - t.bang) < .1);
        const down = function* (x, done, slam) {
          while (!done()) {
            const thrown = p.trampolineAir && (p.vVel > 0 || p.pos.y > t.low), way = to(thrown ? net(0) - 1.7 : x())();
            if (p.grounded) yield* b.jump(8, way); else yield { ...way, grab: slam && !p.trampolineAir && p.vVel < 0 && Math.abs(p.pos.x - x()) < .6 };
          }
          yield* first(); yield* b.bounce(over(0));
        };
        if (tnt.alive && tnt.fuse === undefined) yield* down(() => tnt.mesh.position.x, () => tnt.fuse !== undefined, false);
        while (tnt.alive) yield* b.bounce(over(0));
        if (!bang.bangUsed) yield* b.bounce(over(0));
        if (!bang.bangUsed) yield* down(() => t.bang, () => bang.bangUsed, true);
      }
      for (let i = 1; i < t.n; i++) yield* all ? b.spinning(b.bounce(past(i)), () => p.vVel < 3) : b.bounce(past(i));
      yield* all ? b.spinning(b.land(), () => p.vVel < 0) : b.land();
    },
    *'tower*'() { yield* F.tower(true); },
    *shaft(all = false) {
      const t = m.shaft;
      // Over the bot with the steel box: he goes when it comes, and will still be coming when they meet, and jumps so that he comes down
      // behind it. (Where it has been beaten its box stands in the way.)
      const bot = level.enemies.find(e => e.bot && e.x1 < t.left && e.x1 > t.left - 5), turns = () => bot.state === 'turn' ? (bot.bot.turn - bot.stateT) * 60 : 0;
      const gap = () => (bot.alive ? bot.group : bot.cargo.mesh).position.x - p.pos.x, comes = () => !bot.alive || ((bot.state === 'turn' ? bot.bot.next : bot.dir) < 0 && bot.group.position.x - Math.max(0, gap() - 4.7) / 11 * bot.speed > bot.x0 + .3);
      yield* b.until(() => comes() && gap() < 3.5 + (bot.alive ? Math.max(0, 36 - turns()) * bot.speed / 60 : 0), () => ({ x: comes() || p.pos.x < t.wait ? 1 : p.pos.x > t.wait + .4 ? -1 : 0 }), 900, 'the bot');
      yield* b.calmly(b.jump(2)); yield* b.calmly(b.land());
      yield* b.to(t.right - 2.8); yield* b.jump(10);
      const face = (way, name) => b.until(() => p.grounded || (way > 0 ? p.pos.x > t.right - .62 : p.pos.x < t.left + .62), { x: way }, 120, name), kick = function* (way) { b.mark('kick'); yield* b.hold({ x: way, jump: true }, 2); yield { x: -way }; };
      const half = way => () => (p.pos.x - (t.left + t.right) / 2) * way > 0;
      for (let i = 0, way = 1; i < 14; i++, way = -way) {
        yield* all && i > 1 && i < 5 ? b.spinning(face(way, `face ${i + 1}`), half(way)) : face(way, `face ${i + 1}`);
        // (over the parapet, or just short of it: then he falls back against the face, and kicks again)
        if (way > 0 && p.pos.y > t.top) yield* b.until(() => p.grounded || p.pos.y < t.top, { x: way }, 90, 'the parapet');
        // (slid off the near face on to the canopy over the way in: a jump from there, instead of a kick)
        if (p.grounded && p.pos.y > t.top - 9.4 && p.pos.y < t.top - 8) { yield* b.jump(10); way = -1; continue; }
        if (p.grounded) break;
        yield* kick(way);
      }
      yield* b.land();
      if (p.pos.y < t.top - .5) throw new Error(`still in the shaft: ${at(p)}`);
      if (all) {
        // Every box: back over the mouth of it from above, and a seventh kick.
        const left = { x: -1 };
        yield* b.to(t.right + 3); yield* b.until(() => p.pos.x < t.right + 1.8, left); yield* b.jump(10, left); yield* face(-1, 'the near face again'); yield* kick(-1);
        yield* b.spinning(b.land(), () => p.pos.x > (t.left + t.right) / 2 - 1.2); if (p.pos.y < t.top - .5) throw new Error(`back in the shaft: ${at(p)}`);
      }
    },
    *'shaft*'() { yield* F.shaft(true); },
    *encore(all = false) {
      const t = m.encore, spun = (move, met) => all ? b.spinning(move, met) : move;
      yield* b.enter(t.lip); yield* b.over(t.out, t.outY); yield* b.caught(); yield* b.climb(t.outY); yield* b.leap();
      yield* spun(b.bounce(), () => p.vVel < 4);
      // (thrown a little further than the ball, he comes down on the perch by himself, where it would have taken him)
      const from = b.left; b.left = undefined;
      yield* b.until(() => holding(p) && holding(p) !== from || p.grounded && p.pos.y > t.perch - .5, { x: 1, y: .3 }, 200, 'a hold, or the perch');
      if (!p.grounded) { yield* b.hold(on, 24); yield* b.leap(8); } yield* b.land();
      // (a tap, and he comes down on the first half of the arrows: a late one still finds the second)
      // (down in front of them he hops again; and down behind them he runs on, off the end of the perch and into the net)
      yield* b.to(t.spring - 5.2); yield* b.jump(2); yield* b.hold(right, 10); yield* b.until(() => p.vVel > 14 || p.grounded, right, 90, 'the springboard'); if (p.grounded && p.pos.x < t.spring) yield* b.jump(4);
      yield* b.caught(right, 120); b.mark('net'); yield* alongNet(); yield* b.leap(); yield* b.caught(right, 120);
      yield* spun(all ? b.until(k => k >= 6 && b.far(4, .85), () => ({ y: p.pos.y < t.perch + 5.4 ? 1 : 0 }), 600, 'the far end of the rope') : swungOver(4, .85, 6), () => level.crates.some(c => c.alive && c.mesh.position.x - p.pos.x < .95 && c.mesh.position.x > p.pos.x && Math.abs(c.mesh.position.y - p.pos.y - 1) < 1.4)); yield* b.leap();
      yield* b.tapRail(() => right, 120, 'the last rail'); yield* b.balance();
      // (Grind is simply held on to, over the end of the rail)
      yield* b.until(() => p.state === 'grind', { x: 1, grind: true }, 60, 'the rest of the rail'); yield* b.balance(); yield* b.land(); yield* b.over(t.out2, t.outY2, 3);
    },
    *'encore*'() { yield* F.encore(true); },
    *last(all = false) {
      const t = m.last;
      if (!all) { yield* b.bounce(); yield* b.land(); yield* b.hold(right, 90); return; }
      // Every box: Jump held on the net throws him past the bell to the end of the pole. The first Spin takes the notes, the second rings
      // the bell; and he lets the net carry him, or he would come down on the way out. Has he missed anything, he stops, turns and goes
      // back over the edge of the gallery, slowly, so that he comes down on the end of the net (on foot he catches the edge first, and
      // lets go of it), and is thrown again.
      const left = () => level.crates.some(c => c.alive && !c.nitroBang && c.mesh.position.x > t.net), way = () => p.pos.x - p.prevPos.x;
      const short = () => ({ x: p.pos.x > t.x + 1 ? -1 : p.pos.y > t.gallery && p.pos.x < t.x + .5 ? 1 : 0 });
      for (let n = 0; n < 4; n++) {
        yield* b.bounce(() => ({ x: !n ? 1 : p.state === 'hang' ? -1 : 0, jump: p.vVel < 0 && p.pos.y < t.y + 2.5 }));
        for (let i = 0; i < 40; i++) yield { ...(!n && i < 12 ? right : short()), jump: true, spin: i > 5 && i < 12 || i > 33 };
        yield {}; yield* b.land(short);
        if (!left()) break;
        yield* b.until(() => Math.abs(way()) < .004, () => ({ x: -Math.sign(way()) }), 200, 'a stop'); yield* b.hold({}, 15);
        yield* b.until(() => p.pos.x < t.x - .05, () => ({ x: way() > -.03 ? -1 : 0 }), 600, 'the edge of the gallery');
      }
      yield* b.hold({}, 12); yield* b.hold(right, 160);
    },
    *'last*'() { yield* F.last(true); },
  };
  return F;
}

/** What a listener hears the beat in. */
const ACCENTS = new Set(['catch', 'bounce', 'land', 'letgo', 'offrail', 'grind', 'vert', 'mount', 'kick', 'foe', 'stomp', 'box']);
/** How fast something he lands on throws him up: a box or an enemy, an arrow, an arrow with Jump held (tuning.ts). */
const STOMPS = [14, 16, 20];
/** The phrase a hand plays: `wall*` is the wall with every box of it, and the crystal is on the wall too. */
const phraseOf = id => id === 'crystal' ? 'wall' : id.replace(/\*$/, '');

export function makePierBot({ p, level, course, CONST, makeInput }) {
  const DT = CONST.fixedStep;
  const crateAt = c => c.mesh?.position ?? c.pos ?? c.group?.position;
  // The clips that pose him are not loaded without a page, and nothing else puts his hips back where they belong: a reach
  // from the board to a ladder would lift them, and the body that takes the fruit, a little further with every step.
  const hips = p.animationRig?.jointsById.get('hips')?.node, belt = hips?.position.clone();

  /**
   * Plays `ids` (every phrase, from the spawn, when there are none), or `hold`: one input and nothing else. `warm` seconds of
   * the level's clock go by first, so that everything that swings is met at another point of its round; or the clock is put
   * forward to `clock` at once. `foot`: which one is in front whenever he gets on the board, 1 the right, -1 the left. (He is given
   * the left, and has the other one there after a half turn; how far he reaches to either side of a rail goes by it.)
   */
  function play({ ids = null, all = false, warm = 0, clock = 0, seconds = 300, hold = null, tune = null, late = 0, foot = 0, watch = null } = {}) {
    level.reset(true);
    level.time = clock; // (it runs on through a reset, and everything that moves is a function of it)
    p.respawn(level, true);
    if (hips) belt.copy(hips.position); // (as he was built: whoever drove him before may have left them anywhere)
    const b = hands(p, level), hand = phrases(b, course), mind = {};
    const list = ids ?? course.PHRASES.map(({ id }) => all && hand[`${id}*`] ? `${id}*` : id), first = course.PHRASES.find(q => q.id === phraseOf(list[0]));
    if (ids) { p.pos.set(first.from[0], first.from[1] + .05, first.from[2]); p.prevPos.copy(p.pos); }
    const was = {}, log = [], path = [], ticks = [];
    let step = 0, fail = null, lead = true, rode = false;
    const boxes = () => level.crates.filter(c => !c.alive && counts(c)).length + level.checkpoints.filter(c => c.active).length, before = boxes();
    const event = (what, name) => log.push({ what, ...(name ? { name } : {}), step, x: p.pos.x, y: p.pos.y, z: p.pos.z, v: p.speed, up: p.vVel, board: p.freeSkate });
    const tick = want => {
      const input = makeInput({ moveX: want.x ?? 0, moveY: want.y ?? 0 });
      for (const k of ['jump', 'spin', 'grab', 'grind']) {
        const held = !!want[k];
        input[`${k}Held`] = held; input[`${k}Pressed`] = held && !was[k];
        if (k === 'jump') input.jumpReleased = !held && !!was.jump;
        was[k] = held;
      }
      const had = level.pickups.filter(q => q.alive && !q.magnetOwner).length;
      if (hips) hips.position.copy(belt);
      p.step(DT, input, level); level.update(DT); p.flushLevelCrateRewards(level); p.commitRenderStep(level); input.consumeEdges();
      if (foot && p.freeSkate && !rode) p.stance = foot;
      rode = p.freeSkate;
      if (!lead) { step++; heard(); watch?.(step); const { min, max } = p.reach(0); path.push({ feet: [p.pos.x, p.pos.y, p.pos.z], how: p.state !== 'ride' ? p.state : p.vertAir ? 'hang' : p.freeSkate ? 'board' : 'foot', spin: p.spinning, ring: p.loopStatus.active, body: [[min.x, min.y, min.z], [max.x, max.y, max.z]] }); for (let n = had - level.pickups.filter(q => q.alive && !q.magnetOwner).length; n > 0; n--) ticks.push(step); }
    };
    /** What he has hit: an enemy beaten, a box broken (those of one stroke are one), a landing on something that threw him up again. */
    const alive = () => ({ foes: level.enemies.filter(e => e.alive).length, boxes: boxes(), up: p.vVel, air: !p.grounded, net: p.trampolineLaunchId });
    let hit = null;
    const heard = () => {
      const now = alive(), last = hit ?? now; hit = now;
      if (now.foes < last.foes) event('foe');
      if (now.boxes > last.boxes) event('box');
      if (!p.vertAir && now.up > last.up + 1 && STOMPS.some(v => Math.abs(now.up - v) < .02)) event('stomp');
    };
    for (let i = 0; i < 20 + Math.round(warm / DT); i++) tick({});
    lead = false;
    b.mark = name => event(name === 'kick' ? 'kick' : 'mark', name);
    Object.assign(b, tune, { late });
    const slow = []; // (the buttons of the last few steps, for a hand that is `late`)
    const route = hold ? (function* () { for (;;) yield hold; })()
      : (function* () { for (const id of list) { event('phrase', id); yield* hand[id](); } yield* b.hold({ x: 1 }, 10); })();
    const seen = () => ({ state: p.state, board: p.freeSkate, ground: p.grounded, vert: p.vertAir, net: p.trampolineLaunchId });
    for (let now = seen(); step * DT < seconds; ) {
      let next;
      try { next = route.next(); } catch (error) { fail = error.message; break; }
      if (next.done) break;
      let want = next.value;
      if (!hold) want = reflex(p, level, want, mind);
      if (late) { slow.push(want); const { jump, grind, spin } = slow.length > late ? slow.shift() : {}; want = { ...want, jump, grind, spin }; }
      if (want.jump && !was.jump) event('press'); else if (!want.jump && was.jump) event('release');
      tick(want);
      const last = now; now = seen();
      if (p.isBailing || now.state === 'dead') { event('fall'); fail = `${p.isBailing ? 'bailed' : 'died'}: ${at(p)}`; break; }
      if (now.net !== last.net) event('bounce');
      if (now.state !== last.state) event(now.state === 'rope' ? 'catch' : now.state === 'grind' ? 'grind' : now.state === 'hang' ? 'ledge' : last.state === 'grind' ? 'offrail' : last.state === 'rope' ? 'letgo' : now.ground ? 'land' : 'air');
      else if (now.ground !== last.ground) event(now.ground ? 'land' : 'air');
      else if (now.board && !last.board) event('mount');
      if (now.vert !== last.vert) event(now.vert ? 'vert' : 'out');
      if (now.state === 'finished') break;
    }
    return { fail, seconds: step * DT, finished: p.state === 'finished', log, path, ticks, boxes: boxes() - before, left: left(new Set(list.map(phraseOf))), crystal: p.hasCrystal, x: p.pos.x, y: p.pos.y, z: p.pos.z };
  }

  /** The boxes of these phrases that count and still stand (checkpoints with them), each by its name and place. */
  const counts = c => !c.metal && !c.metalBounce && !c.bang && !c.nitroBang;
  function left(ids) {
    const of = o => { for (let at = o; at; at = at.parent) if (Number.isInteger(at.userData?.editorIdx)) return at.userData.editorIdx; return -1; };
    const out = [];
    for (const c of level.crates) if (c.alive && counts(c)) { const i = of(c.mesh); if (ids.has(course.OWNERS[i])) out.push(`${course.PIER_PRESSURE_LEVEL.components[i]?.nm ?? 'a box'} (${c.pending ? 'still an outline, ' : ''}${c.mesh.position.toArray().map(v => v.toFixed(1)).join(' ')})`); }
    for (const c of level.checkpoints) if (!c.active) { const i = of(c.mesh); if (ids.has(course.OWNERS[i])) out.push(`${course.PIER_PRESSURE_LEVEL.components[i]?.nm ?? 'a checkpoint'}`); }
    return out;
  }

  /** A ride's accents as beats, phrase by phrase: `[[id, [[what, beats since the last], …]], …]`. */
  function beats(ride) {
    const out = [];
    let last = null;
    for (const e of ride.log) {
      if (e.what === 'phrase') out.push([e.name, []]);
      else if (e.what === 'box' && last !== null && e.step - last < 6) continue; // (a stroke that breaks more than one, or what another accent has told already)
      else if (ACCENTS.has(e.what)) { out.at(-1)?.[1].push([e.what, last === null ? 0 : (e.step - last) * DT / BEAT]); last = e.step; }
    }
    return out;
  }
  return { play, beats };
}

/**
 * THE FRUIT. A fruit is drawn to him from REACH away, flies to the counter and is heard there, about a beat after it was taken
 * (27 or 28 steps on the average of eight phrases in the game itself, at 16:9). So for the ride to be heard in even half beats
 * from a take-off on, each has to be taken on one, and hangs on his way as far ahead as he reaches it then.
 *
 * RUNS are what it counts, as `[phrase, from, i, to, j, lead, leap]`: half beat by half beat from that phrase's i-th event
 * `from` to the j-th event `to` after it. It can begin some half beats earlier (`lead`), and a leap from hold to hold has one (`leap`).
 */
const REACH = 1.75, HOVER = .12, CHEST = 1.1;
const RUNS = [
  // (the run-up ticks the count before the first jump)
  ['count', 'air', 0, 'land', 3, 6], ['count', 'stomp', 0, 'land', 0], ['refrain', 'out', 0, 'land', 0, 1],
  ['triple', 'vert', 0, 'land', 0, 1], ['triple', 'vert', 1, 'land', 0, 1], ['triple', 'out', 2, 'land', 0, 1],
  ['net', 'out', 0, 'bounce', 0, 1], ['net', 'bounce', 0, 'land', 0], ['net', 'out', 1, 'land', 0, 1],
  ['ladder', 'out', 0, 'catch', 0, 1], ['ladder', 'letgo', 0, 'land', 0], ['ladder', 'out', 1, 'land', 0, 1],
  ['grind', 'grind', 0, 'land', 0, 1], ['grind', 'out', 1, 'land', 0, 1],
  ['chain', 'out', 0, 'bounce', 0, 1], ['chain', 'bounce', 0, 'catch', 0], ['chain', 'letgo', 0, 'bounce', 0], ['chain', 'bounce', 1, 'land', 0], ['chain', 'out', 1, 'land', 0, 1],
  ['bend', 'grind', 0, 'land', 0, 1],
  ['slalom', 'grind', 0, 'land', 0], ['swings', 'out', 0, 'catch', 0, 1], ['swings', 'letgo', 0, 'catch', 0, 1, true], ['swings', 'letgo', 1, 'land', 0],
  ['zigzag', 'bounce', 0, 'bounce', 0], ['zigzag', 'bounce', 1, 'bounce', 0], ['zigzag', 'bounce', 2, 'bounce', 0], ['zigzag', 'bounce', 3, 'land', 0],
  // (past the three whirlers, a beat from each to the next, and on to the wall)
  ['wave', 'air', 0, 'land', 2], ['wave', 'land', 2, 'foe', 2], ['wall', 'air', 0, 'catch', 0, 4], ['wall', 'letgo', 0, 'catch', 0, 1, true], ['wall', 'letgo', 1, 'catch', 0, 1, true], ['wall', 'letgo', 2, 'catch', 0, 1, true], ['wall', 'letgo', 3, 'catch', 0, 1, true],
  ['turn', 'out', 0, 'bounce', 0, 1], ['turn', 'bounce', 0, 'land', 0], ['turn', 'vert', 1, 'grind', 0], ['turn', 'grind', 0, 'land', 0],
  ['cargo', 'pad', 0, 'catch', 0, 4], ['cargo', 'letgo', 0, 'catch', 0, 1, true], ['cargo', 'letgo', 1, 'catch', 0, 1, true], ['cargo', 'letgo', 2, 'catch', 0, 1, true], ['cargo', 'letgo', 3, 'land', 0, 1, true],
  ['ropes', 'letgo', 0, 'catch', 0, 1, true], ['ropes', 'letgo', 1, 'catch', 0, 1, true], ['ropes', 'letgo', 2, 'stomp', 0], ['ropes', 'stomp', 0, 'land', 0],
  ['uphill', 'out', 0, 'catch', 0, 1, true], ['uphill', 'letgo', 0, 'land', 0], ['uphill', 'out', 1, 'catch', 0, 1, true], ['uphill', 'letgo', 1, 'land', 0, 1, true],
  ['balls', 'letgo', 0, 'catch', 0, 1, true], ['balls', 'letgo', 1, 'catch', 0, 1, true], ['balls', 'grind', 0, 'catch', 0, 1], ['balls', 'letgo', 2, 'stomp', 0, 1, true], ['balls', 'stomp', 0, 'land', 0],
  ['tower', 'stomp', 0, 'bounce', 0], ['tower', 'bounce', 0, 'bounce', 0], ['tower', 'bounce', 1, 'bounce', 0], ['tower', 'bounce', 2, 'bounce', 0], ['tower', 'bounce', 3, 'land', 0],
  ['shaft', 'kick', 0, 'land', 0],
  ['encore', 'out', 0, 'catch', 0, 1, true], ['encore', 'letgo', 0, 'bounce', 0], ['encore', 'bounce', 0, 'catch', 0], ['encore', 'letgo', 1, 'land', 0, 1, true], ['encore', 'letgo', 2, 'catch', 0, 1, true],
  ['encore', 'stomp', 0, 'catch', 0, 1], ['encore', 'letgo', 3, 'grind', 0], ['encore', 'grind', 0, 'land', 0], ['last', 'bounce', 0, 'land', 0, 3],
];
/** The steps at which each run of a ride's events begins and ends: `[phrase, start, end, lead, leap]`. */
function runsOf(ride) {
  const steps = {};
  let id = null;
  for (const e of ride.log) { if (e.what === 'phrase') { id = e.name; steps[id] = e.step; } else (steps[`${id} ${e.what === 'mark' ? e.name : e.what}`] ??= []).push(e.step); }
  return RUNS.map(([phrase, from, i, to, j, lead = 0, leap = false]) => {
    const start = steps[`${phrase} ${from}`]?.[i], stop = steps[`${phrase} ${to}`]?.filter(n => n > start)[j];
    if (start === undefined || stop === undefined) throw new Error(`the ride has no ${from} ${i} to ${to} ${j} in ${phrase}`);
    return { phrase, begun: steps[phrase], start, end: stop + (to === 'catch' ? 2 : 0), lead, leap };
  });
}
/** How far from its half beat each fruit of a ride was taken, in steps, run by run. */
export function evenness(ride) {
  return runsOf(ride).map(({ phrase, begun, start, end, lead }) => ({ phrase, off: ride.ticks.filter(n => n > Math.max(begun, start - lead * HALF - 4) && n <= end).map(n => { const k = n - start; return k - Math.round(k / HALF) * HALF; }) }));
}
/** Where the fruit of a ride hangs: phrase by phrase, from its first mark on. */
export function fruitOf(ride, course) {
  const out = {}, all = [], step = n => ride.path[Math.max(0, Math.min(ride.path.length, n) - 1)];
  /** Chest high over his feet: towards the middle of the ring, in the loop. */
  const loop = course.PHRASES.find(q => q.id === 'cargo');
  const chest = ({ feet: [x, y, z], ring }, high = CHEST) => { const u = ring ? [loop.marks.ring - x, loop.from[1] + loop.marks.radius - y] : [0, 1], l = Math.hypot(...u) || 1; return [x + u[0] / l * high, y + u[1] / l * high, z]; };
  /** In a box, one that a '!' puts there included, or where an enemy stands: the one would be drawn through the other. */
  const things = course.PIER_PRESSURE_LEVEL.components.filter(c => c.t === 'crate' || c.t === 'enemy' && !c.range).map(c => ({ at: c.p, wide: c.t === 'crate' ? .8 : 1.1, tall: c.t === 'crate' ? 1.25 : 1.9 }));
  const taken = ([x, y, z]) => things.some(({ at, wide, tall }) => Math.abs(x - at[0]) < wide && Math.abs(z - at[2]) < wide && y > at[1] - .3 && y < at[1] + tall);
  const away = (q, { body: [min, max] }) => Math.hypot(...q.map((v, i) => Math.max(0, min[i] - v, v - max[i])));
  for (const { phrase, begun, start, end, lead, leap } of runsOf(ride)) {
    const [x, y, z] = course.PHRASES.find(q => q.id === phrase).from;
    const hang = best => { all.push(best.q); (out[phrase] ??= []).push([best.q[0] - x, best.q[1] - y, best.q[2] - z].map(v => Math.round(v * 100) / 100)); };
    /** Of all the places on his way that are still ahead of him at step `want`, the one he comes in reach of at that very step:
     * chest high if it can be, and somewhere else between his knees and his head if not. */
    const place = want => {
      let best = null;
      for (let n = want + 1, on = true; on && n < Math.min(want + 130, ride.path.length); n++) for (const high of [CHEST, .8, 1.4, .5, 1.7]) {
        const q = chest(step(n), high);
        if (all.some(w => Math.hypot(...q.map((v, i) => v - w[i])) < 1.3) || taken(q)) continue; // (nor may two hang in one another)
        let got = Math.max(1, want - 400), soon = null; // (never out of reach before that: he has not been here)
        for (; got < n && away(q, step(got)) > REACH; got++) if (soon === null && away(q, step(got)) <= REACH + HOVER) soon = got;
        let late = got;
        while (late < n && away(q, step(late)) > REACH - HOVER) late++;
        // (it bobs up and down: where he comes at it slowly that alone could move its tick)
        const off = Math.abs(got - want), loose = late - (soon ?? got), cost = off * 10 + loose * 5 + Math.abs(high - CHEST) + (n - want) * .01;
        if (!best || cost < best.cost) best = { q, off, cost };
        if (high === CHEST && got > want + HALF) on = false;
      }
      return best;
    };
    const first = start + (1 - lead) * HALF;
    if (leap) {
      // A leap from hold to hold is hardly longer than his reach. Its one fruit rings as he catches, or half a beat after it.
      const [best] = [first, first + HALF].map(place).filter(Boolean).sort((a, b) => a.cost - b.cost);
      if (best && best.off <= 4) hang(best);
    } else for (let want = first; want < end; want += HALF) { const best = want > begun && place(want); if (best && best.off <= 2) hang(best); }
  }
  return out;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const { withSkateRuntime, makeInput } = await import('./jungle-cup-harness.mjs');
  const args = process.argv.slice(2), ids = args.find(a => !a.startsWith('--'))?.split('+') ?? null, flag = name => args.includes(`--${name}`), [late, foot] = ['late', 'foot'].map(name => Number(args.find(a => a.startsWith(`--${name}=`))?.slice(name.length + 3) ?? 0));
  await withSkateRuntime(async ({ server, scene, Level, player: p, level: stock, CONST }) => {
    const course = await server.ssrLoadModule('/src/levels/pier-pressure.ts'), { findLevel } = await server.ssrLoadModule('/src/level.ts');
    stock.dispose(); p.competitionMode = false;
    const level = new Level(scene, findLevel('pier-pressure'));
    scene.updateMatrixWorld(true);
    const bot = makePierBot({ p, level, course, CONST, makeInput });
    const told = ride => `${ride.fail ? `FELL ${ride.fail}` : ride.finished ? 'finished' : 'done'} after ${ride.seconds.toFixed(1)} s, ${ride.ticks.length} fruit, ${ride.boxes} boxes`;
    if (flag('rounds')) for (let i = 0; i < 8; i++) console.log(`round ${i}/8`, told(bot.play({ ids, late, foot, warm: i * 10 * BEAT / 8, seconds: 60 })));
    else {
      const ride = bot.play({ ids, late, foot, all: flag('all') });
      if (flag('fruit')) { if (ride.fail) throw new Error(ride.fail); for (const [id, list] of Object.entries(fruitOf(ride, course))) console.log(`  ${id}: [${list.map(q => `[${q[2] ? q : q.slice(0, 2)}]`).join(', ')}],`); }
      else {
        if (flag('trace')) for (const e of ride.log) console.log(`${(e.step / 60).toFixed(2).padStart(7)} ${(e.name ?? e.what).padEnd(9)} ${e.x.toFixed(2)}, ${e.y.toFixed(2)}, ${e.z.toFixed(2)}  ${e.v.toFixed(1)} m/s${e.board ? ' board' : ''}`);
        else for (const [id, list] of bot.beats(ride)) console.log(`${id.padEnd(8)} ${list.map(([what, n]) => `${n.toFixed(2)} ${what}`).join('  ')}`);
        if (flag('even')) for (const { phrase, off } of evenness(ride)) console.log(`${phrase.padEnd(8)} ${off.map(n => (n > 0 ? '+' : '') + n).join(' ')}`);
        if (flag('left')) for (const name of ride.left) console.log('  left:', name);
        console.log(told(ride));
      }
    }
    level.dispose();
  });
}
