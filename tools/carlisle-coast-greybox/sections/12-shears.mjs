// 12 · HARBOUR SCISSORS. Blades that open and close in front of him, and he goes through while they are open.
// First stage: two long blades turn against each other about one post. They cross right in front of him every two seconds and a half, swing apart, and leave the way open to the
// middle, where no blade reaches; from there the same again to the far side. Who goes in behind them is through without stopping; who comes too late waits a second and a bit, on a
// floor that stands still, or hops: they are knee high. Second stage: the blade that turns the one way is low, the one that turns the other passes over his head. Hop the low one,
// and keep your feet on the floor for the high one. A blade never kills: it takes him round with it until he hops, and that is what a mistake costs. Below lie nets for whoever leaves the stage.
import { C, Solid, n2, rad } from '../course.mjs';
import { level, next, slideAt, start } from '../path.mjs';

export const id = 'shears';
const R = 10.2, TIP = 10.7, CALM = 2.7, SPIN = 72, BLADE = .9, UP = 28; // (at 72 degrees a second the blades cross every two seconds and a half; from the rim to the middle he needs one)
/** A blade takes whoever it meets round with it, at the same distance from the post, until he hops: so the stages are round, and there is floor under him all the way (in the game nobody falls while something
 * pushes him: over an edge he would hang in the air beside the blade). They reach half a metre over the rim, which leaves no place to stand but the middle. The blades are curved a little, tips behind:
 * that shows which way they go. How many degrees they lag behind the root at a radius: */
