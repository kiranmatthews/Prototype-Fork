// What the backbone is made of: vertebrae, ribs, the sea of cloud under them, what breaks, and the brother's hand.
import { Body, range, lerp, smooth, hash, shade, mix, n2 } from '../kit.mjs';
import { PAL, loc, lbox, axisForward, gateZone, hopBars } from '../parts.mjs';
import { shaft } from '../giant.mjs';

/** The joints of the spine: one every 14 m. */
export const JOINT = 567, VERT = 14;
/** One vertebra swells in its middle and the ridge is higher than its edges. */
export const hump = (s, u) => .25 * (1 - Math.cos((s - JOINT) / VERT * 2 * Math.PI)) * smooth((s - JOINT) / VERT) - .7 * Math.min(1, (u / 6) ** 2);
/** Everything beyond a station, as one trigger box: whoever is past `s` has set it off, wherever he was put down. */
export const beyond = (c, s, { deep = 170, w = 200, h = 140 } = {}) => { const p = loc(c, s, 0, c.y(s), deep / 2); return [n2(p[0]), n2(p[1]), n2(p[2]), w, h, deep, c.yaw(s)]; };
/** Bones of the big one: pale, and violet where only the cloud under them shines. */
export const BONE = { top: '#e9e0cf', flank: '#b3a5c4', under: '#7a66b4', glow: '#37236e', joint: '#6d5c96', root: '#cdbfc9' };

/** Violet joints across the road: the beat of the ride. */
export function joints(c, name, list, edge, extra) { const polys = list.flatMap(s => { const [l, r] = edge(s), n = 6; return Array.from({ length: n }, (_, k) => { const a = lerp(l + .1, r - .1, k / n), b = lerp(l + .1, r - .1, (k + 1) / n); return [[s - .22, a], [s + .22, a], [s + .22, b], [s - .22, b]]; }); }); c.decal(name, polys, BONE.joint, { lift: .03, extra: { depthBias: -.5, ...extra } }); }
/** A painted edge that follows the crown of the road. `y`: where the road is not the course's own. */
export function rimLine(c, name, s, u0, u1, color, w = .5, { cue, y } = {}) { const n = Math.max(1, Math.round((u1 - u0) / 1.5)); c.decal(name, Array.from({ length: n }, (_, k) => { const a = lerp(u0, u1, k / n), b = lerp(u0, u1, (k + 1) / n); return [[s - w, a], [s, a], [s, b], [s - w, b]]; }), color, { y: y ?? ((q, u) => c.y(q, u, true)), extra: { depthBias: -1, ...(cue ? { cue } : {}) } }); }
/** A gap to hop, with its bars and its red edge; a ledge to ride off, with its white one. */
export function gap(c, name, s, u0, u1, o = {}) { (c.jumps ??= []).push({ s, u0, u1, gap: true }); c.note('lip', `${name} ${Math.round(s)}`, s, s + 6, u0, u1, { m: [s - 22, s - 15, s - 8], mu: (u0 + u1) / 2 }); hopBars(c, name, s, u0, u1, { at: [22, 15, 8] }); rimLine(c, `${name}, edge`, s, u0, u1, PAL.warn, .6, o); }
export function brink(c, name, s, u0, u1, o = {}) { c.note('drop', `${name} ${Math.round(s)}`, s, s, u0, u1); rimLine(c, name, s, u0, u1, PAL.white, .55, o); }

