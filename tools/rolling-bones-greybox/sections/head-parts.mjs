// The big pieces of chase E: the gullet, the sea, the drain that is peeled, the chapel he wears as a hat, the pier.
import { PAL, loc, lbox, range, clamp, lerp, smooth, n2 } from '../bones.mjs';
import { gateZone, pipe, pipeEnds, boxLine, axisForward, axisRight } from '../parts.mjs';
import { Body, shade, hash } from '../kit.mjs';
import { across, SKULL } from '../storm.mjs';
import { shaft } from '../giant.mjs';

export const SEA = 14.5; // the water, in the world
/** A gate that the skull touches when its middle comes to station `s`. */
export const skullAt = (c, s, w = 60, h = 60) => gateZone(c, s + SKULL + .5, w, h, 1, c.y(clamp(s, 0, 2786)) + 11.5);
/** A gate that the rider touches at station `s`, on the road or high over it. */
export const riderAt = (c, s) => across(c, s);
const dirs = (c, s) => ({ F: axisForward(c, s), R: axisRight(c, s) });
export const way = (c, s, r, up, f) => { const { F, R } = dirs(c, s); return [R[0] * r + F[0] * f, up, R[2] * r + F[2] * f].map(n2); };

/** Beside the foot of a ledge the wall is as high as he flies, so that he slides along it and never comes down on top of it. */
export const wing = (a, drop, low, len = 21) => s => Math.max(low, (drop + 2.4) * (1 - smooth((s - a - 6) / (len - 6))));
/** Walls of the gullet: a smooth plinth that he can scrape along, and big courses over it. The skull is wider than the road and takes them all, bay by bay.
 * `top(s, e)`: how high they stand. `rock(s, e)`: height of the dark hill behind them, or nothing. */
export function gullet(c, name, a, b, { half, top, bay = 10, plinth = 2, drop = 0, color = '#465a70', stone = '#33465a', burst = 17 } = {}) {
  const N = Math.max(1, Math.round((b - a) / bay)), L = (b - a) / N;
  for (const e of [-1, 1]) {
    const at = s => half(s)[(e + 1) / 2];
    c.wall(`${name}: plinth`, a, b, { u: at, side: e, h: drop ? wing(a, drop, plinth) : plinth, thick: 2.4, chunk: L, ds: L / 3, color, extra: { cue: { by: 'boulder', burst: burst * .8, quake: .05, dust: 1 } } });
    for (let k = 0; k < N; k++) { const s0 = a + k * L, body = new Body(`${name}: wall`, { color: stone });
      for (let j = 0; j < 2; j++) { const s = s0 + (j + .5) * L / 2, y = c.y(s), T = top(s, e) + (hash(name, e, k, j) - .4) * 1.6; if (T < plinth + .8) continue; const m = lerp(plinth, T, .52), u = at(s) + e * 1.65;
        lbox(body, c, s, [u, y + (plinth + m) / 2 - .4, 0], [2.5, m - plinth + .8, L / 2 - .08], shade(stone, (hash(name, 'l', e, k, j) - .5) * .16));
        lbox(body, c, s + (j ? -.7 : .7), [u + e * .45, y + (m + T) / 2, 0], [2.7, T - m - .06, L / 2 - .3], shade(stone, .07 + (hash(name, 'u', e, k, j) - .5) * .18)); }
      if (body.parts.length) c.put(body.emit({ solid: false, cue: { by: 'boulder', burst, quake: .06, dust: 1.5 } })); }
  }
}
/** The round floor bursts under it: slabs lie hidden under the paving and fly up as it comes down at station `s`. */
export function landing(c, s) {
  const y = c.y(s), zone = [...loc(c, s, 0, y + .5), 5, 1, 5].map(n2), slabs = new Body('Broken floor', { color: '#aebccf' }), hole = new Body('Crater', { color: '#0c1220' });
  for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 3.5 + 12 * Math.sqrt((i + .5) / 26), w = 2.6 + 2.6 * hash('slab', i); lbox(slabs, c, s, [Math.cos(a) * r, y - .7, Math.sin(a) * r], [w, .7, w * (.7 + .5 * hash('slab', i, 'd'))], shade('#aebccf', (hash('slab', i, 'c') - .6) * .3), { yaw: hash('slab', i, 'y') * 90 }); }
  c.put(slabs.emit({ solid: false, cue: { by: 'boulder', zone, burst: 25, hidden: true, quake: 1, dust: 9 } }));
  const ring = Array.from({ length: 22 }, (_, k) => { const a = k * Math.PI / 11, r = k % 2 ? 6 : 10 + 6 * hash('crack', k); return loc(c, s, Math.cos(a) * r, y + .06, Math.sin(a) * r); }); hole.add([loc(c, s, 0, y + .06), ...ring], ring.flatMap((_, k) => [0, 1 + (k + 1) % 22, 1 + k]), '#0c1220');
  c.put(hole.emit({ solid: false, castShadow: false, doubleSided: true, depthBias: -1, cue: { by: 'boulder', zone, seconds: .05, ease: 'linear', hidden: true, from: { move: [0, -.05, 0] }, quake: 0, dust: 0 } }));
}

