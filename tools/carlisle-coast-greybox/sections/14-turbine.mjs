// 14 · HELICAL TURBINE. The nets themselves go round, and they keep time with his throws.
// Four nets circle on cranks, once in four seconds; a throw from one to the next takes two, and each crank stands half a turn behind
// the one before it. So wherever on its circle a net throws him, the next one is in the same place of its own when he comes down:
// straight on always meets it, whatever the clock says. Only the first of them has to be aimed at, off a net that lies still. And
// where he comes down on the first is where he comes down on all of them: on the right there are boxes, on the left gulls. Whoever
// has understood the machine waits at the lip until the first net is nearest to him, and rides up the right side of it.
import { C, Solid, n2 } from '../course.mjs';
import { bounceFor, HELD } from '../flight.mjs';
import { level, next, slideAt, start } from '../path.mjs';

export const id = 'turbine';
const BEAT = 2, PITCH = 17.4, LAST = 22.4, RISE = 8, R = 4.5, NET = 8; // two seconds a throw are 18 m at a run; the odd half metre is what his steering costs him. Off the fourth he need not keep time any more: that throw is longer and higher than the others
export function build(c) {
  const a = start(id), top = level(id), slide = slideAt(id), end = next(id), out = level('pier'), m = c.section(id, 'Helical turbine', a, { lip: a + 18, slide, end });
  c.deck('Turbine quay', a, m.lip, 14, top, { color: C.rest }); c.check(a + 5, top, 'Helical turbine');
  c.lip(m.lip, 14, top); c.lookUp('Look up at the turbine', a - 3, a + 16, top, { tilt: -3 });
  // A run off the lip puts him 4 m short of the still net's middle; from there the first circle's far side is just within reach.
  const s0 = m.lip + 5.5, y0 = top - 1.7, w = Math.round(Math.PI / BEAT * 1000) / 1000; m.still = s0; // (three decimals is what the level file keeps: the cranks have to turn with the nets for ever)
  m.wheels = [0, 1, 2, 3].map(i => ({ nm: `Turbine · ${i + 1}`, s: s0 - 4 + 13.7 + i * PITCH, y: 26 + i * RISE }));
  c.net('Still net', s0, y0, { wide: 12, bounce: bounceFor(9 * BEAT, m.wheels[0].y - y0) });
  m.wheels.forEach((q, i) => { q.bounce = i < 3 ? bounceFor(9 * BEAT, RISE) : bounceFor(LAST + .4, RISE); });
  for (const [i, { nm, s, y, bounce }] of m.wheels.entries()) { c.net(nm, s, y, { wide: NET, long: NET, bounce, axis: 'y', orbit: [R, R], speed: w, phase: n2(-i * Math.PI * 100) / 100 }); crank(c, i, s, y, w); }
  const [, second, third, fourth] = m.wheels; m.top = fourth.y + RISE; m.land = fourth.s + LAST;
  // On the right of the third circle a column, 3 m beyond the line of whoever comes up that side, and by the fourth its echo; on the left of the second and the fourth a gull, as far out.
  m.column = { s: third.s - 2, u: R + 3, y: third.y + 8 }; c.stack(m.column.s, m.column.u, m.column.y, 4, 'Column by the third circle'); m.pair = fourth.y + 8; c.stack(fourth.s - 2, m.column.u, m.pair, 2, 'Pair by the fourth circle');
  for (const [k, q] of [second, fourth].entries()) c.foe('airlane', q.s - 2, -R - 3, q.y + 9, `Gull by the ${k ? 'fourth' : 'second'} circle`, { range: 0, speed: 0, aloft: true });
  // Fruit where a throw goes on that side, and only there.
  for (const [i, q] of m.wheels.entries()) c.arc(q.s, q.y, R, i < 3 ? q.s + PITCH : m.land, i < 3 ? R : 2, q.bounce);
  // Whoever misses one of the last two falls into this, and is thrown up over them once more. (It ends 6 m short of the head: that is how far he goes while he rises to its height, and from any further on he would only knock against the underside of the deck.)
  // Six long strips in dark frames: one great orange net with its ring would look like the thing to aim at, right behind the small ones.
  m.catch = 26; const from = third.s - 13, to = fourth.s + LAST - R - 2.6 - 6.2; for (let k = 0; k < 6; k++) c.put({ t: 'trampoline', nm: `Catch net · strip ${k + 1}`, p: c.p((from + to) / 2, (k - 2.5) * 4.4, m.catch), s: [4.4, 2.2, n2(to - from)], yaw: c.yaw(third.s), bounce: 58, amp: HELD, tex: 'solid', color: C.sea });
  c.deck('Turbine head', m.land - R - 2.6, slide, 16, m.top); c.pile(slide - 5, 0, m.top, 3, 'On the turbine head');
  const y = c.slick('Tail race', slide, end, { from: m.top, to: out }); m.y = y;
  for (const [u, k] of [[-3.4, 0], [-2.25, 0], [-2.25, 1], [-1.1, 0]]) c.box(slide + 25, u, y(slide + 25) + .35 + k * 1.152, 'wood', 'Across half of the ice'); // (foot at the height of the ice a metre before them; one Spin through the middle takes all four)
  c.fruitLine([6, 12, 18, 25, 32].map((d, i) => [slide + d, [0, 1.2, 2.6, 3, 2][i], y(slide + d)]));
}
/** What carries a net round: a post under the middle of its circle, and an arm on it with a weight at the other end. It lies under the net, out of the way of every flight, and nobody can stand on it. */
function crank(c, i, s, y, w) {
  const low = y - 3.6, q = new Solid(.8), turn = 90 + i * -180, [x, , z] = c.p(s); q.disc(0, 1.5, C.spin2, { n: 16, rise: .02 }); q.arm(turn, 1.2, R + 1.2, 1.5, C.spin); q.arm(turn + 180, 1.2, 3.4, 2.4, C.spin2);
  const { vertices, indices, colors } = q.data(); c.axle(`Crank ${i + 1} · post`, s, low, 1);
  c.put({ t: 'mesh', nm: `Crank ${i + 1}`, p: [x, n2(low - .4), z], vertices, indices, colors, tex: 'solid', color: '#ffffff', flatShading: true, solid: false, scenerySolid: false, castShadow: false, edgeGrinding: false, turning: { axis: [0, 1, 0], speed: Math.round(-w * 180 / Math.PI * 1000) / 1000 } });
}

