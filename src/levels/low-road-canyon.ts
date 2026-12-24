import type { CustomComponent, CustomLevelData } from '../level';
import { DownhillCourse, clamp, mix, readTable, smooth, type Point3, type RoadPiece, type SoftTable } from '../downhill/course';
import type { RoadMeeting } from '../downhill/traffic';
import { lazySourceField } from './lazy-source';
import { ROAD_HALF, RoadKit, WIDER, blend, dice, grit, noise, rough, round, shade, tint, type Grain, type RoadLand, type Tint } from './low-road-kit';
import { RoadScenery } from './low-road-scenery';
import { arch, cliff, guard, rock, rubble, type Block, type Place } from './low-road-canyon-rock';
import { hem, wear } from './low-road-canyon-wear';
import { desertPlantSize, type DesertPlantKind } from '../desertPlants';

/** LOW ROAD: CANYON. An experiment, and not a level to ship: the bends and grades of its road are those of the canyon
 * road in another maker's game, Low Sun, read off the drawing of it on that game's start screen (a slanted view, from
 * which both the plan and the falls can be worked out to within a metre). Nothing else of that road was at hand, so the
 * rock, the river and everything that stands beside it are ours. Before anything like this goes into the game its
 * roads must be drawn from scratch. See docs/LOW_ROAD.md.
 *
 * 1.4 km, 235 m down: along an open rim, through three hairpins cut into the face, then down a gorge that closes in. */

const HALF = ROAD_HALF, EDGE = HALF + .35;
const PIECES: RoadPiece[] = [
  [36.5, 0, .13], [57, 0, .195], [60, 0, .195], [21.5, 1 / 81, .19], [48.5, 1 / 81, .175], [19, 0, .2], [40, 0, .217],
  [22.5, -1 / 45, .145], [35.5, -1 / 45, .155], [22, 0, .195], [18, 0, .2],
  [23.5, 1 / 32, .045], [68.5, 1 / 32, .045], [16.5, 0, .215], [53.5, 0, .215], [15, 0, .22],
  [18.5, -1 / 30, .05], [67.5, -1 / 30, .04], [17.5, 0, .22], [92.5, 0, .215],
  [20, 1 / 34, .05], [69, 1 / 34, .05], [17.5, 0, .21], [39, 0, .205],
  [16, -1 / 70, .175], [41, -1 / 70, .17], [22.5, 0, .18], [9, 0, .16], [20.5, 1 / 79, .175], [38.5, 1 / 79, .17], [25.5, 0, .215], [109.5, 0, .215],
  [19, -1 / 96, .175], [59.5, -1 / 96, .175], [14, 0, .207], [29.5, 0, .2], [15, 1 / 74, .165], [45.5, 1 / 74, .175], [21, 0, .2], [52, 0, .2],
  [23, 0, .115], [80, 0, .1],
];
/** Turned so that the gorge and the last straight run at the painted sun, thirty degrees right of -Z. */
export const CANYON_ROAD = new DownhillCourse(PIECES, { at: [0, 240, 0], heading: -88.44 * Math.PI / 180 });
export const CANYON_FINISH = 1440;

/** The road comes back beside itself at three hairpins. Each leg says how the ground beside it lies, and between two legs the nearer says more. */
const LEGS = [0, 432, 600, 798, CANYON_ROAD.length] as const;

/** What stands or falls beside the road, to its left and to its right: how high a bank is cut above it, how deep the
 * ground breaks off below it, and how the land lies in the distance, in metres above the road. */
interface Side { bank: SoftTable; drop: SoftTable; far: SoftTable; foot: SoftTable }
const LEFT: Side = {
  bank: [[0, 3], [90, 5], [230, 7], [330, 10], [400, 15], [446, 15], [478, 0], [655, 0], [700, 7], [745, 9], [772, 0], [1540, 0]],
  drop: [[0, 0], [470, 0], [500, 6], [548, 5], [575, 1], [640, 0], [768, 0], [800, 11], [900, 13], [1400, 14], [1480, 9], [1540, 7]],
  far: [[0, 12], [250, 24], [430, 30], [480, 4], [560, 0], [660, 10], [760, 22], [800, -13], [1540, -14]],
  foot: [[0, 3.4], [330, 3], [380, 5], [446, 5], [700, 3], [1540, 4]],
};
const RIGHT: Side = {
  bank: [[0, 0], [492, 0], [524, 5], [548, 3], [570, 0], [858, 0], [884, 7], [905, 5], [930, 0], [1540, 0]],
  drop: [[0, 34], [150, 32], [215, 20], [262, 11], [345, 8], [385, 2], [470, 0], [574, 0], [600, 14], [660, 13], [740, 9], [776, 2], [830, 0], [1540, 0]],
  far: [[0, -84], [200, -84], [300, -40], [380, -6], [500, 8], [560, 2], [610, -30], [740, -22], [800, 0], [880, 14], [960, 2], [1100, -3], [1400, -5], [1540, -8]],
  foot: [[0, 3.6], [190, 2.6], [600, 2.4], [1540, 3.2]],
};

/** The cliffs the road is cut into: from where to where, on which side, how far off its edge they stand, how high they
 * are along the way and how deep. */
