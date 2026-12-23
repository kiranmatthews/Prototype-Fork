import * as C from '../../parkKit/curves';
import type { Curve } from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import { BED, BRIDGE, EAST_COAST, SECOND, Y, bank, levee, pro, xz } from './lines';
import { DARK, PALE, level, type Site } from './site';

// THE EAST STREET: a plaza at the height of the river's bank, between the lowest terrace wall, the lagoon and the arena, and the
// bridge that carries the Procession over the river's east arm.

/** `wall` is the foot of the terrace wall behind it. */
export function street(site: Site, wall: Curve): void {
  const { plan } = site, end = EAST_COAST.points[EAST_COAST.points.length - 1], inner = bank([58.2, 22.7], [-1, 36]), low = levee(Y.bank, 2, 8), s = plan.zone('East street');
  s.ground('East street', 'plaza', C.plot(wall, [10.6, 2.7, 25.4], [5.4, 1, 36], [1.4, .1, 46], [-.4, 0, 46.2], [-.4, 0, 42.3], C.reverse(inner), [58.2, Y.bank, 26], [70, Y.bank, 26], [84, Y.bank, 26], end, [88.4, Y.bank, 46], [80, Y.bank, 58], [73.6, Y.bank, 66], [70, Y.bank, 76]), [],
    { spacing: 4, relief: (x, q, y) => x < 11 && q > 16 ? y : C.lerp(low(x, q), y, q > 6 && x < 16 ? C.ramp(q, 6, 16) : 0) });
  site.keep(level(C.plot(SECOND, [10.6, 0, 25.4], [5.4, 0, 36], [1.4, 0, 46], C.reverse(inner), [88.6, 0, 24], [89, 0, 40], [84, 0, 52], [76, 0, 64]), Y.bank));
  // the bridge over the river's east arm
  const way = (from: number, to: number, step: number): Curve => C.straight(pro(from, 0, Y.bank), pro(to, 0, Y.bank), step);
  P.strip(s, 'Bridge', 'deck', way(BRIDGE.from, BRIDGE.to, 6), BRIDGE.half * 2, { thick: .55, side: 'timber' });
  for (const k of [-1, 1]) s.rail(C.raise(C.offset(way(BRIDGE.from - 3, BRIDGE.to + 3, 30), k * (BRIDGE.half - .35), 'right'), .7), { paint: 'rail-navy', height: .7, posts: 3 });
  for (const q of [95.5, 105]) for (const r of [-3, 3]) s.turned('Bridge pile', 'timber', xz(pro(q, r)), [[.34, 0], [.28, Y.bank - .5 - BED]], { y: BED, sides: 7 });
  // to skate in the street: a hip of basalt between four ways, an altar to grind on the way to the bridge
  P.mound(s, 'Hip', { top: 'basalt', bank: 'basalt-dark' }, C.path([[27.5, 4, 1.5], [37, .5, 1.5], [39.5, 7, 1.5], [30, 10.5, 1.5]], { closed: true, y: Y.bank + 1.5, step: 1.2 }), { to: Y.bank, steepest: 26, foot: 3.6, crown: 1.6 });
  P.ledge(s, 'Hip ledge', DARK, C.lift(C.straight([30.6, 0, 6.4], [36.6, 0, 4.2], 9), Y.bank + 2.05), { width: 1.2, base: Y.bank + 1.5 });
  P.ledge(s, 'Altar', PALE, C.lift(C.straight(pro(72, -4), pro(83, -4), 20), Y.bank + .6), { width: 1.6, base: Y.bank });
  for (const [x, y, q, h] of [[8.4, 3, 15, 12], [44.4, 3.2, 27, 12], [84, 3.2, 30, 12]] as const) s.palm([x, y, q], h);
}
