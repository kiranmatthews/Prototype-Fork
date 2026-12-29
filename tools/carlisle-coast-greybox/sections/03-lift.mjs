// 3 · LIFT AND SKIP. A staircase that rises under him, and the first net that is worth a held Jump.
// Four lifts, each two metres higher than the last and a good quarter turn behind it: whoever keeps running lands on every one of them as it comes up level with
// his feet, and is carried the two metres while he crosses it. Then three nets round a pale ledge that stands straight ahead of the first, too far
// for a plain throw: with Jump held he comes down on it, has its boxes, and steps off on to the third net without ever touching the second.
import { Body, C, n2, rad, range, shade } from '../course.mjs';
import { level, next, slideAt, start } from '../path.mjs';

export const id = 'lift';
const BEAT = 4, W = 2 * Math.PI / BEAT, AMP = 2.4, LONG = 7.4, WIDE = 7, PITCH = 9.8;
export function build(c) {
  const a = start(id), top = level(id), high = top + 8, lip = a + 69, m = c.section(id, 'Lift and skip', a, { dock: a + 14, head: a + 55.4, lip, land: lip + 50.2, slide: slideAt(id), end: next(id), out: level('surf'), top, high, lifts: [] });
  c.deck('Stair foot', a, m.dock, 14, top, { color: C.rest }); c.check(a + 5, top, 'Lift and skip');
  c.lip(m.dock, 14, top, { jump: true });
  // At a run he takes 1.09 s from one lift to the next, so each trails the one before by that much. He comes down on it 25 degrees before the middle of its way up and leaves it 25 degrees after.
  for (let i = 0; i < 4; i++) {
    const s = m.dock + 2.3 + LONG / 2 + i * PITCH, y = top + 1 + i * 2, nm = `Lift ${i + 1}`;
    c.carriage(nm, s, y, [WIDE, LONG], { axis: 'y', amp: AMP, speed: n2(W * 1000) / 1000, phase: n2(-1.2 - i * W * PITCH / 9) }, { colour: i % 2 ? shade(C.machine, -.12) : C.machine });
    m.lifts.push({ nm, s, y });
  }
  // Two guide posts to a lift, a white ring round them where its floor turns round: they show from the quay that it goes up and down, and how far.
  for (const [i, { s, y }] of m.lifts.entries()) for (const e of [-1, 1]) { if (i % 2 && e === (i === 1 ? -1 : 1)) continue; const [x, z] = c.plan.world(s, e * (WIDE / 2 + .55)), b = new Body('Guide post', { group: c.group });
    b.drum([x, -6, z], .3, .3, y + AMP + 7.4, 6, C.machine2); for (const h of [-AMP, AMP]) b.drum([x, y + h - .5, z], .42, .42, .5, 6, C.trim); b.drum([x, y + AMP + 1.4, z], .5, .2, .5, 6, C.white); c.put(b.emit({ castShadow: false })); }
  // Two boxes at arm's length beside the second lift, on the left, and beside the fourth, on the right, at the height he has while he crosses it.
  for (const [i, e] of [[1, -1], [3, 1]]) { const { y } = m.lifts[i], s = m.lifts[i].s + 1.2, u = e * (WIDE / 2 + .95), [x, , z] = c.p(s, u), b = new Body('Post beside the lift', { group: c.group });
    b.drum([x, -6, z], .55, .45, y + 5, 8, C.rock2); b.drum([x, y - 1, z], .75, .75, .5, 8, C.deck2); c.put(b.emit({ castShadow: false, solid: true })); c.stack(s, u, y - .5, 2, e < 0 ? 'Beside the second lift' : 'Beside the fourth lift'); }
  c.deck('Stair head', m.head, lip, 14, high); c.pile(m.head + 6.5, 0, high, 2, 'Stair head'); c.lip(lip, 14, high);
  // The second net keeps to the left, so that nothing stands on or near the plain line (four metres are clear), and still lies under whoever only holds forward. A plain throw off the first comes down
  // 20 metres on at the height of the ledge, a held one 27: the ledge begins at 22.5 and has its middle there. From the quay he sees it with its three boxes against the sky, under the first net's far edge a second one to the left.
  m.nets = [[lip + 5.6, high - 1.7, 0, { wide: 12 }], [lip + 22.6, high + 2, -4, { wide: 12 }], [lip + 39.6, high + 5.5, -1, { wide: 12 }]];
  const f = c.nets('Skip nets', m.nets, { last: [lip + 57, 34] });
  m.ledge = { s: lip + 28.5, end: lip + 33, u: 2.5, y: high + 8.2 };
  c.deck('Skip ledge', lip + 24, lip + 33, 8, m.ledge.y, { u: m.ledge.u, color: C.rest, thick: 1.2 }); c.stack(lip + 30.5, 3.8, m.ledge.y, 3, 'On the skip ledge'); c.lip(lip + 33, 8, m.ledge.y, { u: m.ledge.u });
  c.arc(lip + 1.5, high - 1.7, 0, m.ledge.s, 0, f[0].bounce, { held: true });
  // (its edge comes near enough for whoever has stepped off the ledge on to the first metre of the third net: he comes down five metres short of the others)
  c.deck('Skip landing', m.land, m.slide, 14, 34); c.pile(lip + 61.5, 0, 34, 2, 'Skip landing');
  // The left bend, with a rail down its inside: whoever holds Grind as he comes past its foot is on it, and it takes him through four boxes in a second and lets him down on the ice again
  // twenty metres before the quay. On the ice beside it he can have them too, for a Spin each. The gold line and the fruit lead over to it.
  const y = c.slick('Skip slide', m.slide, m.end, { from: 34, to: m.out, wide: 13 }), bank = c.lean(m.slide, m.end), R = -4.3, on = (s, u = R) => y(s) - Math.tan(rad(bank(s))) * u;
  m.rail = { u: R, a: m.slide + 14, b: m.slide + 62 };
  c.cable('Inside rail', range(m.rail.a, m.rail.b, 1.5).map(s => [s, R, on(s) + 1]));
  c.decal('Under the rail', range(m.rail.a - 5, m.rail.b - 1.6, 1.6).map(s => [[s, R - .3], [s, R + .3], [s + 1.62, R + .3], [s + 1.62, R - .3]]), C.gold, { y: on, lift: .07 });
  for (const s of [30, 38, 46, 54]) c.box(m.slide + s, R, on(m.slide + s) + 1, 'wood', 'On the rail');
  c.fruitLine([[-1, 0], [3, -1], [7, -2.4], [11, -3.7]].map(([s, u]) => [m.slide + s, u, on(m.slide + s, u)])); c.fruitLine([22, 34, 42, 50, 58].map(s => [m.slide + s, R, on(m.slide + s) + 1]));
}
/** How high a lift will stand in so many seconds: he has seen it go up and down, and it keeps its beat. */
const later = (b, l, t) => { const q = b.mover(l.nm); return l.y + q.amp * Math.sin((b.level.time + t) * q.speed + q.phase); };
/** Can he hop on to the next one now? It has to be below his feet as he comes over its edge and still when he lands. */
const ready = (b, l) => later(b, l, .36) < b.p.pos.y + 1.7 && later(b, l, .62) < b.p.pos.y + 1.5;
/** Off one floor and on to the next; when he only gets his hands on the edge, one more Jump pulls him up. */
function* over(b, edge, aim) { yield* b.hop(edge, aim); yield* arrive(b, aim); }
function* arrive(b, aim) { yield* b.until(i => i > 2 && b.p.grounded, i => ({ ...aim(), jump: b.p.state === 'hang' && i % 16 < 4 }), 400, 'a landing'); }
/** The four lifts. He runs on whenever the next one is within a hop, and looks up when it is not. On the second and the fourth he keeps to the side the boxes are on. */
function* stairs(b, m) {
  let edge = m.dock;
  for (const [i, l] of m.lifts.entries()) {
    const e = [0, -1, 0, 1][i], out = 3;
    yield* b.go(edge - 2.2, 0); yield* b.wait(() => ready(b, l));
    yield* over(b, edge, () => b.to(l.s, [-1, -out, 1, out][i]));
    edge = l.s + LONG / 2; if (e) yield* b.until(() => b.s > l.s + 1.8, () => ({ ...b.to(l.s + 2.4, e * out), spin: b.s > l.s - .4 && b.s < l.s + .8 }), 90, 'the boxes');
  }
  yield* b.go(edge - 2.2, 2); yield* b.wait(() => b.p.pos.y > m.high - 1.7);
  yield* over(b, edge, () => b.to(m.head + 3, 0));
}
export function* ride(b, m) {
  yield* stairs(b, m);
  yield* b.off(m.lip);
  for (const [s, , u = 0] of m.nets) yield* b.net(() => b.plan.world(s, u), { held: b.held });
  yield* b.down(() => b.plan.world(m.lip + 57, 0), { held: b.held });
  yield* b.go(m.end + 3, 0);
}
/** Jump held on the first net and straight on: up on to the ledge, one Spin at the stack there, off its end on to the third net. And the slide on its rail. */
export function* boxes(b, m) {
  yield* stairs(b, m);
  yield* b.off(m.lip);
  const [[s0], , [s2, , u2]] = m.nets;
  yield* b.net(() => b.plan.world(s0, 0), { held: true });
  yield* b.down(() => b.plan.world(m.ledge.s, 2.4), { held: true });
  yield* b.go(m.ledge.end + 1, 3);
  yield* b.net(() => b.plan.world(s2 - 3, u2));
  yield* arrive(b, () => b.to(m.lip + 57, 0));
  yield* b.go(m.slide + 2, 0); yield* b.go(m.rail.a, m.rail.u);
  yield* b.until(() => b.p.state === 'grind', () => ({ ...b.to(b.s + 6, m.rail.u), grind: true }), 90, 'the rail');
  yield* b.balance();
  yield* b.go(m.end + 3, 0);
}
