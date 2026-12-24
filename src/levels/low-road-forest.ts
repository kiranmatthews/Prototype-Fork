import type { CustomComponent, CustomLevelData } from '../level';
import { DownhillCourse, clamp, readTable, smooth, type Point3, type RoadPiece, type SoftTable } from '../downhill/course';
import type { RoadMeeting } from '../downhill/traffic';
import { lazySourceField } from './lazy-source';
import { ROAD_HALF, RoadKit, WIDER, blend, dice, grit, noise, rough, round, shade, tint, type RoadLand, type Tint } from './low-road-kit';
import { RoadScenery } from './low-road-scenery';
import { hem, wear } from './low-road-canyon-wear';
import { Wood, girth, type Tree } from './low-road-forest-trees';

/** LOW ROAD: FOREST. An experiment, and not a level to ship: the bends and grades of its road are those of the forest
 * road in another maker's game, Low Sun, read off the drawing of it on that game's start screen (a slanted view, from
 * which both the plan and the falls can be worked out to within a metre). Nothing else of that road was at hand, so the
 * ground, the trees and the light between them are ours. Before anything like this goes into the game its roads must be
 * drawn from scratch. See docs/LOW_ROAD.md.
 *
 * 1.6 km, 234 m down: one bend into the next between very old trees, a hollow on the left, a mossy bank on the right,
 * and the sun at the bottom, behind two giants that have grown together over the line. */

const HALF = ROAD_HALF, EDGE = HALF + .35;
const PIECES: RoadPiece[] = [
  [45, 0, .15], [46, 0, .185], [27, 0, .18], [20, 1 / 155, .16], [83, 1 / 155, .155], [21.5, -1 / 82, .135], [39.5, -1 / 82, .135],
  [35, 1 / 113, .135], [42.5, 1 / 113, .14], [27.5, -1 / 86, .12], [39.5, -1 / 86, .125], [13.5, 0, .182], [32.5, 0, .18],
  [28, 1 / 154, .155], [67, 1 / 154, .155], [22.5, -1 / 79, .14], [33.5, -1 / 79, .13], [28, 1 / 114, .15], [33, 1 / 114, .14], [26.5, 0, .2], [122.5, 0, .205],
  [14.5, 1 / 297, .205], [53.5, 1 / 297, .21], [24, 0, .15], [37.5, 0, .16],
  [19.5, -1 / 50, .045], [80.5, -1 / 50, .045], [19, 1 / 70, .105], [49, 1 / 70, .11], [18, 0, .17], [27.5, 0, .165],
  [28.5, 1 / 152, .16], [64, 1 / 152, .155], [25, -1 / 81, .125], [43, -1 / 81, .13], [25.5, 1 / 115, .14], [41, 1 / 115, .14],
  [20.5, -1 / 73, .08], [34, -1 / 73, .08], [29.5, -1 / 132, .105], [76.5, -1 / 132, .1], [12.5, 0, .16], [60, 0, .16], [22, 0, .13],
  // (past the line it goes on round a bend of our own, so that nobody sees it end)
  [10, 0, .11], [70, -1 / 50, .09],
];
/** Turned so that the last straight runs at the painted sun, thirty degrees right of -Z. Until then it stands behind his left shoulder. */
export const FOREST_ROAD = new DownhillCourse(PIECES, { at: [0, 250, 0], heading: 133.2 * Math.PI / 180 });
export const FOREST_FINISH = 1638;

/** How steeply the bank climbs on the right, and how steeply the hollow falls on the left, in metres a metre. */
const BANK: SoftTable = [[0, .3], [110, .5], [230, .62], [330, .4], [430, .7], [560, .5], [640, .72], [720, .45], [840, .6], [960, .35], [1060, .3], [1160, .6], [1300, .5], [1420, .7], [1520, .4], [1600, .2], [1740, .12]];
const HOLLOW: SoftTable = [[0, .16], [120, .3], [260, .5], [360, .42], [470, .62], [620, .5], [740, .66], [860, .5], [960, .3], [1040, .22], [1120, .4], [1260, .6], [1400, .45], [1500, .3], [1600, .2], [1740, .16]];

