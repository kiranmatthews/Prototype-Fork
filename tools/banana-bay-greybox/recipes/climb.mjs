// CLIMBING RECIPES for Banana Bay: what to build (functions that place it with the part kit `Coast`) and the scripted player that
// does it. The numbers come from tests with the real Player and Level; the write-up is climb.md beside this file.
//
//   import { BUILD, PLAY } from '<this file>';
//   const m = BUILD.ladderZigzag(k, s, y);   // k is a Coast; `s` the cliff face that crosses the way (or the brink of a gap), `y` the floor he comes from
//   k.do(m.move);                            // one move for the route: { do: 'recipe', nm, s, to, u1, y, steps }. m.s1 and m.y1: where he ends
// and one line in bot.mjs's table DO:
//   recipe(m) { PLAY.recipe({ p, L, tick, at, aim, until, s: () => here, u: side }, m); },
//
// A place is (s, u, y) as in coast.mjs: s metres along the course, u metres to the right, y up. In `steps`, s and `to` count from the move's own s.
// ctx, what a scripted player must offer (bot.mjs has all of it as closures):
//   p, L                      the Player and the Level
//   tick(q)                   one fixed step; q = { x, y: the stick, y forward along the lane; jump, spin: held or not }
//   at(s, u, pace)            the stick that heads for a place on the course;  aim(x, z, pace)  for one in the world
//   until(met, input, most, what)   ticks until met(i); throws `${what} never came`
//   s(), u()                  where he is along the course and to its right
//   rnd()                     optional: 0..1, makes his presses early or late (without it he plays plainly)
//   lean                      optional: degrees by which he holds the stick up into the rock while he goes sideways along it, as people do
const TAP = 3; // frames of a short press
const HANG = .46; // a ladder's plane stands this far before the face it is given for (coast.mjs)
const r3 = v => Math.round(v * 1000) / 1000;
const roll = (c, a, b, plain) => c.rnd ? a + (b - a) * c.rnd() : plain;
/** The stick of a player who leans into the rock on his way along it. */
const lean = (c, q) => { if (!c.lean || !q.x) return q; const n = Math.hypot(q.x, q.y ?? 0), t = Math.max(Math.atan2(q.y ?? 0, Math.abs(q.x)), c.lean * Math.PI / 180); return { ...q, x: Math.sign(q.x) * n * Math.cos(t), y: n * Math.sin(t) }; };
const near = (list, q, at) => list.reduce((a, b) => { const d = o => { const p = at(o); return Math.hypot(p.x - q[0], p.z - q[2]); }; return d(b) < d(a) ? b : a; });
/** Walks to a place and slows as he gets there. */
const walk = (c, s, u, what, close = .4) => c.until(() => Math.hypot(c.s() - s, c.u() - u) < close, () => c.at(s, u, Math.max(.35, Math.min(1, Math.hypot(s - c.s(), u - c.u()) / 1.2))), 700, what);
/** Stands `back` metres before the brink at `s`. */
const brink = (c, s, u, back = 1.2) => c.until(() => c.s() > s - back - .35, () => c.at(s - back, u, Math.max(.3, Math.min(1, (s - back + .1 - c.s()) / 1.5))), 700, 'the brink');
/** Runs at the brink and jumps `off` metres before it, Jump held for `hold` frames. */
const jumpOff = (c, s, u, off, hold) => { c.until(() => c.s() > s - off - hold * .15 || !c.p.grounded, () => c.at(s + 4, u), 700, 'the brink'); for (let i = 0; i < hold && c.p.grounded; i++) c.tick({ ...c.at(s + 4, u), jump: true }); c.tick(c.at(s + 4, u)); };
/** In the air, bound for a place: slows as he comes over it. */
const land = (c, s, u, y, { second = false, off = .7, what = 'missed the far side' } = {}) => { let two = !second; c.until(i => i > 8 && c.p.grounded, () => { const a = c.at(s, u, Math.max(.2, Math.min(1, Math.hypot(s - c.s(), u - c.u()) / .9))); if (!two && c.p.vVel < 2 && c.p.state === 'air') { two = true; return { ...a, jump: true }; } return a; }, 300, 'a landing'); if (Math.abs(c.p.pos.y - y) > off) throw new Error(what); c.until(i => i > 5 && c.p.grounded && c.p.state === 'ride', {}, 90, 'his feet on the floor'); };

