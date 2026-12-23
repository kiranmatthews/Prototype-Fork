// THE INK OF THE UTU BOYS' LEADER. Writes ink-brute.json beside this file (or the file you name):
//   node tools/utu-boys/art/ink-brute.mjs [out.json]   (or, to look at one drawing:  … proof skull out.json)
//   armR, his right arm, the one the road sees: a night. Bare things on solid black, with no outline and no halo round them. His own
//         skull, a koala's, in his green rag, a ring in its nose and the gang's chain in its teeth; a koala howling at the moon; a
//         dagger through a gum leaf, a koala for its pommel; the palm before the sunset; a hand of cards; moonlit leaves and stars.
//   armL, his left arm: home. Black and red things on bare fur, gum leaves hanging down behind them. MUM; a swallow; GUM LIFE (its I a
//         spark plug); two frangipani; gumnuts; a nut, the steel kind, on the point of the elbow.
//   chest: a frangipani on each collar bone; on his belly UTU BOYS in the letters of the gang's patch, thrown forward in red, and under
//         it a wing nut: a nut with wings, and his navel is the hole in it.
//
// First the tools, then every tattoo by itself (standing upright round 0,0, in the units of the sheets) with the letters among them, and
// last the three sheets, where each is put in its place: to move or change one, start there. Everything is an AREA (rings of points, in
// hundredths, for clipper-lib), so that things can be joined, cut out of one another and given a gap of bare fur; only at the very
// end the areas are turned back into smooth outlines (`text`). x to the right, y down, angles in degrees, clockwise.
//
// What must never come in: spirals or anything that rolls in on itself, bands and blades, a rib with leaflets on both sides (a fern), rows
// of dots or lone groups of them, numbers, initials, crowns, cogwheels, five-pointed stars, crossed bones or rods; and nothing that runs along something else as a second and a third line: from afar that is a maze.
import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import Clip from 'clipper-lib';

// ========================================================================================================================= TOOLS
const K = 100, { ClipType: CT, PolyType: PT, PolyFillType: FT, JoinType: JT, EndType: ET } = Clip;

const rad = d => d * Math.PI / 180, lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
/** A seeded random number, so that every run draws the same thing. */
function dice(seed) { let s = seed >>> 0 || 1; return (a = 0, b = 1) => { s = (s + 0x6D2B79F5) >>> 0; let t = s; t = Math.imul(t ^ t >>> 15, t | 1); t ^= t + Math.imul(t ^ t >>> 7, t | 61); return a + (b - a) * (((t ^ t >>> 14) >>> 0) / 4294967296); }; }

// ------------------------------------------------------------------------------------------------ path data into points
const FINE = .12; // how far a flattened curve may stray
function bez(o, a, b, c, d) {
  const n = Math.max(2, Math.ceil(Math.sqrt(Math.max(Math.hypot(a[0] - 2 * b[0] + c[0], a[1] - 2 * b[1] + c[1]), Math.hypot(b[0] - 2 * c[0] + d[0], b[1] - 2 * c[1] + d[1])) * .75 / FINE)));
  for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t, p = u * u * u, q = 3 * u * u * t, r = 3 * u * t * t, s = t * t * t; o.push([p * a[0] + q * b[0] + r * c[0] + s * d[0], p * a[1] + q * b[1] + r * c[1] + s * d[1]]); }
}
function arc(o, x0, y0, rx, ry, turn, large, sweep, x, y) {
  rx = Math.abs(rx); ry = Math.abs(ry); if (!rx || !ry) { o.push([x, y]); return; }
  const f = rad(turn), c = Math.cos(f), s = Math.sin(f), dx = (x0 - x) / 2, dy = (y0 - y) / 2, a = c * dx + s * dy, b = -s * dx + c * dy, l = a * a / (rx * rx) + b * b / (ry * ry); if (l > 1) { rx *= Math.sqrt(l); ry *= Math.sqrt(l); }
  const k = (large === sweep ? -1 : 1) * Math.sqrt(Math.max(0, (rx * rx * ry * ry - rx * rx * b * b - ry * ry * a * a) / (rx * rx * b * b + ry * ry * a * a))), cx = k * rx * b / ry, cy = -k * ry * a / rx, mx = c * cx - s * cy + (x0 + x) / 2, my = s * cx + c * cy + (y0 + y) / 2;
  const t0 = Math.atan2((b - cy) / ry, (a - cx) / rx); let dt = Math.atan2((-b - cy) / ry, (-a - cx) / rx) - t0; if (sweep && dt < 0) dt += Math.PI * 2; if (!sweep && dt > 0) dt -= Math.PI * 2;
  const n = Math.max(3, Math.ceil(Math.abs(dt) / (2 * Math.acos(1 - Math.min(.5, FINE / Math.max(rx, ry))))));
  for (let i = 1; i <= n; i++) { const t = t0 + dt * i / n, p = rx * Math.cos(t), q = ry * Math.sin(t); o.push([c * p - s * q + mx, s * p + c * q + my]); }
}
/** Path data (M L H V C S Q T A Z, upper and lower case) as lines of points: [{ closed, pts }]. */
function points(d) {
  if (typeof d !== 'string') return Array.isArray(d[0]?.[0]) ? d.map(pts => ({ closed: true, pts })) : [{ closed: false, pts: d }];
  const tok = d.match(/[a-zA-Z]|-?(?:\d+\.?\d*|\.\d+)(?:e[-+]?\d+)?/g), out = []; let i = 0, x = 0, y = 0, sx = 0, sy = 0, cmd = '', last = '', hx = 0, hy = 0, r = null; const n = () => +tok[i++];
  while (i < tok.length) {
    if (/[a-zA-Z]/.test(tok[i])) cmd = tok[i++];
    const C = cmd.toUpperCase(), rel = cmd !== C, ox = rel ? x : 0, oy = rel ? y : 0;
    if (C === 'M') { x = n() + ox; y = n() + oy; sx = x; sy = y; r = { closed: false, pts: [[x, y]] }; out.push(r); cmd = rel ? 'l' : 'L'; }
    else if (C === 'Z') { r.closed = true; x = sx; y = sy; }
    else {
      if (r.closed) { r = { closed: false, pts: [[x, y]] }; out.push(r); }
      if (C === 'L') { x = n() + ox; y = n() + oy; r.pts.push([x, y]); } else if (C === 'H') { x = n() + ox; r.pts.push([x, y]); } else if (C === 'V') { y = n() + oy; r.pts.push([x, y]); }
      else if (C === 'C' || C === 'S') { const a = C === 'C' ? [n() + ox, n() + oy] : /[CS]/.test(last) ? [2 * x - hx, 2 * y - hy] : [x, y], b = [n() + ox, n() + oy], e = [n() + ox, n() + oy]; bez(r.pts, [x, y], a, b, e); [hx, hy] = b; [x, y] = e; }
      else if (C === 'Q' || C === 'T') { const q = C === 'Q' ? [n() + ox, n() + oy] : /[QT]/.test(last) ? [2 * x - hx, 2 * y - hy] : [x, y], e = [n() + ox, n() + oy]; bez(r.pts, [x, y], [x + (q[0] - x) * 2 / 3, y + (q[1] - y) * 2 / 3], [e[0] + (q[0] - e[0]) * 2 / 3, e[1] + (q[1] - e[1]) * 2 / 3], e); [hx, hy] = q; [x, y] = e; }
      else if (C === 'A') { const v = [n(), n(), n(), n(), n()], X = n() + ox, Y = n() + oy; arc(r.pts, x, y, v[0], v[1], v[2], !!v[3], !!v[4], X, Y); x = X; y = Y; }
      else throw new Error('path: ' + cmd);
    }
    last = C;
  }
  return out;
}