interface Cut { from: number; to: number; side: -1 | 1; foot: number; high: SoftTable; deep: number; seed: number; name: string }
const CUTS: readonly Cut[] = [
  { from: 58, to: 98, side: -1, foot: 4.6, high: [[58, 2.5], [72, 5.5], [88, 6.5], [98, 3.5]], deep: 6, seed: 13, name: 'Ledges above the rim' },
  { from: 128, to: 186, side: -1, foot: 4.2, high: [[128, 3], [146, 7], [170, 8], [186, 4]], deep: 7, seed: 17, name: 'Ledges above the rim' },
  { from: 246, to: 374, side: -1, foot: 3.1, high: [[246, 4], [262, 9], [330, 12], [374, 15]], deep: 8, seed: 3, name: 'Cut above the road' },
  { from: 374, to: 466, side: -1, foot: 5.4, high: [[374, 15], [410, 21], [446, 18], [466, 9]], deep: 10, seed: 5, name: 'Wall round the first hairpin' },
  { from: 508, to: 550, side: 1, foot: 2.9, high: [[508, 4], [524, 9], [550, 5]], deep: 7, seed: 7, name: 'Cut above the second leg' },
  { from: 676, to: 770, side: -1, foot: 3, high: [[676, 3], [706, 9], [744, 12], [770, 6]], deep: 8, seed: 9, name: 'Cut above the third leg' },
  { from: 862, to: 900, side: 1, foot: 3, high: [[862, 5], [880, 12], [900, 18]], deep: 9, seed: 11, name: 'Cut above the fourth leg' },
];
/** How far off the edge the ground starts to climb or to fall, metre by metre. Where a cliff stands that is behind its
 * face: any nearer, and the sand would swallow every bed that is worn back. */
const FEET = ([[LEFT, -1], [RIGHT, 1]] as const).map(([side, way]) => Float32Array.from({ length: Math.ceil(CANYON_ROAD.length) + 1 }, (_, s) =>
  CUTS.reduce((foot, c) => c.side === way ? Math.max(foot, mix(foot, c.foot + 1.7, smooth(c.from - 5, c.from + 1, s) * smooth(c.to + 5, c.to - 1, s))) : foot, readTable(side.foot, s))));

/** Rock laid down in beds: a slope across them breaks into steps, all of them level. */
const BED = 8.5;
const bedded = (y: number, x: number, z: number, much: number): number => {
  const at = (y + 2.4 * noise(x * .006, z * .006)) / BED * Math.PI * 2;
  return y - Math.sin(at) * BED / (Math.PI * 2) * .82 * much;
};

/** The ground beside one leg, metres above the road there. */
function section(s: number, u: number): number {
  const d = Math.abs(u) - EDGE, side = u < 0 ? LEFT : RIGHT;
  const bank = readTable(side.bank, s), drop = readTable(side.drop, s), far = readTable(side.far, s), foot = FEET[u < 0 ? 0 : 1][Math.round(clamp(s, 0, CANYON_ROAD.length))];
  const n = rough(s * .045 + (u < 0 ? 60 : 0), u * .06, 4), r = rough(s * .3 + 9, u * .33 + (u < 0 ? 20 : 0), 3);
  let y = -.1 - .02 * smooth(0, 1.4, d) + .16 * Math.exp(-(((d - 1.3) / .45) ** 2)) * smooth(2, 7, drop);
  y += (.1 * Math.max(0, d - foot + 2) + bank * smooth(foot, foot + 2.2 + bank * .36, d)) * smooth(0, 3, bank);
  y -= drop * smooth(foot - .8, foot + 1.5 + drop * .62, d) * (1 + .18 * n);
  y += (far - bank + drop) * smooth(14, 120, d);
  return y + r * .4 * smooth(1.2, 4, d) + n * (1.5 * smooth(3, 14, d) + 5 * smooth(20, 90, d));
}

const STEP = 3;
const STATIONS = Array.from({ length: Math.floor(CANYON_ROAD.length / STEP) + 1 }, (_, i) => {
  const p = CANYON_ROAD.at(i * STEP);
  return { s: i * STEP, x: p.x, y: p.y, z: p.z, sin: Math.sin(p.heading), cos: Math.cos(p.heading), leg: LEGS.findIndex((from, k) => i * STEP >= from && i * STEP < (LEGS[k + 1] ?? Infinity)) };
});
/** Metres from each part of the road to the nearest other leg. */
const APART = STATIONS.map(a => STATIONS.reduce((least, b) => Math.abs(a.s - b.s) < 100 || a.leg === b.leg ? least : Math.min(least, Math.hypot(a.x - b.x, a.z - b.z)), Infinity));

/** The height of the land anywhere. */
export function canyonLand(x: number, z: number, own?: { s: number; u: number }): number {
  let sum = 0, weight = 0;
  for (let leg = 0; leg < LEGS.length - 1; leg++) {
    let best = Infinity, at = STATIONS[0];
    for (let i = Math.ceil(LEGS[leg] / STEP), end = LEGS[leg + 1] / STEP; i < end && i < STATIONS.length; i++) {
      const p = STATIONS[i], d = (p.x - x) ** 2 + (p.z - z) ** 2;
      if (d < best) { best = d; at = p; }
    }
    const mine = own && own.s >= LEGS[leg] && own.s < LEGS[leg + 1], dx = x - at.x, dz = z - at.z;
    const s = mine ? own.s : clamp(at.s + clamp(dx * at.sin - dz * at.cos, -STEP, STEP), 0, CANYON_ROAD.length), across = dx * at.cos + dz * at.sin;
    const u = mine ? own.u : Math.sign(across || 1) * Math.max(Math.abs(across), Math.sqrt(best)), w = (1 / (u * u + 9)) ** 3;
    if (weight && w < weight * 1e-4) continue;
    sum += w * (CANYON_ROAD.at(s).y + (Math.abs(u) > EDGE ? section(s, u) : 0)); weight += w;
  }
  return sum / weight;
}
const steps = (y: number, x: number, z: number, d: number): number => bedded(y, x, z, smooth(5, 13, d));

