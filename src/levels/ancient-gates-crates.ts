import type { CustomComponent } from '../level';
import { CRATE_SIZE } from '../crateDimensions';

type Box = NonNullable<CustomComponent['kind']>;
type Pattern = 'pair' | 'triangle' | 'crown' | 'wall' | 'row' | 'fan';

// Work in the current crate size (crateLayoutRevision: 1). A formation hangs
// together about its centre, whether it rests on a deck or above a coping.
const tiers: Record<Pattern, number[]> = {
  pair: [2], triangle: [2, 1], crown: [3, 2], wall: [3, 3], row: [4], fan: [4, 3],
};

export function offering(x: number, feet: number, nm: string, pattern: Pattern, cap: Box = 'wood'): CustomComponent[] {
  const boxes: CustomComponent[] = [];
  for (const [level, count] of tiers[pattern].entries()) {
    for (let i = 0; i < count; ++i) {
      boxes.push({
        t: 'crate', nm, kind: 'wood',
        p: [x + (i - (count - 1) / 2) * CRATE_SIZE, feet + level * CRATE_SIZE, 0],
      });
    }
  }
  boxes[boxes.length - 1].kind = cap;
  return boxes;
}
