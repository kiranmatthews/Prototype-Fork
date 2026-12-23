// SKATEBOARD RECIPES for Banana Bay: what to build (functions that place it with the part kit `Coast`) and the scripted player
// that does it. The numbers come from tests with the real Player and Level; the write-up is board.md beside this file.
//
//   import { BUILD, PLAY } from '<this file>';
//   const m = BUILD.flume(k, s0, s1, 20, 2);    // k is a Coast; s along the course, u to the right, y up, as in coast.mjs
//   for (const step of m.moves) k.do(step);     // steps have { do, ... }; in bot.mjs:  DO.slide = m => PLAY.slide(ctx, m)  and so on
//
// ctx, what a scripted player must offer (the same as in climb.mjs; bot.mjs has all of it as closures):
//   p, L                      the Player and the Level
//   tick(q)                   one fixed step; q = { x, y: the stick, y forward along the lane; jump, spin, grab, grind: held or not }
//   at(s, u, pace)            the stick that heads for a place
//   until(met, input, most, what)   ticks until met(i); throws `${what} never came`
//   s(), u()                  where he is along the course and to its right
//   rnd()                     optional: 0..1, makes his presses early or late (without it he plays plainly)
// A tick() for a board must drop q.x while he is in the air (bot.mjs does): there the side stick spins him and he lands crooked.
const r3 = v => { const r = Math.round(v * 1000) / 1000; return r === 0 ? 0 : r; };
const roll = (c, a, b, plain) => c.rnd ? a + (b - a) * c.rnd() : plain;
const FPS = 60;
/** The floor of a slope: y0 before s0, y1 behind s1, a straight line between. */
const slope = (s0, s1, y0, y1) => s => s <= s0 ? y0 : s >= s1 ? y1 : y0 + (y1 - y0) * (s - s0) / (s1 - s0);

/**
 * A kicker from `s - len` up to the brink at `s`, `rise` high: a wedge with an upright end, made as a mesh. The part `ramp` will not do
 * before a gap: it is a slab 1 m thick whose end leans forward, and who rolls off it without a jump is set down on that end, a metre lower.
 */
export function wedge(k, s, y, { len = 3, rise = .6, w = 5.6, color = '#a87546', nm = 'kicker' } = {}) {
  const o = k.p(s - len, 0, y), at = (a, u, h) => { const q = k.p(a, u, y + h); return q.map((v, i) => r3(v - o[i])); };
  return k.add({ t: 'mesh', p: o, vertices: [at(s - len, -w / 2, 0), at(s - len, w / 2, 0), at(s, -w / 2, rise), at(s, w / 2, rise), at(s, -w / 2, 0), at(s, w / 2, 0)].flat(), indices: [0, 1, 2, 1, 3, 2, 2, 3, 5, 2, 5, 4, 0, 2, 4, 1, 5, 3], tex: 'solid', color, flatShading: true, edgeGrinding: false, nm });
}