// ------------------------------------------------------------------------------------------------------------- areas
const toI = p => p.map(([x, y]) => ({ X: Math.round(x * K), Y: Math.round(y * K) }));
function run(type, a, b, fill = FT.pftNonZero) { const c = new Clip.Clipper(), o = []; if (a.length) c.AddPaths(a, PT.ptSubject, true); if (b?.length) c.AddPaths(b, PT.ptClip, true); c.Execute(type, o, fill, FT.pftNonZero); return o; }
const isArea = a => Array.isArray(a) && (a.length === 0 || a[0]?.[0]?.X !== undefined);
/** An area: from path data, from rings of [x, y], or already one. */
const area = (d, rule = 'nonzero') => isArea(d) ? d : run(CT.ctUnion, points(d).map(r => toI(r.pts)), null, rule === 'evenodd' ? FT.pftEvenOdd : FT.pftNonZero);
const join = (...a) => run(CT.ctUnion, a.flatMap(p => area(p)));
const cut = (a, ...b) => run(CT.ctDifference, area(a), b.flatMap(p => area(p)));
const both = (a, b) => run(CT.ctIntersection, area(a), area(b));
const ends = { round: ET.etOpenRound, butt: ET.etOpenButt, square: ET.etOpenSquare }, joins = { round: JT.jtRound, miter: JT.jtMiter, square: JT.jtSquare };
/** A line of one width along path data. */
function line(d, width, { cap = 'round', join: j = 'round' } = {}) { const o = new Clip.ClipperOffset(4, FINE * K), out = []; for (const r of points(d)) o.AddPath(toI(r.pts), joins[j], r.closed ? ET.etClosedLine : ends[cap]); o.Execute(out, width * K / 2); return run(CT.ctUnion, out, null); }
/** An area made bigger (or, below nothing, smaller) all round. */
function grow(a, by, j = 'round') { if (!by) return area(a); const o = new Clip.ClipperOffset(4, FINE * K), out = []; o.AddPaths(area(a), joins[j], ET.etClosedPolygon); o.Execute(out, by * K); return out; }
/** No gap and no splinter thinner than about 2r is left (corners stay as they are). */
const settle = (a, r = 1.6) => grow(grow(grow(a, r, 'miter'), -2 * r, 'miter'), r, 'miter');
/** The pieces of an area that are worth drawing: mostly wider than 2r (each keeps its own sharp ends). */
const stout = (a, r, share = .55) => { const o = [], holes = []; for (const ring of area(a)) (Clip.Clipper.Area(ring) > 0 ? o : holes).push(ring); return join(cut(o.filter(ring => size(grow(grow([ring], -r), r)) > share * size([ring])), holes)); };
/** Every point of an area moved by a function; long straight edges are cut up first if `step` is given. */
function warp(a, f, step = 0) { return area(a).map(ring => { const o = []; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length], n = step ? Math.max(1, Math.ceil(Math.hypot(q.X - p.X, q.Y - p.Y) / K / step)) : 1; for (let k = 0; k < n; k++) { const [x, y] = f(lerp(p.X, q.X, k / n) / K, lerp(p.Y, q.Y, k / n) / K); o.push({ X: Math.round(x * K), Y: Math.round(y * K) }); } }); return o; }); }
/** Moved, turned and scaled (a negative kx is a mirror). */
const put = (a, x = 0, y = 0, turn = 0, k = 1, kx = k) => { const c = Math.cos(rad(turn)), s = Math.sin(rad(turn)), o = warp(a, (u, v) => [x + u * kx * c - v * k * s, y + u * kx * s + v * k * c]); if (kx * k < 0) for (const r of o) r.reverse(); return o; };
const mirror = a => put(a, 0, 0, 0, 1, -1);
const twice = a => join(a, mirror(a));
const box = a => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const r of a) for (const p of r) { x0 = Math.min(x0, p.X); x1 = Math.max(x1, p.X); y0 = Math.min(y0, p.Y); y1 = Math.max(y1, p.Y); } return [x0 / K, y0 / K, x1 / K, y1 / K]; };
const size = a => a.reduce((s, r) => s + Clip.Clipper.Area(r), 0) / K / K;
const disc = (x, y, r, ry = r) => area(`M${x - r} ${y}A${r} ${ry} 0 1 1 ${x + r} ${y}A${r} ${ry} 0 1 1 ${x - r} ${y}Z`);
const ring = (x, y, r, w) => cut(disc(x, y, r + w / 2), disc(x, y, r - w / 2));
const rect = (x, y, w, h, r = 0) => area(r ? `M${x + r} ${y}H${x + w - r}Q${x + w} ${y} ${x + w} ${y + r}V${y + h - r}Q${x + w} ${y + h} ${x + w - r} ${y + h}H${x + r}Q${x} ${y + h} ${x} ${y + h - r}V${y + r}Q${x} ${y} ${x + r} ${y}Z` : `M${x} ${y}H${x + w}V${y + h}H${x}Z`);

/** A line's points, evenly spaced: [{ x, y, nx, ny, t }], n to its right hand. */
function along(d, step = 2) {
  const p = points(d)[0].pts, L = [0]; for (let i = 1; i < p.length; i++) L.push(L[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const all = L.at(-1), n = Math.max(2, Math.round(all / step)), o = []; let k = 1;
  for (let i = 0; i <= n; i++) { const s = all * i / n; while (k < p.length - 1 && L[k] < s) k++; const u = (s - L[k - 1]) / (L[k] - L[k - 1] || 1); o.push({ x: lerp(p[k - 1][0], p[k][0], u), y: lerp(p[k - 1][1], p[k][1], u), t: i / n, s }); }
  o.forEach((q, i) => { const a = o[Math.max(0, i - 1)], b = o[Math.min(n, i + 1)], l = Math.hypot(b.x - a.x, b.y - a.y) || 1; q.nx = -(b.y - a.y) / l; q.ny = (b.x - a.x) / l; q.a = Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI; });
  o.length_ = all; return o;
}
const steps = (w, t) => { if (typeof w === 'function') return w(t); const n = w.length - 1, u = t * n, i = Math.min(n - 1, Math.floor(u)), f = u - i, a = w[i], b = w[i + 1], da = i ? (b - w[i - 1]) / 2 : b - a, db = i < n - 1 ? (w[i + 2] - a) / 2 : b - a; return Math.max(0, (2 * f * f * f - 3 * f * f + 1) * a + (f * f * f - 2 * f * f + f) * da + (3 * f * f - 2 * f * f * f) * b + (f * f * f - f * f) * db); };
/** A stroke that swells and thins: widths along it, evenly spread (or a function of 0..1). */
function brush(d, widths, step = 2) {
  const p = along(d, step), a = [], b = []; for (const q of p) { const w = steps(widths, q.t) / 2; a.push([q.x + q.nx * w, q.y + q.ny * w]); b.push([q.x - q.nx * w, q.y - q.ny * w]); }
  const caps = [p[0], p.at(-1)].flatMap((q, i) => { const w = steps(widths, i) / 2; return w > .6 ? disc(q.x, q.y, w) : []; });
  return join([a.concat(b.reverse())], caps);
}

// ------------------------------------------------------------------------------------- areas back into smooth outlines
const sub = (a, b) => [a[0] - b[0], a[1] - b[1]], dot = (a, b) => a[0] * b[0] + a[1] * b[1], unit = a => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l]; }, mul = (a, k) => [a[0] * k, a[1] * k], plus = (a, b) => [a[0] + b[0], a[1] + b[1]];
const at = (c, t) => { const u = 1 - t; return [0, 1].map(i => u * u * u * c[0][i] + 3 * u * u * t * c[1][i] + 3 * u * t * t * c[2][i] + t * t * t * c[3][i]); };
function fit(p, t1, t2, tol, out) { // (Schneider's way: one curve if it is good enough, else two)
  const n = p.length - 1, d = Math.hypot(...sub(p[n], p[0]));
  if (n === 1) { out.push([p[0], plus(p[0], mul(t1, d / 3)), plus(p[1], mul(t2, d / 3)), p[1]]); return; }
  const L = [0]; for (let i = 1; i <= n; i++) L.push(L[i - 1] + Math.hypot(...sub(p[i], p[i - 1]))); let u = L.map(l => l / L[n]), worst = 0, where = n >> 1;
  for (let pass = 0; pass < 5; pass++) {
    let c00 = 0, c01 = 0, c11 = 0, x0 = 0, x1 = 0;
    for (let i = 0; i <= n; i++) { const t = u[i], v = 1 - t, a = mul(t1, 3 * v * v * t), b = mul(t2, 3 * v * t * t), q = sub(p[i], plus(mul(p[0], v * v * v + 3 * v * v * t), mul(p[n], t * t * t + 3 * v * t * t))); c00 += dot(a, a); c01 += dot(a, b); c11 += dot(b, b); x0 += dot(a, q); x1 += dot(b, q); }
    const det = c00 * c11 - c01 * c01; let a = det ? (x0 * c11 - x1 * c01) / det : 0, b = det ? (c00 * x1 - c01 * x0) / det : 0; if (a < d * 1e-3 || b < d * 1e-3 || a > 3 * L[n] || b > 3 * L[n]) a = b = d / 3;
    const c = [p[0], plus(p[0], mul(t1, a)), plus(p[n], mul(t2, b)), p[n]]; worst = 0;
    for (let i = 1; i < n; i++) { const e = Math.hypot(...sub(at(c, u[i]), p[i])); if (e > worst) { worst = e; where = i; } }
    if (worst < tol) { out.push(c); return; }
    if (worst > tol * 6) break;
    u = u.map((t, i) => { const v = 1 - t, q = sub(at(c, t), p[i]), e = [0, 1].map(k => 3 * v * v * (c[1][k] - c[0][k]) + 6 * v * t * (c[2][k] - c[1][k]) + 3 * t * t * (c[3][k] - c[2][k])), f = [0, 1].map(k => 6 * v * (c[2][k] - 2 * c[1][k] + c[0][k]) + 6 * t * (c[3][k] - 2 * c[2][k] + c[1][k])), z = dot(e, e) + dot(q, f); return i === 0 || i === n ? t : clamp(z ? t - dot(q, e) / z : t); });
  }
  const a = Math.max(0, where - 2), b = Math.min(n, where + 2), m = unit(sub(p[a], p[b])); fit(p.slice(0, where + 1), t1, m, tol, out); fit(p.slice(where), mul(m, -1), t2, tol, out);
}
/** An area as path data in whole units: straight edges as they are, everything else as curves. */
function text(a, tol = .4) {
  const R = v => String(Math.round(v)), soft = rad(36); let s = '';
  for (const path of Clip.Clipper.CleanPolygons(area(a), .02 * K)) {
    if (path.length < 3 || Math.abs(Clip.Clipper.Area(path)) < 34 * K * K) continue;
    // (what is round is written down as a circle)
    { const [x0, y0, x1, y1] = box([path]), x = (x0 + x1) / 2, y = (y0 + y1) / 2, r = (x1 - x0 + y1 - y0) / 4; if (path.length > 9 && path.every(p => Math.abs(Math.hypot(p.X / K - x, p.Y / K - y) - r) < .35 + r * .004)) { const X = Math.round(x), Y = Math.round(y), c = Math.round(r); s += `M${X - c} ${Y}A${c} ${c} 0 1 0 ${X + c} ${Y}A${c} ${c} 0 1 0 ${X - c} ${Y}Z`; continue; } }
    const q = path.map(p => [p.X / K, p.Y / K]), n = q.length, len = q.map((v, i) => Math.hypot(...sub(q[(i + 1) % n], v))), way = q.map((v, i) => unit(sub(q[(i + 1) % n], v))), bend = q.map((v, i) => Math.acos(clamp(dot(way[(i - 1 + n) % n], way[i]), -1, 1)));
    // an edge is meant to be straight if it is long and stands out from its neighbours (a slow curve is made of equal steps)
    const straight = len.map((l, i) => l > 34 || l > 8 && (bend[i] > .4 || l > 12 && len[(i - 1 + n) % n] < l * .3) && (bend[(i + 1) % n] > .4 || l > 12 && len[(i + 1) % n] < l * .3));
    const p = [], split = new Set(); q.forEach((v, i) => { const w = q[(i + 1) % n], k = Math.max(1, Math.ceil(len[i] / 3)); if (straight[i]) split.add(p.length); else if (straight[(i - 1 + n) % n]) split.add(p.length); for (let j = 0; j < k; j++) { const o = [lerp(v[0], w[0], j / k), lerp(v[1], w[1], j / k)]; o.edge = straight[i] ? i : -1; p.push(o); } });
    const N = p.length, walk = (i, r, step) => { let l = 0, k = i; while (l < r) { const j = (k + step + N) % N; l += Math.hypot(...sub(p[k], p[j])); k = j; if (k === i) break; } return p[k]; };
    const turn = p.map((v, i) => Math.acos(clamp(dot(unit(sub(v, walk(i, 2.6, -1))), unit(sub(walk(i, 2.6, 1), v))), -1, 1))), hard = new Set();
    turn.forEach((t, i) => { if (t < soft) return; for (let k = 1; k < 9 && k < N / 2; k++) for (const j of [(i + k) % N, (i - k + N) % N]) if (Math.hypot(...sub(p[j], p[i])) < 5 && (turn[j] > t || turn[j] === t && j < i)) return; hard.add(i); split.add(i); });
    const cuts = [...split].sort((x, y) => x - y), loop = !cuts.length; if (loop) cuts.push(0);
    let [px, py] = p[cuts[0]].map(Math.round), d = 'M' + px + ' ' + py;
    const to = (x, y) => { x = Math.round(x); y = Math.round(y); if (x === px && y === py) return ''; const o = x === px ? 'V' + y : y === py ? 'H' + x : 'L' + x + ' ' + y; px = x; py = y; return o; };
    cuts.forEach((c, i) => {
      const e = cuts[(i + 1) % cuts.length], piece = [p[c]]; for (let k = (c + 1) % N; ; k = (k + 1) % N) { piece.push(p[k]); if (k === e) break; }
      const A = piece[0], B = piece.at(-1), m = piece.length, l = Math.hypot(...sub(B, A)), off = l < 1 ? 1e9 : Math.max(...piece.map(v => Math.abs((v[0] - A[0]) * (B[1] - A[1]) - (v[1] - A[1]) * (B[0] - A[0])) / l));
      if (m === 2 || off < .3) { d += to(...B); return; }
      // where it runs smoothly into a straight edge, it leaves along that edge
      const before = p[(c - 1 + N) % N].edge, after = p[e].edge, t1 = loop ? unit(sub(piece[Math.min(2, m - 2)], piece[Math.max(1, m - 3)])) : !hard.has(c) && before >= 0 ? way[before] : unit(sub(piece[Math.min(2, m - 1)], A)), t2 = loop ? mul(t1, -1) : !hard.has(e) && after >= 0 ? mul(way[after], -1) : unit(sub(piece[Math.max(0, m - 3)], B)), curves = [];
      fit(piece, t1, t2, tol, curves);
      for (const [o, a, b, z] of curves) { if (Math.hypot(z[0] - px, z[1] - py) < 1.6) { d += to(...z); continue; } // (a parabola where that is as good: it takes a third less room)
        const e = Math.hypot(z[0] - 3 * b[0] + 3 * a[0] - o[0], z[1] - 3 * b[1] + 3 * a[1] - o[1]) * .0481; d += e < .4 ? 'Q' + [(3 * (a[0] + b[0]) - o[0] - z[0]) / 4, (3 * (a[1] + b[1]) - o[1] - z[1]) / 4, ...z].map(R).join(' ') : 'C' + [...a, ...b, ...z].map(R).join(' '); px = Math.round(z[0]); py = Math.round(z[1]); }
    });
    s += d + 'Z';
  }
  return s;
}

