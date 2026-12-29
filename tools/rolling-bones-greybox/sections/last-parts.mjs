// What the last two scenes are built of: things that hop, things that break the way they should, and the far night.
import { PAL, lbox } from '../bones.mjs';
import { Body, range, rad, deg, clamp, hash, shade, n2 } from '../kit.mjs';
import { giant, shaft } from '../giant.mjs';

const sub = (a, b) => a.map((v, i) => v - b[i]), add = (a, b) => a.map((v, i) => v + b[i]), mul = (a, k) => a.map(v => v * k), len = a => Math.hypot(...a) || 1, cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const still = { quake: 0, dust: 0 };

/** The arc from A to B, `h` metres high in the middle, as one turn: a thing that hops also tumbles forward. */
export function arc(A, B, h) {
  const d = sub(B, A), L = len(d), f = mul(d, 1 / L), side = cross([0, 1, 0], f).map(v => v / len(cross([0, 1, 0], f))), up = cross(f, side), R = (L * L / 4 + h * h) / (2 * h), mid = mul(add(A, B), .5);
  return { turn: n2(deg(4 * Math.atan(2 * h / L))), axis: side.map(v => Math.round(v * 1e4) / 1e4), pivot: add(mid, mul(up, h - R)).map(n2) };
}
/** Something that hops from point to point and stays at the last. `draw(body, at)` draws it upright round a point; it stands upright at the end.
 * Each hop is a body of its own: it goes in the very step in which the next appears. `hops`: [height, seconds] of each. */
export function hopper(c, name, points, hops, draw, { cue, delay = 0, tap = .05, color = PAL.ivory, extra = {} } = {}) {
  const A = hops.map(([h], i) => arc(points[i], points[i + 1], h)); let turned = 0, t = delay + hops.reduce((m, [, s]) => m + s, 0);
  for (let i = hops.length - 1; i >= 0; i--) { t -= hops[i][1]; const last = i === hops.length - 1, at = last ? points[i + 1] : points[i], b = new Body(name, { color }); draw(b, at); if (last) turned = -A[i].turn; else { turned -= A[i].turn; b.turn(turned, A[i].axis, at); }
    const go = { ...cue, delay: n2(t), seconds: hops[i][1], ease: 'linear', hidden: true, quake: tap, dust: last ? .4 : 0 };
    c.put(b.emit({ solid: false, ...extra, cue: last ? { ...go, from: { ...A[i], turn: -A[i].turn } } : { ...go, to: A[i], gone: true } })); }
}
/** A cue that breaks a body without a push from the stone: the blocks fly from the middle of the body's bounds, `lasts` 0 after it has "arrived" (it was there all the time). */
export const breaks = (cue, burst, { delay = 0, quake = 0, dust = 0, hidden } = {}) => ({ ...cue, delay, seconds: .05, ease: 'linear', from: { move: [0, -.02, 0] }, lasts: 0, burst, quake, dust, ...(hidden ? { hidden: true } : {}) });
/** Puts a crumb into a body, so that the middle of its bounds, from which it bursts, lies at `from`: [right, up, forward] in the frame of station s. `lo`, `hi`: its bounds without the crumb. */
export function aim(b, c, s, lo, hi, from) { const q = from.map((v, k) => { const m = (lo[k] + hi[k]) / 2; return v < m ? 2 * v - hi[k] : v > m ? 2 * v - lo[k] : m; }); lbox(b, c, s, q, [.02, .02, .02], b.color); }
/** It is there from `delay` on, for `lasts` seconds. */
export const blink = (cue, delay, lasts) => ({ ...cue, delay: n2(delay), seconds: .05, ease: 'linear', hidden: true, from: { move: [0, -.02, 0] }, to: { move: [0, -.02, 0] }, lasts: Math.max(0, n2(lasts - .1)), back: .05, gone: true, ...still });
/** It is there from `delay` on, for good. */
export const appear = (cue, delay = 0, o = {}) => ({ ...cue, delay: n2(delay), seconds: .05, ease: 'linear', hidden: true, from: { move: [0, -.02, 0] }, ...still, ...o });