/** One bay of a causeway in the sea: the road, its kerbs and its buttresses. It leans over and goes when the skull is past it. */
export function bay(c, name, a, b, { edge, low = SEA - 3, color, sideColor = '#26323f', kerbs = [.8, .5], kerb = '#3a5060', front = true, lean = -38, delay = 0, piers = true, extra } = {}) {
  const m = (a + b) / 2, side = lean < 0 ? 1 : -1, foot = loc(c, m, side * (edge(m)[1] + 1), low + 6).map(n2), cue = { by: 'boulder', zone: skullAt(c, b + 5), delay, seconds: 1.3, ease: 'fall', to: { turn: lean, axis: axisForward(c, m), pivot: foot, move: [0, -22, 0] }, gone: true, quake: .12, dust: 2 };
  c.ground(name, a, b, { edge, color, sideColor, depth: () => low, ds: 6, front, rims: [0, 0], extra: { cue, ...extra } });
  for (const [i, e] of [-1, 1].entries()) if (kerbs[i]) c.wall(`${name}: kerb`, a, b - .04, { u: s => edge(s)[i], side: e, h: kerbs[i], thick: 1.1, ds: typeof kerbs[i] === 'function' ? 2.5 : b - a, color: kerb, extra: { cue: { ...cue, quake: 0, dust: 0 } } });
  if (piers) { const p = new Body(`${name}: buttress`, { color: shade(sideColor, .1) }), y = c.y(m); for (const e of [-1, 1]) { const u = edge(m)[(e + 1) / 2] + e * 1.2; p.prism([[a + 1, 0], [a + 3.2, 0], [a + 3.2, 1], [a + 1, 1]].map(([s, t]) => c.plan.world(s, u + e * t * 1.6)), low, y - 1.4, shade(sideColor, .1), { top: .7 }); } c.put(p.emit({ solid: false, cue: { ...cue, quake: 0, dust: 0 } })); }
}

