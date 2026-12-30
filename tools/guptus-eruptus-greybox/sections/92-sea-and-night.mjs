// What lies round the mountain and over it: the sea, the beach and the skerries, the night with its stars and its moon, the smoke, and the embers that rise with every knock.
import { hash, rad, range } from '../kit.mjs';
import { PAINT, facets, nightSky, rng, shine, smoke, strip } from '../look.mjs';
import { slope } from './90-mountain.mjs';
import { Rock, hoop, middle, scene, spot } from './mountain.mjs';
export const title = 'The sea and the night';
export function lay() { }

const SEA = -.22, MOON = [38, 17, 34];               // degrees east of north, degrees up, and how large it is drawn
/**
 * The black sand, as corners [x, z, height]: the bank round the beach that the five stones lead to, and the strand in front of the dry keys. Between two corners marked with
 * a 1 it lies against something, the shore slope or the rock; everywhere else it goes on down into the water.
 */
const SAND = [
  [[-40.6, 203, 1.3, 1], [-21, 192.2, 1.3, 1], [-1.8, 181.6, 1.3, 1], [-3, 166, .95, 1], [-3, 151, .9, 1], [-18, 148, .9, 1], [-37, 154, .95], [-47, 168, .95], [-49, 188, .95]],
  [[-4, 163.4, -.2, 1], [-4, 181, .9, 1], [12, 181, .5], [27, 176, .4], [29, 163.4, -.2, 1]],
];
/** The first of them falls into two where the tide has cut a channel through the beach (scene 1): in front of it and behind it, round the inside of the bend. */
const BEND = [-2.6, 179.7, 1.2, 1];
/** Rocks in the water, [x, z, metres across, metres high]. */
const SKERRIES = [[37, 214, 7, 3.6], [44, 208, 4.5, 2], [66, 226, 9, 5], [104, 214, 6, 2.6], [-66, 226, 8, 4.2], [-74, 219, 5, 2], [-96, 196, 7, 3], [-58, 262, 5, 2.2], [31, 262, 4, 1.7], [158, 176, 8, 4.5], [-212, 96, 9, 5], [-226, 20, 7, 3.4], [62, -190, 8, 4]];