/** Where the road has no more say: a high plain behind the start, stepping down to a low one under the sun. */
const plain = (x: number, z: number): number => mix(248, 96, smooth(120, -260, z)) - 104 * smooth(-420, -1150, z) - 60 * smooth(-500, -1300, x) * smooth(120, -200, z)
  + 46 * rough(x * .0021 + 4, z * .0021, 3) + 14 * rough(x * .011, z * .011 + 8, 3);
function wide(x: number, z: number, near: number): number {
  const t = smooth(170, 460, near);
  return steps(t < 1 ? mix(canyonLand(x, z), plain(x, z), t) : plain(x, z), x, z, near - EDGE);
}

function beside(s: number, u: number): number {
  const y = CANYON_ROAD.at(s).y, p = CANYON_ROAD.place(s, u), gap = APART[Math.min(APART.length - 1, Math.round(s / STEP))];
  const ground = Math.abs(u) * 3 < gap - Math.abs(u) ? y + section(s, u) : canyonLand(p[0], p[2], { s, u });
  return steps(ground, p[0], p[2], Math.abs(u) - EDGE) - y;
}

const SAND = tint('#c98a5c'), ROCK = tint('#b4603c'), DEEP = tint('#7d4636');
function colour(s: number, u: number, _y: number, steep: number): Tint {
  const n = rough(s * .09, u * .12, 3), k = clamp(steep * 1.4 + n * .3);
  return shade([mix(SAND[0], ROCK[0], k), mix(SAND[1], ROCK[1], k), mix(SAND[2], ROCK[2], k)], .92 + .16 * noise(s * .4, u * .4) - .1 * smooth(.6, 1, steep) * DEEP[0]);
}

/** Warm old asphalt. The wind lays red dust along its edges and, here and there, right across it. */
const TAR = tint('#5a4a48'), DUST = tint('#b0633c');
function surface(s: number, u: number): Tint {
  const ragged = HALF - Math.abs(u) + .45 * noise(s * .22, u < 0 ? 3 : 8) + .3 * noise(s * .9, u < 0 ? 5 : 11), edge = smooth(.95, .05, ragged), drift = smooth(.34, .7, rough(s * .03 + u * .06, u * .12 + 5, 3));
  const wheels = Math.exp(-(((Math.abs(u) / WIDER - 1.75) / .55) ** 2)) * .12;
  return blend(shade(TAR, .84 + wheels + .1 * noise(s * .5, u * .8) + .06 * noise(s * 2.1, u * 3)), DUST, clamp(edge * .7 + drift * (.2 + .22 * noise(s * .6, u * 1.4))));
}

/** The same small stones in the asphalt as on the coast road. */
const TARMAC = grit(3.2);
const LAND: RoadLand = { course: CANYON_ROAD, half: HALF, beside, colour, surface, reach: [26, 26], grain: { road: TARMAC } };

/** The kit's road and stations on this land: the same height everywhere, whichever leg is asked. */
class CanyonKit extends RoadKit {
  override landHeight(x: number, z: number) {
    const near = this.nearest(x, z);
    return { y: wide(x, z, near.distance), ...near };
  }
}

/** Toward the sun, and the same on the map. */
const TO_SUN: Point3 = [.486, .259, -.835], SUN: Place = [Math.sin(Math.PI / 6), -Math.cos(Math.PI / 6)];

/** What the rock beside the road is painted with: cracked and sun-baked, one of it on seven metres. */
const STONE: Grain = { tex: 'custard-sandstone', size: 7, mean: [.745, .319, .072] };

/** A cliff beside the road from metre `from` to metre `to`. Its face stands `u` metres right of the middle and it
 * is `deep` metres through: straight back, or toward the sun, so that the gap to the next one lets the light in. */
