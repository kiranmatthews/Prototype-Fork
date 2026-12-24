import type { CustomComponent, CustomLevelData } from '../level';
import { DownhillCourse, clamp, mix, readTable, smooth, type Point3, type RoadPiece, type SoftTable } from '../downhill/course';
import type { RoadMeeting } from '../downhill/traffic';
import { lazySourceField } from './lazy-source';
import { ROAD_HALF, RoadKit, WIDER, blend, brushwork, grit, noise, rough, round, shade, tint, under, type RoadLand, type Tint } from './low-road-kit';
import { RoadScenery } from './low-road-scenery';

/** LOW ROAD: COAST. An experiment, and not a level to ship: the road's bends and grades, and where the hill and
 * the ledge beside it rise and fall, are those of the coast road in another maker's game, Low Sun, set out again
 * here so the two ways of riding could be compared on the same ground. Before anything like this goes into the
 * game its roads must be drawn from scratch. See docs/LOW_ROAD.md.
 *
 * A 1.1 km road falls 187 m along a hillside above the sea. The hill is on the right, the drop on the left. It is
 * evening: the sun stands low over the water ahead, and the last stretch runs straight at it, through the ribs of
 * something that lay down there long ago. */

const HALF = ROAD_HALF;
const PIECES: RoadPiece[] = [
  [34, 0, .12], [28, 0, .17], [16, 1 / 44, .17], [50, 1 / 44, .145], [22, 0, .16], [46, 0, .215],
  [24, -1 / 72, .20], [40, -1 / 72, .16], [22, 0, .145], [34, 0, .15], [78, 0, .225],
  [18, -1 / 36, .18], [38, -1 / 36, .13], [20, 0, .15], [34, 0, .21], [20, 1 / 38, .17], [80, 1 / 38, .125], [24, 0, .15],
  [40, 0, .22], [20, -1 / 58, .19], [44, -1 / 58, .155], [22, 0, .17], [30, 0, .18], [18, -1 / 64, .165], [14, -1 / 64, .165],
  [20, 0, .18], [30, 0, .165], [62, 0, .215], [22, 1 / 70, .19], [4, 1 / 70, .185], [24, 0, .18],
  [60, 0, .205], [72, 0, .155], [30, 0, .23], [70, 0, .25],
];
/** Straight north is -Z; the painted sun stands thirty degrees right of it, and the last third of this road runs at it. */
export const COAST_ROAD = new DownhillCourse(PIECES, { at: [0, 178, 0] });
export const COAST_FINISH = 1088;
/** The height of the sea. The road starts 258 m above it and ends 44. */
const SEA = -80;
/** Toward the sun: where the painted one stands, thirty degrees right of straight north, but fifteen degrees up, so
 * the road still takes some of its light. */
const SUN: Point3 = [.483, .259, -.837];

/** How high the hill on the right stands over the road, and how wide the ledge on the left is before the drop. */
const HILL: SoftTable = [[0, 1], [150, 1], [195, .85], [230, .7], [268, .34], [300, .14], [375, .08], [440, .07], [478, .12], [515, .45],
  [545, 1], [620, 1], [690, .9], [740, .55], [790, .45], [838, .55], [900, .42], [960, .36], [1010, .22], [1090, .10], [1240, .04]];
const LEDGE: SoftTable = [[0, 0], [262, 0], [292, 1], [384, 1], [412, 0], [835, 0], [880, .8], [1040, .7], [1110, .45], [1240, .45]];

/** Where a car can stand at the top, and look at the view. */
const layBy = (s: number): number => smooth(-2, 4, s) * (1 - smooth(21, 32, s));

function beside(s: number, u: number, fine = 1): number {
  const d = Math.abs(u) - HALF - .35;
  if (u > 0) {
    const n = rough(s * .05 + 3, u * .07, 2), r = fine ? rough(s * .23, u * .27 + 40, 2) * fine : 0, hill = readTable(HILL, s);
    // (two gullies let a band of sun through onto a road that lies in the hill's shade)
    const gully = 1 - .93 * smooth(1, 5, d) * (Math.exp(-(((s - 46) / 8) ** 4)) + Math.exp(-(((s - 487) / 7) ** 4)));
    const ditch = -.16 * fine * Math.exp(-(((d - .55) / .35) ** 2)), slope = (.8 + .45 * n) * hill * gully;
    // The road was cut into the foot of the hill, so it stands steepest there. Far up it rounds over.
    const cut = 1.5 * hill * gully * smooth(2.1, 3.7, d) * (1 - .8 * smooth(6, 16, d));
    const rise = slope * Math.max(0, d - .9) ** 1.12 * (1 - .45 * smooth(6, 24, d)) + cut, crest = 92 + 42 * noise(s * .008 + 5, 2.2);
    return -.05 + ditch + crest * (1 - Math.exp(-rise / crest)) + r * .42 * smooth(.8, 3.5, d) * (.4 + .6 * hill) + n * 2.2 * smooth(3, 14, d) * hill * gully;
  }
  const n = rough(s * .04 + 90, u * .05, 2), r = fine ? rough(s * .27 + 7, u * .3, 2) * fine : 0, ledge = readTable(LEDGE, s), lay = layBy(s);
  const rim = Math.max(mix(1.3, 24, ledge), 8.4 * lay);
  return -.05 - .05 * d * smooth(0, 1.2, d) * (1 - .5 * Math.max(ledge, lay)) - .86 * Math.max(0, d - rim) * (1 + .25 * n)
    + r * .4 * smooth(1.5, 5, d) * (1 - .8 * lay) + n * .8 * ledge * smooth(2, 8, d) + .16 * fine * (1 - lay) * Math.exp(-(((d - 1.1) / .4) ** 2));
}

