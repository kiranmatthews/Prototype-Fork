// THE INK OF LASH, the lanky one of the Utu Boys: two arms, drawn as outlines and written out as flat paths. Writes ink-lash.json beside this file (or the file you name):
//   node tools/utu-boys/art/ink-lash.mjs [out.json]
//
// WHAT IS WHERE (upright, as the arm hangs: x across it, 0..493, and the two edges meet behind the arm; y down it, 0 the shoulder, 500 the elbow, 1000 the wrist; a glove covers it from about 720)
//   his RIGHT arm, the one the fight looks at: a carpet python winds one and a half times round it, out from under the shoulder, bending as he goes, and lies round a hibiscus (128, 360); his head is
//     on the forearm (neck at 79, 511), jaws wide open; what he has his eye on is a death's-head moth (346, 611) with a koala's skull on its back. Gum leaves between.
//   his LEFT arm, the cards he was dealt: the heart, with a dagger through it, whose rank is MUM (152, 297); the ace of spades, which is himself, as a skull, with the patch and the crest (363, 262);
//     a club and a diamond at the elbow; NO SLEEP (146, 621), and the eye that comes of it (365, 625), made up, with lashes like thorns. A barbed wire down the back of the arm.
//   The fight's camera sees his right arm from about x = 130, a camera before him sees it from about 340 (arms out) and his left one from about 150; each big thing sits in the middle of one of these, so that it is whole.
//
// WHAT MUST STAY OUT: anything that rolls in on itself, bent bars with round ends, hooks, even rows of marks or notches along a band, lines that run side by side round a bend, numbers, initials, webs. Three inks: black, a
// little dark red, a little dusty green; what is pale is his own fur. Count how far every outline turns one way; the rest one has to look at oneself.
//
// HOW TO CHANGE IT: every thing is a function that draws it at 0, 0; rightArm() and leftArm() put them on the arm with `stamp(thing, placed(x, y, turn, scale), gap)`, the last one on top, each with a
// gap of bare fur round it. Then run it and tools/utu-boys/art/build.mjs, and look at him.
import { writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import C from 'clipper-lib';
// ================================================================================================================== THE NEEDLE
// Shapes are lists of rings of points. "Bare" is an ink too: it takes away what is under it, so a pale thing can lie on a black one.

export const TAU = Math.PI * 2, rad = d => d * Math.PI / 180, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), hyp = Math.hypot;
export const ease = t => t * t * (3 - 2 * t), mix = (p, q, t) => [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
/** A seeded random number, so that every run draws the same thing. */
export function dice(seed) { let s = seed >>> 0 || 1; return (a = 0, b = 1) => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return lerp(a, b, ((t ^ t >>> 14) >>> 0) / 4294967296); }; }

// ------------------------------------------------------------------------------------------------ what is added to what
const Q = 100, { ctUnion, ctDifference, ctIntersection } = C.ClipType, { ptSubject, ptClip } = C.PolyType, { pftNonZero, pftEvenOdd } = C.PolyFillType;
const inn = s => s.map(r => r.map(p => ({ X: Math.round(p[0] * Q), Y: Math.round(p[1] * Q) }))), out = s => s.map(r => r.map(p => [p.X / Q, p.Y / Q]));
function cut(type, a, b, rule = pftNonZero) { const c = new C.Clipper(); c.StrictlySimple = true; if (a.length) c.AddPaths(inn(a), ptSubject, true); if (b?.length) c.AddPaths(inn(b), ptClip, true); const r = new C.Paths(); c.Execute(type, r, rule, pftNonZero); return out(r); }
export const or = (...s) => cut(ctUnion, s.flat());
export const odd = (...s) => cut(ctUnion, s.flat(), null, pftEvenOdd);
export const minus = (a, ...b) => cut(ctDifference, a, b.flat());
export const and = (a, b) => cut(ctIntersection, a, b);
/** Fatter by d (thinner if it is less than nothing). */
export function grow(s, d, sharp = false) { if (!d || !s.length) return s; const o = new C.ClipperOffset(4, .08 * Q); o.AddPaths(inn(or(s)), sharp ? C.JoinType.jtMiter : C.JoinType.jtRound, C.EndType.etClosedPolygon); const r = new C.Paths(); o.Execute(r, d * Q); return out(r); }

