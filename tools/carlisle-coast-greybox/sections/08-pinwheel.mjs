// 8 · PINWHEEL HANDOFFS. Three wheels like gears, and he runs from arm to arm. The first two meet tip to tip, every three
// and a half seconds, and that is where one hands him over to the other: whoever boards the first as an arm comes round and simply keeps
// going is there when it happens. The second and the third stand closer, their arms go in between each other like teeth: after
// the one moment he had to be in time for there is always something to hop to. Then two throws up, and down through the first Nitro.
import { BOX, C, rad, shade, Solid } from '../course.mjs';
import { level, next, slideAt, start } from '../path.mjs';

export const id = 'pinwheel';
const R = 12, WIDE = 6, GAP = 2, ARMS = 4, SPIN = 25.714; // tips at 5.4 m/s, an arm every three and a half seconds: that is how long a runner takes from one meeting to the next, so he need not wait. The hop from tip to tip is there for just under two of them
const MESH = 19.5, SLIM = 4.6, RING = [7.2, 7.1]; // from hub to hub of the pair in mesh, the arms of the third wheel, and how far the round floors of the two reach: as far as the other's arms leave room for. They pass each other at .3 to 2 m, so there is a hop to be had
// at any time. And 5.2 m lie between floor and floor: whoever sees no arm and simply jumps straight ahead still comes over, at the worst by his hands

