import * as C from '../../parkKit/curves';
import { EAST_COAST, SEA, Y, bank, levee } from './lines';
import type { Site } from './site';

// THE ARENA: the river's east basin (its walls belong to the river's one lip), the deck of the finals beside it, that comes up to
// the Crown, and its stands.

export function arena({ plan }: Site): void {
  const z = plan.zone('Arena'), coast = EAST_COAST, end = coast.points[coast.points.length - 1], up = levee(Y.bank, 3.5, 6);
  z.ground('Finals deck', 'promenade', C.plot(bank([71.9, -59.5], [58.2, 22.7]), [58.2, Y.bank, 26], [70, Y.bank, 26], [84, Y.bank, 26], end, coast), [], { spacing: (x, q) => x < 84 && q > -46 && q < -2 ? 2.6 : 7, finest: 2.6, relief: (x, q, y) => q > 0 || q < -46 ? y : up(x, q) });
  z.face('East sea wall', 'stone', coast, SEA - 1.5, 'left');
  for (const [x, y, q, h] of [[88, 3.2, 12, 13]] as const) z.palm([x, y, q], h);
}
