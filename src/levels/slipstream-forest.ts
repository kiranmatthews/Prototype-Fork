import { type Point3 } from '../downhill/course';
import { Wood } from './low-road-forest-trees';
import { blend, dice, noise, shade, tint, type RoadKit } from './low-road-kit';
import { RoadScenery } from './low-road-scenery';
import { SLIPSTREAM_ROAD as road, SLIPSTREAM_TUNNELS as tunnels, SLIPSTREAM_JUMPS } from './slipstream-route';

// The firs are the blockout itself. Their facets, trunks and spreading lower
// branches keep the same silhouette on the skyline and alongside the rider.
export function plantMountain(kit: RoadKit, sun: Point3, river: (s: number) => number, slides: readonly number[]) {
  const trees = new RoadScenery(kit, { sun, grp: 6, stretch: 80, facetsName: 'Firs' });
  const stops = new Wood(kit, 6, 100), random = dice(432);
  const pine = tint('#385352'), sage = tint('#819275'), bark = tint('#634f41');
  for (const side of [-1, 1]) for (const [inner, outer, spacing] of [[8.5, 12, 9], [17, 27, 12], [34, 59, 15], [62, 120, 23]]) {
    for (let s = random() * spacing; s < road.length; s += spacing * (.6 + random() * .8)) {
      if (tunnels.some(({ from, to }) => s >= from - 2 && s <= to + 2)) continue;
      if (inner < 34 && SLIPSTREAM_JUMPS.some(j => s >= j.lip - 6 && s <= j.bank + 5)) continue;
      // Open the left bank for the cedar crossing and its sightline.
      let u = side * (inner + random() * (outer - inner));
      if (side < 0 && s > 1586 && s < 1724 && u > -21) continue;
      const water = river(s);
      if (water && Math.abs(u - water) < 5.3) {
        if (inner > 14) u = water + side * (5.3 + random() * 3);
        else if (random() < .42) u = water - side * 5.3;
        else continue;
      }
      if (Math.abs(u) < 8 || (inner < 14 && slides.some(at => Math.abs(s - at) < 11))) continue;
      const [x, , z] = road.place(s, u), near = kit.nearest(x, z);
      if (near.distance < Math.abs(u) - 1) continue;
      // Follow the finished bank all the way to its join with the hill.
      // At the tunnel mouths the underlying grid can be a storey higher.
      const y = kit.bankHeight(s, u);
      const height = (17 + random() * 14) * (1 + .23 * noise(s * .017, side * 6));
      const radius = height * (.018 + random() * .014), spread = height * (.17 + random() * .1);
      const lean: [number, number] = [random() * 2 - 1, random() * 2 - 1];
      const at = (t: number): Point3 => [x + t * lean[0], y + height * t, z + t * lean[1]];
      const leaves = blend(pine, sage, .34 + .28 * noise(x * .03, z * .04) + random() * .35);
      const pile = trees.facets(s, 34, 50);
      trees.limb(pile, [at(-.16), at(.65)], t => radius * (1.4 - t), 5, t => shade(bark, .62 + .5 * t), false);
      const lower = .27 + random() * .18;
      // Downhill of the shoulder a full crown can hang at head height.
      // Leave space for the rider on the outside grind and the raised log.
      const room = Math.abs(u) - kit.land.half - 1.25;
      const width = y + height * lower < road.at(s).y + 9 ? Math.min(spread, room) : spread;
      trees.limb(pile, [at(lower), at(.82)], t => width * (1 - .94 * t), 5, t => shade(leaves, .58 + t * .64));
      trees.limb(pile, [at(lower + .23), at(1)], t => width * (.78 - .75 * t), 5, t => shade(leaves, .88 + t * .69));
      if (Math.abs(u) < 15) stops.stop({ x, y, z, s, radius, height, lean, seed: random() });
    }
  }
  trees.flush();
  stops.flush();
}
