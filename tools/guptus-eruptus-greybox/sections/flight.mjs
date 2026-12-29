// What the four flights share: the faces that stop him, the rock they belong to, the light on their edges, the line he flies, and how he is flown.
//
// He hangs from a pendulum that goes on at 18 m/s. The stick leans it, up to 7.5 m to a side and 4 m up with it; Jump lifts him 3.4 m more. Lower than the line he never is.
// Everything here is placed at a station s, u metres to the right of the line and v metres over it.
import { clamp, hash, lerp, n2, rad, range, shade } from '../kit.mjs';
import { PAINT, facets, shine } from '../look.mjs';
import { BEATS } from './tune.mjs';

export const BEAT = 1.6, BAR = 3.2, PACE = 18, LEFT = -1, RIGHT = 1;
/** How high a gate is closed, over the line. Half a lean with Jump held down carries him along 3.9 m up: at that height he glided over every gate without playing one of them. */
export const OVER = 4.5;
/** Metres past the bar, or past a slab, at which he is on beat b after the ONE he was let go on: he passes metre d at d / 18 + .65 s. */
export const on = b => Math.round((28.8 * b - 13) * 10) / 10;

// --- what stops him ------------------------------------------------------------------------------------------------------
/**
 * A face across his way from u = a to u = b, `low` to `high` over the line. Nobody sees it: the body it belongs to is drawn round it. Only the lowest metre of him
 * can hit it, but his head hangs 3.5 m over his soles: what he goes *under* is therefore drawn higher than its face, or he would fly with his head through the rock.
 */
export function face(c, nm, s, a, b, low = -6, high = OVER, w = 1.5) {
  const p = c.p(s, a, { lift: low }), q = c.p(s, b), rise = n2(high - low);
  return c.put({ t: 'wallpath', nm, p, pts: [[0, 0, 0, 0], [n2(q[0] - p[0]), n2(q[2] - p[2]), 0, 0]], w, rise, collisionHeight: rise, invisible: true });
}
/** His way closed from one side to `e` metres past the middle. Over OVER it goes on, to 7.6 m, only where he can swing up to it: so he sees the next gate over this one. */
export function closed(c, nm, s, side, e) {
  const u = v => -side * v; face(c, nm, s, u(-14), u(e)); face(c, `${nm} · above`, s, u(-14), u(Math.min(e, -4)), OVER, 7.6);
  return e > 4 ? face(c, `${nm} · above`, s, u(4), u(e), OVER, 7.6) : c;
}
/** The same for a wall that he passes along, from a to b: a front, a back, and between them the long side. That he kicks off and loses nothing. */
export function closedAlong(c, nm, a, b, side, e) {
  closed(c, `${nm} · front`, a, side, e); closed(c, `${nm} · back`, b, side, e);
  const u = -side * (e - .5), o = c.p(a, u, { y: c.h((a + b) / 2) - 12 });
  return c.put({ t: 'wallpath', nm: `${nm} · side`, p: o, pts: range(a, b, 2).map(s => { const q = c.p(s, u); return [n2(q[0] - o[0]), n2(q[2] - o[2]), 0, 0]; }), w: 1, rise: 23, collisionHeight: 23, invisible: true });
}

// --- the rock -------------------------------------------------------------------------------------------------------------
/** What closes his way from the left is dark, what closes it from the right is pale: so one gate never melts into the next. */
export const DARK = '#474c80', PALE = '#747aa8';
export const world = (c, s, u, v, ahead = 0) => c.square(s, u, ahead, c.h(s) + v), tone = (color, ...key) => shade(color, (hash('basalt', ...key) - .5) * .24);
/** A column of basalt standing at (s, u), `ahead` metres on: six-sided, `w` metres from flat to flat across his way, from `low` to `top`. */
export function column(b, c, s, u, w, low, top, { ahead = 0, color = DARK } = {}) {
  const r = w / Math.sqrt(3), at = range(30, 330, 60).map(a => { const [x, , z] = world(c, s, u + r * Math.cos(rad(a)), 0, ahead + r * Math.sin(rad(a))); return [x, z]; }), y = c.y0 + c.h(s);
  return b.prism(at, y + low, y + top, tone(color, s, u, ahead), { capBottom: low > -60 });
}
/** A field of columns `w` wide between two stations and two sides, each as high as `top(s, u)` says; none where it says nothing. */
export function columns(b, c, [s0, s1], [u0, u1], w, low, top, color) {
  const r = w / Math.sqrt(3), rows = Math.max(1, Math.round((s1 - s0) / (1.5 * r)));
  for (let i = 0; i < rows; i++) for (let u = u0 + w / 2 + (i % 2 ? w / 2 : 0); u + w / 2 < u1 + .01; u += w) { const s = s0 + r + i * 1.5 * r, t = top(s, u); if (t !== undefined) column(b, c, s, u, w, typeof low === 'function' ? low(s, u) : low, t, { color }); }
  return b;
}
/** A line through points, rounded off. */
export const through = (P, n = 4) => P.flatMap((p, i) => { if (i === P.length - 1) return [p]; const q = P[i + 1], a = P[i - 1] ?? p, d = P[i + 2] ?? q;
  return range(0, 1 - 1 / n, 1 / n).map(t => p.map((v, k) => .5 * (2 * v + (q[k] - a[k]) * t + (2 * a[k] - 5 * v + 4 * q[k] - d[k]) * t * t + (3 * v - a[k] - 3 * q[k] + d[k]) * t ** 3))); });
