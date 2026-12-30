// Parts of the wall and of the bell tower: everything is drawn to be seen from the south, black in front of a bank of light.
import { Body, PAL, loc, lbox } from '../parts.mjs';
import { range, lerp, clamp, hash, shade, n2 } from '../kit.mjs';
import { giant, stage, shaft } from '../giant.mjs';
import { across } from '../storm.mjs';

export const INK = '#0b0a14', TOP = '#37345f', EDGE = { line: '#b7b0ec', red: PAL.warn, white: PAL.white, orange: PAL.line, yellow: PAL.safe };
const still = { seconds: .05, ease: 'linear', quake: 0, dust: 0 };
/** Something that is not there until the rider comes by (or for a while after a delay). */
export const litAt = (c, s, o = {}) => ({ by: 'runner', zone: across(c, s), ...still, hidden: true, from: { move: [0, -.03, 0] }, ...o });

/** The front edge of the road is the interface: a thin line of light that says what the next metres want. `spans`: [from, to, colour name], stations; `y(s)` the height of the road there. */
export function edgeLine(c, name, spans, { y, u = 2.5, up = .05, extra = {} } = {}) {
  const sets = {}; for (const [a, b, k] of spans) (sets[k] ??= []).push([a, b]);
  for (const [k, list] of Object.entries(sets)) { const col = EDGE[k], b = new Body(`${name}: ${k}`, { color: col }), h = k === 'line' ? .3 : .62, out = k === 'line' ? .03 : .06, w = k === 'line' ? .16 : .5;
    for (const [a, q] of list) { const P = (s, r, d) => loc(c, s, r, y(s) + d), S = [a, q]; b.quad(P(S[0], u + out, -h), P(S[1], u + out, -h), P(S[1], u + out, up), P(S[0], u + out, up), col); b.quad(P(S[0], u + out, up), P(S[1], u + out, up), P(S[1], u - w, up), P(S[0], u - w, up), col); }
    c.put(b.emit({ solid: false, castShadow: false, doubleSided: true, fog: false, emissive: k === 'line' ? '#8d86d6' : shade(col, -.12), ...extra })); }
}

/** What the road stands on, seen from the front: piers and arches, black above and paler towards the mist they stand in. From `a` to `b`, a full pier at both ends. */
export function arcade(c, name, a, b, { y, pitch = 19, pier = 3.4, top = 3, spring = 9.5, crown = 4, foot = 46, u = 2.44, depth = 4.9, ends = [3.2, 3.2] } = {}) {
  const b1 = new Body(name, { color: INK }), L = b - a - ends[0] - ends[1], n = L < 9 ? 0 : Math.max(1, Math.round((L + pier) / pitch)), col = [INK, '#12112a', '#1c1a3c'], cuts = [[top - .2, spring], [spring, 17], [17, foot]];
  const post = (s, w) => cuts.forEach(([p, q], i) => { const y0 = y(clamp(s, a + .1, b - .1)); lbox(b1, c, s, [u - depth / 2, y0 - (p + q) / 2, 0], [depth, q - p + .02, w + i * .5], col[i]); });
  post(a + ends[0] / 2, ends[0]); post(b - ends[1] / 2, ends[1]); if (!n) { const s = (a + b) / 2; lbox(b1, c, s, [u - depth / 2, y(s) - (top + foot) / 2, 0], [depth, foot - top, L + .2], '#12112a'); }
  const w = (L - (n - 1) * pier) / Math.max(1, n); for (let i = 0; i < n; i++) { const s0 = a + ends[0] + i * (w + pier), K = 8, at = k => { const t = Math.PI * k / K; return [s0 + w / 2 - Math.cos(t) * w / 2, lerp(spring, crown, Math.sin(t))]; }; if (i) post(s0 - pier / 2, pier);
    for (let k = 0; k < K; k++) { const [p, d] = at(k), [q, e] = at(k + 1); b1.quad(loc(c, p, u, y(p) - d), loc(c, q, u, y(q) - e), loc(c, q, u, y(q) - top + .3), loc(c, p, u, y(p) - top + .3), INK); } }
  c.put(b1.emit({ solid: false, castShadow: false, doubleSided: true, fog: false })); return b1;
}

