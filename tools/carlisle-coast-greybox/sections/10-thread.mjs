// 10 · CROSS-THREAD SPRINGS. Four nets shuttle across the way like a loom, and they keep time with his throws: a throw takes
// two seconds, there and back takes a net four, and each is half a turn behind the one before it. So wherever the first of them
// is when he comes down on it, the next will be in the same place of its travel when he comes down on that one. Straight on
// always meets it, and a loom that he has found on the right stays on the right: that is what the two columns pay for. Then the ridge: four and a half metres of ice that wind down through a
// bend, and no kerb.
import { Body, C, clamp, lerp, rad, smooth } from '../course.mjs';
import { bounceFor, RUN } from '../flight.mjs';
import { level, next, slideAt, start } from '../path.mjs';

export const id = 'thread';
const AMP = 4, WIDE = [11, 10.6, 10, 9.2, 8.6], BEAT = 2, PITCH = 17.3; // two seconds at a run are 18 m: a little more than he needs, for whoever loses some of it by steering after the nets. A net goes 6.3 m/s at the most.
// Each net is smaller than the last, and even the last still reaches just over the middle at the very end of its way: who only holds forward is never let down, but it looks closer every time.
export function build(c) {
  const a = start(id), top = level(id), high = 40, lip = a + 16, first = lip + 5.6, land = first + PITCH * WIDE.length;
  const m = c.section(id, 'Cross-thread springs', a, { lip, first, land, slide: slideAt(id), end: next(id), out: level('weights') });
  c.deck('Loom quay', a, lip, 14, top, { color: C.rest }); c.check(a + 5, top, 'Cross-thread springs'); c.lip(lip, 14, top);
  c.lookUp('Look up at the loom', a - 3, a + 12, top, { tilt: -7, far: 11, over: 6 }); // (the nets go up over his head, and so do the two columns on their right)
  // The way into the harbour bonus, on a pier of its own beside the quay.
  c.deck('Bonus pier', a + 6.5, a + 13.5, 7, top, { u: -10.5, color: C.deck2 });
  c.part('bonusplatform', 'Springtide Skippers · harbour bonus', a + 10, -11, top, { to: c.p(a + 10, -4.5, top + .12) });
  // Each net is half a turn behind the one before it, and a throw takes half a turn.
  const axis = ((Math.round(c.plan.at(a).h / 90) % 4) + 4) % 2 ? 'z' : 'x', rise = [20.3, 24.5, 28.6, 32.6, 36.4, high];
  const stops = rise.slice(0, -1).map((y, i) => [first + i * PITCH, y, 0, i ? { axis, amp: AMP, speed: Math.PI / BEAT, wide: WIDE[i], long: WIDE[i], phase: -Math.PI * i, bounce: bounceFor(BEAT * RUN, rise[i + 1] - y) } : {}]);
  const f = c.nets('Loom', stops, { last: [land, high] }); m.nets = stops;
  // The columns stand farther out than a net's middle ever comes: whoever follows the nets does not meet them, and whoever wants them has to come when the net under them is on that side.
  // Both are on the right. The first is good for more than half of all throws and the second, farther out, for less than half; but as the loom keeps time, whoever has found the first net well to the
  // right finds all of them there. He can choose that on the quay, or let the first net, which stands still, throw him straight up once more: that is half a turn, and the loom has changed sides.
  m.easy = c.column(f[1], 1, { out: 5.7, nm: 'Column by the second net' }); m.hard = c.column(f[3], 1, { out: 6.8, nm: 'Column by the fourth net' });
  c.deck('Loom landing', land - 5, m.slide, 14, high); c.pile(land + 5, 0, high, 2, 'Landing parcels');
  // The ridge: four and a half metres of ice and no kerb. The bank carries him round the bend, but the ridge itself winds two metres and a half to the right of it and then to the left, so he has to go with it.
  // The boxes stand on its very middle, for a Spin, and show how it winds. Two more stand on the rims: they cost nothing but the nerve to lean out where there is nothing to lean on.
  const ends = s => Math.max(clamp(1 - (s - m.slide) / 12, 0, 1), clamp(1 - (m.end - s) / 12, 0, 1)), wide = s => 4.5 + 7.5 * ends(s), wind = s => { const t = clamp((s - m.slide - 6) / 68, 0, 1); return 3.2 * Math.sin(2 * Math.PI * t) * Math.sin(Math.PI * t); };
  const y = c.slick('The ridge', m.slide, m.end, { from: high, to: m.out, wide, u: wind, kerbs: false }), bank = c.lean(m.slide, m.end), on = (s, u = 0) => y(s) - Math.tan(rad(bank(s))) * u; m.wind = wind; // (`on`: the ice a little to the side of the middle, which the bank lifts or lowers)
  m.stacks = [22, 40, 63].map(s => m.slide + s); m.rims = [[m.slide + 31, 1.6], [m.slide + 54, -1.6]];
  for (const s of m.stacks) c.stack(s, wind(s), y(s), 2, 'On the ridge'); for (const [s, u] of m.rims) c.box(s, wind(s) + u, on(s, u), 'wood', 'On the rim');
  c.fruitLine([8, 12, 16, 26, 31, 36, 44, 49, 54, 59, 67, 72].map(s => [m.slide + s, wind(m.slide + s), y(m.slide + s)]));
  // Two ledges five and a half metres under it, so far down that the ridge stands free, where he goes over who does not steer: on the outside all the way, on the inside from where the ridge winds to the
  // left. They are stone, so he is only half as fast there; over the last stretch they run level and bring him out on the same deck.
  const low = s => y(s) - 5.5 * smooth((m.end - s) / 34) - .06;
  for (const [nm, e, from] of [['Outer ledge', -1, 10], ['Inner ledge', 1, 40]]) { const near = s => wind(s) + e * (wide(s) / 2 + .1), far = s => lerp(near(s) + e * 4.2, e * 7, clamp((s - m.end + 18) / 18, 0, 1));
    c.ribbon(nm, m.slide + from, m.end, { wide: s => Math.abs(far(s) - near(s)), u: s => (far(s) + near(s)) / 2, y: low, color: C.deck2, thick: 1.2, edges: false }); }
}
/** What the nets run on: two beams across the way under each, a stop at either end and a pair of posts in the sea. It tells how far a net goes before he has seen it go there. */
export function scenery(c) {
  const m = c.marks[id];
  for (const [i, [s, top]] of m.nets.entries()) { if (!i) continue; const b = new Body(`Loom · track ${i}`, { group: c.group }), yaw = -c.plan.at(s).h, y = top - 3.1, end = AMP + WIDE[i] / 2 + 1.1;
    for (const e of [-1, 1]) { const at = (u, h) => { const [x, z] = c.plan.world(s + e * 3.6, u); return [x, h, z]; }; b.box(at(0, y), [end * 2, .5, .6], yaw, C.machine2);
      for (const f of [-1, 1]) { b.box(at(f * end, y + .5), [.7, 1.6, 1], yaw, C.trim); b.box(at(f * (end - 1.2), (y - 6) / 2), [.8, y + 6, .8], yaw, C.rock2); } }
    c.put(b.emit({ castShadow: false, scenerySolid: false, edgeGrinding: false })); }
}
/** The net that travels about that station. */
const shuttle = (b, s) => { const [x, z] = b.plan.world(s, 0), q = b.level.movers.find(k => Math.hypot(k.base.x - x, k.base.z - z) < 1); if (!q) throw Error(`No net at ${s}`); return q; };
/** Over the loom. He steers for the first net, because he sees it go; after that he either goes after each of them (`follow`) or simply holds forward from wherever he came down, and both are right. */
function* loom(b, m, follow) {
  const held = b.held; yield* b.off(m.lip); yield* b.net(() => b.plan.world(m.first, 0), { held }); let u;
  for (const [i, [s]] of m.nets.slice(1).entries()) { const w = shuttle(b, s); yield* b.net(() => follow || held || b.board || !i ? b.spot(w, 0, 0, .1) : b.plan.world(b.s + 9, u), { held }); u ??= b.u; }
}
export function* ride(b, m) {
  yield* loom(b, m, b.hand?.keys);
  yield* b.down(() => b.plan.world(m.land + 1.5, 0));
  yield* b.go(m.slide - 1, 0); yield* b.go(m.end + 3, m.wind);
}
/** He leaves the quay when the first net will be well to the right as he comes down on it: then the second is under its column and so is the fourth. */
export function* boxes(b, m) {
  const w = shuttle(b, m.nets[1][0]), [x0, z0] = b.plan.world(m.nets[1][0], 0), [x1, z1] = b.plan.world(m.nets[1][0], 1), across = Math.abs(z1 - z0) > .5 ? z1 - z0 : x1 - x0, side = t => across * w.amp * Math.sin((b.level.time + t) * w.speed + w.phase); // (metres to the right, `t` seconds from now)
  const here = () => b.to(m.lip - 4.5, 0); yield* b.go(m.lip - 6, 0); yield* b.hold(here, 30); yield* b.until(() => side(3.4) > 2, here, 260, 'the loom'); yield* b.off(m.lip); yield* b.net(() => b.plan.world(m.first, 0));
  for (const [i, [s]] of m.nets.slice(1).entries()) { const q = shuttle(b, s), k = i === 1 ? m.easy : i === 3 ? m.hard : null, e = k && Math.sign(k.u);
    yield* b.net(() => k ? b.p.pos.y < k.y - .5 && b.p.vVel < 0 ? b.spot(q, 0, 0, .1) : b.plan.world(k.s + .4, k.u - e * 1.25) : b.plan.world(b.s + 9, 0), { spinAt: k ? k.y + 11 : undefined }); }
  yield* b.down(() => b.plan.world(m.land + 1.5, 0));
  for (const [s, u] of m.rims) { yield* b.go(s - 8, m.wind); yield* b.go(s + .5, q => m.wind(q) + u * (u < 0 ? 1.7 : 1.1), { ahead: 6, spin: q => q.s > s - 3.4 && q.s < s - 2 }); } yield* b.go(m.end + 3, m.wind);
}