/** The vertebrae under the road from a to b: a block that narrows downwards, a dark disc between two of them, spikes to both sides. */
export function vertebrae(c, a, b, { cue, spikes = () => true, half = () => 6, torn = [] } = {}) { // `torn`: its right half is gone
  const up = new Body('Vertebrae', { color: BONE.flank }), low = new Body('Vertebrae, lit from below', { color: BONE.under }), m0 = Math.ceil((a - JOINT - 4) / VERT), out = [];
  for (let k = m0; JOINT + k * VERT + VERT / 2 < b - 2; k++) { const s = JOINT + k * VERT + VERT / 2, from = Math.max(a + .3, s - 5.4), to = Math.min(b - .3, s + 5.4), m = (from + to) / 2, d = to - from, part = c.relief.part((a + b) / 2), y = c.relief.of(part, m, 6) - .4, tone = (hash('vert', k) - .5) * .1; if (d < 3) continue;
    if (torn.includes(s)) { lbox(up, c, m, [-2.9, y - 2.6, 0], [5.4, 4, d], shade(BONE.flank, tone), { taper: 1.22 }); lbox(low, c, m, [-2.4, y - 7, 0], [2.6, 5, d * .8], shade(BONE.under, tone), { taper: 1.9 }); }
    else { lbox(up, c, m, [0, y - 2.6, 0], [10.4, 4, d], shade(BONE.flank, tone), { taper: 1.22 }); lbox(low, c, m, [0, y - 7.4, 0], [4.6, 5.8, d * .8], shade(BONE.under, tone), { taper: 2 }); }
    if (s + VERT / 2 < b - 1) lbox(low, c, s + VERT / 2, [0, y - 4.6, 0], [7.6, 4.6, 3.4], shade(BONE.joint, -.35));
    for (const e of [-1, 1]) if (spikes(s, e)) { const w = Math.max(6, half(s, e)); shaft(up, loc(c, s, e * (w - .4), y - 1.2), loc(c, s, e * (w + 4.6 + 2 * hash('sp', k, e)), y + .3 + 1.6 * hash('sh', k, e), -1.5), 1.15, .3, shade(BONE.root, tone), 5); } }
  c.put(up.emit({ solid: false, ...(cue ? { cue } : {}) }), low.emit({ solid: false, castShadow: false, emissive: BONE.glow, ...(cue ? { cue } : {}) }));
}

/** One rib, from its root beside the road up and in over it; it leans back towards the stone. [out from the middle, up] */
const RIB = [[8.3, -1.4], [12.6, 4.4], [15, 11], [13, 17.6], [7.6, 22.6]], THICK = [1.25, 1.1, .95, .75, .35];
/** A pair of ribs at a station. The stone sets them off: both snap shut behind it, over its back. `stump`: this side has only its root left; `none`: not even that. */
export function ribs(c, s, { stump = [], none = [], out = 0 } = {}) {
  const y = c.y(s, 6), F = axisForward(c, s), tone = (hash('rib', s) - .5) * .1, tint = shade(BONE.top, tone);
  for (const e of [-1, 1]) { if (none.includes(e)) continue; const b = new Body(`Rib ${s - 60}${e < 0 ? 'L' : 'R'}`, { color: tint }), at = ([u, h], k) => loc(c, s, e * (u + out), y + h, -k * .9), short = stump.includes(e);
    if (short) { shaft(b, at(RIB[0], 0), loc(c, s, e * (11.6 + out), y + 3.2 + 1.2 * hash('st', s)), 1.25, .95, tint, 5); const q = loc(c, s, e * (11.9 + out), y + 3.5); b.blob(q, [1.1, .7, 1.1], shade(BONE.joint, -.1), `st${s}`, .3); c.put(b.emit({ solid: false })); continue; }
    for (let k = 0; k < RIB.length - 1; k++) shaft(b, at(RIB[k], k), at(RIB[k + 1], k + 1), THICK[k], THICK[k + 1], tint, 5); b.blob(at(RIB[0], 0), [1.9, 1.5, 2.2], shade(tint, -.08), `rb${s}`, .14);
    c.put(b.emit({ solid: false, cue: { by: 'boulder', zone: gateZone(c, s - 1.5, 30, 40, 1), seconds: .42, ease: 'fall', to: { turn: e > 0 ? -58 : 58, axis: F, pivot: at(RIB[0], 0).map(n2) }, quake: .16, dust: 1 } })); }
}

