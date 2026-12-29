// 12 · HARBOUR SCISSORS. Blades that open and close, seen first from above and then from the floor.
// A big net throws him over the first pair: two long blades that turn against each other about one post and cross every two seconds and a half. From up there he sees them shut and open under
// him, and in the middle of them the one place no blade reaches, with a box of many hits on it. That is where he comes down. Held forward, the box throws him on over the blades and he is nearly
// out; let go of the stick and he can dance on it while they close round him. Then the second pair, on foot and from in front: the blade that turns the one way is low, the one that turns the
// other passes over his head. Hop the low one, and keep your feet on the floor for the high one. On top of its mast stands a life. A blade never kills: it scoops him up and takes him round until he
// hops off, and that is what a mistake costs; only on the second stage there is something green on either side, where it would take him. Below lie nets for whoever leaves a stage. The slide says it
// a third time, at full speed: two sweepers, open left and then right.
import { BOX, Body, C, Solid, n2, paint, rad } from '../course.mjs';
import { level, next, slideAt, start } from '../path.mjs';

export const id = 'shears';
const R = 10.2, TIP = 10.7, CALM = 2.7, SPIN = 72, BLADE = 1, HIGH = .4, UP = 28; // (at 72 degrees a second the blades cross every two seconds and a half; from the middle to the rim he needs one)
/** A blade is a hand's breadth lower than half a metre: so it slides in under whoever it meets, and he stands on it and is taken round until he hops or walks off. (Anything higher pushes him along with its side, and as
 * long as the side of a moving thing touches him in the game he neither falls nor rises: whoever was met by a blade of 95 centimetres in the middle of a hop hung on it for whole turns, Jump or no Jump.)
 * They reach half a metre over the rim, which leaves no place to stand but the middle. The blades are curved a little, tips behind: that shows which way they go. How many degrees they lag behind the root at a radius: */