/** A column that lies or bends: its middle runs through the points `P`, [u, v], in the upright plane across his way at station s, `ahead` metres on. */
export function bent(b, c, s, P, w, { ahead = 0, color = DARK } = {}) {
  const r = w / Math.sqrt(3), tint = tone(color, s, ahead, ...P[0]), rings = P.map((p, i) => { const q = P[Math.min(P.length - 1, i + 1)], o = P[Math.max(0, i - 1)], l = Math.hypot(q[0] - o[0], q[1] - o[1]), n = [-(q[1] - o[1]) / l, (q[0] - o[0]) / l];
    return range(30, 330, 60).map(a => { const k = r * Math.cos(rad(a)); return world(c, s, p[0] + n[0] * k, p[1] + n[1] * k, ahead + r * Math.sin(rad(a))); }); });
  const hull = [], end = 6 * (rings.length - 1); for (let i = 0; i < end; i += 6) for (let k = 0; k < 6; k++) { const m = (k + 1) % 6; hull.push(i + k, i + 6 + k, i + 6 + m, i + k, i + 6 + m, i + m); }
  for (let k = 1; k < 5; k++) hull.push(0, k, k + 1, end, end + k + 1, end + k);
  return b.add(rings.flat(), hull, tint);
}
/** A bundle of such columns, `n` side by side and two rows deep: its front stands at station s, its middle runs along `P`, and their ends are not all of a length. */
export function bundle(b, c, s, P, n, w, { deep = 2, color = DARK, ragged = 1 } = {}) {
  const r = w / Math.sqrt(3), way = P.map((_, i) => { const q = P[Math.min(P.length - 1, i + 1)], o = P[Math.max(0, i - 1)], l = Math.hypot(q[0] - o[0], q[1] - o[1]); return [(q[0] - o[0]) / l, (q[1] - o[1]) / l]; });
  for (let j = 0; j < deep; j++) for (let i = 0; i < n - j % 2; i++) { const k = (i - (n - 1) / 2 + (j % 2) / 2) * w, back = ragged * hash('end', s, i, j), last = P.length - 1;
    bent(b, c, s, P.map(([u, v], m) => [u - way[m][1] * k - (m === last ? way[m][0] * back : 0), v + way[m][0] * k - (m === last ? way[m][1] * back : 0)]), w, { ahead: r - .75 + 1.5 * r * j, color }); }
  return b;
}
/**
 * A fin of harder rock across his way, thin and full of facets, to be drawn from both sides. `u(q)` leads from its free end, q = 0, inwards; `Q` lists where it is
 * measured, `low` and `top` say how far down and up it reaches there.
 */
