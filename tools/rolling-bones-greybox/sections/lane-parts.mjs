// What the first three scenes share: turned shapes (pins, finger bones, old stones), his hand, the boards of the lane, the rocks beside it.
import { Body, shade, hash, n2 } from '../kit.mjs';
import { PAL, loc, lamp } from '../bones.mjs';
import { giant, stage } from '../giant.mjs';

export const BONE = '#d9cfb6', PALE = '#efe6d0', BAND = '#9a4dff', WINE = '#6e2436', STONE = '#4a4660';
/** Which way across and which way on, at a straight station: a shift in the world from metres [to his right, up, on]. */
export const way = (c, s, [r, y, f]) => { const a = c.plan.at(s).h * Math.PI / 180; return [n2(Math.cos(a) * r + Math.sin(a) * f), n2(y), n2(Math.sin(a) * r - Math.cos(a) * f)]; };

/** A turned shape between two points: `prof` gives [share of the way, radius]. Returns how many corners it has. */
export function lathe(b, p, q, prof, colour, sides = 8, turn = 0) {
  const d = q.map((v, i) => v - p[i]), l = Math.hypot(...d) || 1, w = d.map(v => v / l), ref = Math.abs(w[1]) < .9 ? [0, 1, 0] : [1, 0, 0], u = [w[1] * ref[2] - w[2] * ref[1], w[2] * ref[0] - w[0] * ref[2], w[0] * ref[1] - w[1] * ref[0]], n = Math.hypot(...u), a = u.map(v => v / n), c = [w[1] * a[2] - w[2] * a[1], w[2] * a[0] - w[0] * a[2], w[0] * a[1] - w[1] * a[0]];
  const v = [], idx = [], last = (prof.length - 1) * sides; for (const [t, r] of prof) for (let k = 0; k < sides; k++) { const e = turn + k * 2 * Math.PI / sides; v.push(p.map((x, i) => x + d[i] * t + (Math.cos(e) * a[i] + Math.sin(e) * c[i]) * r)); }
  for (let r = 0; r < prof.length - 1; r++) for (let k = 0; k < sides; k++) { const m = (k + 1) % sides, o = r * sides; idx.push(o + k, o + m, o + sides + m, o + k, o + sides + m, o + sides + k); }
  for (let k = 1; k < sides - 1; k++) idx.push(0, k + 1, k, last, last + k, last + k + 1);
  b.add(v, idx, colour); return v.length;
}
/** A round body: `rows` of `seg` corners between two poles. */
export function ball(b, [x, y, z], r, colour, seg = 8, rows = 4, k = 1) {
  const v = [[x, y - r * k, z]], i = []; for (let j = 1; j <= rows; j++) { const a = Math.PI * j / (rows + 1); for (let n = 0; n < seg; n++) { const e = n * 2 * Math.PI / seg + j * .3; v.push([x + Math.sin(a) * Math.cos(e) * r, y - Math.cos(a) * r * k, z + Math.sin(a) * Math.sin(e) * r]); } } v.push([x, y + r * k, z]);
  const top = v.length - 1, at = (j, n) => 1 + (j - 1) * seg + n % seg; for (let n = 0; n < seg; n++) { i.push(0, at(1, n), at(1, n + 1), top, at(rows, n + 1), at(rows, n)); for (let j = 1; j < rows; j++) i.push(at(j, n), at(j + 1, n), at(j + 1, n + 1), at(j, n), at(j + 1, n + 1), at(j, n + 1)); }
  b.add(v, i, colour);
}
// The outline of a pin, as shares of its height: [height, radius]. Below the band, the band, above it. Its foot is upright: only upright faces stop a rider.
const LOW = [[0, .13], [.2, .13], [.3, .158], [.42, .143], [.55, .092], [.625, .066]], MID = [[.625, .068], [.655, .064], [.685, .063]], TOP = [[.685, .061], [.76, .068], [.845, .083], [.92, .074], [.975, .044], [1, .012]];
/** A pin that is one piece, however hard it is hit: the hidden threads through its neck hold the three colours together. `to`: which way its head points (default up). */
export function pinShape(b, foot, h, { colour = PAL.ivory, band = WINE, to = [0, 1, 0], sides = 8, turn = .39 } = {}) {
  const head = foot.map((v, i) => v + to[i] * h), P = k => k.map(([t, r]) => [t, r * h]), n0 = lathe(b, foot, head, P(LOW), colour, sides, turn), n1 = lathe(b, foot, head, P(MID), band, sides, turn), n2k = lathe(b, foot, head, P(TOP), colour, sides, turn), all = n0 + n1 + n2k;
  // (a part without corners of its own: its triangles tie corners of the parts before it)
  b.parts.push({ v: [], i: [n0 - sides - all, n0 + 2 - all, n0 + 4 - all, n0 + n1 - sides - all, n0 + n1 + 2 - all, n0 + n1 + 4 - all], c: colour });
}
export const PIN_R = .158;