/** Where the road ends, and which way it was going. */
const END = COAST_ROAD.at(COAST_ROAD.length);
function far(x: number, z: number, y: number, near: { u: number; distance: number }): number {
  // The slope down to the water breaks into tall steps: a face of rock, then a shelf of grass.
  if (near.u < 0) {
    const tall = 34 + 7 * noise(x * .004, z * .004 + 8), f = (y + 11 * noise(x * .011, z * .011)) / tall, at = Math.floor(f);
    y = mix(y, y + (at + smooth(.3, .72, f - at) - f) * tall, .8 * smooth(36, 70, near.distance));
  } else y += 9 * rough(x * .011 + 4, z * .011, 2) * smooth(30, 110, near.distance);
  // Nothing is seen behind the ridge, so it falls away there. Past the end of the road the land goes down into the
  // sea, and leaves the sun's path on the water in the open.
  y -= 90 * smooth(215, 335, near.distance) ** 2;
  const past = (x - END.x) * Math.sin(END.heading) - (z - END.z) * Math.cos(END.heading);
  return y - 96 * smooth(8, 190, past);
}

const STRAW = tint('#d8ac55'), GOLD = tint('#b9893c'), SAGE = tint('#86895a'), MOSS = tint('#5f6b40'), EARTH = tint('#a2623c'), DIRT = tint('#b98f66'),
  GRAVEL = tint('#a89680'), PALE = tint('#d6b892'), STONE = tint('#a87f5f'), WET = tint('#4c4644');
function colour(s: number, u: number, y: number, steep: number, x: number, z: number): Tint {
  const d = Math.abs(u) - HALF - .35, patch = rough(x * .05, z * .05 + 30, 2), broad = rough(x * .013 + 9, z * .013, 2) + patch * .35;
  let c = blend(STRAW, GOLD, smooth(-.3, .3, patch));
  c = blend(c, SAGE, smooth(.02, .13, broad)); c = blend(c, MOSS, smooth(.3, .4, broad));
  c = blend(c, EARTH, smooth(.2, .28, rough(x * .03 + 70, z * .03, 2)));
  const beds = shade(blend(STONE, PALE, smooth(-.35, .25, noise(y * .55 + x * .015, 3 + z * .01))), .95 + .1 * noise(y * 1.7, x * .1));
  c = blend(c, beds, smooth(.5, .62, steep + patch * .16));
  c = blend(DIRT, c, smooth(.4, 1.9, d + patch * 1.5));
  if (u < 0) c = blend(c, GRAVEL, layBy(s) * (1 - smooth(7.4, 9, d)));
  return shade(blend(c, WET, smooth(SEA + 8, SEA + 1, y)), .95 + .08 * noise(x * .7, z * .7));
}

/** Thirty summers of sun: palest where the wheels run, with long stretches laid in different years. It stays cooler and
 * darker than the ground beside it, so the edge can be read at any speed. */
function surface(s: number, u: number): Tint {
  const lane = Math.abs(Math.abs(u) - HALF * .5) / (HALF * .5), track = Math.exp(-(((lane - .45) / .22) ** 2)), age = smooth(-.12, .12, rough(s * .017, 4.4, 2));
  const c = blend(blend(tint('#5f5c5e'), tint('#726c6a'), age), tint('#837a75'), .35 * track + .3 * rough(s * .09, u * .4, 2));
  return shade(blend(c, tint('#a38a6c'), .6 * smooth(.82, 1.04, Math.abs(u) / HALF)), .95 + .09 * noise(s * .8, u * 2.1));
}

const TARMAC = grit(3.2);
const LAND: RoadLand = { course: COAST_ROAD, half: HALF, beside, colour, surface, far, reach: [26, 26], grain: { road: TARMAC, ground: brushwork(19) } };

// ---- the sea ----------------------------------------------------------------------------------------------------------

/** Lines of a net from `from` to `to`, `close` metres apart between `a` and `b` and wide apart outside. */
function lines(from: number, a: number, b: number, to: number, close: number, wide: number): number[] {
  const out: number[] = [], run = (p: number, q: number, by: number) => { const n = Math.max(1, Math.round((q - p) / by)); for (let i = 0; i < n; i++) out.push(p + (q - p) * i / n); };
  run(from, a, wide); run(a, b, close); run(b, to, wide); out.push(to);
  return out;
}
/** One still sheet of water out past the farthest he can see. A long swell comes in from under the sun: it only tilts the
 * sheet a little, in bands, which is enough to break the sun's path up and to give the rest of the water its size. */