// ------------------------------------------------------------------------------------------------- inks, motifs, sheets
const INKS = { black: '#1a1722', red: '#7c1f2c', green: '#44603a' };
/** A motif: inks laid one over the other, and the silhouette that keeps its distance from everything round it. */
class Motif {
  constructor() { this.ink = { red: [], green: [], black: [] }; this.shape = []; }
  /** Bare fur: whatever was here is gone (and it belongs to the silhouette). */
  bare(...a) { const p = join(...a); this.shape = join(this.shape, p); for (const c in this.ink) this.ink[c] = cut(this.ink[c], p); return this; }
  lay(color, ...a) { const p = join(...a); this.shape = join(this.shape, p); for (const c in this.ink) this.ink[c] = c === color ? join(this.ink[c], p) : cut(this.ink[c], p); return this; }
  black(...a) { return this.lay('black', ...a); }
  red(...a) { return this.lay('red', ...a); }
  green(...a) { return this.lay('green', ...a); }
  /** A bare shape with an outline. */
  cel(a, width = 14) { const p = area(a); return this.bare(p).black(cut(grow(p, width / 2), grow(p, -width / 2))); }
  /** Another motif on top of this one, with a gap round it. */
  stamp(m, x = 0, y = 0, turn = 0, k = 1, kx = k, gap = 0) { const f = a => put(a, x, y, turn, k, kx), s = f(m.shape); if (gap !== null) this.bare(gap ? grow(s, gap) : s); for (const c in m.ink) if (m.ink[c].length) this.lay(c, f(m.ink[c])); return this; }
  map(f) { const o = new Motif(); for (const c in this.ink) o.ink[c] = f(this.ink[c]); o.shape = f(this.shape); return o; }
  /** Only what is inside (or outside) an area. */
  inside(a) { return this.map(p => both(p, a)); }
  outside(a) { return this.map(p => cut(p, a)); }
}
/** One sheet of skin; `round`: its top and bottom edge meet. */
class Skin {
  constructor(w, h, round) { this.w = w; this.h = h; this.round = round; this.ink = { red: [], green: [], black: [] }; this.taken = []; this.things = []; }
  /** Remembers a shape as taken; `gap`: how much bare room it wants from whatever comes under it. */
  keep(a, gap = null) { this.things.push({ a, b: box(a), gap }); this.taken = join(this.taken, a); return this; }
  /** What is taken near a shape, with a gap round it. */
  near(a, gap) { const [x0, y0, x1, y1] = box(a), o = []; for (const t of this.things) { const g = t.gap ?? gap, b = t.b; if (b[0] - g > x1 || b[2] + g < x0 || b[1] - g > y1 || b[3] + g < y0) continue; o.push(...((t.grown ??= {})[g] ??= grow(t.a, g))); } return o; }
  /** The same thing where it comes round again. */
  again(a) { if (!this.round) return area(a); const p = area(a), [, y0, , y1] = box(p), o = [p]; for (const s of [-1, 1]) if (y0 + s * this.h < this.h + 20 && y1 + s * this.h > -20) o.push(put(p, 0, s * this.h)); return o.length > 1 ? join(...o) : p; }
  bare(a) { const p = this.again(a); for (const c in this.ink) this.ink[c] = cut(this.ink[c], p); return this; }
  lay(color, a) { const p = this.again(a); for (const c in this.ink) this.ink[c] = c === color ? join(this.ink[c], p) : cut(this.ink[c], p); return this; }
  /** A motif put here, `gap` of bare fur round it; it is remembered, so that filling keeps away from it. */
  put(m, x, y, turn = 0, k = 1, { kx = k, gap = 12, keep = true } = {}) {
    const f = a => put(a, x, y, turn, k, kx), s = f(m.shape); if (gap !== null) this.bare(grow(s, gap)); for (const c in m.ink) if (m.ink[c].length) this.lay(c, f(m.ink[c])); if (keep) this.keep(this.again(s), keep === true ? null : keep); return this;
  }
  /** Behind everything that is already here, `gap` away from it (splinters are left out). */
  under(m, x = 0, y = 0, turn = 0, k = 1, { kx = k, gap = 12, least = 5 } = {}) {
    const f = a => put(a, x, y, turn, k, kx), all = this.again(f(m.shape)), seen = stout(cut(all, this.near(all, gap)), least, .4); for (const c in this.ink) this.ink[c] = join(cut(this.ink[c], seen), m.ink[c].length ? both(this.again(f(m.ink[c])), seen) : []); return this.keep(seen, null);
  }
  drawing(tol = .6) {
    const page = rect(-3, -3, this.w + 6, this.h + 6), black = both(settle(this.ink.black), page), layers = [];
    // (a colour runs a little way under the black beside it, so that no hair of fur shows between them)
    for (const c of ['red', 'green']) { const p = settle(this.ink[c], 1.2); if (p.length) layers.push([c, both(cut(join(p, both(grow(p, 4), black)), []), page)]); }
    layers.push(['black', black]);
    return { view: [this.w, this.h], layers: layers.map(([c, p]) => ({ d: text(p, tol), fill: INKS[c], rule: 'evenodd' })).filter(l => l.d) };
  }
  /** How much of it is inked. */
  covered() { return Object.values(this.ink).reduce((s, a) => s + size(both(a, rect(0, 0, this.w, this.h))), 0) / this.w / this.h; }
}

