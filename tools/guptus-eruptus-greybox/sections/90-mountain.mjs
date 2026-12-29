// The body of the island. It is laid round the crater's middle, bearing by bearing, and it follows the course's own line: under every stretch of the lap runs a
// shelf, and from its inner edge the scarp stands up. Four faces: the page in the south, the hollow flank in the east, the organ in the north, the cliff in the west.
// What the scenes bring themselves is only met here: their columns some ten metres over a road and twenty under it, the gates of the flight, the wall behind his steps in the crater.
import { clamp, hash, lerp, mix, range, shade } from '../kit.mjs';
import { PAINT } from '../look.mjs';
import * as lake from './crater.mjs';
import { Rock, between, middle, polar, scene, spot, stone, upward } from './mountain.mjs';
export const title = 'The mountain';
export function lay() { }

const WALL = 60; // metres from the crater's middle to its wall
/**
 * The shelf that the lap lies on, edge by edge: [section, station, inner edge u, its height over the line, outer edge u, its height]. The scenes bring the rock that he runs
 * past: columns some ten metres up and twenty down. So the shelf keeps behind their cliffs on his left and under their skirts on his right, and only the opening has none.
 */
const SHELF = [
  ['02', 0, -6, -3.4, 7, -4], ['02', 26, -6, -4.6, 7, -5], ['02', 34, -6.6, -4, 7, -5], ['02', 92, -6.6, -4, 7, -5], ['02', 100.6, -6.6, -12, 7, -13], ['03', 3, -8.8, -2, 5.2, -15], ['03', 56, -8.8, -2, 5.2, -15.5], ['03', 64, -8.8, -2, 11.8, -18], ['03', 90, -8.8, -2, 11.8, -22], ['03', 118, -8.8, -2, 11.8, -22],
  ['03', 135, -8.8, -2, 11.8, -16], ['03', 150, -8.8, -2, 5, -15.5], ['03', 194, -8.8, -2, 5, -15.5],
  ['04', 0, -15.8, -2, 4, -15], ['04', 10, -18.2, -2, -8, -15], ['04', 106, -18.2, -2, -8, -15], ['04', 117, -15.2, -2, 4.6, -9], ['04', 128, -9, -4, 7, -9], ['04', 140, -9.6, -6, 7, -9],
  ['05', 3, -9.6, -7.6, 9.6, -7.8], ['05', 41, -9.6, -7.6, 9.6, -7.8], ['05', 46, -12, -7.6, 12, -7.8], ['05', 54, -12, -7.6, 12, -7.8], ['05', 59, -10.6, -7.6, 10.6, -7.8], ['05', 104, -10.6, -7.6, 10.6, -7.8], ['05', 122, -10, -7.6, 9.6, -7.8],
  ['06', 11, -9, -13.2, 9, -13.4], ['06', 18, -6.4, -1.3, 6, -1.4], ['06', 46, -6.4, -1.3, 6, -1.4], ['06', 53, -4.4, -1, -3.6, -22], ['06', 178, -4.4, -1, -3.6, -22],
  ['07', 4, -7, -3, 4.2, -18.5], ['07', 42, -7, -3, 4.2, -18.5], ['07', 49, -4.4, -12, -3, -20], ['07', 103, -4.6, -12, -3, -20], ['07', 110, -5, -12, 2.6, -17], ['07', 111.6, -9, -12, 2.6, -17], ['08', 0, -9, -12, -4, -20], ['08', 13.4, -9.2, -24, -4, -30], ['08', 14.8, -12.4, -24, 1.8, -32], ['08', 29.6, -12.4, -24, 1.8, -32],
];
/** What is not road, as [metres from the middle, height] at one bearing after another: the sea floor, the shore, then row by row up to just under the rim. */
const LOWER = [ // the road is the lower ledge: rows a b, then e f g h i j above it
  [-25, [109, -8], [100, 0], [72.7, 60], [74.5, 66], [77, 73], [77, 101], [76, 118], [75, 135]],
  [-12, [101, -8], [92, 0], [64, 68], [72, 69.5], [78.5, 73], [76.5, 101], [75.6, 122], [74.6, 142]],
  [0, [97, -8], [88, 0], [60, 68], [69, 69.5], [77.5, 73], [76, 101], [75.4, 125], [74.4, 145]],
  [15, [97, -8], [87, 0], [62.6, 71], [69.5, 78], [75, 90], [75.4, 112], [75, 132], [74.2, 147]],
  [30, [100, -8], [90, 0], [64.5, 69], [70, 84], [74.6, 98], [75, 116], [74.6, 134], [74, 148]],
  [45, [108, -8], [97, 0], [69, 70], [72.5, 86], [75, 99], [75, 116], [74.6, 135], [74, 149]],
  [60, [114, -8], [103, 0], [77, 70], [77, 86], [77, 98], [76.5, 116], [75, 136], [74, 151]],
  [75, [128, -8], [114, 0], [85, 70], [84, 83], [82.6, 94], [79.6, 114], [76.4, 136], [74.2, 151]],
  [90, [158, -8], [146, 0], [98.5, 66], [97, 77], [94.5, 87], [87.5, 112], [80, 136], [75, 151]],
  [100, [167, -8], [154, 0], [107.5, 60], [105, 72], [102, 84], [93, 111], [82.5, 136], [76, 151]],
  [110, [179, -8], [166, 0], [119, 54], [114, 66], [108, 82], [97, 110], [85, 136], [78, 151]],
  [120, [194, -8], [180, 0], [137, 50], [126, 63], [112.5, 82], [101, 108], [88, 135], [83, 151]],
  [130, [212, -8], [198, 0], [163, 45], [132, 63], [113.5, 81], [103, 106], [92, 133], [87.4, 151]],
  [140, [233, -8], [220, 0], [190, 45], [133, 66], [113, 80], [103, 105], [93, 132], [88, 150]],
  [150, [231, -8], [218, 0], [181, 44], [126, 68], [110, 77], [100, 103], [90, 131], [84.6, 149]],
  [156, [222, -8], [209, 0], [172, 40], [126, 66.6], [106, 71], [97, 101], [87, 130], [81, 148]],
  [161, [214, -8], [201, 0], [166, 37], [127, 66.8], [104, 70.4], [95, 100], [86, 129], [79, 148]],
  [166, [208, -8], [195, 0], [162, 35], [126, 67.6], [102, 70.6], [94, 99], [85, 128], [78, 147]],
  [171, [203, -8], [191, 0], [159.5, 33], [119, 68.4], [101, 70.8], [92.5, 98], [84, 127], [77, 146]],
  [176, [199, -8], [188, 0], [158, 30], [115, 68.6], [100.5, 71], [92.5, 98], [84, 127], [77, 146]],
  [181, [197, -8], [186, 0], [157, 28], [112, 64], [101, 70], [93, 98], [84, 127], [77, 146]],
  [187, [196, -8], [185, 0], [156, 25], [112, 62], [101, 70], [95, 102], [86, 127], [78, 147]],
];
const UPPER = [ // the road is the upper ledge: rows a b c d e, then h i j above it
  [187, [196, -8], [185, 0], [178, .5], [164, .8], [156, 25], [95, 102], [86, 127], [78, 147]],
  [193, [193, -8], [183, 0], [175, .8], [161.5, 1.2], [152, 24], [96, 103], [88, 127], [80, 147.5]],
  [199, [190, -8], [180, 0], [172, 3], [159, 5], [149, 26], [99, 101], [91, 125], [84, 147.5]],
  [205, [188, -8], [178, 0], [170, 5], [158, 7], [146, 28], [102, 98], [95, 122], [89, 147]],
  [215, [190, -8], [180, 0], [170, 8], [158, 11], [145, 32], [121, 92], [107, 119], [97, 146]],
  [225, [202, -8], [191, 0], [180, 9], [170, 13], [160, 32], [142, 89], [123, 117], [106, 146]],
  [235, [215, -8], [204, 0], [193, 8], [187, 14], [181, 36], [163, 80], [128, 115], [103, 147]],
  [245, [217, -8], [206, 0], [196, 8], [190, 13], [183, 24], [161, 82], [125, 116], [98, 146]],
  [255, [210, -8], [199, 0], [189, 7], [182, 11], [172, 23], [156, 85], [117, 118], [90, 146]],
  [265, [203, -8], [193, 0], [184, 7], [177, 11], [167, 23], [152, 86], [113, 118], [86, 145]],
  [275, [201, -8], [191, 0], [182, 7], [175, 11], [166, 23], [151, 85], [112, 118], [85, 145]],
  [283, [203, -8], [193, 0], [184, 7], [177, 11], [168, 24], [152, 82], [113, 117], [85, 145]],
  [287, [205, -8], [196, 0], [187, 8], [182, 15], [176, 34], [134, 64], [104, 108], [83, 143]],
  [292, [206, -8], [197, 0], [190, 10], [185, 21], [179, 42], [126, 63], [100, 104], [82, 141]],
  [297, [196, -8], [187, 0], [181, 12], [176, 22], [170, 42], [112, 64], [93, 104], [80, 140]],
  [303, [174, -8], [165, 0], [158, 12], [152, 24], [147, 38], [104, 70], [89, 105], [78.6, 139]],
  [310, [148, -8], [138, 0], [131, 12], [124, 24], [117, 38], [94, 72], [85, 104], [77.4, 137]],
  [325, [117, -8], [108, 0], [104, 12], [100.5, 24], [97, 37], [79, 73], [78.4, 102], [75.6, 136]],
  [335, [109, -8], [100, 0], [97, 12], [94, 24], [91, 37], [77, 73], [77, 101], [75, 135]],
];
const ROAD = 187; // at this bearing the lap has gone once round: south-east of it the road is the lower ledge, south-west of it the upper one
/** Ridges that run down from the rim; between them the rain has cut gullies. How deep it cut in each row of a table above, in metres. */
const RIDGES = [66, 79, 91, 103, 117, 130, 144, 155, 167, 187, 199, 211, 224, 236, 249, 261, 273, 285, 301], DEEP = { low: [6, 5, 4, 7, 5, 6, 6, 3], up: [6, 5, 5, 4, 7, 4, 8, 4] };
const BREACH = [166.2, 184.3, 139.4]; // the notch by which the river leaves the crater: from bearing to bearing, and the height of its floor
/**
 * Where he can step off a road onto rock. What looks like ground there has to be ground: it carries him, and where the last entry says so it stops him too. All the rest of the
 * mountain is only a picture. [name, section, from, to, metres to the left of the line, to the right, does it stop him?]
 */