/** The storm behind the picture: one wide sheet of light, brightest under the top of the wall, with torn cloud above it and mist below. It comes up when he lands on the wall and sinks again when the wall is behind him. */
export function stormSheet(c, s0, { y, from = -420, to = 680, away = 200, cue } = {}) { // (not further from the lens than 370 m: there the game hangs its own mist in front of everything)
  const rows = [[-170, '#15143a'], [-104, '#2b2b66'], [-66, '#5a62b4'], [-44, '#a3adf0'], [-25, '#ccd3ff'], [-8, '#b4bcf8'], [15, '#98a2ea'], [42, '#7f85d8'], [70, '#6568be'], [98, '#494a98'], [130, '#2c2c66'], [178, '#141433']];
  const cols = range(from, to, 48), lin = k => k <= .04045 ? k / 12.92 : ((k + .055) / 1.055) ** 2.4, rgb = h => [1, 3, 5].map(i => lin(parseInt(h.slice(i, i + 2), 16) / 255)), o = loc(c, s0, -away, y).map(Math.round), v = [], col = [], nm = [], idx = [];
  // It is turned towards the moon, so that a flash of lightning lights all of it: that is what the normals are for.
  cols.forEach((x, i) => rows.forEach(([h, tone], r) => { const wave = r && r < rows.length - 1 ? (hash('sheet', i, r) - .5) * 14 + 6 * Math.sin(i * .9 + r) : 0, p = loc(c, s0, -away - 8 * hash('deep', i, r), y + h + wave, x); v.push(...p.map((q, k) => n2(q - o[k]))); col.push(...rgb(shade(tone, (hash('tone', i, r) - .5) * .12)).map(k => Math.round(k * 1000) / 1000)); nm.push(-.45, .75, -.35); }));
  for (let i = 0; i < cols.length - 1; i++) for (let r = 0; r < rows.length - 1; r++) { const k = i * rows.length + r; idx.push(k, k + rows.length, k + rows.length + 1, k, k + rows.length + 1, k + 1); }
  const L = 1 / Math.hypot(.45, .75, .35); c.put({ t: 'mesh', p: o, vertices: v, indices: idx, normals: nm.map(k => n2(k * L)), colors: col, tex: 'solid', color: '#ffffff', solid: false, doubleSided: true, castShadow: false, fog: false, emissive: '#1a1b3c', ...(cue ? { cue } : {}), nm: 'Storm behind the wall' });
  // Torn cloud, two banks deep: the nearer goes by faster.
  for (const [n, d, low, high, tone, step] of [['Cloud, far', away - 16, 100, 190, '#34346f', 30], ['Cloud, near', away - 66, 98, 170, '#1f1e47', 26]]) { const b = new Body(n, { color: tone }), X = range(from * .9, to * .9, step), hem = i => low + 40 * (hash(n, i) - .35) + 11 * Math.sin(i * 1.7); for (let i = 0; i < X.length - 1; i++) { const P = (x, h) => loc(c, s0, -d, y + h, x), m = (X[i] + X[i + 1]) / 2 + 8 * (hash(n, i, 'm') - .5), lo = (hem(i) + hem(i + 1)) / 2 - 22 * hash(n, i, 'd'); b.add([P(X[i], hem(i)), P(m, lo), P(X[i + 1], hem(i + 1)), P(X[i + 1], high), P(X[i], high)], [0, 1, 2, 0, 2, 3, 0, 3, 4], tone); } c.put(b.emit({ solid: false, castShadow: false, doubleSided: true, fog: false, emissive: shade(tone, -.45), ...(cue ? { cue } : {}) })); }
  { const n = 'Mist', b = new Body(n, { color: '#2a2a62' }), d = away - 30, X = range(from * .9, to * .9, 32), hem = i => -74 + 20 * (hash(n, i) - .5); for (let i = 0; i < X.length - 1; i++) { const P = (x, h) => loc(c, s0, -d, y + h, x), m = (X[i] + X[i + 1]) / 2, hi = (hem(i) + hem(i + 1)) / 2 + 12 * hash(n, i, 'd'); b.add([P(X[i], -170), P(X[i + 1], -170), P(X[i + 1], hem(i + 1)), P(m, hi), P(X[i], hem(i))], [0, 1, 2, 0, 2, 3, 0, 3, 4], '#2a2a62'); } c.put(b.emit({ solid: false, castShadow: false, doubleSided: true, fog: false, emissive: '#15153a', ...(cue ? { cue } : {}) })); }
}

