// 2 · SCISSOR GROYNE. The first thing that turns, on its own and with time to look: six arms round a hub that stands still.
// An arm passes the quay every three seconds and the hop on to it is there for more than half of that, so nobody waits for
// two. On the hub he can stop and look at three ways off it, all of them ahead: the far quay, and a jetty to either side of it. Whichever arm swings round
// to one of them takes him there. From the jetties it is a hop to the quay, so that a box out there costs him two seconds and not the way back.
import { C, rad } from '../course.mjs';
import { level, next, slideAt, start } from '../path.mjs';

export const id = 'scissor';
const ARMS = 6, PITCH = 8.6; // (arms of the wheel; metres from box to box in the bend: a little over half a second, because a Spin takes nearly that long to be ready again)
export function build(c) {
  const a = start(id), top = level(id), hub = a + 32, m = c.section(id, 'Scissor groyne', a, { hub, r: 12.5, near: hub - 15, far: hub + 15, slide: slideAt(id), end: next(id), out: level('lift'), wheel: 'Groyne wheel', jetty: { s: hub + 14.6, u: 12.6, from: hub + 10.6, to: hub + 18.6 } });
  c.deck('Groyne quay', a, m.near, 14, top, { color: C.rest }); c.check(a + 5, top, 'Scissor groyne');
  c.lip(m.near, 14, top, { jump: true });
  c.spokes(m.wheel, hub, top, { arms: ARMS, ring: [4.7, 6.6], r: m.r, wide: 4.4, spin: 20 });
  c.axle('Hub · post', hub, top, 2.6);
  c.round('Hub', hub, top, 4.6, { color: C.rest });
  c.stack(hub, 0, top, 2, 'On the hub');
  // Whoever steps between two arms comes down in a net and is thrown back up beside them: two or three seconds, and he may choose again. (Twenty metres down: a longer fall would knock him out.)
  for (const e of [-1, 1]) c.net(e < 0 ? 'Net under the near arms' : 'Net under the far arms', hub + e * 8.9, top - 20, { wide: 15, long: 10.6, bounce: 40.5, low: true });
  // The jetties begin two metres off the tips of the arms, an eighth of a turn to either side of the quay, and run on beside it. On the left one stand three boxes, on the right one is a box to bounce on.
  for (const e of [-1, 1]) c.deck(e < 0 ? 'Left jetty' : 'Right jetty', m.jetty.from, m.jetty.to, 4.5, top, { u: e * m.jetty.u });
  c.pile(hub + 16.6, -m.jetty.u, top, 2, 'Left jetty'); c.box(hub + 16.6, m.jetty.u, top, 'multihit', 'Right jetty');
  c.deck('Far quay', m.far, m.slide, 14, top);
  // The first bend. Seven boxes half a second apart draw the way through it as a racer would take it: in from the outside, close by the inner kerb, out again, a Spin for each. The bank carries whoever does not steer down the
  // middle: there the line crosses him early and comes back to him at the end, so he has four of them within reach.
  const y = c.slick('Groyne slide', m.slide, m.end, { from: top, to: m.out, wide: 13 }), bank = c.lean(m.slide, m.end), on = (s, u) => y(s) - Math.tan(rad(bank(s))) * u;
  m.line = [-.6, .3, 1.5, 2.6, 3.2, 2.6, 1.4].map((u, i) => [m.slide + 13 + PITCH * i, u]);
  for (const [s, u] of m.line) c.pack(s, u, y, { rows: [1], bank, nm: 'The line through the bend' });
  c.fruitLine([...[4, 8.5].map(d => [m.slide + d, -.4]), ...m.line.map(([s], i) => [s + PITCH / 2, i < 6 ? (m.line[i][1] + m.line[i + 1][1]) / 2 : .8])].map(([s, u]) => [s, u, on(s, u)]));
}
/** On to the wheel from the near quay and in to the hub. */
function* aboard(b, m, w) {
  // He pulls up short of the edge, looks, and goes when an arm will be under him as he comes down.
  yield* b.go(m.near - 4.4, 0);
  yield* b.wait(() => b.inTime(w, ARMS, 180, 1.1));
  yield* b.hop(m.near, () => b.to(m.near + 6, 0)); yield* b.land(() => b.to(m.near + 6, 0));
  yield* b.go(m.hub - 1.8, 0);
}
/** From the hub along the next arm that swings round to the far quay, and down the slide. */
function* ashore(b, m, w) {
  yield* b.wait(() => Math.abs(b.armFor(w, ARMS, 0, 1.35).off) < 14);
  yield* b.alongArm(w, b.armFor(w, ARMS, 0, 1.35).i, ARMS, m.r - 1.7);
  yield* b.jump(() => b.to(m.far + 4, 0)); yield* b.land(() => b.to(m.far + 4, 0));
}
/** The slide, along the line of the boxes or, for whoever does not care for them, down the middle; a Spin at every one that comes within his reach. */
function* slide(b, m, all) {
  const near = q => m.line.some(([s, u]) => s - q.s > 1.4 && s - q.s < 3.6 && Math.abs(u - q.u) < 1.6), L = m.line, along = s => { const i = L.findIndex(k => k[0] >= s); if (i < 1) return L.at(i)[1]; const t = (s - L[i - 1][0]) / PITCH; return L[i - 1][1] * (1 - t) + L[i][1] * t; };
  yield* b.go(L.at(-1)[0] + .5, all ? along : .2, { spin: near }); yield* b.go(m.end + 3, 0);
}
export function* ride(b, m) {
  const w = b.mover(m.wheel);
  yield* aboard(b, m, w); yield* b.go(m.hub + 1, 1.6); yield* ashore(b, m, w);
  yield* slide(b, m, false);
}
/** Off the hub to the left jetty, across the quay and over to the right one, and back: a hop each. Then the line through the bend, one Spin after the other. */
export function* boxes(b, m) {
  const w = b.mover(m.wheel), { s, u, from } = m.jetty, to = -44;
  yield* aboard(b, m, w);
  yield* b.until(() => Math.hypot(b.s - m.hub - 1, b.u + 2) < .6, () => b.to(m.hub + 1, -2), 120, 'that side of the hub');
  yield* b.wait(() => b.inTime(w, ARMS, to, 1.2, 8, 8));
  yield* b.alongArm(w, b.armFor(w, ARMS, to, 1.2).i, ARMS, m.r - 1.2);
  yield* b.jump(() => b.to(from + 2.2, -u)); yield* b.land(() => b.to(from + 2.2, -u));
  yield* b.until(() => b.s > s + 1, () => b.to(s + 2, -u), 90, 'the boxes on the left jetty');
  yield* b.until(() => b.u > -u + 1.6, () => b.to(s + 2.2, -u + 2.6), 90, 'the inner edge'); yield* b.jump(() => b.to(s + 2.6, -4)); yield* b.land(() => b.to(s + 2.6, -4));
  yield* b.until(() => b.u > 6.2, () => b.to(s + 1.6, 7.5), 200, 'the right side of the quay'); yield* b.jump(() => b.to(s + 1.6, u)); yield* b.land(() => b.to(s + 1.6, u));
  yield* b.until(() => b.u > u - .9, () => b.to(s + 1.8, u), 60, 'the bouncing box'); yield* b.hold({ spin: true }, 4);
  yield* b.until(() => b.u < u - 1.6, () => b.to(s + 2.6, u - 2.6), 90, 'the inner edge'); yield* b.jump(() => b.to(s + 3, 4)); yield* b.land(() => b.to(s + 3, 4));
  yield* slide(b, m, true);
}