function beside(s: number, u: number): number {
  const d = Math.abs(u) - EDGE, right = u > 0;
  const n = rough(s * .04 + (right ? 0 : 70), u * .055, 4), r = rough(s * .27 + 5, u * .3 + (right ? 0 : 33), 3);
  const ditch = -.14 * Math.exp(-(((d - .7) / .4) ** 2)), lump = r * .45 * smooth(.9, 3.5, d);
  if (right) {
    const bank = readTable(BANK, s) * (1 + .5 * n);
    return -.1 + ditch + lump + bank * Math.max(0, d - 1.1) * (1 - .5 * smooth(8, 40, d)) + n * 2.2 * smooth(4, 20, d);
  }
  const hollow = readTable(HOLLOW, s) * (1 + .4 * n);
  return -.1 - .03 * d * smooth(0, 1.4, d) + lump - hollow * Math.max(0, d - 1.8) * (1 - .55 * smooth(14, 60, d)) + n * 1.8 * smooth(4, 20, d);
}

/** The ground wears the painted moss of the coast. These are laid over it: it is let through where the wood is damp and
 * browned where needles lie on it. */
const FALLEN: Tint = [1, .4, .9], MOSS: Tint = [.95, 1, .8], FERN: Tint = [.5, .74, .7], EARTH: Tint = [.72, .3, .8];
function colour(s: number, u: number, _y: number, steep: number): Tint {
  const d = Math.abs(u) - EDGE, n = rough(s * .1, u * .13, 3), m = rough(s * .035 + 11, u * .05, 3);
  const c = blend(FALLEN, blend(MOSS, FERN, clamp(.4 + m * 1.7)), clamp(smooth(.7, 2.8, d + n * 2.6) * (.7 + n * .9)));
  return shade(blend(c, EARTH, smooth(.45, .85, steep) * .55), .86 + .14 * noise(s * .5, u * .5));
}

/** Damp asphalt, with needles gathered where no wheel runs. */
const NEEDLES = tint('#8a5a34'), WET = tint('#565457'), DRY = tint('#716a63');
function surface(s: number, u: number): Tint {
  const a = Math.abs(u) / HALF, lane = Math.abs(a - .5) * 2, track = Math.exp(-(((lane - .42) / .2) ** 2)), damp = rough(s * .05, u * .3, 3);
  const litter = smooth(.8, 1.04, a + .24 * rough(s * .22, u * .9, 3)) * .8 + .45 * smooth(.38, .62, rough(s * .12 + 7, u * .6, 3)) * (1 - track);
  return shade(blend(blend(WET, DRY, clamp(.3 + .45 * track + damp * .7)), NEEDLES, clamp(litter)), .93 + .12 * noise(s * .9, u * 2.3));
}

/** The same small stones in the asphalt as on the coast road. */
const TARMAC = grit(3.2);
export const FOREST_LAND: RoadLand = { course: FOREST_ROAD, half: HALF, beside, colour, surface, reach: [30, 30], grain: { road: TARMAC } };

/** Toward the sun, and how fast its light climbs on the way there, metres a metre. */
const SUN: Point3 = [.486, .259, -.835], LIGHT: readonly [number, number] = [SUN[0] / Math.hypot(SUN[0], SUN[2]), SUN[2] / Math.hypot(SUN[0], SUN[2])], CLIMB = SUN[1] / Math.hypot(SUN[0], SUN[2]);

/** The finish. Two of the oldest have leaned on each other over the road for so long that they have grown together. */
function gateway(kit: RoadKit): Tree[] {
  return ([-1, 1] as const).map(side => {
    const s = FOREST_FINISH + 2 - side * 1.3, p = FOREST_ROAD.at(s), across = [Math.cos(p.heading), Math.sin(p.heading)] as const, u = side * (HALF + 5.85), x = p.x + across[0] * u, z = p.z + across[1] * u;
    return { x, y: kit.landHeight(x, z).y, z, s, radius: 1.8, height: 18.5, lean: [across[0] * side * -(HALF + 7.65), across[1] * side * -(HALF + 7.65)], seed: .52 + .21 * side };
  });
}

/** Where the trees stand. The first rows come close to the road; behind them they are scattered, and fewer where their
 * crowns would put the whole road in the dark. */