// ------------------------------------------------------------------------------------------------------ filling what is left
/** How far every spot of a sheet is from what is already on it: a coarse map to pack small things by. */
class Room {
  constructor(skin, cell = 5, taken = skin.taken) {
    this.skin = skin; this.cell = cell; this.w = Math.ceil(skin.w / cell); this.h = Math.round(skin.h / cell); this.d = new Float32Array(this.w * this.h).fill(1e3);
    // (which cells are covered: a crossing count along every row)
    const at = Array.from({ length: this.h }, () => []); for (const r of area(taken)) r.forEach((p, i) => { const q = r[(i + 1) % r.length], y0 = p.Y / K / cell - .5, y1 = q.Y / K / cell - .5; if (y0 === y1) return; const [a, b] = y0 < y1 ? [y0, y1] : [y1, y0]; for (let y = Math.max(0, Math.ceil(a)); y < b && y < this.h; y++) at[y].push(lerp(p.X, q.X, (y - y0) / (y1 - y0)) / K / cell - .5); });
    at.forEach((xs, y) => { xs.sort((a, b) => a - b); for (let i = 0; i + 1 < xs.length; i += 2) for (let x = Math.max(0, Math.ceil(xs[i])); x <= xs[i + 1] && x < this.w; x++) this.d[y * this.w + x] = 0; });
    const pass = (from, to, step, nb) => { for (let y = from; y !== to; y += step) for (let i = 0; i < this.w; i++) { const x = step > 0 ? i : this.w - 1 - i, k = this.row(y) * this.w + x; for (const [dx, dy, c] of nb) { const X = x + dx * step, Y = y + dy * step; if (X < 0 || X >= this.w || !skin.round && (Y < 0 || Y >= this.h)) continue; const v = this.d[this.row(Y) * this.w + X] + c * cell; if (v < this.d[k]) this.d[k] = v; } } }, nb = [[-1, 0, 1], [0, -1, 1], [-1, -1, 1.414], [1, -1, 1.414]];
    for (let n = 0; n < (skin.round ? 2 : 1); n++) { pass(0, this.h, 1, nb); pass(this.h - 1, -1, -1, nb); }
  }
  row(y) { return ((y % this.h) + this.h) % this.h; }
  /** The middle of the biggest gap that is left (a little shaken, so that it does not look counted out). */
  widest(rnd, where = () => true) { let won = null; for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) { const d = this.d[j * this.w + i]; if (d < 6) continue; const x = (i + .5) * this.cell, y = (j + .5) * this.cell; if (!where(x, y)) continue; const v = d * (1 + .25 * rnd()); if (!won || v > won.v) won = { x, y, d, v }; } return won; }
  /** Something round is put there. */
  take(x, y, r) { const R = r + 160, c = this.cell; for (let j = Math.floor((y - R) / c); j <= (y + R) / c; j++) { if (!this.skin.round && (j < 0 || j >= this.h)) continue; for (let i = Math.max(0, Math.floor((x - R) / c)); i <= (x + R) / c && i < this.w; i++) { const k = this.row(j) * this.w + i, v = Math.max(0, Math.hypot((i + .5) * c - x, (j + .5) * c - y) - r); if (v < this.d[k]) this.d[k] = v; } } }
}

// =========================================================================================================== TATTOOS AND LETTERS
const M = () => new Motif();
const poly = (...p) => area([p]);
const polar = (r, a) => [r * Math.cos(rad(a)), r * Math.sin(rad(a))];
/** A tuft of fur on the rim of a round thing: at the angle `a`, `wide` to both sides of it, `long` beyond the rim, leaning on by `lean`. */
const tuft = (r, a, wide, long, lean = 12) => poly(polar(r * .8, a - wide), polar(r, a - wide), polar(r + long, a + lean), polar(r, a + wide), polar(r * .8, a + wide));
/** Something in front of what is there already, parted from it by a line of black. */
const over = (m, o, x = 0, y = 0, turn = 0, k = 1, kx = k, edge = 11) => { m.black(grow(put(o.shape, x, y, turn, k, kx), edge)); return m.stamp(o, x, y, turn, k, kx, 0); };

// ------------------------------------------------------------------------------------------------------------- the chain
/** `n` links along a path, edge on and face on by turns: bare things on black, each parted from the next by a line of black. `face`: which of them (0 or 1) are seen face on. */
function chain(d, n, { wide = 62, thick = 17, part = 8, face = 1 } = {}) {
  const m = M(), p = along(d, 1), step = p.length_ / n, rings = [], bars = [], holes = [], l = step / 2 + thick * .85, b = step / 2 + thick * .3, w = wide / 2;
  for (let i = 0; i < n; i++) { const q = p[Math.min(p.length - 1, Math.round((i + .5) * step))];
    if (i % 2 === face) holes.push(put(rect(-l + thick, -w + thick, 2 * l - 2 * thick, 2 * w - 2 * thick, w - thick), q.x, q.y, q.a)), rings.push(put(cut(rect(-l, -w, 2 * l, 2 * w, w * .92), rect(-l + thick, -w + thick, 2 * l - 2 * thick, 2 * w - 2 * thick, w - thick)), q.x, q.y, q.a)); else bars.push(put(rect(-b, -thick * .68, 2 * b, thick * 1.36, thick * .68), q.x, q.y, q.a)); }
  m.black(...holes); for (const f of rings) m.bare(f); for (const e of bars) m.black(grow(e, part)).bare(e); return m;
}