const HOOK = 10, lag = r => Math.tan(rad(HOOK)) * Math.log(Math.max(CALM, r) / CALM) * 180 / Math.PI;
export function build(c) {
  const a = start(id), top = level(id), lip = a + 14, one = a + 46.5, two = a + 73.5, ice = a + 91, bend = slideAt(id), end = next(id), out = level('fingers');
  const m = c.section(id, 'Harbour scissors', a, { lip, one, two, ice, bend, end, land: a + 28, first: ['First blade', 'Second blade'], low: 'Low blade', high: 'High blade' });
  c.deck('Scissors quay', a, lip, 14, top, { color: C.rest }); c.check(a + 5, top, 'Harbour scissors'); c.lip(lip, 14, top);
  m.nets = [[lip + 5.5, top - 1.7, 0, { wide: 12 }]];
  c.nets('Up to the scissors', m.nets, { last: [a + 31.6, UP] });

  // The first stage. He lands on a tongue of still floor before it.
  c.deck('Landing before the blades', m.land, one - 8.9, 10, UP, { color: C.rest });
  c.round('First stage', one, UP + .02, R, { color: C.deck, n: 36 }); c.axle('First stage · post', one, UP - 1.2, 2.4);
  calm(c, one, UP + .02);
  for (const [i, nm] of m.first.entries()) sickle(c, nm, one, UP + 1.03, { spin: i ? -SPIN : SPIN });
  c.pile(one, 0, UP + .02, 2, 'In the middle of the scissors');
  c.deck('Left bay', one - 2.4, one + 2.4, 4.6, UP, { u: -(R + 1.9) }); c.stack(one, -(R + 2.9), UP, 3, 'Left bay');
  c.deck('Between the stages', one + 8.9, two - 8.9, 10, UP, { color: C.rest });

  // The second: nobody can stand in its middle, a mast fills it.
  c.round('Second stage', two, UP + .02, R, { color: C.deck, n: 36 }); c.axle('Second stage · post', two, UP - 1.2, 2.4);
  c.round('Foot of the mast', two, UP + 3, 1, { color: C.rock2, thick: 3, n: 14 });
  sickle(c, m.low, two, UP + 1.03, { spin: SPIN, ends: 3, r0: 2.4 });
  sickle(c, m.high, two, UP + 2.87, { spin: -SPIN, r0: .6, high: .45, colour: C.spin, turn: 90 }); // two metres forty clear under it: who stands is not touched, not even on top of a low blade (he would be pressed into it), but who hops is
  c.stack(two, 1.65, UP + .02, 2, 'Beside the mast'); c.fruitLine([[-7.5, .6], [-4.6, 1.9], [-1.6, 3], [1.6, 3], [4.6, 1.9], [7.5, .6]].map(([s, u]) => [two + s, u, UP]), 'Round the mast');
  c.deck('Right bay', two - 2.4, two + 2.4, 4.6, UP, { u: R + 1.9 }); c.stack(two, R + 2.9, UP, 3, 'Right bay');
  for (const [s, nm] of [[one, 'first'], [two, 'second']]) c.mark(`As far as the ${nm} blades reach`, [[[s - TIP - .75, -5], [s - TIP - .75, 5], [s - TIP - .4, 5], [s - TIP - .4, -5]]], C.red, UP);
  c.deck('Behind the blades', two + 8.9, ice, 12, UP); c.pile(ice - 4, 0, UP, 2, 'Behind the blades');

  // Whoever comes off a stage lands on one of these, nine and a half metres lower, and is thrown back up beside it. They reach in under it as far as the corners between the round floor and the straight ones,
  // so that nobody falls past them, whichever way he goes over the rim.
  for (const s of [one, two]) for (const e of [-1, 1]) c.net(`${e < 0 ? 'Left' : 'Right'} of the ${s === one ? 'first' : 'second'} stage`, s, UP - 9.5, { u: e * 11.2, wide: 12, long: 26, bounce: 45, low: true });

  // The slide: two sweepers on its straight, so set against each other that the second is open on the other side when he gets there. The boxes stand in the way behind them that
  // is about to close. In the bend a pair on the inside.
  const y = m.y = c.slick('Sweeper slide', ice, end, { from: UP, to: out, wide: 13 }), lean = m.lean = c.lean(ice, end); m.sweeps = [];
  for (const [i, [s, phase]] of [[ice + 16, 0], [ice + 40, Math.PI / 4]].entries()) sweeper(c, m, `Sweeper ${i + 1}`, s, phase);
  m.rows = [[ice + 19, -3.2, 'Behind the first sweeper'], [ice + 50, 3, 'Behind the second sweeper'], [bend + 38, -3, 'Inside of the bend']]; // (some thirty metres apart: that is what it takes to be six metres over)
  c.fruitLine([[27, -2.6], [31, -1.4], [35, 0], [39, 1.4], [43, 2.4], [58, 1.8], [62, .6], [66, -.8], [70, -2]].map(([s, u]) => [ice + s, u, y(ice + s) - Math.tan(rad(lean(ice + s))) * u]), 'From one open side to the other');
  for (const [s, u, nm] of m.rows) for (const e of [-.576, .576]) c.box(s, u + e, y(s) - Math.tan(rad(lean(s))) * (u + e), 'wood', nm);
}
/** The middle of the first stage: a paler floor as far as no blade reaches, and the post the blades turn on. */
function calm(c, s, y) {
  const n = 28, ring = r => Array.from({ length: n }, (_, i) => [s + Math.cos(2 * Math.PI * i / n) * r, Math.sin(2 * Math.PI * i / n) * r]);
  c.mark('No blade comes here', [ring(CALM - .25)], C.rest, y, .03);
  const o = ring(CALM - .05), i = ring(CALM - .4); c.mark('What the blades hang on', o.map((p, k) => [p, o[(k + 1) % n], i[(k + 1) % n], i[k]]), C.spin, y, .04);
}
/** A blade with one, two or three ends, its top at `top`. `spin` as everywhere: with a positive one its near end goes past him from left to right. */
function sickle(c, nm, s, top, { spin, ends = 2, r0 = CALM, high = .95, colour = C.red, turn = 0 }) {
  const m = new Solid(high), n = 8, at = (e, r, w) => { const q = rad(e * 360 / ends + Math.sign(spin) * lag(r)), d = q + Math.sign(spin) * rad(r > CALM ? HOOK : 0), x = Math.sin(q) * r + Math.cos(d) * w, z = -Math.cos(q) * r + Math.sin(d) * w; return [x, z]; };
  for (let e = 0; e < ends; e++) for (let i = 0; i < n; i++) { const a = r0 + (TIP - r0) * i / n, b = r0 + (TIP - r0) * (i + 1) / n, h = BLADE / 2; m.plate([at(e, a, -h), at(e, b, -h), at(e, b, h), at(e, a, h)], i % 2 ? C.white : colour); }
  c.machine(nm, s, top, m, { spin, yaw: n2(c.yaw(s) - turn) });
}
/** A low carriage that goes from side to side across the ice in four seconds: a way as wide as half the slide is open now on the left, now on the right. */
function sweeper(c, m, nm, s, phase) {
  const wide = 6.2, amp = 3.4, high = .95, k = new Solid(high + .5), n = 6, y = m.y(s), h = ((Math.round(c.plan.at(s).h / 90) % 4) + 4) % 4;
  for (let i = 0; i < n; i++) { const p = -wide / 2 + wide * i / n, q = -wide / 2 + wide * (i + 1) / n, col = i % 2 ? C.white : C.red; k.plate([[p, -.45], [q, -.45], [q, .45], [p, .45]], col); }
  c.machine(nm, s, y + high, k, { axis: h % 2 ? 'z' : 'x', amp, speed: n2(Math.PI / 2 * 1000) / 1000, phase: n2(phase + (h === 1 || h === 0 ? 0 : Math.PI)) });
  c.mark(`${nm} · track`, [[[s - .12, -6.4], [s - .12, 6.4], [s + .12, 6.4], [s + .12, -6.4]]], C.ink, y, .04); m.sweeps.push({ nm, s });
}