export function plant(kit: RoadKit): { tree: Tree; deep: number }[] {
  const standing: { tree: Tree; deep: number }[] = [], cells = new Map<string, Tree[]>();
  // (each part of the wood has numbers of its own: a tree more in one does not move all the others)
  let roll = dice(33071);
  const free = (x: number, z: number, room: number): boolean => {
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const o of cells.get(`${Math.floor(x / 14) + i},${Math.floor(z / 14) + j}`) ?? []) if (Math.hypot(o.x - x, o.z - z) < room) return false;
    return true;
  };
  const stand = (x: number, z: number, s: number, deep: number, radius: number, height: number) => {
    const y = kit.landHeight(x, z).y, tree: Tree = { x, y, z, s, radius, height, lean: [(roll() - .5) * 3, (roll() - .5) * 3], seed: roll() };
    standing.push({ tree, deep });
    const key = `${Math.floor(x / 14)},${Math.floor(z / 14)}`; cells.set(key, [...(cells.get(key) ?? []), tree]);
  };
  /** Would a crown there stand between the sun and the road? */
  const darkens = (x: number, z: number, low: number, tall: number): boolean => {
    for (let d = 8; d < 110; d += 4) {
      const near = kit.nearest(x - LIGHT[0] * d, z - LIGHT[1] * d);
      if (near.distance > HALF + 6) continue;
      const up = FOREST_ROAD.at(near.s).y + CLIMB * d;
      if (up > low && up < low + tall) return true;
    }
    return false;
  };
  // Beside the road. On the inside of a hard bend they stand back, so that he can see round it.
  for (const side of [-1, 1] as const) for (let s = 6; s < FOREST_ROAD.length - 4;) {
    if (s === 6 && side > 0) roll = dice(1329204967);
    const p = FOREST_ROAD.at(s), radius = 1 + roll() * .55, foot = radius * 2.15;
    let inside = 0;
    for (let a = s - 20; a <= s + 45; a += 5) inside = Math.max(inside, FOREST_ROAD.at(clamp(a, 0, FOREST_ROAD.length)).bend * side);
    const back = smooth(1 / 140, 1 / 75, inside) * 7.5, u = side * (EDGE + 1.35 + foot + back + roll() ** 1.7 * 4), x = p.x + Math.cos(p.heading) * u, z = p.z + Math.sin(p.heading) * u;
    const glade = noise(s * .017 + 2, side * 5) > .45, height = 17 + roll() * 6;
    if (kit.nearest(x, z).distance > EDGE + 1.2 + foot && free(x, z, 9) && !glade) stand(x, z, s, Math.abs(u) - EDGE, radius, height);
    s += (glade ? 16 : 11) + roll() * 13;
  }
  // Deeper in.
  roll = dice(3700172688);
  for (let s = 2; s < FOREST_ROAD.length + 60; s += 1.95) {
    const p = FOREST_ROAD.at(Math.min(s, FOREST_ROAD.length)), side = roll() < .5 ? -1 : 1, d = 9 + roll() ** 1.25 * 120, u = side * (EDGE + d), past = Math.max(0, s - FOREST_ROAD.length);
    const x = p.x + Math.cos(p.heading) * u + Math.sin(p.heading) * past, z = p.z + Math.sin(p.heading) * u - Math.cos(p.heading) * past, near = kit.nearest(x, z);
    if (near.distance < EDGE + 8 || !free(x, z, 7.5 + d * .03)) continue;
    const height = 14 + roll() * 8, y = kit.landHeight(x, z).y;
    if (darkens(x, z, y + height - 3, 11) && roll() < .72) continue;
    // (nothing stands in front of the sun at the end of the road)
    if (s > 1500 && side > 0 && d < 16 + (s - 1500) * .06) continue;
    stand(x, z, near.s, near.distance - EDGE, .62 + roll() * .6, height);
  }
  // The slope beyond the great bend stands right in front of him for a long while, so it is filled.
  roll = dice(2611742825);
  for (let i = 0; i < 90; i++) {
    const s = 955 + roll() * 125, p = FOREST_ROAD.at(s), u = EDGE + 11 + roll() * 105, x = p.x + Math.cos(p.heading) * u, z = p.z + Math.sin(p.heading) * u, near = kit.nearest(x, z);
    if (near.distance > EDGE + 9 && free(x, z, 9.5)) stand(x, z, near.s, near.distance - EDGE, .7 + roll() * .6, 15 + roll() * 8);
  }
  // The two over the finish have the ground to themselves.
  const gate = gateway(kit), left = standing.filter(({ tree }) => gate.every(g => Math.hypot(g.x - tree.x, g.z - tree.z) > 9.5));
  return [...left, ...gate.map(tree => ({ tree, deep: 4 }))];
}