// ---------------------------------------------------------------- the player --
export const PLAY = {
  /** A whole recipe, step by step. A climb carries its own `frame` [x, z, heading] of the face, so that he knows where he is however high he hangs over the course. */
  recipe(c, m) {
    if (m.frame && c.aim) { const q = c, [x, z, h] = m.frame, S = Math.sin(h * Math.PI / 180), C = Math.cos(h * Math.PI / 180); c = { ...q, s: () => m.s - (q.p.pos.x - x) * S - (q.p.pos.z - z) * C, u: () => (q.p.pos.x - x) * C - (q.p.pos.z - z) * S, at: (s, u, pace) => q.aim(x - S * (s - m.s) + C * u, z - C * (s - m.s) - S * u, pace) }; }
    for (const [i, q] of m.steps.entries()) {
      const at = v => v === undefined ? undefined : m.s + v;
      try { PLAY[q.do](c, { ...q, s: at(q.s ?? 0), to: at(q.to), spots: q.spots?.map(([a, ...b]) => [at(a), ...b]) }); } catch (e) { e.message = `${m.nm}, ${q.do} (${i + 1} of ${m.steps.length}): ${e.message}`; throw e; }
    }
  },
  /** Walks to a place, `back` metres before `s`. */
  walkto(c, { s, back = 0, u }) { walk(c, s - back, u, 'the place'); },
  /** Stands (or holds `input`) for some seconds. */
  idle(c, seconds, input = {}) { c.until(i => i >= seconds * 60, input, seconds * 60 + 3, 'the wait'); },

  // ladders, nets and ledges
  /** Up the ladder, rope ladder or net on the face at `s` whose foot is before him, and off at its top: forward held, nothing else. `y` is the floor up there. */
  up(c, { s, u, y }) {
    const back = s - HANG - 1.3;
    if (c.p.state !== 'rope') c.until(() => c.p.state === 'rope', () => s - HANG - c.s() < 1.9 && Math.abs(c.u() - u) < .5 ? { y: 1 } : c.at(back, u, Math.max(.4, Math.min(1, Math.hypot(back - c.s(), u - c.u()) / .8))), 700, 'the ladder');
    c.until(() => c.p.grounded && c.p.state !== 'rope' && c.p.pos.y > y - .4, { y: 1 }, 1800, `the top at ${y}`);
    PLAY.idle(c, roll(c, 0, .35, .05));
  },
  /** From a run onto the first net. */
  grab(c, { s, u }) { c.until(() => c.p.state === 'rope', () => s - HANG - c.s() < 2.4 && Math.abs(c.u() - u) < 1 ? { y: 1 } : c.at(s - HANG - 1.4, u), 700, 'the net'); },
  /** Sideways off the net or ladder he hangs on, onto the next (`dir` 1 right, -1 left), once his feet are over `from`. Stick to the side and one tap. A net is crossed to its edge first. */
  leap(c, { dir, from, press }) {
    const on = c.p.heldLadder; if (!on) throw new Error('lost: he is not on a net');
    c.until(() => c.p.pos.y >= from, { y: 1 }, 900, `the height ${from}`);
    const edge = on.rigging ? on.halfWidth - HANG : 0, short = roll(c, 0, .5, .1);
    if (edge) c.until(i => dir * c.p.ladderGrip.across >= edge - short || i > 300, { x: dir }, 310, 'the edge of the net');
    const n = press ?? Math.round(roll(c, 2, 9, TAP)), slant = roll(c, 0, .3, 0); PLAY.idle(c, .06);
    for (let i = 0; i < n; i++) c.tick({ ...lean(c, { x: dir, y: slant }), jump: true });
    c.until(() => (c.p.heldLadder && c.p.heldLadder !== on) || c.p.pos.y < from - 6 || c.p.grounded, lean(c, { x: dir, y: slant }), 150, 'the next net');
    if (!c.p.heldLadder || c.p.heldLadder === on) throw new Error('missed the next net'); PLAY.idle(c, roll(c, .05, .3, .1));
  },
  /** Off a ladder onto a plain ledge: `dir` 1 right, -1 left, 0 backwards. He goes when his feet are at `from`; the ledge's floor is `y`. With `till` he holds the stick until he is that far to the side (u), else for .4 s. */
  hopoff(c, { dir, from, y, till, press }) {
    if (!c.p.heldLadder) throw new Error('lost: he is not on a ladder'); c.until(() => c.p.pos.y >= from, { y: 1 }, 900, `the height ${from}`); const on = c.p.heldLadder; if (dir && on.rigging) c.until(i => dir * c.p.ladderGrip.across >= on.halfWidth - HANG - .1 || i > 300, { x: dir }, 310, 'the edge of the net'); PLAY.idle(c, .08);
    const q = dir ? lean(c, { x: dir, y: roll(c, 0, .2, 0) }) : { x: roll(c, -.3, .3, 0), y: -1 }, n = press ?? Math.round(roll(c, 2, 8, TAP)); for (let i = 0; i < n; i++) c.tick({ ...q, jump: true });
    c.until(i => i > 3 && c.p.grounded, i => c.p.state === 'hang' ? { y: dir ? 1 : -1 } : (dir && till !== undefined ? (till - c.u()) * dir > 0 : i < 26) ? q : {}, 260, 'the ledge'); if (Math.abs(c.p.pos.y - y) > .5) throw new Error('missed the ledge'); PLAY.idle(c, roll(c, 0, .3, 0));
  },
  /** From the end `u` of a ledge onto the net beside it, on side `dir`: a tap and the stick to the side. */
  hopon(c, { s, back = 1.2, u, dir }) {
    const d = s - back, off = roll(c, .15, .95, .5), n = Math.round(roll(c, 2, 9, TAP)), slant = roll(c, 0, .5, 0); c.until(() => (u - c.u()) * dir < off || !c.p.grounded, () => c.at(d, u + dir * 2), 400, 'the end of the ledge');
    for (let i = 0; i < n; i++) c.tick({ ...lean(c, { x: dir, y: slant }), jump: true }); c.until(i => c.p.heldLadder || i > 14 && c.p.grounded, lean(c, { x: dir, y: slant }), 150, 'the net'); if (!c.p.heldLadder) throw new Error('missed the net'); PLAY.idle(c, roll(c, .05, .3, .1));
  },
  /** Along a ledge, `back` metres before the face at `s`: off its end at `u` with one tap, and onto the next, whose floor is `y`, aiming for `u1`. Over 2 m up he catches the lip and climbs by himself. */
  sidehop(c, { s, back = 1.3, u, u1, y, press }) {
    const d = s - back, dir = Math.sign(u1 - u), off = roll(c, .15, 1.5, .5), n = press ?? Math.round(roll(c, 2, 9, TAP));
    c.until(() => (u - c.u()) * dir < off || !c.p.grounded, () => lean(c, c.at(d, u + dir * 2)), 400, 'the end of the ledge');
    for (let i = 0; i < n; i++) c.tick({ ...lean(c, c.at(d, u1)), jump: true });
    c.until(i => i > 3 && c.p.grounded && c.p.state === 'ride' && c.p.pos.y > y - .4, () => (u1 - c.u()) * dir > 0 ? lean(c, c.at(d, u1, Math.max(.25, Math.min(1, Math.abs(u1 - c.u()) / .8)))) : c.at(d, u1, .3), 260, `the ledge at ${y}`);
    PLAY.idle(c, roll(c, 0, .3, 0));
  },
  /** Up a step across his way, its edge `back` metres before `s`: a tap toward the face and forward held. */
  mount(c, { s, back = 0, u, y, press = TAP }) {
    const e = s - back, off = roll(c, .7, 2.2, 1.2);
    c.until(() => Math.abs(c.u() - u) < .6 && c.s() > e - off - .15 && c.s() < e, () => c.at(e - off, u, Math.max(.4, Math.min(1, Math.hypot(e - off - c.s(), u - c.u()) / .8))), 400, 'the foot of the step');
    for (let i = 0; i < press; i++) c.tick({ y: 1, jump: true });
    c.until(i => i > 3 && c.p.grounded && c.p.state === 'ride' && c.p.pos.y > y - .4, { y: 1 }, 260, `the step at ${y}`);
    PLAY.idle(c, roll(c, 0, .3, 0));
  },
  /** Hand over hand along a lip across his way (its edge at `s`, `y` high) from `u` to `u1`, where nothing stands on it, and up. */
  shimmy(c, { s, u, u1, y }) {
    const dir = Math.sign(u1 - u); walk(c, s - 1.1, u, 'the foot of the lip'); for (let i = 0; i < TAP; i++) c.tick({ y: 1, jump: true });
    c.until(() => c.p.state === 'hang' && c.p.ledgePhase === 'grip', { y: 1 }, 100, 'the lip in his hands'); PLAY.idle(c, roll(c, .05, .8, .1));
    c.until(() => (u1 - c.u()) * dir < 0, { x: dir }, Math.abs(u1 - u) / 2.4 * 60 + 120, 'the open spot'); c.until(() => c.p.grounded && c.p.pos.y > y - .3, { y: 1 }, 150, 'the top');
  },
  /** Hand over hand along a lip that runs with his way on side `dir` (its edge at `u`): he jumps at it from the path, holds forward, and drops off its end at `to` onto the path beyond, `y` high. */
  sidelip(c, { s, dir, u, to, y, start = 1.2 }) {
    walk(c, s - start, u - dir * .75, 'the start of the lip'); for (let i = 0; i < TAP; i++) c.tick({ x: dir, jump: true });
    c.until(() => c.p.state === 'hang' && c.p.ledgePhase === 'grip', { x: dir }, 100, 'the lip in his hands'); PLAY.idle(c, roll(c, .05, .8, .1));
    c.until(() => c.p.state !== 'hang' || c.s() > to + .8, { y: 1 }, (to - s + start) / 2.4 * 60 + 180, 'the end of the lip'); if (c.p.state === 'hang') c.tick({ x: -dir }); c.until(i => i > 3 && c.p.grounded, { y: .5 }, 200, 'the path'); if (Math.abs(c.p.pos.y - y) > .5) throw new Error('fell off the lip');
  },
  /** Up a cleft between two facing walls (at u - w / 2 and u + w / 2) by kicking from one to the other, then on over the edge at `s`, whose floor is `y`. The stick stays pressed toward the wall he flies to. */
  kicks(c, { s, u, w = 3.5, y, first = 1, most = 9 }) {
    walk(c, s - 1.9, u, 'the foot of the cleft'); PLAY.idle(c, .15); let dir = first; for (let i = 0, n = Math.round(roll(c, 3, 20, 6)); i < n; i++) c.tick({ jump: true });
    for (let k = 0; k < most && c.p.pos.y < y - 2.2; k++) { // at each wall one press, a little before he meets it or a little after, until the edge is within reach of his hands
      const when = roll(c, -.12, .16, .06), wall = u + dir * (w / 2 - .53); let was = c.u(), touch = -1;
      c.until(i => { const v = Math.abs(c.u() - was) * 60, gap = (wall - c.u()) * dir; was = c.u(); if (touch < 0 && gap < .02) touch = i; return when >= 0 ? gap < Math.max(.02, v * when) : touch >= 0 && i - touch >= -when * 60 || c.p.grounded && i > 5; }, { x: dir }, 130, 'the other wall');
      if (c.p.grounded) throw new Error('fell back down'); for (let i = 0; i < 3; i++) c.tick({ x: dir, jump: true }); c.until(() => c.p.vVel > 9 || c.p.grounded, { x: dir }, 25, 'the kick'); dir = -dir;
    }
    c.until(i => i > 4 && c.p.grounded, { y: 1 }, 140, 'the top'); if (c.p.pos.y < y - .5) throw new Error('fell back down');
  },

  // ropes
  /**
   * Off the brink at `s` onto a swinging rope, on to the next if there are more, and off to (to, u1), whose floor is `y`; or onto a net there (`net`).
   * `ropes`: the anchors in the world, [[x, y, z], …], in the order he takes them.
   * `style`: 'runs' at it without looking, or 'waits' at the brink until the rope comes back towards him.
   * `keep`: does he go on holding the stick forward on the rope? He then climbs it. `second`: presses again at the top of the leap off it.
   */
  ropes(c, { s, u = 0, ropes, to, u1 = u, y, style = 'runs', keep = false, second = false, net = false }) {
    const o = c.p.pos.clone(), rope = q => near(c.L.ropeSwings, q, r => r.travel?.base ?? r.anchor);
    const along = r => { c.L.ropePointAt(r, r.len, o); const f = c.p.camDir; return (o.x - r.anchor.x) * f.x + (o.z - r.anchor.z) * f.z; }, reach = r => r.len * Math.sin(r.amp), first = rope(ropes[0]);
    if (style === 'waits') { brink(c, s, u); let was = along(first); c.until(i => { const a = along(first), hit = i > 1 && a < was && a < 0 && was >= 0; was = a; return hit; }, {}, 900, 'the rope'); PLAY.idle(c, roll(c, 0, .5, .2)); }
    if (c.p.freeSkate) { c.until(() => c.s() > s - roll(c, 3, 5, 4), () => ({ y: 1 }), 700, 'the brink'); c.until(() => c.s() > s - roll(c, .5, 1.5, 1), { y: 1, jump: true }, 120, 'the brink'); c.tick({ y: 1 }); } // on the board: an ollie off the brink
    else jumpOff(c, s, u, roll(c, .15, .9, .4), Math.round(roll(c, 3, 12, 8)));
    ropes.forEach((q, n) => {
      const r = rope(q); c.until(i => c.p.state === 'rope' && c.p.ropeObj === r || c.p.pos.y < c.L.killY + 1 || i > 14 && c.p.grounded, { y: 1 }, 130, `rope ${n + 1}`); if (c.p.state !== 'rope') throw new Error(`missed rope ${n + 1}`);
      let was = along(r), end = -1; const wait = roll(c, -.2, .3, 0), T = Math.PI * 2 / r.speed; // he lets go near the far end, give or take
      c.until(i => { const a = along(r); if (end < 0 && i > 5 && a >= was && a > reach(r) * .82) end = i + (.12 * T / 4.6 + wait) * 60; was = a; return end >= 0 && i >= end; }, keep ? { y: 1 } : {}, 700, 'the far end');
      const more = n + 1 < ropes.length || net, press = Math.round(roll(c, 2, 9, 3)), aim = () => more ? { y: 1 } : c.at(to, u1); for (let i = 0; i < press; i++) c.tick({ ...aim(), jump: true }); c.tick(aim());
    });
    if (net) { c.until(i => c.p.heldLadder || i > 14 && c.p.grounded, { y: 1 }, 150, 'the net'); if (!c.p.heldLadder) throw new Error('missed the net'); return; }
    land(c, to, u1, y, { second });
  },
  /** A rope whose anchor travels to and fro along the way: he waits at the brink until it is near and rides it over. `rope` is its component's place in the world. */
  ferry(c, { s, u = 0, rope, to, u1 = u, y, keep = false }) {
    const r = near(c.L.ropeSwings, rope, q => q.travel?.base ?? q.anchor), out = () => (r.anchor.x - r.travel.base.x) * c.p.camDir.x + (r.anchor.z - r.travel.base.z) * c.p.camDir.z; // the anchor's way: -range (near) to +range (far)
    brink(c, s, u); let was = out(); c.until(i => { const a = out(), hit = i > 1 && a < -r.travel.amp * .72 && a < was; was = a; return hit; }, {}, 1500, 'the rope'); PLAY.idle(c, roll(c, 0, .6, .25)); jumpOff(c, s, u, roll(c, .15, .8, .4), Math.round(roll(c, 3, 10, 6)));
    c.until(i => c.p.state === 'rope' || i > 14 && c.p.grounded, { y: 1 }, 130, 'the rope in his hands'); if (c.p.state !== 'rope') throw new Error('missed the rope');
    const late = roll(c, -.3, .6, 0); c.until(i => i > 10 && out() > r.travel.amp * .75, keep ? { y: 1 } : {}, 1500, 'the far side'); PLAY.idle(c, .3 + late, keep ? { y: 1 } : {});
    for (let i = 0; i < TAP; i++) c.tick({ ...c.at(to, u1), jump: true }); c.tick(c.at(to, u1)); land(c, to, u1, y);
  },

  // things that move
  /** Along the course over small floors: `spots` [[s, u, y, length], …] each `length` metres long, and off the last to (to, u1), `y` high. He starts at the brink at `s`. */
  boards(c, { s, u = 0, spots, to, u1 = u, y }) {
    let edge = s; for (const [a, b, h] of [...spots, [to, u1, y, 0]]) {
      c.until(() => c.s() > edge - roll(c, .5, 1.1, .7) || !c.p.grounded, () => c.at(edge + 2, b), 500, 'the edge'); for (let i = 0, n = Math.round(roll(c, 2, 8, TAP)); i < n; i++) c.tick({ ...c.at(a, b), jump: true });
      land(c, a, b, h, { off: .5, what: 'missed a board' }); if (a !== to) PLAY.idle(c, roll(c, 0, .5, 0)); const q = spots.find(o => o[0] === a); if (q) edge = a + q[3] / 2;
    }
  },
  /** Onto a lift that goes up and down beyond the edge at `s` (its middle `ahead` metres past it), up on it, and off to (to, u1) at its top, `y`. `lift` is its component's place in the world. */
  hoist(c, { s, u = 0, ahead, lift, to, u1 = u, y }) {
    const m = near(c.L.movers, lift, q => q.base); m.mesh.geometry.computeBoundingBox(); const top = m.mesh.geometry.boundingBox.max.y * m.mesh.scale.y, floor = (t = 0) => m.base.y + m.axisV.y * m.amp * Math.sin(m.speed * (c.L.time + t) + m.phase) + top;
    const from = c.p.pos.y, slack = roll(c, 0, .9, .4), mid = s + ahead; brink(c, s, u, .9);
    c.until(() => { const h = floor(.25) - from; return h < .3 && h > -1.4 + slack; }, {}, 1500, 'the lift at the bottom'); // at the floor, or a step below it
    c.until(() => c.p.grounded && Math.hypot(c.s() - mid, c.u() - u) < .5 && Math.abs(c.p.pos.y - floor()) < .3, () => c.at(mid, u, Math.max(.25, Math.min(1, Math.hypot(mid - c.s(), u - c.u()) / 1.2))), 300, 'standing on the lift');
    c.until(() => floor(.1) > y - .25 - slack * .3, {}, 1500, 'the top of the way'); if (y - floor() > .3) for (let i = 0; i < TAP; i++) c.tick({ ...c.at(to, u1), jump: true }); // it is still a step down: he hops
    c.until(i => i > 3 && c.p.grounded && Math.hypot(c.s() - to, c.u() - u1) < .7, () => c.at(to, u1, Math.max(.3, Math.min(1, Math.hypot(to - c.s(), u1 - c.u()) / 1.2))), 300, 'getting off'); if (Math.abs(c.p.pos.y - y) > .5) throw new Error('missed the top');
  },
  /** One step that comes and goes (a phasepad or slotstep at `pad` in the world, its middle at `mid`, `w` wide) between two ledges, `back` metres before the face at `s`: he waits at the end `u` of the first until he sees it come, hops on it (floor `y0`) and on to `u1`, `y` high. */
  pad(c, { s, back = 1.2, u, pad, mid, w = 3, y0, u1, y }) {
    const d = s - back, dir = Math.sign(u1 - u), slot = c.L.slotSteps.length && near(c.L.slotSteps, pad, q => q.mesh?.position ?? q), blink = !slot && near(c.L.phasePads, pad, q => q.mesh?.position ?? q), there = () => slot ? c.L.slotStepOut(slot, c.L.time).out > .3 : c.L.phasePadState(blink, c.L.time).on;
    walk(c, d, u - dir * 1.1, 'the end of the ledge'); let was = there(); c.until(() => { const now = there(), came = now && !was; was = now; return came; }, {}, 1200, 'the step'); PLAY.idle(c, roll(c, .1, .6, .25));
    for (const [e, to, h] of [[u, mid, y0], [mid + dir * w / 2, u1, y]]) { c.until(() => (e - c.u()) * dir < .6 || !c.p.grounded, () => c.at(d, e + dir * 2), 300, 'the edge'); for (let i = 0; i < TAP; i++) c.tick({ ...c.at(d, to), jump: true }); land(c, d, to, h, { off: .5, what: 'missed the step' }); }
  },
  /** Past a swinging weight that crosses his way at `s`: he waits a little before it until it has gone by, then runs. `pivot` is where it hangs in the world. */
  weight(c, { s, u = 0, pivot }) {
    const q = near(c.L.pendulums, pivot, o => o.pivot.position), a = () => Math.sin(q.speed * c.L.time + q.phase); brink(c, s, u, 2.6); let was = a();
    c.until(i => { const v = a(), by = i > 1 && was * v <= 0; was = v; return by; }, {}, 900, 'the weight going by'); PLAY.idle(c, roll(c, 0, .5, .15)); c.until(() => c.s() > s + 1.8, { y: 1 }, 200, 'the far side');
  },
  /** Under a stamping block at `s`, `deep` metres long: he waits before it for it to rise, then runs. `block` is its place in the world. */
  press(c, { s, u = 0, deep = 3, block }) {
    const q = near(c.L.crushers, block, o => o), high = () => q.mesh.position.y - q.restY; brink(c, s - deep / 2, u, 1.4); let was = high();
    c.until(i => { const h = high(), up = i > 1 && h > was && h > 1.8; was = h; return up; }, {}, 900, 'the block rising'); PLAY.idle(c, roll(c, 0, .5, .15)); c.until(() => c.s() > s + deep / 2 + .8, { y: 1 }, 200, 'the far side');
  },
  /** Opens a spin bridge from the brink at `s` with one spin and runs over to `to`. */
  spin(c, { s, u = 0, to }) { // (the leaf that stands upright is a wall: on a slanting heading it stops him sooner, and there the spin reaches it from there)
    let was = c.s(), still = 0; c.until(() => { still = c.s() > s - 3.2 && c.s() - was < .006 ? still + 1 : 0; was = c.s(); return c.s() > s - 1.15 || still > 12; }, () => c.at(s - .8, u, Math.max(.45, Math.min(1, (s - .7 - c.s()) / 1.5))), 700, 'the brink');
    PLAY.idle(c, roll(c, 0, .4, 0)); for (let i = 0; i < 4; i++) c.tick({ spin: true }); c.tick({}); c.until(() => c.s() > to, { y: 1 }, 400, 'the far side');
  },
};

