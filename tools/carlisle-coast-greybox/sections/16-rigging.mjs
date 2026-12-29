// 16 · RIGGING SLINGSHOT. One breath: thrown up, on to a cable out of the fall with Grind held, down it over three boxes on the beat, off its end
// on to a net that travels across the way, and up to the crow's nest. The cable is the high road. Under it hang two long nets, the low road: whoever
// never presses Grind, or loses his balance, goes on along those and comes to the same travelling net, a throw later and without the cable's boxes.
import { Body, C, rad, range } from '../course.mjs';
import { level, next, slideAt, start } from '../path.mjs';

export const id = 'rigging';
const NET = 'Slung net';
export function build(c) {
  const a = start(id), top = level(id), high = 42, slide = slideAt(id), end = next(id), out = level('crown');
  const m = c.section(id, 'Rigging slingshot', a, { lip: a + 15, first: a + 21, cable: [a + 29, a + 66], sling: a + 74.5, slung: 24.5, reach: 11, nest: a + 89.5, lip2: a + 106, last: a + 112, land: a + 121, slide, end, out });
  c.deck('Rigging quay', a, m.lip, 14, top, { color: C.rest }); c.check(a + 5, top, 'Rigging slingshot'); c.lip(m.lip, 14, top);
  c.net('First net', m.first, top - 1.7, { wide: 12, long: 12, bounce: 40 }); c.arc(m.lip + 1.5, top - 1.7, 0, a + 32, 0, 40);

  // The high road. It hangs low enough to be seen, boxes and all, from the quay. He crosses its height 32 m on, falling thirteen metres from the top of the throw; it begins
  // three metres before that, so that a short throw meets it too. It falls 1.1 m in 37: enough to take him from a run to 13 m/s, so the boxes stand a little further apart each time.
  // (It hangs .8 m to the right of the middle: Grind takes him from 1.8 m, but whoever only holds forward shall fall past it. Dead on it, without Grind, he lands
  // on it on foot, totters for two seconds and tumbles off.)
  m.u = .8; m.y = s => 35 - 1.1 * (s - m.cable[0]) / (m.cable[1] - m.cable[0]);
  c.goldCable('Rigging cable', m.cable.map(s => [s, m.u, m.y(s)])); for (const s of m.cable) c.lane.push([s, m.y(s)]);
  for (const s of [44.8, 50.3, 55.8]) c.box(a + s, m.u, m.y(a + s), 'wood', 'On the cable'); // (a second to find his balance first; and nothing between 35 and 43, where the board comes down, and a held throw)
  for (const [q, l] of [[-4.6, .3], [-3.1, .3], [-1.6, 1.1]]) c.sleeve('Jump here', [q, q + l].map(d => [m.cable[1] + d, m.u, m.y(m.cable[1] + d)]), { r: .24, colour: C.red });
  c.box(a + 62.4, m.u, m.y(a + 62.4) + 3.2, 'wood', 'Over the cable\'s end');
  posts(c, m);

  // The low road, end to end under the cable, and far enough on to catch whoever falls off it at speed. Nobody who is thrown from it touches the boxes above: a bounce of
  // 39 rises 23 m.
  for (const [i, from, to, bounce] of [[1, 29, 45, 39], [2, 45, 67.6, 54]]) { c.net(`Low net ${i}`, a + (from + to) / 2, 8, { wide: 12, long: to - from, bounce }); c.lane.pop(); }
  m.low = [a + 36.5, a + 53];

  // The net that travels: it swings further out than half its width, eight seconds there and back. He sees it for the whole ride. Off the cable's end he flies straight on and
  // nothing steers him: that is right for two thirds of its round. When it is out at the side he has to leap with the stick held to that side, which carries him four metres over.
  const across = Math.round(c.plan.at(a).h / 90) % 2 ? 'z' : 'x';
  c.net(NET, m.sling, m.slung, { wide: 10, long: 12, bounce: 50, axis: across, amp: 5.5, speed: .785 });
  c.deck("Crow's nest", m.nest, m.lip2, 14, high); c.pile(a + 102.5, 0, high, 2, "Crow's nest"); c.lip(m.lip2, 14, high);
  c.net('Last net', m.last, high - 1.7, { wide: 12, long: 12, bounce: 39 }); c.arc(m.lip2 + 2, high - 1.7, 0, m.land + 5, 0, 39);
  c.deck('Rigging landing', m.land, slide, 14, 36);
  // Beside the last fall, where the board comes down (it flies five metres further than a runner): three boxes for a lean and a Spin.
  m.column = { s: a + 130, u: -3.8, y: 45 }; c.stack(m.column.s, m.column.u, m.column.y, 3, 'Column over the landing');

  // Slide or rail. The rail lies a hand's breadth over the ice, so nobody can run into it; Grind catches it from two metres away.
  const lean = c.lean(slide, end), y = m.ice = c.slick('Rigging slide', slide, end, { from: 36, to: out, wide: 13 });
  m.rail = [slide + 18, slide + 58, -2.8]; const on = s => y(s) - Math.tan(rad(lean(s))) * m.rail[2] + .25;
  c.goldCable('Rail down the ice', range(m.rail[0], m.rail[1], 2).map(s => [s, m.rail[2], on(s)]));
  for (const t of [26, 33, 40]) c.box(slide + t, m.rail[2], on(slide + t), 'wood', 'On the rail');
  c.fruitLine(range(17, 59, 6).map(t => { const s = slide + t, u = -.6 + 3.4 * Math.min(1, (t - 11) / 24); return [s, u, y(s) - Math.tan(rad(lean(s))) * u]; }), 'The ice beside the rail');
  c.row(slide + 11, -.6, y(slide + 11), 2, { nm: 'Before the rail' }); c.row(slide + 62, 2.8, y(slide + 62), 2, { nm: 'After the rail' });
}
/** What holds the cable up: a mast at each end, out at the right where nobody flies and clear of what he sees of the travelling net, and a boom from it to the gold knob the cable is made fast to. */
function posts(c, m) {
  const b = new Body('Masts and booms', { group: c.group }), yaw = c.yaw(m.lip);
  m.cable.forEach((s, i) => { const far = i ? 13.4 : 7.6, at = s + (i ? .45 : -.45), h = m.y(s) - .3, [x, , z] = c.p(at, far), [p, , q] = c.p(at, (far + m.u) / 2), [k, , l] = c.p(at, m.u);
    b.drum([x, -6, z], .85, .4, h + 8, 8, C.rock2); b.box([p, h, q], [far - m.u, .35, .35], yaw, C.rock); b.drum([k, h - .1, l], .5, .5, .55, 8, C.gold); });
  // The way of the travelling net: two teal beams under it, as far to either side as it goes, so that he sees where it will turn round.
  for (const d of [-4.4, 4.4]) { const [x, , z] = c.p(m.sling + d, 0); b.box([x, m.slung - 3.6, z], [2 * m.reach, .45, .45], yaw, C.machine);
    for (const e of [-1, 1]) { const [p, , q] = c.p(m.sling + d, e * m.reach); b.drum([p, -6, q], .7, .45, m.slung + 3.4, 8, C.machine2); } }
  c.put(b.emit({ castShadow: false, scenerySolid: false, edgeGrinding: false }));
}
/** On along the low road: from net to net, up on his feet again and a jump if he came down on one lying, until the net at `last()` throws him. */
export function* under(b, stops, last, from = 20, deck = false) {
  let thrown = b.p.trampolineLaunchId;
  for (let i = 0; i < 1500; i++) {
    if (deck && b.p.grounded && b.p.pos.y > from) return;
    if (b.p.trampolineLaunchId !== thrown) { thrown = b.p.trampolineLaunchId; if (b.p.pos.y > from) return; }
    const down = b.p.grounded, s = down ? stops.reduce((p, q) => Math.abs(q - b.s) < Math.abs(p - b.s) ? q : p) : stops.find(q => q > b.s + 5), [x, z] = s ? b.plan.world(s, 0) : last(), w = b.toward(x, z, { full: .9 }); // (down on a net: a jump towards its middle)
    yield b.p.surfaceName === 'skinny rail' ? { y: 1 } : down ? { ...w, jump: i % 30 < 5 } : w; // (on the cable without Grind he totters, and falls)
  }
  throw Error(`the low road never ended: ${b.at()}`);
}
/** The stick towards a place. On the board (everybody leaves a cable on it) he keeps it forward and only leans: a pull back and then forward is a Manual, and a fall. */
export const ahead = (b, s, u = 0) => { const [x, z] = b.plan.world(s, u), w = b.toward(x, z, { full: .9 }); return b.p.freeSkate ? { x: Math.max(-.7, Math.min(.7, w.x)), y: 1 } : w; };
/** Down on to a net and thrown, or down on to a deck, on foot or on the board. */
export function* thrown(b, s, u = 0, { spinAt } = {}) { const n = b.p.trampolineLaunchId, o = b.miss(.8), q = b.miss(.8); let k = -1;
  yield* b.until(() => b.p.trampolineLaunchId !== n, i => { if (k < 0 && b.p.vVel < 0 && b.p.pos.y < spinAt) k = i; return { ...ahead(b, s + o, u + q), jump: b.held, ...(k >= 0 ? { spin: i < k + 4 } : {}) }; }, 420, 'the net'); b.record(b.plan.world(s, u)); }
