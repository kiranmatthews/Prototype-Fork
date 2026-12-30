// The river of fire: out of the breach, down the page, past the end of the miners' terrace, under the last keys of the wave and into the sea. It stops when he falls into
// the crater, and comes back, from the top down, when the dam breaks behind his last leap.
import { clamp, hash, lerp, mix, rad, range, shade } from '../kit.mjs';
import { PAINT, facets, halo, pool, rng, shine, strip } from '../look.mjs';
import { body, slope } from './90-mountain.mjs';
import { Rock, hoop, middle, scene, spot, stone } from './mountain.mjs';
export const title = 'The river of fire';
export function lay() { }

/**
 * Its way down the page: [height, bearing, width, metres from the mountain's middle where it does not simply lie on the slope]. It wells up between the
 * boulders of the dam (17-leap), falls onto the ledge over the page, runs along it past the foot of the spout, which sheds an arm of it, and goes down the slope and over the
 * lower scarp: that last fall drops straight south, along the wall behind the keys.
 */
const WAY = [
  [155.5, 175.3, 17, 59.6], [155.2, 175.3, 18.4, 62.4], [149, 175.3, 15, 63.4], [143, 175.3, 11.6, 64.4], [141.4, 175.3, 11, 66.8], [141.2, 175.3, 11, 75.4], [138.4, 175.3, 11], [92, 176, 10.5], [80, 175.8, 11],
  [73.6, 174.6, 12, 104.5], [71.8, 172, 12, 109.5], [71, 169, 12, 114.5], [70.5, 166, 12, 118.5], [70, 163.2, 12, 121], [69.4, 161, 12, 124], [67.4, 160, 12, 129], [45, 159.5, 12.4],
  [40.5, 159.2, 13, 170.9], [36.5, 159.2, 13, 172.2], [30, 159.25, 13, 172.8], [21, 159.4, 13, 173.6],
], FOOT = [159.5, 13.4, 174.8]; // (its foot stands in the lava round the keys, however high that is)
const BROOK = 5;                                    // the point of it at which the bed begins, and with it the banks
/** Gobs of brighter lava in both falls: [name, height of the wheel that carries them, its radius, how far it stands out of the fall]. */
const GOBS = [['upper', 106, 26, 3], ['lower', 22.5, 22, 2.4]];
/** The ledge is brim-full: it runs over along its whole bank, so that from the sea one line of fire leads from the upper fall to the lower one, and here it drips: [bearing, metres long, metres wide]. */
const DRIPS = [[173.4, 12, 1.5], [171.2, 21, 2], [167.6, 15, 1.7], [164.4, 9, 1.3]];
/** Seconds after the dam has broken at which each piece of it runs down again, from the top to the sea: while he turns onto the prow, where he sees it. */
const COMES = [3, 3.6, 4.2, 4.8, 5.4, 6, 6.6];
/** The shaft of the wave's last key, in stations and heights of that scene: [station, metres beside the line, foot, head] of each column. */
const SHAFT = [[92.3, -5, 8, 16.4], [94.6, -4.9, 8, 21], [97, -5, 8, 21.6], [99.4, -4.9, 8, 20.6], [91.4, -7.3, 6, 19], [94, -7.2, 6, 23.4], [96.6, -7.4, 6, 25], [99.2, -7.2, 6, 23.4]];
/** Another lava, that of the ravine: 04-wires lets it run out under the wires, and here it has built itself a spur into the sea. [metres beside the wires, height over the start of that scene, half the width on top] */
const RAVINE = 56.7, SPUR = [[-8, -13.4, 4], [0, -15.5, 4], [12, -17.5, 4.6], [24, -20.2, 5], [32, -22, 4.6], [34, -24, 4]];