// ------------------------------------------------------------------------------------------------- the koala's own skull
/** Bare on black: a koala's skull in his own green rag, with the ring in his nose, his teeth on the gang's chain. */
function skull() {
  const m = M();
  // the ears: big, round, shaggy below, and a pale tuft in the hollow of each (pale fur all the way round the hollow: open on one side it would be a curl)
  const ear = join(disc(0, 0, 70), tuft(67, 4, 17, 22), tuft(67, 39, 18, 30), tuft(67, 74, 18, 27)), hole = both(disc(13, 0, 35), poly([-30, -40], [60, -40], [60, 6], [42, -3], [32, 19], [18, 0], [7, 22], [-6, 2], [-16, 16], [-30, 8]));
  for (const s of [1, -1]) { const at = a => put(a, s * 150, -78, 0, 1, s); m.bare(at(ear)).black(at(hole)); }
  // the bone: jaw, then skull
  const jaw = twice('M-2 162H46C60 160 68 148 71 130L75 70L94 62L95 130C94 176 66 208 -2 208Z'), bone = twice('M-2 -126C56 -126 98 -100 104 -52C106 -34 98 -22 107 -6C116 14 106 34 86 42C72 48 65 56 64 70L61 106C40 114 20 116 -2 116Z');
  m.black(grow(jaw, 9)).bare(jaw).black(grow(bone, 12)).bare(bone);
  // eyes that scowl, the long nose
  m.black(twice('M28 -4C25 -18 32 -26 42 -31L87 -53C102 -36 100 -2 78 13C57 26 32 19 28 -4Z')).bare(twice(disc(54, -13, 8.5)));
  const nose = area('M0 -31C12 -31 18 -20 20 -4C23 14 34 24 34 45C34 63 19 73 0 73C-19 73 -34 63 -34 45C-34 24 -23 14 -20 -4C-18 -20 -12 -31 0 -31Z'); m.black(nose);
  // the rag: spots, and a hem over the brows
  const cloth = both(join(grow(bone, 9), disc(0, -84, 99, 70)), area('M-140 -200H140V-50Q74 -84 0 -84T-140 -50Z'));
  m.bare(cloth).green(grow(cloth, -8)).bare(...[[-67, -100], [-25, -124], [18, -112], [57, -112]].map(([x, y]) => disc(x, y, 10))).black(both(line('M-140 -49Q-74 -83 0 -83T140 -49', 13), grow(cloth, 7)));
  // the chain, and his teeth on it
  over(m, chain('M-216 92Q0 196 216 92', 7, { face: 0 }), 0, 0, 0, 1, 1, 8);
  const upper = join(twice('M3 104H31V145C31 154 26 158 17 158C8 158 3 154 3 145Z'), twice('M38 104H59L56 127C53 138 41 139 40 128Z'));
  m.black(grow(upper, 7)).bare(upper, rect(-59, 94, 118, 14)).black(line('M0 122V160', 6), ...[-42, -21, 0, 21, 42].map(x => line(`M${x} 160V186`, 6)));
  // the ring in his nose: bare in the hole, black on the bone
  const r = ring(0, 85, 19, 9); m.bare(both(r, nose)).black(cut(r, nose));
  return m;
}
// ------------------------------------------------------------------------------------------------------ night: the moon
/** He throws back his head and howls at it: a koala on his branch, black, before the full moon, bare. */
function howl(r = 134) {
  const m = M(), moon = disc(0, 0, r), he = M(); m.bare(moon);
  // his head by itself, looking to the left; it is then thrown back
  const back = a => put(a, 0, -46, 42), ear = put(join(disc(0, 0, 34), tuft(33, 2, 17, 15), tuft(33, 38, 18, 20), tuft(33, 74, 18, 17)), 38, -44, 0), nose = disc(-41, 2, 22, 27);
  he.black('M-6 -30C20 -44 52 -34 66 -8C84 26 84 52 78 70H-56C-68 70 -70 54 -56 49C-46 46 -40 40 -40 26C-40 4 -36 -10 -6 -30Z');
  he.black(back(join(disc(0, 0, 48, 45), nose, 'M-40 26C-46 47 -36 60 -16 53L10 38L-10 10Z', tuft(45, 112, 15, 15, 8), tuft(45, 84, 14, 12, 8)))).bare(back(area('M-68 36C-54 30 -34 26 -6 23C-20 36 -34 42 -54 44Z')));
  // (the ear on the back of his head is solid black with one plain disc in it: a hollow with a black band round it is a curl, a ragged one a crown)
  he.black(back(ear)).bare(back(disc(41, -47, 12.5)));
  he.bare(back(both(cut(grow(nose, 6), nose), poly([-30, -30], [20, -30], [20, 22], [-30, 22]))), back(brush('M-3 -4C2 3 11 3 16 -3', [4, 8, 4])));
  he.bare(brush('M12 0C6 18 -8 28 -32 33', [0, 7, 7, 4]), brush('M30 66C4 62 6 34 30 24', [4, 7, 7, 0]));
  m.stamp(he, 0, 0, 0, 1, 1, null);
  m.black(both(brush(`M${-r - 6} 88C-80 78 -30 86 20 78C60 72 100 78 ${r + 6} 66`, [16, 24, 27, 24, 16]), moon));
  return m;
}

// ------------------------------------------------------------------------------------------------------ the home island
/** A palm's frond from 0,0: a rib from there by way of (cx,cy) to (x,y), and `n` leaflets, `wide` at the most, hanging from it like the teeth of a comb. */
const frond = (cx, cy, x, y, wide, n = 6) => { const p = along(`M0 0Q${cx} ${cy} ${x} ${y}`, 1.5), N = p.length - 1, s = Math.sign(x) || 1, parts = []; for (let i = 0; i < n; i++) { const t = .1 + .8 * i / (n - 1), a = p[Math.round(Math.max(0, t - .1) * N)], b = p[Math.round(Math.min(1, t + .085) * N)], q = p[Math.round(t * N)], l = wide * Math.sin(Math.PI * (.26 + .56 * t)); parts.push(poly([a.x, a.y], [b.x, b.y], [q.x + s * l * .6, q.y + l])); } return join(...parts, brush(p.map(q => [q.x, q.y]), [14, 15, 11, 3])); };
/** A palm before the setting sun: a bare disc, barred with black and red where it goes down, on black. */
function sunset(r = 134) {
  const m = M(), sun = disc(0, 0, r); m.bare(sun);
  // it goes down in bars, each wider apart than the one before; the lowest are red
  m.red(both(rect(-r, 40, 2 * r, r), sun)).black(...[[34, 10], [64, 13], [95, 16]].map(([y, h]) => both(rect(-r, y, 2 * r, h), sun)));
  // the palm: a trunk that leans, seven fronds, nuts
  const top = [14, -42], f = (...a) => put(frond(...a), ...top);
  m.black(both(brush(`M-52 140C-50 88 -22 14 ${top[0]} ${top[1]}`, [34, 23, 19, 17]), join(sun, rect(-r, 100, 2 * r, 80))));
  m.black(f(56, -42, 106, 22, 36), f(-58, -42, -112, 24, 36), f(48, -66, 88, -44, 28, 5), f(-48, -68, -92, -46, 28, 5), f(40, 6, 52, 64, 24, 5), f(-38, 8, -54, 62, 24, 5), f(0, -50, 30, -78, 18, 4), disc(top[0] - 12, top[1] + 13, 11), disc(top[0] + 10, top[1] + 14, 11), disc(...top, 15));
  // light on the water
  const glint = (x, y, l, t = 10) => brush(`M${x - l / 2} ${y}H${x + l / 2}`, [0, t, t, 0]); m.bare(glint(14, r + 20, 170), glint(-34, r + 42, 110), glint(56, r + 42, 60));
  return m;
}

// ---------------------------------------------------------------------------------------------------- gum leaves and gumnuts
/** A gum leaf from its stalk at 0,0 out along +x: long and sickle-shaped, sagging by `sag` of its length. how: 'black' (its rib bare) | 'green' (one half green, one bare, a black edge) | 'half' | 'bare' (for a black ground). */
function leaf(length, width, sag = .16, how = 'black', stalk = 16) {
  const m = M(), d = `M${-stalk} ${-stalk * .1}Q${length * .5} ${length * sag * 2} ${length} 0`, p = along(d, 3), full = t => { const u = Math.max(0, (t * (length + stalk) - stalk) / length); return u <= 0 ? 0 : Math.pow(Math.sin(Math.PI * Math.pow(u, .66)), 1.12) * width * 1.04; };
  const edge = s => p.map(q => [q.x + s * q.nx * full(q.t) * (s > 0 ? .46 : .54), q.y + s * q.ny * full(q.t) * (s > 0 ? .46 : .54)]), mid = p.map(q => [q.x, q.y]);
  const upper = area([mid.concat(edge(-1).reverse())]), lower = area([mid.concat(edge(1).reverse())]), all = join(upper, lower), stem = brush(d, t => t < .16 ? 11 : lerp(9, 3, t)), rib = brush(d, t => lerp(9.5, 5, t));
  if (how === 'black') m.black(all).bare(both(rib, grow(all, -6))).black(brush(`M${-stalk} ${-stalk * .1}L4 0`, [11, 9]));
  else if (how === 'bare') m.bare(all, brush(`M${-stalk} ${-stalk * .1}L4 0`, [10, 9])).black(both(rib, grow(all, -7)));
  else if (how === 'dusk') m.bare(all, brush(`M${-stalk} ${-stalk * .1}L4 0`, [10, 9])).green(grow(cut(upper, stem), -4)).black(both(rib, grow(all, -7)));
  else { m.bare(all).black(cut(grow(all, 5.5), grow(all, -5.5))).lay(how === 'green' ? 'green' : 'black', grow(cut(upper, stem), -2)).black(stem); if (how === 'green') m.black(both(grow(cut(all, grow(all, -5.5)), .1), all)); }
  return m;
}

// ------------------------------------------------------------------------------------------------ the dagger, the cards
/** A dagger stuck through a gum leaf, a small koala on its pommel: bare on black. */
function dagger() {
  const m = M(), knife = M();
  knife.bare('M-37 -78H37L33 128L0 222L-33 128Z').black('M6 -62H22L20 122L6 168Z');
  over(knife, M().bare(join(rect(-76, -108, 152, 36, 10), disc(-84, -90, 25), disc(84, -90, 25))).black(disc(-84, -90, 9), disc(84, -90, 9)), 0, 0, 0, 1, 1, 10);
  const grip = rect(-24, -184, 48, 72, 4); knife.bare(grip, rect(-24, -116, 48, 12)).black(...[0, 1, 2].map(i => both(line(`M-32 ${-118 - i * 22}L32 ${-137 - i * 22}`, 10), grip)));
  const head = join(disc(0, -218, 42, 38), disc(-43, -250, 25), disc(43, -250, 25)); over(knife, M().bare(head).black(disc(-44, -251, 11), disc(44, -251, 11), disc(-17, -226, 7), disc(17, -226, 7), disc(0, -208, 10, 17)), 0, 0, 0, 1, 1, 8);
  // the leaf: the blade goes in at the slit and comes out below
  const l = leaf(340, 112, .13, 'dusk', 26).map(a => put(a, -156, 134, -41)), slit = 46;
  m.stamp(knife, 0, 0, 0, 1, 1, 0); over(m, l, 0, 0, 0, 1, 1, 11);
  const front = area(`M-140 -320H140V${slit - 105}L-140 ${slit + 118}Z`); over(m, knife.inside(front), 0, 0, 0, 1, 1, 10);
  return m;
}
const heart = k => put('M0 -46C14 -88 62 -104 96 -84C136 -60 134 -8 106 34C84 66 40 92 0 130C-40 92 -84 66 -106 34C-134 -8 -136 -60 -96 -84C-62 -104 -14 -88 0 -46Z', 0, 0, 0, k);
/** Three cards, bare on black: a gum leaf, a koala, a heart. */
function cards() {
  const m = M(), card = rect(-72, -104, 144, 208, 18), R = 330, h = put(heart(.52), 12, -8);
  const face = {
    leaf: c => c.stamp(leaf(158, 62, .16, 'green', 12), -44, 70, -62, 1, 1, null),
    heart: c => c.red(h).black(cut(grow(h, 6), h)),
    koala: c => c.black(join(disc(0, 14, 58, 53), disc(-46, -38, 31), disc(46, -38, 31))).bare(disc(-48, -40, 14), disc(48, -40, 14), twice(brush('M10 -10L29 -18', [10, 9])), twice(disc(31, 5, 7.5)), disc(0, 28, 17, 27)).black(disc(0, 27, 9, 19)), // (a scowl, and no crown: a crown is some gang's mark)
  };
  for (const [name, a] of [['leaf', -24], ['heart', 24], ['koala', 0]]) { const c = M().bare(card); face[name](c); over(m, c, R * Math.sin(rad(a)), R - R * Math.cos(rad(a)), a, 1, 1, 12); }
  return m;
}