// -------------------------------------------------------------------------------------------------------------- outlines
/** A smooth line through points; a point with a third number is a corner. `closed`: back to where it began. */
export function curve(pts, closed = false, step = 10) {
  let p = pts.slice(); const corner = q => !!q[2];
  if (closed) { const k = p.findIndex(corner); if (k > 0) p = [...p.slice(k), ...p.slice(0, k)]; if (k >= 0) p.push(p[0]); else { const n = p.length, o = []; for (let i = 0; i < n; i++) o.push(...span(p[(i + n - 1) % n], p[i], p[(i + 1) % n], p[(i + 2) % n], step)); return o; } }
  const o = []; for (let i = 0; i + 1 < p.length; i++) { const a = p[i], b = p[i + 1], before = i > 0 && !corner(a) ? p[i - 1] : null, after = i + 2 < p.length && !corner(b) ? p[i + 2] : null; o.push(...span(before, a, b, after, step)); }
  if (!closed) o.push(p[p.length - 1].slice(0, 2)); return o;
}
function span(a, b, c, d, step) { // from b to c, centripetal
  a ??= [2 * b[0] - c[0], 2 * b[1] - c[1]]; d ??= [2 * c[0] - b[0], 2 * c[1] - b[1]];
  const t1 = Math.max(1e-3, hyp(b[0] - a[0], b[1] - a[1]) ** .5), t2 = t1 + Math.max(1e-3, hyp(c[0] - b[0], c[1] - b[1]) ** .5), t3 = t2 + Math.max(1e-3, hyp(d[0] - c[0], d[1] - c[1]) ** .5), n = Math.max(7, Math.min(40, Math.ceil(hyp(c[0] - b[0], c[1] - b[1]) / 60 * step))), o = [];
  for (let i = 0; i < n; i++) { const t = lerp(t1, t2, i / n), k = [0, 1].map(e => { const A1 = (t1 - t) / t1 * a[e] + t / t1 * b[e], A2 = (t2 - t) / (t2 - t1) * b[e] + (t - t1) / (t2 - t1) * c[e], A3 = (t3 - t) / (t3 - t2) * c[e] + (t - t2) / (t3 - t2) * d[e], B1 = (t2 - t) / t2 * A1 + t / t2 * A2, B2 = (t3 - t) / (t3 - t1) * A2 + (t - t1) / (t3 - t1) * A3; return (t2 - t) / (t2 - t1) * B1 + (t - t1) / (t2 - t1) * B2; }); o.push(k); }
  return o;
}
export const blob = (pts, step) => or([curve(pts, true, step)]);
export const poly = pts => or([pts.map(p => [p[0], p[1]])]);
export const oval = (x, y, rx, ry = rx, turn = 0, n = 48) => { const c = Math.cos(rad(turn)), s = Math.sin(rad(turn)); return [Array.from({ length: n }, (_, i) => { const a = i / n * TAU, p = rx * Math.cos(a), q = ry * Math.sin(a); return [x + p * c - q * s, y + p * s + q * c]; })]; };
export const box = (x, y, w, h, r = 0) => r ? grow([[[x + r, y + r], [x + w - r, y + r], [x + w - r, y + h - r], [x + r, y + h - r]]], r) : [[[x, y], [x + w, y], [x + w, y + h], [x, y + h]]];
/** Reads path data (upper case M L H V C Q Z), for letters and the like. */
export function path(d, even = false) {
  const t = d.match(/[A-Z]|-?\d*\.?\d+/g), rings = []; let i = 0, x = 0, y = 0, r = null, c = ''; const n = () => +t[i++];
  while (i < t.length) { if (/[A-Z]/.test(t[i])) c = t[i++]; if (c === 'Z') continue;
    if (c === 'M') { x = n(); y = n(); rings.push(r = [[x, y]]); c = 'L'; } else if (c === 'L') { x = n(); y = n(); r.push([x, y]); } else if (c === 'H') { x = n(); r.push([x, y]); } else if (c === 'V') { y = n(); r.push([x, y]); }
    else if (c === 'C') { const [a, b, e, f, X, Y] = [n(), n(), n(), n(), n(), n()]; for (let k = 1; k <= 14; k++) { const u = k / 14, v = 1 - u; r.push([v * v * v * x + 3 * v * v * u * a + 3 * v * u * u * e + u * u * u * X, v * v * v * y + 3 * v * v * u * b + 3 * v * u * u * f + u * u * u * Y]); } x = X; y = Y; }
    else if (c === 'Q') { const [a, b, X, Y] = [n(), n(), n(), n()]; for (let k = 1; k <= 12; k++) { const u = k / 12, v = 1 - u; r.push([v * v * x + 2 * v * u * a + u * u * X, v * v * y + 2 * v * u * b + u * u * Y]); } x = X; y = Y; } }
  return even ? odd(rings) : or(rings);
}
/** How far along a line each of its points is, and any point of it. */
export function measure(line) { const at = [0]; for (let i = 1; i < line.length; i++) at.push(at[i - 1] + hyp(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1])); return at; }
export function along(line, at = measure(line)) {
  const L = at[at.length - 1];
  return s => { let i = 1; if (s >= L) i = line.length - 1; else if (s > 0) { let lo = 0, hi = line.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (at[m] <= s) lo = m; else hi = m; } i = hi; } const a = line[i - 1], b = line[i], d = at[i] - at[i - 1] || 1, k = (s - at[i - 1]) / d; return { p: [lerp(a[0], b[0], k), lerp(a[1], b[1], k)], t: [(b[0] - a[0]) / d, (b[1] - a[1]) / d] }; };
}
/** A line of one width. */
export function line(pts, w, cap = 'round', sharp = false) { const o = new C.ClipperOffset(6, .08 * Q); o.AddPath(inn([pts])[0], sharp ? C.JoinType.jtMiter : C.JoinType.jtRound, { round: C.EndType.etOpenRound, butt: C.EndType.etOpenButt, square: C.EndType.etOpenSquare }[cap]); const r = new C.Paths(); o.Execute(r, w / 2 * Q); return out(r); }
/** A line that swells and tapers: `w`, its widths, evenly spread along it (or a function of 0..1). */
export function brush(line, w) {
  const m = measure(line), L = m[m.length - 1], on = along(line, m), n = Math.max(10, Math.min(400, Math.ceil(L / 2.2))), k = i => w[clamp(i, 0, w.length - 1)], l = [], r = [];
  const wide = typeof w === 'function' ? w : t => { const x = clamp(t) * (w.length - 1), i = Math.min(w.length - 2, Math.floor(x)), f = x - i, a = k(i - 1), b = k(i), c = k(i + 1), d = k(i + 2); return Math.max(0, b + .5 * f * (c - a + f * (2 * a - 5 * b + 4 * c - d + f * (3 * (b - c) + d - a)))); };
  for (let i = 0; i <= n; i++) { const s = L * i / n, p = on(s).p, a = on(Math.max(0, s - 1.5)).p, b = on(Math.min(L, s + 1.5)).p, d = hyp(b[0] - a[0], b[1] - a[1]) || 1, h = Math.max(0, wide(i / n)) / 2, nx = -(b[1] - a[1]) / d * h, ny = (b[0] - a[0]) / d * h; l.push([p[0] + nx, p[1] + ny]); r.push([p[0] - nx, p[1] - ny]); }
  const a = wide(0) / 2, b = wide(1) / 2; return or(or([[...l, ...r.reverse()]]), a > .6 ? or(oval(...line[0], a)) : [], b > .6 ? or(oval(...line[line.length - 1], b)) : []);
}

// ------------------------------------------------------------------------------------------------- where a shape is put
export const move = (s, f) => s.map(r => r.map(p => f(p[0], p[1])));
export const shift = (s, x, y) => move(s, (a, b) => [a + x, b + y]);
/** Turned (degrees, clockwise), scaled, perhaps seen in a mirror (flip -1), then put at x, y. */
export const placed = (x = 0, y = 0, turn = 0, k = 1, flip = 1) => { const c = Math.cos(rad(turn)), s = Math.sin(rad(turn)); return (a, b) => { const p = a * k * flip, q = b * k; return [x + p * c - q * s, y + p * s + q * c]; }; };
const wound = s => or(odd(s)); // (after a mirror the rings run the other way round)

/** A drawing: inks laid one over another, in its own small world, to be stamped somewhere. */
export class Drawing {
  ops = [];
  lay(ink, ...s) { this.ops.push([ink, or(...s)]); return this; }
  black(...s) { return this.lay('black', ...s); }
  red(...s) { return this.lay('red', ...s); }
  green(...s) { return this.lay('green', ...s); }
  bare(...s) { return this.lay('bare', ...s); }
  /** Another drawing on top of this one, with a gap of bare fur round it. */
  add(d, where = (x, y) => [x, y], gap = 0) { const o = d.ops.map(([ink, s]) => [ink, wound(move(s, where))]); if (gap) this.ops.push(['bare', grow(or(...o.map(q => q[1])), gap)]); this.ops.push(...o); return this; }
  /** What it comes to: three inks that do not overlap, and everything it covers. */
  flat() { const ink = { green: [], red: [], black: [] }; for (const [k, s] of this.ops) { for (const o of Object.keys(ink)) if (o !== k && ink[o].length) ink[o] = minus(ink[o], s); if (k !== 'bare') ink[k] = or(ink[k], s); } return { ink, all: or(...this.ops.map(o => o[1])) }; }
  get outline() { return or(...this.ops.filter(o => o[0] !== 'bare').map(o => o[1])); }
}

const size = r => C.Clipper.Area(inn([r])[0]) / Q / Q, area = s => s.reduce((n, r) => n + size(r), 0);
const without = (s, bad) => { const gone = s.filter(r => size(r) > 0 && bad(r)); return gone.length ? minus(s, grow(gone, .4)) : s; };

