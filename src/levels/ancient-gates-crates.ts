import type { CustomComponent } from '../level';
import { CRATE_SIZE } from '../crateDimensions';

type Box = NonNullable<CustomComponent['kind']>;
type Pattern = 'pair' | 'triangle' | 'crown' | 'wall' | 'row' | 'fan' | 'arch' | 'stair' | 'chalice' | 'wings';

// Work in the current crate size (crateLayoutRevision: 1). A formation hangs
// together about its centre, whether it rests on a deck or above a coping.
const tiers: Record<Pattern, number[][]> = {
  pair: [[-.5, .5]], triangle: [[-.5, .5], [0]], crown: [[-1, 0, 1], [-.5, .5]],
  wall: [[-1, 0, 1], [-1, 0, 1]], row: [[-1.5, -.5, .5, 1.5]], fan: [[-1.5, -.5, .5, 1.5], [-1, 0, 1]],
  arch: [[-2, 2], [-2, -1, 0, 1, 2]], stair: [[-1.5, -.5, .5, 1.5], [.5, 1.5]],
  chalice: [[0], [-1, 0, 1]], wings: [[-.5, .5], [-1.5, 1.5]],
};

export function offering(x: number, feet: number, nm: string, pattern: Pattern, cap: Box = 'wood'): CustomComponent[] {
  const boxes: CustomComponent[] = [];
  for (const [level, row] of tiers[pattern].entries()) {
    for (const offset of row) {
      boxes.push({
        t: 'crate', nm, kind: 'wood',
        p: [x + offset * CRATE_SIZE, feet + level * CRATE_SIZE, 0],
      });
    }
  }
  boxes[boxes.length - 1].kind = cap;
  return boxes;
}