const wheel = (b, w) => b.mover(w.nm, b.plan.world(w.s, 0));
/** From net to net, each where he sees it; ordinary hands go by where it was a quarter of a second ago, which on a thing that circles is a metre and a half behind it. When he has missed one and the catch net has thrown him, he makes for the last circle or for the head, whichever he can reach from there. */
function* climb(b, m, { right = false } = {}) {
  let i = 0; for (let n = 0; i < m.wheels.length && n < 12; n++) {
    const q = wheel(b, m.wheels[i]), seen = [], eye = () => { seen.push(b.spot(q)); return seen[Math.max(0, seen.length - (b.hand ? 16 : 1))]; }, hang = right && i > 1 ? [m.wheels[i].s - 2, m.column.u - 1.1, i > 2 ? m.pair : m.column.y] : null; // (over to the boxes, a Spin on the way down, and back to the net)
    let still = 0; for (const want of b.net(() => hang && b.p.pos.y > hang[2] ? b.plan.world(hang[0], hang[1]) : eye(), { held: b.held, spinAt: hang ? hang[2] + 6.5 : undefined })) {
      if (b.p.grounded && ++still > 15) { still = 0; yield* b.jump({}); } yield want; // (caught by its edge and up on to it, he stands: a jump, and it throws him after all)
    }
    if (b.p.pos.y > m.wheels[i].y - 3) i++; else if (b.p.pos.y > m.catch - 3) i = b.s > m.wheels[3].s - 3 ? 4 : 3;
  }
  yield* b.down(() => b.plan.world(m.land + 1, 0), { held: b.held });
}
/** Down the ice, through the row with one Spin. */
function* tail(b, m) { yield* b.go(m.slide + 2, 0); yield* b.go(m.end + 3, s => s < m.slide + 38 ? -2.5 : 0); }
export function* ride(b, m) {
  yield* b.off(m.lip); yield* b.net(() => b.plan.world(m.still, 0), { held: b.held });
  yield* climb(b, m);
  yield* tail(b, m);
}
/** He stops well short of the lip, where he sees the whole machine, and goes when the first net is nearest: then it is on the right when he comes down on it, and so are the others. */
export function* boxes(b, m) {
  yield* b.go(m.lip - 6.5, 0); const q = wheel(b, m.wheels[0]), near = () => b.plan.world(m.wheels[0].s - R, 0);
  yield* b.wait(() => { const [x, z] = b.spot(q, 0, 0, .05), [p, r] = near(); return Math.hypot(x - p, z - r) < 1; }, 300, 'the near side');
  yield* b.off(m.lip); yield* b.net(() => b.plan.world(m.still, 0));
  yield* climb(b, m, { right: true });
  yield* tail(b, m);
}