/** A sheet that goes round an arm: what runs over one edge comes in at the other. */
export class Sheet {
  ink = { green: [], red: [], black: [] };
  constructor(W, H = 1000, pad = 40) { Object.assign(this, { W, H, pad }); this.edge = box(-pad, -pad, W + 2 * pad, H + 2 * pad); }
  round(s) { let a = 1e9, b = -1e9; for (const r of s) for (const p of r) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); } const o = []; for (let k = Math.floor((-this.pad - b) / this.W); k <= Math.ceil((this.W + this.pad - a) / this.W); k++) o.push(...shift(s, k * this.W, 0)); return and(o, this.edge); }
  lay(ink, s) { s = this.round(s); if (!s.length) return this; for (const k of Object.keys(this.ink)) if (k !== ink && this.ink[k].length) this.ink[k] = minus(this.ink[k], s); if (ink !== 'bare') this.ink[ink] = or(this.ink[ink], s); return this; }
  /** A drawing on the sheet, with a gap of bare fur round it; what the gap leaves of the things behind, if it is too small to be anything (`crumb`), goes too. */
  stamp(d, where = (x, y) => [x, y], gap = 0, crumb = 240) {
    const { ink, all } = new Drawing().add(d, where, gap).flat(), key = r => r.map(p => Math.round(p[0] * 9) + ',' + Math.round(p[1] * 9)).sort().join(), had = {}; for (const k of Object.keys(this.ink)) had[k] = new Set(this.ink[k].map(key));
    this.lay('bare', all);
    if (gap) { const near = grow(this.round(all), 40); for (const k of ['black', 'red', 'green']) this.ink[k] = without(this.ink[k], r => size(r) < crumb && !had[k].has(key(r)) || k !== 'black' && size(r) < 500 && area(and([r], near)) > size(r) * .5 && area(and(grow([r], 3), this.ink.black)) < 5); }
    for (const [k, s] of Object.entries(ink)) if (s.length) this.lay(k, s); return this;
  }
  /** How much of the arm between two heights is inked (0..1). */
  heavy(from = 130, to = 730) { const b = box(0, from, this.W, to - from); return Object.fromEntries(Object.entries(this.ink).map(([k, s]) => [k, +(Math.abs(area(and(s, b))) / this.W / (to - from)).toFixed(3)])); }
  /** Every black line a little fatter (as ink spreads in a skin). */
  bolder(d) { const b = and(grow(this.round(this.ink.black), d), this.edge); for (const k of ['red', 'green']) this.ink[k] = minus(this.ink[k], b); this.ink.black = b; return this; }
  /** The sheet as the game reads it: laid on its side (his left arm: x runs from the shoulder; his right: from the wrist). */
  layers(side, colours) {
    const lie = side === 'L' ? (x, y) => [y, this.W - x] : (x, y) => [this.H - y, x], edge = box(-3, -3, this.H + 6, this.W + 6), o = [];
    for (const k of ['green', 'red', 'black']) { let s = this.ink[k]; if (!s.length) continue; if (k !== 'black') s = or(s, and(grow(s, 3), this.ink.black)); /* (a colour runs in under the black: no pale hair between them) */ s = and(move(s, lie), edge).filter(r => Math.abs(C.Clipper.Area(inn([r])[0])) / Q / Q > 9); const d = text(s); if (d) o.push({ d, fill: colours[k], rule: 'evenodd' }); }
    return o;
  }
}

// ------------------------------------------------------------------------------------------- from points to clean curves
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], dot = (a, b) => a[0] * b[0] + a[1] * b[1], unit = v => { const d = hyp(v[0], v[1]) || 1; return [v[0] / d, v[1] / d]; };
/** Path data for a shape: corners kept, everything else as few curves as will do, whole numbers. */
export function text(shape, tol = .55) { return shape.map(r => ringText(r, tol)).join(''); }
function ringText(ring, tol) {
  let p = ring.filter((q, i) => { const z = ring[(i + ring.length - 1) % ring.length]; return hyp(q[0] - z[0], q[1] - z[1]) > .04; }); const n = p.length; if (n < 3) return '';
  const len = p.map((q, i) => hyp(p[(i + 1) % n][0] - q[0], p[(i + 1) % n][1] - q[1])), whole = len.reduce((a, b) => a + b, 0), R = Math.min(3.2, whole / 12);
  // (the way the line runs just before and just after a point, looked at over a few units)
  const reach = (i, d) => { let k = i, left = R; for (;;) { const m = d > 0 ? k : (k + n - 1) % n, l = len[m], q = (k + n + d) % n; if (l >= left) return mix(p[k], p[q], left / l); left -= l; k = q; if (k === i) return p[k]; } };
  const turn = p.map((q, i) => { const a = unit(sub(q, reach(i, -1))), b = unit(sub(reach(i, 1), q)); return Math.acos(clamp(dot(a, b), -1, 1)); }), own = p.map((q, i) => Math.acos(clamp(dot(unit(sub(q, p[(i + n - 1) % n])), unit(sub(p[(i + 1) % n], q))), -1, 1)));
  const corner = []; for (let i = 0; i < n; i++) { if (turn[i] < rad(38) || own[i] < rad(16)) continue; let best = true, d = 0; for (let k = i; (d += len[(k + n - 1) % n]) < R * .9; ) { k = (k + n - 1) % n; if (k === i) break; if (turn[k] * own[k] > turn[i] * own[i]) best = false; } d = 0; for (let k = i; (d += len[k]) < R * .9; ) { k = (k + 1) % n; if (k === i) break; if (turn[k] * own[k] >= turn[i] * own[i]) best = false; } if (best) corner.push(i); }
  const w = v => String(Math.round(v)).replace('-0', '0'), pt = q => w(q[0]) + ' ' + w(q[1]); let s = '';
  const run = (pts, a, b) => { for (const c of fit(pts, a, b, tol)) s += c.length === 2 ? 'L' + pt(c[1]) : 'C' + pt(c[1]) + ' ' + pt(c[2]) + ' ' + pt(c[3]); };
  if (!corner.length) { const a = unit(sub(p[1], p[n - 1])); s = 'M' + pt(p[0]); run([...p, p[0]], a, [-a[0], -a[1]]); }
  else { s = 'M' + pt(p[corner[0]]); corner.forEach((c, i) => { const e = corner[(i + 1) % corner.length], pts = [p[c]]; for (let k = c; ; ) { k = (k + 1) % n; pts.push(p[k]); if (k === e) break; } run(pts); }); }
  return s + 'Z';
}
function fit(p, t1, t2, tol) { // Schneider: one curve through all the points, or cut where it is worst
  const n = p.length; if (n === 2) return [[p[0], p[1]]];
  const a = p[0], b = p[n - 1], d = sub(b, a), D = hyp(d[0], d[1]); if (D > 1) { let far = 0, back = false; for (const q of p) { const v = sub(q, a); far = Math.max(far, Math.abs(v[0] * d[1] - v[1] * d[0]) / D); if (dot(v, d) < -.5 || dot(v, d) > D * D + .5) back = true; } if (far < .3 && !back) return [[a, b]]; }
  const look = (from, dir) => { let k = from, l = 0; const o = p[from]; while (l < 2.6 && k + dir >= 0 && k + dir < n) { k += dir; l = hyp(p[k][0] - o[0], p[k][1] - o[1]); } return unit(sub(p[k], o)); };
  t1 ??= look(0, 1); t2 ??= look(n - 1, -1);
  const at = measure(p), L = at[n - 1]; let u = at.map(v => v / L), best = null;
  for (let turn = 0; turn < 6; turn++) {
    let c00 = 0, c01 = 0, c11 = 0, x0 = 0, x1 = 0;
    for (let i = 0; i < n; i++) { const t = u[i], v = 1 - t, b0 = v * v * v, b1 = 3 * t * v * v, b2 = 3 * t * t * v, b3 = t * t * t, A = [t1[0] * b1, t1[1] * b1], B = [t2[0] * b2, t2[1] * b2], q = [p[i][0] - a[0] * (b0 + b1) - b[0] * (b2 + b3), p[i][1] - a[1] * (b0 + b1) - b[1] * (b2 + b3)]; c00 += dot(A, A); c01 += dot(A, B); c11 += dot(B, B); x0 += dot(A, q); x1 += dot(B, q); }
    const det = c00 * c11 - c01 * c01; let l1 = det ? (x0 * c11 - x1 * c01) / det : 0, l2 = det ? (c00 * x1 - c01 * x0) / det : 0; if (l1 < L * 1e-3 || l2 < L * 1e-3 || l1 > L * 1.5 || l2 > L * 1.5) l1 = l2 = D / 3 || L / 3;
    const c = [a, [a[0] + t1[0] * l1, a[1] + t1[1] * l1], [b[0] + t2[0] * l2, b[1] + t2[1] * l2], b]; let worst = 0, where = n >> 1;
    const point = t => { const v = 1 - t; return [0, 1].map(e => v * v * v * c[0][e] + 3 * v * v * t * c[1][e] + 3 * v * t * t * c[2][e] + t * t * t * c[3][e]); };
    for (let i = 1; i < n - 1; i++) { const q = point(u[i]), e = hyp(q[0] - p[i][0], q[1] - p[i][1]); if (e > worst) { worst = e; where = i; } }
    if (!best || worst < best.worst) best = { c, worst, where }; if (worst < tol) return [c]; if (worst > tol * 12) break;
    u = u.map((t, i) => { const q = point(t), v = 1 - t, d1 = [0, 1].map(e => 3 * (v * v * (c[1][e] - c[0][e]) + 2 * v * t * (c[2][e] - c[1][e]) + t * t * (c[3][e] - c[2][e]))), d2 = [0, 1].map(e => 6 * (v * (c[2][e] - 2 * c[1][e] + c[0][e]) + t * (c[3][e] - 2 * c[2][e] + c[1][e]))), g = sub(q, p[i]), num = dot(g, d1), den = dot(d1, d1) + dot(g, d2); return den ? clamp(t - num / den) : t; });
  }
  const k = clamp(best.where, 1, n - 2), q0 = p[Math.max(0, k - 1)], q1 = p[Math.min(n - 1, k + 1)], m = unit(sub(q0, q1)); return [...fit(p.slice(0, k + 1), t1, m, tol), ...fit(p.slice(k), [-m[0], -m[1]], t2, tol)];
}