const HOOK = 10, lag = r => Math.tan(rad(HOOK)) * Math.log(Math.max(CALM, r) / CALM) * 180 / Math.PI;
export function build(c) {
  const a = start(id), top = level(id), lip = a + 14, one = a + 36.5, two = a + 63.5, ice = a + 81, bend = slideAt(id), end = next(id), out = level('fingers');
  const m = c.section(id, 'Harbour scissors', a, { lip, one, two, ice, bend, end, first: ['First blade', 'Second blade'], low: 'Low blade', high: 'High blade', mast: UP + 3 });
  c.deck('Scissors quay', a, lip, 14, top, { color: C.rest }); c.check(a + 5, top, 'Harbour scissors'); c.lip(lip, 14, top);
  // The throw: 21 metres on and ten up, so high that he looks straight down into the blades. The net reaches in under the rim of the stage: who falls short of it falls on ropes.
  m.nets = [[lip + 6.5, top - 1.7, 0, { wide: 12, long: 13 }]];
  c.nets('Into the scissors', m.nets, { last: [one, UP + 1.2] });

  // The first stage. In its middle three boxes in a row across the way, the middle one good for five bounces: a target as wide as an ordinary aim.
  c.round('First stage', one, UP + .02, R, { color: C.deck, n: 36 }); c.axle('First stage · post', one, UP - 1.2, 2.4);
  calm(c, one, UP + .02);
  for (const [i, nm] of m.first.entries()) sickle(c, nm, one, UP + .08 + HIGH, { spin: i ? -SPIN : SPIN });
  c.row(one, 0, UP + .02, ['wood', 'multihit', 'wood'], { nm: 'In the middle of the scissors' });
  c.deck('Between the stages', one + 8.9, two - 8.9, 10, UP, { color: C.rest }); // (nothing stands on it: this is where he looks at the second pair)

  // The second: nobody can stand in its middle, a mast fills it. Beside its foot, inside the low blade, a steel arrow: Jump held on it carries him up to the life on the mast, past the high blade.
  c.round('Second stage', two, UP + .02, R, { color: C.deck, n: 36 }); c.axle('Second stage · post', two, UP - 1.2, 2.4);
  c.round('Mast', two, m.mast, 1, { color: C.rock2, thick: 3, n: 14 });
  sickle(c, m.low, two, UP + .08 + HIGH, { spin: SPIN, ends: 3, r0: 2.4 });
  sickle(c, m.high, two, UP + 2.95, { spin: -SPIN, r0: .6, high: .5, roof: .12, colour: C.spin, turn: 90 }); // two metres forty clear under it: who stands is not touched, not even on top of a low blade, but who hops knocks his head on it. Its sides lean in like a roof, so that it cannot carry him off in the air
  // What the low blade takes him round to: two green boxes on a bracket on either side, just high enough for the blade to pass under them. It is a good second from the front to there, and two and a half metres from the way round the mast.
  for (const e of [-1, 1]) { bracket(c, two, e); for (const k of [0, 1]) c.box(two, e * (6.6 + k * BOX), UP + .7, 'nitro', `${e < 0 ? 'Left' : 'Right'} of the second blades`); }
  c.box(two, 0, m.mast, 'life', 'On top of the mast'); c.box(two, 1.65, UP + .02, 'metalbounce', 'Step beside the mast');
  c.fruitLine([[-7.5, .8], [-4.6, 2.3], [-1.6, 3.3], [1.6, 3.3], [4.6, 2.3], [7.5, .8]].map(([s, u]) => [two + s, u, UP]), 'Round the mast');
  c.mark('As far as the second blades reach', [[[two - TIP - .75, -5], [two - TIP - .75, 5], [two - TIP - .4, 5], [two - TIP - .4, -5]]], C.red, UP);
  c.deck('Behind the blades', two + 8.9, ice, 12, UP); c.pile(two + 11.9, 0, UP, 2, 'Behind the blades');

  // Whoever comes off a stage lands on one of these, nine and a half metres lower, and is thrown back up beside it. They reach in under it as far as the corners between the round floor and the straight ones,
  // and touch each other and the first net, so that nobody falls past them, whichever way he goes over the rim.
  for (const [s, nm] of [[a + 39.25, 'first'], [a + 63.75, 'second']]) for (const e of [-1, 1]) c.net(`${e < 0 ? 'Left' : 'Right'} of the ${nm} stage`, s, UP - 9.5, { u: e * 11.2, wide: 12, long: 24.5, bounce: 45, low: true });

  // The slide: two sweepers on its straight, so set against each other that the second is open on the other side when he gets there. Wherever he goes through the first, his way to the second
  // crosses the middle half-way between them: there stand two boxes, and two more where the bend has carried him back to the middle. A pair for the greedy behind the first sweeper, in the
  // way that is about to close, and one on the inside of the bend.
  const y = m.y = c.slick('Sweeper slide', ice, end, { from: UP, to: out, wide: 13 }), lean = m.lean = c.lean(ice, end), on = (s, u) => y(s) - Math.tan(rad(lean(s))) * u; m.sweeps = [];
  for (const [i, [s, phase]] of [[ice + 14, 0], [ice + 46, -.31]].entries()) sweeper(c, m, `Sweeper ${i + 1}`, s, phase); // (he needs two seconds and a fifth from the one to the other, a little more than half their round)
  m.middle = [[ice + 27.5, 'Between the sweepers'], [bend + 23, 'In the bend']]; for (const [s, nm] of m.middle) c.stack(s, 0, y(s), 2, nm); // (thirteen metres to come back to the middle, eighteen to be over again)
  m.rows = [[ice + 16.2, -2.7, 'Behind the first sweeper'], [bend + 40, -3, 'Inside of the bend']];
  for (const [s, u, nm] of m.rows) for (const e of [-.576, .576]) c.box(s, u + e, on(s, u + e), 'wood', nm);
  c.fruitLine([[4, 0], [8, 0], [30, .5], [34, 1.3], [38, 2.1], [51, 1.8], [55, 1], [59, .4], [68, -.6], [72, -1.4], [76, -2.2]].map(([s, u]) => [ice + s, u, on(ice + s, u)]), 'From one open side to the other');
}
/** The middle of the first stage: a paler floor as far as no blade reaches, and the post the blades turn on. */
function calm(c, s, y) {
  const n = 28, ring = r => Array.from({ length: n }, (_, i) => [s + Math.cos(2 * Math.PI * i / n) * r, Math.sin(2 * Math.PI * i / n) * r]);
  c.mark('No blade comes here', [ring(CALM - .25)], C.rest, y, .03);
  const o = ring(CALM - .05), i = ring(CALM - .4); c.mark('What the blades hang on', o.map((p, k) => [p, o[(k + 1) % n], i[(k + 1) % n], i[k]]), C.spin, y, .04);
}
/** A blade with one, two or three ends, its top at `top`. `spin` as everywhere: with a positive one its near end goes past him from left to right. `roof`: how wide it still is on top, for one whose sides lean in. */
function sickle(c, nm, s, top, { spin, ends = 2, r0 = CALM, high = HIGH, roof = BLADE, colour = C.red, turn = 0 }) {
  const m = new Solid(high), n = 8, g = Math.sign(spin), at = (e, r, w) => { const q = rad(e * 360 / ends + g * lag(r)), d = q + g * rad(r > CALM ? HOOK : 0); return [Math.sin(q) * r + Math.cos(d) * w, -Math.cos(q) * r + Math.sin(d) * w]; };
  const quad = (p, tint, list, out) => { const [a, b, , d] = p, u = b.map((v, i) => v - a[i]), v = d.map((k, i) => k - a[i]), x = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], flip = x[0] * out[0] + x[1] * out[1] + x[2] * out[2] < 0, base = m.v.length / 3;
    for (const [px, py, pz] of p) { m.v.push(n2(px), n2(py), n2(pz)); m.c.push(...paint(tint)); } list.push(...(flip ? [base, base + 2, base + 1, base, base + 3, base + 2] : [base, base + 1, base + 2, base, base + 2, base + 3])); };
  const y = high / 2, up = ([x, z]) => [x, y, z], down = ([x, z]) => [x, -y, z]; // (one clean body from root to tip, with no walls inside it)
  for (let e = 0; e < ends; e++) for (let i = 0; i < n; i++) {
    const a = r0 + (TIP - r0) * i / n, b = r0 + (TIP - r0) * (i + 1) / n, tint = i % 2 ? C.white : colour, k = roof / 2, h = BLADE / 2, q = rad(e * 360 / ends + g * lag(a)), side = [Math.cos(q), 0, Math.sin(q)], out = [Math.sin(q), 0, -Math.cos(q)];
    quad([up(at(e, a, -k)), up(at(e, b, -k)), up(at(e, b, k)), up(at(e, a, k))], tint, m.top, [0, 1, 0]);
    quad([down(at(e, a, -h)), down(at(e, b, -h)), down(at(e, b, h)), down(at(e, a, h))], tint, m.rest, [0, -1, 0]);
    for (const w of [-1, 1]) quad([up(at(e, a, w * k)), up(at(e, b, w * k)), down(at(e, b, w * h)), down(at(e, a, w * h))], tint, m.rest, side.map(v => v * w));
    if (!i) quad([up(at(e, a, -k)), up(at(e, a, k)), down(at(e, a, h)), down(at(e, a, -h))], tint, m.rest, out.map(v => -v)); if (i === n - 1) quad([up(at(e, b, -k)), up(at(e, b, k)), down(at(e, b, h)), down(at(e, b, -h))], tint, m.rest, out);
  }
  c.machine(nm, s, top, m, { spin, yaw: n2(c.yaw(s) - turn) });
}
/** What the green boxes hang on: a hook from the side of the stage, out round the tips of the blades and back in over them. Only to be seen. */
function bracket(c, s, e) {
  const b = new Body(`Bracket ${e < 0 ? 'left' : 'right'} of the second blades`, { group: c.group }), yaw = -c.plan.at(s).h, at = (u, y) => { const [x, z] = c.plan.world(s, e * u); return [x, y, z]; };
  b.box(at(10.7, UP - .9), [1.4, .3, .5], yaw, C.rock2); b.box(at(11.25, UP - .15), [.3, 1.8, .5], yaw, C.rock2); b.box(at(8.6, UP + .63), [5.3, .13, .5], yaw, C.rock2); c.put(b.emit({ castShadow: false, scenerySolid: false, edgeGrinding: false }));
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
      const S = hub - b.s, U = -b.u, ds = s1 - b.s, du = u1 - b.u, l = Math.hypot(ds, du) || 1, on = (S * ds + U * du) / l, off = (S * du - U * ds) / l; if (!high.length || on < 0 || on > l || Math.abs(off) > 2.6) return b.to(s1, u1);
      const g = Math.atan2(-U, -S) + (off > 0 ? -1 : 1) * (Math.hypot(S, U) < 4 ? .9 : .3); return b.to(hub + Math.cos(g) * 3.4, Math.sin(g) * 3.4); };
    if (b.p.grounded && low.some(q => near(slow + .3, q) < .95 || near(slow + .22, q) < .95)) {
      if (!high.some(q => [.05, .2, .35, .5].some(t => near(slow + t, q, true) < 1.1))) { yield* b.jump(go); for (let k = 0; k < 50 && !(k > 2 && b.p.grounded); k++) { if (b.p.pos.y < UP - 2) throw OFF; yield go(); } slow = (b.late + 5) / 60 + b.miss(.08); continue; }
    }
    yield go();
  }
  throw Error(`station ${s1} never came: ${b.at()}`);
}
/** Swept off: he comes down on the net on that side and steers back on to the stage. */
function* back(b, m) { const hub = b.s < (m.one + m.two) / 2 ? m.one : m.two, e = b.u < 0 ? -1 : 1; yield* b.net(() => b.plan.world(hub + Math.max(-9, Math.min(9, b.s - hub)), e * 13)); yield* b.down(() => b.plan.world(hub === m.one ? m.one : hub - R - 2, 0), { spin: 9 }); return hub; }
/** Tries a stage again for as long as he is swept off it. */
function* stage(b, m, way) { for (let i = 0; i < 4; i++) try { yield* way(); return; } catch (e) { if (e !== OFF) throw e; yield* back(b, m); } throw Error(`came off the stage four times: ${b.at()}`); }