interface Wall { from: number; to: number; u(s: number): number; deep: number; sunward?: boolean; top(s: number): number; close?: number; over?: number; lean?: number; solid?: boolean; tone?: number; seed?: number; name: string }
function wall(kit: RoadKit, w: Wall): void {
  const { from, to, deep, name, close = 60, seed = from } = w, roll = dice(Math.round(seed * 13) + 77), joint = w.solid === false ? .26 : .17, at: number[] = [], block: number[] = [], face: Place[] = [], back: Place[] = [], tops: number[] = [];
  // It stands in upright blocks, three to seven metres wide, each a little farther out or in than the next, and each with
  // a level top of its own.
  for (let s = from, k = 0; s < to; k++) {
    const wide = 2.8 + roll() * 4.4, end = to - s - wide < 2.4 ? to : s + wide, parts = Math.max(1, Math.round((end - s) / 2.6)), top = CANYON_ROAD.at((s + end) / 2).y + w.top((s + end) / 2) + (roll() - .5) * 1.5;
    for (let i = 0; i <= parts; i++) { at.push(mix(s + (k ? joint : 0), end - (end < to ? joint : 0), i / parts)); block.push(k); tops.push(top); }
    s = end;
  }
  for (const s of at) {
    const p = CANYON_ROAD.at(s), u = w.u(s), side = u < 0 ? -1 : 1, k = deep * (1 - .3 * Math.abs((s - from) / (to - from) * 2 - 1) ** 6);
    const x = p.x + Math.cos(p.heading) * u, z = p.z + Math.sin(p.heading) * u, across = SUN[0] * Math.cos(p.heading) + SUN[1] * Math.sin(p.heading);
    const [dx, dz] = w.sunward && across > .3 ? [SUN[0] / across, SUN[1] / across] : [Math.cos(p.heading) * side, Math.sin(p.heading) * side];
    face.push([x, z]); back.push([x + dx * k, z + dz * k]);
  }
  const foot = (x: number, z: number) => kit.landHeight(x, z).y;
  for (const c of cliff({ face, back, along: at, block, tops, foot, close: CANYON_ROAD.at(from).y + close, sun: TO_SUN, grain: STONE, over: w.over, lean: w.lean, tone: w.tone, seed: seed * .37, name })) kit.add(c);
  if (w.solid === false) return;
  let last = -9;
  kit.add(guard(face.flatMap(([x, z], i) => { if (at[i] - last < 1.2 && i < at.length - 1) return []; last = at[i]; const p = CANYON_ROAD.at(at[i]), side = w.u(at[i]) < 0 ? -1 : 1; return [[x - Math.cos(p.heading) * side * .35, z - Math.sin(p.heading) * side * .35] as const]; }), foot, name + ', what stops him'));
}
/** A top that breaks into steps instead of waving. */
const broken = (s: number, high: number, by: number, seed: number): number => high + by * Math.round(noise(s * .075 + seed, seed) * 2.2) / 2 + by * .25 * noise(s * .4, seed);

/** A butte standing by itself. */
function butte(kit: RoadKit, x: number, z: number, long: number, wide: number, heading: number, tall: number, grain: number, coarse: number, depth: number, seed: number, name: string, flare = 0): void {
  const n = Math.max(6, Math.round(long / grain) + 1), dx = Math.sin(heading), dz = -Math.cos(heading), face: Place[] = [], back: Place[] = [];
  for (let i = 0; i < n; i++) {
    const t = i / (n - 1) * 2 - 1, half = wide / 2 * Math.sqrt(Math.max(.04, 1 - t ** 4)) * (1 + .3 * noise(i * .6, seed)), l = t * long / 2, sway = wide * .3 * noise(i * .3, seed + 5);
    face.push([x + dx * l + dz * (half + sway), z + dz * l - dx * (half + sway)]); back.push([x + dx * l - dz * (half - sway), z + dz * l + dx * (half - sway)]);
  }
  const base = kit.landHeight(x, z).y;
  kit.add(rock({ face, back, foot: (a, b) => kit.landHeight(a, b).y, top: (_x, _z, t) => base + broken(t * Math.min(long, 80), tall, tall * .13, seed), lean: .06, depth, coarse, flare, skirt: .42, name }));
}

const NEAR = [-760, -1080, 260, 260] as const;
/** The far country, on a grid too wide to be walked on: only the horizon needs it. */
function horizon(kit: RoadKit): void {
  // (where the finer grid lies it dips under that one, or is left out)
  const within = (x: number, z: number) => x > NEAR[0] && x < NEAR[2] && z > NEAR[1] && z < NEAR[3];
  const cell = 70, x0 = -2300, z0 = -2500, nx = 52, nz = 50, tile = 17;
  for (let tz = 0; tz < nz; tz += tile) for (let tx = 0; tx < nx; tx += tile) {
    const w = Math.min(tile, nx - tx), h = Math.min(tile, nz - tz), vertices: number[] = [], normals: number[] = [], colors: number[] = [], indices: number[] = [];
    for (let k = 0; k <= h; k++) for (let j = 0; j <= w; j++) {
      const x = x0 + (tx + j) * cell, z = z0 + (tz + k) * cell, near = kit.nearest(x, z).distance, y = wide(x, z, near) - (within(x, z) && near < 470 ? mix(6, 26, smooth(470, 330, near)) : 6);
      const gx = (wide(x + 40, z, near + 30) - wide(x - 40, z, near + 30)) / 80, gz = (wide(x, z + 40, near + 30) - wide(x, z - 40, near + 30)) / 80, l = Math.hypot(gx, 1, gz);
      vertices.push(j * cell, round(y), k * cell); normals.push(round(-gx / l), round(1 / l), round(-gz / l)); colors.push(.5, .5, .5);
      if (j === w || k === h) continue;
      if (within(x, z) && within(x + cell, z + cell) && kit.nearest(x + cell / 2, z + cell / 2).distance < 330) continue;
      const a = k * (w + 1) + j; indices.push(a, a + w + 1, a + 1, a + 1, a + w + 1, a + w + 2);
    }
    if (indices.length) kit.add({ t: 'mesh', p: [x0 + tx * cell, 0, z0 + tz * cell], vertices, normals, colors, indices, tex: 'desert-sandstone', solid: false, castShadow: false, grp: 4, nm: 'The far country' });
  }
}

