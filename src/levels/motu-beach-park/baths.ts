import * as C from '../../parkKit/curves';
import type { Point } from '../../parkKit/curves';
import { painted, shore } from '../../parkKit/shore';
import { crest } from '../../parkKit/wave';
import type { Channels } from './channels';
import { turtle } from './turtle';
import { TURTLE, HULL, FORUM_SHORE, MOUTHS, BATHS, SEA, BOAT, bank, bed, pro, xz, type XZ } from './lines';
import type { Site } from './site';

// THE BATHS: the tidal pools the town drained for the week, one basin that winds through the whole park: its outer bank from end to
// end, its bed, the shores of the three islands in it (the turtle, the forum, the long boat), and the breakwater, the wave its northern
// bank stands up into. Its walls are the town's pale concrete, tiled in one blue line under their coping; its floor is pool green, and a
// deeper green where it lies deeper.

export function baths(site: Site, { channel }: Channels): void {
  const { plan } = site;
  const z = plan.zone('Baths'), depth = (p: Point): number => p[1] - bed(p[0], p[2]), to = (_: number, p: Point): number => bed(p[0], p[2]);
  // (the coping of its first and of its last stretch goes on up the storm channel: one coping from the west landing to the breakwater)
  const outer = shore(z, 'Baths', BATHS, { down: 'right', to, foot: (_, p) => Math.max(.6, depth(p) * .9), steepest: 78, mouths: Object.values(MOUTHS), mouthPaint: 'pool-floor', gaps: [{ at: xz(pro(89.4)), width: 11 }, { at: [-75.7, -73], width: 13 }],
    lead: C.part(channel.left, C.lengthOf(channel.left) * .07, 1e3), tail: C.reverse(C.part(channel.right, C.lengthOf(channel.right) * .06, 1e3)),
    paint: () => ['tile', 'concrete'] });
  // THE TURTLE lies in it: its whole outline is one coping, laid back at the nose, the tail and the hind flippers
  const t = turtle(plan.zone('Turtle'), 'The Turtle', { at: TURTLE.at, way: TURTLE.way, y: 0, size: TURTLE.size });
  const rim = shore(z, 'Turtle shore', t.lip, { down: 'out', to, foot: (_, p) => Math.max(.5, depth(p) * .84), mouths: t.mouths.map(m => ({ ...m, at: [m.at[0], m.at[1]] as XZ })), least: 1.6, mouthPaint: 'pool-floor', paint: () => ['tile', 'pool'] });
  // THE FORUM's shore: stone, with point bars let into its low western side where one rides up on it
  const isle = shore(z, 'Forum shore', FORUM_SHORE, { down: 'out', to, foot: (_, p) => Math.max(.8, depth(p) * .9), steepest: 78, gaps: [{ at: xz(pro(111)), width: 9 }], mouthPaint: 'granite', mouths: [
    { at: [-5.6, -30.6], width: 10, ease: 5, steepest: 30, foot: 5, crown: 3.4 }, { at: [-22, -50], width: 11, ease: 5, steepest: 28, foot: 5, crown: 3.4 }, { at: [-37.6, -66.4], width: 6, ease: 4, steepest: 30, foot: 5, crown: 3.4 },
    { at: [37.3, -68.9], width: 11, ease: 5, steepest: 33, foot: 7, crown: 1.4 },
  ], paint: () => ['tile', 'stone-pale'] });
  // THE LONG BOAT: a boat-shaped spine of timber whose two gunwales are its copings
  const canoe = shore(z, 'Long Boat hull', HULL, { down: 'out', to, foot: (_, p) => depth(p) * .85, band: .5, divide: null, paint: () => ['deck-pale', 'timber'] });
  z.ground('Long Boat', 'deck', HULL, [], { spacing: 2 });
  // (at each end its stem stands up a little out of a sill level with the gunwales: whoever grinds round the bow comes over it to the other side)
  const a = BOAT.way * Math.PI / 180, on = (m: number): Point => [BOAT.at[0] + Math.sin(a) * m, .7, BOAT.at[1] - Math.cos(a) * m];
  for (const s of [1, -1]) z.loft('Long Boat stem', 'timber', C.curve([12.2, 13.3, 14.1, 15].map(m => on(m * s))), q => { const up = .24 + 1.5 * Math.max(0, (q - .3) / .7) ** 1.3, w = .24 - .1 * q; return [[w, q * .6 - .2], [w * .6, up], [-w * .6, up], [-w, q * .6 - .2]]; });
  // its bed: the shallow and the deep part meet along two drawn lines
  const cut = (a: XZ, b: XZ, bow: number) => {
    const p = C.corner(isle.foot, a), e = C.corner(outer.foot, b), long = Math.hypot(e[0] - p[0], e[2] - p[2]), u = (e[0] - p[0]) / long, v = (e[2] - p[2]) / long, off = (m: number): number => bow * Math.sin(C.clamp(m / long, 0, 1) * 2 * Math.PI);
    const line = C.curve(Array.from({ length: 17 }, (_, i): Point => { const m = long * i / 16, x = p[0] + u * m - v * off(m), q = p[2] + v * m + u * off(m); return [x, bed(x, q), q]; }));
    return { line, over: (x: number, q: number): number => u * (q - p[2]) - v * (x - p[0]) - off(u * (x - p[0]) + v * (q - p[2])) };
  }, west = cut([-34, -76], [-58, -90], 3.4), east = cut([48, -34], [46.4, -9], -2.6);
  painted(z, 'Baths', { closed: true, points: outer.foot.points }, [rim.foot, isle.foot, canoe.foot], { spacing: (x, q) => q < -70 ? x > -44 ? 8 : 3.6 : x > 3 && x < 46 && q > -36 ? 2 : 3, finest: 2, lines: [west.line, east.line], relief: (x, q) => bed(x, q) },
    (x, q) => q < -70 && west.over(x, q) > 0 || x > 44 && east.over(x, q) < 0 || x > 44 && q < -60 ? 'pool-deep' : 'pool-floor');

  // THE BREAKWATER: what stands behind the lip of the northern bank, a long white shell of concrete that leans in over the walk, and is thrown right over the lip where it ends at the arena
  const lip = bank([-75, -78], [71.9, -59.5]), along = (x: number, q: number): number => C.reach(lip, x, q).s;
  crest(plan.zone('Breakwater'), 'Breakwater', lip, { to: bed(0, -90), sea: SEA, crest: (_, p) => 1.1 + Math.max(0, p[1] - 2) * .34, curl: { from: along(54, -96), to: along(71, -64.5), radius: 5, turn: 195, ease: 8 } });
}
