// 2 · SCISSOR GROYNE. The first thing that turns, on its own and with time to look: six arms round a hub that stands still.
// An arm passes the quay every three seconds and the hop on to it is there for more than half of that, so nobody waits for
// two. On the hub he can stop and look; whichever arm is swinging round to the far quay takes him off again.
import { BOX, C, rad, shade } from '../course.mjs';
import { level, next, slideAt, start } from '../path.mjs';

export const id = 'scissor';
const ARMS = 6;
export function build(c) {
  const a = start(id), top = level(id), hub = a + 32, m = c.section(id, 'Scissor groyne', a, { hub, r: 12.5, near: hub - 15, far: hub + 15, slide: slideAt(id), end: next(id), out: level('lift'), wheel: 'Groyne wheel' });
  c.deck('Groyne quay', a, m.near, 14, top, { color: C.rest }); c.check(a + 5, top, 'Scissor groyne');
  c.lip(m.near, 14, top, { jump: true });
  c.spokes(m.wheel, hub, top, { arms: ARMS, ring: [4.7, 6.6], r: m.r, wide: 4.4, spin: 20 });
  c.axle('Hub · post', hub, top, 2.6);
  c.round('Hub', hub, top, 4.6, { color: C.rest });
  c.stack(hub, 0, top, 2, 'On the hub');
  // Out to the sides, a quarter turn away: an islet each, in step with the arms that pass it.
  for (const e of [-1, 1]) c.deck(e < 0 ? 'Left islet' : 'Right islet', hub - 2.6, hub + 2.6, 5, top, { u: e * 17.4, color: shade(C.deck, -.06) });
  for (const l of [0, 1]) c.row(hub, -18, top + l * BOX, 2, { along: true, nm: 'Left islet' }); c.pile(hub, 18.2, top, 2, 'Right islet');
  c.deck('Far quay', m.far, m.slide, 12, top); c.pile(m.far + 6.5, 0, top, 2, 'Far quay');
  // The first bend. The bank carries him down the middle, where the first pair stands; then one for whoever climbs the outside, and one on the inside a second later.
  const y = c.slick('Groyne slide', m.slide, m.end, { from: top, to: m.out, wide: 13 }), lean = c.lean(m.slide, m.end), on = (s, u) => y(s) - Math.tan(rad(lean(s))) * u;
  for (const [s, u, nm] of [[20, 0, 'In the middle of the bend'], [41, -3, 'High on the bend'], [63, 3, 'Inside of the bend']]) for (const e of [-.5, .5]) c.box(m.slide + s, u + e * BOX, on(m.slide + s, u + e * BOX), 'wood', nm);
  c.fruitLine([[10, 0], [15, 0], [26, 0], [31, -.6], [36, -1.2], [47, -.8], [52, .2], [57, 1.2], [69, 1]].map(([s, u]) => [m.slide + s, u, on(m.slide + s, u)]));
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
  yield* b.go(m.far + 9, 0);
}
export function* ride(b, m) {
  const w = b.mover(m.wheel);
  yield* aboard(b, m, w); yield* b.go(m.hub + 1, 1.6); yield* ashore(b, m, w);
  yield* b.go(m.end + 3, 0);
}
/** Out to both islets as well: along the arm that is about to pass, a hop over, a Spin, and back on the next one. */
export function* boxes(b, m) {
  const w = b.mover(m.wheel), islet = 17.4;
  yield* aboard(b, m, w); yield* b.go(m.hub - .4, 0);
  for (const e of [-1, 1]) {
    yield* b.until(() => Math.hypot(b.s - m.hub, b.u - e * 1.6) < .5, () => b.to(m.hub, e * 1.6), 120, 'that side of the hub');
    yield* b.wait(() => b.inTime(w, ARMS, e * 90, 1.25, 8, 8));
    yield* b.alongArm(w, b.armFor(w, ARMS, e * 90, 1.25).i, ARMS, m.r - 1.2);
    yield* b.jump(() => b.to(m.hub, e * islet)); yield* b.land(() => b.to(m.hub, e * islet));
    yield* b.until(() => Math.abs(b.u) > islet - .2, () => b.to(m.hub, e * (islet + 1)), 60, 'the stack');
    yield* b.until(() => Math.abs(b.u) < islet - 1.2, () => b.to(m.hub, e * (islet - 1.6)), 90, 'the inner edge');
    yield* b.wait(() => b.inTime(w, ARMS, e * 90, .62, 6, 6));
    yield* b.jump(() => b.to(m.hub, 0)); yield* b.land(() => b.to(m.hub, 0));
    yield* b.until(() => Math.hypot(b.s - m.hub, b.u) < 3.4, () => b.to(m.hub, 0), 120, 'the hub');
  }
  yield* ashore(b, m, w); yield* b.go(m.slide + 20, 0); yield* b.go(m.slide + 40, -3.2); yield* b.go(m.slide + 63, 3.2); yield* b.go(m.end + 3, 0);
}