/** The dark hill the gullet is cut through: an inner face that leans back from the walls, a crest, and a slope down to the sea. */
export function hill(c, name, a, b, { high, foot = 12.7, color = '#17212f', step = 12 } = {}) {
  for (const e of [-1, 1]) { const S = range(a, b, step), body = new Body(name, { color }), pt = (i, k) => { const s = S[i], H = high(s, e), n = (hash(name, e, i, k) - .5), y = c.y(clamp(s, 0, 2409.9)), end = i === 0 || i === S.length - 1; const [u, h] = [[foot, -4], [foot + 2 + n * 1.6, H * (.48 + n * .16)], [foot + 5.5 + n * 3, H * (1 + n * .22)], [foot + 19 + n * 9, H * (.86 + n * .3)], [foot + 36 + n * 8, -9 + n * 8], [foot + 50, SEA - 3 - y]][k]; const [x, z] = c.plan.world(s + (end || !k ? 0 : (hash(name, 'a', e, i, k) - .5) * step * .5), e * u); return [x, y + h, z]; };
    for (let i = 0; i < S.length - 1; i++) for (let k = 0; k < 5; k++) { const q = [pt(i, k), pt(i, k + 1), pt(i + 1, k + 1), pt(i + 1, k)], tone = shade(color, (hash(name, 'c', e, i, k) - .5) * .14 + (k > 2 ? -.12 : k * .03)); body.quad(...(e > 0 ? q : q.reverse()), tone); }
    for (const [i, d] of [[0, -1], [S.length - 1, 1]]) { const v = range(0, 5, 1).map(k => pt(i, k)); body.add([...v, [v[0][0], v[5][1], v[0][2]]], d * e > 0 ? [6, 0, 1, 6, 1, 2, 6, 2, 3, 6, 3, 4, 6, 4, 5] : [6, 1, 0, 6, 2, 1, 6, 3, 2, 6, 4, 3, 6, 5, 4], shade(color, -.15)); }
    c.put(body.emit({ solid: false, doubleSided: true })); }
}

/** A flat arch from hill to hill, high over the gullet: the lens goes by under it, and it stands over the skull like a gate until the skull takes it along. */
export function arch(c, name, s, { half = 15.4, crown = 22.6, sag = 4.6, thick = 3, deep = 3.6, color = '#2c3b4e', n = 9 } = {}) {
  const b = new Body(name, { color }), y = c.y(s), w = 2 * half / n, h = u => crown - sag * (u / half) ** 2; for (let k = 0; k < n; k++) { const u = -half + (k + .5) * w, t = thick * (1 + .22 * Math.abs(u) / half); lbox(b, c, s, [u, y + h(u) + t / 2, 0], [w + .1, t, deep], shade(color, (hash(name, s, k) - .5) * .2), { roll: Math.atan(-2 * sag * u / half ** 2) * 57.3 }); }
  c.put(b.emit({ solid: false, cue: { by: 'boulder', zone: skullAt(c, s - 7), burst: 24, quake: .35, dust: 2.5 } }));
}