export function draw(c, plan) {
  const [x, z] = middle(c), shore = slope(c, plan).map(([[b, r, y], [, q, h]]) => [b, r + (q - r) * (SEA - y) / (h - y)]);
  // The sea begins under the foot of the island, not inside it: the trench under the keys lies lower and is dry. Farther out it needs fewer corners.
  const near = shore.map(([b]) => b), far = range(0, 360, 9), sea = [[near, i => shore[i][1] - 2.5, () => 300], [far, () => 294, () => 640], [far, () => 640, () => 1185]].flatMap(([B, from, to]) => B.slice(1).flatMap((b, i) => { const p = (k, r) => spot(c, B[k], r(k), SEA), q = [p(i, from), p(i, to), p(i + 1, to), p(i + 1, from)]; return [[q[0], q[2], q[1]], [q[0], q[3], q[2]]]; }));
  c.put({ nm: 'The sea', ...facets(sea, { color: '#1b2658', solid: false, castShadow: false }) });
  c.put({ nm: 'Surf', ...strip(shore.map(([b, r], i) => spot(c, b, r + .8 + 1.5 * hash('surf', i), SEA + .05)), shore.map(([b, r]) => spot(c, b, r - .8, SEA + .05)), { color: '#5c6aa2', solid: false, castShadow: false }) });
  beach(c, plan).put(c, 'Black sand', { solid: true, edgeGrinding: false }); skerries().put(c, 'Skerries'); c.put(moonlight(x, z));

  c.put(...nightSky({ centre: [Math.round(x), 0, Math.round(z)], moon: MOON }), smoke([x, 207, z], 40));
  // He never flies through the embers: they sink back while he rises over the crown, and are silent until the dam breaks.
  const still = { by: 'runner', zone: hoop(c, scene(plan, '12').from + 150, 40, 44), to: { move: [0, -80, 0] }, seconds: 1.3, ease: 'slide', gone: true }, again = scene(plan, '17').module.breaks?.(c, { delay: .3, hidden: true, from: { move: [0, -45, 0] }, seconds: .5, ease: 'launch' });
  c.put(embers('Embers, three to a bar', [x + 5, 166, z + 20], 50, still)); if (again) c.put(embers('Embers, when the dam has broken', [x - 34, 157, z + 18], 36, again));
}
function beach(c, plan) {
  const sand = new Rock('sand', () => '#4a4c6e'), { from, module: { TIDE } } = scene(plan, '01'), out = (s, u, y, flag) => { const [x, , z] = c.line.world(from + s, u); return [x, z, y, flag]; }, [all, strand] = SAND;
  const [near, far] = [out(TIDE[0], -21.3, .95, 1), out(TIDE[1], -16.4, .95, 1)], cut = [near, far].map(p => [BEND, p].map(([x, z, y]) => [x, y, z])), deep = ([x, y, z]) => [x, y - 1.8, z];
  sand.quad(deep(cut[0][0]), deep(cut[0][1]), cut[0][1], cut[0][0]); sand.quad(deep(cut[1][1]), deep(cut[1][0]), cut[1][0], cut[1][1]); // (its two banks)
  for (const ring of [[...all.slice(0, 3), BEND, near, ...all.slice(7)], [BEND, ...all.slice(3, 6), out(TIDE[1], -16.5, .95), far], strand]) {
    const n = ring.length, mid = [0, 1, 2].map(k => ring.reduce((a, p) => a + p[k], 0) / n), P = (i, out, y) => { const [a, b, high] = ring[i % n], l = Math.hypot(a - mid[0], b - mid[1]); return [a + (a - mid[0]) / l * out, y ?? high, b + (b - mid[1]) / l * out]; };
    for (let i = 0; i < n; i++) { sand.tri([mid[0], mid[2] + .1, mid[1]], P(i, 0), P(i + 1, 0)); if (!ring[i][3] || !ring[(i + 1) % n][3]) sand.quad(P(i, 6, -.9), P(i + 1, 6, -.9), P(i + 1, 0), P(i, 0)); }
  }
  return sand;
}
function skerries() {
  const rock = new Rock('skerries', () => PAINT.rockLow);
  for (const [x, z, w, h] of SKERRIES) { const n = 7, at = (k, i) => { const a = i / n * 6.283 + hash('turn', x, z) * 6, j = hash('skerry', x, k, i % n), r = [w * .62, w * .42, w * .16][k] * (.8 + .45 * j); return [x + Math.sin(a) * r, [-.8, h * .45, h][k] + (k ? (j - .5) * h * .35 : 0), z - Math.cos(a) * r]; };
    for (let i = 0; i < n; i++) { for (let k = 1; k < 3; k++) rock.quad(at(k - 1, i + 1), at(k - 1, i), at(k, i), at(k, i + 1)); rock.tri([x, h * 1.05, z], at(2, i + 1), at(2, i)); } }
  return rock;
}
/** The moon's way on the water, as he sees it from under the kite when he comes round the east side. */
function moonlight(x, z) {
  const rand = rng(17), a = rad(MOON[0]), on = [Math.sin(a), -Math.cos(a)], side = [Math.cos(a), Math.sin(a)], t = [];
  for (let i = 0; i < 90; i++) { const far = 170 + 800 * rand() ** 1.5, off = 30 + (rand() - .5) * (26 + far * .16), l = 2 + 9 * rand() * (far / 500 + .4), w = .5 + far / 420, P = (u, v) => [x + on[0] * (far + v) + side[0] * (off + u), SEA + .12, z + on[1] * (far + v) + side[1] * (off + u)]; t.push([P(-l, 0), P(0, -w), P(l, 0)], [P(-l, 0), P(l, 0), P(0, w)]); }
  return { nm: 'Moonlight on the water', ...facets(t, { ...shine('#7486d6'), doubleSided: true }) };
}
/**
 * The mountain breathes in time: a wheel of embers that turns once a bar about the axis from west to east, its lower half hidden in the rock. Three handfuls of
 * them come up over the rim, at 2.4, 0.0 and 0.8 of the bar, and the fourth is missing: knock, knock, knock, rest.
 */
function embers(nm, at, R, cue) {
  const rand = rng(11), t = [];
  for (const knock of [2.4, 0, .8]) for (let i = 0; i < 16; i++) {
    const a = rad(-112.5 * (knock + .24) + (rand() - .3) * 17), r = R * (1.02 - .24 * rand() ** 1.6), dx = (rand() - .5) * 17, s = .9 + 1.9 * rand() ** 2, p = [dx, Math.cos(a) * r, Math.sin(a) * r], up = [0, Math.cos(a), Math.sin(a)], on = [0, -Math.sin(a), Math.cos(a)];
    for (const side of [[1, 0, 0], on]) { const q = (u, v) => p.map((k, j) => k + side[j] * u * s + up[j] * v * s * 1.7); t.push([q(-1, 0), q(0, 1), q(1, 0)], [q(-1, 0), q(1, 0), q(0, -1)]); }
  }
  return { nm, ...facets(t, { ...shine('#ffcf6e'), doubleSided: true, turning: { axis: [1, 0, 0], speed: 112.5 }, cue }, [0, 0, 0]), p: at.map(v => Math.round(v * 10) / 10) };
}