function sea(kit: RoadKit): void {
  const xs = lines(-2200, -420, 1000, 2700, 38, 170), zs = lines(-3000, -1250, 420, 2100, 38, 170), deep = tint('#3c93cc'), green = tint('#62bfb4'), pale = tint('#a3aee0');
  for (const part of [0, 1, 2]) {
    const first = Math.floor((zs.length - 1) * part / 3), last = Math.floor((zs.length - 1) * (part + 1) / 3);
    const vertices: number[] = [], normals: number[] = [], colors: number[] = [], indices: number[] = [];
    for (let k = first; k <= last; k++) for (const [j, x] of xs.entries()) {
      const z = zs[k], across = x * .866 + z * .5, along = x * .5 - z * .866, swell = .13 * rough(across * .0034, along * .0115, 3), a = swell * .5 + .03 * noise(x * .009 + 50, z * .009), b = -swell * .866, l = Math.hypot(a, 1, b);
      const near = kit.nearest(x, z).distance, shoal = near < 420 ? smooth(SEA - 70, SEA - 4, kit.landHeight(x, z).y) : 0;
      vertices.push(round(x), 0, round(z)); normals.push(round(a / l), round(1 / l), round(b / l));
      colors.push(...shade(blend(blend(deep, green, shoal * .9), pale, smooth(150, 900, near)), 1 + .55 * rough(across * .0026 + 9, along * .009, 3)).map(n => round(clamp(n))));
      if (k < last && j < xs.length - 1) { const q = (k - first) * xs.length + j; indices.push(q, q + xs.length, q + 1, q + 1, q + xs.length, q + xs.length + 1); }
    }
    kit.add({ t: 'mesh', p: [0, SEA, 0], vertices, normals, colors, indices, tex: 'solid', materialStyle: 'water', solid: false, doubleSided: false, castShadow: false, grp: 6, nm: 'The sea' });
  }
  // White water where it meets the rock.
  const vertices: number[] = [], colors: number[] = [], indices: number[] = [];
  for (const [p, q] of kit.shore(SEA + .2)) {
    const dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz);
    if (l < .5) continue;
    const base = vertices.length / 3, w = (at: Point3) => 2.6 + 2.4 * noise(at[0] * .05, at[2] * .05), ox = dz / l, oz = -dx / l;
    for (const [at, out, c] of [[p, -1.5, .9], [q, -1.5, .9], [p, w(p), .62], [q, w(q), .62]] as [Point3, number, number][]) { vertices.push(round(at[0] + ox * out), .5, round(at[2] + oz * out)); colors.push(c, round(c * .95), round(c * .9)); }
    indices.push(base, base + 1, base + 2, base + 1, base + 3, base + 2);
    if (vertices.length > 12000) break;
  }
  if (indices.length) kit.add({ t: 'mesh', p: [0, SEA, 0], vertices, colors, indices, tex: 'solid', solid: false, castShadow: false, doubleSided: true, grp: 6, nm: 'White water' });
}

/** The far headlands, all in one piece. Each is high ground along a line of [x, z, height over the sea], so many metres
 * wide to either side, and steep to the water all round. */
function capes(kit: RoadKit, all: readonly (readonly [line: readonly [number, number, number][], wide: number, seed: number])[]): void {
  const vertices: number[] = [], colors: number[] = [], indices: number[] = [];
  for (const [line, wide, seed] of all) {
    const reach = line.slice(1).map((p, i) => Math.hypot(p[0] - line[i][0], p[1] - line[i][1])), whole = reach.reduce((a, b) => a + b, 0), rows = Math.ceil(whole / 36), across = 14;
    const base = vertices.length / 3;
    for (let i = 0; i <= rows; i++) {
      let at = i / rows * whole, k = 0;
      while (k < reach.length - 1 && at > reach[k]) at -= reach[k++];
      const a = line[k], b = line[k + 1], t = at / reach[k], sx = -(b[1] - a[1]) / reach[k], sz = (b[0] - a[0]) / reach[k], tip = Math.sqrt(smooth(0, .16, 1 - i / rows) * smooth(0, .13, i / rows)), high = mix(a[2], b[2], smooth(0, 1, t));
      for (let j = 0; j <= across; j++) {
        const v = j / across * 2 - 1, w = wide * (.55 + .45 * tip) * (1 + .35 * noise(seed + i * .4, v * 1.3)), top = Math.max(0, 1 - Math.abs(v) ** 2.2), up = high * tip * top * (1 + .3 * rough(seed + i * .3, v * 1.6 + seed, 3));
        vertices.push(round(mix(a[0], b[0], t) + sx * v * w), round(up - 8 * (1 - top)), round(mix(a[1], b[1], t) + sz * v * w));
        const green = smooth(.55, .8, top + .25 * noise(seed + i * .5, v * 3)), c = shade(blend(blend(STONE, PALE, .5 + .5 * noise(up * .06, seed)), blend(GOLD, SAGE, .5 + .6 * noise(seed + i * .23, v * 2)), green), .95);
        colors.push(...c.map(n => round(clamp(n))));
        if (i < rows && j < across) { const q = base + i * (across + 1) + j; indices.push(q, q + 1, q + across + 1, q + 1, q + across + 2, q + across + 1); }
      }
    }
  }
  kit.add({ t: 'mesh', p: [0, SEA, 0], vertices, colors, indices, tex: 'solid', flatShading: true, doubleSided: true, solid: false, castShadow: false, grp: 6, nm: 'The headlands' });
}

/** The rock he steers by: a stack in the sea that wind and water have worn into a skull, with the sky showing through
 * its eyes. `heading` is the way it faces. */