/** He stands behind the wall, `x` metres along it, `far` metres north of it, his soles `down` metres under `y`; `faces` 90 is the way the rider goes. `ink`: black, with holes for eyes that the light comes through. */
export function stands(ctx, name, pose, s, far, down, faces, { y, ink = true, also = [], extra = {}, ...o } = {}) {
  const { c } = ctx, [x, , z] = loc(c, s, -far, 0), g = giant(`The bowler: ${name}`, pose, { at: [x, y - down, z], yaw: 180 - faces, ...(ink ? { color: '#07060e', dark: '#a9b2f4' } : {}), ...o });
  if (g.darks && ink) { c.put(g.body.emit({ solid: false, castShadow: false, doubleSided: true, fog: false, seen: name, ...extra })); c.put(g.darks.emit({ solid: false, castShadow: false, doubleSided: true, fog: false, seen: name, emissive: '#7a83d0' })); } else c.put(stage(g, name, extra));
  for (const b of also) c.put(b.emit({ solid: false, castShadow: false, doubleSided: true, fog: false, seen: name, ...extra })); return g.J;
}

/** Black shapes far behind the wall: they give speed, and something for him to be larger than. */
export function skyline(c, name, list, { y }) { // an entry may end with { at, delay }: he walks through it in the dark, and it goes over the way he goes
  const near = new Body(`${name}, near`, { color: '#17152c' }), far = new Body(`${name}, far`, { color: '#2f2e60' });
  for (const [k, s, d, h, falls] of list) { const b = falls ? new Body(`${name}: ${k} that goes over`, { color: near.color }) : d > 150 ? far : near, col = b.color, seed = `${k}${s}`, P = (x, yy, u = 0) => loc(c, s, -d + u, y + yy, x), box = (x, y0, y1, w, dd = w) => lbox(b, c, s, [-d, y + (y0 + y1) / 2, x], [dd, y1 - y0, w], col);
    if (k === 'tower') { box(0, -70, h, 6.4); box(0, h, h + 2.4, 8); b.drum(P(0, h + 2.4), 5, 0, 11, 4, col, { turn: .78, dx: (hash(seed) - .5) * 5 }); box(9, -70, h - 13, 5); b.drum(P(9, h - 13), 3.6, 0, 8, 4, col, { turn: .78 }); }
    if (k === 'gallows') { box(0, -70, h, 1.5); box(4.4, h - 1.6, h - .4, 9.6, 1); shaft(b, P(.6, h - 7), P(5.4, h - 1.4), .5, .5, col, 4); shaft(b, P(8, h - 1.4), P(8 + hash(seed) * 1.6, h - 8), .22, .22, col, 3); b.drum(P(8 + hash(seed) * 1.6, h - 13), 1.7, 1.2, 5, 5, col); }
    if (k === 'tree') { const tip = P((hash(seed) - .5) * 9, h); shaft(b, P(0, -70), P(1, h * .35), 2.2, 1.4, col, 5); shaft(b, P(1, h * .35), tip, 1.4, .2, col, 5); for (let i = 0; i < 6; i++) { const e = i % 2 ? 1 : -1, y0 = h * (.1 + .13 * i), l = 13 - i * 1.4, q = P(e * l * (.8 + .3 * hash(seed, i)), y0 + 5 + 5 * hash(seed, i, 'h')); shaft(b, P(1 + (i > 2 ? .4 : 0), y0), q, .75, .3, col, 4); shaft(b, q, P(e * (l + 5 * hash(seed, i, 'q')), y0 + 13 + 4 * hash(seed, i, 'z')), .3, .08, col, 3); } }
    if (falls) c.put(b.emit({ solid: false, castShadow: false, doubleSided: true, fog: false, cue: { by: 'runner', zone: across(c, falls.at), delay: (falls.delay ?? 0) + .25, shake: .25, seconds: falls.seconds ?? 1.1, ease: 'fall', quake: .28, dust: 0, gone: true, to: { move: [6, -34, 0], turn: -104, axis: [0, 0, 1], pivot: P(0, -26).map(n2) } } })); }
  for (const b of [near, far]) if (b.parts.length) c.put(b.emit({ solid: false, castShadow: false, doubleSided: true, fog: false }));
}
export { Body, PAL, loc, lbox, range, clamp, hash, shade, n2, shaft, across };

/** THE HAND: his left one lies across the wall, thumb towards the rider, fingers over the edge towards us. Every finger with its bone in the back of the hand is a body of its own, so that the stone can go over them like over keys. What he rides on is one smooth ramp that nobody sees.
 * `a` to `b`: where the ramp begins and ends; `y0`: the road under it; `rise`: how high its last knuckle is. `cue`: how it comes down (without `from`). */