const FIRM = [
  ['Rock by the beach', '01', 68, 118.4, 28, 20, true], ['Rock inside the shoulder', '06', 6, 60, 18, 0, true],
  ['Rock over the flue', '16', 0, 28, 14, 6, false], ['Rock inside the brim', '16', 284, 400, 0, 16, false], ['Rock round the last deck', '17', 20, 82, 12, 14, false],
];

/** The slope as it is drawn: every bearing with its row of [bearing, metres from the middle, height] points. */
export function slope(c, plan) { const shelf = lap(c, plan), rim = brink(c, plan); return bearings().map(b => profile(b, shelf, rim)); }
/** The same as faces of rock, from the sea floor to the brink. */
export function body(c, rows) {
  const rock = new Rock('body', stone), at = ([b, r, y]) => spot(c, b, r, y);
  for (let i = 1; i < rows.length; i++) { const deep = (gully(rows[i][0][0]) + gully(rows[i - 1][0][0])) / 2; // (the ridges catch the moon, the gullies lie in the dark)
    for (let k = 1; k < rows[i].length; k++) rock.quad(at(rows[i][k - 1]), at(rows[i - 1][k - 1]), at(rows[i - 1][k]), at(rows[i][k]), undefined, .07 - .2 * deep); }
  return rock;
}
export function draw(c, plan) {
  const rows = slope(c, plan), slopes = body(c, rows), inside = crater(c, rows), bow = prow(c, plan);
  firm(c, plan, [slopes, inside, bow]); slopes.put(c, 'The mountain'); inside.put(c, 'Wall of the crater'); bow.put(c, 'The prow');
  // In front of the wall, where he only looks at it, stand the same columns as behind his own steps; and a few under the flue.
  const at = b => { const [x, , z] = spot(c, b, 58.4, 0); return [x, z]; }, foot = [[-51.4, 35.5], [-41.8, 35.5], [-41.8, 47]];
  for (const [nm, places, high] of [['Columns round the lake', range(218, 184.6, 5.6).map(at), t => 20.4 - 3 * t], ['Columns round the lake', range(165.8, 62, 5.8).map(at), () => 21], ['Foot of the flue', foot, () => 10.4]]) lake.columns?.(c, nm, places, high);
  organ(c, brink(c, plan)).put(c, 'The organ');
}