const LOW = m => m.first.map(q => [q, 2]), SECOND = m => [[m.low, 3], [m.high, 2, true]], HOOKED = lag(TIP) / SPIN; // (seconds from the root of a blade to its tip)
/** Caught in the air: a blade that meets him there takes him along at the height where he is, and he hits Jump again, as anybody would. */
const caught = b => { let y = 0, n = 0; return i => { n = !b.p.grounded && Math.abs(b.p.pos.y - y) < .02 ? n + 1 : 0; y = b.p.pos.y; return n > 5 + b.late && i % 12 < 3; }; };
/** Down into the middle of the first pair, on to the box. While the blades are about to close in front of him he lets go of the stick and lets it throw him up once more; when they have just crossed he holds forward and
 * is over them and nearly out. `dance`: he stays until all three boxes are gone. Whoever has missed the boxes stands in the middle, looks, and runs out behind the blades. */
function* first(b, m, dance) {
  const left = () => comes(b, m.first[0], 2, 0), x = b.miss(.8), z = b.miss(.8), mid = o => ({ ...b.to(m.one, 0, { dead: .1, full: .9, ...o }), spin: false }), thrown = () => b.p.vVel > 5 && b.p.pos.y > UP + .5 && b.p.pos.y < UP + 4; let fell = b.p.grounded, tug = caught(b);
  yield* b.until(() => { fell ||= b.p.vVel < -20; return fell && (b.p.grounded || thrown()); }, () => { const [p, q] = b.plan.world(m.one, 0); return { ...b.fly(p + x, q + z, UP + 1), spin: false }; }, 300, 'the middle of the scissors');
  for (let n = 0; n < 7 && !b.p.grounded; n++) { // (once for every time the box throws him up)
    const go = !dance && (n > 3 || !(left() > .4 && left() < 1.15)); let down = false; tug = caught(b);
    yield* b.until(() => { down ||= b.p.vVel < -3; return down && (b.p.grounded || thrown()); }, i => ({ ...(go ? { ...b.to(m.one + 12, 0), spin: false } : mid()), jump: tug(i) }), 300, 'a landing');
  }
  if (dance && b.level.crates.some(q => q.alive && Math.abs(q.mesh.position.y - UP - .6) < .2 && Math.hypot(q.mesh.position.x - b.plan.world(m.one, 0)[0], q.mesh.position.z - b.plan.world(m.one, 0)[1]) < 2)) yield* b.hold({ spin: true }, 4);
  if (Math.hypot(b.s - m.one, b.u) < CALM) yield* b.wait(() => left() > 1.3 - HOOKED && left() < 180 / SPIN - .06); // (outwards he runs behind the crossing)
  yield* across(b, m.one, [m.one + R + 1.4, 0], LOW(m));
}
/** Past the mast on the side the low blade goes. `up`: by way of the arrow, up to the life. */
function* second(b, m, up) {
  const left = () => comes(b, m.low, 3, 180);
  yield* b.go(m.two - R - 3.2, 0); yield* b.wait(() => left() > .6 && left() < 120 / SPIN - HOOKED);
  if (up) for (let i = 0; i < 5 && b.level.crates.some(q => q.life && q.alive && Math.abs(q.mesh.position.y - m.mast - .6) < 1); i++) {
    yield* across(b, m.two, [m.two - 4.6, 1.65], SECOND(m), { close: .7 });
    yield* b.wait(() => ![0, .3, .6, .9].some(t => [0, 1].some(k => Math.abs(((b.bearing(b.mover(m.high), k, 2, t) - 90 + 540) % 360 + 360) % 360 - 180) < 34)), 200, 'the high blade to pass'); // (it must not be over the arrow as he goes up)
    yield* b.jump(() => b.to(m.two, 1.65)); yield* b.until(() => b.p.vVel > 15 || b.p.grounded, () => ({ ...b.to(m.two, 1.65), jump: true, spin: false }), 60, 'the arrow');
    if (b.p.grounded) continue; yield* b.until(i => i > 4 && (b.p.grounded || b.p.vVel > 0 && b.p.pos.y > m.mast), () => ({ ...b.to(m.two, 0), jump: b.p.vVel > 0, spin: false }), 90, 'the top of the mast');
    yield* b.land(() => b.to(m.two + 4, .4));
  } else yield* across(b, m.two, [m.two - 1, 3.4], SECOND(m));
  yield* across(b, m.two, [m.two + R + 1.2, 0], SECOND(m));
}
/** Where a sweeper will be when he gets there, metres to the right of the middle. */
const sweep = (b, q, t = Math.max(0, q.s - b.s) / Math.max(8, Math.hypot(b.p.lastVelX, b.p.lastVelZ))) => { const k = b.mover(q.nm), [x, z] = b.plan.world(q.s, 0), h = rad(b.plan.at(q.s).h), at = (k.mesh.position.x - x) * Math.cos(h) + (k.mesh.position.z - z) * Math.sin(h), dv = (k.lastDelta.x * Math.cos(h) + k.lastDelta.z * Math.sin(h)) * 60, w = Math.PI / 2; return at * Math.cos(w * t) + dv / w * Math.sin(w * t); };
/** Past the sweepers on whichever side is open, through the middle between them, and round the bend. `all`: with every pair on the way; he waits on the deck until the first way to open is the one with the boxes. */
function* down(b, m, all) {
  if (all) { yield* b.go(m.ice - 4, 0); yield* b.wait(() => sweep(b, m.sweeps[0], 2) > 2.6); }
  for (const [i, q] of m.sweeps.entries()) {
    let side = 0; yield* b.go(q.s + (i ? 4 : all ? 2 : 1), () => { const at = sweep(b, q); if (b.s < q.s && (!side || Math.abs(at) > .8)) side = at > 0 ? -1 : 1; return side * (all && !i ? 2.3 : Math.max(2.4, Math.min(3.4, 4.7 - Math.abs(at)))); }, { ahead: 6 });
    yield* b.go(m.middle[i][0] + .5, 0, { ahead: 6 });
  }
  yield* b.go(m.bend + 41, all ? -3 : -1.4); yield* b.go(m.end + 3, 0);
}
export function* ride(b, m) {
  yield* b.off(m.lip); yield* b.net(() => b.plan.world(m.nets[0][0], 0), { held: b.held });
  yield* stage(b, m, () => first(b, m)); yield* stage(b, m, () => second(b, m));
  yield* b.go(m.ice, 0); yield* down(b, m);
}
/** The dance in the middle of the first pair, and up the mast of the second. */
export function* boxes(b, m) {
  yield* b.off(m.lip); yield* b.net(() => b.plan.world(m.nets[0][0], 0));
  yield* stage(b, m, () => first(b, m, true)); yield* stage(b, m, () => second(b, m, true));
  yield* down(b, m, true);
}