// ================================================================================================================== THE DRAWINGS
export const W = 493, INK = { black: '#1a1722', red: '#7c1f2c', green: '#44603a' };
const side = (mid, w, s) => { const m = measure(mid), L = m[m.length - 1], on = along(mid, m), o = []; for (let i = 0; i <= 40; i++) { const { p, t } = on(L * i / 40), h = w(i / 40) / 2 * s; o.push([p[0] - t[1] * h, p[1] + t[0] * h]); } return or([[...o, ...Array.from({ length: 41 }, (_, i) => on(L * (1 - i / 40)).p)]]); };
const both = half => or([curve([...half, ...half.filter(p => p[0]).reverse().map(([x, y, c]) => [-x, y, c])], true)]); // (a shape that is the same on both sides, given by its right half)

// ------------------------------------------------------------------------------------------------------------- what grows
/** A gum leaf: long, a sickle, its stalk at 0, 0 and its tip about `long` below. One half of it black, the other green, a bare rib between them. */
export function gumLeaf(long = 140, wide = 48, bend = 22, dark = 1) {
  const mid = curve([[0, 0], [bend * .75, long * .3], [bend, long * .6], [bend * .3, long]]), w = t => wide * Math.max(0, Math.sin(Math.PI * clamp((t - .02) / .98) ** .72)) ** .85, d = new Drawing();
  d.black(brush(mid, w)); d.green(and(grow(brush(mid, w), -7.5), minus(side(mid, w, -dark), brush(mid, t => 9 * (1 - t))))); d.bare(brush(mid, t => 6.4 * Math.sin(Math.PI * clamp((t - .06) / .86)) ** .7)); return d;
}
/** A twig of gum along a line. `leaves`: [how far along (0..1), which side, how long, how far it leans out (degrees), which half is black, how it bends]. */
export function sprig(at, leaves, fat = 11) {
  const m = measure(at), L = m[m.length - 1], on = along(at, m), d = new Drawing(), stalks = [];
  for (const [f, sd, long, lean = 40, dark = 1, bend = 18] of leaves) { const { p, t } = on(f * L), a = Math.atan2(t[1], t[0]) * 180 / Math.PI, to = placed(p[0], p[1], a - 90 - sd * lean); d.add(gumLeaf(long, long * .35, bend, dark), (x, y) => to(x, y + 9), 7); stalks.push(line([p, to(0, 15)], 8)); }
  d.black(brush(at, t => fat * (1 - .45 * t)), ...stalks); return d;
}
/** A leaf of the hibiscus: broad, toothed, its tip `long` below 0, 0. One half of it black with bare veins, the other green with black ones. */
export function broadLeaf(long = 130, wide = 88, dark = 1, teeth = 6) {
  const w = t => wide * .5 * Math.sin(Math.PI * Math.min(1, t) ** .66) ** .82, edge = s => { const o = []; for (let i = 0; i < teeth; i++) { const a = (i + .12) / teeth * .82 + .1, b = (i + .98) / teeth * .82 + .1; o.push([s * w(a), a * long], [s * (w(b) + 6), b * long + 3, 1]); } return o; };
  const all = blob([[-5, 0, 1], [5, 0, 1], ...edge(1), [0, long + 14, 1], ...edge(-1).reverse()]), half = box(dark > 0 ? 0 : -120, -20, 120, long + 60), d = new Drawing(); d.black(all);
  const vein = (s, w) => or(...[.2, .38, .56, .73].map((t, i) => brush([[0, t * long], [s * wide * (.42 - .05 * i), t * long + long * .17]], w)));
  d.green(minus(grow(all, -8), half, vein(-dark, [7, 6, 3]))); d.bare(and(vein(dark, [7, 6, 2]), grow(all, -7))); d.bare(brush([[0, long * .03], [0, long * .5], [0, long * .96]], [8, 6.5, 1.5])); return d;
}
/** A hibiscus from the front, its stamen lying at `stamen` degrees. */
export function hibiscus(stamen = 40) {
  const d = new Drawing(), petal = blob([[6, 2], [13, -20], [31, -42], [47, -62], [51, -80], [42, -93], [27, -99], [12, -97], [2, -106], [-12, -103], [-26, -99], [-41, -92], [-50, -78], [-46, -60], [-31, -42], [-13, -20], [-6, 2]]);
  const one = i => { const q = new Drawing(); q.black(petal); q.red(grow(petal, -9.5)); q.black(brush(curve([[0, -8], [1, -40], [3, -74]]), [15, 10, 1.5]), brush(curve([[3, -8], [15, -36], [26, -58]]), [12, 7, 1.5]), brush(curve([[-3, -8], [-14, -36], [-25, -56]]), [12, 7, 1.5]));
    q.bare(brush(curve([[-39, -66], [-38, -80], [-27, -89]]), [2, 9.5, 2]), brush(curve([[11, -88], [23, -89], [34, -82]]), [2, 8.5, 2])); const o = new Drawing(); o.add(q, placed(0, 0, 72 * i)); return o; };
  for (let i = 0; i < 5; i++) d.add(one(i));
  const half = poly([[0, 20], [0, -140], [-140, -140], [-140, 20]]); for (const [ink, s] of one(0).ops) d.lay(ink, and(s, half)); // (the first petal lies over the last as well)
  d.black(oval(0, 0, 17));
  const c = curve([[0, 0], [-3, -30], [2, -62], [8, -88]]), q = new Drawing(); q.black(brush(c, [24, 27, 25])); q.bare(brush(c.slice(1, -1), [8, 12, 9]));
  for (const [x, y] of [[-18, -40], [16, -46], [-17, -58], [20, -64], [-13, -76], [24, -82]]) q.black(oval(x, y, 8)); for (const [x, y] of [[-6, -98], [9, -106], [24, -101]]) { q.black(oval(x, y, 11)); q.bare(oval(x, y, 4.6)); }
  d.add(q, placed(0, 0, stamen)); return d;
}

