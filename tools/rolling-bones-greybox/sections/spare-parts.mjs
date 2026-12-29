// The burning wood of chase D: dead trees, fires, the ground they stand on, and the ball that has a life of its own.
import { Body, lerp, hash, shade, n2 } from '../kit.mjs';
import { shaft } from '../giant.mjs';

export const FIRE = '#ff7a1c', TRUNK = '#241a22', ASH = '#2f2229';
const unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); }, sub = (a, b) => a.map((v, i) => v - b[i]), cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** Turns a point about an axis through the origin. */
const spun = (p, [x, y, z], a) => { const c = Math.cos(a), s = Math.sin(a), d = 1 - c; return [(c + x * x * d) * p[0] + (x * y * d - z * s) * p[1] + (x * z * d + y * s) * p[2], (y * x * d + z * s) * p[0] + (c + y * y * d) * p[1] + (y * z * d - x * s) * p[2], (z * x * d - y * s) * p[0] + (z * y * d + x * s) * p[1] + (c + z * z * d) * p[2]]; };

// --- the ball with fire in its cracks ---------------------------------------------------------------------------------
const PHI = (1 + Math.sqrt(5)) / 2, ICO = [[-1, PHI, 0], [1, PHI, 0], [-1, -PHI, 0], [1, -PHI, 0], [0, -1, PHI], [0, 1, PHI], [0, -1, -PHI], [0, 1, -PHI], [PHI, 0, -1], [PHI, 0, 1], [-PHI, 0, -1], [-PHI, 0, 1]].map(unit);
const TRI = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8, 3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
const FACES = Array.from({ length: 20 }, (_, i) => TRI.slice(i * 3, i * 3 + 3));
/** Its 32 plates, as on a football: each a list of directions round a middle. */
const PLATES = (() => { const out = [], third = (a, b) => unit(ICO[a].map((v, i) => v * 2 / 3 + ICO[b][i] / 3)), around = (mid, ring) => { const n = unit(mid), u = unit(cross(Math.abs(n[1]) < .9 ? [0, 1, 0] : [1, 0, 0], n)), w = cross(n, u); return ring.map(p => [Math.atan2(p[0] * w[0] + p[1] * w[1] + p[2] * w[2], p[0] * u[0] + p[1] * u[1] + p[2] * u[2]), p]).sort((a, b) => a[0] - b[0]).map(q => q[1]); };
  ICO.forEach((v, i) => { const near = ICO.map((w, k) => [k, Math.hypot(...sub(v, w))]).filter(q => q[0] !== i && q[1] < 1.2).map(q => q[0]); out.push([v, around(v, near.map(k => third(i, k)))]); });
  for (const [a, b, c] of FACES) { const mid = unit(ICO[a].map((v, i) => v + ICO[b][i] + ICO[c][i])); out.push([mid, around(mid, [third(a, b), third(b, a), third(b, c), third(c, b), third(c, a), third(a, c)])]); }
  return out; })();
/** The ball at `at`, turned by `turn` (a function of a direction): dark plates over a burning heart. `solid`: every plate is a splinter with a point inside, for when it flies apart. */
function fireBall(name, at, r, turn, { splinters = false, color = '#3a2c33' } = {}) {
  const plates = new Body(name, { color }), heart = new Body(`${name}: the fire in it`, { color: FIRE }), P = (d, k) => { const q = turn(d); return at.map((v, i) => v + q[i] * k); };
  PLATES.forEach(([mid, ring], j) => { const n = ring.length, v = ring.map(d => P(unit(d.map((x, i) => lerp(x, mid[i], .13))), r * .985)), i = []; v.push(P(mid, r * (1.03 + .03 * hash('pl', j)))); if (splinters) v.push(P(mid, r * .35)); for (let k = 0; k < n; k++) { const m = (k + 1) % n; i.push(k, m, n); if (splinters) i.push(m, k, n + 1); } plates.add(v, i, color); });
  if (splinters) for (let k = 0; k < 24; k++) { const d = unit([hash('sx', k) - .5, hash('sy', k) - .5, hash('sz', k) - .5]), p = P(d, r * .6), w = r * (.17 + .24 * hash('sw', k)); heart.box(p, [w, w * 1.3, w * .8], k * 40, FIRE, { tilt: k * 31 }); }
  else heart.add(sphere.v.map(d => P(d, r * .975)), sphere.i, FIRE); // (round enough to fill the ball: no sky between the plates)
  return { plates, heart };
}
const LOOK = { solid: false, castShadow: false }, HOT = { solid: false, castShadow: false, emissive: '#ff8a2e', fog: false };
/** It rolls a route: `route` are floor points in the world, `speed` in metres a second, `cue` { by, zone } what sets it off, `after` seconds later.
 * The stone that hurts is an ordinary one inside it; what is seen is a shell for each straight piece of the way, turning as it rolls.
 * `hurts`: how many points of the way that stone goes with it; where it flies high over the road it does not need one.
 * `burst`: at the end of the way it waits for the other ball, and flies apart when that one reaches it. */