const GORGE = 905, RAIL = [592, 648] as const;
/** Neighbouring rock is never quite the same colour. */
const TONES = [1, .94, 1.05, .9, 1];
function rocks(kit: RoadKit): void {
  for (const { from, to, side, foot, high, deep, seed, name } of CUTS) wall(kit, { from, to, u: s => side * (EDGE + foot + .7 * noise(s * .06, seed)), deep, top: s => broken(s, readTable(high, s), 2, seed), seed, name });

  // The gorge. On the right it is a row of fins with their gaps cut toward the sun: that is where the light comes through.
  const near = (s: number) => readTable([[GORGE, 4.6], [1010, 3.4], [1180, 2.6], [1330, 2.2], [1400, 5], [1540, 9]], s);
  const high = (s: number) => readTable([[GORGE, 22], [960, 30], [1080, 36], [1200, 40], [1330, 34], [1400, 22], [1540, 15]], s);
  const fins: [number, number, number][] = [[GORGE - 1, 928, 10], [938, 953, 10], [963, 979, 9], [989, 1005, 9], [1014, 1040, 10], [1048, 1080, 11], [1087, 1118, 10], [1126, 1152, 11], [1160, 1186, 11],
    [1196, 1215, 10], [1225, 1242, 10], [1252, 1269, 10], [1279, 1297, 10], [1306, 1324, 10], [1333, 1372, 10], [1392, 1414, 11], [1476, 1500, 12], [1512, 1550, 12]];
  fins.forEach(([from, to, deep], i) => wall(kit, { from, to, u: s => EDGE + near(s) + .8 * noise(s * .07, 31), deep, sunward: true, top: s => broken(s, high(s) + 5 * noise(i * 1.7, 6), 4, 40 + i), close: 13, over: i % 3 === 1 ? 2.4 : .8, tone: TONES[i % TONES.length], seed: 40 + i, name: 'Fins of the gorge' }));
  // On the left the river has the floor, and the wall beyond it takes all the light.
  const over = (s: number) => readTable([[790, 54.25], [860, 38.25], [960, 31.25], [1100, 26.25], [1300, 21.25], [1400, 27.25], [1540, 40.25]], s);
  wall(kit, { from: 776, to: 1554, u: s => -(HALF + over(s)) + 2.2 * noise(s * .05, 71), deep: 15, top: s => broken(s, readTable([[778, 26], [900, 24], [1080, 33], [1250, 38], [1400, 26], [1540, 14]], s), 6, 60), close: -999, lean: .1, solid: false, seed: 60, name: 'Wall beyond the river' });

  // Rock that stands by itself, from the rim to the horizon.
  const field: [number, number, number, number, number, number][] = [[-330, -330, 60, 24, .5, 46], [-250, -420, 74, 30, .4, 62], [-355, -470, 52, 24, .6, 50], [-190, -300, 44, 24, .9, 34], [-140, -430, 66, 34, .2, 56],
    [-300, -590, 80, 30, .5, 66], [-190, -640, 90, 36, .3, 70], [-60, -340, 50, 28, .7, 40], [-640, -420, 90, 44, .1, 50], [-660, -620, 110, 48, .3, 56], [-600, -790, 90, 40, .5, 54], [-250, -800, 80, 36, .5, 50], [-120, -230, 34, 18, 1, 26]];
  field.forEach(([x, z, long, wide, h, tall], i) => butte(kit, x, z, long, wide, h, tall, 4.6, 2, 1.5, i * 3.1, 'Buttes on the low plain', tall * .42));
  const mesas: [number, number, number, number, number, number][] = [[-1050, 40, 330, 170, .3, 130], [-1250, -330, 420, 200, 1.2, 150], [-1500, -760, 500, 220, .4, 190], [-1080, -1050, 300, 130, .9, 150], [-760, -1500, 420, 170, 1.4, 170],
    [-190, -1650, 260, 120, .7, 190], [330, -1500, 480, 200, 1.2, 160], [620, -1000, 420, 190, .2, 170], [560, -480, 360, 170, .5, 130], [-1900, -200, 520, 260, .6, 210], [60, -2050, 420, 180, 1.5, 230], [1000, -1750, 620, 260, .9, 230]];
  mesas.forEach(([x, z, long, wide, h, tall], i) => butte(kit, x, z, long, wide, h, tall, 20, 4, 4, 50 + i * 2.3, 'Mesas', tall * .7));

  // The way out: one arch over the finish line, with the sun behind it. Whoever comes through has twenty metres of room.
  const at = CANYON_FINISH + 9, p = CANYON_ROAD.at(at), ahead: Place = [Math.sin(p.heading), -Math.cos(p.heading)], left = -(HALF + 3.65), right = HALF + 6.65, middle = 1.9;
  const narrows = (up: number, high: number, sharp: number, soft: number) => Math.max(0, 1 - clamp(up / high) ** sharp) ** soft;
  kit.add(arch({ at: [p.x, p.y, p.z], ahead, tall: 17.6, sun: TO_SUN, grain: STONE, name: 'The arch over the finish',
    open: up => { const k = narrows(up, 11.3, 2.1, .5); return [mix(middle, left, k), mix(middle, right, k)]; },
    stands: up => { const k = narrows(up, 18.6, 14, .5), high = Math.max(0, up - 2), skirt = 2.5 * smooth(4, -2, up); return [mix(middle - 4, left - 11 + .22 * high + 1.3 * noise(up * 1.7 + 3, 2), k) - skirt, mix(middle + 4, right + 8 - .3 * high + 1.3 * noise(up * 1.3 + 9, 4), k) + skirt]; },
    thick: up => 9 + 5 * smooth(9, -1, up) }));
  // Its top is broken into blocks like the tops of the fins, so that it is one of them with a way worn through it.
  const upon = (u: number, v: number): Place => [p.x - ahead[1] * u + ahead[0] * v, p.z + ahead[0] * u + ahead[1] * v];
  const along = [-10.4, -8.6, -6.8, -6.6, -4.4, -2.2, 0, .2, 2.5, 4.8, 5, 7, 9], block = [0, 0, 0, 1, 1, 1, 1, 2, 2, 2, 3, 3, 3], above = [1.2, 3.2, 2, .8];
  for (const c of cliff({ face: along.map(u => upon(u, -3.6)), back: along.map(u => upon(u, 3.6)), along, block, tops: block.map(k => p.y + 17.6 + above[k]), foot: () => p.y + 17.3, close: Infinity, sun: TO_SUN, grain: STONE, seed: 3, name: 'The arch over the finish' })) kit.add(c);
  for (const side of [-1, 1] as const) kit.add(guard([-5, 5].map(d => { const q = CANYON_ROAD.place(at + d, 1.5 + side * (HALF + 4.75)); return [q[0], q[2]] as const; }), (x, z) => kit.landHeight(x, z).y, 'The arch, what stops him'));
}