export function build(c) {
  const a = start(id), top = level(id), high = 34, near = a + 14, h1 = near + GAP + R, h2 = h1 + 2 * R + GAP, h3 = h2 + MESH, far = h3 + R + 1.6, lip = far + 9, land = lip + 36;
  const m = c.section(id, 'Pinwheel handoffs', a, { near, h1, h2, h3, far, lip, land, mid: (h1 + h2) / 2, slide: slideAt(id), end: next(id), out: level('dredger'), w1: 'First wheel', w2: 'Second wheel', w3: 'Third wheel' });
  c.deck('Pinwheel quay', a, near, 14, top, { color: C.rest }); c.check(a + 5, top, 'Pinwheel handoffs');
  c.lip(near, 14, top, { jump: true });
  c.spokes(m.w1, h1, top, { arms: ARMS, ring: [4.7, 6.6], r: R, wide: WIDE, spin: SPIN, turn: 0 }); c.axle('First wheel · post', h1, top, 2.6);
  roulette(c, m.w2, h2, top, { spin: -SPIN, turn: 0 }); c.axle('Second wheel · post', h2, top, 2.6);
  c.spokes(m.w3, h3, top, { arms: ARMS, ring: [4.7, RING[1]], r: R, wide: SLIM, spin: SPIN, turn: 45 }); c.axle('Third wheel · post', h3, top, 2.6);
  c.round('First hub', h1, top, 4.6, { color: C.rest }); c.round('Third hub', h3, top, 4.6, { color: C.rest });
  // The box on the first hub can be bounced on five times, and five bounces take as long as the arms need to meet again: something to do for whoever has to wait, or wants to.
  c.box(h1, 0, top, 'multihit', 'On the first hub'); c.row(h3, 0, top, 2, { nm: 'On the third hub' });
  // The wheels carry him to the islets: whoever stays on the arm a second and a half after the meeting is set down in the notch on that side, left the first time and right the second,
  // and the next wheel's arm comes by there too. So whoever is too late for the handing over is in time for the islet, and nobody ever goes back.
  m.left = [m.mid, -10.4]; m.right = [h2 + MESH / 2, 13.4];
  c.round('Left islet', m.left[0], top, 2.7, { u: m.left[1], color: shade(C.deck, -.06), n: 12 }); c.stack(m.left[0], m.left[1] - .8, top, 3, 'Left islet');
  c.round('Right islet', m.right[0], top, 2.7, { u: m.right[1], color: shade(C.deck, -.06), n: 12 }); c.stack(m.right[0], m.right[1] + .5, top, 2, 'Right islet');
  // Under the meeting place hangs a net, as at the circus: it throws whoever comes short up past the arms again and on to the second wheel. That costs him two seconds, not the section.
  // (Only there: between the second and the third wheel there are arms overhead all the time, and a net would only throw him against them.)
  c.net('Safety net', m.mid - .5, top - 7.5, { u: -1.5, wide: 17, long: 12, bounce: 39, low: true }); // (a little to the left: that is where the arms are going)
  // The second floor turns under a crab that stays where it is: one Spin sends it into the two boxes behind it.
  c.foe('grunt', h2 + 2.8, 0, top, 'Crab over the second wheel', { range: .8, speed: 1 });
  c.row(h2 + 5.4, 0, top, 2, { nm: 'Over the second wheel' }); // (the crab stands three metres past the place where the net sets down whoever has only held forward)
  // Fruit hangs where the arms meet: that is the place to be. And in a curve over the first and the third wheel, half a second apart, where the arm he has walked out on carries him round to it: it shows which way the wheel turns.
  for (const s of [near, m.mid - 1, h3 + R]) c.fruitLine([[s - .8, 0, top + .9], [s + 1, 0, top + 1.6], [s + 2.8, 0, top + .9]], 'Over the gap');
  for (const h of [h1, h3]) c.fruitLine([58, 45, 32, 19].map((q, i) => [h + Math.cos(rad(q)) * (7.4 + i * .9), Math.sin(rad(q)) * (7.4 + i * .9), top]), 'Carried round');
  c.deck('Far quay', far, lip, 14, top); c.lip(lip, 14, top);
  m.nets = [[lip + 5.5, top - 1.7], [lip + 23.5, 23.8, -2.6, { bounce: 44 }]]; // (one and a half more than a plain rider needs, for whoever comes from the column at its side)
  const f = c.nets('Pinwheel nets', m.nets, { last: [land + 4, high] });
  m.column = c.column(f[0], -1); // (the net lies a little to the left, and the column to the left of that: who forgets to steer comes down well clear of it)
  c.deck('High landing', land, m.slide, 14, high);
  // The first Nitro: two gates across the ice, their lanes on opposite sides and two seconds apart, both seen from the deck above. Eight metres are clear in each,
  // and in the middle of them stands a stack: straight at it with a Spin is the best line, and there is room on either side of it for whoever has none. It keeps nearly five metres from the Nitro, which a Spin sets off from two. (A stack, not a row: a single box on a slope this steep is run up on to, its lid is hardly over his feet a metre before it.)
  const y = c.slick('Pinwheel slide', m.slide, m.end, { from: high, to: m.out, wide: 15 }), bank = c.lean(m.slide, m.end), on = (s, u) => y(s) - Math.tan(rad(bank(s))) * u;
  m.gates = [[m.slide + 24, 1], [m.slide + 54, -1]];
  for (const [s, e] of m.gates) { const h = rad(c.plan.at(s).h), d = BOX / Math.max(Math.abs(Math.cos(h)), Math.abs(Math.sin(h))); for (let u = 1; u < 7.1; u += d) c.box(s, -e * u, on(s, -e * u) + .1, 'nitro', 'Nitro gate'); c.pack(s, e * 3.8, y, { rows: [1, 1], bank, nm: 'In the gate' }); } // (boxes stay square to the world, so on the bend they are set as much wider as it lies aslant)
  c.fruitLine([[3, .6], [8, 1.5], [13, 2.4], [18, 3], [30, 2.6], [35, 1.3], [40, -.4], [45, -2], [58, -2.6], [63, -1.6]].map(([s, u]) => [m.slide + s, u, on(m.slide + s, u)]));
}
/** The wheel whose very middle turns: its floor is cut into light and dark, so that he sees it go round under what stands still over it. */
function roulette(c, nm, s, top, { spin, turn }) {
  const m = new Solid(1), n = 8, ring = RING[0]; for (let i = 0; i < n; i++) { const k = shade(C.spin, i % 2 ? .3 : .12); m.disc(.05, ring, k, { from: i * 360 / n - 22.5, to: (i + 1) * 360 / n - 22.5, trim: k, n: 32, rise: .02 }); }
  for (let i = 0; i < ARMS; i++) m.arm(i * 360 / ARMS, Math.sqrt(ring ** 2 - WIDE ** 2 / 4) - .05, R, WIDE, i % 2 ? shade(C.spin, -.12) : C.spin);
  c.machine(nm, s, top, m, { spin, yaw: c.yaw(s) - turn });
}
/** What a hop from (x, z), `k` seconds from now, would bring him down on: the floor round a wheel's hub, or one of its arms, as far in as he can get. Told as the place itself, so many seconds from now. */
const HOP = .57, FAR = 4.8, lag = b => (5 + b.late) / 60;
const floor = (b, v, ring = 6.6, wide = WIDE) => (x, z, k) => {
  const [cx, cz] = b.spot(v), d = Math.hypot(cx - x, cz - z), r = d - FAR; if (r < ring - .8) return () => [cx + (x - cx) / d * r, cz + (z - cz) / d * r];
  const e = wide / 2 - 1.2; for (const [r, w] of [[8, 0], [9, 0], [10, 0], [9.5, 1], [9.5, -1], [10.8, 0], [10.8, 1], [10.8, -1]]) for (let i = 0; i < ARMS; i++) { // (`w`: on the near half of the arm, when its middle is too far)
    const q = 2 * Math.PI * i / ARMS, at = t => b.spot(v, Math.sin(q) * r + Math.cos(q) * e * w, -Math.cos(q) * r + Math.sin(q) * e * w, t), p = at(HOP + k); if (Math.hypot(p[0] - x, p[1] - z) < FAR) return at; }
};
/** He goes on with `walk` until there is something to hop to, and hops. As anybody does he allows for the way he still makes before he is off the floor; in the air he keeps steering for the place. */
function* across(b, there, walk) {
  let to, t = 0; yield* b.until(() => { const k = lag(b); return to = there(b.p.pos.x + (b.p.lastVelX ?? 0) * k, b.p.pos.z + (b.p.lastVelZ ?? 0) * k, k); }, walk, 480, 'something to hop to');
  const off = b.miss(.5), whole = HOP + lag(b), go = () => { const [x, z] = to(Math.max(0, whole - t++ / 60)); return b.toward(x + off, z, { full: .6 }); };
  yield* b.jump(go); yield* b.land(go);
}
/** On to the first wheel: up to the edge, and along it a little way towards the arm that is coming. */
function* board(b, m, w) {
  yield* b.go(m.near - 6, 0);
  yield* across(b, floor(b, w), () => { let u = 0; const arm = b.armFor(w, ARMS, 180, 1), q = 2 * Math.PI * arm.i / ARMS, [x, z] = b.spot(w, Math.sin(q) * 11, -Math.cos(q) * 11, 1), s = b.plan.station(x, z, b.s), [cx, cz] = b.plan.world(s, 0), [rx, rz] = b.plan.world(s, 1); u = (x - cx) * (rx - cx) + (z - cz) * (rz - cz); return b.to(m.near - .9, Math.max(-5, Math.min(5, u))); });
}
/** Off a wheel. Out on the arm that will be the next to point on down the course; if there is going to be something to hop to when he comes to its end he runs on, otherwise he slows down and lets himself be carried
 * there. When it has gone by without anything he walks back in and takes the next. `beside`: another wheel whose arms go by; he keeps to the side of his own arm where the nearest of them is. */