const OFF = Error('swept off the stage');
/** In how many seconds the next end of a blade comes by a bearing (180 is the side he comes from, 0 the far side), `r` metres from the post. */
const comes = (b, nm, ends, to, r = CALM) => { const q = b.mover(nm), w = q.spin; let best = 99; for (let i = 0; i < ends; i++) best = Math.min(best, (((b.bearing(q, i, ends) + Math.sign(w) * lag(r) - to) * Math.sign(w) % 360 + 360) % 360) / Math.abs(w)); return best; };
/** Runs to a place on a stage and watches the blades: [name, ends, passes over his head]. (An ordinary hand judges the moment up to a tenth of a second wrong.) Over a low one he hops as it comes, unless the high one is just there: then he gives way in front of it. */
function* across(b, hub, [s1, u1], blades, { close = .9 } = {}) {
  let slow = (b.late + 5) / 60 + b.miss(.08); const near = (ahead, q, over) => { // how close that blade will be to him in a while
    const i = b.plan.at(hub), [x, z] = b.plan.world(hub, 0), h = rad(i.h), px = b.p.pos.x + b.p.lastVelX * ahead - x, pz = b.p.pos.z + b.p.lastVelZ * ahead - z, f = px * Math.sin(h) - pz * Math.cos(h), r = px * Math.cos(h) + pz * Math.sin(h), d = Math.hypot(f, r); let best = 9;
    for (let k = 0; k < q[1]; k++) { const e = rad(Math.atan2(r, f) * 180 / Math.PI - b.bearing(b.mover(q[0]), k, q[1], ahead) - Math.sign(b.mover(q[0]).spin) * lag(d)); if (Math.cos(e) > 0 && d * Math.cos(e) < TIP + .4 && d * Math.cos(e) > (over ? .4 : 2.2)) best = Math.min(best, Math.abs(d * Math.sin(e))); } return best; };
  const low = blades.filter(q => !q[2]), high = blades.filter(q => q[2]); let air = 0;
  for (let i = 0; i < 500; i++) {
    if (Math.hypot(b.s - s1, b.u - u1) < close) return; if (b.p.state === 'hang') { yield* b.hold({}, 14 + b.late); yield* b.jump(); air = 0; continue; } if (b.p.grounded) air = 0; else if (++air > 4 && b.p.pos.y < UP - 2) throw OFF;
    const go = () => { // round the mast, if there is one in the way
      const S = hub - b.s, U = -b.u, ds = s1 - b.s, du = u1 - b.u, l = Math.hypot(ds, du) || 1, on = (S * ds + U * du) / l, off = (S * du - U * ds) / l; if (!high.length || on < 0 || on > l || Math.abs(off) > 1.9) return b.to(s1, u1);
      const g = Math.atan2(-U, -S) + (off > 0 ? -1 : 1) * (Math.hypot(S, U) < 4 ? .9 : .3); return b.to(hub + Math.cos(g) * 3, Math.sin(g) * 3); };
    if (b.p.grounded && low.some(q => near(slow + .3, q) < .95 || near(slow + .22, q) < .95)) {
      if (!high.some(q => [.05, .2, .35, .5].some(t => near(slow + t, q, true) < 1.1))) { yield* b.jump(go); for (let k = 0; k < 50 && !(k > 2 && b.p.grounded); k++) { if (b.p.pos.y < UP - 2) throw OFF; yield go(); } slow = (b.late + 5) / 60 + b.miss(.08); continue; }
    }
    yield go();
  }
  throw Error(`station ${s1} never came: ${b.at()}`);
}
/** Swept off: he comes down on the net on that side and steers back on to the stage. */
function* back(b, m) { const hub = b.s < (m.one + m.two) / 2 ? m.one : m.two, e = b.u < 0 ? -1 : 1; yield* b.net(() => b.plan.world(hub + Math.max(-9, Math.min(9, b.s - hub)), e * 13)); yield* b.down(() => b.plan.world(hub - R - 2, 0)); return hub; }
/** Tries a stage again for as long as he is swept off it. */
function* stage(b, m, way) { for (let i = 0; i < 4; i++) try { yield* way(); return; } catch (e) { if (e !== OFF) throw e; yield* back(b, m); } throw Error(`came off the stage four times: ${b.at()}`); }