/** Each kind of leaf is drawn once for every twenty metres of ground it stands on. With one kind to a patch the wood is
 * drawn in fewer goes, and both kinds are still seen side by side. */
const patch = (x: number, z: number): boolean => ((Math.floor(x / 20) + Math.floor(z / 20)) & 1) === 0;
const SHADE = tint('#234a24'), LEAF = tint('#4f8a38'), GOLD = tint('#a3ab40');
function wood(kit: RoadKit): void {
  const trees = plant(kit), trunks = new Wood(kit, 6), roll = dice(611);
  for (const { tree, deep } of trees) {
    const close = deep < 14;
    trunks.trunk(tree, close ? 16 : deep < 40 ? 10 : 6, close ? 12 : deep < 40 ? 6 : 3);
    if (deep < 9) trunks.stop(tree);
    if (deep < 13) {
      const k = .82 + roll() * .42, low = close ? 4.2 : 3.4;
      kit.add({ t: 'decor', dkind: patch(tree.x + tree.lean[0], tree.z + tree.lean[1]) ? 'trialsv2crowna' : 'trialsv2crownb', p: [round(tree.x + tree.lean[0]), round(tree.y + tree.height - low), round(tree.z + tree.lean[1])], s: [26 * k, 11 * k, 22 * k].map(round) as Point3, yaw: round(roll() * 360), scenerySolid: false, grp: 6, nm: 'Crowns' });
    } else trunks.leaves(tree, 18 + roll() * 7, 9 + roll() * 3, SHADE, LEAF, GOLD, SUN, deep < 60);
    // Ferns between the roots, thickest where he can see them.
    if (deep > 8 || roll() < .42) continue;
    const w = roll() * Math.PI * 2, r = girth(tree, .2, w) + .5 + roll() * 1.6, x = tree.x + Math.cos(w) * r, z = tree.z + Math.sin(w) * r, near = kit.nearest(x, z), k = .42 + roll() * .4;
    if (near.distance < EDGE + .4 + k * 1.3) continue;
    kit.add({ t: 'decor', dkind: patch(x, z) ? 'trialsv2ferna' : 'trialsv2fernb', p: [round(x), round(kit.landHeight(x, z).y - .08), round(z)], s: [3 * k, 2 * k, 3 * k].map(round) as Point3, yaw: round(roll() * 360), scenerySolid: false, castShadow: false, grp: 6, nm: 'Ferns' });
  }
  // Along the bank they stand in drifts.
  for (let s = 8; s < FOREST_ROAD.length - 4; s += 1.1) {
    const side = roll() < .58 ? 1 : -1, d = .75 + roll() ** 1.5 * 8, u = side * (EDGE + d), thick = smooth(-.35, .4, noise(s * .045, side * 6) + .4 * noise(s * .2, side));
    if (roll() > .12 + .8 * thick) continue;
    const p = kit.point(s, u), size = Math.min(d + .15, .75 + roll() ** 2 * 1.25);
    if (trees.every(({ tree }) => Math.abs(tree.s - s) > 12 || Math.hypot(tree.x - p[0], tree.z - p[2]) > tree.radius + .3)) trunks.fern(s, u, size, FROND, blend(LEAF, YOUNG, roll()), roll() * 9);
  }
  // A giant came down across the road long ago. It lies on top of the bank and leans on the trunk across the way: he rides under it.
  const g = FOREST_ROAD.at(GIANT), over = (u: number, up: number): Point3 => { const p = FOREST_ROAD.place(GIANT + 2.9 - .1725 * (u + 10), u); return [p[0], g.y + up, p[2]]; };
  trunks.log([over(34, 8.9), over(27, 8.9), over(21, 8.7), over(12, 8.3), over(3, 7.8), over(-5, 7.35), over(-10, 7.05), over(-16, 6.7)], GIANT, t => 1.8 - .6 * t, 16, 3.7);
  // One of its limbs lies along the edge of the road. It lifts whoever grinds it to what hangs past its end.
  const limb = Array.from({ length: 15 }, (_, i): Point3 => { const t = i / 14, s = LIMB[0] + (LIMB[1] - LIMB[0]) * t, p = FOREST_ROAD.place(s, HALF - .7 - .5 * t - .35 * Math.sin(t * Math.PI)); return [p[0], p[1] + .12 + 1.75 * t ** 1.7, p[2]]; });
  trunks.log(limb, LIMB[0], t => .34 * (1.08 - .2 * t), 9, 8.1);
  const o = limb[0].map(round) as Point3;
  kit.add({ t: 'rail', p: [o[0], round(o[1] + .28), o[2]], pts: limb.map(p => [round(p[0] - o[0]), round(p[2] - o[2]), 0, round(p[1] - o[1])] as [number, number, number, number]), invisible: true, grp: 7, nm: 'Fallen limb' });
  trunks.flush();
}
const FROND = tint('#2c4f1f'), YOUNG = tint('#a3b545');