const DEG = Math.PI / 180;
/** The sea and what stands at the end of it: 350 metres from where the lens stands beside the sea wall (further away the game hangs its own mist in front of everything). It is there from the moment the skull comes down, so that no scene before it sees it. */
export function sea(c, [x, z], show) {
  const R = 352, at = (a, r, y) => [x + Math.sin(a * DEG) * r, y, Math.min(62, z - Math.cos(a * DEG) * r)], cue = { by: 'runner', zone: riderAt(c, show), seconds: .05, ease: 'linear', hidden: true, from: { move: [0, -.05, 0] }, quake: 0, dust: 0 };
  const near = new Body('Black water', { color: '#0b1524' }), n = 24; for (const [r0, r1, tone] of [[0, 70, '#0c1829'], [70, 160, '#0a1321'], [160, 262, '#080f1b'], [262, R, '#060b15']]) for (let k = 0; k < n; k++) { const p = -180 + 360 * k / n, q = p + 360 / n; near.quad(at(p, r0, SEA), at(q, r0, SEA), at(q, r1, SEA), at(p, r1, SEA), shade(tone, (hash('water', k, r0) - .5) * .05)); }
  c.put(near.emit({ solid: false, castShadow: false, doubleSided: true, fog: false, cue }));
  // Where the storm ends: one band of silver under the dark belly of the clouds. The bank sinks away to the north, behind the hill he came from. Each tone burns by itself, so that nothing lights it.
  const W = [['Band of silver', SEA - 1, SEA + 6.5, '#b9c6ee'], ['Under the clouds', SEA + 6.5, SEA + 13, '#5d6aa2'], ['Belly of the clouds', SEA + 13, SEA + 32, '#2c3560'], ['Clouds', SEA + 32, SEA + 78, '#1a2145'], ['Clouds, high', SEA + 78, SEA + 250, '#111732']], m = 18, A = k => 4 + 104 * k / m, tall = k => smooth(k / 6), rag = (k, i) => i > 1 && i < 5 ? (hash('sheet', k, i) - .5) * [0, 0, 5, 12, 26][i] : 0;
  for (const [i, [nm, y0, y1, tone]] of W.entries()) { const b = new Body(nm, { color: '#000000' }); for (let k = 0; k < m; k++) { const Y = (j, y) => SEA - 1 + (y - SEA + 1 + rag(j, y === y0 ? i : i + 1)) * (i ? tall(j) : 1), h = [[k, y0], [k + 1, y0], [k + 1, y1], [k, y1]].map(([j, y]) => at(A(j), R - 2 - i * .4, Y(j, y))); b.quad(...h, '#000000'); } c.put(b.emit({ solid: false, castShadow: false, doubleSided: true, fog: false, emissive: tone, cue })); }
}
/** What the great bolt shows of it: white to the horizon, the sky behind the clouds, a far shore, and a column of water where it went in. `hit`: [degrees from north, metres] from the lens. */
export function whiteSea(c, name, [x, z], [ha, hr]) {
  const at = (a, r, y) => [x + Math.sin(a * DEG) * r, y, z - Math.cos(a * DEG) * r], lit = (nm, tone) => { const b = new Body(nm, { color: '#000000' }); return [b, () => c.put(b.emit({ solid: false, castShadow: false, doubleSided: true, fog: false, seen: name, emissive: tone }))]; };
  for (const [i, [r0, r1, tone]] of [[12, 70, '#8c99c8'], [70, 150, '#aebbe4'], [150, 240, '#d0daf8'], [240, 343, '#f0f4ff']].entries()) { const [b, put] = lit(`White sea ${i}`, tone); for (let k = 0; k < 12; k++) { const a = -40 + 13 * k; b.quad(at(a, r0, SEA + .5), at(a + 13, r0, SEA + .5), at(a + 13, r1, SEA + .5), at(a, r1, SEA + .5), '#000000'); } put(); }
  for (const [i, [y0, y1, tone]] of [[-1, 16, '#dbe3ff'], [16, 40, '#aeb9f2'], [40, 86, '#8089d2'], [86, 150, '#5a62ac'], [150, 250, '#3b4180']].entries()) { const [b, put] = lit(`Lit clouds ${i}`, tone), rag = (k, y) => y > 0 && y < 250 ? (hash('lit', k, y) - .5) * y * .36 : 0; for (let k = 0; k < 16; k++) { const a = -13 + 7.8 * k, q = a + 7.8; b.quad(at(a, 345, SEA + y0 + rag(k, y0)), at(q, 345, SEA + y0 + rag(k + 1, y0)), at(q, 345, SEA + y1 + rag(k + 1, y1)), at(a, 345, SEA + y1 + rag(k, y1)), '#000000'); } put(); }
  const d = new Body('Far shore', { color: '#0c1022' }); for (let k = 0; k < 9; k++) { const a = 30 + k * 7.4, h = 5 + 20 * hash('shore', k); d.add([at(a, 341, SEA), at(a + 8, 341, SEA), at(a + 5.4, 341, SEA + h * .6), at(a + 2.6, 341, SEA + h)], [0, 1, 2, 0, 2, 3], '#0c1022'); } c.put(d.emit({ solid: false, castShadow: false, doubleSided: true, fog: false, seen: name }));
  // The column: ninety metres of water that stand still for as long as the light lasts.
  const [hx, , hz] = at(ha, hr, 0), [w, put] = lit('Column of water', '#ffffff'), [g, putG] = lit('Shade of the column', '#b7c3f0'); w.drum([hx, SEA, hz], 17, 7, 20, 8); w.drum([hx, SEA + 20, hz], 7, 4.6, 34, 8, undefined, { dx: 1.5 }); w.drum([hx + 1.5, SEA + 54, hz], 4.6, 9, 18, 8, undefined, { dx: 2 }); w.blob([hx + 4, SEA + 80, hz], [14, 9, 14], undefined, 'spray', .34); w.blob([hx - 9, SEA + 70, hz + 4], [6, 5, 6], undefined, 'spray2', .3); w.blob([hx + 17, SEA + 66, hz - 3], [5, 6, 5], undefined, 'spray3', .3);
  for (let k = 0; k < 11; k++) { const a = k * .57 + .2, r = 22 + 8 * hash('fan', k); w.add([[hx + Math.cos(a) * 14, SEA, hz + Math.sin(a) * 14], [hx + Math.cos(a + .3) * 15, SEA, hz + Math.sin(a + .3) * 15], [hx + Math.cos(a) * r, SEA + 14 + 20 * hash('fan', k, 'h'), hz + Math.sin(a) * r]], [0, 1, 2]); }
  const [sx, , sz] = at(ha + 90, 1, 0).map((v, i) => v - [x, 0, z][i]); g.drum([hx + sx * 2.6 - (hx - x) * .012, SEA + 2, hz + sz * 2.6 - (hz - z) * .012], 9, 4, 52, 5); put(); putG();
}
/** A ship that did not get home: hull, ribs and two masts, black. */
export function wreck(body, [x, z], yaw, k = 1, tone = '#0a0f1c') {
  const a = yaw * Math.PI / 180, C = Math.cos(a), Q = Math.sin(a), P = (f, r, y) => [x + (f * Q + r * C) * k, SEA + y * k, z + (-f * C + r * Q) * k], pts = [[-24, 0, 11], [-20, -6, 8], [6, -7, 6], [25, 0, 12], [6, 7, 6], [-20, 6, 8]];
  body.add([...pts.map(([f, r]) => P(f * .85, r * .5, -2)), ...pts.map(([f, r, y]) => P(f, r, y))], [0, 1, 7, 0, 7, 6, 1, 2, 8, 1, 8, 7, 2, 3, 9, 2, 9, 8, 3, 4, 10, 3, 10, 9, 4, 5, 11, 4, 11, 10, 5, 0, 6, 5, 6, 11, 6, 7, 11, 7, 8, 11, 8, 10, 11, 8, 9, 10], tone);
  for (const [f, h, t] of [[-10, 38, 7], [9, 29, -9]]) { shaft(body, P(f, 0, 4), P(f + t, t * .7, h), .9 * k, .45 * k, tone, 4); shaft(body, P(f + t * .62 - 1, -9, h * .66), P(f + t * .62 + 1, 10, h * .7), .45 * k, .35 * k, tone, 4); }
}