/** One turned piece in one shell, so that a blow sends it flying whole: `rings` [height, radius, colour] from the foot up. */
export function turned(name, spots, rings, sides, { spin = 0, tilt, crumb, ...extra } = {}) {
  const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4, hex = c => [1, 3, 5].map(i => lin(parseInt(c.slice(i, i + 2), 16) / 255)), o = spots[0].map(Math.round), v = [], idx = [], col = [], r3 = q => Math.round(q * 1000) / 1000;
  for (const [n, at] of spots.entries()) { const base = v.length / 3, tone = 1 - .08 * hash(name, n); let P = [];
    for (const [h, r, colour] of rings) for (let k = 0; k < sides; k++) { const a = spin + n + k * 2 * Math.PI / sides; P.push([Math.cos(a) * r, h, Math.sin(a) * r]); col.push(...hex(colour).map(q => r3(q * tone))); }
    P.push([0, rings.at(-1)[0] + rings.at(-1)[1] * .3, 0]); col.push(...hex(rings.at(-1)[2]).map(q => r3(q * tone)));
    if (tilt) { const a = rad(tilt.turn), C = Math.cos(a), S = Math.sin(a), [x, y, z] = tilt.axis; P = P.map(p => { const d = (1 - C) * (x * p[0] + y * p[1] + z * p[2]), q = cross([x, y, z], p); return p.map((w, i) => w * C + q[i] * S + [x, y, z][i] * d); }); }
    for (const p of P) v.push(...p.map((q, i) => n2(q + at[i] - o[i])));
    for (let r = 0; r < rings.length - 1; r++) for (let k = 0; k < sides; k++) { const m = (k + 1) % sides, a = base + r * sides + k, b = base + r * sides + m; idx.push(a, a + sides, b + sides, a, b + sides, b); }
    const top = base + (rings.length - 1) * sides, tip = base + rings.length * sides; for (let k = 0; k < sides; k++) idx.push(top + k, tip, top + (k + 1) % sides); }
  if (crumb) { const n = v.length / 3; for (const d of [[0, 0, 0], [.02, 0, 0], [0, 0, .02]]) { v.push(...crumb.map((q, i) => n2(q + d[i] - o[i]))); col.push(.2, .2, .2); } idx.push(n, n + 2, n + 1); }
  return { t: 'mesh', p: o, vertices: v, indices: idx, colors: col, tex: 'solid', color: '#ffffff', flatShading: true, solid: false, ...extra, nm: name };
}
/** The shape of a pin, `h` metres high. */
export const PIN = (h, ivory = PAL.white, ring = PAL.ember) => { const k = h / 3.2; return [[0, .5, ivory], [.55, .74, ivory], [1.25, .76, ivory], [2.2, .38, ivory], [2.22, .42, ring], [2.46, .42, ring], [2.48, .38, ivory], [2.85, .5, ivory], [3.08, .36, ivory]].map(([y, r, col]) => [y * k, r * k, col]); };