/** A death's-head moth, its wings up: black ones with a pale edge, under them red ones; the skull on its back is a koala's. 196 across, 200 high. */
export function moth() {
  const d = new Drawing(), pair = s => [...s, ...or(odd(move(s, (x, y) => [-x, y])))];
  const low = blob([[6, 0, 1], [40, -6], [70, 6], [86, 30], [81, 58], [62, 74], [40, 68], [22, 48], [8, 30, 1]]), up = blob([[5, -26, 1], [20, -54], [44, -84], [74, -105], [99, -109, 1], [98, -80], [89, -50], [72, -22, 1], [44, -8], [8, 6, 1]]);
  d.black(pair(low)); d.red(pair(grow(low, -9))); const bar = or(brush(curve([[86, 8], [70, 40], [40, 60]]), [11, 14, 11]), brush(curve([[8, 10], [32, 22], [52, 36]]), [10, 9, 2])); d.black(pair(and(bar, low)));
  d.ops.push(['bare', grow(or(pair(up)), 7)]); d.black(pair(up));
  d.bare(pair(brush(curve([[89, -96], [88, -76], [80, -52], [68, -33]]), [3, 11, 11, 4])), pair(brush(curve([[63, -87], [66, -70], [60, -50], [50, -32]]), [3, 9, 9, 3])), pair(blob([[33, -56], [43, -61], [47, -52], [41, -42], [32, -45]])));
  // the body: fat, striped, a bare line round it
  const body = or(oval(0, -10, 21, 29), blob([[-18, 8], [18, 8], [17, 36], [9, 68], [0, 90, 1], [-9, 68], [-17, 36]]), oval(0, -42, 12, 10)), feel = pair(brush([[5, -46], [14, -68], [22, -94]], [5, 12, 2])); d.ops.push(['bare', grow(or(body, feel), 6)]); d.black(body, feel);
  for (const [y, w] of [[26, 12], [42, 10.5], [57, 8]]) d.bare(brush([[-w, y + 1], [0, y - 2], [w, y + 1]], [3, 8.5, 3]));
  // (himself again, very small)
  d.bare(oval(-11, -22, 6.2), oval(11, -22, 6.2), blob([[-11, -20], [0, -26], [11, -20], [11.5, -6], [6, 1], [5.4, 9, 1], [-5.4, 9, 1], [-6, 1], [-11.5, -6]])); d.black(oval(-5.2, -12, 3.2), oval(5.2, -12, 3.2), oval(0, -5.5, 2.7, 4.2)); return d;
}

// ------------------------------------------------------------------------------------------------------------- what winds
/** The snake: `at` is the middle line of him, from the tail to the neck; `fat`, half his width along it. Black, with a carpet python's markings on his back: pale, jagged, no two alike and never in rows.
 * His flank is left solid black, on purpose: belly plates would be an even row of notches along a band, and that is a pattern out of somebody else's culture as soon as his head is out of sight. Two like
 * blotches side by side are a pair of eyes from as far away as the fight is: look for that when the seed is changed. */