/** The other side of the valley. Nobody comes near it, so its trees are only a trunk and one crown like those beside
 * the road, close together on a slope that is dark between them. The haze draws them farther and farther apart. It
 * climbs above the road, but never as high as the sun stands. */
const ACROSS: SoftTable = [[150, -36], [215, -14], [290, 26], [370, 66], [440, 78]];
function valley(kit: RoadKit): void {
  interface Heap { origin: Point3; vertices: number[]; normals: number[]; colors: number[]; indices: number[] }
  const roll = dice(7703), cell = 15.5, leaves = 6, from = 160, to = 368, meshes: Heap[] = [];
  /** How high the slope is at a place, or nothing where it does not reach. */
  const slope = (x: number, z: number, more = 0): number | null => {
    const near = kit.nearest(x, z), past = near.distance - Math.abs(near.u) > 1;
    if (near.distance < from - more || near.distance > to + more || !past && near.u > 0 || past && near.s < 100) return null;
    const spur = noise(near.s * .011 + 4, near.distance * .004), low = 1 - .5 * smooth(1350, 1600, near.s);
    return FOREST_ROAD.at(near.s).y + readTable(ACROSS, near.distance + 34 * spur) * low - 16;
  };
  const heapAt = (at: Point3, points: number, fresh = false): Heap => {
    const last = meshes[meshes.length - 1];
    if (last && !fresh && last.vertices.length / 3 + points <= 4090) return last;
    const heap: Heap = { origin: at.map(round) as Point3, vertices: [], normals: [], colors: [], indices: [] };
    meshes.push(heap);
    return heap;
  };
  const put = ({ origin, vertices, normals, colors }: Heap, p: Point3, n: Point3, c: Tint): void => {
    const l = Math.hypot(...n);
    vertices.push(...p.map((v, k) => round(v - origin[k]))); normals.push(...n.map(v => round(v / l))); colors.push(...c.map(v => round(clamp(v))));
  };
  // The ground, only there so that nothing shines through between the trees.
  const wide = 32, DEEP = shade(SHADE, .5), TRUNK = tint('#8a4326');
  for (let x = -160; x < 1660; x += wide) for (let z = -490; z < 920; z += wide) {
    const four = [[x, z], [x, z + wide], [x + wide, z], [x + wide, z + wide]].map(([px, pz]): Point3 | null => { const y = slope(px, pz, 32); return y === null ? null : [px, y, pz]; });
    if (!four.every(q => q !== null)) continue;
    const heap = heapAt(four[0], 4), base = heap.vertices.length / 3;
    for (const q of four) put(heap, q, [0, 1, 0], DEEP);
    heap.indices.push(base, base + 1, base + 2, base + 2, base + 1, base + 3);
  }
  // The trees are taken in the order they stand along the road, so that only those before him are drawn.
  const trees: { x: number; y: number; z: number; s: number; across: number; tall: number; stem: number; turn: number; own: number; gold: number }[] = [];
  for (let x = -140; x < 1640; x += cell) for (let z = -470; z < 900; z += cell) {
    const cx = x + (roll() - .5) * cell * .8, cz = z + (roll() - .5) * cell * .8, across = 7.6 + roll() * 4, tall = across * (.42 + roll() * .16), stem = 9 + roll() * 6, turn = roll() * 6, own = .84 + roll() * .32, gold = roll(), y = slope(cx, cz);
    if (y !== null) trees.push({ x: cx, y, z: cz, s: kit.nearest(cx, cz).s, across, tall, stem, turn, own, gold });
  }
  trees.sort((a, b) => a.s - b.s);
  // A crown is a low dome with a ring of leaves hanging from its edge, dark where they come out from under it.
  for (const [i, { x: cx, y, z: cz, s, across, tall, stem, turn, own, gold }] of trees.entries()) {
    const heap = heapAt([cx, y, cz], leaves * 3 + 5, i === 0), start = heap.vertices.length / 3, foot = y + stem, ring = (w: number, r: number, up: number): Point3 => [cx + Math.cos(w) * r * across, foot + up * tall, cz + Math.sin(w) * r * across];
    const lit = (w: number) => clamp((Math.cos(w) * SUN[0] + Math.sin(w) * SUN[2]) * .7 + SUN[1]);
    put(heap, ring(0, 0, 1), [0, 1, 0], shade(blend(LEAF, GOLD, .2 + .3 * gold), own * 1.06));
    for (let j = 0; j < leaves; j++) {
      const w = turn + j / leaves * Math.PI * 2, half = w + Math.PI / leaves, out = 1.02 + .18 * noise(j * 2.1, turn * 9), at = start + 1 + j * 3, on = start + 1 + (j + 1) % leaves * 3;
      put(heap, ring(w, .76, .5), [Math.cos(w), 1.3, Math.sin(w)], shade(blend(LEAF, GOLD, .75 * lit(w)), own));
      put(heap, ring(w, .72, .44), [Math.cos(w), .35, Math.sin(w)], shade(SHADE, own * .72));
      put(heap, ring(half, out, -.36), [Math.cos(half), .35, Math.sin(half)], shade(blend(LEAF, GOLD, .4 * lit(half)), own * .9));
      heap.indices.push(at, start, on, at + 1, on + 1, at + 2);
    }
    // (the trunk is flat and turned to the road: it is two hundred metres off)
    const p = FOREST_ROAD.at(s), l = Math.hypot(p.x - cx, p.z - cz), n: Point3 = [(p.x - cx) / l, 0, (p.z - cz) / l], base = start + 1 + leaves * 3;
    for (const [up, w] of [[y - 1, .85], [foot + .4 * tall, .5]] as const) for (const side of [-1, 1]) put(heap, [cx - n[2] * w * side, up, cz + n[0] * w * side], n, shade(TRUNK, own * (up < foot ? 1 : .5)));
    heap.indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  }
  for (const { origin, ...mesh } of meshes) kit.add({ t: 'mesh', p: origin, ...mesh, tex: 'solid', doubleSided: true, solid: false, castShadow: false, grp: 6, nm: 'The other side of the valley' });
}
const GIANT = 788, LIMB = [738, 765] as const;

