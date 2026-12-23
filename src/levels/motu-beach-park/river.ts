import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import { onWall } from '../../parkKit/pictures';
import { painted, roomy, shore, stripe } from '../../parkKit/shore';
import type { Surface } from '../../parkKit/surfaces';
import { crest } from '../../parkKit/wave';
import type { Lava } from './fire';
import { honu } from './honu';
import { delta } from './lava';
import { BED, HONU, HULL, KETTLE, MARAE_SHORE, MOUTHS, ORBIT, RAPIDS, RIVER, SEA, TEMPLE, WAKA, bank, bed, pro, xz, type XZ } from './lines';
import type { Site } from './site';

// THE RIVER: its outer bank from end to end, its bed, the shores of its three islands (the Great Honu, the Marae, the Waka),
// and The Break, the wave its northern bank stands up into.

/** Its one wall changes its colour where one district ends and the next begins, with a joint of white between them: up to here, so. */
const REACHES: readonly (readonly [until: XZ, band: string, wall: string])[] = [[[-27.4, -32.5], 'band', 'lagoon'], [[-76, -71], 'band-coral', 'reef'], [[72, -59], 'band', 'wave'], [[42.4, -3.4], 'band-coral', 'sun'], [[2, -14.6], 'band-coral', 'reef'], [xz(RIVER.points[RIVER.points.length - 1]), 'band', 'lagoon']];
const coat = (): (p: Point, i: number) => readonly [string, string] => {
  const at = C.distances(RIVER), ends = REACHES.map(([q]) => at[C.nearest(RIVER, q[0], q[1])]);
  return (p, i) => {
    if (ends.slice(0, -1).some(e => Math.abs(at[i] - e) < 1.15)) return ['white', 'white'];
    if (Math.abs(p[0] - MOUTHS.south.at[0]) < 8.6 && p[2] > 36) return ['band-lava', 'lava'];
    const k = ends.findIndex(e => at[i] <= e + .01), [, band, wall] = REACHES[k < 0 ? REACHES.length - 1 : k]; return [band, wall];
  };
};

/** A flat disc of paint. */
const disc = (x: number, q: number, r: number, y: number, n = 28): Surface => ({ positions: [x, y, q, ...Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 2 * Math.PI) * r, y, q + Math.sin(i / n * 2 * Math.PI) * r]).flat()], normals: Array.from({ length: n + 1 }, () => [0, 1, 0]).flat(), uvs: Array.from({ length: (n + 1) * 2 }, () => 0), indices: Array.from({ length: n }, (_, i) => [0, (i + 1) % n + 1, i + 1]).flat() });