/** Takes the faces of those places out of the rock and lays them in as ground: every face of which some part lies in reach and less than seven metres over or under the road. */
function firm(c, plan, rocks) {
  const grid = range(0, 8, 1).flatMap(i => range(0, 8 - i, 1).map(j => [i / 8, j / 8]));
  for (const [nm, k, a, b, left, right, stops] of FIRM) {
    const { from } = scene(plan, k), way = range(a, b, 2).map(s => [0, 1].map(u => c.line.world(from + s, u))), part = new Rock(nm);
    const reached = (x, y, z) => { const off = ([[u, , v]]) => Math.hypot(x - u, z - v), [o, one] = way.reduce((m, w) => off(w) < off(m) ? w : m), side = (x - o[0]) * (one[0] - o[0]) + (z - o[2]) * (one[2] - o[2]); return off([o]) < (side < 0 ? left : right) && Math.abs(y - o[1]) < 7; };
    const near = ([p, q, r]) => (stops || upward(p, q, r) > .8) && grid.some(([i, j]) => reached(...[0, 1, 2].map(n => p[n] + (q[n] - p[n]) * i + (r[n] - p[n]) * j)));
    for (const rock of rocks) { part.faces.push(...rock.faces.filter(near)); rock.faces = rock.faces.filter(f => !near(f)); }
    part.put(c, nm, { solid: true, solidSides: true, edgeGrinding: false });
  }
}

