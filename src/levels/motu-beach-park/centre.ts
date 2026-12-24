import * as C from '../../parkKit/curves';
import type { Stand, Zone } from '../../parkKit/plan';
import { BEND, STREET, TOWN, beside, ground } from './coast';
import { woods } from './props/green';
import { parking } from './props/harbour';
import { library, townHall } from './props/houses';
import { treePit } from './props/street';
import { framed, type Place } from './props/town';
import type { Site } from './site';

// THE TOWN'S MIDDLE, where the boulevard leaves the beach and bends round the hill: the town hall across the street from the head of the
// promenade, its clock tower over the high road, a library at the other bend, and the houses up the valley behind them. The stretch of
// the street straight behind the hill is seen from nowhere in the park: nothing stands there.

/** The town hall: its front lies along the street where that bends, its tower at the end towards the beach. */
const HALL: Place = [-115, TOWN.street, 162, 45];

export function centre(site: Site): void {
  hall(site.plan.zone('Town hall'));
  street(site, site.plan.zone('Town street'));
  valley(site, site.plan.zone('Town valley'));
}

/** The town hall behind its court: paving from the street to its steps, and two rows of trees with the way to its door between them. */
function hall(z: Zone): void {
  const at = framed(HALL), edge = C.lift(C.offset(C.part(STREET, 336, 412), 8.5, 'right'), TOWN.street + .03);
  townHall(z, 'Town hall', HALL, { mirror: true });
  z.ground('Town hall court', 'plaza', C.plot(edge, at([-30, .03, 15]), at([31, .03, 15])), [], { spacing: 1e3, ward: true, shadow: false });
  const trees: Stand[] = [];
  for (const o of [23.4, 31]) for (const r of [-28.5, -20.5, -12.5, 3.5, 11.5, 19.5, 27.5]) { const [x, , q] = at([r - .5, 0, o]); if (C.reach(STREET, x, q).distance > 11.4) trees.push([x, TOWN.street + .03, q, 45]); }
  z.repeat(trees, (q, [x, y, pz, faces]) => treePit(q, 'Court tree', [x, y, pz, faces], { tree: 'round', rise: 9.4, size: 2.8, kerb: .12, solid: false }));
}

/** The street round the hill, as far as it is seen from the park: trees and lamps along its pavements, parked cars, and what stands behind them. */
function street(site: Site, z: Zone): void {
  const side = (from: number, to: number, every: number, off: number, k: 'left' | 'right', use: (p: Stand) => void): void => { const n = Math.round((to - from) / every); for (let i = 0; i <= n; i++) use(beside(STREET, from + (to - from) * i / n, off, k)); };
  // (trees on the town's side only: on the other the hill comes down over the pavement, and there is no room for one before the library's steps)
  for (const [from, to] of [[324, 408], [512, 524.7], [550, 588]] as const) side(from, to, 12, 7.4, 'right', ([x, y, q]) => z.round([x, y, q], 9, x * 13));
  for (const [from, to, k] of [[330, 402, 'right'], [518, 582, 'right'], [518, BEND.east - 10, 'left']] as const) side(from, to, 24, 5.2, k, p => site.town.stand('lamp', p));
  for (const [from, to, k] of [[338, 404, 'right'], [BEND.west + 8, 398, 'left'], [516, 586, 'right']] as const) site.town.park(...parking(C.lift(C.offset(C.part(STREET, from, to), 4.2, k), TOWN.street - .1), k === 'left' ? 'right' : 'left', { full: .7, seed: Math.round(from) }));
  library(z, 'Library', [77, TOWN.street, 152, 2], { bays: 6 });
}

/** The houses up the valley and on the first slope under the woods, where they are seen between and over what stands before them: [which, x, z, which way it looks]. */
const FLATS = [['slab flats', -101, 207, 16], ['small flats', -68, 197, 30], ['small flats', 50, 172, 330], ['small flats', 58, 206, 345], ['slab flats', 90, 199, 355]] as const;
const UPHILL = [['tall villa', -72, 236, 14], ['crossed villa', -38, 236, 356], ['long villa', 34, 226, 12], ['stepped villa', 68, 230, 350]] as const;
function valley(site: Site, z: Zone): void {
  const on = (x: number, q: number): number => Math.max(TOWN.street - .1, ground(x, q));
  for (const [kind, x, q, faces] of FLATS) site.town.stand(kind, [x, .5, q, faces]);
  // (a terrace lies four and a half metres over the slope eight metres before it)
  for (const [kind, x, q, faces] of UPHILL) { const f = faces * Math.PI / 180; site.town.stand(kind, [x, on(x + Math.sin(f) * 8, q - Math.cos(f) * 8) + 4.5, q, faces]); }
  for (const [x, q, rise] of [[-124.5, 196, 11], [-126, 204, 9], [-98, 226, 12], [-76, 210, 10], [-60, 212, 9], [-94, 192, 9], [70, 186, 11], [66, 192, 9], [74, 214, 12], [84, 222, 10], [44, 196, 9]] as const) z.round([x, on(x, q) - .2, q], rise, x * 7);
  woods(z, 'Valley trees', C.curve([[-116, 0, 238], [-60, 0, 246], [0, 0, 236], [60, 0, 242], [92, 0, 228], [106, 0, 248], [60, 0, 270], [0, 0, 284], [-60, 0, 274], [-112, 0, 264]], true), (x, q) => on(x, q) - .5,
    { every: 15, dense: .62, seed: 8, size: [.7, 1.2], clear: (x, q) => UPHILL.some(([, px, pz]) => Math.hypot(x - px, q - pz) < 21) });
}