function skull(kit: RoadKit, x0: number, z0: number, heading: number, tall: number): void {
  const oval = (x: number, y: number, cx: number, cy: number, rx: number, ry: number) => (1 - Math.hypot((x - cx) / rx, (y - cy) / ry)) * Math.min(rx, ry);
  // how far inside the rock a place on its face is, and below nothing in the open
  const inside = (x: number, y: number): number => {
    const jaw = Math.min(.29 + .04 * noise(y * 9, 4) - Math.abs(x), y + .2, .44 - y), foot = .62 - Math.abs(x) - y * 1.9;
    const solid = Math.max(oval(x, y, 0, .66, .47, .345), jaw, foot), lean = Math.abs(x);
    const eyes = oval(lean + (y - .57) * .18, y, .205, .565, .135, .118), nose = Math.min(.052 - Math.abs(x) * 1.0 - Math.max(0, y - .37) * .5, y - .3, .46 - y);
    return Math.min(solid, -eyes, -nose) + .012 * noise(x * 17, y * 17);
  };
  const nx = 44, ny = 46, wide = tall * .86, paint = brushwork(tall * .55), right: Point3 = [Math.cos(heading), 0, Math.sin(heading)], out: Point3 = [Math.sin(heading), 0, -Math.cos(heading)];
  for (const face of [1, -1]) {
    const vertices: number[] = [], colors: number[] = [], uvs: number[] = [], indices: number[] = [], values: number[] = [];
    for (let k = 0; k <= ny; k++) for (let j = 0; j <= nx; j++) {
      let x = (j / nx * 2 - 1) * .72, y = k / ny * 1.06 - .04, f = inside(x, y);
      const e = .012, gx = (inside(x + e, y) - inside(x - e, y)) / (2 * e), gy = (inside(x, y + e) - inside(x, y - e)) / (2 * e), g = gx * gx + gy * gy || 1;
      // (a corner just outside is drawn in to the edge of the rock, so the edge is one line and not a stair)
      if (f < 0) { const pull = clamp(-f / g, 0, .04); x += gx * pull; y += gy * pull; }
      const deep = Math.max(0, f), round1 = Math.sqrt(1 - (1 - Math.min(1, deep / .2)) ** 2), brow = .05 * Math.exp(-(((y - .72) / .05) ** 2)) * smooth(.02, .1, deep);
      const thick = tall * (.17 * round1 + brow + .018 * rough(x * 8, y * 8 + face * 5, 3) * round1);
      values.push(f);
      vertices.push(round(right[0] * x * wide + out[0] * thick * face), round(y * tall), round(right[2] * x * wide + out[2] * thick * face));
      const c = shade(blend(tint('#d9c09a'), tint('#a07c5e'), clamp(.35 + .5 * noise(y * 21 + x * 2, 7) + .5 * smooth(.3, 0, y))), .86 + .2 * smooth(0, .1, deep));
      colors.push(...under(paint, c).map(round)); uvs.push(round(x * wide / paint.size), round(y * tall / paint.size));
      if (j < nx && k < ny) { const q = k * (nx + 1) + j; indices.push(q, q + 1, q + nx + 1, q + 1, q + nx + 2, q + nx + 1); }
    }
    const kept: number[] = [];
    for (let i = 0; i < indices.length; i += 3) { const t = [indices[i], indices[i + 1], indices[i + 2]]; if (t.some(q => values[q] > 0)) kept.push(...(face > 0 ? t : [t[0], t[2], t[1]])); }
    // (rounded, not faceted: from the road its net of corners would show as a weave)
    kit.add({ t: 'mesh', p: [x0, SEA - 2, z0], vertices, colors, uvs, indices: kept, tex: paint.tex, doubleSided: true, solid: false, castShadow: false, grp: 6, nm: 'Skull rock' });
  }
}

// ---- what is on it ----------------------------------------------------------------------------------------------------

/** The way a good rider takes the road: wide before a bend, close to the inside in it, and out again. Set out on a road of the
 * old width. */
const LINE: SoftTable = [[0, 0], [44, -.6], [64, -1.7], [98, 2.2], [126, 2], [152, -1], [186, 0], [212, 1.8], [246, -2.2], [270, -1.7], [292, -1.3], [336, -1.5], [354, .9], [398, 2], [438, -2.3], [462, -1.6], [482, 1.2],
  [506, -1.8], [552, 2.3], [604, 2], [632, -1.2], [664, 1.9], [708, -2.2], [738, -1.4], [762, 1.2], [780, 1.2], [803, -2.1], [818, -2.1], [838, .6], [900, 0], [934, -1.5], [958, 1.9], [984, -.8], [1010, 0], [1100, 0]];
const line = (s: number): number => readTable(LINE, s) * WIDER;