export function handOnWall(c, a, b, { y0, rise, cue, W: at0, bone = '#a7a0b8', glow = '#201d30' }) {
  const h = s => y0 + rise * (s - a) / (b - a), P = (s, u, y) => loc(c, s, u, y), wrist = P(b - 4.6, -8, y0 + .5).map(n2), east = [1, 0, 0], still = { solid: false, castShadow: false, fog: false, emissive: glow }, n = 4, pitch = (b - a - .6) / n;
  const comes = { move: [2, 48, -26], turn: -76, axis: east, pivot: wrist }, leaves = (turn, pivot) => ({ move: [5, 52, -34], turn, axis: east, pivot }), go = (turn, pivot = wrist, o = {}) => ({ ...cue, from: comes, to: leaves(turn, pivot.map(n2)), back: .5, leaves: 'launch', gone: true, ...o });
  for (let i = 0; i < n; i++) { const s = a + .6 + (i + .5) * pitch, top = h(s), f = new Body(`His hand: finger ${i + 1}`, { color: bone }), w = pitch - .16, tone = k => shade(bone, k + (hash('ray', i) - .5) * .06), long = [1, 1.1, 1.04, .8][i];
    // the bone in the back of the hand, as wide as a finger, with a flat top to ride over
    { const s0 = s - w / 2, s1 = s + w / 2, v = []; for (const [u, d, k] of [[-5.6, .55, .72], [2.1, 0, 1]]) for (const q of [s0, s1]) { const m = s + (q - s) * k; v.push(P(m, u, h(m) - d - .02), P(m, u, h(m) - d - 1.5)); } f.add(v, [0, 4, 6, 0, 6, 2, 0, 1, 5, 0, 5, 4, 2, 6, 7, 2, 7, 3, 4, 5, 7, 4, 7, 6], tone(0)); }
    const K = P(s, 2.5, top - .5), J1 = P(s - .15, 5, top - 1.1), J2 = P(s - .35, 5.7, top - 1.1 - 3.9 * long), tip = P(s - .2, 4.7, top - 1.1 - 7.4 * long);
    f.blob(K, [1.34, 1.02, 1.3], tone(.12), 'k' + i, .1); shaft(f, K, J1, 1.12, .92, tone(.04)); f.blob(J1, [1.12, 1.05, 1.12], tone(.1), 'j' + i, .1); shaft(f, J1, J2, .92, .78, tone(-.03)); f.blob(J2, [.96, .96, .96], tone(.06), 'i' + i, .1); shaft(f, J2, tip, .8, .42, tone(-.08));
    c.put(f.emit({ ...still, cue: go(-150, K, i === 1 ? {} : { quake: 0, dust: 0 }) }));
    if (!i) { const r = new Body('His hand: the ring', { color: '#9a4dff' }), m = [.3, .72].map(t => K.map((v, k) => v + (J1[k] - v) * t)); shaft(r, m[0], m[1], 1.34, 1.3, '#9a4dff', 7); c.put(r.emit({ ...still, emissive: '#8a3df0', cue: go(-150, K, { quake: 0, dust: 0 }) })); } }
  const t = new Body('His hand: thumb', { color: bone }); { const A = P(b - 5, -7, y0 + .7), B = P(a + 2.6, -4.4, y0 + 1.1), C2 = P(a - 1.6, -2.9, y0 + .8), D = P(a - 5, -2.5, y0 + .55); shaft(t, A, B, 1.15, 1, shade(bone, -.06)); t.blob(B, [1.25, 1.1, 1.25], shade(bone, .06), 'tb', .1); shaft(t, B, C2, .95, .85, bone); t.blob(C2, [1, .95, 1], shade(bone, .08), 'tc', .1); shaft(t, C2, D, .8, .45, bone); } c.put(t.emit({ ...still, cue: go(-60, wrist, { quake: 0, dust: 0 }) }));
  const arm = new Body('His hand: wrist', { color: bone }); arm.blob(wrist, [3.4, 1.6, 2.4], shade(bone, .06), 'w', .1); for (const e of [-1, 1]) shaft(arm, P(b - 4.6 + e * 1.4, -8.4, y0 + .3), P(b - 1.5 + e * 1.5, -17, y0 - 17), 1.15, 1.35, shade(bone, -.08)); c.put(arm.emit({ ...still, cue: go(-40, wrist, { quake: 0, dust: 0 }) }));
  // What carries him.
  c.ground('His hand', a, b, { edge: () => [-2.3, 2.3], y: s => h(s), color: '#8f89a0', depth: 1.2, front: false, rims: [0, 0], extra: { invisible: true, edgeGrinding: false, cue: go(-40, wrist, { quake: 0, dust: 0 }) } });
  return { h, line: extra => go(-40, wrist, { quake: 0, dust: 0, ...extra }) };
}