export function fin(b, c, s, u, Q, low, top, color = DARK) {
  const rows = 6, last = Q.length - 1;
  const at = (i, j, side) => { const q = Q[i], k = hash('fin', s, i, j, side), rim = i === 0 || j === rows; return world(c, s, u(q) + (rim ? 0 : 1.2 * (k - .5)), lerp(low(q), top(q), j / rows), side * (.75 + 1.1 * (rim ? .1 : k))); };
  const quad = (p, q, r, t, ...key) => b.add([p, q, r], [0, 1, 2], tone(color, s, ...key)).add([p, r, t], [0, 1, 2], tone(color, s, ...key, 'b'));
  for (let i = 0; i < last; i++) {
    for (const e of [-1, 1]) for (let j = 0; j < rows; j++) quad(at(i, j, e), at(i + 1, j, e), at(i + 1, j + 1, e), at(i, j + 1, e), i, j, e);
    for (const j of [0, rows]) quad(at(i, j, -1), at(i + 1, j, -1), at(i + 1, j, 1), at(i, j, 1), i, j, 'edge');
  }
  for (let j = 0; j < rows; j++) quad(at(0, j, -1), at(0, j + 1, -1), at(0, j + 1, 1), at(0, j, 1), j, 'end');
  return b;
}
/** A straight bar of square section from one world point to another: a strut, a cable, a line of light. */
export function bar(b, A, B, w, color) {
  const d = B.map((v, i) => v - A[i]), l = Math.hypot(...d), [x, y, z] = d.map(v => v / l), flat = Math.hypot(x, z), side = flat > .01 ? [-z / flat, 0, x / flat] : [1, 0, 0], up = [side[1] * z - side[2] * y, side[2] * x - side[0] * z, side[0] * y - side[1] * x], k = w / 2;
  const ring = P => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([m, n]) => P.map((v, i) => v + k * (m * side[i] + n * up[i]))), [P, Q] = [ring(A), ring(B)];
  for (let i = 0; i < 4; i++) b.quad(P[i], P[(i + 1) % 4], Q[(i + 1) % 4], Q[i], color); return b.quad(P[3], P[2], P[1], P[0], color).quad(...Q, color);
}
/** The cool light on the edge that he goes past, over or under: from [u, v] to [u, v] on the front of a gate at station s. */
export const edge = (b, c, s, [u, v], [u2, v2], ahead = -.85) => bar(b, world(c, s, u, v, ahead), world(c, s, u2, v2, ahead), .34);
export const LIGHT = { ...shine(PAINT.edge), doubleSided: true };

// --- the line he flies ----------------------------------------------------------------------------------------------------
/**
 * Where a clean flight hangs: [station, u, v] for every step of it, when each key comes on its beat. The swing is the game's own (KiteSwing in
 * src/kiteRoute.ts, rope 9, swing 56). `stand`: from rest at the bar; otherwise he comes over the slab at full speed. `to`: where the flight ends.
 */
export function flown(keys, { stand = false, to = 225.4 } = {}) {
  const dt = 1 / 60, list = keys.map(([b, k]) => [b * BEAT, k]).sort((a, b) => a[0] - b[0]), most = rad(56), out = [];
  let s = stand ? 0 : 5, t = stand ? -dt : .6 + s / PACE, pace = stand ? 0 : PACE, lean = 0, jump = false, n = 0, a = 0, spin = 0, lift = 0;
  while (s < to) {
    for (; n < list.length && list[n][0] <= t + 1e-9; n++) { const k = list[n][1]; if (k[0] === 'J') jump = k === 'J+'; else lean = k === 'L' ? -1 : k === 'R' ? 1 : 0; }
    pace = Math.min(PACE, pace + 14 * dt); s += pace * dt; t += dt; const q = clamp((to - s) / 34, 0, 1), hold = q * q * (3 - 2 * q); // (over the last 34 m the kite brings him home)
    spin += (2.35 ** 2 * (most * .86 * lean * hold - a) - 4.7 * (.26 + (1 - hold) * .7) * spin) * dt; a += spin * dt; if (Math.abs(a) > most) { a = Math.sign(a) * most; spin *= .5; }
    lift += ((jump ? hold : 0) - lift) * (1 - Math.exp(-3.4 * dt)); out.push([s, 9 * Math.sin(a), 9 * (1 - Math.cos(a)) + 3.4 * lift]);
  }
  return out;
}
const along = (line, s) => { const i = clamp(line.findIndex(q => q[0] >= s), 1, line.length - 1), [a, b] = [line[i - 1], line[i]], t = clamp((s - a[0]) / (b[0] - a[0]), 0, 1); return [lerp(a[1], b[1], t), lerp(a[2], b[2], t)]; };
/**
 * What hangs on that line: fruit, one every 5 m from a to b at the height of his chest, and between them the `boxes`, [name, stations, kind], which whoever
 * flies clean breaks with his body.
 */
export function hang(c, line, a, b, boxes) {
  for (const [nm, at, kind = 'w'] of boxes) for (const s of at) { const [u, v] = along(line, s); c.boxes(s, kind, { u, lift: n2(v + .15), float: true, nm }); }
  const taken = boxes.flatMap(k => k[1]); return c.fruit(range(a, b, 5).filter(s => taken.every(q => Math.abs(q - s) > 2.6)).map(s => { const [u, v] = along(line, s); return [s, u, v + 1.1]; }), 'Fruit on the line');
}