/** The river under the gorge road. It rises out of the side canyon behind the third hairpin. Its colours are painted on:
 * deep in the middle and pale over the sand, with long streaks of sky and here and there one of sun. */
function river(kit: RoadKit): void {
  const DEEP = tint('#17646c'), SAND = tint('#6fa391'), SKY = tint('#8fb0d8'), GLOW = tint('#ffbf84'), FOAM = tint('#ecd9b8');
  const from = 792, to = CANYON_ROAD.length, rows = Math.round((to - from) / 2.5), cols = 6, piece = 100;
  const middle = (s: number) => -HALF - readTable([[792, 32.25], [860, 21.25], [960, 18.25], [1100, 15.75], [1300, 12.75], [1400, 15.25], [1540, 22.25]], s), level = (s: number) => CANYON_ROAD.at(s).y - readTable(LEFT.drop, s) + 1.1;
  for (let first = 0; first < rows; first += piece) {
    const last = Math.min(rows, first + piece), p0 = CANYON_ROAD.place(mix(from, to, first / rows)), vertices: number[] = [], normals: number[] = [], colors: number[] = [], indices: number[] = [];
    for (let i = first; i <= last; i++) for (let j = 0; j <= cols; j++) {
      const s = mix(from, to, i / rows), t = j / cols * 2 - 1, p = CANYON_ROAD.place(s, middle(s) + t * (4.2 + noise(s * .05, 3))), n: Point3 = [.16 * noise(s * .5, j * 2.1), 1, .16 * noise(s * .6 + 5, j * 1.7)], l = Math.hypot(...n);
      let c = blend(DEEP, SAND, smooth(.3, 1, Math.abs(t)));
      c = blend(c, SKY, .7 * smooth(.05, .55, noise(s * .19, j * 1.9 + 2))); c = blend(c, GLOW, .7 * smooth(.42, .75, noise(s * .33 + 9, j * 2.7)));
      if (j === 0 || j === cols) c = blend(c, FOAM, .55 + .35 * noise(s * .4, j));
      vertices.push(round(p[0] - p0[0]), round(level(s) - p0[1]), round(p[2] - p0[2])); normals.push(...n.map(v => round(v / l))); colors.push(...c.map(round));
      if (i < last && j < cols) { const a = (i - first) * (cols + 1) + j; indices.push(a, a + 1, a + cols + 1, a + 1, a + cols + 2, a + cols + 1); }
    }
    kit.add({ t: 'mesh', p: p0.map(round) as Point3, vertices, normals, colors, indices, tex: 'solid', materialStyle: 'water', color: '#ffffff', emissive: '#0a1c22', solid: false, castShadow: false, grp: 5, nm: 'The river' });
  }
}