export function fireRoute(c, name, route, speed, cue, { r = 6.5, after = 0, burst, turned = 0, quake = .2, hurts = route.length } = {}) {
  const turns = []; let t = after; const orient = d => turns.reduce((p, [axis, a]) => spun(p, axis, a), d); turns.push([[0, 1, 0], turned]);
  for (let k = 0; k < route.length - 1; k++) {
    const A = [route[k][0], route[k][1] + r, route[k][2]], B = [route[k + 1][0], route[k + 1][1] + r, route[k + 1][2]], way = sub(B, A), L = Math.hypot(...way), T = L / speed, d = unit(way), axis = unit([d[2], 0, -d[0]]), roll = L / r, last = burst !== undefined && k === route.length - 2;
    const still = { quake: 0, dust: 0, hidden: true, ease: 'linear', ...cue, ...(t > 0 ? { delay: n2(t) } : {}) };
    if (!last) { const { plates, heart } = fireBall(name, A, r, orient), go = { ...still, seconds: n2(Math.max(.05, T - .015)), to: { move: way.map(n2), turn: n2(roll * 180 / Math.PI), axis: axis.map(v => +v.toFixed(3)), pivot: A.map(n2) }, gone: true }; c.put(plates.emit({ ...LOOK, origin: A, cue: go }), heart.emit({ ...HOT, origin: A, cue: go })); }
    turns.push([axis, roll]);
    if (last) { const { plates, heart } = fireBall(name, B, r, orient, { splinters: true }), core = fireBall(name, B, r, orient).heart, come = { ...still, seconds: n2(T), from: { move: way.map(v => n2(-v)), turn: n2(-roll * 180 / Math.PI), axis: axis.map(v => +v.toFixed(3)), pivot: B.map(n2) } };
      c.put(plates.emit({ ...LOOK, origin: B, cue: { ...come, burst, quake: 1, dust: 5 } }), heart.emit({ ...HOT, origin: B, cue: { ...come, burst: burst * 1.15 } }), core.emit({ ...HOT, origin: B, cue: { ...come, to: { move: [0, -.05, 0] }, back: .05, leaves: 'linear', gone: true } })); }
    t += T;
  }
  c.put({ t: 'stone', p: route[0].map(n2), radius: 4.9, speed, pts: route.slice(0, hurts).map(([x, y, z]) => [n2(x), n2(y + r - 4.9), n2(z)]), cue: { ...cue, ...(after ? { delay: n2(after) } : {}), quake, dust: 2 }, nm: name });
  return t;
}
/** An arc through the air by one turn about a far point: from a hand down to the ground. It glows on its way. */
export function fireThrow(c, name, from, to, seconds, cue, { r = 6.5, rise = 26 } = {}) {
  const mid = from.map((v, i) => (v + to[i]) / 2), flat = [to[0] - from[0], 0, to[2] - from[2]], L = Math.hypot(...flat), way = [to[0] - from[0], to[1] - from[1], to[2] - from[2]], len = Math.hypot(...way), d = unit(way), side = unit([flat[2] / L, 0, -flat[0] / L]), up = unit(cross(d, side).map(v => -v)), u = up[1] < 0 ? up.map(v => -v) : up;
  // The circle through both ends whose top lies `rise` metres over the straight line between them.
  const R = (len * len / 4 + rise * rise) / (2 * rise), pivot = mid.map((v, i) => v - u[i] * (R - rise)), half = Math.asin(len / 2 / R), { plates, heart } = fireBall(name, from, r, p => p), go = { quake: 0, dust: 0, hidden: true, ease: 'linear', ...cue, seconds, to: { turn: n2(half * 360 / Math.PI), axis: side.map(v => +v.toFixed(3)), pivot: pivot.map(n2) }, gone: true };
  c.put(plates.emit({ ...LOOK, fog: false, origin: from, cue: go }), heart.emit({ ...HOT, origin: from, cue: go }));
}

// --- the wood -----------------------------------------------------------------------------------------------------------
/** A dead tree: a bare trunk that leans a little, with a few broken arms. Black against the fire behind it. */
export function deadTree(b, [x, y, z], h, seed, { r = .62, lean = .12, arms = 2, color = TRUNK } = {}) {
  const a = hash(seed, 'a') * 6.28, dx = Math.cos(a) * h * lean * hash(seed, 'l'), dz = Math.sin(a) * h * lean * hash(seed, 'l'), tone = shade(color, (hash(seed, 'c') - .5) * .2), at = t => [x + dx * t * t, y + h * t, z + dz * t * t];
  b.drum([x, y - 1.2, z], r * 1.5, r * .3, h + 1.2, 5, tone, { turn: a, dx, dz });
  for (let k = 0; k < arms; k++) { const t = .5 + .4 * hash(seed, 'h', k), w = a + 1.3 + k * 2.4 + hash(seed, 'w', k), p = at(t), l = h * (.2 + .16 * hash(seed, 'n', k)); shaft(b, p, [p[0] + Math.cos(w) * l * .8, p[1] + l * .62, p[2] + Math.sin(w) * l * .8], r * .42, r * .1, tone, 3); }
  return at;
}
/** Standing flames that do not move: the far fires of the wood. The near ones are torches. */
export function flame(b, [x, y, z], h, seed, color = FIRE) { const w = h * .3, a = hash(seed, 'f') * 3, c = Math.cos(a), s = Math.sin(a), dx = (hash(seed, 'd') - .5) * h * .3; b.add([[x + c * w, y, z + s * w], [x - .5 * c * w - .87 * s * w, y, z - .5 * s * w + .87 * c * w], [x - .5 * c * w + .87 * s * w, y, z - .5 * s * w - .87 * c * w], [x + dx, y + h, z + dx * .6]], [0, 3, 1, 1, 3, 2, 2, 3, 0], color); }
/** A plain round stone: 42 corners. */
export const sphere = (() => { const v = ICO.map(p => [...p]), i = [], mids = new Map(), mid = (a, b) => { const key = a < b ? `${a}-${b}` : `${b}-${a}`; if (!mids.has(key)) { mids.set(key, v.length); v.push(unit(ICO[a].map((x, k) => x + ICO[b][k]))); } return mids.get(key); }; for (const [a, b, c] of FACES) { const x = mid(a, b), y = mid(b, c), z = mid(c, a); i.push(a, x, z, x, b, y, z, y, c, x, y, z); } return { v, i }; })();
export { unit, spun };