// ------------------------------------------------------------------------------------------------------------ letters
/** The letters of the gang's own patch (heavy, western, cut with a knife), 100 high: [width, outline]. */
const LETTERS = {
  B: [82, 'M0 0H50C69 0 78 9 78 25C78 37 74 45 66 49C76 53 82 62 82 74C82 91 71 100 51 100H0C4 92 6 84 6 74V59Q5 53 -2 50Q5 47 6 41V26C6 16 4 8 0 0ZM35 22V39H43C50 39 53 36 53 30.5C53 25 50 22 43 22ZM35 60V78H45C52 78 55 75 55 69C55 63 52 60 45 60Z'],
  E: [72, 'M0 0H67C65 12 66 24 69 37C60 28 51 24 35 24V39H41C49 39 53 36 57 30C55 44 55 57 57 71C53 64 49 61 41 61H35V76C52 76 62 72 72 62C69 76 69 88 72 100H0C4 92 6 84 6 74V59Q5 53 -2 50Q5 47 6 41V26C6 16 4 8 0 0Z'],
  F: [70, 'M0 0H67C65 12 66 24 69 37C60 28 51 24 35 24V41H41C49 41 53 38 57 32C55 46 55 59 57 73C53 66 49 63 41 63H35V74C35 84 37 92 41 100Q20 96 0 100C4 92 6 84 6 74V59Q5 53 -2 50Q5 47 6 41V26C6 16 4 8 0 0Z'],
  G: [86, 'M74 1C72 13 73 25 76 38L51 37C50 28 48 24 43 24C37 24 34 28 34 36V64C34 72 37 76 43 76C49 76 52 73 52 67C49 66 46 66 42 67C44 61 44 55 42 49Q64 53 89 49C83 56 80 62 80 71V72C80 91 66 101 43 101C19 101 6 88 6 65V59Q5 53 -2 50Q5 47 6 41V35C6 12 19 -1 41 -1C51 -1 58 2 64 7Z'],
  I: [41, 'M0 0Q20 4 41 0C37 8 35 16 35 26V41Q36 47 43 50Q36 53 35 59V74C35 84 37 92 41 100Q20 96 0 100C4 92 6 84 6 74V59Q5 53 -2 50Q5 47 6 41V26C6 16 4 8 0 0Z'],
  L: [70, 'M0 0Q20 4 41 0C37 8 35 16 35 26V75C52 76 62 71 71 58C68 74 68 88 71 100H0C4 92 6 84 6 74V59Q5 53 -2 50Q5 47 6 41V26C6 16 4 8 0 0Z'],
  M: [116, 'M0 0Q18 3 35 0L58 40L81 0Q98 3 116 0C112 8 110 16 110 26V41Q111 47 118 50Q111 53 110 59V74C110 84 112 92 116 100Q97 96 79 100C81 92 82 84 82 74V47L58 86L34 47V74C34 84 35 92 37 100Q19 96 0 100C4 92 6 84 6 74V59Q5 53 -2 50Q5 47 6 41V26C6 16 4 8 0 0Z'],
  O: [86, 'M43 -1C67 -1 80 12 80 35V41Q81 47 88 50Q81 53 80 59V65C80 88 67 101 43 101C19 101 6 88 6 65V59Q5 53 -2 50Q5 47 6 41V35C6 12 19 -1 43 -1ZM43 24C37 24 34 28 34 36V64C34 72 37 76 43 76C49 76 52 72 52 64V36C52 28 49 24 43 24Z'],
  S: [78, 'M71 1C69 13 70 25 73 39L48 38C47 28 43 23 37 23C32 23 29 25 29 29C29 34 34 36 44 39C66 46 78 54 78 72C78 90 64 101 42 101C31 101 22 98 15 93L4 100C6 88 5 74 1 61L28 62C29 72 34 77 41 77C47 77 50 75 50 71C50 66 45 63 35 60C12 53 2 45 2 28C2 10 15 -1 36 -1C46 -1 54 2 61 7Z'],
  T: [86, 'M0 0H86C84 12 84 26 87 42C79 32 71 28 57 28V47Q58 53 65 56Q58 59 57 65V76C57 86 59 93 63 100Q43 96 23 100C27 93 29 86 29 76V65Q28 59 21 56Q28 53 29 47V28C15 28 7 32 -1 42C2 26 2 12 0 0Z'],
  U: [88, 'M0 0Q20 4 37 0C35 8 34 16 34 26V62C34 71 38 75 44 75C50 75 54 71 54 62V26C54 16 53 8 51 0Q68 4 88 0C84 8 82 16 82 26V41Q83 47 90 50Q83 53 82 59V64C82 88 67 101 44 101C21 101 6 88 6 64V59Q5 53 -2 50Q5 47 6 41V26C6 16 4 8 0 0Z'],
  Y: [88, 'M-1 0Q19 4 38 0C36 8 38 16 44 32C50 16 52 8 50 0Q69 4 89 0C84 7 80 15 76 25L68 44Q68 49 74 54Q64 55 58 62V76C58 86 60 93 64 100Q44 96 24 100C28 93 30 86 30 76V62Q24 55 14 54Q20 49 20 44L12 25C8 15 4 7 -1 0Z'],
  // (a spark plug for an I: terminal, ribbed porcelain, hexagon, thread, electrode; all nearly as wide as the hexagon, or it looks like a cross)
  '!': [46, 'M14 0H32V8H40V15H34V21H40V28H34V34H40V41L46 47V59L40 65L34 70L40 75L34 80L40 85V100H12V92H32V86H6L12 80L6 75L12 70L6 65L0 59V47L6 41V34H12V28H6V21H12V15H6V8H14Z'],
};
/** A letter with a thorn taken off ('left', 'right', 'both'). */
const bald = (d, side) => d.replace(/[VL]-?[\d.]+(?: -?[\d.]+)?Q(-?[\d.]+ ){2}(-?[\d.]+) -?[\d.]+Q(-?[\d.]+ ){2}(-?[\d.]+) -?[\d.]+(?=[VLC])/g, (all, _, tip, __, end) => side === 'both' || (+tip > +end) === (side === 'right') ? '' : all);
/** A line of letters, 100 high, its left top corner at 0,0: { a, w }. The white between two letters is the same for every pair (counted no deeper than 15). `trim`: { 3: 'left' } takes that thorn off the fourth letter. */
function word(s, { gap = 8, space = 28, trim = {} } = {}) {
  const rows = []; for (let v = 1.5; v < 100; v += 3.3) rows.push(v);
  const all = [...s].map((c, i) => c === ' ' ? null : area(trim[i] ? bald(LETTERS[c][1], trim[i]) : LETTERS[c][1], 'evenodd'));
  const sides = all.map(a => a && rows.map(v => { let l = 1e9, r = -1e9; for (const p of a) p.forEach((A, i) => { const B = p[(i + 1) % p.length], y = v * 100; if (A.Y > y !== B.Y > y) { const x = (A.X + (y - A.Y) / (B.Y - A.Y) * (B.X - A.X)) / 100; l = Math.min(l, x); r = Math.max(r, x); } }); return [l, r]; }));
  let x = 0, last = -1, more = 0; const o = [];
  all.forEach((a, i) => { if (!a) { more = space; return; } if (last >= 0) { let lo = -200, hi = 200; for (let n = 0; n < 40; n++) { const m = (lo + hi) / 2; let sum = 0, least = 1e9; rows.forEach((_, j) => { const g = m + sides[i][j][0] - sides[last][j][1]; if (g < 1e8) { least = Math.min(least, g); sum += Math.min(g, 15); } else sum += 15; }); if (sum / rows.length > gap && least > gap * .5) hi = m; else lo = m; } x += hi + more; more = 0; } o.push(put(a, x, 0)); last = i; });
  const b = box(join(...o)); return { a: put(join(...o), -b[0], 0), w: b[2] - b[0] };
}
/** Bent over an arch of radius `r` at the middle of the letters, which are `h` high; the word's middle comes to 0,0. */
const arched = (a, w, r, h) => warp(a, (x, y) => { const f = (x - w / 2) / r, q = r + h / 2 - y; return [q * Math.sin(f), r - q * Math.cos(f)]; }, 5);
/** The side of a thing that is thrown down and to the right: everything it passes over on the way. */
const thrown = (a, dx, dy) => join(a, put(a, dx, dy), ...area(a).map(r => join(...r.map((p, i) => { const q = r[(i + 1) % r.length], x = dx * 100, y = dy * 100, o = [p, q, { X: q.X + x, Y: q.Y + y }, { X: p.X + x, Y: p.Y + y }]; return (q.X - p.X) * y - (q.Y - p.Y) * x < 0 ? [o.reverse()] : [o]; }))));