/** Fallen stone along the feet of the walls, and the little that grows in it. */
function dress(kit: RoadKit): void {
  const beside = new RoadScenery(kit, { sun: [.486, .259, -.835], wind: [-.6, .8], stretch: 170, grp: 6, seed: 881, grain: TARMAC }), roll = dice(5521);
  const plant = (kind: DesertPlantKind, s: number, u: number, tall: number) => {
    const p = kit.point(s, u, -tall * .05);
    kit.add({ t: 'decor', dkind: kind, p, s: desertPlantSize(kind, tall).map(round) as Point3, yaw: round(roll() * 360), scenerySolid: kind === 'canyonsaguaro', grp: 6, nm: 'Dry plants' });
  };
  // Fallen blocks lie in heaps at the feet of the walls, the biggest closest in, and a few have rolled out to the road.
  let heap: Block[] = [], chunk = 0;
  const lay = () => { if (heap.length) kit.add(rubble(heap, STONE, 'Fallen rock')); heap = []; };
  const block = (s: number, u: number, size: number) => {
    if (Math.floor(s / 150) !== chunk || heap.length > 74) { lay(); chunk = Math.floor(s / 150); }
    heap.push({ at: kit.point(s, u), size, turn: roll() * Math.PI * 2, flat: .5 + roll() * .4 });
  };
  for (let s = 22; s < 1530; s += 5 + roll() * 9) for (const side of [-1, 1] as const) {
    const table = side < 0 ? LEFT : RIGHT, high = Math.max(readTable(table.bank, s), side > 0 && s > GORGE ? 13 : 0), foot = side > 0 && s > GORGE ? 2.6 : readTable(table.foot, s);
    if (roll() > .16 + high * .055 || s > CANYON_FINISH - 14 && s < CANYON_FINISH + 26) continue;
    const count = 2 + Math.floor(roll() * 4 + high * .16), big = .5 + roll() ** 2 * 1.3;
    for (let i = 0; i < count; i++) { const size = big * .72 ** i * (.8 + roll() * .4), out = clamp(foot - .1 - i * .34 + roll() * .5, .55 + size * .5, 12); block(s + (roll() - .5) * (2 + i * .9), side * (EDGE + out), size); }
  }
  // Below the open edges the pieces are bigger: that is where the road was cut out of the face.
  for (const [from, to, side] of [[30, 330, 1], [500, 560, -1], [590, 760, 1]] as const) for (let s: number = from; s < to; s += 4 + roll() * 8) block(s, side * (EDGE + 4 + roll() * 12), .7 + roll() ** 2 * 2.4);
  lay();
  const DRY = tint('#8a6a38'), STRAW = tint('#e3bd72'), SAGE = tint('#6d6a42'), PALE = tint('#b9a566');
  for (let s = 16; s < 1530; s += 1.9) {
    const side = roll() < .5 ? -1 : 1, clump = smooth(-.05, .4, noise(s * .045, side * 7));
    if (roll() > .12 + .75 * clump) continue;
    const u = side * (EDGE + .5 + roll() ** 1.4 * 7);
    if (roll() < .2) beside.bush(s, u, .35 + roll() * .5, SAGE, PALE); else beside.tuft(s, u, .4 + roll() * .55, DRY, STRAW);
  }
  wear(beside, { finish: CANYON_FINISH, dirt: DUST, slow: [250, 354, 509, 732], mended: tint('#4b3f40'), cracks: 13, seed: 7301,
    marks: [[270, 1.4, 292, -1], [354, -1.4, 382, 1], [361, -.4, 388, 1], [530, 1.6, 558, -1], [537, .7, 563, -1], [724, -1.5, 752, 1], [731, -.5, 758, 1], [1184, 1.4, 1204, -1]] });
  // The road says early where it goes: a warning before the first hard bend and before each hairpin, arrows round the outside of the hard bends, and
  // white posts where there is nothing but air past the edge.
  beside.warning(228, EDGE + .8, 'left'); beside.warning(338, EDGE + .8, 'right'); beside.warning(503, -(EDGE + .8), 'left'); beside.warning(694, EDGE + .8, 'right');
  beside.chevrons(296, 330, EDGE + 1, 4, false);
  beside.chevrons(392, 458, -(EDGE + 1.3), 6, true); beside.chevrons(568, 642, EDGE + 1.3, 6, false); beside.chevrons(768, 832, -(EDGE + 1.2), 6, true);
  beside.chevrons(916, 948, EDGE + 1.1, 3, false); beside.chevrons(1002, 1040, -(EDGE + 1), 4, true); beside.chevrons(1200, 1248, EDGE + 1, 4, false); beside.chevrons(1316, 1356, -(EDGE + 1), 4, true);
  beside.posts(24, 268, EDGE + .5, 12); beside.posts(516, 556, -(EDGE + .5), 10); beside.posts(652, 744, EDGE + .5, 12); beside.posts(862, 1086, -(EDGE + .5), 12, s => s > 996 && s < 1046); beside.posts(1172, 1430, -(EDGE + .5), 12, s => s > 1310 && s < 1362);
  // One old steel rail, round the way out of the middle hairpin, where the road hangs over the plain. Whoever is slow enough
  // to stand that wide can grind it: it carries him under the crystal and sets him down on the road again at its end.
  beside.guardrail(...RAIL, HALF + .42);
  beside.flush();
  // (each by its kind, its metre, its side, how far off the asphalt it stands, and its height)
  for (const [kind, s, side, out, tall] of [['canyonsaguaro', 62, -1, 7.25, 7.5], ['canyonpricklypear', 71, -1, 4.45, 2.2], ['canyonsaguaro', 118, 1, 8.25, 6.4], ['canyonsaguaro', 173, -1, 11.25, 9], ['canyonbarrel', 181, -1, 5.65, 1.5], ['canyonsaguaro', 232, 1, 7.75, 7],
    ['canyonpricklypear', 330, 1, 5.75, 2], ['canyonsaguaro', 402, 1, 12.25, 6], ['canyonpricklypear', 440, 1, 9.25, 2.1], ['canyonsaguaro', 588, -1, 11.25, 6.6], ['canyonbarrel', 598, -1, 7.25, 1.6], ['canyonsaguaro', 640, 1, 8.25, 7], ['canyonsaguaro', 806, 1, 13.25, 7.4], ['canyonpricklypear', 822, 1, 8.75, 2.2]] as const) plant(kind, s, side * (HALF + out), tall);
}