const LIN = v => v <= .04045 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4), tintOf = c => [1, 3, 5].map(i => LIN(parseInt(c.slice(i, i + 2), 16) / 255));
/** Something soft: smooth, and every corner has a colour of its own. `P`: [x, y, z, colour] each. */
export function softMesh(c, name, P, idx, extra = {}) { if (!P.length) return; const o = P[0].slice(0, 3).map(Math.round), n3 = v => Math.round(v * 1000) / 1000; c.put({ t: 'mesh', p: o, vertices: P.flatMap(q => [n2(q[0] - o[0]), n2(q[1] - o[1]), n2(q[2] - o[2])]), indices: idx, colors: P.flatMap(q => tintOf(q[3]).map(n3)), tex: 'solid', color: '#ffffff', solid: false, castShadow: false, flatShading: false, ...extra, nm: name }); }
/** A sea of cloud about `under` metres below the road, lit from inside: domes grown together, dark on top, and violet light in the creases between them. Patches of it light up, each on its own beat. */
export function cloudSea(ctx, a, b, { under = 32, wide = 112, cell = 11.5, far = 340, keep = () => true, glows = [], lit = [] } = {}) {
  const { c } = ctx, plan = c.plan, S = range(a, b, 8).map(s => ({ s, ...plan.at(s) })), near = (x, z) => S.reduce((m, q) => { const d = Math.hypot(q.x - x, q.z - z); return d < m.d ? { d, s: q.s } : m; }, { d: 1e9 }), flat = s => c.y(s, 6);
  const X = [Math.min(...S.map(q => q.x)) - far, Math.max(...S.map(q => q.x)) + far], Z = [Math.min(...S.map(q => q.z)) - 90, Math.max(...S.map(q => q.z)) + 60];
  // The domes stand on a loose net; the sea is the highest of them everywhere.
  const N = 21, dome = (i, j) => { const r = lerp(12, 22, hash('dr', i, j)); return [(i + .5 + (hash('dx', i, j) - .5) * .8) * N, (j + .5 + (hash('dz', i, j) - .5) * .8) * N, r, r * lerp(.42, .62, hash('dh', i, j))]; };
  const swell = (x, z) => { const i = Math.floor(x / N), j = Math.floor(z / N); let h = 0; for (let p = -1; p < 2; p++) for (let q = -1; q < 2; q++) { const [cx, cz, r, k] = dome(i + p, j + q), d = Math.hypot(x - cx, z - cz) / r; if (d < 1) h = Math.max(h, Math.sqrt(1 - d * d) * k); } return h; };
  const G = glows.map(([s, u, r]) => [...plan.world(s, u), r]), glowAt = (x, z, d) => { let g = .5 * (1 - smooth(d / 60)) + .22; for (const [gx, gz, r] of G) g = Math.max(g, Math.exp(-((x - gx) ** 2 + (z - gz) ** 2) / r / r)); return g; };
  const sheet = (name, step, inside, sink) => { const xs = range(X[0], X[1], step), zs = range(Z[0], Z[1], step), P = [], idx = [], at = new Map(), put = (i, j) => { const k = i * 9999 + j; if (!at.has(k)) { const x = xs[i] + (hash('cx', i, j) - .5) * step * .4, z = zs[j] + (hash('cz', i, j) - .5) * step * .4, n = near(x, z), h = swell(x, z), out = smooth((n.d - wide * .7) / (far * .62)), g = glowAt(x, z, n.d); at.set(k, P.length); P.push([x, flat(n.s) - under - 6 + h * (1 - out * .6) + 5 * smooth((n.d - 40) / 60) - sink - out * 16, z, mix(mix(mix('#3a2b84', '#8d6cff', g), mix('#2f2662', '#6f5bc0', g * g), smooth(h / 7.5)), '#271d44', out)]); } return at.get(k); };
    for (let i = 0; i < xs.length - 1; i++) for (let j = 0; j < zs.length - 1; j++) { const x = (xs[i] + xs[i + 1]) / 2, z = (zs[j] + zs[j + 1]) / 2, n = near(x, z); if (!inside(n.d) || !keep(x, z, n)) continue; const p = put(i, j), q = put(i + 1, j), r = put(i + 1, j + 1), t = put(i, j + 1); (i + j) % 2 ? idx.push(p, r, q, p, t, r) : idx.push(p, t, q, q, t, r); }
    softMesh(c, name, P, idx, { emissive: '#0e0828' }); return { P, idx }; };
  const sea = sheet('Sea of cloud, lit from inside', cell, d => d < wide, 0); sheet('Sea of cloud, far off', 44, d => d > wide - 28 && d < far, 3);
  // Lightning inside the cloud: the same skin once more, bright in its middle and its own colour at the rim. A halo, and a core that is gone sooner.
  lit.forEach(([s, u, r = 26, every = 6.5, phase = 0], i) => { const [x, z] = plan.world(s, u); for (const [k, [f, color, seconds]] of [[1, '#a78bff', .95], [.62, '#f3ecff', .5]].entries()) { const name = `cloud ${i} ${k}`, R = r * f, at = new Map(), P = [], idx = [], add = j => { if (!at.has(j)) { const q = sea.P[j], g = Math.max(0, 1 - Math.hypot(q[0] - x, q[2] - z) / R); at.set(j, P.length); P.push([q[0], q[1] + .3 + k * .2, q[2], mix(q[3], color, Math.min(1, g * 1.5))]); } return at.get(j); };
    for (let j = 0; j < sea.idx.length; j += 3) { const T = sea.idx.slice(j, j + 3); if (T.some(q => Math.hypot(sea.P[q][0] - x, sea.P[q][2] - z) < R)) idx.push(...T.map(add)); } if (!P.length) continue;
    softMesh(c, `Light in the cloud ${i}`, P, idx, { emissive: k ? '#3a2a78' : '#1a1048', seen: name }); c.put({ t: 'bolt', p: [n2(x), n2(P[0][1] - 24), n2(z)], bolt: { every, phase, flash: 0, high: 10, lean: [0, 0], seconds, shows: name, thunder: 0 }, nm: `Light in the cloud ${i}` }); } });
}