// ------------------------------------------------------------------ building --
export const BUILD = {
  /**
   * THE FLUME: a half-pipe along the course from (s0, y0) down to (s1, y1), walls curved for `rise` metres and then upright for
   * `upright` more, ending where the beach begins. With `upright: 0` it is an open GULLY (more air, more tumbles).
   * The floor in front of it ends at s0, level with its floor; the ground behind it begins at s1. Never let the pipe run on under
   * that ground: he stays on the pipe and rides on beneath it. Keep the last 16 m before s1 straight, and rock on both sides for 30 m after it.
   * Under it lies a `bed` of rock, .15 m deeper: about one wild ride in a hundred and fifty passes through the pipe's upright wall in
   * the air, and on the bed it goes on beside the pipe and comes out at the foot. Unseen walls stand `edge` metres out from the rim (not
   * nearer: who climbs the wall touches them and stops dead). The cut in the rock is 2 * (w + rise + deck) wide.
   * `gaps` = [[s, length], …] are openings in the pipe, each behind a kick; never without the bed.
   */
  flume(k, s0, s1, y0, y1, { w = 3, rise = 3, upright = 3, deck = 1.2, edge = deck + .4, beach = 36, mouth = 12, fence = true, bed = true, gaps = [], kick = .6, fruit = true, crates = true, bar = null, nm = 'flume', ...more } = {}) {
    const open = !upright, arc = open ? 86 : 90, wall = open ? rise * (1 - Math.cos(arc * Math.PI / 180)) : rise + upright, lip = w + rise, floor = slope(s0, s1, y0, y1);
    // A piece before a gap ends in a kick; the bed runs on under the gap, so who does not fly over it rolls through.
    let from = s0; for (const [at, len] of [...gaps, [s1, 0]]) { const p = from, q = at, up = q < s1 ? kick : 0; k.halfpipe(p, q, up ? s => floor(s) + up * Math.max(0, (s - q + 3) / 3) : floor, { w, rise, arc, lipRise: upright, rails: false, hangLock: true, deck, ...(gaps.length ? { step: 3 } : {}), nm, ...more }); from = q + len; }
    if (bed) k.ground(s0, s1, -lip - edge, lip + edge, s => floor(s) - .15, { sand: false, cuts: 2, step: 4, color: bed === true ? '#b08a68' : bed, nm: `${nm}: its bed` });
    if (beach) k.ground(s1, s1 + beach, -mouth - 4, mouth + 4, () => y1, { nm: `${nm}: the beach at its foot` });
    if (fence) for (const side of [-1, 1]) k.fence(s0, s1 - 1, side, { u: lip + edge, y: y1 - 2, h: y0 - y1 + wall + 14, nm: `${nm}: edge of the course` });
    // The rock goes on beside the beach: who leaves the pipe high on a wall comes down across it at 20 m/s to the side.
    if (beach && fence) for (const side of [-1, 1]) k.fence(s1 - 1, s1 + beach, side, { u: [[s1 - 1, lip + edge], [s1 + 24, mouth]], y: y1 - 2, h: 18, nm: `${nm}: rock beside its foot` });
    // Fruit swings from wall to wall, so the line that takes it is a carve; pairs of boxes stand on the flat.
    if (fruit) for (let s = s0 + 8, i = 0; s < s1 - 4; s += 3.4, i++) { const a = Math.sin(i / 2.4) * 1.1; k.fruit(s, Math.sign(a) * (w * Math.min(1, Math.abs(a) * 1.6) + rise * Math.sin(Math.max(0, Math.abs(a) - .62))), floor(s) + rise * (1 - Math.cos(Math.max(0, Math.abs(a) - .62)))); }
    if (crates) for (let s = s0 + 26, i = 0; s < s1 - 14; s += 34, i++) k.crates(s, [-1.6, 1.6, 0][i % 3], floor(s), 2, 1);
    if (bar) k.rail(bar[0], bar[1], s => floor(s) + 2.3, { nm: `${nm}: rail overhead` });
    return { to: s1, floor, moves: [{ do: 'slide', s: s0, to: s1 + 12, board: true }] };
  },
  /** THE POP: a shallow pipe across the way at any heading. He rolls in at `lip`, is thrown up on the far side and comes down behind it, with no button. Runners run through. Floors end at `from` and begin at `to`. */
  pop(k, lip, y, { rise = 3, arc = 60, half = 1.5, deck = 1.5, len = 9, color = '#e59a63', nm = 'pop pipe', ...more } = {}) {
    const A = arc * Math.PI / 180, reach = rise * Math.sin(A) + half, up = rise * (1 - Math.cos(A)), mid = lip + reach, out = mid + reach, a = k.p(mid, -len / 2, y - up), b = k.p(mid, len / 2, y - up);
    k.add({ t: 'vertramp', vkind: 'half', p: a, pts: [[0, 0, 0, 0], [r3(b[0] - a[0]), r3(b[2] - a[2]), 0, 0]], w: half, rise, arc, arcSteps: 14, deck, rails: false, tex: 'solid', color, nm, ...more });
    return { lip: r3(lip), from: r3(lip - deck), out: r3(out), to: r3(out + deck), moves: [{ do: 'pop', lip: r3(lip), out: r3(out), board: true }] };
  },
  /** THE CROSSING PIPE (deep, one button): the heading must be a multiple of 90. `far` is the height of the wall he leaves by, if it differs. Floors end at `from` and begin at `to`, `y1` high. */
  crossing(k, lip, y, { rise = 3, far = rise, half = 2, deck = 4, len = 12, color = '#e59a63', footing = '#8a6446', nm = 'crossing pipe', ...more } = {}) {
    const mid = lip + rise + half, out = mid + half + far, h = Math.round(k.at(mid).h / 90) * 90, big = Math.max(rise, far), farFirst = ((h % 360) + 360) % 360 < 135, pair = (a, b) => farFirst ? [b, a] : [a, b];
    if (Math.abs(k.at(lip).h - h) > .01 || Math.abs(k.at(out).h - h) > .01) throw new Error(`${nm}: the course must run along an axis at ${lip}`);
    k.add({ t: 'vertramp', vkind: 'half', sideOn: true, p: k.p(mid, 0, y - rise), len, yaw: h + 90, w: half, rise: big, deck, ...(far === rise ? {} : { wallRise: pair(rise, far), wallDeck: [deck, deck] }), tex: 'solid', color, nm, ...more });
    k.add({ t: 'platform', p: k.p((lip + out) / 2, 0, y - rise - 1.06), s: [len, 2, r3(out - lip + 2 * deck)], yaw: h, tex: 'solid', color: footing, edgeGrinding: false, nm: `${nm}: footing` });
    return { lip: r3(lip), from: r3(lip - deck), out: r3(out), to: r3(out + deck), y1: r3(y - rise + far), moves: [{ do: 'crossing', lip: r3(lip), out: r3(out), board: true }] };
  },
  /** A RAIL beside the line he runs, `high` over a floor at y (a number or a curve of s). Shorter than 1.3 s of travel it needs no balancing. */
  grindline(k, s0, s1, y, { u = 1.2, high = .9, nm = 'grind rail', ...more } = {}) { const Y = typeof y === 'function' ? y : () => y; k.rail(s0, s1, s => Y(s) + high, { u, nm, ...more }); return { moves: [{ do: 'grind', s: s0, to: s1, u, board: true }] }; },
  /** A GAP WITH A RAIL OVER IT, from the brink at `s`: on the rail from anywhere within 1.5 m of it, and off on the far side. `rope: true` hangs a rope instead. */
  bridge(k, s, gap, y, { u = 1.2, high = .9, before = 4, after = 2, rope = false, hang = 1.1, nm = rope ? 'mooring rope' : 'rail over the gap' } = {}) {
    if (rope) { const mid = s + (gap + after - before) / 2; k.add({ t: 'rope', p: k.p(mid, u, y + hang), len: gap + before + after, yaw: k.yaw(mid), amp: .6, shake: 3, nm }); }
    else k.rail(s - before, s + gap + after, () => y + high, { u, nm });
    return { to: s + gap, moves: [{ do: 'grind', s: s - before, to: s + gap + after, u, board: true }] };
  },
  /**
   * A GAP TO RIDE OVER, from the brink at `s`: a low kicker, and 12 m before it a pad. Everybody gets over, whatever he presses or does not:
   * with the pad up to 7 m on the level, 8 m to a deck 1 m lower, 10 m to one 2 m lower (28 m of landing); with `pad: 0` up to 6 m on the
   * level or 7 m to a deck 1 m lower.
   */
  launch(k, s, gap, y, { down = 0, w = 6.4, pad = 25, kick = [3, .6], run = 12, how, nm = 'launch' } = {}) {
    if (kick) wedge(k, s, y, { len: kick[0], rise: kick[1], w: w - .8, nm: `${nm}: kicker` });
    if (pad) { const at = s - (kick ? kick[0] : 0) - run; k.add({ t: 'speedpad', p: k.p(at, 0, y + .02), s: [w - 1.4, .1, 5], yaw: k.yaw(at), speed: pad, cycle: 3.9, nm: `${nm}: pad` }); }
    return { to: s + gap, y1: y - down, moves: [{ do: 'leap', s, to: s + gap, y: y - down, how: how ?? (pad ? 'none' : 'hold'), board: true }] };
  },
  /** A WALL ROUND THE OUTSIDE OF A BEND (side 1: a left bend, wall on the sea side). The road ends `u` metres out, where the wall begins; a curb on the inside catches who comes back across. */
  bendwall(k, s0, s1, side, y, { u = 3.5, rise = 3, arc = 86, deck = 1.2, curb = true, color = '#e59a63', nm = 'bend wall', ...more } = {}) {
    // The wall of a swept quarter stands on the LEFT of the way its points run, so on the right-hand side they run backwards.
    const n = Math.max(2, Math.round((s1 - s0) / 4)), S = Array.from({ length: n + 1 }, (_, i) => side > 0 ? s1 + (s0 - s1) * i / n : s0 + (s1 - s0) * i / n), o = k.p(S[0], side * u, y);
    k.add({ t: 'vertramp', vkind: 'quarter', p: o, pts: S.map(s => { const q = k.p(s, side * u, y); return [r3(q[0] - o[0]), r3(q[2] - o[2]), 0, 0]; }), curve: 'corner', w: 0, rise, arc, arcSteps: 16, deck, rails: false, hangLock: true, tex: 'solid', color, nm, ...more });
    if (curb) k.fence(s0 - 8, s1 + 40, -side, { u: u + .3, y: y - 1, h: 2.2, nm: `${nm}: curb on the inside` });
    return { moves: [{ do: 'bendwall', s: s0, to: s1, side, board: true }] };
  },
};