/** The second pipe. What he rides is out of sight; what he sees is its skin, twelve pieces a side, and the skull peels them open one after another. */
export function drain(ctx, a, b, { color, s0, boxes = {} } = {}) {
  const { c } = ctx, half = 5, R = 4.5, w = 11.9, n = 12, L = (b - a) / n, skin = [...range(0, 90, 15).map(q => [half + R * Math.sin(q * Math.PI / 180), R * (1 - Math.cos(q * Math.PI / 180))]), [w, R], [w + .5, -2.2], [half - .4, -2.2]];
  pipe(c, 'The drain', a, b, { color, extra: { artProxy: true, rails: false } }); // (no bar on its edge: it runs downhill, and coming down from the top he would fold over it)
  { const floor = new Body('Floor of the drain', { color }); for (let k = 0; k < n; k++) { const p = a + k * L, q = p + L, P = (s, u) => loc(c, s, u, c.y(s) + .012); floor.quad(P(p, -half), P(p, half), P(q, half), P(q, -half), shade(color, k % 2 ? -.06 : .02)); } c.put(floor.emit({ solid: false, castShadow: false, doubleSided: true })); }
  for (const e of [-1, 1]) for (let k = 0; k < n; k++) { const p = a + k * L, q = p + L - .05, m = (p + q) / 2, body = new Body('Skin of the drain', { color }), N = skin.length, P = (s, [u, y]) => loc(c, s, e * u, c.y(s) + y + .01), tone = shade(color, k % 2 ? -.1 : -.03);
    for (let i = 0; i < N; i++) { const j = (i + 1) % N, A = P(p, skin[i]), B = P(q, skin[i]), C = P(q, skin[j]), D = P(p, skin[j]), t = i < 6 ? shade(tone, -.018 * i) : i === 6 ? shade(tone, .08) : shade(color, -.5); e > 0 ? body.quad(A, B, C, D, t) : body.quad(A, D, C, B, t); }
    for (const [s, d] of [[p, 1], [q, -1]]) { const v = skin.map(k2 => P(s, k2)), idx = []; for (let i = 0; i < N - 2; i++) { const [x0, x1] = d * e > 0 ? [i, i + 1] : [i + 1, i]; idx.push(N - 2, x0, x1); } body.add(v, idx, shade(color, -.45)); }
    c.put(body.emit({ solid: false, doubleSided: true, cue: { by: 'boulder', zone: skullAt(c, p - 7), seconds: .55, ease: 'launch', to: { turn: e * 66, axis: axisForward(c, m), pivot: loc(c, m, e * (w + .5), c.y(m) - 2.2).map(n2) }, quake: .1, dust: .5, ...(k % 4 === 1 && e > 0 ? { sound: 'groan' } : {}) } })); }
  let from = c.out.length; pipeEnds(c, 'The drain', a, b, { lead: 8, tail: 6, color });
  for (const k of c.out.slice(from)) if (k.t === 'mesh') k.cue = { by: 'boulder', zone: skullAt(c, (k.nm.includes('run-out') ? b + 6 : k.nm.includes('run-in') ? a : b) - 2), seconds: .9, ease: 'fall', to: { move: [0, -14, 0], turn: 14, axis: axisForward(c, a), pivot: k.p }, gone: true, quake: 0, dust: 0 };
  from = c.out.length; boxLine(ctx, 'Drain line', s0, 1, boxes); for (const k of c.out.slice(from)) if (k.t === 'mesh' && !k.cue) k.cue = { by: 'boulder', zone: skullAt(c, s0 + 10), seconds: .05, ease: 'linear', to: { move: [0, -.05, 0] }, gone: true, quake: 0, dust: 0 };
}

