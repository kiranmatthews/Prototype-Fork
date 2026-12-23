import * as C from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import type { Lava } from './fire';
import { RIVER, RIVER_ENDS, SEA, WEST_COAST, bank, levee } from './lines';
import { DARK, PALE, type Site } from './site';

// THE WEST: the plaza on the beach side of the river, one sheet of ground with the Neck, with a levee along the river's high bank;
// the surf club with its back to the beach; and the west beach, sand that runs out under the sea.

export function west({ plan }: Site, { snake }: Lava): void {
  const z = plan.zone('West plaza'), coast = WEST_COAST, ground = levee(0), lip = snake.left, edge = C.part(C.offset(lip, .7, 'left'), C.lengthOf(lip) * .76, 1e3);
  z.ground('West plaza', 'plaza', C.plot(bank(RIVER_ENDS.west, [-74.5, -80]), [-78.5, .2, -83], coast, [-91, 0, 24], [-92.6, 0, 32], [-93.4, 0, 42], C.lift(edge, (_, p) => Math.min(p[1] - .02, ground(p[0], p[2])))), [],
    { spacing: (x, q) => C.reach(RIVER, x, q).distance < 13 ? 2.7 : 6, finest: 2.7, relief: (x, q, y) => q > 20 ? y : ground(x, q) });
  z.face('West sea wall', 'stone', coast, -3.4, 'right');
  // to skate: a seat that bends like the river, a drift log, a board to manual on, a star
  P.ledge(z, 'Plaza seat', PALE, C.lift(C.spline([[-87, 13], [-84.6, 4], [-86.4, -7], [-84, -18], [-86.6, -29]], { step: 1.6 }), .55), { width: 1.5, base: -.1 });
  z.rail(C.spline([[-80.5, -36, .5], [-79.2, -44, .75], [-81, -54, .55]], { step: 1.6 }), { paint: 'rail-teal', height: .6 });
  P.pad(z, 'Board', { top: 'yellow', side: 'cream' }, [-86.5, -44], [3.6, 11], .35, 0, { yaw: 8, round: 1.7, edges: 'none' });
  P.mound(z, 'Star', { top: 'basalt', bank: 'basalt-dark' }, C.path(Array.from({ length: 6 }, (_, k) => [-79 + 3.4 * Math.cos((k * 60 + 12) * Math.PI / 180), -8 + 3.4 * Math.sin((k * 60 + 12) * Math.PI / 180), .6] as [number, number, number]), { closed: true, y: 1.1, step: 1 }), { to: 0, steepest: 25, foot: 3, crown: 1.4 });
  P.ledge(z, 'Fire seat', DARK, C.lift(C.offset(C.slice(RIVER, [-23, 41.8], [-45, 41]), 5, 'left'), .55), { width: 1.3, base: 0 });

  // THE WEST BEACH
  const b = plan.zone('West beach'), deep = SEA - 2.4, far = C.flow([[-74.5, -94, deep], [-86, -90, deep], [-101, -70, deep], [-107, -46, deep], [-107, -20, deep], [-107, 5, deep], [-107, 24, deep], [-108, 40, deep]], { most: 6 });
  b.ground('West beach', 'sand', C.plot(C.lift(coast, -.5), [-97, -.6, 34], [-98.6, -.6, 44], C.reverse(far)), [], { spacing: 4, relief: (_, q, y) => y + .25 * Math.sin(q * .22) * C.ramp(y, SEA - 1, -1) });
  for (const [x, q, h] of [[-90, 14, 12], [-90.6, -36, 14], [-88.6, -56, 12]] as const) z.palm([x, 0, q], h);
}