export function snake(at, fat, seed = 3) {
  const m = measure(at), L = m[m.length - 1], on = along(at, m), r = dice(seed), d = new Drawing(), edge = 8.5;
  const spot = (s, t) => { const { p, t: q } = on(clamp(s, 0, L)), h = fat(s / L) * t; return [p[0] - q[1] * h, p[1] + q[0] * h]; }; // (how far along him, how far across: -1 the back, 1 the belly)
  d.black(brush(at, t => 2 * fat(t)));
  // a big blot right over his back; or one and a small one beside it; or two that hang together. Half of their corners are sharp, and all of them are blunt: a bent bar with a round end would be a hook
  const blot = (s, t, long, wide, n) => { const h = fat(s / L), turn = r(0, 1), o = Array.from({ length: n }, (_, i) => { const a = (i + turn) / n * TAU, k = 1 + r(-.2, .2); return [s + Math.cos(a) * long * k * h, clamp(t + Math.sin(a) * wide * k, edge / h - 1, .28) * 50, r(0, 1) < .45 ? 1 : 0]; }); return [curve(o, true).map(q => spot(q[0], q[1] / 50))]; };
  let last = -1; for (let s = 24; s < L - 46;) {
    const h = fat(s / L); if (h < 16) { s += 12; continue; } let kind = Math.floor(r(0, 3)); if (kind === last) kind = (kind + 1) % 3; last = kind; const k = r(.85, 1.2);
    if (kind === 0) { d.bare(blot(s + .38 * k * h, -.34, .38 * k, .56, 10)); s += h * (.36 + .76 * k); }
    else if (kind === 1) { d.bare(blot(s + .44 * k * h, r(-.6, -.48), .44 * k, .32, 9), blot(s + r(.5, .72) * k * h, .1, .2, .13, 6)); s += h * (.36 + .88 * k); }
    else { d.bare(blot(s + .3 * k * h, -.62, .32 * k, .25, 8), blot(s + (.36 + r(-.06, .14)) * k * h, -.12, .36 * k, .25, 8)); s += h * (.34 + .72 * k); }
  }
  return { d, spot, L, on };
}
/** His head from the side, looking right, his neck at 0, 0 (76 across): black above, the mouth wide open and red. */
export function snakeHead() {
  const d = new Drawing(), M = [48, 36, 1];
  const upper = blob([[-18, -38, 1], [14, -52], [42, -69], [68, -82], [92, -85], [112, -78], [136, -73], [160, -68], [180, -59], [194, -45], [196, -29], [186, -18, 1], [164, -20], [138, -15], [110, -4], [84, 10], [62, 26], M, [22, 40], [-18, 40, 1]]);
  const lower = blob([[-18, 0, 1], [22, 18], M, [66, 57], [86, 81], [106, 104], [124, 120], [140, 126, 1], [151, 131], [152, 144], [140, 153], [112, 151], [82, 132], [56, 105], [32, 78], [8, 55], [-18, 40, 1]]);
  const mouth = blob([M, [62, 26], [84, 10], [110, -4], [138, -15], [174, -20, 1], [156, 12], [144, 48], [137, 84], [136, 126, 1], [126, 121], [106, 104], [86, 81], [66, 57]]);
  d.black(grow(mouth, 6)); d.red(mouth); d.black(and(mouth, blob([[40, 36, 1], [62, 22], [79, 19], [76, 36], [84, 46], [74, 54], [71, 68], [56, 52]]))); // (dark, far down in it)
  // his tongue; his teeth
  d.black(brush(curve([[98, 70], [126, 62], [160, 56], [196, 46]]), [4, 14, 13, 11]), brush(curve([[194, 47], [216, 36], [236, 18]]), [11, 9, 2]), brush(curve([[194, 47], [218, 48], [242, 57]]), [11, 9, 2]));
  const fang = (x, y, long, turn, wide = 1) => { const f = move(blob([[-11 * wide, -3, 1], [11 * wide, -3, 1], [9 * wide, long * .42], [-5, long, 1], [-9 * wide, long * .45]]), placed(x, y, turn)); return [grow(f, 6.5), f]; };
  for (const [o, f] of [fang(170, -19, 60, 9, 1.08), fang(140, -13, 42, 14, .95), fang(130, 122, 36, 176)]) { d.black(o); d.bare(f); }
  d.black(upper, lower);
  // a pale line along the jaw below; the lip above
  d.bare(brush(curve([[2, 42], [32, 66], [58, 94], [84, 121], [112, 139], [138, 141]]), [2, 9, 11.5, 11.5, 10.5, 5]));
  d.bare(brush(curve([[180, -35], [158, -37], [134, -32], [108, -20], [86, -6], [66, 13]]), [9, 13, 13, 12, 10, 4]));
  // the eye, a hard brow over it, and a stripe behind it; the nostril
  d.bare(brush(curve([[88, -42], [66, -39], [40, -25], [12, -14]]), [4, 14, 13, 3])); const brow = brush([[84, -84], [152, -57]], [24, 14]); d.bare(minus(oval(118, -54, 23, 19), brow)); d.red(minus(oval(118, -53, 16.5, 15), grow(brow, 1))); d.black(oval(119, -51, 5, 15)); d.bare(oval(178, -48, 6.4, 4.6, 35));
  return d;
}
/** Barbed wire along a line: two strands, twisted tight, and at every place in `barbs` (how far along) a barb: two turns of wire and four long thorns, crossed. */
export function wire(at, { barbs = [], long = 60, wave = 41.5, wide = 9, fat = 12.5 } = {}) {
  const m = measure(at), L = m[m.length - 1], on = along(at, m), d = new Drawing(), off = (s, t) => { const { p, t: q } = on(clamp(s, 0, L)); return [p[0] - q[1] * t, p[1] + q[0] * t]; }, phase = (barbs[0] ?? 0) / wave - .5; // (the first barb sits where the strands are furthest apart, and so should the others)
  const strand = k => { const o = []; for (let s = 0; s <= L; s += 3) o.push(off(s, wide * k * Math.sin((s / wave - phase) * Math.PI))); return o; }, a = strand(1), b = strand(-1), piece = (o, i) => o.slice(Math.max(0, Math.round((i + phase - .27) * wave / 3)), Math.max(0, Math.round((i + phase + .27) * wave / 3) + 1));
  d.black(line(a, fat), line(b, fat));
  for (let i = -1; (i + phase) * wave < L; i++) { const over = piece(i & 1 ? a : b, i); if (over.length < 3) continue; d.bare(line(over, fat + 7, 'butt')); d.black(line(over, fat)); }
  for (const s of barbs) {
    const { p, t } = on(s), q = new Drawing(), turn = Math.atan2(t[1], t[0]) / Math.PI * 180;
    for (const [x, sd] of [[-1, 1], [1, -1], [-1, -1], [1, 1]]) q.black(poly([[x * 2, sd * 9], [x * 22, sd * 5], [x * long * .78, sd * long]]));
    for (const x of [-10.5, 10.5]) { const wound = brush(curve([[x - 3, -23], [x + 1, 0], [x + 3, 23]]), [13, 15, 13]); q.bare(grow(wound, 3.5)); q.black(wound); }
    d.add(q, placed(p[0], p[1], turn), 4);
  }
  return d;
}

// ------------------------------------------------------------------------------------------------------------- what is put on them
const heart = (w = 100, h = 92) => blob([[0, -h * .28, 1], [w * .14, -h * .46], [w * .32, -h * .5], [w * .48, -h * .32], [w * .46, -h * .06], [w * .26, h * .24], [0, h * .5, 1], [-w * .26, h * .24], [-w * .46, -h * .06], [-w * .48, -h * .32], [-w * .32, -h * .5], [-w * .14, -h * .46]]);
const TALL = { // tall and narrow, slab-footed, a thorn at the waist: 46 wide, 130 high
  S: ['M10 0H34L38 5L41 0H46V42H33V22L29 15H19L15 21V44L20 51L38 60L46 72V116L36 130H12L8 125L5 130H0V88H13V108L17 115H27L31 109V86L26 78L8 69L0 57V14Z'], L: ['M0 0H27V11H21V117H31L34 96H46V130H0V119H5V70L0 65L5 60V11H0Z'],
  E: ['M0 0H45V34H34L31 13H21V56H29L32 47H38V83H32L29 70H21V117H32L35 96H46V130H0V119H5V70L0 65L5 60V11H0Z'], P: ['M0 0H36L46 14V64L36 78H21V119H28V130H0V119H5V70L0 65L5 60V11H0Z', 'M21 14V64H27L30 59V19L27 14Z'],
};
const WIDE = { // the same hand, broad: 66 wide, 70 high
  N: ['M0 0H28L46 36V12H39V0H66V12H60V29L65 35L60 41V70H44L20 24V58H27V70H0V58H6V41L1 35L6 29V12H0Z'], O: ['M14 0H52L66 14V28L73 35L66 42V56L52 70H14L0 56V42L-7 35L0 28V14Z', 'M23 14L19 19V51L23 56H43L47 51V19L43 14Z'],
};
const letters = (set, text, w, h, gap = 6) => { let x = 0; const o = []; for (const c of text) { const [a, b] = set[c]; o.push(...shift(b ? minus(path(a), path(b)) : path(a), x, 0)); x += w + gap; } return shift(o, -(x - gap) / 2, -h / 2); };
const LETTER = { // heavy, slab-footed, 30 high
  M: [36, 'M0 0H13L18 13L23 0H36V6H32V24H36V30H21V24H23V12L18 25L13 12V24H15V30H0V24H4V6H0Z'], U: [32, 'M0 0H14V6H12V19Q12 24 16 24Q20 24 20 19V6H18V0H32V6H29V20Q29 31 16 31Q3 31 3 20V6H0Z'],
};
export const word = (text, k = 1, gap = 3) => { let x = 0; const o = []; for (const c of text) { const [w, d] = LETTER[c]; o.push(...shift(path(d), x, 0)); x += w + gap; } return move(o, placed(-(x - gap) / 2 * k, -15 * k, 0, k)); };
/** NO SLEEP, in two lines, 200 across, 196 high: it stands on the front of his forearm and is read at one look. (It is what a koala does twenty hours a day.) */
export function noSleep() { const d = new Drawing(); d.black(shift(letters(WIDE, 'NO', 66, 70, 13), 0, -63), shift(move(letters(TALL, 'SLEEP', 46, 130), (x, y) => [x * .78, y * .88]), 0, 41)); return d; }

