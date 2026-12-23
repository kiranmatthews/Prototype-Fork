import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import { shore } from '../../parkKit/shore';
import type { Lava } from './fire';
import { EAST_ROAD, FIRST, GALLERY, PROCESSION, RIM, SECOND, Y, pro, xz, type XZ } from './lines';
import { PALE, STEPS, level, loop, type Site } from './site';

// THE TERRACES: the river's banks go on up the mountain. Three edges one over the other, each the coping of a wall that stands on
// the next; the Procession comes down through them, a flight and a bank side by side.

/** Returns the foot of the lowest wall: the street is laid up to it. */
export function terraces(site: Site, { tongue }: Lava): Curve {
  const { plan } = site, z = plan.zone('Terraces');
  const flights = [0, 26, 52] as const, tops = [RIM, FIRST, SECOND] as const, lows = [Y.first, Y.second, Y.bank] as const, hues = ['lava', 'sun', 'reef'] as const;
  const feet = tops.map((lip, k) => shore(z, `Terrace wall ${k + 1}`, lip, { down: 'left', foot: 5.8, to: lows[k],
    mouths: [{ at: xz(pro(flights[k], 8)), width: 7.4, ease: 4.5, steepest: 33, foot: 5.4, crown: 3.4 }, ...(k === 2 ? [{ at: [58.6, 40.5] as XZ, width: 9, ease: 5, steepest: 33, foot: 6, crown: 3.6 }] : k === 1 ? [{ at: [58.8, 78] as XZ, width: 8.4, ease: 6, steepest: 34, foot: 5.4, crown: 3.4 }] : [])],
    gaps: [{ at: xz(pro(flights[k])), width: 9.4 }, ...(k === 2 ? [{ at: [68, 68] as XZ, width: 14 }, { at: xz(GALLERY.points[0]), width: 8.4 }] : [])], paint: () => [k ? 'band-coral' : 'band-lava', hues[k]] }).foot);
  flights.forEach((from, k) => {
    const flight = P.stairs(z, `Flight ${k + 1}`, { at: xz(pro(from)), top: tops[k].points[0][1], way: PROCESSION, width: 7, steps: 32, paint: STEPS });
    for (const r of [-4, 4]) P.hubba(z, `Flight ${k + 1} hubba`, PALE, flight, r, { over: .5, width: 1, before: 2.4, after: 2 });
    P.handrail(z, flight, 0, { paint: 'rail', before: 2, after: 1.6 });
  });
  const rimOf = (a: XZ, b: XZ, y: number): Curve => C.lift(C.offset(C.slice(tongue.right, a, b), 1, 'right'), y), west: Point[] = [[1.4, Y.second, 46], [5.4, Y.second, 36]];
  const w1 = rimOf([-6, 70], [-3, 51], Y.first);
  z.ground('Terrace 1', 'plaza', C.plot(feet[0], C.reverse(w1), FIRST, [65.2, Y.first, 81.4], [62.4, Y.first, 86], [57.2, Y.first, 84], [55.6, Y.first, 87.4], [51.4, Y.first, 90.6], [46, Y.first, 91.4], [38, Y.first, 89.6], [30.4, Y.first, 86]), [], { spacing: 6 });
  site.keep(level(C.plot(RIM, C.reverse(w1), FIRST, [66, 0, 81.4], [62.4, 0, 87], [51.4, 0, 91], [38, 0, 90], [25, 0, 85]), Y.first));
  z.face('Terrace side', 'stone', w1, Y.second - 6, 'left');
  z.ground('Terrace 2', 'plaza', C.plot(feet[1], ...west, SECOND, [68.4, Y.second, 77.4]), [], { spacing: 6 });
  z.face('Terrace side', 'stone', C.curve([feet[1].points[0], ...west, SECOND.points[0]]), 0, 'right');
  site.keep(level(C.plot(FIRST, ...west, SECOND, [68.4, 0, 78]), Y.second));
  P.pad(z, 'Terrace pad', { top: 'trim', side: 'stone' }, [36, 46], [3.6, 12], Y.second + .4, Y.second, { yaw: -52 });
  P.ledge(z, 'Terrace seat', PALE, C.lift(C.offset(C.part(FIRST, 34, 52), 4.6, 'right'), Y.first + .55), { width: 1.4, base: Y.first });

  // THE ROADS back up
  EAST_ROAD.forEach((line, k) => { P.strip(z, `East road ${k + 1}`, 'promenade', line, 7, { thick: 9, side: 'stone' }); site.keep(loop(C.offset(line, 3.9, 'left'), C.offset(line, 3.9, 'right')), { slope: 1.6, ledge: .6 }); });
  for (const [x, y, q, h] of [[64, 9.6, 74, 11], [40, 16, 84, 10]] as const) z.palm([x, y, q], h);
  return feet[2];
}