/** What a broken bone looks like from its end: a pale rind round a dark hollow. Faces down the road at station s. */
export function marrow(c, s, { half = 6, cue, y = c.y(s, 6, true) } = {}) { const b = new Body('Broken end', { color: BONE.top }), q = (r, h, w, H, col, f = .12) => lbox(b, c, s, [r, y + h, f], [w, H, .3], col); q(0, -.55, half * 2 + .1, 1.1, shade(BONE.top, .1)); q(0, -4.3, 8.4, 6.4, '#1c1030', .06); for (const e of [-1, 1]) { q(e * 5.1, -3.2, 1.9, 4.4, BONE.top); q(e * 4, -6.4, 1.6, 2.4, BONE.flank); } q(0, -7.5, 6.6, 1.1, BONE.flank);
  for (const [r, h, w] of [[-2.6, -2.2, .5], [.4, -1.9, .4], [2.9, -2.5, .55]]) q(r, h, w, 2.6, BONE.flank, .1); c.put(b.emit({ solid: false, castShadow: false, doubleSided: true, ...(cue ? { cue } : {}) })); }

/** The brother's right hand: it lies open in the cloud beside the ridge, palm up, its fingers down the road, and there is nothing in it. */
export function hand(c, s0, side = -1) {
  const b = new Body("The brother's hand", { color: BONE.top }), y = c.y(s0, 6), P = ([f, r, h]) => loc(c, s0, side * r, y + h, f), K = (p, r) => b.blob(P(p), [r, r * .85, r], shade(BONE.top, .04), `k${p[0]}`, .12), line = (L, R) => { for (let k = 0; k < L.length - 1; k++) { shaft(b, P(L[k]), P(L[k + 1]), R[k] * .82, R[k + 1] * .86, BONE.top, 6); if (k) K(L[k], R[k] * 1.18); } };
  for (const [i, r] of [37, 48, 59, 69].entries()) { const o = [0, 4, 2, -5][i], w = r + (i - 1.4) * 5; line([[-46, 51 + i * 3.4, -34], [-6 + o * .5, r, -27], [13 + o, w, -21], [25 + o, w + (i - 1.4) * 1.6, -13], [29 + o, w + (i - 1.4) * 2, -5.5]], [3.4, 3.9, 3.2, 2.6, 1.5]); }
  line([[-42, 48, -34], [-25, 35, -27], [-10, 26, -20], [0, 22, -12]], [3.8, 4, 3.2, 1.8]); shaft(b, P([-44, 56, -34]), P([-104, 66, -44]), 5.4, 5, BONE.flank, 6); shaft(b, P([-46, 63, -35]), P([-104, 78, -45]), 4, 4.4, BONE.flank, 6);
  c.put(b.emit({ solid: false, castShadow: false }));
}

