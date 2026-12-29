// 11 · COUNTERWEIGHT STACKS. The second time he meets lifts they are a wave, and he rides its crest.
// Five lifts, each a quarter turn behind the one before: the crest goes along them at nine metres a second, which is how fast he runs. In step with it he crosses on the
// level and never sees a trough; out of step he goes down into it and has to wait for the last lift to bring him up. Every lift hangs on a stack of weights that sinks
// as it rises. Two rope nets lie low under the first four and throw whoever falls there back up over them; the last lift and the quay are reached over the open sea.
// Then two very big throws, and a slide that has broken in three, the middle piece slipped three metres to the left.
import { Body, C, Solid, clamp, n2, rad, range, shade } from '../course.mjs';
import { level, next, slideAt, start } from '../path.mjs';

export const id = 'weights';
const BEAT = 4, W = 2 * Math.PI / BEAT, AMP = 3.5, PITCH = 9, SIZE = [[6, 5.8], [6, 5.8], [6, 5.8], [6, 5.8], [5, 5]], N = SIZE.length; // (wide, long: gaps of 3.2 between them, and 3.6 before the last, which is smaller)
export function build(c) {
  const a = start(id), top = level(id), lip = a + 71.6, m = c.section(id, 'Counterweight stacks', a, { dock: a + 14, far: a + 61.6, lip, land: lip + 35, slide: slideAt(id), end: next(id), out: level('shears'), top, lifts: [] });
  c.deck('Weights quay', a, m.dock, 14, top, { color: C.rest }); c.check(a + 5, top, 'Counterweight stacks'); c.lip(m.dock, 14, top, { jump: true });
  // The crest is level with both quays while he is on it: he comes down on a lift 21 degrees before its top and leaves it 21 after. The weights hang on the side where he has nothing to do.
  const gantry = (nm, s, e, y, inner) => { // a post outside the nets with an arm that reaches in to the lift
    const b = new Body(nm, { group: c.group }), [x, z] = c.plan.world(s, e * 7.9), [p, q] = c.plan.world(s, e * (inner + 7.9) / 2), yaw = -c.plan.at(s).h; b.drum([x, -6, z], .45, .35, y + 6, 8, C.rock2); b.box([p, y, q], [7.9 - inner + .5, .5, .5], yaw, C.machine2); return b; };
  for (let i = 0; i < N; i++) {
    const s = m.dock + 5.8 + i * PITCH, y = n2(top - AMP * Math.cos(rad(21))), nm = `Weight lift ${i + 1}`, phase = n2(.6 - i * Math.PI / 2), motion = { axis: 'y', amp: AMP, speed: n2(W * 1000) / 1000 }, e = i > 1 && i < N - 1 ? -1 : 1;
    c.carriage(nm, s, y, SIZE[i], { ...motion, phase }, { colour: i % 2 ? shade(C.machine, -.12) : C.machine });
    const w = new Solid(2.6), q = .85; w.plate([[-q, -q], [q, -q], [q, q], [-q, q]], C.trim, C.ink); c.machine(`Weights of lift ${i + 1}`, s, y + 1, w, { ...motion, phase: n2(phase + Math.PI) }, e * 7.9);
    const b = gantry('Gantry of the lift', s, e, y + AMP + 3.4, 3.3), [x, z] = c.plan.world(s, e * 3.3); b.drum([x, y - AMP, z], .09, .09, 2 * AMP + 3.4, 5, C.white); b.drum([x, y + AMP + 3, z], .5, .5, .8, 8, C.trim); c.put(b.emit({ castShadow: false }));
    m.lifts.push({ nm, s, y, half: SIZE[i][1] / 2 });
  }
  // What there is to be had at the crest: two boxes at arm's length to the left of the second and of the last lift; and four out to the right over the gap behind the third, for whoever jumps along
  // the right-hand edge, leans out over the net, Spins and comes back on to the fourth lift, all in one hop.
  const bracket = (s, u, y, kinds, nm) => { const e = Math.sign(u), b = gantry('Bracket beside the lifts', s, e, y - .4, Math.abs(u) - .45), [x, z] = c.plan.world(s, u); b.drum([x, y - .35, z], .5, .62, .35, 8, C.deck2); if (Math.abs(u) > 4.2) { const [p, q] = c.plan.world(s + 1.152, u); b.drum([p, y - .35, q], .5, .62, .35, 8, C.deck2); } c.put(b.emit({ castShadow: false, solid: true })); c.stack(s, u, y, kinds, nm); return { s, u, y }; };
  for (const i of [1, N - 1]) bracket(m.lifts[i].s + .6, -(SIZE[i][0] / 2 + .85), top - .55, 2, `At the crest of lift ${i + 1}`);
  m.bold = bracket(m.lifts[2].s + PITCH / 2 - .3, 4.5, top + 1.05, 2, 'Out over the gap'); c.stack(m.bold.s + 1.152, 4.5, m.bold.y, 2, 'Out over the gap');
  c.fruitLine(range(0, N, 1).map(i => [m.dock + 1.4 + i * PITCH + (i === N ? .1 : 0), 0, top + 2.2])); // (over every gap, at the height of the crest: that is the way across)
  // The low nets reach to the middle of the fourth lift, so they have the leap too; past it the sea is open. He learns the wave with something under him and ends it without, and nobody can take the low road all the way.
  // They stick out four metres on both sides of the lifts: there nothing is over him, and 40 throws him thirteen metres higher than the crest, so he sees all of them below him and picks one.
  for (const [i, s] of [a + 25, a + 41].entries()) { c.net(`Low net ${i + 1}`, s, 9.5, { wide: 14, long: 16, bounce: 40, low: true }); } // (not on the way: the camera's line stays on the lifts)
  c.deck('Far quay', m.far, lip, 14, top, { thick: 5 }); c.lip(lip, 14, top);
  // Two throws of five beats each, twelve metres up and thirteen. Beside the second net a column to fall down through.
  m.nets = [[lip + 5.6, top - 1.7, 0, { wide: 12 }], [lip + 21, top + 10.5, 0]];
  const f = c.nets('Weights nets', m.nets, { last: [lip + 40, 44] });
  m.column = c.column(f[0], -1);
  c.deck('Weights landing', m.land, m.slide, 14, 44); c.row(m.land + 9.5, 0, 44, 2, { nm: 'Weights landing' });
  // The broken slide. Twice a level white lip, a gap of three metres and a bit, and the far side a little more than that lower. At the pace of the ice (16) a runner sails 3.7 metres before he is so far down, at 14 still far enough;
  // a board sails 13 to 16, and cannot be steered up there while the bend goes on. The middle piece has slipped three metres to the outside: that takes the board, and it shows from the top that the slide is broken, which a gap alone
  // does not (whatever lies lower hides behind the lip before it). Where nothing follows behind a lip a red and white hoarding closes it: whoever comes down there is stopped, and not drowned. The middle is open both times.
  const g = m.gaps = [[m.slide + 26, 3, 3.2], [m.slide + 61, 3.3, 3.8]], A = m.slide, E = m.end, bank = c.lean(A, E), D = .1, IN = 6.5;
  const share = s => g.some(([at, w]) => s > at - 1 && s < at + w) ? 0 : Math.min(1, (s - A) / 6, (E - s) / 8, ...g.map(([at]) => s <= at ? (at - 1 - s) / 1.6 : 1)); // how much of the full slope there is at s
  const sum = [0]; for (let s = A; s < E; s += D) sum.push(sum.at(-1) + Math.max(0, share(s + D / 2)) * D);
  const k = (44 - m.out - g[0][2] - g[1][2]) / sum.at(-1), y = s => { const q = clamp((s - A) / D, 0, sum.length - 1), i = Math.floor(q), v = sum[i] + (q - i) * ((sum[i + 1] ?? sum[i]) - sum[i]); return 44 - k * v - g.reduce((d, [at, w, low]) => d + (s > at + w / 2 ? low : 0), 0); };
  const on = m.on = (s, u = 0) => y(s) - Math.tan(rad(bank(s))) * u, edges = [[-IN, IN], [-IN - 3, IN - 3], [-IN, IN]], ends = new Body('Bollards at the gaps', { group: c.group }); // (`edges`: left and right of each of the three pieces)
  for (const [i, [p, q]] of [[A, g[0][0]], [g[0][0] + g[0][1], g[1][0]], [g[1][0] + g[1][1], E]].entries()) {
    const at = s => clamp(s, p + .01, q - .01), [L, R] = edges[i], mid = (L + R) / 2;
    c.slick(`Broken slide · ${i + 1}`, p, q, { from: y(p + .01), to: y(q - .01), y: s => on(at(s), mid), wide: R - L, u: mid, bank, ds: .75 });
    const pair = s => { for (const e of [L - .35, R + .35]) { const [x, z] = c.plan.world(s, e), f = on(at(s), e); ends.drum([x, f - .4, z], .5, .42, 2.3, 8, C.white); ends.drum([x, f + 1.9, z], .6, .3, .5, 8, C.trim); } }; // bollards at the ends of the kerbs
    if (i) pair(p + .4); if (i > 1) continue; pair(q - .4);
    const [l, r] = [Math.max(L, edges[i + 1][0]), Math.min(R, edges[i + 1][1])]; c.decal('Run straight off', [[[q - 1.1, l + .1], [q - 1.1, r - .1], [q - .02, r - .1], [q - .02, l + .1]]], C.white, { y: (s, u) => on(at(s), u), lift: .07 });
    const shut = new Body(i ? 'Hoarding on the left of the second gap' : 'Hoarding on the right of the first gap', { group: c.group }), [u0, u1] = i ? [L, l] : [r, R], n = 5; // two metres twenty high: he cannot climb it
    for (let k = 0; k < n; k++) { const u = u0 + (u1 - u0) * (k + .5) / n, [x, z] = c.plan.world(q - .4, u); shut.box([x, on(at(q - .4), u) + 1, z], [(u1 - u0) / n, 2.4, .4], -c.plan.at(q - .4).h, k % 2 ? C.white : C.red); } c.put(shut.emit({ castShadow: false, solid: true, edgeGrinding: false }));
  }
  c.put(ends.emit({ castShadow: false }));
  // Fruit down the middle, and through the air over both gaps where he falls: that a line of fruit bends down behind a lip shows him, before he is there, that the ice does.
  c.fruitLine([8, 12, 16, 20].map(d => [A + d, 0, on(A + d)]).concat(g.flatMap(([at, w, low]) => [[-.4, .3], [.35, .75], [1.1, 1]].map(([k, f]) => [at + k * w, 0, on(at - .5) - low * (k < 0 ? 0 : k > 1 ? 1 : k * k * 1.2) + f * .4])), [8, 25, 29].map(d => [g[0][0] + g[0][1] + d, 0, on(g[0][0] + g[0][1] + d)]), [6, 11, 16].map(d => [g[1][0] + g[1][1] + d, 0, on(g[1][0] + g[1][1] + d)])), 'Down the broken slide');
  // On the line of whoever has gone straight off the first lip: far enough on that a runner has a second to see them and a board is down again, and with fifteen metres to get his pace back before the second.
  m.middle = g[0][0] + g[0][1] + 16.5; c.pile(m.middle, 0, on(m.middle), 2, 'Between the gaps');
}
/** How high a lift will stand in so many seconds. */
const later = (b, l, t) => { const q = b.mover(l.nm); return l.y + q.amp * Math.sin((b.level.time + t) * q.speed + q.phase); };
/** Where it is in its round then: 0 at the top, negative on the way up, in degrees. */
const turn = (b, l, t = 0) => { const q = b.mover(l.nm); return ((((b.level.time + t) * q.speed + q.phase) * 180 / Math.PI - 90 + 180) % 360 + 360) % 360 - 180; };
/** Is it low enough to hop on? It has to be below his feet as he comes over its edge and still when he lands. `out`: how far he misjudges that (an ordinary pair of eyes does, by a hand or two). */
const ready = (b, l, out = 0) => later(b, l, .36) < b.p.pos.y + 1.7 + out && later(b, l, .62) < b.p.pos.y + 1.5 + out;
/** In the air until he stands on a lift or on the far quay. When he only gets his hands on an edge, or has climbed on to the rim of a low net, one more Jump helps him on. When he has fallen into a low net he goes out to the side, where nothing is
 * over him, lets it throw him up past the lifts, and comes down on the nearest one ahead. */
