// 9 · DREDGER TERRACES. Two very big throws, each on to a terrace where something is standing. The first is a bowling green:
// a walker in front of his pins, left and right of a lane that is left clear. The second is the powder store: a box of TNT among
// the others, which must not be spun but stepped on, and an armoured walker who wants the same. Jump held on the second net
// reaches the gangway of the dredger; he has seen it from the quay, where the camera looks up. Then a wide slide round the bay.
import { Body, C, n2, rad } from '../course.mjs';
import { level, next, slideAt, start } from '../path.mjs';

export const id = 'dredger';
const FIRST = 30, SECOND = 46, PLANK = 57;
export function build(c) {
  const a = start(id), top = level(id), m = c.section(id, 'Dredger terraces', a, { lip: a + 14, one: a + 36.5, land: a + 40.5, lip2: a + 64, two: a + 86.5, land2: a + 90.5, slide: slideAt(id), end: next(id), out: level('thread') });
  c.deck('Dredger quay', a, m.lip, 14, top, { color: C.rest }); c.check(a + 5, top, 'Dredger terraces'); c.lip(m.lip, 14, top);
  // All of it stands over his head from here, so for the first ten metres the camera looks up: terrace over terrace, and the gangway beside the upper one.
  c.part('camnode', 'Look up at the terraces', a + 5.5, 0, top + 1, { cameraView: true, cameraPresentationOnly: true, cameraKeepDistance: true, cameraFollowCourse: true, s: [18, 12, 17], yaw: c.yaw(a + 5), radius: 4, cameraPosition: c.p(a - 6, 0, top + 5), cameraTarget: c.p(a + 6, 0, top + 6), cameraFollowDistance: 12, cameraFollowTargetHeight: 5.4 });
  m.net = [m.lip + 6.5, top - 1.7]; c.nets('Up to the first terrace', [m.net], { last: [m.land, FIRST], wide: 13, long: 13 });
  // The bowling green: whoever stands straight behind a walker and Spins sends him through his three pins. The right-hand one is
  // two beats further on than the left, so that both can be had in one run by somebody who is quick.
  c.deck('First terrace', m.one, m.lip2, 16, FIRST); c.lip(m.lip2, 16, FIRST);
  m.left = [a + 47.5, -3]; m.right = [a + 55.5, 3.4];
  for (const [nm, [s, u], back, range, speed] of [['Left', m.left, 3.6, 1, 1.7], ['Right', m.right, 3.4, 1.6, 2.2]]) { c.foe('grunt', s, u, FIRST, `${nm} skittle walker`, { range, speed }); c.row(s + back, u, FIRST, 1, { nm: `${nm} pins` }); c.row(s + back + 1.16, u, FIRST, 2, { nm: `${nm} pins` }); }
  m.net2 = [m.lip2 + 6.5, FIRST - 1.7]; c.nets('Up to the second terrace', [m.net2], { last: [m.land2, SECOND], wide: 13, long: 13 });
  // The powder store. A Spin at it is the end of him; a step on to its lid lights it, throws him on over the pile, and it goes up behind him as he takes to the ice.
  c.deck('Second terrace', m.two, m.slide, 18, SECOND);
  m.tnt = [a + 98, -2.6]; c.box(...m.tnt, SECOND, 'tnt', 'Powder store'); c.row(m.tnt[0] + 1.16, m.tnt[1], SECOND, 3, { nm: 'Powder store' }); c.row(m.tnt[0] + 2.32, m.tnt[1], SECOND, 2, { nm: 'Powder store' }); // (it stands alone in front: nothing beside it to step on by mistake, and all five are within its reach)
  // Stamp the armoured one with the stick held forward and he goes from him to the first box and from that to the second, 5.9 m each.
  m.iron = [a + 96, 4.8]; c.foe('stompOnly', ...m.iron, SECOND, 'Iron cap', { range: .7, speed: .9 }); for (const k of [1, 2]) c.box(m.iron[0] + 5.8 * k, m.iron[1], SECOND, 'wood', 'Bounced on from the iron cap');
  // The gangway. A plain throw comes down five metres short of it; Jump held on the second net goes that far.
  m.plank = [a + 96, a + 107, 13.2]; c.deck('Dredger gangway', m.plank[0], m.plank[1], 5, PLANK, { u: m.plank[2], thick: .8, color: C.machine }); c.lane.splice(-2); c.floors.pop(); c.row(m.plank[0] + 6, m.plank[2], PLANK, 3, { along: true, nm: 'On the gangway' });
  c.arc(m.lip2 + 1.5, FIRST - 1.7, 0, m.plank[0] + 3, m.plank[2], c.flights.at(-1).bounce, { held: true, skip: 2 });
  // Round the bay: boxes under both kerbs, somebody walking to and fro in the middle, four metres of ice left on either side of him.
  const y = c.slick('Dredger slide', m.slide, m.end, { from: SECOND, to: m.out, wide: 16 }), lean = c.lean(m.slide, m.end), at = (s, u) => y(s) - Math.tan(rad(lean(s))) * u;
  m.pairs = [[m.slide + 22, -5.8], [m.slide + 54, 5.8], [m.slide + 86, -5.8]];
  for (const [s, u] of m.pairs) { const p = c.p(s, u); let t = s; for (; t < s + 2; t += .02) { const q = c.p(t, u); if (Math.max(Math.abs(q[0] - p[0]), Math.abs(q[2] - p[2])) >= 1.156) break; } for (const k of [s, t]) c.box(k, u, at(k, u), 'wood', 'Under the kerb'); } // (boxes stay square to the world, so in a bend their distance along the way differs)
  m.walkers = [m.slide + 38, m.slide + 70]; for (const s of m.walkers) c.foe('grunt', s, 0, y(s), 'Walker on the slide', { range: 4, speed: 3.8, terrainSupports: true });
  c.fruitLine([12, 18, 24, 30, 46, 52, 58, 78, 84, 90].map(s => [m.slide + s, 0, y(m.slide + s)]), 'Down the middle');
}
/** The dredger itself: hull, tower and bucket wheel, far enough to the right to leave the air over both flights to the camera. */
export function scenery(c) {
  const a = start(id), q = { group: c.group }, seen = { castShadow: false, scenerySolid: false, edgeGrinding: false }, turn = -c.plan.at(a + 90).h;
  const b = new Body('Dredger', q), box = (s, u, y0, y1, long, wide, colour, o) => { const [x, z] = c.plan.world(s, u); b.box([x, (y0 + y1) / 2, z], [wide, y1 - y0, long], turn, colour, o); };
  const bar = (s0, y0, s1, y1, u, thick, colour) => { const l = Math.hypot(s1 - s0, y1 - y0), [x, z] = c.plan.world((s0 + s1) / 2, u); b.box([x, (y0 + y1) / 2, z], [thick, thick, l], turn, colour, { tilt: Math.atan2(y1 - y0, s1 - s0) * 180 / Math.PI }); };
  box(a + 96, 31, -3, 7, 62, 17, C.ink); box(a + 96, 31, 7, 8, 63, 18, C.trim); box(a + 118, 31, 8, 20, 12, 13, C.white); box(a + 118, 31, 20, 21, 13.5, 14.5, C.red); // hull and deck house
  for (const u of [25, 37]) { bar(a + 90, 8, a + 98, 70, u, 1.7, C.machine2); bar(a + 112, 8, a + 104, 70, u, 1.7, C.machine2); for (const y of [24, 40]) box(a + 101, u, y, y + 1.2, 18 - y * .12, 1.2, C.machine2); } // the tower
  box(a + 101, 31, 70, 72.4, 11, 16, C.machine); box(a + 101.5, 19.4, PLANK - 2.2, PLANK - .85, 8, 13, C.machine2); // its head, and the bracket the gangway hangs on
  for (const u of [27.6, 34.4]) bar(a + 97, 52, a + 58, 27, u, 1.5, C.machine); bar(a + 101, 70, a + 60, 29, 31, .4, C.ink); // the boom down to the wheel, and its stay
  c.put(b.emit(seen));
  const w = new Body('Bucket wheel', q), hub = c.p(a + 57, 31, 27), R = 9.5, n = 8; w.box([0, 0, 0], [5, 3, 3], 0, C.ink);
  for (let i = 0; i < n; i++) { const k = i * 2 * Math.PI / n, at = (r, d = 0) => [0, Math.cos(k + d) * r, Math.sin(k + d) * r], o = i * 360 / n; w.box(at(R / 2), [1.1, R, 1.1], 0, C.machine2, { tilt: o }); w.box(at(R * .93, Math.PI / n), [1.4, 1.2, R * .74], 0, C.machine, { tilt: o + 180 / n }); w.box(at(R + .9), [4.6, 2.6, 2.6], 0, C.trim, { tilt: o, taper: .7 }); }
  const k = rad(turn), v = w.parts.flatMap(q => q.v); for (const p of v) { const [x, y, z] = p; p[0] = x * Math.cos(k) + z * Math.sin(k) + hub[0]; p[1] = y + hub[1]; p[2] = -x * Math.sin(k) + z * Math.cos(k) + hub[2]; }
  c.put(w.emit({ ...seen, origin: hub, turning: { axis: [n2(Math.cos(k)), 0, n2(-Math.sin(k))], speed: 20 } }));
}
const foe = (b, s, u) => { const [x, z] = b.plan.world(s, u); return b.level.enemies.filter(q => q.alive).map(q => [Math.hypot(q.group.position.x - x, q.group.position.z - z), q]).sort((p, q) => p[0] - q[0])[0]?.[1]; };
/** How far to the right of the way it is now. */
const side = (b, q, s) => { const p = b.plan.at(s), k = rad(p.h), o = q.group.position; return (o.x - p.x) * Math.cos(k) + (o.z - p.z) * Math.sin(k); };
/** Up behind a walker, wherever he is on his beat, and a Spin (that comes by itself when he is close). */
function* bowl(b, [s, u]) { const q = foe(b, s, u); yield* b.go(s - .6, () => q.alive ? side(b, q, s) : u); }
/** Straight to a spot on a floor. */
function* walk(b, s, u, near = .5) { yield* b.until(() => Math.hypot(b.s - s, b.u - u) < near, () => b.to(s, u), 420, `the spot at ${s}`); }
/** A running jump on to the lid of a box or on to somebody's head: he comes down on it 4.1 m after he leaves the floor. Whoever is still in front of it afterwards goes back and tries again. */
function* step(b, [s, u], done, q) {
  if (b.p.freeSkate) { yield* b.go(s + 3, 1); return; } // (on the board he is too far on to aim at a lid, and rides round it)
  for (let i = 0; i < 4 && !done() && (q || b.s < s + 1); i++) { const aim = () => q ? side(b, q, s) : u; if (b.s > s - 5) yield* walk(b, s - 7, u); const go = () => ({ ...b.to(Math.max(b.s + 2, s), aim()), spin: false }); yield* b.hop(s - 3.6, go); yield* b.until(i => i > 2 && (b.p.grounded || q && done()), go, 300, 'a landing'); }
}
const lit = b => { const q = b.level.crates.find(k => k.tnt && Math.abs(k.mesh.position.y - SECOND) < 1); return () => !q?.alive || q.fuse !== undefined; };
export function* ride(b, m) {
  yield* b.off(m.lip); yield* b.net(() => b.plan.world(m.net[0], 0), { held: b.held }); yield* b.down(() => b.plan.world(m.land, -2.4));
  yield* bowl(b, m.left); yield* b.go(m.lip2 - 4, 0); yield* b.off(m.lip2);
  yield* b.net(() => b.plan.world(m.net2[0], 0), { held: b.held }); yield* b.down(() => b.plan.world(m.land2, m.tnt[1]));
  yield* step(b, m.tnt, lit(b)); yield* b.go(m.slide + 2, -2);
  yield* b.go(m.pairs[2][0] + 3, -4.9); yield* b.go(m.end + 3, 0);
}
export function* boxes(b, m) {
  yield* b.off(m.lip); yield* b.net(() => b.plan.world(m.net[0], 0)); yield* b.down(() => b.plan.world(m.land, -2.6));
  yield* bowl(b, m.left); yield* b.go(m.left[0] + 3, m.left[1]); yield* walk(b, m.right[0] - 4.6, m.right[1]); yield* bowl(b, m.right); yield* b.go(m.lip2 - 3.2, m.right[1]); yield* b.off(m.lip2, 0);
  yield* b.net(() => b.plan.world(m.net2[0], 0), { held: true }); yield* b.down(() => b.plan.world(m.plank[0] + 3, m.plank[2]));
  yield* b.go(m.plank[1] - 2, m.plank[2]); yield* b.until(() => !b.p.grounded, () => b.to(m.plank[1] - 1, 0), 120, 'the side of the gangway'); yield* b.land(() => b.to(m.plank[1] - 1, 2));
  yield* walk(b, m.tnt[0] - 6, m.tnt[1]); yield* step(b, m.tnt, lit(b));
  const q = foe(b, ...m.iron); yield* walk(b, m.iron[0] - 2, .6); yield* walk(b, m.iron[0] - 6.5, m.iron[1]); yield* step(b, m.iron, () => !q.alive, q);
  let last = false; yield* b.until(() => b.s > m.iron[0] + 14 && b.p.grounded, () => { last ||= b.s > m.iron[0] + 11 && b.p.vVel > 0; return { ...b.to(b.s + 4, last ? -6 : m.iron[1]), spin: false }; }, 300, 'the end of the bouncing');
  yield* b.go(m.pairs[0][0] + 2, -5.4); yield* b.go(m.pairs[1][0] + 2, 5.6); yield* b.go(m.pairs[2][0] + 2, -5.6); yield* b.go(m.end + 3, 0);
}