/** What grows low beside the road: moss and leaves in drifts along the bank, stones with moss on them, grass in the glades. */
function floor(kit: RoadKit): void {
  const low = new RoadScenery(kit, { sun: SUN, wind: [.6, .3], stretch: 120, grp: 6, seed: 4471, grain: TARMAC }), roll = dice(9203);
  const DARK = tint('#33491f'), LIT = tint('#a5a83f'), DRY = tint('#9c7a3c');
  for (let s = 10; s < 1735; s += 1.05) {
    const side = roll() < .55 ? 1 : -1, thick = smooth(-.3, .4, noise(s * .05, side * 9)), u = EDGE + .25 + roll() ** 1.6 * 6.5;
    if (roll() < .3 + .65 * thick) low.tuft(s, side * u, .22 + roll() * .34 + (u > EDGE + 1.6 ? .2 : 0), DARK, blend(LIT, DRY, roll() * .5), 6);
  }
  for (let s = 24; s < 1720; s += 20 + roll() * 30) {
    const side = roll() < .6 ? 1 : -1, k = .6 + roll() * .45, u = side * (EDGE + 1.1 + 1.6 * k + roll() * 3), p = kit.point(s, u, -.1);
    if (roll() < .62) kit.add({ t: 'decor', dkind: patch(p[0], p[2]) ? 'trialsv2groundcovera' : 'trialsv2groundcoverb', p, s: [5 * k, 1.2 * k, 3 * k].map(round) as Point3, yaw: round(kit.yaw(s) + 90 + (roll() - .5) * 40), scenerySolid: false, castShadow: false, grp: 6, nm: 'Low leaves' });
    else kit.add({ t: 'decor', dkind: 'treehousemossrock', p: kit.point(s, u + side * .8, -.35 * k), s: [2.6 * k, 1.6 * k, 2.1 * k].map(round) as Point3, yaw: round(roll() * 360), scenerySolid: false, grp: 6, nm: 'Mossy stones' });
  }
  wear(low, { finish: FOREST_FINISH, dirt: NEEDLES, slow: [936, 1380], mended: tint('#4c4a4b'), cracks: 15, seed: 5120,
    marks: [[938, 1.7, 964, -1], [946, .7, 970, -1], [1268, 1.4, 1290, -1], [1404, 1.5, 1424, -1]] });
  // Signs and posts: the wood is dark, and he comes fast.
  low.warning(158, -(EDGE + .9), 'left'); low.warning(556, -(EDGE + .9), 'left'); low.warning(892, EDGE + .8, 'left'); low.warning(1238, EDGE + .8, 'left'); low.warning(1378, EDGE + .8, 'left');
  low.chevrons(974, 1052, EDGE + 1, 7, false); low.chevrons(1074, 1118, -(EDGE + .9), 4, true); low.chevrons(1284, 1326, EDGE + 1, 4, false); low.chevrons(1424, 1462, EDGE + 1, 4, false); low.chevrons(212, 252, EDGE + 1, 4, false); low.chevrons(582, 608, EDGE + 1, 3, false);
  low.posts(24, 960, -(EDGE + .5), 14); low.posts(1126, 1700, -(EDGE + .5), 14);
  low.flush();
}