function dress(kit: RoadKit): void {
  const made = new RoadScenery(kit, { sun: SUN, wind: [.86, .5], seed: 7741, grain: TARMAC }), { random } = made, length = COAST_ROAD.length;
  const hill = (s: number) => readTable(HILL, s), ledge = (s: number) => readTable(LEDGE, s);
  const railed = (s: number) => s > 76 && s < 152 || s > 496 && s < 627 || s > 936 && s < 966;
  // The road was cut out of the hill: where the bank is high its beds stand open, but for two places the hill has slid.
  const cut = (s: number) => smooth(.4, .7, hill(s)) * (1 - Math.exp(-(((s - 46) / 10) ** 4)) - Math.exp(-(((s - 487) / 9) ** 4)));
  const bare = (s: number, u: number) => u > HALF + .6 && u < HALF + 8 && (s < 208 || s > 476 && s < 890) && cut(s) > .25;

  // THE ROAD ITSELF. Mended in the same places every few years, cracked between them, and its edge going.
  const tar = tint('#3f3b39'), seam = tint('#464242'), mend = tint('#625d5f');
  // (where other riders threw their boards across, just before each bend that needs it: from, how far out, to, which way)
  const thrown = [[214, 1.5, 238, -1], [396, 1.8, 424, -1], [402, .9, 428, -1], [500, -1.5, 526, 1], [507, -.6, 530, 1], [664, 1.7, 690, -1], [941, -1.2, 955, 1]] as const;
  for (let s = 14; s < length - 20; s += 18 + random() * 34) {
    const right = random() < .5, long = 4 + random() * 12, a = right ? .25 + random() * .6 : -HALF + .35 + random() * .5, wide = (1.1 + random() * 1.5) * WIDER, tone = .92 + random() * .22;
    if (!thrown.some(([from, , to]) => s < to + 1 && s + long > from - 1)) made.patch(s, s + long, a, Math.min(a + wide, right ? HALF - .3 : -.25), shade(mend, tone), .05);
  }
  for (let s = 8; s < length - 14; s += 6 + random() * 12) {
    // Most cracks run across the road, nearly straight, and shiver: that is how a road on a hillside goes. A few wander
    // along it for a short way.
    const across = random() < .74, seed = random() * 99, start = -HALF + .25 + random() * HALF * (across ? .9 : 1.5), n = across ? 14 + Math.floor(random() * 12) : 10 + Math.floor(random() * 9), by = across ? .27 * WIDER : .5;
    const at = (i: number): [number, number] => across
      ? [s + noise(seed, i * .22) * .5 + noise(seed + 3, i * .9) * .17, clamp(start + i * by, -HALF + .1, HALF - .1)]
      : [s + i * by, clamp(start + noise(seed + 5, i * .13) * .7 + noise(seed + 8, i * .9) * .17, -HALF + .1, HALF - .1)];
    made.crack(Array.from({ length: n }, (_, i) => at(i)), .008 + random() * .009, seam);
    if (random() < .35) { const [fs, fu] = at(Math.floor(n / 2)), k = random() < .5 ? -1 : 1; made.crack(Array.from({ length: 9 }, (_, i): [number, number] => [fs + i * .3, clamp(fu + k * (i * .2 + noise(seed + 11, i * .7) * .12), -HALF + .1, HALF - .1)]), .008, seam); }
  }
  made.joints(4, length, seam);
  for (const side of [-1, 1] as const) made.crumble(0, length, side, shade(DIRT, .95), .62);
  for (const [s, u, to, k] of thrown) for (const pair of [0, .55])
    made.skid(Array.from({ length: 15 }, (_, i): [number, number] => { const t = i / 14; return [mix(s, to, t), u * WIDER + pair * k * smooth(0, .3, t) + k * 1.3 * t * t]; }), .13, tint('#3f3b3e'));

  // (a line to start from, and a band of squares to finish on)
  const white = tint('#d9d1c0');
  for (const s of [334, 476, 638]) made.slow(s);
  made.barrier(2.4);
  made.patch(12, 12.45, -HALF + .34, HALF - .34, white, .02);
  made.chequers(COAST_FINISH, tar, white);

  // POSTS AND SIGNS.
  made.posts(36, length - 6, -(HALF + .98), 13, railed);
  made.posts(6, length - 6, HALF + 1.05, 13);
  made.guardrail(78, 150, -(HALF + .42)); made.guardrail(498, 625, -(HALF + .42)); made.guardrail(938, 964, -(HALF + .42));
  made.warning(34, HALF + 1.7, 'right'); made.warning(190, HALF + 1.8, 'left'); made.warning(372, HALF + 1.8, 'left'); made.warning(484, HALF + 1.8, 'right');
  made.warning(642, HALF + 1.8, 'left'); made.warning(764, HALF + 1.8, 'left'); made.warning(914, HALF + 1.8, 'right');
  made.chevrons(94, 142, -(HALF + 1.5), 5, true); made.chevrons(236, 274, HALF + 1.7, 4, false); made.chevrons(424, 466, HALF + 1.7, 5, false);
  made.chevrons(532, 612, -(HALF + 1.5), 7, true); made.chevrons(692, 730, HALF + 1.7, 4, false); made.chevrons(804, 828, HALF + 1.7, 3, false);
  made.poles(20, length - 30, s => HALF + 5.4 + 1.5 * noise(s * .02, 5), 38);

  // THE TOP OF THE ROAD: a lay-by, a bench, big stones along its edge, and a fair warning.
  for (let s = 1; s < 30; s += 1.9) made.stone(s, -(HALF + 8.5 * layBy(s + 1) + .9 + random() * .3), .48 + random() * .24, shade(PALE, .9), .72);
  const bench = made.stand(17, -(HALF + 5.65), { turn: -90 }), wood = tint('#8d6a4a');
  for (const [mid, size] of [[[0, .46, 0], [1.9, .07, .46]], [[0, .86, -.24], [1.9, .3, .06]], [[-.7, .2, 0], [.1, .5, .42]], [[.7, .2, 0], [.1, .5, .42]]] as [Point3, Point3][]) made.box(made.facets(17, 8, 10), bench, mid, size, wood);
  made.warning(27, -(HALF + 1.6), 'skull');

  // THE TREES. All bent one way by the wind off the sea. Beside the drop there are only a few, so a fall is always seen.
  const dark = tint('#4c5530'), light = tint('#aaa054');
  for (let s = 156; s < 402; s += 9 + random() * 9) {
    const right = COAST_ROAD.at(s), side: [number, number] = [-Math.cos(right.heading) * 2.6, -Math.sin(right.heading) * 2.6];
    if (random() < .8) made.tree(s, HALF + 2.7 + random() * 3.4, 7.5 + random() * 3, dark, light, side);
    if (s > 290 && s < 398 && random() < .82) made.tree(s + 4, -(HALF + 2.8 + random() * 4), 7 + random() * 3, dark, light);
  }
  for (let s = 598; s < 692; s += 8 + random() * 8) {
    const right = COAST_ROAD.at(s);
    made.tree(s, HALF + 2.9 + random() * 2.6, 7 + random() * 2.6, dark, light, [-Math.cos(right.heading) * 3.6, -Math.sin(right.heading) * 3.6]);
  }
  // (each by its metre, its side, how far off the asphalt it stands, and its height)
  for (const [s, side, out, h] of [[634, -1, 3.45, 8.6], [641, -1, 4.85, 7.4], [672, -1, 3.65, 8], [298, -1, 11.25, 9], [330, -1, 15.25, 8], [352, -1, 10.25, 9.4], [377, -1, 14.25, 8.2], [470, 1, 9.25, 8], [476, 1, 13.25, 9], [752, 1, 8.25, 8.6],
    [796, 1, 10.25, 7.8], [852, 1, 6.25, 8.4], [888, 1, 11.25, 9], [990, 1, 9.25, 8]] as const) made.tree(s, side * (HALF + out), h, dark, light);

  // GRASS, BRUSH AND STONES. In drifts, thickest a pace from the asphalt, and thin where the hill is cut to the rock.
  const straw = tint('#8f6b30'), bright = tint('#f0c766'), sage = tint('#5c6440'), silver = tint('#a9a877');
  // (a low fringe right at the asphalt, which is what runs past him, and taller tufts behind it)
  for (const side of [-1, 1]) for (let s = 1; s < length - 1; s += .13 + random() * .17) {
    if (noise(s * .11, side * 13) + .6 * noise(s * .5, side) < -.3) continue;
    made.tuft(s, side * (HALF + .26 + random() ** 1.6 * 1.7), .14 + random() * .22, straw, blend(bright, tint('#c99a45'), random()), 3, .7);
  }
  for (const side of [-1, 1]) for (let s = 1; s < length - 1; s += .3 + random() * .34) {
    const drift = noise(s * .06, side * 7) + .5 * noise(s * .23, side * 3), d = .5 + random() ** 1.5 * 8, u = side * (HALF + .35 + d);
    if (random() > .66 + drift * .6 || side < 0 && layBy(s) > .3 && d < 7.6) continue;
    if (random() < .15 && !bare(s, u)) made.tuft(s, u, .42 + random() * .4, sage, silver, 6); else made.tuft(s, u, (.26 + random() * .42) * (1 + drift * .45), straw, blend(bright, tint('#d9a24a'), random() * .8), 6);
  }
  for (const side of [-1, 1]) for (let s = 4; s < length - 2; s += 3.1 + random() * 5.4) {
    const d = 1.6 + random() * 9, u = side * (HALF + d);
    if (noise(s * .045 + 9, side * 11) + random() * .7 < .12 || side < 0 && layBy(s) > .2 && d < 9) continue;
    if (!bare(s, u)) made.bush(s, u, .45 + random() * .75, blend(sage, MOSS, random()), blend(silver, tint('#c2a75a'), random()));
  }
  for (const side of [-1, 1]) for (let s = 3; s < length - 2; s += 2.4 + random() * 4.2) {
    const big = random() < .12, d = (big ? 3 : .5) + random() ** 1.5 * 9;
    if (side < 0 && layBy(s) > .2 && d < 9 || bare(s, side * (HALF + .3 + d))) continue;
    made.stone(s, side * (HALF + .3 + d), big ? .7 + random() * .9 : .1 + random() * .24, blend(STONE, PALE, random()), .62 + random() * .2);
  }
  // THE ROCK. The beds the hill is made of, where the road was cut into them.
  const beds = ['#bb8a63', '#d6b78c', '#b0714d', '#cfa97f', '#c08c66', '#dcc199'].map(hex => tint(hex));
  made.bluff(2, 208, 1, cut, .3, 6.6, beds);
  made.bluff(476, 890, 1, cut, .3, 6.2, beds.slice(2));
  // The same beds come out again in the slope under the open edge, far enough down that he is lost before he gets there.
  for (const [from, to] of [[156, 300], [388, 506], [628, 872]] as const) made.bluff(from, to, -1, s => 1 - smooth(.2, .6, ledge(s)), -20, -7.4, beds, { below: true, size: 2, step: 2.4 });
  // Rock breaking out of the bank, and out of the slope below the road where nobody lands on it.
  for (let s = 12; s < length - 30; s += 12 + random() * 16) {
    if (hill(s) < .4 || Math.abs(s - 46) < 12 || Math.abs(s - 487) < 11) continue;
    const big = 1.4 + random() * 2.4, p = COAST_ROAD.place(s, HALF + 15 + random() * 24);
    // (let into the slope, or the lower side of it would hang in the air)
    made.outcrop([p[0], kit.groundAt(p[0], p[2]) - big * .7, p[2]], COAST_ROAD.at(s).heading + Math.PI / 2, big, blend(STONE, PALE, .3 + random() * .7), s, 2, .3);
  }
  for (let s = 40; s < length - 10; s += 13 + random() * 16) {
    const out = 30 + random() * 46 + 14 * ledge(s), big = 3 + random() * 5, p = COAST_ROAD.place(s, -out), y = kit.groundAt(p[0], p[2]), at: Point3 = [p[0], y - big * .7, p[2]];
    // (on the shelves only: on a cliff they would stick out of it like plates)
    const steep = Math.max(Math.abs(kit.groundAt(p[0] + 5, p[2]) - y), Math.abs(kit.groundAt(p[0], p[2] + 5) - y)) / 5;
    if (y > SEA + 6 && steep < .75) made.outcrop(at, COAST_ROAD.at(s).heading - Math.PI / 2, big, blend(STONE, PALE, random()), s, 3, .2);
  }

  // Stacks in the water below, broken off the same rock, with the sea white round their feet. Only a few, and tall: they
  // are there to show how far down it is.
  for (const s of [40, 128, 236, 420, 520, 600, 690, 790, 880, 985]) {
    const wet = (out: number) => { const p = COAST_ROAD.place(s, -out); return kit.groundAt(p[0], p[2]) < SEA - 5; };
    let out = 120;
    while (out < 330 && !wet(out)) out += 6;
    out += 16 + random() * 40;
    for (const [n, big] of [9 + random() * 5, 3.6 + random() * 3].entries()) {
      const p = COAST_ROAD.place(s + n * (big + 12), -(out - n * 9)), foot: Point3 = [p[0], SEA, p[2]], turn = random() * 6, tall = big * (1.25 + random() * .8), deep = big * (.6 + random() * .3), seed = random() * 99;
      if (out > 380 || kit.groundAt(p[0], p[2]) > SEA - 3 || kit.nearest(p[0], p[2]).distance < 90) continue;
      made.lump(made.rocks(s, 80, 80), made.facing(foot, turn, .12 * noise(s, 8), .1 * noise(s, 5)), [0, big * .35, 0], [big, tall, deep], 1, .5, seed, up => blend(tint('#8d6a52'), PALE, smooth(-.2, .8, up)));
      made.face(made.plain(s, 18, 16), Array.from({ length: 18 }, (_, i): Point3 => { const w = i / 18 * Math.PI * 2, r = big * (1.22 + .26 * noise(s + Math.cos(w) * 1.7, n * 9 + Math.sin(w) * 1.7)); return [p[0] + Math.cos(w) * r, SEA + .5, p[2] - Math.sin(w) * r]; }), [.86, .82, .78], [0, 1, 0]);
    }
  }

  // THE BONES. He rides out through them, into the sun.
  for (let i = 0; i < 7; i++) {
    const s = 1004 + i * 12.4, big = 1 - .085 * Math.abs(i - 2.5);
    for (const side of [-1, 1]) made.rib(s, side * (HALF + 3.5) * (.88 + .12 * big), 9.4 * big, 1.5, .5 * big, 3.6, i === 2 && side < 0 ? .3 : i === 5 && side > 0 ? .62 : 1);
  }
  // One rib has come down along the edge of the road. It lifts whoever grinds it to what hangs past its end.
  made.bone(Array.from({ length: 15 }, (_, i): [number, number, number] => { const t = i / 14; return [1014 + 27 * t, .7 - HALF + .5 * t + .35 * Math.sin(t * Math.PI), .12 + 1.75 * t ** 1.7]; }), .3);
  made.flush();
}

