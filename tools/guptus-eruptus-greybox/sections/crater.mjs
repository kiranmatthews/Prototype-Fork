// What the three scenes in the crater share: the measures of its parts, the lake and the black crust on it, the foot of the wall behind his steps, and the skins
// of what sleeps there. The rest of the wall, and the rim, belong to the mountain. Heights are metres over the drum.
import { clamp, hash, lerp, mix, n2, rad, range, shade } from '../kit.mjs';
import { PAINT, facets, rgb, rng, shine } from '../look.mjs';
import { TUNE } from './tune.mjs';

export const RING = 54, LAKE = -2.4, CRUST = -1.8;                          // the line goes round the crater's middle at that distance; the lake, and the crust over it
// The answer. Metres from the drum's lip. The gaps are 3.2 m, not 4, and no step is higher than .4: from these stones he cannot hang, and here he is to listen, not to die.
export const KNOCK = TUNE.map(([a, b, note]) => [a - .8, b, note]), AGAIN = 57.6; // the flagstones; the tune begins again after so many metres
export const ANSWER = KNOCK.map(([a, b, note]) => [note === 'long' ? a + 3.2 : a, b, note]); // the drawers. The gap in front of a long one is twice as wide, and he crosses it with two presses, a short one with a tap: the second time his thumb plays the tune
export const STONE = [0, .3, .6, .9, 1.2], DRAWER = [1.6, 2, 2.4, 2.75, 3.1], LEDGE = 3.4; // tops of the flagstones, of the drawers and of the ledge behind them
// The round. Metres past the kerb.
export const STEPS = [23.2, 30.4, 37.6, 44.8, 52], HAMMERS = [63.9, 77.4], BRINK = 86, FLUE = 97.5;
export const LOW = LEDGE + 2.35, HIGH = LOW + 7.2, DECK = HIGH + 2;            // the ledge behind the keys, the ledge under the hammers, the floor of the flue

const mark = name => c => c.line.marks[name], lip = mark('14-answer/lip'), kerb = mark('15-round/kerb'), at = (c, s, u = 0) => c.line.plan.world(s, u);
/** The height of the drum in the world: what every height here is counted from. */
export const drum = c => c.line.h(lip(c));
/** The crater's middle, [x, z]. */
export const middle = c => at(c, kerb(c), -RING);
/** Its floor plan: the bowl, drawn out along the straight ledge and into the flue, so that nobody can stand dry there. */
export function bowl(c, r = 58.5) {
  const [x, z] = middle(c), end = kerb(c) + FLUE + 8.6, rim = a => [x + r * Math.sin(rad(a)), z - r * Math.cos(rad(a))];
  return [...range(0, 217.5, 7.5).map(rim), rim(223), at(c, end, -5), at(c, end, 5), at(c, end - 44.8, 5), ...range(262.5, 352.5, 7.5).map(rim)];
}

