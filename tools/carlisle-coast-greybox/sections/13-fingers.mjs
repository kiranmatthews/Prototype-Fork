// 13 · STORM FINGERS. Four long throws up a hand of rock needles, each of them nearly three seconds: high enough that the camera
// looks straight down on him, and time enough to choose. In the middle the hand opens: from the second needle he sees two at once, a low broad
// one and a long thin one eight metres higher, and takes his pick. The low one is easy to hit and has nothing; from there the last needle stands far
// over to the right. The long one is a third narrower, has the boxes and a Nitro behind them, and stands straight in line with what comes next.
// Then the S: a fast slide that asks for one thing after the other, a little sooner every time.
import { Body, BOX, C, rad, smooth } from '../course.mjs';
import { level, next, slideAt, start } from '../path.mjs';

export const id = 'fingers';
export function build(c) {
  const a = start(id), top = level(id), high = 44, slide = slideAt(id), end = next(id), out = level('turbine');
  const m = c.section(id, 'Storm fingers', a, { lip: a + 14, land: slide - 13.5, slide, end });
  c.deck('Storm quay', a, m.lip, 13, top, { color: C.rest }); c.check(a + 5, top, 'Storm fingers');
  c.lip(m.lip, 13, top); c.lookUp('Look up at the fingers', a - 3, a + 12, top, { tilt: -8, over: 6 });
  // Whoever only holds forward comes down on the first, the second and the low one, a metre or two beside their middles, misses the last and is brought on by the storm net.
  const first = [a + 19.5, top - 1.7, 0, { wide: 12, long: 11 }], second = [a + 40.5, 16, -2.5, { wide: 10.5, long: 10.5, bounce: 59.8 }], low = [a + 66, 22, -3.5, { wide: 10.5, long: 10.5 }], long = [a + 64, 30, 6, { wide: 7.5, long: 7.5, bounce: 58.4 }], last = [a + 88.5, 36.5, 5.5, { wide: 7.5, long: 7.5 }]; // (three sizes for the five of them: every size of a rope net has to be drawn for itself)
  const up = c.nets('Storm fingers', [first, second], { stalk: false, last: long }), alone = (nm, from, to) => c.nets(nm, [from], { stalk: false, enter: 0, last: to })[0]; // (the throw that reaches the long one carries two metres and a half further to the low one: there it stands. Both are half a step stronger than the way asks for, so that a detour to a column still ends on the net)
  const fromLow = alone('The low finger', low, last), fromLong = alone('The long finger', long, last), home = alone('The last finger', last, [m.land + 4, high, 2]);
  c.arc(second[0], second[1], second[2], low[0], low[2], up[1].bounce); // (a line of fruit to each of the two)
  m.nets = { first, second, low, long, last }; m.flights = { fromLow, fromLong, home };
  for (const [k, [s, y, u]] of Object.entries(m.nets)) needle(c, `Needle: ${k}`, s, u, y, k === 'long' ? .8 : 1);

  m.left = c.column(up[0], -1, { out: 3.6, nm: 'Left of the second needle' });
  m.right = c.column(up[1], 1, { out: 3.2, kinds: ['wood', 'life', 'wood'], nm: 'Right of the long finger' }); c.box(m.right.s, m.right.u + 2.4, m.right.y + BOX, 'nitro', 'Behind the column');
  // What hovers is more than two metres out of the way of anybody who keeps to a line, whichever finger he comes from; whoever leans over to it a little and Spins throws it at the boxes behind. It hangs high and
  // well short of the needle: lower down, whoever left it alone would meet it again on his way up out of the net.
  const g = falling(c, fromLow, 26); m.gull = { s: g.s - .7, y: g.y, u: last[2] + 2.2, stand: last[2] + .5 };
  c.foe('airlane', m.gull.s, m.gull.u, g.y, 'Gull beside the last finger', { range: 0, speed: 0, aloft: true }); c.stack(m.gull.s, m.gull.u + 3, g.y - .4, 2, 'Behind the gull');
  // From the low finger the last one is nine metres over. Whoever does not get there falls on this, strung low beside it in a darker frame, and with the stick simply held forward it throws him on to the terrace: past the gull, and past its boxes.
  c.net('Storm net', a + 91, 8, { u: -4.2, wide: 9.6, long: 13.5, bounce: 64, stalk: false, low: true }); for (const s of [a + 85, a + 97]) for (const u of [-8.3, -.1]) needle(c, 'Post of the storm net', s, u, 8.2, .3);

  c.deck('Storm terrace', m.land, slide, 14, high); c.lip(slide, 12.5, high); // (nothing stands on it: from here he looks down the whole S)
  // The S: 47 metres to the right, 47 to the left. It is a sixth faster than the other slides (and banked for that), and the second bend is a quarter narrower than the first.
  const bank = c.lean(slide, end, 580), y = m.y = c.slick('Storm slide', slide, end, { from: high, to: out, pace: 19.5, bank, wide: s => 12.5 - 3 * smooth((s - slide - 40) / 18) + 2 * smooth((s - slide - 78) / 14) });
  const at = (s, u) => [slide + s, u, y(slide + s) - Math.tan(rad(bank(slide + s))) * u]; // (what stands to one side of a banked bend stands higher or lower)
  c.fruitLine([[4, 0], [8.5, 1], [13.5, 2.2], [27, 3], [33, 2.2], [39.5, .9]].map(([s, u]) => at(s, u)));
  pack(c, ...at(20, 3.3), 'Inside of the first bend');
  // The gate: three boxes between two Nitros. He may be a metre and a third out to either side and still Spin, and the first bend lets him out in the middle if he holds his line.
  pack(c, ...at(47, 0), 'Where it changes over'); for (const e of [-1, 1]) c.box(...at(47, e * 3), 'nitro', 'Post of the gate');
  // Two of them cross the second bend, one against the other, a Spin and a Spin two thirds of a second apart.
  c.foe('grunt', ...at(61, 0), 'First across the second bend', { range: 2.2, speed: 3, wake: 40 }); c.foe('grunt', ...at(73, 0), 'Second across the second bend', { range: 2.2, speed: 3, wake: 40, phase: 1.5 });
  pack(c, ...at(84, -2.7), 'Inside of the second bend');
}
/** Two boxes across the way and one on them, on a bend: boxes stay square to the world, so where the way runs aslant they stand further apart, corner to corner, and not in one another. */
function pack(c, s, u, y, nm) { const h = rad(c.plan.at(s).h), d = BOX / Math.max(Math.abs(Math.cos(h)), Math.abs(Math.sin(h))) / 2; for (const [k, l] of [[-d, 0], [d, 0], [0, 1]]) c.box(s, u + k, y + l * BOX, 'wood', nm); }
/** A plain throw `h` metres over the net it comes down on. */
function falling(c, f, h) { let q; for (let t = 1.2; t < 4; t += 1 / 60) { q = c.along(...f.from, f.to[0], f.to[2], f.bounce, t); if (t > 1.6 && q.y < f.to[1] + h) break; } return q; }
/** A finger of rock out of the sea with the net on its tip. */
function needle(c, nm, s, u, top, k = 1) {
  const [x, , z] = c.p(s, u), b = new Body(nm, { group: c.group }), h = top - 2.3 + 4, R = [[0, 4.6], [.3, 3.2], [.62, 2.7], [.86, 2.1], [1, 2.9]].map(([at, r]) => [at, r * k]);
  R.slice(1).forEach(([k, r], i) => { const [k0, r0] = R[i]; b.drum([x, -4 + k0 * h, z], r0, r, (k - k0) * h, 7, i % 2 ? C.rock2 : C.rock, { turn: s }); });
  c.put(b.emit({ castShadow: false }));
}
const over = (b, [s, , u]) => () => b.plan.world(s, u);
/** Down past the gull: half a metre over to its side, one Spin as he comes to its height, and on to the net. */
const past = (b, m) => { const [s, , u] = m.nets.last; return b.net(() => b.plan.world(s, b.p.vVel < 0 && b.p.pos.y > m.gull.y - 1 && !b.held ? m.gull.stand : u), { held: b.held, spinAt: b.held ? undefined : m.gull.y + 6 }); };
export function* ride(b, m) {
  const N = m.nets, o = { held: b.held }; yield* b.off(m.lip);
  yield* b.net(over(b, N.first), o); yield* b.net(over(b, N.second), o); yield* b.net(over(b, N.low), o);
  yield* past(b, m);
  yield* b.down(() => b.plan.world(m.land + 4, 2)); yield* slide(b, m);
}
function* slide(b, m) {
  yield* b.go(m.slide + 2, 0); yield* b.go(m.slide + 21, 2.6); yield* b.go(m.slide + 48, -.8); yield* b.go(m.slide + 60, 0); yield* b.go(m.slide + 72, -.8); yield* b.go(m.slide + 85, -3.4); yield* b.go(m.end + 3, 0);
}
/** Out to a column: over to its line first, then along it. `to` is the middle of the net below, and he stays on that side of the boxes. */
const beside = (b, k, to) => { const u = k.u - Math.sign(k.u - to) * 1.1, off = u - b.u, far = Math.abs(off) + 3; return Math.abs(off) > 1.5 && b.s < k.s - 3 ? b.plan.world(b.s + far * 1.5, b.u + Math.sign(off) * far) : b.plan.world(k.s + 1.5, u); };
export function* boxes(b, m) {
  const N = m.nets, col = (net, k) => b.net(() => beside(b, k, net[2]), { spinAt: k.y + 11.5 }); yield* b.off(m.lip);
  yield* b.net(over(b, N.first)); yield* col(N.second, m.left); yield* col(N.long, m.right);
  yield* past(b, m);
  yield* b.down(() => b.plan.world(m.land + 4, 2)); yield* slide(b, m);
}