export function draw(c, plan) {
  const out = reach(c, body(c, slope(c, plan))), keys = wave(c, plan), fall = down(c, out, [...WAY, [keys.at(keys.gate, 0, keys.lava(keys.gate) - .1)[1], ...FOOT]]);
  // It goes out as he falls past the brink, and all is still. What stands round the keys stays, and runs off into the sea.
  const over = { by: 'runner', zone: hoop(c, scene(plan, '12').from + 236, 40, 44), to: { move: [0, -2, 0] }, seconds: .3, gone: true };
  c.put(...flow('The river of fire', fall, { extra: { cue: over } }));
  banks(fall.slice(BROOK)).put(c, 'Banks of the river');
  for (const [nm, high, R, bulge] of GOBS) { const i = fall.findIndex(p => p[1] < high), a = fall[i - 1], b = fall[i + 1]; c.put(knocks(`Gobs in the ${nm} fall`, frames(fall)[i].at(0, bulge - R), Math.atan2(b[0] - a[0], a[2] - b[2]) / rad(1), R, over)); }
  c.put(drips(c, out, fall.slice(BROOK)));
  again(c, plan, fall); beside(c, keys, out); ravine(c, plan);
  // The two red lamps of the page, and the heat over them. The upper one burns low in the breach: it reddens the rock, and never the deck over which he leaps at the end.
  c.put(halo('Heat in the breach', spot(c, 175.3, 67, 150), 46, 40, { opacity: .55, light: 150, reach: 60, extra: { to: spot(c, 175.3, 70, 144).map(v => Math.round(v)), cue: over } }));
  c.put(halo('Heat over the last fall', spot(c, 159.4, 178, 26), 40, 46, { opacity: .34, light: 90, reach: 46 }));
}
/** The same way once more, piece by piece from the top: each runs down out of the one above it when its second has come. */
function again(c, plan, fall) {
  const { breaks } = scene(plan, '17').module, n = COMES.length, last = fall.length - 1, cut = i => Math.round(i / n * last);
  if (breaks) COMES.forEach((delay, i) => {
    const piece = fall.slice(cut(i), cut(i + 1) + 1), [p, q] = [piece[0], piece.at(-1)], up = [0, 1, 2].map(k => Math.round((p[k] - q[k]) * 10) / 10);
    c.put(...flow(`The river comes back, ${i + 1} of ${n}`, piece, { extra: { cue: breaks(c, { delay, hidden: true, from: { move: up }, seconds: .6, ease: 'linear' }) } }).slice(0, 2));
  });
}
/**
 * The wave, as its own scene tells it, in stations and heights of that scene: `dry`, where its keys leave the dry trench; `fire`, from where to where they stand in lava; `lava(s)`, how
 * high that is there. It is joined by the fall and leaves by a gate in the front bank, `gate` its middle. `at` gives the world point.
 */
function wave(c, plan) {
  const { from, key, module: { FIRE = [64.8, 90], LAVA = s => .14 * s - 2.4 } } = scene(plan, '02'), y0 = c.line.h(from); // (the numbers stand in where a trial course has only the line of that scene)
  return { dry: (c.line.marks[`${key}/kerb`] ?? from + 28.8) - from, fire: FIRE, lava: LAVA, gate: FIRE[0] + 4.2, wide: 8.8, at: (s, u, y) => { const [x, , z] = c.line.world(from + s, u); return [x, y + y0, z]; } };
}
/** What lies beside its keys, and how the lava leaves them: through the gate, over the beach and into the sea. */
function beside(c, keys, out) {
  const { at, dry, fire, gate, wide, lava } = keys, mouth = [[2.6, .1], [6.4, .04], [10, -1.2, 1.2]].map(([u, y, on = 0]) => [...at(gate + on, u, lava(gate) + y), wide]), high = mouth.at(-1)[1];
  const tongue = [...mouth, ...down(c, out, [[high - 2.4, 159.2, 9], [high * .25, 158.8, 11.5], [-.1, 158.6, 16]])];
  c.put(...flow('Tongue of lava into the sea', tongue, { rim: .9 }), delta(tongue.at(-1)));
  banks(tongue.slice(2, -2), .45).put(c, 'Banks of the tongue');
  // Beside the dry keys he may stumble about as he likes, so there the bank carries him; farther on it would be a way past the leaps.
  kerb(keys, 0, dry).put(c, 'Bank of the dry keys', { solid: true, solidSides: true, edgeGrinding: false });
  const rest = kerb(keys, dry, fire[0]); for (const more of [kerb(keys, gate + wide / 2, 101), sills(keys)]) rest.faces.push(...more.faces); rest.put(c, 'Banks of the wave');
  // Columns behind the last key: they make a shaft of the place where it goes up, open to the south, where the lens stands.
  const shaft = new Rock('shaft', stone), [north, south] = [0, 1].map(u => at(97, u, 0)); for (const [s, u, low, high] of SHAFT) { const [x, y, z] = at(s, u, low); shaft.column([x, z], 2.6, y, y + high - low, shade(PAINT.rock, (hash('shaft', s) - .5) * .2), { out: [south[0] - north[0], south[2] - north[2]], turn: 30, tilt: .5 }); }
  shaft.put(c, 'Shaft of the last key', { solid: true, solidSides: true, edgeGrinding: false });
}
function ravine(c, plan) {
  const { from } = scene(plan, '04'), y0 = c.line.h(from), at = (e, u, y) => { const [x, , z] = c.line.world(from + RAVINE + e, u); return [x, y, z]; };
  // [metres to the side, 1 on top, 0 in the sea] from its left foot to its right one; the last two cuts lean out: its nose
  const cut = ([u, h, w], i) => [[-w - 7, 0], [-w - 2.4, .55], [-w, 1], [w, 1], [w + 2.4, .55], [w + 7, 0]].map(([e, up], k) => { const j = hash('spur', i, k) - .5, lean = (1 - up) * (i > 4 ? 4 : 0); return at(e + 1.6 * j, u + lean + (up < 1 ? 2 * j : 0), lerp(-2, y0 + h + (up < 1 ? 0 : .2 * j), up)); });
  const rock = new Rock('spur', (p, n) => mix(stone(p, n), PAINT.glow, .4)), rings = SPUR.map(cut), nose = rings.at(-1);
  for (let i = 1; i < rings.length; i++) for (let k = 1; k < 6; k++) rock.quad(rings[i - 1][k - 1], rings[i - 1][k], rings[i][k], rings[i][k - 1]);
  for (let k = 1; k < 5; k++) rock.tri(nose[0], nose[k], nose[k + 1]);
  rock.put(c, 'Spur under the lava of the ravine');
  const way = [[29.6, -20.9, 6.6], [33.4, -22.1, 6.6], [36, -26, 7], [37.6, -38, 7.4], [39.4, -52.2, 8.4]].map(([u, h, w]) => [...at(1, u, y0 + h), w]);
  c.put(...flow('Lava of the ravine, last fall', way).slice(0, 2), delta(way.at(-1))[0]);
}