/** An old stone of his: a ball with a band and three finger holes. `look`: the way the holes face, as a unit vector in the world. */
export function oldStone(b, dark, [x, y, z], r, { colour = STONE, band = PAL.boneDark, look = [0, 0, 1], roll = 0, seg = 10, rows = 6, marks = !!band } = {}) {
  ball(b, [x, y, z], r, colour, seg, rows); const [lx, ly, lz] = look, l = Math.hypot(lx, lz) || 1, right = [lz / l, 0, -lx / l], up = [-ly * lx / l, l, -ly * lz / l], P = (a, e, k = 1.012) => { const ca = Math.cos(a), sa = Math.sin(a), ce = Math.cos(e), se = Math.sin(e); return [0, 1, 2].map(i => [x, y, z][i] + r * k * (look[i] * ca + (right[i] * ce + up[i] * se) * sa)); };
  for (const [a, e, w] of [[.42, 2.35, .19], [.42, .8, .19], [.4, -1.57, .23]]) { const ring = []; for (let k = 0; k < 6; k++) { const t = k * Math.PI / 3, q = P(a, e + roll).map((v, i) => v + r * w * ((right[i]) * Math.cos(t) + up[i] * Math.sin(t))), d = Math.hypot(q[0] - x, q[1] - y, q[2] - z); ring.push([x + (q[0] - x) / d * r * 1.03, y + (q[1] - y) / d * r * 1.03, z + (q[2] - z) / d * r * 1.03]); } dark.add(ring, [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5], '#0c0a14'); }
  if (marks) { const n = 14, v = [], i = []; for (let k = 0; k <= n; k++) for (const w of [-.13, .13]) { const t = k / n * Math.PI * 2, a = [0, 1, 2].map(j => (up[j] * Math.cos(t) + look[j] * Math.sin(t)) * Math.cos(w) + right[j] * Math.sin(w)); v.push([x + a[0] * r * 1.02, y + a[1] * r * 1.02, z + a[2] * r * 1.02]); } for (let k = 0; k < n; k++) i.push(k * 2, k * 2 + 1, k * 2 + 3, k * 2, k * 2 + 3, k * 2 + 2); dark.add(v, i, band || PAL.boneDark); }
}

// A finger bone: thick at the joint, thin in the middle. `tip`: the last one, which ends round.
const BONES = [[0, .8], [.14, .98], [.32, .8], [.56, .72], [.8, .82], [.92, .94], [1, .8]], TIP = [[0, .8], [.14, .98], [.34, .78], [.6, .76], [.8, .92], [.95, .84], [1.05, .5], [1.09, .12]];
/** One finger along its joints, in the world; each bone with a radius of its own. */
export function finger(b, joints, r, colour, seed, { sides = 8, knob = true } = {}) {
  for (let i = 0; i < joints.length - 1; i++) { const p = joints[i], q = joints[i + 1], last = i === joints.length - 2, k = r * (1 - i * .09), tone = shade(colour, (hash(seed, i) - .5) * .1); lathe(b, p, q, (last ? TIP : BONES).map(([t, w]) => [t, w * k]), tone, sides, hash(seed, i, 't')); if (knob && i) ball(b, p, k * 1.2, shade(colour, .05), sides, 4); }
}

