import * as C from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import { RIVER, WEST_COAST, bank, levee } from './lines';
import { DARK, PALE, type Site } from './site';

// THE WEST: the plaza on the beach side of the river, one sheet of ground with the lagoon's south shore and the Neck, with a levee
// along the river's high bank; the surf club with its back to the beach.

export function west({ plan }: Site): void {
  const z = plan.zone('West plaza'), coast = WEST_COAST, ground = levee(0);
  z.ground('West plaza', 'plaza', C.plot(bank([-1, 36], [-74.5, -80]), [-78.5, .2, -83], coast, [-85.6, 0, 19], [-84.5, 0, 30], [-84, 0, 52], [-60, 0, 54], [-40, 0, 52], [-20, 0, 50], [-1, 0, 46.5]), [], { spacing: (x, q) => C.reach(RIVER, x, q).distance < 13 ? 2.7 : 6, finest: 2.7, relief: (x, q) => ground(x, q) });
  z.face('West sea wall', 'stone', coast, -3.4, 'right');
  // to skate: a seat that bends like the river, a drift log, a board to manual on, a star
  P.ledge(z, 'Plaza seat', PALE, C.lift(C.spline([[-85.4, 12], [-82.4, 3], [-84.6, -8], [-82, -19], [-85.4, -29]], { step: 1.6 }), .55), { width: 1.5, base: 0 });
  z.rail(C.spline([[-80.5, -36, .5], [-79.2, -44, .75], [-81, -54, .55]], { step: 1.6 }), { paint: 'rail-teal', height: .6 });
  P.pad(z, 'Board', { top: 'yellow', side: 'cream' }, [-86.5, -44], [3.6, 11], .35, 0, { yaw: 8, round: 1.7, edges: 'none' });
  P.mound(z, 'Star', { top: 'basalt', bank: 'basalt-dark' }, C.path(Array.from({ length: 6 }, (_, k) => [-79 + 3.4 * Math.cos((k * 60 + 12) * Math.PI / 180), -8 + 3.4 * Math.sin((k * 60 + 12) * Math.PI / 180), .6] as [number, number, number]), { closed: true, y: 1.1, step: 1 }), { to: 0, steepest: 25, foot: 3, crown: 1.4 });
  P.ledge(z, 'Fire seat', DARK, C.lift(C.offset(C.slice(RIVER, [-24, 41.8], [-50, 39.7]), 5, 'left'), .55), { width: 1.3, base: 0 });
}