/** Gobs of brighter lava on a wheel that turns behind a fall, half a turn to the bar, so that some pass with every knock and none on the rest. `at` is its hub in the rock, `facing` the bearing it looks to. */
function knocks(nm, at, facing, R, cue) {
  const drop = [[-1, 0], [-.72, .62], [-.2, 1], [.35, .8], [1, .22], [1, -.22], [.35, -.8], [-.2, -1], [-.72, -.62]]; // a gob from its head to its tail, and across
  const t = [], rand = rng(23), turn = 2 * Math.PI;
  for (let i = 0; i < 8; i++) if (i % 4 < 3) for (let k = 0; k < 4; k++) {
    const a = -(i / 8 + .012 + k * .016 * rand()) * turn, u = (k - 1.5) * 2.1 + (rand() - .5) * 1.4, long = (.05 + .045 * rand()) * 30 / R, wide = .55 + .7 * rand();
    const P = drop.map(([d, e]) => [u + e * wide, R * Math.cos(a - d * long), R * Math.sin(a - d * long)]); for (let j = 1; j + 1 < P.length; j++) t.push([P[0], P[j], P[j + 1]]);
  }
  return { nm, ...facets(t, { ...shine('#ffc65a'), doubleSided: true, turning: { axis: [1, 0, 0], speed: 56.25 }, cue }, [0, 0, 0]), p: at.map(v => Math.round(v * 10) / 10), yaw: Math.round((180 - facing) * 10) / 10 };
}
/** Where it runs out into the water: a pool with a broken rim of black crust. */
function delta([x, , z]) {
  const shore = range(0, 330, 30).map(a => { const k = 1 + .22 * Math.sin(3.1 * a) + .12 * Math.sin(1.3 * a); return [12 * k * Math.sin(rad(a)), -8 * k * Math.cos(rad(a))]; }), crust = [];
  shore.forEach((p, i) => {
    if (i % 4 === 3) return;
    const q = shore[(i + 1) % shore.length], at = ([a, b], k) => [x + 2 + a * k, .02, z + 3 + b * k], [A, B, C, D] = [at(p, .6 + .2 * hash('crust', i)), at(p, 1.06), at(q, 1.06), at(q, .8)];
    crust.push([A, C, B], [A, D, C]);
  });
  return [pool('Lava in the sea', shore.map(([a, b]) => [x + 2 + a, z + 3 + b]), -.1), { nm: 'Crust on the lava in the sea', ...facets(crust, { color: PAINT.crust, solid: false, castShadow: false }) }];
}
function drips(c, out, bed) {
  const t = [], brim = frames(bed).map((f, i) => { const [, , [u, up], [v, low]] = bank(1, i), on = k => f.at(f.w / 2 + lerp(u, v, k) + .15, lerp(up, low, k) + .15); return [on(0), on(.16 + .26 * hash('brim', i))]; }).filter((_, i) => bed[i][1] < 73.8 && bed[i][1] > 69);
  for (let i = 1; i < brim.length; i++) t.push([brim[i - 1][0], brim[i - 1][1], brim[i][1]], [brim[i - 1][0], brim[i][1], brim[i][0]]);
  for (const [b, long, wide] of DRIPS) {
    const cut = range(68.6, 68.6 - long, 3), P = cut.map((y, i) => { const w = wide * (1 - i / cut.length) ** .7 * .24, r = Math.max(...[-1, 0, 1].map(e => out(b + e * w, y))) + .35; return [spot(c, b + w, r, y), spot(c, b - w, r, y)]; }); // (they run thin; .24 degrees are half a metre here)
    for (let i = 1; i < P.length; i++) t.push([P[i - 1][0], P[i][0], P[i][1]], [P[i - 1][0], P[i][1], P[i - 1][1]]);
  }
  return { nm: 'Drips from the ledge', ...facets(t, { ...shine(PAINT.lava), doubleSided: true }) };
}