/** The chapel: a deck to land on (its ridge, which one can also come up through), and under it a nave with nine lit windows behind the road. It goes in slices, as the stone goes through it. */
export function chapel(c, a, b, { floor, ridge, slices = 4, windows = 9, door }) {
  const L = (b - a) / slices, wide = (b - a) / windows, gold = '#ffc45e', black = '#0c0b17', back = -3.3, boom = (s, o = {}) => ({ by: 'boulder', zone: across(c, s + 3), quake: .35, dust: 3, burst: 19, ...o });
  for (let k = 0; k < slices; k++) { const p = a + k * L, q = p + L, y0 = floor(p + .1), R = ridge(p), deck = new Body('Chapel ridge', { color: black }), wall = new Body('Chapel wall', { color: black }), glass = new Body('Chapel windows', { color: gold });
    for (let i = 0; i < 3; i++) { const s0 = p + i * L / 3, s1 = s0 + L / 3; deck.quad(loc(c, s0, 2.5, R), loc(c, s1, 2.5, R), loc(c, s1, -2.5, R), loc(c, s0, -2.5, R), i % 2 ? '#262441' : '#211f3a'); lbox(wall, c, (s0 + s1) / 2, [0, R - .45, 0], [5, .84, L / 3 - .02], black); } // (a mere skin carries him: with a front to it he would catch hold of its edge on his way into the nave)
    c.put(deck.emit({ solid: true, solidSides: false, feetOnly: true, vert: true, fog: false, cue: boom(p) }));
    edgeLine(c, 'Edge of the ridge', k === slices - 1 ? [[p, q - 4, 'line'], [q - 4, q, 'white']] : [[p, q, 'line']], { y: () => R, extra: { cue: boom(p, { quake: 0, dust: 0, burst: 12 }) } });
    for (let i = 0; i < windows; i++) { const m = a + (i + .5) * wide; if (m < p || m >= q) continue; const w = wide * .3, sill = y0 + .9, spring = y0 + 3, tip = y0 + 4.2, P = (s, y) => loc(c, s, back + .06, y), arch = [[m - w, sill], [m + w, sill], [m + w, spring], [m + w * .55, spring + .75], [m, tip], [m - w * .55, spring + .75], [m - w, spring]].map(([s, y]) => P(s, y)); glass.add(arch, [0, 1, 2, 0, 2, 3, 0, 3, 4, 0, 4, 5, 0, 5, 6], gold);
      // glazing bars, and the light that falls on the floor in front of each window
      lbox(wall, c, m, [back + .16, (sill + tip) / 2, 0], [.1, tip - sill, .14], black); lbox(wall, c, m, [back + .16, spring - .3, 0], [.1, .14, w * 2], black); }
    for (let i = 0; i < 3; i++) lbox(wall, c, p + (i + .5) * L / 3, [back - .5, (y0 + R) / 2 - .3, 0], [1, R - y0 + .6, L / 3 - .02], black); lbox(wall, c, p + .3, [2.62, (y0 + R) / 2 - .2, 0], [.3, R - y0 - .4, .42], black); c.put(wall.emit({ solid: false, castShadow: false, fog: false, cue: boom(p, { quake: 0, dust: 0, burst: 23 }) }));
    c.put(glass.emit({ solid: false, castShadow: false, doubleSided: true, fog: false, emissive: '#f0a93c', cue: boom(p, { quake: 0, dust: 0, burst: 27 }) })); }
  // Both gables stand behind the road; over the far one hangs a bell.
  const g = new Body('Chapel gables', { color: black }), z = -3.9, spike = (s, w, y1, y2) => { lbox(g, c, s, [z, (floor(s) + y1) / 2 - 1, 0], [1.6, y1 - floor(s) + 2, w], black); g.drum(loc(c, s, z, y1), w * .74, 0, y2 - y1, 4, black, { turn: Math.PI / 4 }); lbox(g, c, s, [z, y2 + .7, 0], [.16, 2.4, .18], black); lbox(g, c, s, [z, y2 + 1, 0], [.16, .18, 1.2], black); }, R0 = ridge(a), R1 = ridge(b); return { spike, g, R0, R1, z, black, boom };
}
