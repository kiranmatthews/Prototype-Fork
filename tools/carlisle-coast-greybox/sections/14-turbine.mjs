// 14 · HELICAL TURBINE. The nets themselves go round, and they keep time with his throws.
// Four violet wheels lie one above the other up the coast, each with a net on its rim, once round in four seconds; a throw from one to the next takes two, and each wheel
// stands half a turn behind the one before it. So wherever on its circle a net throws him, the next one is in the same place of its own when he comes down:
// straight on always meets it, whatever the clock says. Only the first of them has to be aimed at, off a net that lies still. And where he comes down on
// the first is where he comes down on all of them: up the right side there is a ladder of boxes, up the left a gull in front of two. Whoever has understood the
// machine picks his moment at the lip; and whoever stays for one throw more on the same net is on the other side of it.
import { C, Solid, n2, rad } from '../course.mjs';
import { bounceFor } from '../flight.mjs';
import { level, next, slideAt, start } from '../path.mjs';

export const id = 'turbine';
const BEAT = 2, PITCH = 17.4, LAST = 22.4, LOW = 22, RISE = 9, R = 4.5, NET = 7.5; // two seconds a throw are 18 m at a run; the odd half metre is what his steering costs him. Off the fourth he need not keep time any more: that throw is longer than the others
export function build(c) {
  const a = start(id), top = level(id), slide = slideAt(id), end = next(id), out = level('pier'), m = c.section(id, 'Helical turbine', a, { lip: a + 18, slide, end });
  c.deck('Turbine quay', a, m.lip, 14, top, { color: C.rest }); c.check(a + 5, top, 'Helical turbine');
  // (The first wheel lies little higher than the quay: from up behind him the camera looks down on it, and he sees it go round.)
  c.lip(m.lip, 14, top); c.lookUp('Look up at the turbine', a - 3, a + 15, top, { tilt: -10, far: 11, over: 6.5 });
  // A run off the lip puts him 2 m short of the still net's middle; from there the first circle's far side is just within reach. (The net is short, because the near side of that circle comes back over the place where it would go on.)
  const s0 = m.lip + 4, y0 = top - 1.7, w = Math.round(Math.PI / BEAT * 1000) / 1000; m.still = s0; // (three decimals is what the level file keeps: the wheels have to turn with the nets for ever)
  m.wheels = [0, 1, 2, 3].map(i => ({ nm: `Turbine · ${i + 1}`, s: a + 33.2 + i * PITCH, y: LOW + i * RISE }));
  c.net('Still net', s0, y0, { wide: 12, long: 8, bounce: bounceFor(9 * BEAT, LOW - y0) });
  m.wheels.forEach((q, i) => { q.bounce = i < 3 ? bounceFor(9 * BEAT, RISE) : bounceFor(LAST + .4, RISE); });
  for (const [i, { nm, s, y, bounce }] of m.wheels.entries()) { c.net(nm, s, y, { wide: NET, long: NET, bounce, axis: 'y', orbit: [R, R], speed: w, phase: n2(-i * Math.PI * 100) / 100 }); wheel(c, i, s, y, w); }
  const [, second, third, fourth] = m.wheels; m.top = fourth.y + RISE; m.land = fourth.s + LAST;
  // On the right of the third circle a ladder of five, 3 m beyond the line of whoever comes up that side; on the left of the second a gull, as far out, and what it can be thrown at.
  m.ladder = { s: third.s - 2, u: R + 3, y: third.y + 8 }; c.stack(m.ladder.s, m.ladder.u, m.ladder.y, 5, 'Ladder by the third circle');
  m.gull = { s: second.s - 2, u: -R - 3, y: second.y + 9 }; c.foe('airlane', m.gull.s, m.gull.u, m.gull.y, 'Gull by the second circle', { range: 0, speed: 0, aloft: true }); c.stack(m.gull.s, m.gull.u - 3, m.gull.y - .4, 2, 'Behind the gull');
  // Fruit where a throw goes on the right side, and only there.
  for (const [i, q] of m.wheels.entries()) c.arc(q.s, q.y, R, i < 3 ? q.s + PITCH : m.land, i < 3 ? R : 2, q.bounce);
  // Whoever only holds forward, or misses one of the first three, falls into this, far down, and is thrown up past all of them. It ends under the near side of the fourth: who has come that far has seen the trick
  // three times, and under the last one there is only the sea.
  m.catch = 8; const from = m.wheels[0].s + 1.4, to = fourth.s - 2.4; for (const e of [-1, 1]) c.net(`Catch net · ${e < 0 ? 'left' : 'right'} half`, (from + to) / 2, m.catch, { u: e * 4, wide: 8, long: n2(to - from), bounce: 66, stalk: false, low: true });
  c.deck('Turbine head', m.land - R - 2.6, slide, 16, m.top); c.pile(slide - 3.5, 0, m.top, 2, 'On the turbine head');
  const y = c.slick('Tail race', slide, end, { from: m.top, to: out }); m.y = y;
  for (const [u, k] of [[-3.4, 0], [-2.25, 0], [-2.25, 1], [-1.1, 0]]) c.box(slide + 20, u, y(slide + 20) + .35 + k * 1.152, 'wood', 'Across half of the ice'); // (foot at the height of the ice a metre before them; one Spin through the middle takes all four)
  c.fruitLine([5, 10, 15, 20, 27].map((d, i) => [slide + d, [0, 1.2, 2.6, 3, 2][i], y(slide + d)]));
}
/** What carries a net round: a wheel under it, on a post in the middle of its circle, with the net over one side of the rim. The arrowheads on the rim run round with it and tell which
 * way it goes, from below as well as from above. It lies under the net, out of the way of every flight, and nobody can stand on it. */