/** The bowler, without his right hand (and the wrist): where the hand is a body of its own. `near`: [point, metres] around which nothing of him is drawn. */
export function withoutHand(ctx, name, pose, [x, z, y, faces], near, o = {}) {
  const g = giant(`The bowler: ${name}`, pose, { at: [x, y, z], yaw: 180 - faces, lean: true, ...o }), far = part => { let m = 1e9; for (const v of part.v) m = Math.min(m, Math.hypot(v[0] - near[0][0], v[1] - near[0][1], v[2] - near[0][2])); return m; };
  for (const b of [g.body, g.darks]) if (b) b.parts = b.parts.filter(p => far(p) > near[1]); ctx.c.put(stage(g, name)); return g.J;
}

/** The boards: a joint across the lane every four metres. They flicker past, and that is how fast he is. */
export function boards(c, name, a, b, half, { every = 4, joint = '#8f8570', skip = () => false, depthBias = -1 } = {}) {
  const J = new Body(`${name}: joints`, { color: joint }), w = .13, at = s => typeof half === 'function' ? half(s) : half, flat = (s, u, k) => c.p(s, u, k);
  for (let s = Math.ceil(a / every) * every; s < b; s += every) { if (skip(s)) continue; const h = at(s); J.add([flat(s, -h, .035), flat(s + w, -h, .035), flat(s + w, h, .035), flat(s, h, .035)], [0, 1, 2, 0, 2, 3], joint); }
  c.put(J.emit({ solid: false, doubleSided: true, castShadow: false, depthBias }));
}

/** A pair of lamps on the kerbs, and the light they throw on the edge of the flat. The ball blows them out as it comes by: the dark rolls after him. */
export function kerbLamps(c, s, u, { flat = 8, r = 2.3 } = {}) {
  for (const e of [-1, 1]) { const nm = `Kerb lamp ${s - 60}${e < 0 ? 'L' : 'R'}`; lamp(c, nm, s, e * u, { h: 2.3, r: .36, pool: 0, out: true });
    const g = new Body(`${nm}: light on the road`, { color: '#e6c48f' }), v = e * (flat - 1.5), ring = Array.from({ length: 10 }, (_, k) => { const a = k * Math.PI / 5; return loc(c, s + Math.cos(a) * r, v + Math.sin(a) * 1.4, c.y(s + Math.cos(a) * r, 0) + .03); });
    g.add(ring, Array.from({ length: 8 }, (_, k) => [0, k + 2, k + 1]).flat(), '#e6c48f'); const p = loc(c, s, 0, c.y(s) + 6); c.put(g.emit({ solid: false, castShadow: false, emissive: '#4a3010', depthBias: -1, doubleSided: true, cue: { by: 'boulder', zone: [...p.map(n2), 44, 24, 2, c.yaw(s)], seconds: .05, ease: 'linear', quake: 0, dust: 0, to: { move: [0, -.04, 0] }, gone: true } })); }
}

/** Bare rocks that stand in the gorge beside the road: what goes past in the dark. */
export function stacks(c, name, list, { floor = -58, color = PAL.rockDark } = {}) {
  const b = new Body(name, { color }); for (const [i, [s, u, top, r]] of list.entries()) { const [x, , z] = loc(c, s, u, 0), y = c.y(s), h = top - floor, t = shade(color, (hash(name, i) - .5) * .2), e = hash(name, i, 'e') * 3; b.drum([x, y + floor, z], r * 1.7, r * 1.05, h * .55, 6, t, { turn: e }); b.drum([x + r * .1, y + floor + h * .55, z], r * 1.12, r * .7, h * .33, 6, shade(t, .06), { turn: e + .4 }); b.drum([x, y + floor + h * .88, z - r * .1], r * .82, r * .36, h * .12, 5, shade(t, .12), { turn: e + 1 }); }
  c.put(b.emit({ solid: false, castShadow: false }));
}