/** A dagger through a card, the card's middle at 0, 0: the suit is hearts, the rank is MUM. Two more behind it, face down: a hand of three. */
export function pinned() {
  const d = new Drawing(), card = (w, h, r = 16) => box(-w / 2, -h / 2, w, h, r);
  for (const [turn, up] of [[-20.5, 34], [-11, 18]]) { const back = new Drawing(); back.black(card(156, 220)); d.add(back, placed(150 * Math.sin(rad(turn)), 150 - 150 * Math.cos(rad(turn)) - up, turn), 7); }
  const face = new Drawing(); face.black(card(158, 222)); face.bare(card(132, 196, 8)); d.add(face, placed(0, 0, -3), 8);
  const H = heart(114, 110), red = grow(H, -10), love = new Drawing(); love.black(H); love.red(red); love.black(minus(red, shift(red, -9, -5))); love.bare(brush(curve([[-44, -12], [-45, -31], [-34, -43]]), [2, 10, 3])); love.black(shift(word('MUM', 1.07), 0, 75)); d.add(love, placed(0, -25, -3)); const pip = new Drawing(); pip.red(heart(21, 21)); d.add(pip, placed(-55, -82, -3)); d.add(pip, placed(55, 82, 177));
  // the point, out below; the blade, down into the heart; guard, grip, pommel
  const low = new Drawing(); low.black(poly([[-24, 108], [24, 108], [22, 140], [0, 186], [-22, 140]])); low.bare(poly([[-14, 121], [-2, 121], [-2, 165], [-13.5, 138]])); d.add(low);
  const high = new Drawing(); high.black(poly([[-24, -132], [24, -132], [22, -18], [0, -10], [-22, -18]])); high.bare(poly([[-14.5, -122], [-1.5, -122], [-1.5, -22], [-13, -24]])); high.black(brush(curve([[-36, -24], [-13, -11], [13, -11], [36, -24]]), [2, 10, 10, 2])); d.add(high);
  const hilt = new Drawing(); hilt.black(line([[-62, -134], [62, -134]], 22), oval(-64, -134, 16), oval(64, -134, 16), box(-15, -190, 30, 54), oval(0, -202, 22)); d.ops.push(['bare', minus(grow(hilt.outline, 9), box(-24, -134, 48, 80))]); hilt.green(box(-8.5, -186, 17, 40)); for (const y of [-150, -164, -178]) hilt.black(line([[-12, y + 6], [12, y - 6]], 7, 'butt')); hilt.red(oval(0, -202, 12)); hilt.bare(line([[-52, -135], [-32, -135]], 7), line([[32, -135], [52, -135]], 7)); d.add(hilt);
  return d;
}
/** The other card he was dealt: a black ace of spades, and in it himself, as a skull: round ragged ears, the long nose, the patch, the crest. */
export function spade() {
  const d = new Drawing(), pip = both([[0, -192, 1], [13, -160], [44, -116], [76, -74], [101, -32], [114, 16], [112, 62], [93, 100], [62, 117], [32, 111], [13, 98, 1], [18, 124], [37, 158, 1], [0, 158]]); d.black(pip);
  // the ears: round above, five tufts of fur below and outside, dark within
  const ear = new Drawing(), fur = blob([[-30, 24], [-39, 4], [-36, -18], [-21, -36], [2, -42], [25, -36], [39, -20], [44, -3], [55, 8, 1], [42, 14], [50, 29, 1], [35, 29], [36, 45, 1], [22, 36], [14, 51, 1], [6, 38], [-8, 45, 1], [-14, 35]]);
  ear.black(fur); ear.bare(grow(fur, -9)); ear.black(blob([[-7, 12], [-12, -2], [-6, -15], [7, -19], [20, -13], [24, 0], [20, 8], [22, 17, 1], [13, 12], [9, 20, 1], [4, 13], [-3, 18, 1]])); for (const s of [-1, 1]) d.add(ear, placed(s * 81, -53, 0, .92, s));
  const bone = both([[0, -76], [28, -73], [52, -59], [66, -36], [67, -12], [74, 5], [69, 23], [53, 33], [42, 51, 1]]), head = new Drawing(); head.black(grow(bone, 8));
  // the crest: three hard spikes, up into the point of the spade
  for (const [x, u, v, w] of [[-27, -31, -124, 13.5], [27, 31, -124, 13.5], [0, 0, -166, 17]]) { head.black(and(poly([[x - w - 6, -60], [x + w + 6, -60], [u, v - 18]]), pip)); head.bare(poly([[x - w, -60], [x + w, -60], [u, v]])); head.red(poly([[x - w + 6.5, -60], [x + w - 6.5, -60], [u, v + 26]])); }
  head.ops.push(['black', grow(both([[0, -76], [28, -73], [52, -59], [58, -50, 1], [0, -50]]), 5)]); head.bare(bone);
  // two teeth like shovels, a fang on either side of them
  for (const s of [-1, 1]) head.bare(move(poly([[2.2, 56], [17, 56], [16, 84], [3.4, 84]]), (x, y) => [s * x, y]), move(poly([[21.5, 56], [41, 56], [29, 95]]), (x, y) => [s * x, y]));
  // the eye that is left; the patch and its strap; the nose
  head.black(blob([[-63, -41, 1], [-25, -22, 1], [-24, -5], [-34, 9], [-51, 6], [-62, -12]])); head.bare(oval(-43, -11, 11)); head.red(oval(-43, -11, 7.4));
  head.black(and(or(line([[-76, -63], [24, -42]], 11), line([[58, -36], [90, -50]], 11)), grow(bone, 6)), blob([[21, -46, 1], [44, -51], [68, -42, 1], [68, -14], [46, 8], [25, -8]])); head.bare(line([[34, -34], [57, -11]], 8), line([[57, -34], [34, -11]], 8));
  head.black(both([[0, -36], [15, -29], [21, -8], [25, 16], [17, 34], [0, 30]])); head.bare(brush(curve([[-9, -20], [-13, -4], [-13, 11]]), [2, 9, 2]));
  d.add(head); return d;
}
/** An eye that has not been shut for a week, made up for the occasion, with lashes like thorns. (The man is called Lash.) */
export function eye() {
  const d = new Drawing(), top = curve([[-58, 6], [-34, -20], [0, -31], [34, -21], [58, 4]]), low = curve([[58, 4], [32, 23], [0, 29], [-32, 23], [-58, 6]]), all = or([[...top, ...low]]), T = measure(top).at(-1), up = along(top), thorn = (x, y, w, tx, ty) => { const a = Math.atan2(ty - y, tx - x), n = [-Math.sin(a) * w, Math.cos(a) * w]; return poly([[x + n[0], y + n[1]], [x - n[0], y - n[1]], [tx, ty]]); };
  for (const [t, long] of [[.04, 34], [.2, 42], [.36, 49], [.5, 52], [.64, 49], [.8, 42], [.96, 34]]) { const { p } = up(T * t); d.black(thorn(p[0], p[1] + 2, 11, p[0] * 1.34, p[1] - 12 - long)); }
  for (const x of [-40, -20, 0, 20, 40]) d.black(thorn(x, 22 - Math.abs(x) * .12, 9, x * 1.35, 62 - Math.abs(x) * .3));
  d.black(grow(grow(or(grow(all, 9), shift(grow(all, 9), 0, -8)), 12), -12)); d.bare(grow(all, -2));
  for (const [x, y, u, v] of [[-52, 7, -28, 1], [-40, 17, -23, 9], [52, 5, 28, 0], [40, 16, 23, 8]]) d.red(and(brush([[x, y], [(x + u) / 2, (y + v) / 2 - 2], [u, v]], [3, 7, 2]), grow(all, -2)));
  const seen = grow(all, -1); d.black(and(oval(0, -3, 27), seen)); d.red(and(oval(0, -3, 20), grow(all, -4))); d.black(oval(0, -3, 9)); d.bare(oval(-8, -12, 5.4)); return d;
}
/** The two suits he was not dealt, for the gaps. */
export function club() { const d = new Drawing(); d.black(oval(0, -27, 27), oval(-28, 12, 27), oval(28, 12, 27), poly([[-14, -14], [14, -14], [14, 20], [-14, 20]]), both([[0, 0], [7, 14, 1], [10, 38], [24, 60, 1], [0, 60]])); return d; }
export function diamond() { const d = new Drawing(), at = k => blob([[0, -46 * k, 1], [13 * k, -20 * k], [32 * k, 0, 1], [13 * k, 20 * k], [0, 46 * k, 1], [-13 * k, 20 * k], [-32 * k, 0, 1], [-13 * k, -20 * k]]); d.black(at(1)); d.red(grow(at(1), -8.5)); return d; }