function stock(kit: RoadKit): void {
  // Fruit lies on the good line, in short runs with a reason each: wide before a bend, close in through the middle of
  // it, and along the straights where a tuck pays. Every piece is drawn by itself, so there are no more than teach.
  for (const [from, count, every] of [[44, 5, 5], [100, 5, 5], [162, 5, 5], [212, 4, 5], [244, 4, 5], [304, 5, 6], [384, 4, 5], [431, 5, 4], [498, 4, 4], [546, 5, 5], [698, 5, 4.5], [780, 4, 4], [807, 4, 4],
    [868, 6, 6], [949, 4, 4], [1054, 5, 4.5]] as const) kit.fruit(from, from + (count - .5) * every, every, line);
  /** `side` 1 is the right, and it stands so far in from the end of the asphalt. */
  const crate = (s: number, side: 1 | -1, inside: number, kind: CustomComponent['kind'] = 'wood') => kit.add({ t: 'crate', p: kit.point(s, side * (HALF - inside), -.06), kind, grp: 8, nm: 'Crate by the road' });
  // (it hangs too high for a plain ollie from the road)
  kit.add({ t: 'crystal', p: kit.point(1045, 1.25 - HALF, 5), grp: 8, nm: 'The crystal past the fallen rib' });
  // Fruit on top of the first rail shows what a rail is for.
  for (let s = 104; s < 130; s += 6) kit.add({ t: 'wumpa', p: kit.point(s, -(HALF + .42), 1.75), grp: 8 });
  crate(232, 1, .65); crate(236, 1, .55);
  crate(300, -1, .55); crate(479, -1, .75); crate(483, -1, .65);
  crate(646, 1, .65); crate(766, -1, .65); crate(770, -1, .55); crate(880, -1, .55, 'life');
}