/** The way laid on the slope: a point for every five metres of height, just clear of the rock over the whole width of it, and never back under what lies above. */
function down(c, out, way) {
  const list = way.flatMap((p, i) => { const q = way[i + 1]; if (!q || p[3] || q[3]) return [p]; const n = Math.max(1, Math.round((p[0] - q[0]) / 5)); return range(0, n - 1, 1).map(k => p.slice(0, 3).map((v, j) => lerp(v, q[j], k / n))); });
  let last = 0;
  return list.map(([y, b, w, r]) => {
    const wide = w * .2375, rock = () => Math.max(...[y, y + 2.4, y - 2.4].flatMap(h => range(b - wide, b + wide, wide / 3).map(q => out(q, h) + (h - y) * .3))); // (half its width in degrees)
    last = Math.max(last + .25, r ?? rock() + .5); return [...spot(c, b, last, y), w];
  });
}
/** How far out the rock comes at a bearing and a height: the farthest of its faces that a level ray from the middle meets. */
function reach(c, rock) {
  const [mx, mz] = middle(c), page = rock.faces.filter(([p]) => p[2] > mz + 40 && p[0] > -30);
  return (b, y) => {
    const k = Math.sin(rad(b)), q = Math.cos(rad(b)); let far = 0;
    for (const f of page) {
      const [[a0, s0, y0], [a1, s1, y1], [a2, s2, y2]] = f.slice(0, 3).map(([x, h, z]) => [(x - mx) * k - (z - mz) * q, (x - mx) * q + (z - mz) * k, h]); // [along the ray, beside it, height]
      const det = (s1 - s0) * (y2 - y0) - (s2 - s0) * (y1 - y0), u = (-s0 * (y2 - y0) - (s2 - s0) * (y - y0)) / det, v = ((s1 - s0) * (y - y0) + s0 * (y1 - y0)) / det;
      if (u >= -1e-6 && v >= -1e-6 && u + v <= 1.000001) far = Math.max(far, a0 + u * (a1 - a0) + v * (a2 - a0));
    }
    return far;
  };
}
/** At every point of a way down: a place `u` to the right of it and `up` straight off its bed, be that as steep as it may. */
const frames = way => way.map(([x, y, z, w], i) => {
  const a = way[Math.max(0, i - 1)], b = way[Math.min(way.length - 1, i + 1)], d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), t = d.map(v => v / l), k = Math.hypot(t[0], t[2]) || 1;
  const s = [-t[2] / k, 0, t[0] / k], n = [s[1] * t[2] - s[2] * t[1], s[2] * t[0] - s[0] * t[2], s[0] * t[1] - s[1] * t[0]];
  return { w, at: (u, up) => [x + s[0] * u + n[0] * up, y + s[1] * u + n[1] * up, z + s[2] * u + n[2] * up] };
});
/** Lava down a way of [x, y, z, width] points: its sheet, a hotter thread in the middle and a flickering rim on both banks. Every layer lies clear of the one under it, on a fall as on the flat. */
function flow(nm, way, { thread = .28, rim = 1.1, extra = {} } = {}) {
  const F = frames(way), edge = (u, up) => F.map(f => f.at(u(f.w), up)), sheet = (from, to, up, look) => ({ ...strip(edge(from, up), edge(to, up), look), ...extra });
  const foam = { tex: 'custard-foam', color: PAINT.hot, opacity: 1, solid: false }, across = (a, b) => ({ uvs: F.flatMap((_, i) => [i, a, i, b]) });
  return [
    { ...sheet(w => -w / 2, w => w / 2, 0, shine(PAINT.lava)), nm }, { ...sheet(w => -w * thread / 2, w => w * thread / 2, .4, shine(PAINT.hot)), nm: `${nm} · hot` },
    { ...sheet(w => w / 2 - rim, w => w / 2, .55, foam), ...across(1, 0), nm: `${nm} · rim` }, { ...sheet(w => -w / 2, w => -w / 2 + rim, .55, foam), ...across(0, 1), nm: `${nm} · rim` },
  ];
}
/** Lava builds its own banks: a wall of cooled crust on both sides (-1 its left, 1 its right), its foot deep in the slope. A bank at point i of a way, [metres from the edge of the lava, metres over it]: */
const bank = (e, i) => { const j = hash('bank', e, i); return [[-.2, -.6], [.5 + .6 * j, 1.1 + 1.1 * j], [2.4 + 1.2 * j, .7 + j], [6.5, -5.5]]; };
function banks(way, high = 1) {
  const rock = new Rock('banks', () => PAINT.glow), F = frames(way), paint = [PAINT.throat, mix(PAINT.crust, PAINT.glow, .55), mix(PAINT.rock, PAINT.glow, .35)]; // (the side to the fire, the crest, the skirt)
  for (const e of [-1, 1]) {
    const cut = F.map((f, i) => bank(e, i).map(([u, up], k) => k === 3 && i > F.length - 3 ? [3.4, -3] : [u, k === 1 || k === 2 ? up * high : up]).map(([u, up]) => f.at(e * (f.w / 2 + u), up)));
    for (let i = 1; i < F.length; i++) for (let k = 1; k < 4; k++) { const q = [cut[i - 1][k - 1], cut[i - 1][k], cut[i][k], cut[i][k - 1]]; rock.quad(...(e > 0 ? q : q.reverse()), paint[k - 1]); }
  }
  return rock;
}
/** Rock in front of the keys, from one of their stations to another: a low bank, so that even the deepest key is seen over it. Behind the last lava it rises to the far bank. */
function kerb({ at, dry, fire, lava }, a, b) {
  const rock = new Rock('kerbs', () => PAINT.rockLow), top = s => s < dry ? lava(0) + .4 : s < fire[0] ? lava(s) - .1 : lava(Math.min(s, fire[1])) + lerp(.15, 1.9, clamp((s - fire[1]) / 3.6, 0, 1));
  const cut = range(a, b, 3.6).map(s => { const j = hash('kerb', Math.round(s)), h = top(Math.min(s, b - .01)) + .25 * j; return [[5, h - .9], [5.05, h], [6.8 + .8 * j, h - .1], [9.6, h - 6]].map(([u, y]) => at(s, u, y)); });
  for (let i = 1; i < cut.length; i++) for (let k = 1; k < 4; k++) rock.quad(cut[i - 1][k], cut[i][k], cut[i][k - 1], cut[i - 1][k - 1], k === 2 ? shade(PAINT.rockLow, .12) : undefined);
  return rock;
}
/** On both sides of the keys, what holds the lava back where the dry ones end. */
function sills({ at, fire: [first], lava }) {
  const rock = new Rock('kerbs', () => PAINT.rockLow), cut = [[-3.2, 3.1, -1.4], [-3.2, 7, -1.4], [-2, 7, .45], [-2, 3.1, .45], [.2, 3.1, .45], [.2, 7, .45]];
  for (const e of [-1, 1]) for (const f of [[0, 1, 2, 3], [3, 2, 5, 4]]) rock.quad(...(e > 0 ? f : [...f].reverse()).map(i => { const [s, u, h] = cut[i]; return at(first + s, e * u, lava(first) + h); }));
  return rock;
}