// ------------------------------------------------------------------------------------------------------------- his right arm
/** The same way, but not straight: he goes from side to side as he comes, and is still by the time his neck begins. */
const bends = (way, by, wave = 250, from = .48) => { const m = measure(way), L = m[m.length - 1], on = along(way, m); return Array.from({ length: 160 }, (_, i) => { const s = L * i / 159, { p, t } = on(s), k = by * Math.sin((s / wave + from) * TAU) * ease(clamp((L - 40 - s) / 140)); return [p[0] - t[1] * k, p[1] + t[0] * k]; }); };
export function rightArm() {
  const s = new Sheet(W), neck = [79, 511], way = curve([[-770, -56], [-650, 20], [-540, 84], [-435, 135], [-330, 206], [-226, 296], [-122, 374], [-16, 436], neck]), at = bends(way, 20), fat = t => t < .06 ? 38 + 200 * t : t < .84 ? 50 : lerp(50, 38, ease((t - .84) / .16));
  // gum between the coils: one twig above, one behind the moth
  s.stamp(sprig(curve([[236, 30], [292, 106], [366, 182], [436, 258], [500, 330]]), [[.26, -1, 128, 46, 1], [.4, 1, 136, 30, -1], [.54, -1, 128, 50, 1]]));
  s.stamp(sprig(curve([[448, 446], [470, 530], [490, 620], [496, 700], [494, 752]]), [[.24, -1, 132, 42, 1], [.52, -1, 128, 40, 1]]), undefined, 8);
  s.stamp(sprig(curve(Array.from({ length: 26 }, (_, i) => [W * i / 25, 760 + 8 * Math.sin(i / 25 * 2 * TAU)])), [.06, .2, .36, .52, .68, .84].map((f, i) => [f, -1, 112 + 8 * (i % 2), i % 2 ? 34 : 52, i % 2 ? 1 : -1])), undefined, 8); // (under the glove)
  // the flower's leaves; the moth he has his eye on; the flower; himself
  s.stamp(broadLeaf(108, 82, 1), placed(206, 414, -62), 7); s.stamp(broadLeaf(112, 86, -1), placed(54, 312, 114), 7);
  s.stamp(moth(), placed(346, 611, -5, 1.03), 9);
  s.stamp(hibiscus(150), placed(128, 360, -14, .96), 8);
  const { d } = snake(at, fat); d.add(snakeHead(), placed(neck[0], neck[1], 50, .905)); s.stamp(d, undefined, 10);
  return s.bolder(.8);
}
// ------------------------------------------------------------------------------------------------------------- his left arm
export function leftArm() {
  const s = new Sheet(W);
  // a barbed wire down the back of the arm, all the length of it, and another round the wrist, under the glove, which the first one runs in under
  s.stamp(wire(curve(Array.from({ length: 23 }, (_, i) => { const y = i * 40 - 20; return [24 + 6 * Math.sin(y / 270 * TAU + .9), y]; })), { barbs: [124, 456, 572, 766] }), undefined, 7);
  s.stamp(wire(curve(Array.from({ length: 28 }, (_, i) => [W * i / 27, 862 + 5 * Math.sin(i / 27 * TAU)])), { barbs: [120, 246, 372] }), undefined, 7);
  s.stamp(diamond(), placed(366, 462, 0, .76), 7); s.stamp(club(), placed(258, 478, 0, .8), 7);
  s.stamp(noSleep(), placed(146, 621, 0, .9), 8); s.stamp(eye(), placed(365, 625, 0, 1.24), 8);
  s.stamp(pinned(), placed(152, 297, 0, .92), 9); s.stamp(spade(), placed(363, 262, 0, .97), 9);
  return s.bolder(.8);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const R = rightArm(), L = leftArm(), ink = { armL: { view: [1000, W], layers: L.layers('L', INK) }, armR: { view: [1000, W], layers: R.layers('R', INK) } }, json = JSON.stringify(ink);
  writeFileSync(process.argv[2] ?? new URL('./ink-lash.json', import.meta.url).pathname, json);
  console.log('right', JSON.stringify(R.heavy()), 'left', JSON.stringify(L.heavy()), (json.length / 1024).toFixed(1) + ' KB', ink.armL.layers.length, ink.armR.layers.length);
}