function* over(b, w, there, { beside, end = R - 1.3, wait = 60 } = {}) {
  const ahead = (i, t) => (b.bearing(w, i, ARMS, t) * Math.sign(w.spin) + 720) % 360, choose = (slack = 12) => { let arm = 0, best = 999; for (let i = 0; i < ARMS; i++) { const left = (ahead(i, .7) + slack) % 360; if (left < best) { best = left; arm = i; } } return arm; };
  let arm = choose(); const [cx, cz] = b.spot(w), on = (r, side, t) => { const a = 2 * Math.PI * arm / ARMS; return b.spot(w, Math.sin(a) * r + Math.cos(a) * side, -Math.cos(a) * r + Math.sin(a) * side, t); };
  yield* across(b, there, () => {
    const past = 360 - ahead(arm, 0); if (past > wait && past < 180) arm = choose(-20);
    const dx = b.p.pos.x - cx, dz = b.p.pos.z - cz, r = Math.hypot(dx, dz), left = end - r, k = Math.max(0, left) / 9 + lag(b), q = Math.min(end, r + 2.2), [ax, az] = on(10, 0, 0); let side = 0;
    if (r > 5 && dx * (ax - cx) + dz * (az - cz) < .7 * r * 10) return b.toward(cx + dx / r * (r - 3), cz + dz / r * (r - 3)); // (not across the water)
    if (beside && r > 6) { const near = e => { const [x, z] = on(q, e, .6); let d = 99; for (let i = 0; i < ARMS; i++) { const g = 2 * Math.PI * i / ARMS, p = b.spot(beside, Math.sin(g) * 9, -Math.cos(g) * 9, .6); d = Math.min(d, Math.hypot(p[0] - x, p[1] - z)); } return d; }; side = near(1) < near(-1) ? 1.6 : -1.6; }
    if (left < 0 && !side) return {};
    return b.toward(...on(q, side, .12), { pace: left > 2.4 || there(...on(end + .2, side, k), k) ? 1 : .45 });
  });
}
/** Through both gates, `out` metres from the middle. */
function* weave(b, m, out) {
  const [[s, e], [z, f]] = m.gates; yield* b.go(m.slide - 1, e * 1.6);
  yield* b.go(s + .8, e * out, { ahead: 7 }); yield* b.go(z + .8, f * out, { ahead: 7 }); yield* b.go(m.end + 3, 0);
}
/** Somewhere on an islet, coming from (x, z). */
const isle = (b, [s, u]) => (x, z) => { const [cx, cz] = b.plan.world(s, u), d = Math.hypot(cx - x, cz - z), r = Math.max(0, d - FAR); if (r < 1.9) return () => [cx + (x - cx) / d * r, cz + (z - cz) / d * r]; };
const quay = (b, m) => (x, z) => { const at = b.plan.world(m.far + .8, Math.max(-5.5, Math.min(5.5, b.u))); return Math.hypot(at[0] - x, at[1] - z) < FAR && (() => at); };
/** From the first wheel to the second: tip to tip, or, when he is too late for that (or wants the boxes), by the islet that the same arm comes to next. */
function* handing(b, m, w1, w2, late) {
  const tip = floor(b, w2, RING[0]), side = isle(b, m.left); yield* over(b, w1, (...at) => !late && tip(...at) || side(...at)); if (b.u > m.left[1] + 4) return;
  yield* b.until(() => b.p.grounded && Math.abs(b.u - m.left[1]) < .4, () => b.to(...m.left), 60); yield* b.hold({ spin: true }, 4); yield* across(b, tip, () => b.to(m.left[0] + 1.4, m.left[1] + 1.2));
}
/** In along whatever arm he has come down on: straight for the hub, not across the corner. */
function* inward(b, hub) { yield* b.until(() => Math.hypot(b.s - hub, b.u) < 2, () => b.to(hub, 0), 240, 'the hub'); }
export function* ride(b, m) {
  const [w1, w2, w3] = [m.w1, m.w2, m.w3].map(b.mover);
  yield* board(b, m, w1); yield* b.go(m.h1 - 1.5, 0); yield* b.go(m.h1 + 1, 1.6);
  yield* handing(b, m, w1, w2);
  yield* b.go(m.h2 + 3, 0);
  yield* over(b, w2, floor(b, w3, RING[1], SLIM), { beside: w3 });
  yield* inward(b, m.h3); yield* b.go(m.h3 + 1, 1.6);
  yield* over(b, w3, quay(b, m), { end: R - 1, wait: 35 });
  yield* nets(b, m); yield* weave(b, m, 3.2);
}
function* nets(b, m, side) {
  yield* b.off(m.lip);
  for (const [i, [s, , u = 0]] of m.nets.entries()) { const k = i === 1 && side; yield* b.net(() => k ? b.plan.world(k.s, k.u + 1.2) : b.plan.world(s, u), { held: b.held, spinAt: k ? k.y + 11 : undefined }); }
  yield* b.down(() => b.plan.world(m.land + 3.5, 0));
}
/** Both islets by staying on the arm, and the column beside the second net. */
export function* boxes(b, m) {
  const [w1, w2, w3] = [m.w1, m.w2, m.w3].map(b.mover);
  yield* board(b, m, w1);
  yield* b.go(m.h1 - 1.5, 0); yield* b.go(m.h1 + 1, 1.6);
  yield* handing(b, m, w1, w2, true);
  yield* b.go(m.h2 + 4, 0);
  yield* over(b, w2, isle(b, m.right)); yield* b.until(() => b.p.grounded && Math.abs(b.u - m.right[1]) < .4, () => b.to(...m.right), 60);
  yield* b.hold({ spin: true }, 4); yield* across(b, floor(b, w3, RING[1], SLIM), () => b.to(m.right[0] + 1, m.right[1] - 1.4));
  yield* inward(b, m.h3); yield* b.hold(() => ({ ...b.to(m.h3, 0), spin: true }), 4); yield* b.go(m.h3 + 1, 1.6); yield* over(b, w3, quay(b, m), { end: R - 1, wait: 35 });
  yield* nets(b, m, m.column); yield* weave(b, m, 3.5);
}
