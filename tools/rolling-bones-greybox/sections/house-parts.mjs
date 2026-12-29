// What the house of bones is built with. x = metres into the house (east), u = metres towards the lens, y = metres over its sill.
import { Body, PAL } from '../parts.mjs';
import { shade, hash, range, lerp, n2, mix } from '../kit.mjs';
import { shaft } from '../giant.mjs';

export const C = { floor: '#d8c39c', wall: '#54406b', wallDark: '#32264a', post: '#cbbfa6', beam: '#8d7c78', roof: '#3f3a63', roofIn: '#4d3d66', stone: '#3a3152', deep: '#1c1730', his: '#d9cfb6', ring: '#9a4dff', red: PAL.warn };
export const BACK = -4.6, FRONT = 2.4;
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const sum = (p, ...t) => t.reduce((q, [v, k]) => q.map((w, i) => w + v[i] * k), p);

export function kit(ctx, A) {
  const { c } = ctx, Y = c.y(A), [X0, LINE] = c.plan.world(A, 0), at = (x, u, y) => [n2(X0 + x), n2(Y + y), n2(LINE + u)];
  /** Box from edge to edge. */
  const bx = (b, x0, x1, y0, y1, u0, u1, color, o) => b.box(at((x0 + x1) / 2, (u0 + u1) / 2, (y0 + y1) / 2), [x1 - x0, y1 - y0, u1 - u0], 0, color, o);
  /** A solid seen from the side: its outline in x and y, anticlockwise, from the back edge to the front edge. */
  const wedge = (b, pts, u0, u1, color) => { const n = pts.length, v = [], i = []; for (const u of [u1, u0]) for (const [x, y] of pts) v.push(at(x, u, y)); for (let k = 1; k < n - 1; k++) i.push(0, k, k + 1, n, n + k + 1, n + k); for (let k = 0; k < n; k++) { const m = (k + 1) % n; i.push(k, n + k, n + m, k, n + m, m); } return b.add(v, i, color); };
  /** A bar along the house: its outline in u and y, whichever way round, from x0 to x1. */
  const bar = (b, x0, x1, pts, color) => { const n = pts.length, area = pts.reduce((m, p, i) => { const q = pts[(i + 1) % n]; return m + p[0] * q[1] - q[0] * p[1]; }, 0), ring = area > 0 ? pts : [...pts].reverse(), v = [], i = []; for (const x of [x0, x1]) for (const [u, y] of ring) v.push(at(x, u, y)); for (let k = 1; k < n - 1; k++) i.push(0, k, k + 1, n, n + k + 1, n + k); for (let k = 0; k < n; k++) { const m = (k + 1) % n; i.push(k, n + m, m, k, n + k, n + m); } return b.add(v, i, color); };
  /** The far half of a roof, seen from inside: planks from the top of the back wall up to a crooked ridge over the line. `sag`: how far its middle hangs through. */
  const roof = (b, x0, x1, y, { rise = 5.6, color = C.roofIn, seed = 'roof', sag = .8, w = 2.9, lean = 0, thick = .3 } = {}) => { const n = Math.max(1, Math.round((x1 - x0) / w)), d = (x1 - x0) / n; for (let k = 0; k < n; k++) { const t = (k + .5) / n, r = hash(seed, k), top = y + rise - sag * 4 * t * (1 - t) + (r - .5) * .9 + lean * (t - .5); bar(b, x0 + k * d, x0 + (k + 1) * d - .06, [[-7.2, y - .5], [-7.2, y - .5 + thick], [.9 + r * .7, top + thick], [.9 + r * .7, top]], shade(color, (r - .5) * .16)); } };
  /** A small lantern on a chain with a real flame in it: it hangs over floor on which he may stand. `cue`: what blows it out, `fall`: how the lantern itself goes. */
  const lantern = (x, y, { u = -2.2, chain = 2.4, w = .3, cue, fall } = {}) => { const b = new Body('Lantern', { color: C.stone }); bx(b, x - .04, x + .04, y + .55, y + .55 + chain, u - .04, u + .04, C.stone); bx(b, x - .34, x + .34, y + .5, y + .62, u - .34, u + .34, C.stone); bx(b, x - .3, x + .3, y - .32, y - .2, u - .3, u + .3, C.stone); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) bx(b, x + i * .27 - .04, x + i * .27 + .04, y - .2, y + .5, u + j * .27 - .04, u + j * .27 + .04, C.stone);
    c.put(b.emit({ castShadow: false, ...(fall ? { cue: fall } : {}) })); c.put({ t: 'torch', p: at(x, u, y - .3), rise: 0, w, ...(cue ? { cue } : {}), nm: 'Flame in the lantern' }); };
  const deck = (x0, x1, y, { u0 = BACK, u1 = FRONT, h = 1, color = C.floor, nm = 'House floor', ...extra } = {}) => c.put({ t: 'platform', p: at((x0 + x1) / 2, (u0 + u1) / 2, y - h / 2), s: [n2(x1 - x0), h, n2(u1 - u0)], tex: 'solid', color, nm, ...extra });
  /** Set off when he comes level with x. */
  const go = (x, w = 1.5, y = 6, h = 60) => { const p = at(x, 0, y); return [...p, w, h, 12]; };
  /** A wall of blocks across the depth `u`, with holes [x0, x1, y0, y1] in it. */
  const wall = (b, x0, x1, y0, y1, { holes = [], u0 = -6.2, u1 = -5.2, color = C.wall, w = 4.6, h = 3.1, dark = 0, seed = 'w' } = {}) => {
    const cut = (a, z, k) => [...new Set([a, z, ...holes.flatMap(q => [q[k], q[k + 1]]).filter(v => v > a + .05 && v < z - .05)])].sort((p, q) => p - q), X = cut(x0, x1, 0), V = cut(y0, y1, 2);
    for (let i = 0; i < X.length - 1; i++) for (let j = 0; j < V.length - 1; j++) { if (holes.some(q => (X[i] + X[i + 1]) / 2 > q[0] && (X[i] + X[i + 1]) / 2 < q[1] && (V[j] + V[j + 1]) / 2 > q[2] && (V[j] + V[j + 1]) / 2 < q[3])) continue;
      const nx = Math.max(1, Math.round((X[i + 1] - X[i]) / w)), ny = Math.max(1, Math.round((V[j + 1] - V[j]) / h)), dx = (X[i + 1] - X[i]) / nx, dy = (V[j + 1] - V[j]) / ny;
      for (let p = 0; p < nx; p++) for (let q = 0; q < ny; q++) { const r = hash(seed, i, j, p, q), y = V[j] + q * dy; bx(b, X[i] + p * dx, X[i] + (p + 1) * dx - .05, y, y + dy - .05, u0, u1 - .22 * (r < .35), shade(color, (r - .5) * .16 - dark * (1 - (y - y0) / Math.max(1, y1 - y0)))); } }
    return b;
  };
  /** The stonework under a floor: blocks in courses, a little back from its lip, darker the deeper. `joint`: 0 for what is solid, or he could hang on every course. */
  const mass = (b, x0, x1, top, bottom, { u1 = FRONT - .35, u0 = BACK, tone = 0, w = 4.8, h = 2.8, joint = .06 } = {}) => { const rows = Math.max(1, Math.round((top - bottom) / h)), dy = (top - bottom) / rows, n = Math.max(1, Math.round((x1 - x0) / w)), dx = (x1 - x0) / n; for (let r = 0; r < rows; r++) for (let k = 0; k < n; k++) { const q = hash('m', x0, r, k), y = bottom + r * dy; bx(b, x0 + k * dx, x0 + (k + 1) * dx - joint, y, y + dy - joint, u0, u1 - .3 * (q < .3), shade(mix(C.stone, C.deep, .85 - .85 * (r + 1) / rows), (q - .5) * .14 + tone)); } return b; };
  /** Red on the floor and down its front edge: right behind it he has to jump. */
  const red = (x0, x1, y) => { const b = new Body('Jump here', { color: C.red }); bx(b, x0, x1, y - .5, y + .035, BACK + .1, FRONT + .04, C.red); c.put(b.emit({ castShadow: false, emissive: shade(C.red, -.45) })); };
  const arc = (x0, x1, y0, y1, up, n = 3) => c.fruit(range(0, 1, 1 / (n - 1)).map(t => at(lerp(x0, x1, t), 0, lerp(y0, y1, t) + .9 + up * 4 * t * (1 - t))));
  const box = (x, y, kind = 'wood', u = 0, extra = {}) => c.put({ t: 'crate', p: at(x, u, y), kind, nm: `House box ${Math.round(x)}`, ...extra });
  const check = (x, y) => c.put({ t: 'checkpoint', p: at(x, 0, y), yaw: -90, nm: `House checkpoint ${x}` });
  /** A stone nobody sees: it runs behind the wall and sets off what waits for a boulder. That is how a thing that has come can be sent away from a second place on the road. */
  const messenger = (nm, x, pts, { delay = 0, speed = 60, r = .3 } = {}) => c.put({ t: 'stone', p: at(...pts[0]), radius: r, speed, pts: pts.map(q => at(...q)), cue: { by: 'runner', zone: go(x), delay, quake: 0, dust: 0 }, nm });
  return { c, Y, X0, LINE, at, bx, bar, roof, lantern, wedge, deck, go, wall, mass, red, arc, box, check, messenger };
}