/** The good line: wide before a bend, close in through the middle of it, and wide again on the way out. */
function line(s: number): number {
  const bend = (a: number) => FOREST_ROAD.at(clamp(a, 0, FOREST_ROAD.length)).bend;
  const now = (bend(s - 9) + bend(s) * 2 + bend(s + 9)) / 4, next = bend(s + 36), last = bend(s - 32);
  return (clamp(now * 110, -2.3, 2.3) - clamp((next + last) * 30, -1.2, 1.2) * smooth(1 / 90, 0, Math.abs(now))) * WIDER;
}
function stock(kit: RoadKit): void {
  // Fruit lies on the good line, in short runs: through the middle of a bend and out of it into the next.
  for (const [from, to] of [[56, 76], [134, 159], [292, 317], [430, 445], [494, 519], [640, 665], [796, 816], [930, 945], [990, 1015], [1074, 1094], [1196, 1221], [1286, 1306], [1424, 1444], [1490, 1515], [1586, 1626]] as const) kit.fruit(from, to, 6, line);
  /** `side` 1 is the right, and it stands so far in from the end of the asphalt. */
  const crate = (s: number, side: 1 | -1, inside: number, kind: CustomComponent['kind'] = 'wood') => kit.add({ t: 'crate', p: kit.point(s, side * (HALF - inside), -.06), kind, grp: 8, nm: 'Crate by the road' });
  // Crates stand where only somebody who means it goes: at the outer edge, on the way out of a bend.
  crate(186, 1, .75); crate(190, 1, .65); crate(268, 1, .65); crate(440, -1, .65); crate(544, 1, .65); crate(548, 1, .55); crate(690, -1, .75); crate(1112, -1, .65); crate(1116, -1, .55); crate(1250, 1, .65); crate(1472, 1, .65, 'life');
  // (it hangs too high for a plain ollie from the road)
  kit.add({ t: 'crystal', p: kit.point(769, HALF - 1.25, 5), grp: 8, nm: 'The crystal past the fallen limb' });
}

/** Who else is on the road, and where he meets them. The two that meet at the end of the long straight, well before
 * the great bend, keep close to the middle and leave the way between them. */