// --- the crust --------------------------------------------------------------------------------------------------------
const inside = ([x, z], ring) => ring.reduce((on, [a, b], i) => { const [p, q] = ring[(i + 1) % ring.length]; return (b > z) !== (q > z) && x < (p - a) * (z - b) / (q - b) + a ? !on : on; }, false);
/** The plates of the crust: the lake's plan divided among points strewn `size` metres apart, each piece drawn in by half a `crack`. */
export function plates(c, { size = 6.6, crack = .2 } = {}) {
  const ring = bowl(c), rand = rng(7), points = [], xs = ring.map(p => p[0]), zs = ring.map(p => p[1]);
  for (let z = Math.min(...zs), row = 0; z < Math.max(...zs); z += size * .87, row++) for (let x = Math.min(...xs) + (row % 2) * size / 2; x < Math.max(...xs); x += size) { const p = [x + (rand() - .5) * size * .62, z + (rand() - .5) * size * .62]; if (inside(p, ring)) points.push(p); }
  return points.map(([x, z]) => {
    let shape = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => [x + i * size, z + j * size]);
    for (const [a, b] of points) { const dx = a - x, dz = b - z, far = Math.hypot(dx, dz); if (!far || far > 2.4 * size) continue; // cut along the line halfway to each neighbour
      const over = ([p, q]) => ((p - x) * dx + (q - z) * dz) / far - (far - crack) / 2, cut = []; shape.forEach((p, i) => { const q = shape[(i + 1) % shape.length], s = over(p), t = over(q); if (s <= 0) cut.push(p); if (s < 0 !== t < 0) cut.push([0, 1].map(k => lerp(p[k], q[k], s / (s - t)))); }); shape = cut; }
    const near = Math.min(...shape.map((p, i) => { const q = shape[(i + 1) % shape.length], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return Math.abs((p[0] - x) * (q[1] - p[1]) - (p[1] - z) * (q[0] - p[0])) / l; }));
    return { at: [x, z], shape, wide: 1 + (crack / 2 + .03) / near }; // (so much larger is the skin under it, that it meets its neighbours')
  });
}
/** Some of those plates as one part, `up` metres over the drum: black, on a skin that glows dull red in the cracks between them. `more`: triangles that go with them. */
export function crust(c, nm, list, { up = CRUST, more = [], ...extra } = {}) {
  const y = drum(c) + up, red = rgb(shade(PAINT.throat, -.52)), fan = ([x, z], shape, y, k, col) => shape.map((p, i) => { const q = shape[(i + 1) % shape.length], out = ([a, b]) => [x + (a - x) * k, y, z + (b - z) * k]; return [[x, y, z], out(q), out(p), col]; });
  return { nm, ...facets(list.flatMap(({ at, shape, wide }) => [...fan(at, shape, y - .06, wide, red), ...fan(at, shape, y, 1, rgb(shade(PAINT.crust, (hash('crust', Math.round(at[0]), Math.round(at[1])) - .4) * .22)))]).concat(more), { color: '#ffffff', solid: false, castShadow: false, ...extra }) };
}
/** The crust heaped up under a flagstone: what it lies on, until he sets foot on it. [w, l] and `yaw` are the stone's own, `top` is its underside. */
export function heap(c, mid, yaw, [w, l], top) {
  const [x, , z] = c.p(mid), a = rad(yaw), y = drum(c), n = Math.max(1, Math.round(l / 2.6)), way = Array.from({ length: n + 1 }, (_, k) => l * (k / n - .5));
  const ring = [...way.map(v => [w / 2, v]), ...way.reverse().map(v => [-w / 2, v])], at = ([u, v], h) => [x + u * Math.cos(a) + v * Math.sin(a), y + h, z - u * Math.sin(a) + v * Math.cos(a)];
  const foot = ring.map(([u, v], i) => { const out = .5 + 1.1 * hash('heap', mid, i); return at([u + Math.sign(u) * out, v * (1 + 2 * out / l)], CRUST - .1); }), head = ring.map(q => at(q, top));
  return ring.flatMap((_, i) => { const j = (i + 1) % ring.length, col = rgb(shade(PAINT.crust, (hash('heap', i, mid) - .35) * .3)); return [[foot[j], foot[i], head[i], col], [foot[j], head[i], head[j], col], [at([0, 0], top), head[j], head[i], col]]; });
}

// --- the foot of the wall -----------------------------------------------------------------------------------------------
/** A flat piece of wall facing the lake: `half` metres to each side of station S of the course, its face u metres to the right of the line. */
const face = (c, S, u, half) => { const [x, z] = at(c, S, u), a = rad(c.line.plan.at(S).h), d = [Math.sin(a) * half, -Math.cos(a) * half]; return [[x - d[0], z - d[1]], [x + d[0], z + d[1]]]; };
/** The same with a mouth `wide` metres long in the middle: three pieces in one plane, the second to be given a hole. */
const door = (c, S, u, half, wide) => { const [a, b] = face(c, S, u, half), k = (1 - wide / 2 / half) / 2, on = t => [lerp(a[0], b[0], t), lerp(a[1], b[1], t)]; return [a, on(k), on(1 - k), b]; };
/** The wall behind the answers and behind the round, as corners in the order in which he passes them: one flat piece behind each drawer; one behind each key, a buttress for each step of the stair, then straight along the ledge. */
export const wallOfAnswers = c => [...face(c, lip(c) + 50, 4.4, 5), ...ANSWER.flatMap(([a, b]) => face(c, lip(c) + AGAIN + (a + b) / 2, 3.4, (b - a) / 2 + .7)), ...face(c, lip(c) + 126, 4, 6), wallOfRound(c)[0]]; // (it ends where the next begins: between the two he slipped through)
export const wallOfRound = c => { const k = kerb(c); return [...face(c, k - 1.8, 3.5, 1.7), ...range(1.8, 12.6, 3.6).flatMap(d => face(c, k + d, 3.5, 1.7)), ...face(c, k + 16.2, 3.6, 1.7), ...STEPS.flatMap(d => door(c, k + d, 2.02, 2.9, 4.4)), ...range(60, 88, 7).flatMap(d => face(c, k + d, 3.55, 3.4)), ...face(c, k + 94.4, 3.55, 3)]; };
/** Everything that stands round the lake at its edge, all the way round: those two, the inside of the flue, and the mountain's own wall. */
export function shore(c, r = 57.35) {
  const [x, z] = middle(c), k = kerb(c) + FLUE, q = (d, u) => at(c, k + d, u), rim = a => [x + r * Math.sin(rad(a)), z - r * Math.cos(rad(a))];
  return [...wallOfAnswers(c), ...wallOfRound(c), q(0, 2.05), q(7.98, 2.05), q(7.98, -2.05), q(0, -2.05), q(0, -3.05), q(8, -3.05), ...range(62, 218, 6).reverse().map(rim)];
}
/** The part of it that is the mountain's: from the flue round to the first drawer. */
export const farShore = c => shore(c).slice(-27);
/**
 * Basalt columns along `run`, seen from the lake only. They stand from `foot` to about `top(t)`, t from 0 to 1 along the run; every fourth stands higher.
 * `holes`: [corner, from, to, deep], a mouth in the piece after that corner, dark at the back.
 */