// --- the far night ---------------------------------------------------------------------------------------------------
/** Without his head, both hands on the stump of his neck, feet together: he stands as a pin stands. */
const LIKE_A_PIN = { points: true, pelvis: [0, 0, 47], chest: [0, 0, 71], neck: [0, 0, 86], shoulderR: [0, 14, 81], elbowR: [5, 34, 78], wristR: [6, 17, 84], shoulderL: [0, -14, 81], elbowL: [5, -34, 78], wristL: [6, -17, 84], kneeR: [1, 5, 25], ankleR: [0, 6, 3], kneeL: [1, -5, 25], ankleL: [0, -6, 3], gripR: .3, gripL: .3 };
const FAR = { lean: true, head: false, color: '#e6ddc6' };
export const likeAPin = ([x, z, y, faces]) => giant('The bowler: like a pin', LIKE_A_PIN, { at: [x, y, z], yaw: 180 - faces, ...FAR });
/** The same man, coming apart from the top down: the higher a bone sat, the further it has gone. */
export function apart([x, z, y, faces]) {
  const g = giant('The bowler: apart', LIKE_A_PIN, { at: [x, y, z], yaw: 180 - faces, ...FAR });
  g.body.parts.forEach((part, i) => { const n = part.v.length, m = part.v.reduce((s, p) => add(s, mul(p, 1 / n)), [0, 0, 0]), f = clamp((m[1] - y - 26) / 62, 0, 1.1), k = q => hash('apart', i, q) - .5, out = m[0] - x, a = rad(k('a') * 230 * f), ax = [k('x'), k('y'), k('z')], l = len(ax), [p, q, r] = ax.map(v => v / l), C = Math.cos(a), S = Math.sin(a);
    const go = [out * .55 * f * f + k('u') * 26 * f, -f * f * 21 + k('v') * 20 * f, k('w') * 14 * f]; part.v = part.v.map(w => { const e = sub(w, m), d = (1 - C) * (p * e[0] + q * e[1] + r * e[2]), t = cross([p, q, r], e); return e.map((v, j) => v * C + t[j] * S + [p, q, r][j] * d + m[j] + go[j]); }); });
  return g;
}
/** What is left of him: a hill of bones, and on top one open hand, as if it were asking for something. */
export function heap([x, z, y], { w = 34, h = 24, color = '#cfc8b4' } = {}) {
  const b = new Body('A hill of bones', { color }), t = (k, q = .16) => shade(color, (hash('heap', k) - .5) * q), rise = (u, v) => h * Math.max(0, 1 - Math.hypot(u / w, v / (w * .6))) ** .8;
  b.prism(range(0, 9, 1).slice(0, 10).map(k => { const a = k * Math.PI / 5; return [x + Math.cos(a) * w * (.92 + .14 * hash('hf', k)), z + Math.sin(a) * w * .58]; }), y - 6, y + h * .8, shade(color, -.42), { top: .14 });
  for (let k = 0; k < 20; k++) { const u = (hash('hu', k) - .5) * 1.7 * w, v = -hash('hv', k) * w * .5, a = (hash('ha', k) - .5) * 2.4, L = 8 + 7 * hash('hl', k), y0 = y + rise(u, v), dx = Math.cos(a) * L, dy = Math.sin(a) * L * .55; shaft(b, [x + u - dx, y0 - dy + 1, z - v], [x + u + dx, y0 + dy + 2, z - v + 4], 1.7, 1.5, t(k), 4); if (k % 2) b.blob([x + u + dx, y0 + dy + 2, z - v + 4], [3, 2.7, 3], t(k + .5), k, .1); }
  // Ribs that still stand, like the hull of a boat.
  for (let i = 0; i < 5; i++) for (const e of [0, 1]) { const q = -15 + i * 6.4, R = 10 - Math.abs(i - 2) * 1.2, P = a => [x + 11 + q + e * 1.5, y + 7 + Math.sin(a) * R, z + 9 + Math.cos(a) * R * (e ? -1 : 1)]; for (const [p, r] of [[.2, .9], [.9, 1.6]]) shaft(b, P(p), P(r), 1, .85, t(`r${i}`), 3); }
  // The hand.
  const K = 1.55, top = [x - 4, y + h * .7, z], wrist = [x - 1, y + h + 9, z + 1]; for (const e of [-1, 1]) shaft(b, add(top, [e * 2, 0, 0]), add(wrist, [e * 1.6, 0, 0]), 1.9, 1.5, t('f'), 5); b.blob(wrist, [3.6, 2.8, 3.2], t('w'), 'w', .1);
  for (let f = 0; f < 5; f++) { const s = f === 4 ? -1.2 : (f - 1.5) * .34, L = (f === 4 ? 6 : 8.4) * K, k = add(wrist, [Math.sin(s) * L * .62, Math.cos(s) * L * .6, 0]), T = add(k, [Math.sin(s * 1.35) * L * .75, Math.cos(s * 1.35) * L * .66, 2]); shaft(b, wrist, k, 1.6, 1.7, t(`p${f}`), 4); shaft(b, k, T, 1.65, 1, t(`q${f}`), 4); }
  return b;
}
export { cross };
