import { arcade } from '../../parkKit/arcade';
import * as C from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import { EAST_COAST, FINALS, GALLERY, SEA, Y } from './lines';
import type { Site } from './site';

// THE GALLERY: a road on arches from the second terrace over the street and along behind the stands, with its feet on the beach;
// the platform at its end that the finals start from: two drops into the arena's northern end; and the east beach under them.

export function gallery({ plan }: Site): void {
  const z = plan.zone('Gallery'), { west, east, north, south, y } = FINALS;
  const sand = (x: number, q: number): number => { const e = C.reach(EAST_COAST, x, q); return x > C.pointAt(EAST_COAST, e.s)[0] ? C.lerp(-.4, SEA - 2, C.ramp(e.distance, 0, 12)) : Y.bank; };
  arcade(z, 'Gallery', GALLERY, { width: 7.4, ground: sand, span: 10.5, inset: [2.5, 0] });
  z.ground('Finals platform', 'deck', C.path([[west, north], [east, north], [east, south], [west, south]], { closed: true, y }), [], { spacing: 5 });
  P.ramp(z, 'Finals drop', 'ply', { closed: false, points: [[west, y, south], [west, y, (north + south) / 2], [west, y, north]] }, { down: 'left', to: Y.bank, steepest: 36, foot: 5.6, crown: 3.4, coping: false, side: 'timber' });
  z.face('Finals platform side', 'timber', C.curve([[west, y, north], [east, y, north], [east, y, south], [west, y, south]]), y - .7, 'left');
  for (const x of [west + 1, (west + east) / 2, east - 1]) for (const q of [north + 1, south - 1]) z.turned('Finals pile', 'timber', [x, q], [[.34, 0], [.28, y - .7 - (SEA - 2)]], { y: SEA - 2, sides: 7 });

  // THE EAST BEACH, and the ramp back up from it
  const b = plan.zone('East beach'), deep = SEA - 2.4, far = C.flow([[79, -72, deep], [94, -71, deep], [106, -58, deep], [108.5, -30, deep], [108.5, -4, deep], [107, 14, deep], [104, 32, deep], [99, 51, deep], [90, 66, deep], [82, 82, deep]], { most: 6 });
  b.ground('East beach', 'sand', C.plot(C.lift(EAST_COAST, .4), [89.4, .4, 47], [80.5, .6, 60], [74, 0, 70], C.reverse(far), [74.4, deep, -72], [73, -.6, -62.2]), [], { spacing: 4.5 });
  P.strip(b, 'Beach ramp', 'deck-pale', C.straight([94.6, Y.bank, 10], [101.4, -.8, -4], 4), 3.4, { thick: .4, side: 'timber' });
}
