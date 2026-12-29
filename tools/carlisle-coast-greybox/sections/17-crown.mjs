// 17 · BROKEN CROWN. Up on two great throws, and round what is left of a ring of towers on two cables with a net hung between them. The first cable is section 16
// again, higher and in a bend. The second has a green box on it: he sees it from the moment he is on the cable, there is nothing else to do, and he hops it (Jump,
// and Grind again before he is down). It ends straight ahead over a wide still deck. Under both cables hang long nets, and they lead on as well.
import { Body, C, range, shade, smooth } from '../course.mjs';
import { level, next, slideAt, start } from '../path.mjs';
import { hash } from '../../ripcord-river-greybox/kit.mjs';
import { ahead, landed, thrown, under } from './16-rigging.mjs';

export const id = 'crown';
export function build(c) {
  const a = start(id), top = level(id), slide = slideAt(id), end = next(id), out = level('home');
  const m = c.section(id, 'Broken crown', a, { lip: a + 15, one: a + 21, two: a + 43.5, first: [a + 55.5, a + 87], hang: a + 96, second: [a + 110, a + 150], nitro: a + 134, land: a + 152, slide, end });
  c.deck('Crown quay', a, m.lip, 14, top, { color: C.rest }); c.check(a + 5, top, 'Broken crown'); c.lip(m.lip, 14, top);

  // Two throws, fifteen metres higher each time. The higher the smaller: the second is a metre narrower than any before it. It is long, because the
  // board comes down on it ten metres further on than a runner does.
  c.net('First net', m.one, top - 1.7, { wide: 11, long: 12, bounce: 56 }); c.arc(m.lip + 1.5, top - 1.7, 0, a + 39.2, 0, 56);
  c.net('Second net', m.two, 34, { wide: 9.6, long: 16, bounce: 48 }); c.arc(a + 39.2, 34, 0, a + 57.5, -1, 48);
  m.column = c.column({ from: [m.lip + 1.5, top - 1.7, 0], to: [a + 39.2, 34, 0], bounce: 56 }, 1, { count: 4 });

  // The first cable swings out to the left, round the keep, and is straight again where it ends: he flies on the way it points. It begins four metres beyond the place where the
  // board goes up through its height: a cable met from below knocks a rider out (a runner goes past it).
  m.u1 = s => -.8 - 4.4 * smooth((s - m.first[0]) / (m.first[1] - m.first[0])); m.y1 = s => 50 - (s - m.first[0]) / 38;
  c.goldCable('First crown cable', range(...m.first, 2.5).map(s => [s, m.u1(s), m.y1(s)])); for (const s of m.first) c.lane.push([s, m.y1(s)]);
  for (const s of [63.3, 75.4, 81.2]) c.box(a + s, m.u1(a + s), m.y1(a + s), 'wood', 'On the first cable');
  m.beside = [a + 78.3, a + 84]; for (const s of m.beside) c.box(s, m.u1(s) + 1.75, m.y1(s) + .2, 'wood', 'Beside the first cable'); // (a Spin's reach to the right, between the beats: his body goes past them. Nothing hangs about 70, on the cable or beside it: that is where the board comes down)
  for (const [i, from, to, bounce] of [[1, 53, 69.6, 39], [2, 69.6, 89, 46.5]]) { c.net(`Net under the first cable ${i}`, a + (from + to) / 2, 23, { u: -2.6, wide: 12, long: to - from, bounce }); c.lane.pop(); }
  m.low1 = [a + 62, a + 78.5];

  c.net('Hanging net', m.hang, 39, { u: -4.8, wide: 10, long: 12, bounce: 39 });

  // The second comes back to the middle in its first half. The green box hangs with its foot .7 m under the cable: a tap let go 2.3 to 4.7 m before its middle clears it, and a held hop from 6.3.
  m.u2 = s => -5.6 + 5.6 * smooth((s - m.second[0]) / 19); m.y2 = s => 48 - (s - m.second[0]) / 40;
  c.goldCable('Second crown cable', range(...m.second, 2.5).map(s => [s, m.u2(s), m.y2(s)])); for (const s of m.second) c.lane.push([s, m.y2(s)]);
  for (const s of [122, 141.5, 147]) c.box(a + s, m.u2(a + s), m.y2(a + s), 'wood', 'On the second cable');
  c.box(m.nitro, 0, m.y2(m.nitro) - .7, 'nitro', 'Green box on the cable'); c.fruitLine([-3.4, -1.7, 0, 1.7, 3.4].map(d => [m.nitro + d, 0, m.y2(m.nitro) + 1.2 - d * d * .12]), 'Over the green box');
  for (const [q, l] of [[-5.2, .3], [-4.2, .3], [-3.2, .8]]) c.sleeve('Jump here', [q, q + l].map(d => [m.nitro + d, 0, m.y2(m.nitro + d)]), { r: .24, colour: C.red });
  c.box(m.nitro + .4, 0, m.y2(m.nitro) + 4.3, 'wood', 'High over the green box'); // (for Jump held down before the hop: 2.3 m high instead of 1.2)
  for (const [i, from, to, bounce, u, wide] of [[3, 106, 124.4, 39, -2.6, 13], [4, 124.4, 147, 53, 0, 15]]) { c.net(`Net under the second cable ${i}`, a + (from + to) / 2, 21, { u, wide, long: to - from, bounce }); c.lane.pop(); }
  m.low2 = [a + 116.5, a + 133];

  c.deck('Crown terrace', m.land, slide, 15, 36);
  c.stack(a + 167.6, 3.2, 36, 2, 'Terrace corner');
  const y = c.slick('Crown slide', slide, end, { from: 36, to: out, wide: 13 });
  c.fruitLine(range(8, 50, 6).map(t => [slide + t, 0, y(slide + t)])); c.pile(end - 5, -1, y(end - 5), 3, 'At the foot of the slide');
}
/** The crown: a ring of towers out of the sea, every one broken off at another height, with a stump of wall round its top. Nothing here is ever touched. */
export function scenery(c) {
  const a = start(id), m = c.marks[id];
  for (const [s, u, r, h] of [[57, 16.5, 4.2, 57], [70, -19, 4.6, 46], [88, 10.5, 5.6, 53], [100, -21, 4.2, 60], [121, 14.5, 4.8, 50], [139, -15.5, 4.4, 55], [152, 17, 4, 43]]) {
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
export function* ride(b, m) { yield* figure(b, m); yield* b.go(m.end + 3, -1); }
/** Along a cable: up on to it, and off its end; or on along the nets under it, if he is not on it any more. */
function* cable(b, m, k, u, low, goal, hop, beside = []) {
  if (yield* b.rail(() => b.plan.world(Math.max(m[k][0] + 5, b.s + 5), u(Math.max(m[k][0] + 5, b.s + 5))), { after: .5 })) {
    if (hop) yield* hop;
    for (const w of b.balance(() => true, { spin: false })) yield beside.some(q => b.s > q - 2.8 && b.s < q - 2) ? { ...w, spin: true } : w;
    if (goal.deck) { yield* b.until(() => b.p.grounded, { y: 1 }, 300, 'the terrace'); if (b.p.pos.y > goal.y - 2) return; }
    else { const n = b.p.trampolineLaunchId; yield* b.until(() => b.p.trampolineLaunchId !== n || b.p.grounded, { y: 1, jump: b.held }); b.record(b.plan.world(goal.s, goal.u)); if (b.p.pos.y > goal.y - 2) return; }
  }
  yield* under(b, low, () => b.plan.world(goal.s, goal.u), goal.y - 2, goal.deck);
}
function* figure(b, m, all) {
  yield* b.off(m.lip); yield* thrown(b, m.one); yield* thrown(b, all ? m.column.s + 2.2 : b.p.freeSkate ? m.two + 5 : m.two - 4, all ? m.column.u - 1.2 : 0, all ? { spinAt: m.column.y + 11 } : {});
  yield* cable(b, m, 'first', m.u1, m.low1, { s: m.hang, u: -4.6, y: 39 }, undefined, all ? m.beside : []);
  yield* cable(b, m, 'second', m.u2, m.low2, { s: m.land + 6, u: 0, y: 36, deck: true }, over(b, m, all));
}
/** Over the green box: let go of Jump four metres before it (held for half a second first, he goes twice as high), and Grind again before he is down. The stick has to be in the
 * middle as he lets go: held aside it sends him off to that side, and down to the net. */
function* over(b, m, high) {
  const press = high ? 32 : 4, before = 3.8 + (b.hand?.late ?? 0) * .2 + b.miss(1.6); // (from behind, how far off it is is hard to judge: a metre and a half out, an eighth of a second)
  yield* b.balance(() => b.s < m.nitro - before - (press + 1) * .2, { spin: false }); if (b.p.state !== 'grind') return;
  for (let i = 0; i < press + b.late; i++) { const lean = b.p.balance + b.p.balanceVel * .12; yield { x: i > press - 12 || Math.abs(lean) < .05 ? 0 : -Math.sign(lean), grind: i < 2, jump: i < press, spin: false }; }
  yield* b.until(i => i > 6 && b.p.state === 'grind' || b.p.grounded || b.p.isBailing, i => ({ grind: i > 5, spin: false }), 90);
}
export function* boxes(b, m) { yield* figure(b, m, true); yield* b.go(m.slide - 2, 2.9); yield* b.go(m.end + 3, -1); }