/** Who else is on the road, and where he meets them. One thing at a time, each with a way past it that is the good line,
 * until the two that meet on the long ledge, both close to the middle: between those is the way. */
const TRAFFIC: RoadMeeting[] = [
  { kind: 'cart', at: 112, way: 'up', speed: 13 }, { kind: 'cart', at: 204, way: 'up', speed: 14 },
  { kind: 'cones', at: 296, side: 1, length: 42 }, { kind: 'cart', at: 384, way: 'up', speed: 14 },
  { kind: 'cart', at: 588, way: 'down', speed: 7.5 }, { kind: 'cart', at: 650, way: 'up', speed: 15 },
  { kind: 'stones', at: 812, from: 1 },
  { kind: 'cart', at: 914, way: 'down', speed: 12.5, lane: 2.1 }, { kind: 'cart', at: 914, way: 'up', speed: 15, lane: -2.1 },
];

function buildComponents(): CustomComponent[] {
  const kit = new RoadKit(LAND);
  kit.road(); kit.verges();
  kit.paint([-HALF + .24, HALF - .24], .1 * WIDER, tint('#e4dccb', .9), undefined, 0, COAST_ROAD.length, .5);
  kit.paint([-.11 * WIDER, .11 * WIDER], .09 * WIDER, tint('#dda23a', .95), undefined, 0, COAST_ROAD.length, .42);
  kit.country([-330, -1130, 860, 260], 8, { floor: SEA - 14, most: 335 });
  sea(kit);
  capes(kit, [
    [[[1700, -860, 190], [1330, -1160, 150], [1090, -1330, 74]], 210, 3], [[[2350, -1180, 260], [1850, -1560, 210], [1560, -1800, 110]], 300, 11],
    [[[-560, -1830, 120], [-240, -1760, 168], [120, -1640, 70]], 170, 23], [[[420, -2010, 150], [600, -2060, 190], [800, -2080, 90]], 150, 31],
  ]);
  skull(kit, 604, -1086, Math.PI * 1.11, 136);
  dress(kit); stock(kit);
  kit.spine();
  kit.finish(COAST_FINISH);
  // Each on a straight, a stride to one side of the good line, with room ahead for a rider who is put back there at 14 m/s.
  kit.checkpoint(178, 1.7 * WIDER, 'Above the first drop');
  kit.checkpoint(349, 1.3 * WIDER, 'Past the first trees');
  kit.checkpoint(487, -1.5 * WIDER, 'Out of the gap');
  // (these two between the lanes: carts go by them in their own)
  kit.checkpoint(649, 0, 'Past the horseshoe');
  kit.checkpoint(856, 0, 'The long ledge');
  kit.add({ t: 'clock', p: kit.point(18, -2.4 * WIDER, .02), grp: 8, nm: 'Trial clock' });
  return kit.components;
}

