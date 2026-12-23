import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import { shore } from '../../parkKit/shore';
import type { Lava } from './fire';
import { BED, BRIDGE, EAST_COAST, EAST_ROAD, FIRST, PROCESSION, RIM, SECOND, Y, bank, levee, pro, xz, type XZ } from './lines';
import { DARK, PALE, STEPS, level, loop, type Site } from './site';

// THE TERRACES: the river's banks go on up the mountain. Three edges one over the other, each the coping of a wall that stands on
// the next; the Procession comes down through them, a flight and a bank side by side; under them the East Street.

export function terraces(site: Site, { tongue }: Lava): void {
  const { plan } = site, z = plan.zone('Terraces');
  const flights = [0, 26, 52] as const, tops = [RIM, FIRST, SECOND] as const, lows = [Y.first, Y.second, Y.bank] as const, hues = ['lava', 'sun', 'reef'] as const;
  const feet = tops.map((lip, k) => shore(z, `Terrace wall ${k + 1}`, lip, { down: 'left', foot: 5.8, to: lows[k],
    mouths: [{ at: xz(pro(flights[k], 8)), width: 7.4, ease: 4.5, steepest: 33, foot: 5.4, crown: 3.4 }, ...(k === 2 ? [{ at: [57.8, 40.4] as XZ, width: 9, ease: 5, steepest: 33, foot: 6, crown: 3.6 }] : [])],
    gaps: [{ at: xz(pro(flights[k])), width: 9.4 }, ...(k === 2 ? [{ at: [67.8, 69] as XZ, width: 8 }] : [])], paint: () => [k ? 'band-coral' : 'band-lava', hues[k]] }).foot);
  flights.forEach((from, k) => {
    const flight = P.stairs(z, `Flight ${k + 1}`, { at: xz(pro(from)), top: tops[k].points[0][1], way: PROCESSION, width: 7, steps: 32, paint: STEPS });
    for (const r of [-4, 4]) P.hubba(z, `Flight ${k + 1} hubba`, PALE, flight, r, { over: .5, width: 1, before: 2.4, after: 2 });
    P.handrail(z, flight, 0, { paint: 'rail', before: 2, after: 1.6 });
  });
  const rimOf = (a: XZ, b: XZ, y: number): Curve => C.lift(C.offset(C.slice(tongue.right, a, b), 1, 'right'), y), west: Point[] = [[1.4, Y.second, 46], [5.4, Y.second, 36]];
  const w1 = rimOf([-6, 70], [-3, 51], Y.first);
  z.ground('Terrace 1', 'plaza', C.plot(feet[0], C.reverse(w1), FIRST, [46.6, Y.first, 84.6], [47.8, Y.first, 91.9], [39, Y.first, 93], [31, Y.first, 85.5]), [], { spacing: 6 });
  site.keep(level(C.plot(RIM, C.reverse(w1), FIRST, [46.6, 0, 84.6], [47.8, 0, 92], [39, 0, 94], [25, 0, 85]), Y.first));
  z.face('Terrace side', 'stone', w1, Y.second - 6, 'left');
  z.ground('Terrace 2', 'plaza', C.plot(feet[1], ...west, SECOND, [67.9, Y.second, 82.6], [56, Y.second, 86]), [], { spacing: 6 });
  z.face('Terrace side', 'stone', C.curve([feet[1].points[0], ...west, SECOND.points[0]]), 0, 'right');
  site.keep(level(C.plot(FIRST, ...west, SECOND, [67.9, 0, 82.6], [54, 0, 86]), Y.second));
  P.pad(z, 'Terrace pad', { top: 'trim', side: 'stone' }, [36, 46], [3.6, 12], Y.second + .4, Y.second, { yaw: -52 });
  P.ledge(z, 'Terrace seat', PALE, C.lift(C.offset(C.part(FIRST, 34, 52), 4.6, 'right'), Y.first + .55), { width: 1.4, base: Y.first });

  // THE EAST STREET, at the height of the river's bank
  const end = EAST_COAST.points[EAST_COAST.points.length - 1], inner = bank([58.2, 22.7], [-1, 36]), low = levee(Y.bank, 2, 8), s = plan.zone('East street');
  s.ground('East street', 'plaza', C.plot(feet[2], [10.6, 2.7, 25.4], [5.4, 1, 36], [1.4, .1, 46], [-.4, 0, 46.2], [-.4, 0, 42.3], C.reverse(inner), [58.2, Y.bank, 26], [70, Y.bank, 26], [84, Y.bank, 26], end, [88.4, Y.bank, 46], [80, Y.bank, 58], [73.6, Y.bank, 64]), [],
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

  // THE ROADS back up
  EAST_ROAD.forEach((line, k) => { P.strip(z, `East road ${k + 1}`, 'promenade', line, 7, { thick: 9, side: 'stone' }); site.keep(loop(C.offset(line, 3.9, 'left'), C.offset(line, 3.9, 'right')), { slope: 1.6, ledge: .6 }); });
}