// --- where he can stand ---------------------------------------------------------------------------------------------------
/** What throws him: a gust out of the rock under the tongue. It comes up before the lip on every ONE and flies out over his way, with him or without him. */
export function gust(c) {
  const hub = c.square(0, 0, 15, c.h(0) - 7), R = c.square(0, 1, 0, 0).map((v, i) => i === 1 ? 0 : v - c.p(0)[i]), N = [R[2], 0, -R[0]], wisps = []; // a wheel 11 m round, its axle across his way; R points right, N on
  for (let k = 0; k < 16; k++) {
    const roll = key => hash('gust', k, key), a = 2.5 + .055 * k + .05 * roll('a'), r = 9.5 + 3 * roll('r'), u = 4.4 * (roll('u') - .5), tip = a + .24 + .2 * roll('l'), w = .2 + .3 * roll('w');
    const P = (turn, far, side) => [N[0] * Math.cos(turn) * far + R[0] * side, Math.sin(turn) * far, N[2] * Math.cos(turn) * far + R[2] * side];
    wisps.push([P(a, r, u - w), P(a, r, u + w), P(tip, r, u)], [P(a, r - w, u), P(a, r + w, u), P(tip, r, u)], [P(a, r, u + w), P(a, r, u - w), P(a - .06, r, u)]);
  }
  c.put({ nm: 'Gust under the tongue', ...facets(wisps, { ...shine(PAINT.stripe), opacity: .55, doubleSided: true, turning: { axis: R.map(v => Math.round(v * 1e4) / 1e4), speed: -360 / BAR } }, [0, 0, 0]), p: hub.map(n2) });
}
/** Two stones beside his way that beat with the mountain, like the sills: while they stand he waits under the kite, and as they sink into the ground it takes him along. `y` is the ground over the start of the scene. */
export const posts = (c, s, u, y = 0) => { for (const side of [-1, 1]) c.mover('Starting post', s, { u: side * u, w: .9, l: .9, thick: 3, y: y + .92, amp: .9, at: BEAT, ...BEATS }); };
/** A slab: the flat head of a stack of basalt that comes up from `foot`, `r` metres round, `out` to the right. His checkpoint stands in the riding line, and its lamp lights as he rolls over it. */
export function slab(c, nm, foot, { r = 12, out = r } = {}) {
  c.add('platform', nm, 0, 0, { lift: -.5, s: [10, 1, 14], yaw: c.yaw(0), tex: 'solid', color: c.C.floor, edgeGrinding: false }).checkpoint(0).lamp(0, { aside: 6.4 }).voice(0, 0, { deep: 9 }); // (it knocks on ONE, just before his wheels touch it)
  posts(c, 5.6, 3.4); gust(c); // (whoever starts here again sees what he waits for)
  c.draw(`${nm} · its stack`, b => columns(b, c, [-r, r], [-r, out], 2.6, foot, (s, u) => { const q = Math.hypot(s, u); return Math.abs(u) < 5.5 && Math.abs(s) < 7.5 ? -1.04 : q > r ? undefined : -1.4 - 26 * clamp((q - 6) / 6, 0, 1) ** 2 - 7 * hash(nm, s, u); }));
  return c.draw(`${nm} · light round its edge`, b => { const at = [[-5, -7], [5, -7], [5, 7], [-5, 7]].map(([u, a]) => c.square(0, u, a, .02)); at.forEach((p, i) => bar(b, p, at[(i + 1) % 4], .22)); }, LIGHT);
}

// --- how he is flown -----------------------------------------------------------------------------------------------------
/**
 * By the clock, as a thumb does it. `keys`: [beat, key] counted from the ONE on which he left the bar or passed the slab: L and R lean, 0 lets go, J+ and J-
 * hold and let go of Jump. Standing under the kite after a restart he gives it the button it waits for.
 */
export function* byBeat(r, keys, to) {
  const { p } = r, waits = () => !p.kiteTowing || !p.kiteMotion.started || p.kiteDiagnostics.hold >= 0; r.say('fly by the beat');
  for (let n = 0; waits(); n++) { if (n > 420) r.fail('the kite never pulled'); yield* r.hold({ ...(p.kiteTowing ? {} : r.forward(r.s + 9)), spin: p.kiteTowing && !p.kiteMotion.started && n % 20 > 10 }); }
  // In full flight he is over the slab .65 s after its ONE; from a stand he is let go on it.
  const one = Math.round((r.clock - (r.speed > 9 ? .65 + r.s / PACE : 0)) / BAR) * BAR, list = keys.map(([b, k]) => [one + b * BEAT + r.run_.slip() / 60, k]).sort((a, b) => a[0] - b[0]);
  for (let lean = 0, jump = false, n = 0; r.s < to;) {
    if (r.clock - one > to / PACE + 4) r.fail(`only at ${r.s.toFixed(1)}`);
    for (; n < list.length && list[n][0] <= r.clock + 1e-9; n++) { const k = list[n][1]; if (k[0] === 'J') jump = k === 'J+'; else lean = k === 'L' ? -1 : k === 'R' ? 1 : 0; }
    yield* r.hold({ x: lean, y: 0, jump });
  }
}