/** A small chapel in the middle of the road. The skull does not go round it: it goes in at one end and comes out at the other, and wears a piece of the roof on the way. `pace`: metres a second of the skull here; `top(s)`: how high its crown is. */
export function chapel(c, name, a, b, { wall = 5, ridge = 8.8, half = 3, pace = 28.6, color = '#4c566e', roof = '#8d98b6', ballY } = {}) {
  const n = 4, L = (b - a) / n;
  for (let k = 0; k < n; k++) { const p = a + k * L, m = p + L / 2, y = c.y(m), body = new Body(`${name}: nave`, { color }); c.note('block', `${name} ${k}`, p, p + L, -half, half, { h: wall });
    for (const e of [-1, 1]) for (let j = 0; j < 2; j++) for (let r = 0; r < 2; r++) { const h = (wall + 1) / 2; lbox(body, c, p + (j + .5) * L / 2, [e * (half - .5), y - 1 + (r + .5) * h, 0], [1, h - .03, L / 2 - .02], shade(color, (hash(name, k, e, j, r) - .5) * .16)); } // smooth outside, so that a brush along it only scrapes
    if (k === 0 || k === n - 1) for (let j = 0; j < 2; j++) for (let r = 0; r < 2; r++) lbox(body, c, k ? b - .5 : a + .5, [(j - .5) * (half * 2 - 2) / 2, y - 1 + (r + .5) * (wall + 1) / 2, 0], [half - 1.02, (wall + 1) / 2 - .03, 1], shade(color, (hash(name, 'e', k, j, r) - .5) * .16));
    if (k === n - 1) { const s = b + .03, g = shade(color, .06), yy = c.y(b); body.add([loc(c, b, -half, yy + wall), loc(c, b, half, yy + wall), loc(c, b, 0, yy + ridge - .3)], [0, 1, 2], g); }
    c.put(body.emit({ solid: true, doubleSided: true, cue: { by: 'boulder', burst: 25, quake: k ? .25 : .7, dust: 2.5, ...(k ? {} : { sound: 'bell' }) } }));
    const tile = new Body(`${name}: roof`, { color: roof }), w = half + .7, E = (s, u, h) => loc(c, s, u, c.y(m) + h), r0 = p + .03, r1 = p + L - .03; for (const e of [-1, 1]) { const A = E(r0, e * w, wall - .25), B = E(r1, e * w, wall - .25), C = E(r1, 0, ridge), D = E(r0, 0, ridge); e < 0 ? tile.quad(A, B, C, D, shade(roof, .06)) : tile.quad(B, A, D, C, shade(roof, -.06)); }
    for (const s of [r0, r1]) tile.add([E(s, -w, wall - .25), E(s, w, wall - .25), E(s, 0, ridge)], [0, 1, 2], shade(roof, -.25));
    c.put(tile.emit({ solid: false, doubleSided: true, cue: k ? { by: 'boulder', zone: skullAt(c, p - 6), seconds: 1.5, ease: 'launch', to: { move: way(c, m, k % 2 ? 26 : -30, 26, 22), turn: 380, axis: axisForward(c, m), pivot: loc(c, m, 0, y + 6).map(n2) }, gone: true, quake: 0, dust: 1 } : { by: 'boulder', zone: skullAt(c, a - 14), seconds: .14, ease: 'launch', to: { move: way(c, m, 0, 15, -3) }, gone: true, quake: .4, dust: 2 } })); }
  // The hat: a roof like the one that has just jumped, on his crown and with him for half a second, then off and away over the rider.
  const wait = .12, ride = .66, end = a - 14 + pace * (wait + ride), crown = ballY(end) + 2 * SKULL - 1.1, start = ballY(end - pace * ride) + 2 * SKULL - 1.1, hat = new Body('The hat', { color: roof }), W = 5, H = 6.4, Z = 4.6, H0 = (s, u, h) => loc(c, end, u, crown + h, s);
  hat.add([H0(-Z, -W, 0), H0(Z, -W, 0), H0(Z, W, 0), H0(-Z, W, 0), H0(-Z, 0, H), H0(Z, 0, H)], [0, 1, 5, 0, 5, 4, 2, 3, 4, 2, 4, 5, 1, 2, 5, 3, 0, 4, 0, 3, 2, 0, 2, 1], roof); hat.box(loc(c, end, 0, crown + H + 1.5, Z - .4), [.35, 3.4, .35], c.yaw(end), '#c9b98a'); hat.box(loc(c, end, 0, crown + H + 2.1, Z - .4), [1.7, .35, .35], c.yaw(end), '#c9b98a');
  c.put(hat.emit({ solid: false, doubleSided: true, emissive: '#3a4258', cue: { by: 'boulder', zone: skullAt(c, a - 14), delay: wait, seconds: ride, ease: 'linear', hidden: true, from: { move: way(c, end, 0, n2(start - crown), -pace * ride) }, to: { move: way(c, end, -24, 7, 46), turn: -420, axis: axisForward(c, end), pivot: loc(c, end, 0, crown + 2).map(n2) }, back: 1.5, leaves: 'launch', lasts: 0, gone: true, quake: 0, dust: 0 } }));
}
/** Teeth fly out over his head and stick in the kerbs of the pier. `spots`: [s, side]. */
export function teeth(c, spots, u, from, y) { for (const [i, [s, e]] of spots.entries()) { const t = new Body('A tooth', { color: PAL.ivory }), p = loc(c, s, e * u, c.y(s) + .6), tilt = (hash('tooth', i) - .5) * 26; t.box([p[0], p[1] + 1.1, p[2]], [1.7, 1.6, 1.3], c.yaw(s), PAL.ivory, { taper: 1.12, tilt }); t.box([p[0], p[1] - .3, p[2]], [1.2, 1.4, .9], c.yaw(s), '#d8cba6', { taper: 1.35, tilt });
  const back = s - from; c.put(t.emit({ solid: false, cue: { by: 'boulder', zone: skullAt(c, from), delay: n2(.12 + i * .13), seconds: 1.25, ease: 'linear', hidden: true, from: { move: way(c, s, -e * (u - 2), y(from) - c.y(s) + 12, -back), turn: 700, axis: axisRight(c, s), pivot: p.map(n2) }, quake: .15, dust: 1, sound: 'knock' } })); } }