// ---------------------------------------------------------------- the player --
/** A steering hand with a human's delay: it sees where he was a while ago, pushes a key or lets it go. */
function hand(c, { lag = roll(c, .16, .34, .22), dead = roll(c, .5, 1.6, .7), u = () => 0 } = {}) {
  const seen = []; let x = 0;
  return () => { seen.push(c.u() - u(c.s())); const n = Math.round(lag * FPS), e = seen.length > n ? seen[seen.length - 1 - n] : 0; x = Math.abs(e) > dead ? -Math.sign(e) : Math.abs(e) < dead * .5 ? 0 : x; return x; };
}
/** The same for the balance on a rail: he answers a lean about a fifth of a second late. */
function balancer(c, lag = roll(c, .13, .22, .17)) { const seen = []; let x = 0; return () => { seen.push(c.p.balance); const n = Math.round(lag * FPS), b = seen.length > n ? seen[seen.length - 1 - n] : 0; x = Math.abs(b) > .4 ? -Math.sign(b) : Math.abs(b) < .15 ? 0 : x; return x; }; }
/** Ways to ride: each gives the stick and Jump for one step. */
export const RIDE = {
  /** Holds up. */
  up: () => () => ({ y: 1 }),
  /** Holds up and Jump: the accelerator (23 m/s on the flat). */
  charge: () => () => ({ y: 1, jump: true }),
  /** Holds up, wanders off the middle and nudges back late. */
  steer: c => { const h = hand(c); let t = roll(c, 1, 3, 2), kick = 0; return () => { t -= 1 / FPS; if (t <= 0) { kick = kick ? 0 : roll(c, -1, 1, 1) > 0 ? 1 : -1; t = kick ? roll(c, .12, .32, .2) : roll(c, 1, 3, 2); } return { y: 1, x: kick || h() }; }; },
  /** From wall to wall about once a second, the side stick let go in the air and when a wall has stopped him (nose to a wall, only straight up gets the board going). */
  carve: c => { let x = roll(c, -1, 1, 1) > 0 ? 1 : -1, t = roll(c, .3, .7, .5); return () => { t -= 1 / FPS; if (t <= 0) { x = -x; t = roll(c, .55, 1.15, .8); } return { y: 1, x: c.p.grounded && c.p.speed > 2 ? x : 0 }; }; },
  /** Steers, and ollies every couple of seconds. */
  hop: c => { const h = hand(c); let t = roll(c, .6, 1.6, 1), hold = 0; return () => { t -= 1 / FPS; if (t <= 0 && hold <= 0) hold = roll(c, .06, .5, .25); let jump = false; if (hold > 0) { hold -= 1 / FPS; jump = hold > 0; if (!jump) t = roll(c, .8, 2.4, 1.5); } return { y: 1, x: c.p.grounded ? h() : 0, jump }; }; },
};
export const PLAY = {
  /** On the board from a run: Jump held with a direction until it comes (0.55 s, 5 m), let go (a small hop), and down again. */
  mount(c) { if (c.p.freeSkate) return; c.until(i => i > 24 && c.p.grounded, { y: 1 }, 200, 'a run'); c.until(() => c.p.freeSkate, { y: 1, jump: true }, 90, 'the board'); c.tick({ y: 1 }); c.until(i => i > 3 && c.p.grounded, { y: 1 }, 120, 'the ground'); },
  /** Off it: Circle held (0.9 s and 6 m from cruise, 1.2 s and 14 m from a full charge). */
  dismount(c) { c.until(() => !c.p.freeSkate, { y: 1, grab: true }, 200, 'his feet'); },
  /** Rides to `to`, along `u` metres off the middle. `how`: up, steer, carve, hop, charge. */
  ride(c, { to, how = 'steer' }) { if (!c.p.freeSkate) PLAY.mount(c); const h = (RIDE[how] ?? RIDE.steer)(c); c.until(() => c.s() >= to, h, 3000, `s ${to}`); },
  /** Down a flume or gully, however he likes to ride; on foot if he comes on foot and `foot` is set. */
  slide(c, { to, how = 'steer', foot = false }) { if (foot) { const h = hand(c, { dead: .7 }); c.until(() => c.s() >= to && c.p.grounded, () => ({ y: 1, x: h() * .7 }), 4000, 'the foot of the slide'); return; } PLAY.ride(c, { to, how }); c.until(() => c.p.grounded, { y: 1 }, 300, 'the ground'); },
  /** Over a pop pipe: forward held, nothing else. */
  pop(c, { out }) { c.until(() => c.s() > out + 1 && c.p.grounded, { y: 1 }, 900, 'the far side'); },
  /** Over a crossing pipe. Walking or riding in: at the lip Jump drops him in if he waits there; in the air over the far lip one tap of Jump with forward held. */
  crossing(c, { lip, out }) {
    c.until(() => c.p.dropInPerch || c.p.vertAir || c.s() > lip + 1.2, { y: 1 }, 900, 'the near lip');
    if (c.p.dropInPerch) { PLAY.idle(c, roll(c, .15, .9, .2), { y: 1 }); for (let i = 0; i < 4; i++) c.tick({ y: 1, jump: true }); }
    c.until(() => c.p.vertAir && c.s() > (lip + out) / 2, { y: 1 }, 900, 'the air over the far lip'); PLAY.idle(c, roll(c, 0, .5, .1), { y: 1 }); for (let i = 0; i < 4; i++) c.tick({ y: 1, jump: true });
    c.until(i => i > 5 && c.p.grounded && c.s() > out, { y: 1 }, 400, 'the far deck');
  },
  /** Onto a rail that begins at `s`, `u` off the middle, along it and off its end at `to`. On foot the same press puts him on the board. `leave`: jump off to that side (-1, 1) before the end. */
  grind(c, { s, to, u, hop = roll(c, 0, 1, 0) > .5, leave }) {
    const near = u - Math.sign(u || 1) * roll(c, .5, 1.3, .9), press = s + roll(c, .5, 3, 1); let was = 0;
    c.until(() => c.s() > s - 1, () => { const v = c.at(c.s() + 5, near); return { x: Math.abs(v.x) < .1 ? 0 : v.x, y: 1 }; }, 1500, 'the rail');
    if (hop) { for (let i = 0; i < 4; i++) c.tick({ y: 1, jump: true }); c.tick({ y: 1 }); }
    c.until(() => c.p.state === 'grind', () => ({ y: 1, grind: c.s() > press }), 200, 'the grind'); const b = balancer(c);
    c.until(() => c.p.state !== 'grind' || (leave && c.s() > to - Math.max(4, c.p.speed * .4)), () => { was = c.p.speed; return { y: 1, x: b() }; }, 1500, 'the end of the rail');
    if (leave && c.p.state === 'grind') { for (let i = 0; i < 8; i++) c.tick({ x: leave, y: .4, jump: true }); c.tick({ x: leave, y: .4 }); }
    c.until(i => i > 3 && c.p.grounded, { y: 1 }, 300, 'the ground after the rail'); return was;
  },
  /** Over a gap from the brink at `s` to `to`. `how`: none (rolls off a pad or kicker), tap, hold (charged ollie), double (and a second tap in the air). On foot: a double jump. */
  leap(c, { s, to, y, how = 'hold' }) {
    const p = c.p, down = () => c.until(i => i > 5 && p.grounded && c.s() > to - .5 && p.pos.y > y - .5, { y: 1 }, 400, 'the landing');
    if (!p.freeSkate) { c.until(() => c.s() >= s - roll(c, .1, 1.2, .5), { y: 1 }, 900, 'the brink'); for (let i = 0; i < 10; i++) c.tick({ y: 1, jump: true }); for (let i = 0; i < 10; i++) c.tick({ y: 1 }); for (let i = 0; i < 9; i++) c.tick({ y: 1, jump: true }); return down(); }
    if (how === 'none') { c.until(() => c.s() >= s, { y: 1 }, 1500, 'the brink'); return down(); }
    const v = () => Math.max(12, p.speed), go = roll(c, .4, how === 'tap' ? 1.6 : 4, .8), hold = how === 'tap' ? .08 : .42;
    c.until(() => c.s() >= s - go - v() * hold, { y: 1 }, 1500, 'the brink'); c.until(() => c.s() >= s - go || !p.grounded, { y: 1, jump: true }, 90, 'the brink');
    if (how === 'double') { c.until(i => i >= 14, { y: 1 }, 40, ''); for (let i = 0; i < 4; i++) c.tick({ y: 1, jump: true }); } down();
  },
  /** Round a bend with a wall outside: up the wall for a moment and back down. */
  bendwall(c, { s, to, side }) { const h = hand(c), at = s + roll(c, 0, .55, .25) * (to - s), long = roll(c, .35, 1, .6); let t = 0, back = false; c.until(() => c.s() > to + 12 && c.p.grounded, () => { if (c.s() > at && t < long) { t += 1 / FPS; return { y: 1, x: c.p.grounded ? side : 0 }; } if (t >= long && c.p.grounded && Math.abs(c.u()) < 3) back = true; return t && !back ? { y: 1 } : { y: 1, x: h() }; }, 1500, 'the end of the bend'); },
  idle(c, seconds, input = {}) { c.until(i => i >= seconds * FPS, input, seconds * FPS + 3, 'the wait'); },
};