const start = COAST_ROAD.place(9);
export const LOW_ROAD_COAST_LEVEL: CustomLevelData = {
  v: 1, name: 'Low Road: Coast', spawn: [start[0], start[1] + .4, start[2]] as Point3, startWarpPad: false, killY: SEA - 60,
  alwaysSkate: true, downhill: { halfWidth: HALF, forgiving: [150, 420], traffic: TRAFFIC },
  medalTimes: { gold: 45, silver: 50, bronze: 60 },
  sky: 'bryce-golden-hour', keepPlayFog: true,
  atmosphere: {
    // (the painting is shown as it is, down to its own horizon: the fog is the colour of the haze below it, so the
    // far sea goes into it without a line)
    backdrop: 'sky', fogEnabled: true, fogNear: 200, fogFar: 1950, fogColor: '#bf979c', drawDistance: 2000,
    ambientSky: '#b0c0f2', ambientGround: '#a5868a', ambientIntensity: 1.35,
    sunColor: '#ffcf96', sunIntensity: 5.2, sunDirection: SUN, fillColor: '#9fb0d8', fillIntensity: .5, shadowStrength: 1,
  },
  components: [],
  groups: [
    { id: 1, nm: 'Road', editorOnly: true }, { id: 2, nm: 'Road paint', editorOnly: true }, { id: 3, nm: 'Ground beside the road', editorOnly: true },
    { id: 4, nm: 'The land', editorOnly: true }, { id: 5, nm: 'Scenery beside the road', editorOnly: true }, { id: 6, nm: 'Sea and far headlands', editorOnly: true },
    { id: 7, nm: 'Guardrails', editorOnly: true }, { id: 8, nm: 'Stations and pickups', editorOnly: true }, { id: 9, nm: 'The line of the road', editorOnly: true },
  ],
};
lazySourceField(LOW_ROAD_COAST_LEVEL, 'components', buildComponents);