function* arrive(b, m, aim, throws = b.p.trampolineLaunchId) {
  let side = 0;
  yield* b.until(i => i > 2 && b.p.grounded && b.p.pos.y > m.top - 7, i => {
    const jump = (b.p.state === 'hang' || b.p.grounded && i > 9) && i % 16 < 4; if (b.p.trampolineLaunchId === throws) return { ...aim(i), jump };
    side ||= b.u < 0 ? -1 : 1; if (b.p.pos.y < m.top + 1.5 && b.p.vVel > -1) return { ...b.to(b.s + 1, side * 5.2), jump };
    const l = m.lifts.find(q => q.s > b.s + 1); return { ...b.to(l ? l.s : m.far + 3, 0), jump };
  }, 600, 'a landing');
}
/** Along the wave. He lets a lift that is on its way down go, hops on the first one as it comes up, and from then on runs. `bold`: with the leap out to the right behind the third. */
function* wave(b, m, bold) {
  let i = -1; const on = () => m.lifts.findIndex(l => Math.abs(b.s - l.s) < l.half + .6);
  while (i < N) { // `i` is the lift he stands on, -1 the first quay
    const now = m.lifts[i], l = m.lifts[i + 1], edge = now ? now.s + now.half : m.dock, out = i > 1 ? 2.1 : 2.6, leap = bold && i === 2, throws = b.p.trampolineLaunchId, fell = () => b.p.trampolineLaunchId !== throws, eyes = b.miss(.5);
    const off = k => /Bracket/.test(b.p.surfaceName) && b.p.grounded && k % 16 < 4; // (he has gone too far out and stands on the bracket: a hop takes him in again)
    if ((i === 1 || i === N - 1) && b.p.pos.y > m.top - 3) { const slow = bold && i > 1; yield* b.until(() => b.s > now.s + .7 && (!slow || b.u < .4 - out) || fell(), k => ({ ...b.to(now.s + (slow ? .9 : 1.8), -out), spin: b.s > now.s - .9 && (!slow || b.p.grounded && b.u < .8 - out), jump: off(k) }), 90, 'the boxes'); } // (whoever comes from the leap comes from the right and takes a moment longer)
    yield* b.until(() => b.s > edge - 2.2 && !off(0) || fell(), k => ({ ...b.to(edge - (leap ? .8 : -2), leap ? 2.6 : b.u * .5), jump: off(k) }), 200, 'the edge');
    yield* b.wait(() => fell() || (i < 0 ? (t => t > -100 && t < (bold ? 25 : 55))(turn(b, l, .75)) : l ? (i || turn(b, now) > -25) && ready(b, l, eyes) : b.p.pos.y > m.top - 1.7 - eyes));
    if (bold && !l && !fell() && b.level.crates.some(q => q.alive && Math.hypot(q.mesh.position.x - b.plan.world(now.s + .6, -3.35)[0], q.mesh.position.z - b.plan.world(now.s + .6, -3.35)[1]) < .8)) { yield* b.wait(() => b.p.pos.y > m.top - .7); yield* b.hold({ spin: true }, 5); } // (he came late and could not reach both: now that the lift has brought him up to them again he can)
    const u = [-1.3, -2.8, bold ? 2.4 : 0, -1.1, -2.3][i + 1], aim = () => l ? b.to(l.s, u) : b.to(m.far + 3, 0), q = m.bold;
    if (!fell()) yield* b.hop(edge, leap ? () => b.to(edge + 3, 2.7) : aim, { short: .65 });
    yield* arrive(b, m, leap ? k => ({ ...(k < 11 ? b.to(q.s + .8, q.u - .5) : b.to(l.s - .4, 2)), spin: k >= 6 && k < 12 }) : aim, throws); // (out towards the boxes with a Spin, and back in on to the fourth)
    i = b.s > m.far - .5 ? N : on(); if (i < 0) throw Error('He came down on no lift: ' + b.at());
  }
}
export function* ride(b, m) {
  yield* wave(b, m);
  yield* b.off(m.lip);
  for (const [s, , u = 0] of m.nets) yield* b.net(() => b.plan.world(s, u), { held: b.held });
  yield* b.down(() => b.plan.world(m.land + 5, 0), { held: b.held });
  yield* b.go(m.end + 3, 0);
}
/** The wave with the leap out to the right, and down through the column beside the second net. */
export function* boxes(b, m) {
  yield* wave(b, m, true);
  yield* b.off(m.lip); const k = m.column;
  for (const [i, [s, , u = 0]] of m.nets.entries()) yield* b.net(() => i ? b.plan.world(k.s, k.u + 1.2) : b.plan.world(s, u), { spinAt: i ? k.y + 6.5 : undefined });
  yield* b.down(() => b.plan.world(m.land + 5, 0));
  yield* b.go(m.end + 3, 0);
}