export function columns(c, nm, run, top, { foot = -8, wide = 2.3, back = 1.6, holes = [], seed = nm } = {}) {
  const long = run.slice(1).map((q, i) => Math.hypot(q[0] - run[i][0], q[1] - run[i][1])), whole = long.reduce((a, v) => a + v, 0), hot = LAKE + 3, y0 = drum(c);
  return c.draw(nm, b => { let gone = 0;
    run.slice(1).forEach((q, i) => {
      const p = run[i], n = Math.max(1, Math.round(long[i] / wide)), out = [-(q[1] - p[1]) / long[i], (q[0] - p[0]) / long[i]], hole = holes.filter(h => h[0] === i), w = (t, y, d = 0) => [lerp(p[0], q[0], t) + out[0] * d, y + y0, lerp(p[1], q[1], t) + out[1] * d];
      const H = range(0, n - 1, 1).map(k => { const r = hash(seed, i, k); return Math.min(156.1 - y0, top((gone + long[i] * (k + .5) / n) / whole) + (r - .5) * 2.4 + (r > .74 ? 2.6 : 0)); }); // (the lake, brim-full, stands at 156.5)
      for (let k = 0; k < n; k++) {
        const a = k / n, z = (k + 1) / n, tint = (hash(seed, 'tint', i, k) - .5) * .12, paint = y => shade(y < hot ? mix(PAINT.rockLow, PAINT.glow, .35 * clamp((hot - y) / 3, 0, 1)) : mix(PAINT.rockLow, PAINT.rock, clamp((y - hot) / 9, 0, 1)), tint);
        const cuts = [foot, hot - 2.2, hot, ...hole.flatMap(h => [h[1], h[2]]), H[k]].filter(y => y <= H[k]).sort((m, l) => m - l);
        for (let j = 1; j < cuts.length; j++) { const [lo, hi] = [cuts[j - 1], cuts[j]], mid = (lo + hi) / 2; if (hi - lo < .02 || hole.some(h => mid > h[1] && mid < h[2])) continue; b.quad(w(z, lo), w(a, lo), w(a, hi), w(z, hi), paint(mid)); }
        for (const [, lo, hi, deep] of hole) b.quad(w(z, lo, deep), w(a, lo, deep), w(a, hi, deep), w(z, hi, deep), PAINT.dark);
        b.quad(w(z, H[k]), w(a, H[k]), w(a, H[k], back), w(z, H[k], back), shade(PAINT.rock, .1 + tint)); // its head, seen from above; then its flanks over lower neighbours
        for (const [t, other] of [[a, H[k - 1]], [z, H[k + 1]]]) if (other !== undefined && other < H[k] - .05) { const e = [w(t, other), w(t, other, back), w(t, H[k], back), w(t, H[k])]; b.quad(...(t === a ? e : e.reverse()), shade(PAINT.rock, tint - .1)); }
      }
      gone += long[i];
    }); }, { castShadow: false });
}
/** The same wall for his body: unseen, and nothing to kick off or to hold on to. */
export function hold(c, nm, run, { low = -8, high = 26, thick = 1 } = {}) {
  const P = run.map((p, i) => { const n = [run[i - 1], run[i + 1]].reduce((s, q, k) => { if (!q) return s; const [a, b] = k ? [p, q] : [q, p], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [s[0] - (b[1] - a[1]) / l, s[1] + (b[0] - a[0]) / l]; }, [0, 0]), l = Math.hypot(...n) || 1; return [p[0] + n[0] / l * thick / 2, p[1] + n[1] / l * thick / 2]; });
  return c.put({ t: 'wallpath', nm, p: [n2(P[0][0]), n2(drum(c) + low), n2(P[0][1])], pts: P.map(([x, z]) => [n2(x - P[0][0]), n2(z - P[0][1])]), w: thick, rise: high - low, invisible: true, containment: true });
}
/** A band along the shore, `low` to `high` metres over the drum and `off` metres in front of the wall. */
export function band(c, nm, run, low, high, { off = .07, extra }) {
  const y = drum(c), v = [], i = [], uv = [], o = [Math.round(run[0][0]), n2(y), Math.round(run[0][1])];
  run.slice(1).forEach((q, k) => { const p = run[k], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, d = [(q[1] - p[1]) / l * off, -(q[0] - p[0]) / l * off]; for (const [e, h] of [[p, low], [q, low], [q, high], [p, high]]) { v.push(n2(e[0] + d[0] - o[0]), h, n2(e[1] + d[1] - o[2])); uv.push(.5, h === low ? .5 : 1); } i.push(4 * k + 1, 4 * k, 4 * k + 3, 4 * k + 1, 4 * k + 3, 4 * k + 2); });
  return c.put({ t: 'mesh', nm, p: o, vertices: v, indices: i, ...(extra.tex ? { uvs: uv } : { tex: 'solid' }), ...shine(PAINT.hot), ...extra });
}