/** The good line: wide before a bend, close in through the middle of it, and wide again on the way out. */
function line(s: number): number {
  const bend = (a: number) => CANYON_ROAD.at(clamp(a, 0, CANYON_ROAD.length)).bend;
  const now = (bend(s - 9) + bend(s) * 2 + bend(s + 9)) / 4, next = bend(s + 34), last = bend(s - 30);
  return (clamp(now * 72, -2.3, 2.3) - clamp((next + last) * 26, -1.2, 1.2) * smooth(1 / 70, 0, Math.abs(now))) * WIDER;
}
function stock(kit: RoadKit): void {
  // Fruit lies on the good line, in short runs: before a bend, through the middle of it, and where a tuck pays.
  for (const [from, to] of [[48, 68], [104, 124], [180, 200], [240, 260], [300, 315], [412, 437], [588, 613], [676, 706], [784, 809], [872, 887], [920, 935], [1008, 1028], [1216, 1236], [1322, 1342], [1386, 1416]] as const) kit.fruit(from, to, 5, line);
  /** `side` 1 is the right, and it stands so far in from the end of the asphalt. */
  const crate = (s: number, side: 1 | -1, inside: number, kind: CustomComponent['kind'] = 'wood') => kit.add({ t: 'crate', p: kit.point(s, side * (HALF - inside), -.06), kind, grp: 8, nm: 'Crate by the road' });
  // Crates stand where only somebody who means it goes: at the outer edge, on the way into a bend or out of it.
  crate(214, 1, .75); crate(218, 1, .65); crate(548, 1, .65); crate(660, -1, .65); crate(664, -1, .55); crate(744, -1, .65); crate(858, 1, .65); crate(1040, 1, .65); crate(828, -1, .55, 'life');
  // Fruit along the rail, and the crystal high over it: from the road no plain ollie reaches that, from the rail one does.
  for (let s = 602; s < 622; s += 4) kit.add({ t: 'wumpa', p: kit.point(s, HALF + .42, 1.75), grp: 8 });
  kit.add({ t: 'crystal', p: kit.point(634, HALF - .65, 4.2), grp: 8, nm: 'The crystal over the rail' });
}

/** Who else is on the road, and where he meets them: placed for the straights, since in the hairpins he has enough to do.
 * The stones lie where the gorge begins to turn, with the far side of the road free. The two that meet on the last
 * straight keep close to the middle and leave the way between them, and the fruit shows it. */
const TRAFFIC: RoadMeeting[] = [
  { kind: 'cart', at: 124, way: 'up', speed: 13 }, { kind: 'cart', at: 236, way: 'up', speed: 14 },
  { kind: 'cart', at: 508, way: 'up', speed: 10 },
  { kind: 'cart', at: 704, way: 'down', speed: 7.5 }, { kind: 'stones', at: 912, from: 1 },
  { kind: 'cart', at: 1000, way: 'up', speed: 13 }, { kind: 'cones', at: 1076, side: -1, length: 42 },
  { kind: 'cart', at: 1166, way: 'up', speed: 15 },
  { kind: 'cart', at: 1398, way: 'down', speed: 12.5, lane: 2.1 }, { kind: 'cart', at: 1398, way: 'up', speed: 15, lane: -2.1 },
];

function buildComponents(): CustomComponent[] {
  const kit = new CanyonKit(LAND);
  kit.road(); kit.verges(); hem(kit, shade(DUST, .55));
  kit.paint([-HALF + .2, HALF - .2], .1 * WIDER, tint('#d8d2c4', .9));
  kit.paint([-.1 * WIDER, .1 * WIDER], .09 * WIDER, tint('#d9a53c', .9));
  kit.country(NEAR, 10, { most: 420 });
  // (bedded rock and painted clay, laid over the whole land at once by the desert's own surface)
  for (const c of kit.components) if (c.grp === 3 || c.grp === 4) c.tex = 'desert-sandstone';
  horizon(kit); rocks(kit); river(kit); dress(kit); stock(kit);
  kit.spine();
  kit.finish(CANYON_FINISH);
  kit.checkpoint(262, 2.4 * WIDER, 'Above the hairpins');
  kit.checkpoint(526, 2.4 * WIDER, 'Between the first and the second');
  kit.checkpoint(884, -2.4 * WIDER, 'Into the gorge');
  kit.checkpoint(1130, 2.7 * WIDER, 'The long straight');
  kit.add({ t: 'clock', p: kit.point(23, 2.4 * WIDER, .02), grp: 8, nm: 'Trial clock' });
  return kit.components;
}

const start = CANYON_ROAD.place(14);
export const LOW_ROAD_CANYON_LEVEL: CustomLevelData = {
  v: 1, name: 'Low Road: Canyon', spawn: [start[0], start[1] + .4, start[2]] as Point3, startWarpPad: false, killY: -120,
  alwaysSkate: true, downhill: { halfWidth: HALF, forgiving: [150, 360], traffic: TRAFFIC, earth: '#b4603a' },
  medalTimes: { gold: 64, silver: 70, bronze: 84 },
  sky: 'bryce-golden-hour', keepPlayFog: true,
  atmosphere: {
    backdrop: 'painted sky', fogEnabled: true, fogNear: 220, fogFar: 1500, fogColor: '#e4b79a', drawDistance: 1900, hazeElevation: .2,
    ambientSky: '#a9b6d6', ambientGround: '#b0704a', ambientIntensity: 1.12,
    sunColor: '#ffd2a0', sunIntensity: 4.6, sunDirection: [.486, .259, -.835], fillColor: '#9fb0d8', fillIntensity: .36, shadowStrength: 1,
  },
  components: [],
  groups: [
    { id: 1, nm: 'Road', editorOnly: true }, { id: 2, nm: 'Road paint', editorOnly: true }, { id: 3, nm: 'Ground beside the road', editorOnly: true },
    { id: 4, nm: 'The land', editorOnly: true }, { id: 5, nm: 'The river', editorOnly: true }, { id: 6, nm: 'Rock and dry plants', editorOnly: true }, { id: 7, nm: 'What stops him', editorOnly: true }, { id: 8, nm: 'Stations and pickups', editorOnly: true }, { id: 9, nm: 'The line of the road', editorOnly: true },
  ],
};
lazySourceField(LOW_ROAD_CANYON_LEVEL, 'components', buildComponents);