/** His hand, bone by bone. `o`: the wrist, `d`: where the fingers point, `n`: the way the back of the hand looks. `curl`: three angles for the joints of the fingers, or one such list for each finger. `thumb`: on which side of the hand it is (+1: d × n). Returns the finger tips. */
export function hand(b, o, d, n, { k = 1, curl = [12, 18, 14], spread = 5, color = C.his, thumb = 1, thumbCurl = 20, ring = true, sides = 6, seed = 'hand', only } = {}) {
  d = unit(d); const t = unit(cross(d, n)); n = unit(cross(t, d)); const tips = [], tone = i => shade(color, (hash(seed, i) - .5) * .1), turn = (v, axis, deg) => { const a = deg * Math.PI / 180, q = Math.cos(a), s = Math.sin(a), x = cross(axis, v), m = axis[0] * v[0] + axis[1] * v[1] + axis[2] * v[2]; return v.map((w, i) => w * q + x[i] * s + axis[i] * m * (1 - q)); };
  for (let f = 0; f < 4; f++) { if (only && !only.includes(f)) continue; const side = (f - 1.5) * thumb * -1, across = side * 2.15 * k, C3 = Array.isArray(curl[0]) ? curl[f] : curl, way = turn(d, n, side * spread * -1), root = sum(o, [t, across * .45], [d, .6 * k]), kn = sum(o, [t, across], [way, (7.6 - Math.abs(side) * .5) * k]);
    shaft(b, root, kn, .85 * k, 1.05 * k, tone(f), sides); b.blob(kn, [1.45 * k, 1.35 * k, 1.45 * k], shade(tone(f), .06), seed + f, .08); let p = kn, a = 0; const len = [4.6, 3.3, 2.5].map(v => v * (f === 3 ? .82 : f === 0 ? .94 : 1) * k), rad = [1.1, .98, .84, .56];
    for (let j = 0; j < 3; j++) { a += C3[j]; const v = turn(way, t, -a), q = sum(p, [v, len[j]]); shaft(b, p, q, rad[j] * k, rad[j + 1] * k * (j < 2 ? .92 : 1), tone(f + j), sides); if (j < 2) b.blob(q, [1.2 * k, 1.12 * k, 1.2 * k], shade(tone(f + j), .06), seed + f + j, .08); if (ring && f === 0 && j === 0) shaft(b, sum(p, [v, len[0] * .42]), sum(p, [v, len[0] * .66]), 1.5 * k, 1.5 * k, C.ring, 7); p = q; } tips.push(p); }
  if (!only) { const p0 = sum(o, [t, thumb * 2.2 * k], [d, 1.2 * k]), v = unit(sum([0, 0, 0], [d, .75], [t, thumb * .75], [n, -.25])), p1 = sum(p0, [v, 4.6 * k]), w = turn(v, n, thumb * thumbCurl), p2 = sum(p1, [w, 3.9 * k]), z = turn(w, n, thumb * thumbCurl), p3 = sum(p2, [z, 3 * k]); shaft(b, p0, p1, 1.15 * k, 1.2 * k, tone(7), sides); b.blob(p1, [1.5 * k, 1.4 * k, 1.5 * k], shade(tone(7), .06), seed + 'a', .08); shaft(b, p1, p2, 1.15 * k, 1 * k, tone(8), sides); shaft(b, p2, p3, 1 * k, .65 * k, tone(9), sides); b.blob(o, [3 * k, 2.4 * k, 3 * k], tone(10), seed + 'b', .1); tips.push(p3); }
  return tips;
}
/** The two bones of his forearm, from the wrist to the elbow. */
export const forearm = (b, wrist, elbow, { k = 1, color = C.his, sides = 6, gap = 1.3 } = {}) => { const d = unit(sum(elbow, [wrist, -1])), t = unit(cross(d, Math.abs(d[1]) > .8 ? [1, 0, 0] : [0, 1, 0])); for (const e of [-1, 1]) shaft(b, sum(wrist, [t, e * gap * .8 * k]), sum(elbow, [t, e * gap * k]), 1.05 * k, 1.35 * k, shade(color, e * .03), sides); b.blob(elbow, [3 * k, 3 * k, 3 * k], color, 'elbow', .1); };
export { Body, PAL, shade, hash, range, lerp, n2, mix, shaft };