const LOW = m => m.first.map(q => [q, 2]), SECOND = m => [[m.low, 3], [m.high, 2, true]], ROUND = 180 / SPIN, HOOKED = lag(TIP) / SPIN, NEED = 1.3; // seconds: between two crossings, from the root to the tip, and what he needs from a standstill to where no blade comes
function* first(b, m, bay) {
  const left = to => comes(b, m.first[0], 2, to);
  yield* b.go(m.one - R - 3.9, 0); yield* b.wait(() => left(180) > NEED && left(180) < ROUND - HOOKED); // the tips have passed, and the roots are not near yet
  yield* across(b, m.one, [m.one - 1.5, 0], LOW(m)); yield* across(b, m.one, [m.one + .5, 0], LOW(m));
  if (bay) { yield* across(b, m.one, [m.one, -R - 1.9], LOW(m), { close: .5 }); yield* b.hold({ spin: true }, 4); yield* across(b, m.one, [m.one, 0], LOW(m)); }
  yield* b.wait(() => left(0) > NEED - HOOKED && left(0) < ROUND - .06); yield* across(b, m.one, [m.one + R + 1.6, 0], LOW(m)); // (outwards he runs behind the crossing)
}
function* second(b, m, bay) {
  const left = () => comes(b, m.low, 3, 180);
  yield* b.go(m.two - R - 3.4, 0); yield* b.wait(() => left() > .6 && left() < 120 / SPIN - HOOKED);
  yield* across(b, m.two, [m.two - 1, 2.75], SECOND(m)); if (bay) { yield* across(b, m.two, [m.two, R + 1.9], SECOND(m), { close: .5 }); yield* b.hold({ spin: true }, 4); yield* across(b, m.two, [m.two + .3, 2.7], SECOND(m), { close: .5 }); }
  yield* across(b, m.two, [m.two + R + 1.2, 0], SECOND(m));
}
/** Where a sweeper will be when he gets there, metres to the right of the middle. */
const sweep = (b, q, t = Math.max(0, q.s - b.s) / Math.max(8, Math.hypot(b.p.lastVelX, b.p.lastVelZ))) => { const k = b.mover(q.nm), [x, z] = b.plan.world(q.s, 0), h = rad(b.plan.at(q.s).h), at = (k.mesh.position.x - x) * Math.cos(h) + (k.mesh.position.z - z) * Math.sin(h), dv = (k.lastDelta.x * Math.cos(h) + k.lastDelta.z * Math.sin(h)) * 60, w = Math.PI / 2; return at * Math.cos(w * t) + dv / w * Math.sin(w * t); };
/** Past the sweepers on whichever side is open, and round the bend. `all`: with every pair on the way; he waits on the deck until the first way to open is the one with the boxes. */
function* down(b, m, all) {
  if (all) { yield* b.go(m.ice - 1.6, 0); yield* b.wait(() => sweep(b, m.sweeps[0], 1.8) > 2.8); }
  for (const [i, q] of m.sweeps.entries()) { let side = 0; yield* b.go(q.s - (i ? 19 : 15), i ? b.u : 0); yield* b.go(q.s + (i ? 9 : 2), () => { const at = sweep(b, q); if (b.s < q.s && (!side || Math.abs(at) > .8)) side = at > 0 ? -1 : 1; return side * (all ? 3.4 : Math.max(2.4, Math.min(3.4, 4.7 - Math.abs(at)))); }); }
  yield* b.go(m.bend + 40, all ? -3 : -1.6); yield* b.go(m.end + 3, 0);
}
export function* ride(b, m) {
  yield* b.off(m.lip); yield* b.net(() => b.plan.world(m.nets[0][0], 0), { held: b.held }); yield* b.down(() => b.plan.world(m.land + 3.6, 0), { held: b.held });
  yield* stage(b, m, () => first(b, m)); yield* stage(b, m, () => second(b, m));
  yield* b.go(m.ice, 0); yield* down(b, m);
}
export function* boxes(b, m) {
  yield* b.off(m.lip); yield* b.net(() => b.plan.world(m.nets[0][0], 0)); yield* b.down(() => b.plan.world(m.land + 3.6, 0));
  yield* stage(b, m, () => first(b, m, true)); yield* stage(b, m, () => second(b, m, true));
  yield* down(b, m, true);
}