// ----------------------------------------------------------------- the parts --
/** What every recipe gives back: its one move for the route, and where he stands afterwards. */
const recipe = (nm, s, to, y, steps, { u1 = 0, face, ...more } = {}) => ({ move: { do: 'recipe', nm, s: r3(s), to: r3(to), u1: r3(u1), y: r3(y), ...(face ? { frame: [face.p(s, 0, 0)[0], face.p(s, 0, 0)[2], face.yaw(s)] } : {}), steps }, s1: r3(to), y1: r3(y), ...more });
/** The smooth face put before a turned bluff (see `BUILD.bluff`): `on` false gives the plain turned box, `invisible` false shows the slab. */
export const SKIN = { on: true, invisible: true };
const ROCK = { tex: 'solid', color: '#cfa277' }, CAP = { tex: 'solid', color: '#e3c08f', edgeGrinding: false };
export const BUILD = {
  /**
   * The solid rock a climb goes up: its face across the way at `s`, its flat top at `top`. Dress it with cliff models that stay behind the face (or pass `invisible: true` and let the models be all he sees).
   * The game cuts a turned box into slices that stand square to the world, and a player who leans the stick into such a face catches on their steps and drops. So wherever the course does not head along an
   * axis the box stands back a little behind an unseen mesh with solid sides, which is smooth at every heading. Do the same with every cliff he may brush against.
   */
  bluff(k, s, y, top, { u = 0, left = 14, right = 14, deep = 14, smooth, ...more } = {}) {
    const h = top - y + 5, turned = Math.abs(k.at(s).h - Math.round(k.at(s).h / 90) * 90) > .05, back = (smooth ?? (SKIN.on && turned)) ? .3 : 0;
    if (back) BUILD.skin(k, s, u - left, u + right, y - 5, top - .1);
    return k.add({ t: 'platform', p: k.p(s + (deep + back) / 2, u + (right - left) / 2, top - h / 2), s: [left + right, h, deep - back].map(r3), yaw: k.yaw(s), ...ROCK, nm: 'bluff', ...more });
  },
  /** The unseen smooth face of a cliff across the way at `s`, from u `a` to `b` and from height `low` to `high`: a slab .25 m thick, as a mesh with solid sides. What is behind it must stand .25 m back. */
  skin(k, s, a, b, low, high) {
    const o = k.p(s, (a + b) / 2, low), v = [], ix = []; for (const [u, d] of [[a, 0], [b, 0], [b, .25], [a, .25]]) for (const y of [low, high]) { const q = k.p(s + d, u, y); v.push(...q.map((x, i) => r3(x - o[i]))); }
    for (let i = 0; i < 4; i++) { const p = i * 2, q = (i + 1) % 4 * 2; ix.push(p, q, p + 1, q, q + 1, p + 1); } ix.push(1, 3, 5, 1, 5, 7, 0, 4, 2, 0, 6, 4);
    return k.add({ t: 'mesh', p: o, vertices: v, indices: ix, tex: 'solid', color: ROCK.color, invisible: SKIN.invisible, solidSides: true, edgeGrinding: false, nm: 'smooth face' });
  },
  /** A ledge on that face from u `a` to `b`, its floor at `y`, `deep` metres out. A plain box: his hands find its lip every time. With `shelf` the kit's sculpted shelf is what he sees and the box is hidden in it. */
  ledge(k, s, a, b, y, { deep = 2.6, thick = .9, shelf = false, ...more } = {}) {
    const w = r3(Math.abs(b - a)), u = (a + b) / 2; if (shelf) k.shelf(s - deep / 2, u, y, { d: w, w: deep, h: Math.max(2.4, thick) });
    return k.add({ t: 'platform', p: k.p(s - deep / 2, u, y - thick / 2 - (shelf ? .02 : 0)), s: [w, thick, deep].map(r3), yaw: k.yaw(s), ...CAP, nm: 'rock ledge', ...(shelf ? { invisible: true } : {}), ...more });
  },
  /** An unseen lip for the far side of a gap: a boardwalk, shelf or stack that begins at `s` (floor `y`, `w` wide) gets an edge his hands find, so a jump that falls short is climbed. */
  lip(k, s, u, y, w, { deep = 1.6, ...more } = {}) { return k.add({ t: 'platform', p: k.p(s - .04 + deep / 2, u, y - .52), s: [w, 1, deep].map(r3), yaw: k.yaw(s), invisible: true, edgeGrinding: false, nm: 'lip', ...more }); },

  // climbs: the face crosses his way at `s`
  /** A ladder up to a shelf with nothing behind it: it hangs from the overhang. */
  overhang(k, s, y, { u = 0, high = 5, w = 5, deep = 4, rope = false } = {}) { const top = r3(y + high); k.add({ t: 'platform', p: k.p(s + deep / 2, u, top - .3), s: [w, .6, deep], yaw: k.yaw(s), ...CAP, nm: 'overhanging shelf' }); k.ladder(s, u, top, high, { rope }); return recipe('overhang', s, s + 1, top, [{ do: 'up', u, y: top }], { u1: u, face: k }); },
  /**
   * A. LADDER ZIGZAG, 15 m by default: ladder, step off to the inner side, hop over a gap to the next ledge, ladder back.
   * `side` -1 begins at the left. `rung` is a ladder's height, `rise` how much a hop climbs, `air` the gap hopped.
   */
  ladderZigzag(k, s, y, { side = -1, rung = 4, rise = 1.5, air = 1.6, ladders = 3, deep = 2.6, rock = true, shelf = false } = {}) {
    const steps = [], U = 4.3, top = r3(y + ladders * rung + (ladders - 1) * rise); let h = y, at = side; if (rock) BUILD.bluff(k, s, y, top);
    for (let i = 0; i < ladders; i++) {
      const u = at * U; h = r3(h + rung); k.ladder(s, u, h, rung); steps.push({ do: 'up', u, y: h });
      if (i + 1 < ladders) { const a = u - at * .7, b = a - at * 3, c = b - at * air, d = c - at * 4.2; BUILD.ledge(k, s, a, b, h, { deep, shelf }); h = r3(h + rise); BUILD.ledge(k, s, c, d, h, { deep, shelf }); steps.push({ do: 'sidehop', back: deep / 2, u: r3(b), u1: r3(c - at * 1.3), y: h }); at = -at; }
    }
    return recipe('ladder zigzag', s, s + 1, top, steps, { u1: at * U, face: k });
  },
  /** B. NET TRAVERSE, 13 m by default: three nets side by side, each hung higher; he climbs, crosses to the edge and leaps to the next. The last one lets him off at the top. */
  netTraverse(k, s, y, { dir = 1, w = 4, air = 1.6, len = 6, up = 3.5, nets = 3, last = 'net', rock = true } = {}) {
    const step = w + air, top = r3(y + len + (nets - 1) * up), place = i => r3(dir * (i - (nets - 1) / 2) * step), steps = [{ do: 'grab', u: place(0) }]; if (rock) BUILD.bluff(k, s, y, top, { left: 16, right: 16 }); let end = place(nets - 1);
    for (let i = 0; i < nets; i++) { const u = place(i), t = r3(y + len + i * up); if (i === nets - 1 && last === 'ladder') k.ladder(s, end = r3(u - dir * (w / 2 - .9)), t, len, { rope: true, amp: .06 }); else k.net(s, u, t, len, w); if (i + 1 < nets) steps.push({ do: 'leap', dir, from: r3(y + (i + 1) * up - 1.2) }); }
    return recipe('net traverse', s, s + 1, top, [...steps, { do: 'up', u: end, y: top }], { u1: end, face: k });
  },
  /** C. LEDGE SCRAMBLE, 14 m by default: ledges left and right of one another, a tap for each. `rise` 2.4 to 3 (with `air` 1.2) makes him catch every lip and climb it: safe where the course heads along an axis, 35 to 38 of 40 careless climbs on a slant. */
  ledgeScramble(k, s, y, { side = -1, rise = 2, air = 1.2, wide = 3.4, hops = 7, deep = 2.4, rock = true, shelf = false } = {}) {
    const steps = [], top = r3(y + hops * rise), half = air / 2; let at = side; if (rock) BUILD.bluff(k, s, y, top);
    for (let i = 1; i < hops; i++) { const h = r3(y + i * rise); BUILD.ledge(k, s, at * half, at * (half + wide), h, { deep, shelf, ...(i === 1 ? { thick: rise + 1 } : {}) }); steps.push(i === 1 ? { do: 'mount', back: deep, u: r3(at * (half + wide / 2)), y: h } : { do: 'sidehop', back: deep / 2, u: r3(-at * half), u1: r3(at * (half + 1.3)), y: h }); at = -at; }
    return recipe('ledge scramble', s, s + 1, top, [...steps, { do: 'mount', u: r3(-at * (half + wide / 2)), y: top }], { u1: -at * (half + wide / 2), face: k });
  },
  /** D. THE MIXED FACE, 13.6 m: a step, a net, a leap to the next net, a terrace, and a last wall he vaults. `dir` 1 goes to the right. */
  mixedFace(k, s, y, { dir = 1, rock = true, shelf = false } = {}) {
    const X = r3(-3.2 * dir), Z = r3(X + 5.6 * dir), t1 = r3(y + 2.4), t2 = r3(y + 10.6), top = r3(y + 13.6); if (rock) { BUILD.bluff(k, s, y, t2, { deep: 16 }); BUILD.bluff(k, s + 2.6, t2, top, { deep: 13.4 }); }
    BUILD.ledge(k, s, X - 2.1, X + 2.1, t1, { deep: 2.4, thick: 3.4, shelf }); k.net(s, X, t1 + 5.2, 5, 4); k.net(s, Z, t2, 6, 4);
    return recipe('mixed face', s, s + 3.8, top, [{ do: 'mount', back: 2.4, u: X, y: t1 }, { do: 'grab', u: X }, { do: 'leap', dir, from: r3(y + 3.4) }, { do: 'up', u: Z, y: t2 }, { do: 'mount', back: -2.6, u: Z, y: top }], { u1: Z, face: k });
  },
  /** A NET WITH AN ALCOVE: a wide net straight up, and half way a ledge beside it for crates or fruit. The move takes the detour: off the net, along the ledge, back onto the net, up. */
  alcove(k, s, y, { u = -1.5, dir = 1, high = 8, at = 3.4, w = 4, air = 1.5, long = 4.4, deep = 2.4, rock = true, shelf = false } = {}) {
    const top = r3(y + high), e = r3(u + dir * w / 2), a = r3(e + dir * air), h = r3(y + at); if (rock) BUILD.bluff(k, s, y, top); k.net(s, u, top, high, w); BUILD.ledge(k, s, a, a + dir * long, h, { deep, shelf });
    return recipe('alcove', s, s + 1, top, [{ do: 'grab', u }, { do: 'hopoff', dir, from: r3(h - .1), y: h, till: r3(a + dir * 1.2) }, { do: 'walkto', back: deep / 2, u: r3(a + dir * (long - 1)) }, { do: 'hopon', back: deep / 2, u: a, dir: -dir }, { do: 'up', u, y: top }], { u1: u, face: k });
  },
  /** A cleft to kick up, from wall to wall. Only where the course heads exactly along an axis (0, 90, 180, 270): a turned wall throws him off askew. A way for those who know how: put something at its top, never the only road. */
  cleft(k, s, y, { u = 0, w = 3.5, high = 9, rock = true } = {}) { const h = k.at(s).h; if (Math.abs(h - Math.round(h / 90) * 90) > .05) throw new Error('a cleft works only on a heading along an axis'); const top = r3(y + high); if (rock) BUILD.bluff(k, s, y, top); for (const q of [-1, 1]) k.add({ t: 'wall', p: k.p(s - 2, u + q * (w / 2 + 1), y - 1), s: [2, high + 4, 4], yaw: k.yaw(s), ...ROCK, nm: 'cleft wall' }); return recipe('cleft', s, s + 1, top, [{ do: 'kicks', u, w, y: top }], { u1: u, face: k }); },
  /** A lip to follow hand over hand: the floor ends at `u`, a rock stands on the ledge above, the way up is open from `u1` on. The lip is `high` over the floor. */
  shimmyFace(k, s, y, { u = -6, u1 = 1.4, high = 3, deep = 8, rock = true } = {}) {
    const top = r3(y + high), dir = Math.sign(u1 - u), a = u - dir * 3, b = u1 - dir * 1.2; if (rock) BUILD.bluff(k, s, y - 6, top, { left: 14, right: 14, deep, smooth: false }); k.add({ t: 'wall', p: k.p(s + 1.2, (a + b) / 2, top), s: [r3(Math.abs(b - a)), 2.6, 2], yaw: k.yaw(s), ...ROCK, nm: 'rock on the ledge' });
    return recipe('shimmy', s, s + 1, top, [{ do: 'shimmy', u, u1, y: top }], { u1, face: k });
  },
  /** The same beside the way: the path is broken from `s` to `s + gap`, and a lip on the cliff at `side` (its edge at `u`) leads past the hole. He drops off its end. */
  sideLip(k, s, y, { side = -1, u = side * 3.2, gap = 8, high = 2.8 } = {}) {
    const top = r3(y + high), a = -2.4, b = gap + 1.4, len = r3(b - a), c = u + side * 2.5; k.add({ t: 'platform', p: k.p(s + (a + b) / 2, c, top - 5), s: [5, 10, len], yaw: k.yaw(s), ...ROCK, edgeGrinding: false, nm: 'cliff with a lip' }); k.add({ t: 'wall', p: k.p(s + (a + b) / 2, u + side * 1.3, top), s: [2.2, 3, len], yaw: k.yaw(s), ...ROCK, nm: 'rock on the lip' });
    return recipe('side lip', s, s + b + .6, y, [{ do: 'sidelip', dir: side, u, to: r3(b), y }], { u1: u - side * 1.2, far: r3(s + gap) });
  },

  // gaps: the brink is at `s`, the floor beyond is yours to build
  /** THE EASY ROPE: he can run at it at any moment. For a far floor 7 to 11 m off, level or lower. `rise` above 0 (up to 5): the far floor is higher and he climbs the rope as he swings (stick held forward), gap 7 to 9. */
  easyRope(k, s, y, { u = 0, gap = 9, rise = 0, at = 3, amp = .35, phase = 0, frame = 'gallows', ...more } = {}) {
    const q = k.swing(s + at, u, y, { len: 6, over: 7.5, amp, phase, frame, ...more }), y1 = r3(y + rise);
    return recipe('easy rope', s, s + gap + 1.6, y1, [{ do: 'ropes', u, ropes: [q.p], to: r3(gap + 1.6), y: y1, style: 'runs', ...(rise > .3 ? { keep: true } : {}) }], { u1: u, far: r3(s + gap) });
  },
  /** ROPE CHAIN: two to four ropes swinging in turn. `step` 7 to 9 m apart; the far floor begins `last` metres past the last one (4 to 8). */
  ropeChain(k, s, y, { u = 0, ropes = 3, step = 8, last = 6, at = 3, amp = .35, frame = 'gallows', ...more } = {}) {
    const p = Array.from({ length: ropes }, (_, i) => k.swing(s + at + i * step, u, y, { len: 6, over: 7.5, amp, phase: r3(i % 2 * Math.PI), frame, ...more }).p), gap = r3(at + (ropes - 1) * step + last);
    return recipe('rope chain', s, s + gap + 1.6, y, [{ do: 'ropes', u, ropes: p, to: r3(gap + 1.6), y, style: 'runs' }], { u1: u, far: r3(s + gap) });
  },
  /** ROPE TO NET: over the gap onto a net hung on the cliff beyond, and up it. The net's face is at `s + gap`, its top `high` over the brink. */
  ropeToNet(k, s, y, { u = 0, gap = 9, high = 5, w = 5, len = 7, at = 3, amp = .35, frame = 'gallows', rock = true, ...more } = {}) {
    const f = s + gap, top = r3(y + high), q = k.swing(s + at, u, y, { len: 6, over: 7.5, amp, frame, ...more }); if (rock) BUILD.bluff(k, f, y - 8, top); k.net(f, u, top, len, w);
    return recipe('rope to net', s, f + 1, top, [{ do: 'ropes', u, ropes: [q.p], to: r3(gap), y: top, style: 'runs', net: true }, { do: 'up', s: gap, u, y: top }], { u1: u });
  },
  /** ROPE FERRY: the rope's anchor travels along the way and carries him over 12 to 20 m. The course must run along an axis here. */
  ropeFerry(k, s, y, { u = 0, gap = 15, amp = .15, cycle = .8, phase = 0, frame = null, ...more } = {}) {
    const h = k.at(s).h, q = Math.round(h / 90); if (Math.abs(h - q * 90) > 8) throw new Error('a travelling rope needs a course that runs along an axis'); const range = r3((gap - 6) / 2), r = k.swing(s + 3 + range, u, y, { len: 6, over: 7.5, amp, frame, range, cycle, axis: q % 2 ? 'x' : 'z', travelPhase: phase, ...more });
    return recipe('rope ferry', s, s + gap + 1.6, y, [{ do: 'ferry', u, rope: r.p, to: r3(gap + 1.6), y }], { u1: u, far: r3(s + gap) });
  },
  /** LOOSE BOARDS: `n` boards that shake and drop, `d` long, `air` between them, each `rise` higher than the last. Something soft below. */
  looseBoards(k, s, y, { u = 0, n = 3, w = 3.4, d = 3, air = 1, rise = 0, shake = 1.3 } = {}) {
    const spots = Array.from({ length: n }, (_, i) => [r3(air + d / 2 + i * (d + air)), u, r3(y + rise * (i + 1)), d]), gap = r3(n * (d + air) + air), y1 = r3(y + rise * (n + 1)); for (const [a, b, h] of spots) k.plank(s + a, b, h, { w, d, shake });
    return recipe('loose boards', s, s + gap + 1.4, y1, [{ do: 'boards', u, spots, to: r3(gap + 1.4), y: y1 }], { u1: u, far: r3(s + gap) });
  },
  /** HOIST: a stage that goes up and down beyond the edge; the upper floor begins `size + .3` past the edge, `rise` higher. */
  hoist(k, s, y, { u = 0, rise = 8, size = 3, speed = .9, phase = 0 } = {}) {
    const ahead = r3(.15 + size / 2), y1 = r3(y + rise), q = k.raft(s + ahead, u, y + rise / 2 - .25, { way: 'up', w: size, d: size, amp: r3(rise / 2), speed, phase, nm: `hoist ${r3(s)}` });
    return recipe('hoist', s, s + size + 2, y1, [{ do: 'hoist', u, ahead, lift: q.p, to: r3(size + 2), y: y1 }], { u1: u, far: r3(s + size + .3) });
  },
  /** ONE COMING STEP on a face at `s`: ledge, a step that comes and goes, ledge. Give it a floor below. */
  oneStep(k, s, y, { kind = 'phasepad', w = 3, air = .7, rise = 1.2, cycle = 6, amp = .75, deep = 2.4 } = {}) {
    const a = -w / 2 - air, b = w / 2 + air, back = deep / 2; BUILD.ledge(k, s, a - 4, a, y, { deep }); BUILD.ledge(k, s, b, b + 4, y + 2 * rise, { deep }); const q = k.add({ t: kind, p: k.p(s - back, 0, y + rise), s: [w, .5, deep], yaw: k.yaw(s), cycle, beats: 2, beat: 0, ...(kind === 'phasepad' ? { amp } : { slide: r3(cycle / 4) }), nm: 'coming step' });
    return recipe('one step', s, s - back, y + 2 * rise, [{ do: 'pad', back, u: r3(a), pad: q.p, mid: 0, w, y0: r3(y + rise), u1: r3(b + 1.4), y: r3(y + 2 * rise) }], { u1: b + 1.4 });
  },
  /** A SWINGING WEIGHT across the way at `s`: one, slow. */
  weight(k, s, y, { u = 0, len = 5, amp = .9, speed = 1.2, phase = 0 } = {}) { const q = k.add({ t: 'pendulum', p: k.p(s, u, y + len + 1.1), len, amp, speed, phase, yaw: k.yaw(s), nm: 'swinging weight' }); return recipe('weight', s, s + 1.8, y, [{ do: 'weight', u, pivot: q.p }], { u1: u }); },
  /** A STAMPING BLOCK over the way at `s`. The game never turns it: it stands square to the world whatever the course does, so off the axes it is a square one. */
  press(k, s, y, { u = 0, w = 5, deep = 3, cycle = 5, phase = 0 } = {}) {
    const h = k.at(s).h * Math.PI / 180, side = Math.abs(Math.sin(h)), slant = side > .2 && side < .98, [x, z] = slant ? [deep, deep] : side > .5 ? [deep, w] : [w, deep], reach = r3(x * side + z * Math.abs(Math.cos(h))); // how far it reaches along the course
    const q = k.add({ t: 'crusher', p: k.p(s, u, y), s: [x, 3, z], cycle, phase, nm: 'stamping block' }); return recipe('press', s, s + reach / 2 + .8, y, [{ do: 'press', u, deep: reach, block: q.p }], { u1: u });
  },
  /** A SPIN BRIDGE over a gap: a spin at its hinge lays it down, for good (or for `hold` seconds). */
  spin(k, s, y, { u = 0, gap = 9, w = 2.4, hold } = {}) { k.add({ t: 'spinbridge', p: k.p(s, u, y), s: [gap, .36, w], yaw: k.yaw(s, 90), hold, nm: 'spin bridge' }); return recipe('spin bridge', s, s + gap + 2, y, [{ do: 'spin', u, to: r3(gap + 2) }], { u1: u, far: r3(s + gap) }); },
  /** THE WAY BACK for a gap: a floor `drop` metres under it and a ladder on the far face, so a miss costs a climb and no life. Gives the move of one who fell. */
  lowRoad(k, s, y, { gap = 9, u = 2, y1 = y, drop = 4, w = 9, floor = true } = {}) { if (floor) k.add({ t: 'platform', p: k.p(s + gap / 2, 0, y - drop - .5), s: [w, 1, gap], yaw: k.yaw(s), tex: 'solid', color: '#e8cf9a', edgeGrinding: false, nm: 'sand below' }); k.ladder(s + gap, u, y1, y1 - y + drop); return recipe('low road', s, s + gap + 1, y1, [{ do: 'up', s: gap, u, y: y1 }], { u1: u }); },
};