// ------------------------------------------------------------------------------------------------------------------ MUM
function mum() {
  const m = M(), h = put(heart(1.3), 0, -6), shade = grow(grow(cut(h, put(h, -19, -17)), -3.5), 3.5);
  m.bare(grow(h, 8)).red(h).black(shade, cut(grow(h, 8), grow(h, -8))).bare(brush('M-121 -40C-120 -76 -103 -94 -74 -100', [0, 16, 16, 0]));
  // the scroll: its middle, and two tails folded behind it, cut square
  for (const s of [1, -1]) { const t = area([[[s * 124, 34], [s * 218, 12], [s * 196, 62], [s * 226, 110], [s * 128, 132]]]); m.black(grow(t, 7)).bare(grow(t, -7)); }
  const front = area('M-164 -36Q0 -64 164 -36V94Q0 66 -164 94Z'); m.bare(grow(front, 15)).black(grow(front, 7)).bare(grow(front, -7));
  const w = word('MUM', { gap: 9, trim: { 1: 'both' } }), kx = 290 / w.w; m.black(warp(put(w.a, -145, -48, 0, 1.0, kx), (x, y) => [x, y + 27 * (x / 164) ** 2 + 3], 6));
  return m;
}
// ------------------------------------------------------------------------------------------------------ flower and bird
/** A swallow on the turn, as sailors wear them: one wing up, one down, a long fork, a red throat. */
function swallow() {
  const m = M();
  const up = area('M-52 -62C-50 -124 -6 -178 78 -200C66 -178 62 -164 62 -150L84 -152C68 -136 60 -124 57 -112L76 -110C60 -98 50 -88 44 -76L62 -70C44 -58 28 -44 14 -22Z');
  const low = area('M-70 -20C-116 20 -140 82 -126 164C-112 144 -100 134 -88 128L-84 150C-74 132 -64 122 -54 116L-46 136C-38 116 -28 106 -18 98L-8 116C-2 92 6 74 14 36Z');
  const body = area('M-88 -84C-66 -92 -44 -86 -24 -66C6 -36 30 -2 50 30L34 50C-10 44 -62 26 -94 -8C-112 -26 -116 -48 -110 -62C-106 -74 -98 -81 -88 -84Z');
  const tail = join(area('M34 8C74 26 118 34 178 26C140 54 92 66 48 56Z'), area('M52 34C72 62 90 104 94 166C64 134 42 96 26 48Z'));
  m.black(up, low, body, tail, area('M-104 -74L-148 -54L-106 -44Z'));
  m.bare(brush('M-34 -78C-26 -118 4 -152 46 -172', [0, 10, 10, 0]), brush('M-16 -62C-10 -94 10 -116 38 -130', [0, 10, 9, 0]), brush('M-84 14C-110 44 -118 82 -112 118', [0, 10, 10, 0]), brush('M-58 26C-78 52 -84 74 -80 98', [0, 10, 9, 0]));
  m.red('M-114 -46C-112 -22 -92 -4 -72 2C-62 -8 -64 -28 -76 -38C-88 -46 -102 -48 -114 -46Z').bare('M-64 6C-36 20 2 32 34 36C12 8 -20 -18 -52 -28C-50 -16 -54 -2 -64 6Z', disc(-90, -62, 6));
  return m;
}
/** Frangipani: five broad petals, each lying over the next, a red heart. */
function frangipani(r = 100) {
  const petal = area('M2 8C-26 -8 -56 -40 -52 -74C-48 -104 -14 -114 14 -102C42 -90 50 -62 40 -36C32 -16 18 0 2 8Z'), m = M(), one = i => put(petal, 0, 0, 72 * i + 6), edge = 15;
  const lay = (i, only) => { const p = one(i), f = a => only ? both(a, only) : a; m.black(f(grow(p, edge / 2))).bare(f(grow(p, -edge / 2))); m.black(f(put(join(brush('M-3 -10C-14 -32 -24 -50 -26 -74', [17, 15, 0]), brush('M3 -12C6 -34 4 -52 -2 -80', [15, 13, 0]), brush('M8 -12C18 -26 22 -36 24 -50', [13, 11, 0])), 0, 0, 72 * i + 6))); };
  for (let i = 0; i < 5; i++) lay(i); lay(0, cut(grow(one(0), edge), grow(one(1), edge / 2)));
  m.red(join(...[0, 1, 2, 3, 4].map(i => put(area('M-10 2C-17 -10 -12 -32 0 -34C12 -32 17 -10 10 2Z'), 0, 0, 72 * i + 6)))).black(disc(0, 0, 7));
  return m.map(a => put(a, 0, 0, 0, r / 108));
}
/** GUM LIFE, a joke worn with complete seriousness: bare letters on a black board, the I a spark plug. */
function gumLife() {
  const m = M(), W = 152, H = 97, n = 18, hh = 78, wide = 262, a = word('GUM', { gap: 9, trim: { 1: 'both' } }), b = word('L!FE', { gap: 9, trim: { 2: 'left', 3: 'left' } });
  m.black(poly([-W + n, -H], [W - n, -H], [W - n, -H + n], [W, -H + n], [W, H - n], [W - n, H - n], [W - n, H], [-W + n, H], [-W + n, H - n], [-W, H - n], [-W, -H + n], [-W + n, -H + n]));
  return m.bare(put(a.a, -wide / 2, -hh - 5.5, 0, hh / 100, wide / a.w), put(b.a, -wide / 2, 6.5, 0, hh / 100, wide / b.w));
}
/** A steel nut: six sides, a hole, and light along two of its flats. Straight light only: a crescent round a hole is a curl, rings within rings are somebody else's, and a cog is on a skinheads' badge. */
function hexNut(r = 54, turn = 14) {
  const at = (i, q) => polar(q, 60 * i + turn), lit = i => { const a = at(i, .8 * r), b = at(i + 1, .8 * r), p = t => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)].join(' '); return line(`M${p(.1)}L${p(.9)}`, .13 * r, { cap: 'butt' }); };
  return M().black(poly(...[0, 1, 2, 3, 4, 5].map(i => at(i, r)))).bare(disc(0, 0, .44 * r), lit(3), lit(4));
}
/** A gumnut hanging from 0,0: a fat little urn with a lip. */
function nut() {
  const m = M(); m.black('M-7 0C-32 7 -40 36 -29 54C-24 62 -20 66 -20 74H20C20 66 24 62 29 54C40 36 32 7 7 0Z').bare(brush('M-15 16C-23 28 -22 42 -15 53', [0, 9, 9, 0]));
  return m.black(grow(disc(0, 81, 28, 11), 6)).bare(grow(disc(0, 81, 28, 11), -3.5));
}

/** Gumnuts hanging together: [angle, stalk, size] each. */
function nuts(list = [[6, 26, .86], [-52, 50, .84], [50, 58, .8]]) { const m = M(), at = list.map(([a, l, k]) => [-l * Math.sin(rad(a)), l * Math.cos(rad(a)), a, k]); for (const [x, y, a, k] of at) m.stamp(nut(), x, y, a, k, k, 6); return m.stamp(M().black(...at.map(([x, y]) => brush(`M0 0L${x} ${y}`, [10, 8]))), 0, 0, 0, 1, 1, null); }

// --------------------------------------------------------------------------------------------------- the nut with wings
/** A wing nut: a hexagon nut round his navel, with wings on it as they are on the bonnet of a car. */
function wingNut() {
  const m = M(), wing = M();
  // four long feathers, and three short ones over their roots; each is a blade with a round end
  const plume = (x, y, cx, cy, u, v, w) => brush(`M${x} ${y}Q${cx} ${cy} ${u} ${v}`, t => w * (t < .84 ? lerp(.8, 1, t / .84) : Math.sqrt(Math.max(0, 1 - ((t - .84) / .16) ** 2))), 1.5);
  for (const q of [[40, 40, 110, 50, 196, 84, 27], [40, 20, 150, 22, 250, 64, 28], [40, -2, 180, -10, 292, 38, 29], [40, -26, 190, -52, 322, 8, 31]]) wing.stamp(M().black(plume(...q)), 0, 0, 0, 1, 1, 8);
  for (const q of [[40, 32, 84, 38, 118, 52, 24], [40, 10, 100, 8, 150, 28, 27], [40, -18, 110, -30, 176, -8, 30]]) wing.stamp(M().black(grow(plume(...q), 5)).bare(grow(plume(...q), -5)), 0, 0, 0, 1, 1, 0);
  m.stamp(wing).stamp(wing, 0, 0, 0, 1, -1);
  const nut = hexNut(70, 0).black(disc(0, 0, 18)); // (the hole is his navel)
  return m.stamp(nut, 0, 0, 0, 1, 1, 10);
}