/** Both edges of the shelf as functions of the bearing, for the lap's first half (the lower ledge) and its second (the upper one). */
function lap(c, plan) {
  const knots = SHELF.map(([k, s, ...rest]) => [scene(plan, k).from + s, ...rest]), edges = [[], []];
  let near = 182; edges[0].push([ROAD, 163, 1.4]); edges[1].push([ROAD, 178, .9]); // (the beach)
  for (const s of range(knots[0][0], knots.at(-1)[0], 2)) { const [ui, hi, uo, ho] = between(knots, s); [[ui, hi], [uo, ho]].forEach(([u, h], i) => { const [x, y, z] = c.line.world(s, u), [b, r] = polar(c, x, z, near); edges[i].push([b, r, y + h]); if (i) near = b; }); }
  const rising = edges.map(e => { const out = []; for (const p of [...e].reverse()) if (!out.length || p[0] > out.at(-1)[0] + .01) out.push(p); return out; });
  return b => rising.map(e => between(e, b));
}
/**
 * The brink at a bearing, [metres from the middle, height]: a metre under the ring road and out to its outer edge, the same under the deck beyond the breach. In the north
 * the rim is broken off between the first and the last leap of the brim, so that the lake can stand round the great stones; in the south the breach is cut down to its floor.
 */
function brink(c, plan) {
  const ring = scene(plan, '16'), deck = scene(plan, '17'), { LEAPS = [124], LAST = 280 } = ring.module, edge = (from, a, b, u) => range(a, b, 3).map(s => { const [x, y, z] = c.line.world(from + s, u), kick = from === ring.from && s > 385 ? c.line.world(from + 385.2, u)[1] : y; return [...polar(c, x, z), Math.min(y, kick) - 1.05]; }); // (it does not climb with the kicker: beside that he walks to the crest of the dam)
  const T = [...edge(ring.from, 12, 401, -5.7), ...edge(deck.from, 23, 46, -8.4)].map(([b, r, y]) => [turn(b), r, y]).sort((p, q) => p[0] - q[0]), table = [[T.at(-1)[0] - 360, ...T.at(-1).slice(1)], ...T, [T[0][0] + 360, ...T[0].slice(1)]];
  const north = s => { const [x, , z] = c.line.world(ring.from + s); return polar(c, x, z, 360)[0]; }, broken = [north(LEAPS[0]) - .6, north(LAST) + .6];
  return b => { const t = turn(b), [r, y] = between(table, t), n = t < 180 ? t + 360 : t, gap = Math.min(n - broken[0], broken[1] - n), cut = Math.min(t - BREACH[0], BREACH[1] - t);
    return cut > 0 ? [r - .6 * clamp(cut / 2, 0, 1), lerp(y, BREACH[2], clamp(cut / 2.6, 0, 1))] : gap > 0 ? [r + rough(b, 'broken', .9), Math.min(y, 152.4 + rough(b, 'crest', .9))] : [r + rough(b, 'rim', .3), y]; };
}
/** Every two and a half degrees, and at the lips of the breach. */
function bearings() { return [...new Set([...range(-25, 335, 2.5), 163.6, 166, 168.8, 181.7, 184.5, 187.4])].sort((a, b) => a - b); }

