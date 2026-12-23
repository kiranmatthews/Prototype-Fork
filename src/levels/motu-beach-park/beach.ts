import * as C from '../../parkKit/curves';
import { EAST_COAST, SEA, WEST_COAST } from './lines';
import type { Site } from './site';

// THE BEACH: sand along both sides of the island, that runs out under the sea.

export function beach({ plan }: Site): void {
  const z = plan.zone('Beach'), w = C.lift(WEST_COAST, -.5), deep = SEA - 2.4;
  const far = C.flow([[-74.5, -94, deep], [-86, -90, deep], [-101, -70, deep], [-107, -46, deep], [-107, -20, deep], [-107, 5, deep], [-107, 24, deep], [-108, 40, deep]], { most: 6 });
  z.ground('West beach', 'sand', C.plot(w, [-97, -.6, 34], [-98.6, -.6, 44], C.reverse(far)), [], { spacing: 4, relief: (_, q, y) => y + .25 * Math.sin(q * .22) * C.ramp(y, SEA - 1, -1) });
  const e = C.lift(EAST_COAST, .4), farE = C.flow([[79, -72, deep], [94, -71, deep], [106, -58, deep], [108.5, -30, deep], [108.5, -4, deep], [107, 14, deep], [104, 32, deep], [99, 51, deep], [90, 66, deep], [82, 82, deep]], { most: 6 });
  z.ground('East beach', 'sand', C.plot(e, [89.4, .4, 47], [80.5, .6, 60], [74, 0, 70], C.reverse(farE)), [], { spacing: 4.5 });
  for (const [x, q, y, h] of [[-90, 14, 0, 12], [-90.6, -36, 0, 14], [-88.6, -56, 0, 12], [-34, 49, 0, 12], [8.4, 15, 3, 12], [88, 12, 3.2, 13], [90, -57, 3.2, 12], [84, 30, 3.2, 12], [21, -33.6, 3.2, 11], [-13, -67.4, 3.2, 11], [44.4, 27, 3.2, 12], [64, 74, 9.6, 11], [40, 84, 16, 10]] as const) z.palm([x, y, q], h);
}