/** Two bones of the neck as gate posts. Where a head should sit are two bowls, and they are empty. */
export function neck(c, s) {
  const b = new Body('Broken neck', { color: BONE.top }), d = new Body('Empty joint', { color: '#191028' }), y = c.y(s, 0);
  for (const e of [-1, 1]) { const P = (r, h, f) => loc(c, s, e * r, y + h, f); shaft(b, P(10.4, -6, -1), P(9.4, 4.6, 0), 3.1, 2.2, shade(BONE.flank, .1), 7); shaft(b, P(9.4, 4.4, 0), P(8.7, 7.3, 1.6), 2.2, 3.9, BONE.top, 9); const top = P(8.7, 7.3, 1.6), n = [top, P(9.4, 4.4, 0)].reduce((p, q) => p.map((v, i) => v - q[i])), l = Math.hypot(...n), up = n.map(v => v / l); shaft(d, top.map((v, i) => v + up[i] * .02), top.map((v, i) => v + up[i] * .1), 3.1, 3.1, '#191028', 9);
    for (let k = 0; k < 3; k++) shaft(b, P(9.5 + k * .9, -1, -2 + k * 1.4), P(12 + k * 1.3, 2.2 + 2 * hash('nk', k, e), -2.4 + k * 1.8), .9, .16, BONE.root, 4); }
  c.put(b.emit({ solid: false }), d.emit({ solid: false, castShadow: false }));
}

/** The bones of a foot. `P(f, r, h)`: a point metres ahead of the heel, to its right, over its sole; `k` its scale. The shin goes `up` metres up. */
export function foot(b, P, k, color, up = 32) {
  const bone = (p, q, r0, r1, t = 0, n = 6) => shaft(b, P(...p), P(...q), r0 * k, r1 * k, shade(color, t), n), knob = (p, r, t = .05) => b.blob(P(...p), [r * k, r * .9 * k, r * k], shade(color, t), `kn${p.join()}`, .12);
  bone([-.4, 0, 1.5], [2.6, 0, 3.6], 1.7, 1.5, -.05); knob([-.6, 0, 1.5], 1.9); knob([2.4, 0, 4.4], 2.2);
  for (const [i, r] of [-2.6, -1.3, 0, 1.25, 2.55].entries()) { const big = i === 0 ? 1.35 : 1, far = [12.2, 12.6, 12, 11, 9.6][i], w = r * 1.18; bone([3, r * .4, 3.2], [far - 4.4, w, 1.3], .72 * big, .66 * big, (i % 2) * .06 - .03, 5); knob([far - 4.4, w, 1.2], .95 * big); bone([far - 4.4, w, 1.2], [far - 1.9, w * 1.05, 1.15], .7 * big, .6 * big, .04, 5); bone([far - 1.9, w * 1.05, 1.15], [far, w * 1.08, .7], .66 * big, .42 * big, .08, 5); }
  bone([2, -.35, 4.6], [-1.5, -1.5, up], 1.7, 1.35); bone([1.4, 1.6, 4.8], [-2, 1.5, up - 2], .75, .6, -.08, 5);
}