const turn = b => ((b % 360) + 360) % 360, rough = (b, k, by) => (hash('rough', Math.round(turn(b) * 10), k) - .5) * 2 * by;
/** How deep the rain has cut at that bearing: 0 on a ridge, 1 in the middle of a wide gully. */
const gully = b => { const i = RIDGES.findIndex(r => r > turn(b)); if (i < 1) return 0; const [p, q] = [RIDGES[i - 1], RIDGES[i]], t = (turn(b) - p) / (q - p); return (1 - Math.abs(2 * t - 1)) * clamp((q - p) / 13, .5, 1.5); };
/** One bearing from the sea floor to the brink, as [bearing, metres from the middle, height] points. */
function profile(b, shelf, rim) {
  const low = b < ROAD, [outer, inner] = shelf(low ? b : b - 360).reverse(), deep = DEEP[low ? 'low' : 'up'], T = between(low ? LOWER : UPPER, b).map(([r, y], k) => { const calm = low ? b > 153 && b < 183 && k > 1 && k < 5 : b < 197 && (k === 2 || k === 3); return [r - (calm ? 0 : deep[k] * gully(b)) + rough(b, k, k < 2 ? 1.5 : .9), y + (k > 1 ? rough(b, k + 20, calm ? low ? .5 : 0 : 1.8) : 0)]; });
  const top = rim(b), rows = [...(low ? [T[0], T[1], outer, inner, ...T.slice(2)] : [...T.slice(0, 5), outer, inner, ...T.slice(5)]), top];
  if (top[1] < 145) { rows[rows.length - 2] = [77.6, 132]; rows[rows.length - 3] = [84.2, 119]; } // (under the breach)
  return rows.map(([r, y]) => [b, r, y]);
}

/** The inside: from the brink over the rim and down behind the lake, drawn out in the south-west where the ledge and the flue stand. */
function crater(c, rows) {
  const [mx, mz] = middle(c), wall = b => { const a = turn(b) * Math.PI / 180, x = Math.sin(a), z = -Math.cos(a); let r = WALL; if (x < 0) { const west = (-54.6 - mx) / x, south = z > 0 ? (46 - mz) / z : 1e9; if (mz + z * west > -4 && west < 95 || south < west) r = Math.max(r, Math.min(west, south)); } return r; };
  const heat = ([x, y, z], n) => { const t = clamp((y - 124) / 32, 0, 1); return n[1] > .5 ? mix(PAINT.rock, PAINT.rockHigh, .5) : mix(mix(PAINT.rockLow, PAINT.glow, .3), PAINT.rock, clamp(t * 2, 0, 1)); }, rock = new Rock('crater', heat);
  const inner = rows.map(R => { const [b, r, y] = R.at(-1), w = wall(b), k = (hash('column', Math.round(turn(b) / 2.5)) - .5) * 1.4; return [[b, r, y], [b, w + k, y], [b, w + k * .6, 141], [b, w - .6 + k, 118]]; });
  for (let i = 1; i < inner.length; i++) for (let k = 1; k < 4; k++) rock.quad(...[inner[i][k - 1], inner[i - 1][k - 1], inner[i - 1][k], inner[i][k]].map(([b, r, y]) => spot(c, b, r, y)));
  return rock;
}