/** Three pieces of pier on their piles. They go when he is in the air. */
export function pier(c, cuts, { edge, color, go, kerb = 1, wood = '#3c4654' }) {
  for (let i = 0; i < cuts.length - 1; i++) { const a = cuts[i], b = cuts[i + 1], m = (a + b) / 2, y = c.y(m), e = i % 2 ? 1 : -1, cue = { by: 'runner', zone: riderAt(c, go), delay: n2(.06 + (cuts.length - 2 - i) * .16), seconds: 1.5, ease: 'fall', to: { turn: e * (14 + 5 * i), axis: way(c, m, .8, 0, .6), pivot: loc(c, m, 0, y - 3).map(n2), move: [0, -26, 0] }, gone: true, quake: .5, dust: 2, ...(i ? {} : { sound: 'groan' }) }, quiet = { ...cue, quake: 0, dust: 0, sound: undefined };
    c.ground('Pier', a, b, { edge, color, sideColor: wood, depth: 1.5, ds: 5, front: i > 0, rims: [0, 0], extra: { cue } });
    for (const s of [-1, 1]) c.wall('Pier: kerb', a, b - .04, { u: q => edge(q)[(s + 1) / 2], side: s, h: kerb, thick: 1.5, ds: 5, color: wood, extra: { cue: quiet } });
    const piles = new Body('Pier: piles', { color: shade(wood, -.2) }); for (const s of range(a + 3, b - 3, 7)) { for (const k of [-1, 1]) { const u = edge(s)[(k + 1) / 2]; shaft(piles, loc(c, s, u + k * 2.2, SEA - 3), loc(c, s, u, c.y(s) - 1.4), .75, .6, shade(wood, -.2), 5); } lbox(piles, c, s, [0, c.y(s) - 2.1, 0], [edge(s)[1] * 2 + 2.4, 1, 1], shade(wood, -.1)); }
    c.put(piles.emit({ solid: false, cue: quiet }));
    const foam = new Body('Surf', { color: '#8fa3c8' }); for (const s of range(a + 3, b - 3, 7)) for (const k of [-1, 1]) { const u = edge(s)[(k + 1) / 2] + k * 2.2, r = 2.2 + hash('foam', s, k), P = Array.from({ length: 7 }, (_, q) => { const g = q * Math.PI * 2 / 7, rr = r * (.7 + .5 * hash('foam', s, k, q)); return loc(c, s, u + Math.cos(g) * rr, SEA + .12, Math.sin(g) * rr); }); foam.add(P, [0, 2, 1, 0, 3, 2, 0, 4, 3, 0, 5, 4, 0, 6, 5], '#8fa3c8'); } c.put(foam.emit({ solid: false, castShadow: false, doubleSided: true, emissive: '#1a2233' })); }
}
