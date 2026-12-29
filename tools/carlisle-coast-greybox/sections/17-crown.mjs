// 17 · BROKEN CROWN. Up on two great throws, and round what is left of a ring of towers on two cables with a net hung between them. Each cable has something standing on it that has to
// be hopped (Jump, and Grind again before he is down), in the same place under the same arc of fruit, behind the same red bars. On the first it is a steel box: whoever runs into it or does
// not press Grind again falls into the nets below, and knows. On the second it is a green one. Over that hangs a life, for a hop with Jump held down first: the boldest thing on this coast.
// Long nets hang under both cables, and they lead on as well.
import { Body, BOX, C, range, shade, smooth } from '../course.mjs';
import { level, next, slideAt, start } from '../path.mjs';
import { hash } from '../../ripcord-river-greybox/kit.mjs';
import { ahead, thrown, under } from './16-rigging.mjs';

export const id = 'crown';
export function build(c) { // (its checkpoint stands to the right of the middle: that is where the bend before it carries whoever comes from the rail at thirty metres a second)
  const a = start(id), top = level(id), slide = slideAt(id), end = next(id), out = level('home');
  const m = c.section(id, 'Broken crown', a, { lip: a + 15, one: a + 21, two: a + 43.5, first: [a + 55.5, a + 93], steel: a + 84.5, hang: a + 102, second: [a + 116, a + 156], nitro: a + 140, land: a + 158, slide, end });
  c.deck('Crown quay', a, m.lip, 14, top, { color: C.rest }); c.check(a + 9, top, 'Broken crown', { p: c.p(a + 9, 1.7, top) }); c.lip(m.lip, 14, top);

  // All of it hangs over his head: until he is half way down the deck the camera looks up into the ring of towers, at the second net and at the cables.
  c.part('camnode', 'Look up into the crown', a + 4.5, 0, top + 1, { cameraView: true, cameraPresentationOnly: true, cameraKeepDistance: true, cameraFollowCourse: true, s: [34, 30, 19], yaw: c.yaw(a + 5), radius: 6, cameraPosition: c.p(a - 6, 0, top + 2), cameraTarget: c.p(a + 6, 0, top + 5), cameraFollowDistance: 13, cameraFollowTargetHeight: 6.2 });

  // Two throws, fifteen metres higher each time. The higher the smaller: the second is a metre narrower than any before it. It is long, because the
  // board comes down on it ten metres further on than a runner does.
  c.net('First net', m.one, top - 1.7, { wide: 11, long: 12, bounce: 56 }); c.arc(m.lip + 1.5, top - 1.7, 0, a + 39.2, 0, 56);
  c.net('Second net', m.two, 34, { wide: 9.6, long: 16, bounce: 48 }); c.arc(a + 39.2, 34, 0, a + 57.5, -1, 48);
  m.column = c.column({ from: [m.lip + 1.5, top - 1.7, 0], to: [a + 39.2, 34, 0], bounce: 56 }, 1, { count: 3 });

  // The hop, twice: `s` is the middle of the box, whose foot hangs .7 m under the cable. A tap let go 1.5 to 5 m before that clears it, Jump held down first from 6.5 m on. Red bars where to let go, fruit where he flies.
  const hop = (s, u, y, kind, nm) => { c.box(s, u, y(s) - .7, kind, nm); c.fruitLine([-3.4, -1.7, 0, 1.7, 3.4].map(d => [s + d, u, y(s) + 1.2 - d * d * .12]), `Over the ${kind === 'nitro' ? 'green' : 'steel'} box`);
    for (const [q, l] of [[-5.2, .3], [-4.2, .3], [-3.2, .8]]) c.sleeve('Jump here', [q, q + l].map(d => [s + d, u, y(s + d)]), { r: .24, colour: C.red }); };

  // The first cable swings out to the left, round the keep, and has been straight again for seven metres where the steel box stands on it: he flies on the way it points. It begins four metres
  // beyond the place where the board goes up through its height: a cable met from below knocks a rider out (a runner goes past it).
  m.u1 = s => -.8 - 4.4 * smooth((s - m.first[0]) / 22); m.y1 = s => 50 - (s - m.first[0]) / 38;
  c.goldCable('First crown cable', range(...m.first, 2.5).map(s => [s, m.u1(s), m.y1(s)])); for (const s of m.first) c.lane.push([s, m.y1(s)]);
  for (const s of [63.3, 75.4, 90]) c.box(a + s, m.u1(a + s), m.y1(a + s), 'wood', 'On the first cable'); // (nothing about 70: that is where the board comes down)
  hop(m.steel, m.u1(m.steel), m.y1, 'metal', 'Steel box on the cable');
  // Under both cables five long nets lie edge to edge, right up to the terrace, and three metres to the left of the middle. The second one throws a runner up to the hanging net; the third lies right under that and is
  // a soft one, so that nobody who has got that far knocks his head on it: he hops on along it to the fourth. The last throws him up to the terrace, wherever on it he comes down.
  for (const [i, y, bounce] of [[0, 23, 39], [1, 23, 49], [2, 22.5, 28], [3, 22, 41], [4, 21.5, 53]]) c.net(`Net under the cables ${i + 1}`, a + 63.5 + i * 21, y, { u: -3, wide: 13, long: 21, bounce, low: true });
  m.low1 = Object.assign([a + 63.5, a + 83], { u: -3 }); m.low2 = Object.assign([a + 105.5, a + 126.5, a + 147.5], { u: -3 });

  c.net('Hanging net', m.hang, 39, { u: -4.8, wide: 10, long: 12, bounce: 39 });

  // The second comes back to the middle in its first half.
  m.u2 = s => -5.6 + 5.6 * smooth((s - m.second[0]) / 19); m.y2 = s => 48 - (s - m.second[0]) / 40;
  c.goldCable('Second crown cable', range(...m.second, 2.5).map(s => [s, m.u2(s), m.y2(s)])); for (const s of m.second) c.lane.push([s, m.y2(s)]);
  for (const s of [128, 147.5, 153]) c.box(a + s, m.u2(a + s), m.y2(a + s), 'wood', 'On the second cable');
  hop(m.nitro, 0, m.y2, 'nitro', 'Green box on the cable'); c.box(m.nitro, 0, m.y2(m.nitro) - .7 - BOX, 'metal', 'Foot of the green box'); // (steel under it: whoever is thrown up from the nets right below bumps his head on that, and not on the green one)
  c.box(m.nitro + .4, 0, m.y2(m.nitro) + 4.75, 'life', 'A life over the green box'); // (for Jump held down before the hop: 2.3 m high instead of 1.2)
  c.deck('Crown terrace', m.land, slide, 15, 36);
  // A breath: one line of fruit down the middle of the bend, two boxes on the inside for whoever leans, and three at the foot.
  const y = c.slick('Crown slide', slide, end, { from: 36, to: out, wide: 13 }), lean = c.lean(slide, end); m.inside = [slide + 27, 3.6];
  c.fruitLine(range(8, 46, 6).map(t => [slide + t, 0, y(slide + t)])); c.pack(...m.inside, y, { rows: [2], bank: lean, nm: 'Inside of the crown slide' }); c.pile(end - 5, -1, y(end - 5), 2, 'At the foot of the slide');
}
/** The crown: a ring of towers out of the sea, every one broken off at another height, with a stump of wall round its top. Nothing here is ever touched. */
export function scenery(c) {
  const a = start(id), m = c.marks[id];
  for (const [s, u, r, h] of [[57, 16.5, 4.2, 57], [70, -19, 4.6, 46], [90, 10.5, 5.6, 53], [106, -21, 4.2, 60], [127, 14.5, 4.8, 50], [145, -15.5, 4.4, 55], [158, 17, 4, 43]]) {
    const [x, , z] = c.p(a + s, u), b = new Body('Broken tower', { group: c.group }), n = 12, stone = shade(C.rock, .12 * hash(s, 'c')), at = (k, q, w = r) => { const t = (k + q) * 2 * Math.PI / n; return [x + Math.cos(t) * w, z + Math.sin(t) * w]; };
    b.drum([x, -5, z], r * 1.35, r * 1.12, 17, n, shade(stone, -.18)); b.drum([x, 12, z], r * 1.02, r, h - 17, n, stone); b.drum([x, h - 5, z], r * 1.14, r * 1.14, 1, n, C.rock2);
    for (let k = 0; k < n; k++) { const up = 1 + 5.5 * hash(s, Math.floor(k / 2 + hash(s, 't') * 3)) * (.7 + .3 * hash(s, k)); b.prism([at(k, 0), at(k, 1), at(k, 1, r - 1.1), at(k, 0, r - 1.1)], h - 4, h - 4 + up, shade(stone, .1 * (k % 2))); }
    c.put(b.emit({ castShadow: false, scenerySolid: false, edgeGrinding: false }));
  }
  const b = new Body('Cable stays', { group: c.group }), yaw = c.yaw(m.lip); // each end of a cable is made fast to a gold knob on a boom, and the boom to a mast at the side
  for (const [k, u, y, far] of [['first', m.u1, m.y1, 8], ['second', m.u2, m.y2, 8]]) m[k].forEach((s, i) => { const at = s + (i ? .45 : -.45), h = y(s) - .3, mast = k === 'first' && i || k === 'second' && !i ? -12.6 : far, [x, , z] = c.p(at, mast), [p, , q] = c.p(at, (mast + u(s)) / 2), [e, , f] = c.p(at, u(s));
    b.drum([x, -6, z], .85, .4, h + 8, 8, C.rock2); b.box([p, h, q], [Math.abs(mast - u(s)), .35, .35], yaw, C.rock); b.drum([e, h - .1, f], .5, .5, .55, 8, C.gold); });
  c.put(b.emit({ castShadow: false, scenerySolid: false, edgeGrinding: false }));
}
export function* ride(b, m) { yield* figure(b, m); yield* b.go(m.end + 3, 0); }
/** Along a cable: up on to it, over what stands on it, and off its end; or on along the nets under it, if he is not on it any more. */
function* cable(b, m, k, u, low, goal, at, high) {
  if (yield* b.rail(() => b.plan.world(Math.max(m[k][0] + 5, b.s + 5), u(Math.max(m[k][0] + 5, b.s + 5))), { after: .5 })) {
    yield* over(b, at, high); yield* b.balance(() => true, { spin: false });
    if (goal.deck) { yield* b.until(() => b.p.grounded, { y: 1 }, 300, 'the terrace'); if (b.p.pos.y > goal.y - 2) return; }
    else { const n = b.p.trampolineLaunchId; yield* b.until(() => b.p.trampolineLaunchId !== n || b.p.grounded, { y: 1, jump: b.held }); b.record(b.plan.world(goal.s, goal.u)); if (b.p.pos.y > goal.y - 2) return; }
  }
  yield* under(b, low, () => b.plan.world(goal.s, goal.u), goal.y - 2, goal.deck, goal.missed);
}
function* figure(b, m, all) {
  yield* b.off(m.lip); yield* thrown(b, m.one); yield* thrown(b, all ? m.column.s + 2.2 : b.p.freeSkate ? m.two + 5 : m.two - 4, all ? m.column.u - 1.2 : 0, all ? { spinAt: m.column.y + 11 } : {});
  const terrace = { s: m.land + 6, u: -3, y: 36, deck: true };
  yield* cable(b, m, 'first', m.u1, m.low1, { s: m.hang, u: -4.6, y: 39, missed: { from: m.hang - 9, then: () => under(b, m.low2, () => b.plan.world(terrace.s, terrace.u), terrace.y - 2, true) } }, m.steel);
  if (!(b.p.grounded && b.s > m.land)) yield* cable(b, m, 'second', m.u2, m.low2, terrace, m.nitro, all);
}
/** Over the box at `at`: let go of Jump four metres before it (held for half a second first, he goes twice as high), and Grind again before he is down. The stick has to be in the
 * middle as he lets go: held aside it sends him off to that side, and down to the net. */
function* over(b, at, high) {
  const press = high ? 32 : 4, before = 3.8 + (b.hand?.late ?? 0) * .2 + b.miss(1.6); // (from behind, how far off it is is hard to judge: a metre and a half out, an eighth of a second)
  yield* b.balance(() => b.s < at - before - (press + 1) * .2, { spin: false }); if (b.p.state !== 'grind') return;
  for (let i = 0; i < press + b.late; i++) { const lean = b.p.balance + b.p.balanceVel * .12; yield { x: i > press - 12 || Math.abs(lean) < .05 ? 0 : -Math.sign(lean), grind: i < 2, jump: i < press, spin: false }; }
  yield* b.until(i => i > 6 && b.p.state === 'grind' || b.p.grounded || b.p.isBailing, i => ({ grind: i > 5, spin: false }), 90);
}
export function* boxes(b, m) { yield* figure(b, m, true); yield* b.go(m.slide - 2, 1); yield* b.go(m.inside[0] + 1, 3.2); yield* b.go(m.end + 3, 0); }