/** Pipes under and behind the pillar of the crystal: [x, z, foot, head]. */
const PILLAR = [[88.8, -39.2, 64.5, 73], [92.3, -36.4, 67, 73], [90.4, -32.2, 65.4, 73], [85.8, -32.6, 63.2, 73], [85, -37.2, 66, 73], [82.2, -33.8, 69, 133], [79.6, -29.4, 73, 126], [79.2, -37.6, 71, 138], [76.6, -33, 66, 141]];
/** The north wall: pipes of basalt in two rows, in groups that rise to the middle and fall again. Over the road round the ravine and over the forecourt their feet have broken off; over the tube they end in its ridge. */
function organ(c, rim) {
  const rock = new Rock('organ', stone), wide = 5.4, group = 7;
  for (const [row, r, lift] of [[0, 78.4, 0], [1, 75.4, 15]]) range(-60, 62, 4).forEach((b0, i) => {
    const b = b0 + row * 2, k = Math.abs((i + 3 * row) % group - 3) / 3, q = hash('pipe', row, i), high = Math.min(rim(b)[1] - 2.5, 104 + lift + 27 * (1 - k) + 7 * hash('group', row, Math.floor((i + 3 * row) / group)) + 3 * q), low = b < -22 ? 66 : 76 + 7 * hash('foot', row, i), p = spot(c, b, r + .7 * q, 0), out = spot(c, b, 1, 0), [mx, mz] = middle(c);
    rock.column([p[0], p[2]], wide, low, high, shade(row ? PAINT.rockHigh : '#585e92', (q - .5) * .16), { out: [out[0] - mx, out[2] - mz], turn: b + 30, foot: b >= -22, tilt: (hash('head', row, i) - .5) * 1.2 });
  });
  // The crystal's pillar (16-brim draws it, from a height of 70 metres up) stands out over the road round the ravine: here its foot is broken off as well, and a few pipes tie it to the wall.
  PILLAR.forEach(([x, z, low, high], i) => rock.column([x, z], 5.2, low, high, shade(PAINT.rockHigh, (hash('stack', i) - .5) * .16), { turn: 10 + 25 * i, foot: true, tilt: .8 }));
  return rock;
}
/**
 * The rock under the deck that runs out over the page: a bow, its keel drawn back to the slope. [metres along the last scene, its left and its right edge, how deep the keel lies].
 * On the right it reaches farther than the deck, for there stand the broken teeth; and it runs out a little in front of the deck, under the last lamp.
 */
const PROW = [[47, -8, 11, 48], [54, -7, 10.4, 42], [60, -6.3, 9.6, 33], [66, -5.9, 8.8, 24], [71, -5, 6.2, 18], [75, -3.9, 4.2, 13.5], [78.8, -2.7, 2.7, 10.5], [81.8, -2, 2, 8.5], [84, -.3, .3, 5]];
function prow(c, plan) {
  const { from } = scene(plan, '17'), rock = new Rock('prow', stone), end = 78.7, heading = c.line.plan.at(from + end).h * Math.PI / 180;
  const rib = [[-1, 0], [-.94, -.16], [-.7, -.5], [-.12, -1], [.12, -1], [.7, -.5], [.94, -.16], [1, 0]]; // from its left edge over the keel to its right one
  const rings = PROW.map(([s, left, right, deep]) => rib.map(([u, v], k) => {
    const j = k % 7 ? hash('prow', s, k) - .5 : 0, on = Math.max(0, s - end), [x, y, z] = c.line.world(from + Math.min(s, end), lerp(left, right, (u + 1) / 2) + j * 1.3); return [x + Math.sin(heading) * on, y - 1.05 + v * deep + j * 1.8, z - Math.cos(heading) * on];
  }));
  for (let i = 1; i < rings.length; i++) { for (let k = 1; k < 8; k++) rock.quad(rings[i][k - 1], rings[i][k], rings[i - 1][k], rings[i - 1][k - 1]); rock.quad(rings[i][7], rings[i][0], rings[i - 1][0], rings[i - 1][7]); }
  const tip = rings.at(-1); for (let k = 1; k < 7; k++) rock.tri(tip[0], tip[k + 1], tip[k]); return rock;
}