/** A star of the kind that fills a gap in the night: four points, two of them long. */
const star = (r, thin = .26, tall = 1.25) => { const o = []; for (let i = 0; i < 8; i++) { const q = i % 2 ? r * thin : r * (i % 4 ? 1 : tall), a = rad(i * 45); o.push([q * Math.sin(a), -q * Math.cos(a)]); } return poly(...o); };

// ============================================================================================================== THE THREE SHEETS
const H = 1000;

// What one sees of an arm (y): from the road the upper arm about 310 and the forearm about 250; from in front 660; with his hands up 950.
// Lengthwise (x, counted from the shoulder) a shoulder pad hides it down to about 170 and a gauntlet from about 720 on; the elbow is at 500.
// ------------------------------------------------------------------------------------------------------------ his right arm: a night
function armR() {
  const s = new Skin(1000, H, true), rnd = dice(11), add = (m, x, y, k, kx = k) => s.put(m, x, y, 90, k, { kx, gap: 0 }); s.lay('black', rect(120, -20, 900, H + 40));
  add(skull(), 735, 318, .88);
  add(howl(), 632, 672, .95, -.95);
  add(dagger(), 636, 946, .88);
  add(sunset(), 338, 250, .95);
  add(cards(), 348, 742, .8);
  // moonlit leaves down the back of the arm
  for (const [x, y, a, l, w, how] of [[930, 66, 172, 200, 60, 'dusk'], [492, 78, 174, 180, 56, 'dusk']]) { const m = leaf(l, w, -.13, how, 10), f = p => s.again(put(p, x, y, a)), all = f(m.shape), free = cut(all, s.near(all, 11)); s.bare(free); for (const c in m.ink) if (m.ink[c].length) s.lay(c, both(f(m.ink[c]), free)); s.keep(free); }
  // the stars: the big ones where they are wanted, a few small ones and dots between them (no two dots near one another), and black left black
  const at = (x, y, r) => s.bare(r < 10 ? disc(x, y, r) : put(star(r), x, y, 90 + rnd(-8, 8))), map = new Room(s, 5), dots = [];
  for (const [x, y, r] of [[560, 204, 32], [548, 522, 32], [424, 446, 36], [262, 438, 28], [868, 604, 36], [908, 772, 30], [806, 838, 32], [214, 116, 30], [962, 912, 32], [206, 566, 28], [462, 838, 22], [178, 900, 30]]) { at(x, y, r); map.take(x, y, r * 1.6); }
  for (let k = 0; k < 60; k++) { const p = map.widest(rnd, x => x > 135 && x < 990); if (!p || p.d < 34) break; const dot = dots.every(d => Math.hypot(d.x - p.x, Math.min(Math.abs(d.y - p.y), H - Math.abs(d.y - p.y))) > 150); if (dot) dots.push(p); const r = dot ? 8 : rnd(18, 24); at(p.x, p.y, r); map.take(p.x, p.y, dot ? 40 : 54); }
  return s;
}
// ------------------------------------------------------------------------------------------------------------- his left arm: home
/** Leaves hung in behind everything that is there, one behind the other: [x, y, angle, length, width, how] each. Of each only the biggest piece that can still be seen, and only if that still is a leaf (`least` of it); none at all where `air` is. */
function behind(s, list, { gap = 9, least = .5, air = [] } = {}) {
  let n = 0; for (const [x, y, a, l, w, how] of list) {
    const m = leaf(l, w, a > 0 ? -.13 : .13, how, 6), f = p => put(p, x, y, a), one = f(m.shape), all = size(one); if (air.length && size(both(s.again(one), air)) > 40) continue;
    // (what hides it is looked for where the leaf is and where it comes round the arm again, or the sheet's two edges would not meet)
    const free = cut(one, ...[-s.h, 0, s.h].map(d => put(s.near(put(one, 0, d), gap), 0, -d))), top = Math.max(0, ...free.map(r => size([r]))); if (top < least * all) continue;
    const big = grow(grow([free.find(r => size([r]) === top)], -3.2, 'miter'), 3.2, 'miter'); if (size(big) < least * all) continue;
    for (const c in s.ink) if (m.ink[c].length) s.ink[c] = join(s.ink[c], s.again(both(f(m.ink[c]), big).filter(r => size([r]) < 0 || size([r]) > 260))); s.keep(s.again(big)); n++; // (no crumbs)
  }
  return n;
}
function armL() {
  const s = new Skin(1000, H, true), rnd = dice(34), add = (m, x, y, a, k, gap) => s.put(m, x, y, a, k, { gap });
  add(mum(), 366, 688, -90, .94, 15);
  add(swallow(), 324, 286, -90, 1, 15);
  add(gumLife(), 636, 262, -90, 1, 16);
  add(frangipani(98), 624, 606, -84, 1, 14);
  add(frangipani(80), 642, 794, -120, 1, 14);
  add(hexNut(), 478, 102, 0, 1, 12); // (the point of the elbow: from behind)
  // gumnuts, then gum leaves behind everything, hanging down the arm; air round the bird
  for (const [x, y, k, a, list] of [[210, 985, .84, -100], [562, 975, .84, -74], [498, 466, .74, -90, [[0, 34, 1]]]]) s.under(nuts(list), x, y, a, k, { gap: 9 });
  const air = join(...[0, H].map(d => grow(put(swallow().shape, 324, 286 - d, -90, 1), 24)));
  const some = (dx, dy, l, w, green) => { const o = []; for (let i = 0; i * dx < 1080; i++) for (let j = 0; j * dy < H - 1; j++) o.push([-70 + i * dx + (j % 2) * dx / 2 + rnd(-.14, .14) * dx, j * dy + rnd(-.16, .16) * dy, ((i + j) % 2 ? 1 : -1) * rnd(7, 27), rnd(...l), rnd(...w), rnd() < green ? 'green' : 'black', rnd()]); return o.sort((p, q) => p[6] - q[6]); };
  behind(s, some(122, 71.4, [195, 250], [62, 76], .22), { air, gap: 11, least: .64 }); behind(s, some(70, 55, [120, 155], [44, 54], .12), { air, gap: 13, least: .8 });
  return s;
}
// -------------------------------------------------------------------------------------------------------- his chest and belly
function chest() {
  const s = new Skin(1000, 901, false), kx = 1.02, h = 162, w = word('UTU BOYS', { gap: 8.5, space: 27 }), a = put(arched(put(w.a, 0, 0, 0, h / 100, kx), w.w * kx, 740, h), 496, 600), side = thrown(a, 16, 19);
  s.lay('red', side).bare(grow(a, 6)).lay('black', a); s.keep(grow(side, 2));
  s.put(wingNut(), 500, 781, 0, .84, { gap: 9 });
  // a frangipani on each collar bone, where his beard and his cut leave a hand's breadth free, and leaves round it
  for (const [k, x, y] of [[1, 250, 58], [-1, 752, 54]]) { s.put(frangipani(56), x, y, k > 0 ? -10 : 28, 1, { gap: 9 }); for (const [dx, dy, a, l, w, how] of [[4, 34, 78, 130, 44, 'black'], [-26, 30, 116, 120, 42, 'green'], [36, -14, -28, 110, 40, 'black'], [-40, -8, 200, 100, 40, 'black']]) s.under(leaf(l, w, .13, how, 8), x + k * dx, y + dy, k > 0 ? a : 180 - a, 1, { gap: 9 }); }
  return s;
}

const [, , first, what, to] = process.argv, here = fileURLToPath(new URL('.', import.meta.url)), all = { skull, howl, dagger, cards, sunset, mum, swallow, gumLife, frangipani, hexNut, nuts, wingNut };
if (first === 'proof') {
  // one drawing by itself, upright, on fur and on black: a sheet as bin/art.mjs draws it
  const m = all[what](), [x0, y0, x1, y1] = box(m.shape), W = Math.ceil(x1 - x0 + 50), h = Math.ceil(y1 - y0 + 50), s = new Skin(2 * W, h, false); s.lay('black', rect(W, 0, W, h)); for (const x of [0, W]) s.put(m, x + 25 - x0, 25 - y0, 0, 1, { gap: 0 }); writeFileSync(to, JSON.stringify(s.drawing()));
} else {
  const art = {}, out = first ?? here + 'ink-brute.json'; for (const [name, make] of Object.entries({ armL, armR, chest })) { const t = Date.now(), s = make(); art[name] = s.drawing(); console.log(name, `${art[name].layers.length} layers, ${(JSON.stringify(art[name]).length / 1024).toFixed(1)} KB, ${(s.covered() * 100).toFixed(0)} % inked, ${Date.now() - t} ms`); }
  writeFileSync(out, JSON.stringify(art)); console.log('all:', (JSON.stringify(art).length / 1024).toFixed(1), 'KB ->', out);
}
