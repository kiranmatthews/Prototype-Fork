import * as C from '../../parkKit/curves';
import { EAST_COAST, SEA, Y, bank } from './lines';
import type { Site } from './site';

// THE ARENA: the river's east basin (its walls belong to the river's one lip), the deck of the finals round it and its stands.

export function arena({ plan }: Site): void {
  const z = plan.zone('Arena'), coast = EAST_COAST, end = coast.points[coast.points.length - 1];
  z.ground('Finals deck', 'promenade', C.plot(bank([71.4, -65], [58.2, 22.7]), [58.2, Y.bank, 26], [70, Y.bank, 26], [84, Y.bank, 26], end, coast), [], { spacing: 7 });
  z.face('East sea wall', 'stone', coast, SEA - 1.5, 'left');
}
