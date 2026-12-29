// 3 · LIFT AND SKIP. A staircase that rises under him, and the first net that is worth a held Jump.
// Four lifts, each a metre and a half higher than the last and a good quarter turn behind it: whoever keeps running lands on every one of them as it comes up level with
// his feet, and is carried that metre and a half while he crosses it. The edge of the next one is never further up than his hands reach: whoever cannot wait hangs there and has to climb, and that is all.
// Then three nets round a pale ledge that stands straight ahead of the first, too far for a plain throw: with Jump held he comes down on it, has its boxes, and steps off on to the third net without
// ever touching the second. And who has understood that holds Jump on the third net too, and leans to the right: there is a perch up there with a life on it.
import { Body, C, n2, rad, range, shade } from '../course.mjs';
import { level, next, slideAt, start } from '../path.mjs';

export const id = 'lift';
const BEAT = 4, W = 2 * Math.PI / BEAT, AMP = 1.8, RISE = 1.5, LONG = 7.4, WIDE = 7, PITCH = 9.8;
export function build(c) {
  const a = start(id), top = level(id), high = top + 6.5, land = 34, lip = a + 67.6, m = c.section(id, 'Lift and skip', a, { dock: a + 14, head: a + 55.4, lip, land: lip + 50.2, slide: slideAt(id), end: next(id), out: level('surf'), top, high, lifts: [] });
  c.deck('Stair foot', a, m.dock, 14, top, { color: C.rest }); c.check(a + 5, top, 'Lift and skip');
  c.lip(m.dock, 14, top, { jump: true });
  // At a run he takes 1.09 s from one lift to the next, so each trails the one before by that much. He comes down on it 24 degrees before the middle of its way up and leaves it 24 degrees after.
  for (let i = 0; i < 4; i++) {
    const s = m.dock + 2.3 + LONG / 2 + i * PITCH, y = n2(top + .8 + i * RISE), nm = `Lift ${i + 1}`;
    c.carriage(nm, s, y, [WIDE, LONG], { axis: 'y', amp: AMP, speed: n2(W * 1000) / 1000, phase: n2(-1.2 - i * W * PITCH / 9) }, { colour: i % 2 ? shade(C.machine, -.12) : C.machine });
    m.lifts.push({ nm, s, y });
  }
  // One slim guide post to a lift, on the side where he has nothing to do. It ends where the floor turns round, and so does the ring on it: they show from the quay that it goes up and down, and how far.
  for (const [i, { s, y }] of m.lifts.entries()) { const e = i < 2 ? 1 : -1, [x, z] = c.plan.world(s, e * (WIDE / 2 + .5)), b = new Body('Guide post', { group: c.group });
    b.drum([x, -6, z], .26, .26, y + AMP + 6, 6, C.machine2); for (const h of [-AMP, AMP]) b.drum([x, y + h - .5, z], .4, .4, .5, 6, C.trim); c.put(b.emit({ castShadow: false })); }
  // Two boxes at arm's length beside the second lift, on the left, and beside the fourth, on the right, at the height he has while he crosses it.
  for (const [i, e] of [[1, -1], [3, 1]]) { const { y } = m.lifts[i], s = m.lifts[i].s + 1.2, u = e * (WIDE / 2 + .72), [x, , z] = c.p(s, u), b = new Body('Post beside the lift', { group: c.group });
    b.drum([x, -6, z], .55, .45, y + 5, 8, C.rock2); b.drum([x, y - 1, z], .58, .58, .5, 8, C.deck2); c.put(b.emit({ castShadow: false, solid: true })); c.stack(s, u, y - .5, 2, e < 0 ? 'Beside the second lift' : 'Beside the fourth lift'); }
  c.deck('Stair head', m.head, lip, 14, high); c.lip(lip, 14, high);
  // The second net keeps to the left, so that nothing stands on or near the plain line (four metres are clear), and still lies under whoever only holds forward. A plain throw off the first comes down
  // 21 metres on at the height of the ledge, a held one 27: the ledge begins at 23 and has its middle there. It hangs no higher than that, because from the quay he has to see the whole of it: three boxes against the sky, straight ahead,
  // and under them the second net, a little to the left.
  m.nets = [[lip + 5.6, high - 1.7, 0, { wide: 12 }], [lip + 22.6, high + 2, -4, { wide: 12 }], [lip + 39.6, high + 5.3, -1, { wide: 12, long: 13 }]];
  const f = c.nets('Skip nets', m.nets, { last: [lip + 57, land] });
  m.ledge = { s: lip + 28.9, end: lip + 33, u: 2.5, y: high + 7 };
  c.deck('Skip ledge', lip + 25, lip + 33, 8, m.ledge.y, { u: m.ledge.u, color: C.rest, thick: 1.2 }); c.stack(lip + 30.5, 3.8, m.ledge.y, 3, 'On the skip ledge'); c.lip(lip + 33, 8, m.ledge.y, { u: m.ledge.u });
  c.arc(lip + 1.5, high - 1.7, 0, m.ledge.s, 0, f[0].bounce, { held: true });
  // (The third net begins right under the end of the ledge, for whoever simply runs off that, and reaches far enough for whoever holds Jump on the second. And the landing comes near enough for the first of them: he is
  // thrown from the near edge of the net and comes down five metres short of the others.)
  c.deck('Skip landing', m.land, m.slide, 14, land);
  // The perch: ten metres over the landing, to the right of it, on a mast that stands beside the deck. A held throw off the third net comes down there; a plain one passes it six metres further left.
  m.perch = { s: lip + 60.6, u: 6.6, y: land + 10 };
  c.part('platform', 'Perch', m.perch.s, m.perch.u, m.perch.y - .4, { s: [4.8, .8, 5.2], yaw: c.yaw(m.perch.s), tex: 'solid', color: C.rest }); // (not `deck`: that would put it on four legs in front of the picture)
  c.box(m.perch.s + 1.9, m.perch.u + 1.7, m.perch.y, 'life', 'On the perch'); // (in its far corner, where nobody comes down on it or against it)
  { const [x, z] = c.plan.world(m.perch.s + 1.6, m.perch.u + 1.7), b = new Body('Mast under the perch', { group: c.group }); b.drum([x, -6, z], .5, .3, m.perch.y + 5.3, 8, C.rock2); c.put(b.emit({ castShadow: false })); }
  // The left bend, with a gold rail a little inside of the middle and a hand's breadth over the ice: whoever holds Grind near it is on it, and it takes him through three boxes twice as fast as he can run. Without Grind he slides
  // over it as if it were painted, and has the same boxes for a Spin each, half a second apart. A pair stands before it on the way of both; the one after it is for the runner: a board is past before it can get over there.
  const y = c.slick('Skip slide', m.slide, m.end, { from: land, to: m.out, wide: 13 }), bank = c.lean(m.slide, m.end), R = -2.8, on = (s, u = R) => y(s) - Math.tan(rad(bank(s))) * u;
  m.rail = { u: R, a: m.slide + 16, b: m.slide + 48, boxes: [24, 32, 40].map(d => m.slide + d) }; m.pairs = [[m.slide + 12, .2], [m.slide + 56, 1.2]];
  c.goldCable('Inside rail', range(m.rail.a, m.rail.b, 1.5).map(s => [s, R, on(s) + .25]));
  for (const s of m.rail.boxes) c.box(s, R, on(s) + .25, 'wood', 'On the rail');
  for (const [i, [s, u]] of m.pairs.entries()) c.pack(s, u, y, { rows: [2], bank, nm: i ? 'After the rail' : 'Before the rail' });
  c.fruitLine([[3, 0], [7, 0], [16, -1.2], [20, -2.3], [28, R], [36, R], [44, R], [47, R]].map(([s, u]) => [m.slide + s, u, on(m.slide + s, u)])); c.fruitLine([[20, .3], [28, .4], [36, .6], [44, .8], [51, 1], [62, .7]].map(([s, u]) => [m.slide + s, u, on(m.slide + s, u)]));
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
    const e = [0, -1, 0, 1][i], out = 2.85;
    yield* b.go(edge - 2.2, 0); yield* b.wait(() => ready(b, l));
    yield* over(b, edge, () => b.to(l.s, [-1, -out, 1, out][i]));
    edge = l.s + LONG / 2; if (!e) continue; // (whoever wants both boxes for certain stands beside them until the floor has brought him level)
    if (b.all) { const off = () => b.p.pos.y - l.y; yield* b.until(() => b.s > l.s + .7, () => b.to(l.s + 1.2, e * out), 60, 'the boxes'); yield* b.until(() => off() > -1 && off() < .3, () => b.to(l.s + 1.2, e * out), 260, 'level with the boxes'); }
    yield* b.until(() => b.s > l.s + 1.8, () => ({ ...b.to(l.s + 2.4, e * out), spin: b.s > l.s - .4 && b.s < l.s + 1.5 }), 90, 'the boxes');
  }
  yield* b.go(edge - 2.2, 2); yield* b.wait(() => b.p.pos.y > m.high - 1.7);
  yield* over(b, edge, () => b.to(m.head + 3, 0));
}
export function* ride(b, m) {
  yield* stairs(b, m);
  yield* b.off(m.lip);
  for (const [s, , u = 0] of m.nets) yield* b.net(() => b.plan.world(s, u), { held: b.held });
  yield* b.down(() => b.plan.world(m.lip + 57, 0), { held: b.held });
  yield* b.go(m.pairs[0][0] + 1, 0); yield* b.go(m.pairs[1][0] + 1, .8); yield* b.go(m.end + 3, 0);
}
/** Jump held on the first net and straight on: up on to the ledge, one Spin at the stack there, off its end on to the third net. Jump held there too, over to the right: the perch. The slide on his feet, a Spin for every box. */
export function* boxes(b, m) {
  yield* stairs(b, m);
  yield* b.off(m.lip);
  const [[s0], , [s2, , u2]] = m.nets;
  yield* b.net(() => b.plan.world(s0, 0), { held: true });
  yield* b.down(() => b.plan.world(m.ledge.s, 2.4), { held: true });
  yield* b.go(m.ledge.end - 2, 3); yield* b.hop(m.ledge.end, () => b.to(s2, u2)); // (a hop off its end: from the near edge of the third net it would be too far)
  yield* b.net(() => b.plan.world(s2, u2), { held: true });
  yield* b.until(i => i > 2 && b.p.grounded, i => b.p.state === 'hang' ? { y: 1, jump: i % 16 < 4 } : { ...b.fly(...b.plan.world(m.perch.s, m.perch.u), m.perch.y), jump: b.p.vVel > 0 }, 420, 'the perch');
  if (b.p.pos.y > m.perch.y - 1) { // (who has missed it stands on the landing ten metres below, and has lost no more than the box)
    yield* b.until(() => Math.hypot(b.s - m.perch.s - 1.9, b.u - m.perch.u - 1.7) < 1.5, () => b.to(m.perch.s + 1.9, m.perch.u + 1.7), 60, 'the box on the perch'); yield* b.hold({ spin: true }, 4);
    yield* b.until(() => b.p.pos.y < m.perch.y - 4, () => b.to(m.perch.s + 1.5, 0), 200, 'the way down'); yield* b.land(() => b.to(m.perch.s + 3, 0));
  }
  yield* b.go(m.pairs[0][0] + 1, 0); yield* b.go(m.rail.boxes[2] + 1, m.rail.u + .9, { spin: q => m.rail.boxes.some(s => s - q.s > 1.4 && s - q.s < 3.6) }); yield* b.go(m.pairs[1][0] + 1, 1.2); yield* b.go(m.end + 3, 0);
}
/** The other way down the slide: Grind at the foot of the rail, and along it. */
export function* fast(b, m) {
  yield* b.until(() => b.p.state === 'grind', () => ({ ...b.to(b.s + 6, b.s < m.rail.a - 5 ? 0 : m.rail.u), grind: b.s > m.rail.a - 3 }), 300, 'the rail');
  yield* b.balance(); yield* b.land({ y: 1 }); yield* b.go(m.end + 3, 0); // (hands off the stick until he is down: in the air it only spins the board)
}