export function river(site: Site, { snake, tongue }: Lava): void {
  const { plan } = site;
  const z = plan.zone('River'), depth = (p: Point): number => p[1] - bed(p[0], p[2]), to = (_: number, p: Point): number => bed(p[0], p[2]);
  // (the coping of its first and of its last stretch goes on up the snake: one coping from the west landing to the wave)
  const outer = shore(z, 'River', RIVER, { down: 'right', to, foot: (_, p) => Math.max(.6, depth(p) * .9), steepest: 78, mouths: Object.values(MOUTHS), mouthPaint: 'lagoon-floor', gaps: [{ at: xz(pro(89.4)), width: 11 }, { at: [-75.7, -73], width: 13 }],
    lead: C.part(snake.left, C.lengthOf(snake.left) * .07, 1e3), tail: C.reverse(C.part(snake.right, C.lengthOf(snake.right) * .06, 1e3)),
    paint: coat() });
  delta(site, tongue, outer.made.surfaces);
  // THE GREAT HONU lies in it: his whole outline is one coping, laid back at his nose, his tail and his hind flippers
  const t = honu(plan.zone('Honu'), 'The Great Honu', { at: HONU.at, way: HONU.way, y: 0, size: HONU.size });
  const turtle = shore(z, 'Honu shore', t.lip, { down: 'out', to, foot: (_, p) => Math.max(.5, depth(p) * .84), mouths: t.mouths.map(m => ({ ...m, at: [m.at[0], m.at[1]] as XZ })), least: 1.6, mouthPaint: 'lagoon-floor', paint: () => ['band-lava', 'lagoon'] });
  // THE MARAE's shore: masonry, with point bars let into its low western side where one rides up on it
  const isle = shore(z, 'Marae shore', MARAE_SHORE, { down: 'out', to, foot: (_, p) => Math.max(.8, depth(p) * .9), steepest: 78, gaps: [{ at: xz(pro(111)), width: 9 }], mouthPaint: 'basalt', mouths: [
    { at: [-5.6, -30.6], width: 10, ease: 5, steepest: 30, foot: 5, crown: 3.4 }, { at: [-22, -50], width: 11, ease: 5, steepest: 28, foot: 5, crown: 3.4 }, { at: [-37.6, -66.4], width: 6, ease: 4, steepest: 30, foot: 5, crown: 3.4 },
    { at: [37.3, -68.9], width: 11, ease: 5, steepest: 33, foot: 7, crown: 1.4 },
  ], paint: p => p[0] > -18 && p[2] < -60 || p[0] > 14 ? ['band', 'stone-pale'] : ['band', 'stone'] });
  // (its long north wall looks at the great wave: the wave looks back)
  for (const [name, x, wide, tall] of [['mural-wave', 10, 18, 4.8], ['mural-arm', -9, 9.6, 5]] as const) onWall(z, 'Marae mural', name, MARAE_SHORE, { down: 'out', to, foot: (_, p) => Math.max(.8, depth(p) * .9), steepest: 78 }, { at: C.reach(MARAE_SHORE, x, -70).s, wide, tall, top: .8, lift: .07 });
  // THE WAKA: a canoe whose two gunwales are the copings of a spine
  const canoe = shore(z, 'Waka hull', HULL, { down: 'out', to, foot: (_, p) => depth(p) * .85, band: .5, divide: null, paint: p => ['band-coral', Math.hypot(p[0] - WAKA.at[0], p[2] - WAKA.at[1]) > 10 ? 'timber' : 'carved'] }); // (carved between two plain bows: round their edges the carving would be drawn out)
  z.ground('Waka', 'deck', HULL, [], { spacing: 2 });
  const a = WAKA.way * Math.PI / 180;
  for (const [s, h] of [[1, 5.6], [-1, 7.4]] as const) {
    const e: XZ = [WAKA.at[0] + Math.sin(a) * 12.2 * s, WAKA.at[1] - Math.cos(a) * 12.2 * s], n = C.straight([e[0], .7, e[1]], [e[0] + Math.sin(a) * 3.4 * s, .7, e[1] - Math.cos(a) * 3.4 * s], 1.1);
    z.loft('Waka post', 'carved', n, q => { const up = h * (.35 + .65 * q ** .6), w = .3 - .16 * q; return [[w, q * .6 - .2], [w * .6, up], [-w * .6, up], [-w, q * .6 - .2]]; });
  }
  // its bed: the lagoon's green water and the wave's deep blue meet along two drawn lines, each in an S, as one tide runs into another
  const cut = (a: XZ, b: XZ, bow: number) => {
    const p = C.corner(isle.foot, a), e = C.corner(outer.foot, b), long = Math.hypot(e[0] - p[0], e[2] - p[2]), u = (e[0] - p[0]) / long, v = (e[2] - p[2]) / long, off = (m: number): number => bow * Math.sin(C.clamp(m / long, 0, 1) * 2 * Math.PI);
    const line = C.curve(Array.from({ length: 17 }, (_, i): Point => { const m = long * i / 16, x = p[0] + u * m - v * off(m), q = p[2] + v * m + u * off(m); return [x, bed(x, q), q]; }));
    return { line, over: (x: number, q: number): number => u * (q - p[2]) - v * (x - p[0]) - off(u * (x - p[0]) + v * (q - p[2])) };
  }, west = cut([-34, -76], [-58, -90], 3.4), east = cut([48, -34], [46.4, -9], -2.6);
  painted(z, 'River', { closed: true, points: outer.foot.points }, [turtle.foot, isle.foot, canoe.foot], { spacing: (x, q) => q < -70 ? 3.6 : x > 3 && x < 46 && q > -36 ? 2 : 3, finest: 2, lines: [west.line, east.line], relief: (x, q) => bed(x, q) },
    (x, q) => q < -70 && west.over(x, q) > 0 || x > 44 && east.over(x, q) < 0 || x > 44 && q < -60 ? 'wave-deep' : 'lagoon-floor');
  // THE CURRENT, drawn on it: two rings that cross under the turtle's nose, and an eddy wherever one turns
  const c = plan.zone('Current'), draw = (line: Curve, wide: number, side = 0): void => stripe(c, 'Current', 'foam', C.lift(side ? C.offset(line, side, 'right') : line, (_, p) => { const y = bed(p[0], p[2]); return y > BED + .01 ? y + .05 : y; }), wide, .02);
  // (they rest where they would be in the way or have no room: the temple's over the Rapids, whose crests show the way, the turtle's where it
  // would run into the temple's and where the fire comes in)
  const strands = ({ points: p }: Curve, rests: (p: Point) => boolean): Curve[] => {
    const k = p.findIndex((q, i) => !rests(q) && rests(p[(i + p.length - 1) % p.length])), out: Point[][] = [];
    [...p.slice(k), ...p.slice(0, k)].forEach((q, i, r) => { if (rests(q)) return; if (!i || rests(r[i - 1])) out.push([]); out[out.length - 1].push(q); }); return out.map(points => ({ closed: false, points }));
  };
  const [temple, orbit] = [TEMPLE, ORBIT].map(line => roomy(line, [outer.foot, turtle.foot, isle.foot, canoe.foot], 1.5));
  for (const ring of [...strands(temple, ([x, , q]) => q > -36 && x > RAPIDS.from - 1.5 && x < RAPIDS.from + RAPIDS.count * RAPIDS.long + 4.2), ...strands(orbit, p => C.reach(temple, p[0], p[2]).distance < 3.4 || p[0] > -32 && p[0] < -1 && p[2] > 17)]) { draw(ring, .5); draw(ring, .2, .85); draw(ring, .2, -.85); }
  for (const [x, q, r, from] of [[KETTLE.at[0] + .9, KETTLE.at[1] - .6, 4.4, 40], [-62, -77, 3.6, 0]] as const) draw({ closed: false, points: Array.from({ length: 72 }, (_, i) => { const k = i / 71, t = from * Math.PI / 180 + k * Math.PI * 5; return [x + Math.cos(t) * r * k ** .8, BED, q + Math.sin(t) * r * k ** .8] as Point; }) }, .32);
  // where the finals' water comes down into it, it runs out over the bed as a wave does on the sand, with a line of foam round it and what is left of another
  const wash = C.spline([[67.5, -57.6], [65, -58.6], [62.4, -58.4], [60, -57.7], [58.3, -56.5], [57.6, -55], [58.4, -53.7], [58.9, -53.1], [57.6, -52.6], [55.9, -51.6], [55.3, -50.1], [56.3, -48.9], [57.9, -48.3], [58.3, -47.6], [57.5, -46.7], [57.9, -45.4], [59.6, -44.6], [62, -44.2], [64.6, -44.2], [67.5, -45]], { closed: true, step: .5, y: BED + .04 });
  z.ground('River', 'lagoon-floor', wash, [], { spacing: 1e3, solid: false, shadow: false }); stripe(c, 'Current', 'foam', wash, .44, .02);
  for (const line of [[[61.4, -57], [59.9, -56.3], [59.2, -55.1], [60, -53.9]], [[58.9, -51.8], [57.3, -51], [56.8, -50], [57.9, -49.4]], [[60, -47.3], [59.4, -46.4], [60.3, -45.8], [61.8, -45.6]]] as const) stripe(c, 'Current', 'foam', C.spline(line, { step: .5, y: BED + .04 }), .18, .02);
  // the crests of the Rapids, from wall to wall
  for (let k = 0; k < RAPIDS.count; k++) {
    const x = RAPIDS.from + (k + .5) * RAPIDS.long, near = (line: Curve, ok: (q: number) => boolean): number[] => line.points.filter(p => Math.abs(p[0] - x) < 2.4 && ok(p[2])).map(p => p[2]);
    const north = Math.max(...near(isle.foot, q => q > -36)) + .5, south = Math.min(...near(outer.foot, q => q < -4 && q > -30)) - .5;
    for (const [o, w] of [[0, .7], [-1.5, .28], [1.5, .28]] as const) draw({ closed: false, points: Array.from({ length: 9 }, (_, i) => [x + o + 1.1 * Math.sin(i / 8 * Math.PI), BED, C.lerp(north, south, i / 8)] as Point) }, w);
  }
  c.put('Sun', 'sun-floor', disc(58, 4, 7.4, BED + .03), { solid: false, shadow: false }); c.put('Sun', 'yellow', disc(58, 4, 3.4, BED + .05), { solid: false, shadow: false });

  // THE BREAK: what stands behind the lip of the northern bank, and is thrown over it where it breaks into the arena
  const lip = bank([-75, -78], [71.9, -59.5]), along = (x: number, q: number): number => C.reach(lip, x, q).s;
  crest(plan.zone('The Break'), 'Break', lip, { to: bed(0, -90), sea: SEA, crest: (_, p) => 1.1 + Math.max(0, p[1] - 2) * .34, curl: { from: along(54, -96), to: along(71, -64.5), radius: 5, turn: 195, ease: 8 } });
}