const TRAFFIC: RoadMeeting[] = [
  { kind: 'cart', at: 160, way: 'up', speed: 14 }, { kind: 'cart', at: 262, way: 'up', speed: 14 },
  { kind: 'stones', at: 404, from: 1 }, { kind: 'cart', at: 560, way: 'up', speed: 14 },
  { kind: 'cart', at: 872, way: 'down', speed: 12.5, lane: 2.1 }, { kind: 'cart', at: 872, way: 'up', speed: 15, lane: -2.1 },
  { kind: 'cart', at: 1112, way: 'down', speed: 8 }, { kind: 'stones', at: 1318, from: 1 },
  { kind: 'cart', at: 1440, way: 'up', speed: 14 },
];

function buildComponents(): CustomComponent[] {
  const kit = new RoadKit(FOREST_LAND);
  kit.road(); kit.verges(); hem(kit, shade(NEEDLES, .5));
  kit.paint([-HALF + .2, HALF - .2], .1 * WIDER, tint('#cfcabd', .8), undefined, 0, FOREST_ROAD.length, .45);
  kit.paint([0], .12 * WIDER, tint('#cfcabd', .8), [3, 9], 0, FOREST_ROAD.length, .35);
  kit.country([-150, -150, 1370, 970], 11, { most: 148 });
  // (one coat of moss over all of it, laid on the map so that no seam shows, and pulled about so that it nowhere lies in rows)
  for (const c of kit.components) if (c.grp === 3 || c.grp === 4) {
    c.tex = 'coast-moss'; c.uvs = [];
    for (let i = 0, v = c.vertices!; i < v.length; i += 3) {
      const [x, z] = kit.drape(c.p[0] + v[i], c.p[1] + v[i + 1], c.p[2] + v[i + 2]), pull = (seed: number) => 5 * noise(x * .027 + seed, z * .027);
      c.uvs.push(round((x + pull(0)) * .13), round((z + pull(40)) * .13));
    }
  }
  wood(kit); valley(kit); floor(kit); stock(kit);
  // (the road and the open land lie flat under everything: no shadow of theirs would ever be seen)
  for (const c of kit.components) if (c.t === 'mesh' && (c.grp === 1 || c.grp === 4)) c.castShadow = false;
  kit.spine();
  kit.finish(FOREST_FINISH);
  kit.checkpoint(452, 2.4 * WIDER, 'The first hollow');
  kit.checkpoint(818, 0, 'The long straight'); // (between the two lanes: a cart goes by it on its way to him)
  kit.checkpoint(1166, -2.4 * WIDER, 'Below the great bend');
  kit.checkpoint(1540, 2.4 * WIDER, 'Out of the trees');
  kit.add({ t: 'clock', p: kit.point(23, 2.4 * WIDER, .02), grp: 8, nm: 'Trial clock' });
  return kit.components;
}

const start = FOREST_ROAD.place(14);
export const LOW_ROAD_FOREST_LEVEL: CustomLevelData = {
  v: 1, name: 'Low Road: Forest', spawn: [start[0], start[1] + .4, start[2]] as Point3, startWarpPad: false, killY: -120,
  alwaysSkate: true, downhill: { halfWidth: HALF, forgiving: [130, 420], traffic: TRAFFIC, earth: '#7c6650' },
  medalTimes: { gold: 67, silver: 75, bronze: 90 },
  sky: 'bryce-golden-hour', keepPlayFog: true,
  atmosphere: {
    backdrop: 'painted sky', fogEnabled: true, fogNear: 24, fogFar: 600, fogColor: '#d9b48c', drawDistance: 900, hazeElevation: .12,
    ambientSky: '#b3bccb', ambientGround: '#77683c', ambientIntensity: 1.2,
    sunColor: '#ffcb8a', sunIntensity: 7.6, sunDirection: [.486, .259, -.835], fillColor: '#9fb0c8', fillIntensity: .35, shadowStrength: 1,
  },
  components: [],
  groups: [
    { id: 1, nm: 'Road', editorOnly: true }, { id: 2, nm: 'Road paint', editorOnly: true }, { id: 3, nm: 'Ground beside the road', editorOnly: true },
    { id: 4, nm: 'The land', editorOnly: true }, { id: 6, nm: 'Trees and undergrowth', editorOnly: true }, { id: 7, nm: 'What stops him', editorOnly: true }, { id: 8, nm: 'Stations and pickups', editorOnly: true }, { id: 9, nm: 'The line of the road', editorOnly: true },
  ],
};
lazySourceField(LOW_ROAD_FOREST_LEVEL, 'components', buildComponents);