export function* landed(b, s, u = 0, { spinAt } = {}) { const o = b.miss(.8), q = b.miss(.8); let k = -1;
  yield* b.until(i => i > 2 && b.p.grounded, i => { if (k < 0 && b.p.vVel < 0 && b.p.pos.y < spinAt) k = i; return { ...ahead(b, s + o, u + q), jump: b.held && b.p.vVel > 0, ...(k >= 0 ? { spin: i < k + 4 } : {}) }; }, 420, 'the floor'); b.record(b.plan.world(s, u)); }

export function* ride(b, m) { yield* figure(b, m); yield* b.go(m.slide + 12, -.6); yield* b.go(m.end + 3, 2.4); }
function* figure(b, m, all) {
  const sling = () => b.spot(b.mover(NET, b.plan.world(m.sling, 0)));
  yield* b.off(m.lip); yield* thrown(b, m.first);
  if (yield* b.rail(() => b.plan.world(Math.max(m.cable[0] + 5, b.s + 5), m.u), { after: .5 })) {
    yield* b.balance(() => b.s < m.cable[1] - 6.5, { spin: false }); // from here he looks where the net will be when he comes down: a second from now
    const w = b.mover(NET, b.plan.world(m.sling, 0)), f = b.level.laneDirAt(b.p.pos.x, b.p.pos.y, b.p.pos.z), [x, z] = b.spot(w, 0, 0, .9), off = -(x - b.p.pos.x) * f.z + (z - b.p.pos.z) * f.x + b.miss(1.6), lean = Math.abs(off) > 2.6 && b.miss(1) < .43 ? Math.sign(off) : 0;
    // (One ordinary hand in three does not look on his first ride, and simply runs off.)
    if (all || lean) { for (let i = 0; i < 8 + b.late; i++) yield { x: lean, grind: true, jump: i < 4, spin: !!all && i > 3 && i < 8 }; }
    else yield* b.balance(() => true, { spin: false });
    const n = b.p.trampolineLaunchId; yield* b.until(() => b.p.trampolineLaunchId !== n || b.p.grounded, { x: lean, y: lean ? .4 : 1, jump: b.held }); // (nothing steers him now)
    b.record(sling()); if (b.p.pos.y < 20) yield* under(b, m.low, sling);
  } else yield* under(b, m.low, sling);
  yield* landed(b, m.nest + 6);
  if (b.s > m.lip2) return; // (Jump held on the travelling net carries him over the crow's nest on to the last one, and on from there)
  yield* b.off(m.lip2); yield* thrown(b, m.last); yield* landed(b, m.land + 7, all ? m.column.u + 1 : 0, all ? { spinAt: m.column.y + 11 } : {});
}
export function* boxes(b, m) {
  yield* figure(b, m, true);
  yield* b.go(m.slide + 12, -.6);
  yield* b.until(() => b.p.state === 'grind' || b.s > m.rail[0] + 12, () => ({ ...b.to(b.s + 8, m.rail[2]), grind: true }), 200); yield* b.balance(() => b.s < m.slide + 41); yield* b.jump({ x: 1, grind: true });
  yield* b.go(m.end + 3, 2.4);
}