// --- what sleeps ---------------------------------------------------------------------------------------------------------
/**
 * The round asleep: every part of it that keeps time stands in a black crust, dull red in its seams, until he comes for it: the keys and the stair till he sets foot on the
 * drawers, the hammers till he stands on the ledge. Then the crusts go down into the lake one after another, in the rhythm of the tune. Without them he would see twenty things
 * move from the drum, and the silence would be none. `after`: seconds after that; `husks`: [middle, [across the road, up, along it], yaw, [plates across, up and along]], in
 * world metres; `to`: where they go; `[a, b]`: where on the course he sets them off. (That reaches as far as the last checkpoint before them: nothing sleeps on for whoever starts there.)
 */
export function asleep(c, nm, after, husks, to, [a, b] = [AGAIN + 4, AGAIN + 74]) {
  const [X, Z] = [0, 1].map(k => { const v = range(lip(c) + a, lip(c) + b, 2).flatMap(S => [-4, 4].map(u => at(c, S, u)[k])); return [Math.min(...v), Math.max(...v)]; });
  return c.draw(`Asleep · ${nm}`, b => { for (const [mid, size, yaw, n] of husks) { const a = rad(yaw);
    const block = (cell, near, far, colour) => { const span = cell.map((q, m) => [size[m] * (q / n[m] - .5) + (q ? near : -far), size[m] * ((q + 1) / n[m] - .5) + (q + 1 < n[m] ? -near : far)]), [u, v, w] = span.map(([l, h]) => (l + h) / 2); b.box([mid[0] + u * Math.cos(a) + w * Math.sin(a), mid[1] + v, mid[2] - u * Math.sin(a) + w * Math.cos(a)], span.map(([l, h]) => h - l), yaw, colour); };
    for (let i = 0; i < n[0]; i++) for (let j = 0; j < n[1]; j++) for (let k = 0; k < n[2]; k++) { block([i, j, k], 0, -.02, shade(PAINT.throat, -.52)); block([i, j, k], .05, .04, shade(PAINT.crust, (hash(nm, i, j, k, mid[0]) - .4) * .22)); } } },
  { castShadow: false, cue: { by: 'runner', zone: [(X[0] + X[1]) / 2, drum(c) + 8, (Z[0] + Z[1]) / 2, X[1] - X[0], 20, Z[1] - Z[0]].map(n2), delay: n2(.3 + after), shake: .3, to, seconds: 1.1, gone: true, quake: .2, dust: 2 } });
}
/** The red light of the lava on the wall over it, `cue` brings it. */
export const glow = (c, nm, run, low, cue, { high = 8, opacity = .75 } = {}) => band(c, nm, run, low, low + high, { off: .1, extra: { tex: 'nightworks-heat', opacity, doubleSided: true, cue: { ...cue, hidden: true, from: { move: [0, -high, 0] }, seconds: cue.seconds ?? .9, ease: 'launch' } } });