function wheel(c, i, s, y, w) {
  const low = y - 3.4, turn = 90 + i * -180, [x, , z] = c.p(s), rim = R + 1, q = new Solid(.6), heads = new Solid(.74); q.disc(0, 1.5, C.spin2, { n: 16 }); q.disc(rim - .35, rim + .35, C.spin2, { n: 40, edge: .08 }); for (const k of [0, 180]) q.arm(turn + k, 1.5, rim - .38, 1.3, C.spin);
  const at = (r, deg) => [Math.sin(rad(deg)) * r, -Math.cos(rad(deg)) * r]; for (let k = 0; k < 6; k++) { const d = turn + 30 + k * 60; for (const e of [-1, 1]) heads.plate([at(rim, d + 9), at(rim, d + 2), at(rim + e * .95, d - 6), at(rim + e * .95, d + 1)], C.trim, C.trim); } // (a little thicker than the rim: level with it they would flicker)
  const n = q.v.length / 3, [a, b] = [q.data(), heads.data()], vertices = [...a.vertices, ...b.vertices], colors = [...a.colors, ...b.colors], indices = [...a.indices, ...b.indices.map(k => k + n)]; c.axle(`Wheel ${i + 1} · post`, s, low, 1);
  c.put({ t: 'mesh', nm: `Wheel ${i + 1}`, p: [x, n2(low - .3), z], vertices, indices, colors, tex: 'solid', color: '#ffffff', flatShading: true, solid: false, scenerySolid: false, castShadow: false, edgeGrinding: false, doubleSided: true, turning: { axis: [0, 1, 0], speed: Math.round(-w * 180 / Math.PI * 1000) / 1000 } });
}

const mover = (b, w) => b.mover(w.nm, b.plan.world(w.s, 0));
/** From net to net, each where he sees it; ordinary hands go by where it was a quarter of a second ago, which on a thing that circles is a metre and a half behind it. When he has missed one and the catch net has
 * thrown him, he makes for the head or for the furthest circle he can reach from there. `way`: the circles in turn, `offers`: what he takes beside them. */
function* climb(b, m, way = [0, 1, 2, 3], offers = {}) {
  let k = 0; for (let n = 0; k < way.length && n < 12; n++) {
    const i = way[k], q = mover(b, m.wheels[i]), seen = [], eye = () => { seen.push(b.spot(q)); return seen[Math.max(0, seen.length - (b.hand ? 16 : 1))]; }, hang = way[k - 1] === i ? null : offers[i]; // (over to the boxes, a Spin on the way down, and back to the net)
    let still = 0; for (const want of b.net(() => hang && b.p.pos.y > hang.y ? b.plan.world(hang.s, hang.stand) : eye(), { held: b.held, spinAt: hang ? hang.y + hang.up : undefined })) {
      if (b.p.grounded && ++still > 15) { still = 0; const ahead = () => b.plan && b.toward(...b.spot(q, 0, 0, .5 + b.late / 60)); yield* b.jump(ahead); yield* b.until(k => k > 2 && b.p.grounded || b.p.trampolineAir || b.p.state === 'hang', ahead, 60, 'the net again'); } yield want; // (caught by its edge and up on to it, he stands: a jump the way it goes, and it throws him after all)
    }
    if (b.p.pos.y > m.wheels[i].y - 3) k++; else { const far = m.wheels.findLastIndex(r => r.s - b.s < 19 && r.s - b.s > -4); k = b.s > m.land - R - 2.6 - 20 || far < 0 ? way.length : way.lastIndexOf(far); }
  }
  yield* b.down(() => b.plan.world(m.land + 1, 0), { held: b.held });
}
/** Down the ice, through the row with one Spin. */
function* tail(b, m) { yield* b.go(m.slide + 2, 0); yield* b.go(m.end + 3, s => s < m.slide + 32 ? -2.5 : 0); }
export function* ride(b, m) {
  yield* b.off(m.lip); yield* b.net(() => b.plan.world(m.still, 0), { held: b.held });
  yield* climb(b, m);
  yield* tail(b, m);
}
/** He stops well short of the lip, where he sees the whole machine, and goes when the first net is furthest away: then it is on the left when he comes down on it, and so is the second, with the gull. One throw more on that one, and he goes on up the right side. */
export function* boxes(b, m) {
  yield* b.go(m.lip - 6.5, 0); yield* b.hold({}, 36); const q = mover(b, m.wheels[0]), there = b.plan.world(m.wheels[0].s + R, 0);
  yield* b.wait(() => { const [x, z] = b.spot(q, 0, 0, .05); return Math.hypot(x - there[0], z - there[1]) < .5; }, 300, 'the far side');
  yield* b.off(m.lip); yield* b.net(() => b.plan.world(m.still, 0));
  yield* climb(b, m, [0, 1, 1, 2, 3], { 1: { ...m.gull, stand: m.gull.u + 1.9, up: 5 }, 2: { ...m.ladder, stand: m.ladder.u - 1.1, up: 8 } });
  yield* tail(b, m);
}
