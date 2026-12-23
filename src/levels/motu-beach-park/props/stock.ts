import type { Stand, Zone } from '../../../parkKit/plan';
import { bushes } from './green';
import { cars } from './harbour';
import { apartments, carport, pool, shopRow, villa } from './houses';
import { bin, seat, streetLight } from './street';
import type { Place } from './town';

// THE TOWN'S STOCK. What stands in more than one district is built once for all of them, and each district only says where it wants
// it (`site.town.stand('long villa', [x, y, z, faces])`): the first of a kind costs the level up to twenty-eight thousand characters, one more
// of it four hundred. A place is x, y, z, the bearing it faces and, if it is to be a little larger or smaller, its size.

const at = (p: Stand): Place => p as unknown as Place;
const STOCK = {
  // houses: their bases go far enough down to stand on a slope as well
  'long villa': (z: Zone, p: Stand) => villa(z, 'Long villa', at(p), 'long', { down: 6 }),
  'crossed villa': (z: Zone, p: Stand) => villa(z, 'Crossed villa', at(p), 'crossed', { down: 6 }),
  'stepped villa': (z: Zone, p: Stand) => villa(z, 'Stepped villa', at(p), 'stepped', { down: 6 }),
  'tall villa': (z: Zone, p: Stand) => villa(z, 'Tall villa', at(p), 'tall', { down: 6 }),
  'court villa': (z: Zone, p: Stand) => villa(z, 'Court villa', at(p), 'court', { down: 6 }),
  // flats of 5, 6, 7, 7 and 3 floors
  'slab flats': (z: Zone, p: Stand) => apartments(z, 'Slab flats', at(p), 'slab', { down: 2 }),
  'bow flats': (z: Zone, p: Stand) => apartments(z, 'Bow flats', at(p), 'bow', { down: 2 }),
  'stepped flats': (z: Zone, p: Stand) => apartments(z, 'Stepped flats', at(p), 'stepped', { down: 2 }),
  'tower flats': (z: Zone, p: Stand) => apartments(z, 'Tower flats', at(p), 'tower', { down: 2 }),
  'small flats': (z: Zone, p: Stand) => apartments(z, 'Small flats', at(p), 'small', { down: 4 }),
  shops: (z: Zone, p: Stand) => shopRow(z, 'Shops', at(p), 5),
  carport: (z: Zone, p: Stand) => carport(z, 'Carport', at(p)),
  garage: (z: Zone, p: Stand) => carport(z, 'Garage', at(p), { shut: true }),
  pool: (z: Zone, p: Stand) => pool(z, 'Garden pool', at(p), { down: 4 }),
  // what grows between them
  bushes: (z: Zone, p: Stand) => bushes(z, 'Bushes', p),
  'dark bushes': (z: Zone, p: Stand) => bushes(z, 'Dark bushes', p, true),
  // the street: its lamp with one arm and with two, its bench, its litter bin
  lamp: (z: Zone, p: Stand) => streetLight(z, 'Lamp', at(p)),
  'double lamp': (z: Zone, p: Stand) => streetLight(z, 'Double lamp', at(p), { arms: 2 }),
  seat: (z: Zone, p: Stand) => seat(z, 'Seat', at(p)),
  bin: (z: Zone, p: Stand) => bin(z, 'Bin', at(p)),
};
export type Stocked = keyof typeof STOCK;

export class Stock {
  private readonly places = new Map<Stocked, Stand[]>();
  private readonly kerbs: Stand[] = [];
  /** One more of them at each of these places. */
  stand(what: Stocked, ...places: readonly Stand[]): void { const all = this.places.get(what); if (all) all.push(...places); else this.places.set(what, [...places]); }
  /** Parked cars at these places (`parking` in props/harbour.ts gives those along a kerb): of several kinds, most of them white. */
  park(...places: readonly Stand[]): void { this.kerbs.push(...places); }
  /** (once, when every district has said what it wants) */
  build(z: Zone): void { for (const [what, places] of this.places) z.repeat(places, STOCK[what]); if (this.kerbs.length) cars(z, 'Parked cars', this.kerbs); }
}
