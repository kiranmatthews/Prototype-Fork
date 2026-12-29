import { brow } from './brow.mjs';
import { instrument, fan } from './lyre.mjs';
import { falls, throats } from './rises.mjs';
import { Body, smooth, range } from '../ripcord-river-greybox/kit.mjs';
import { guide } from './bends.mjs';
import { piece, beam, ink, clay, flax, enamel } from './workshop.mjs';
import { C, sample } from './course.mjs';

export const home = [
  [2045, 0], [2099, -3], [2136, 0], [2200, 0], [2219, 4], [2226, 4], [2259, -4], [2266, -4], [2281, 0], [2312, 0],
  [2350, 0], [2364, 3.4], [2390, 0], [2424, 0], [2443, -2.35], [2470, -2.35], [2494, 2.35], [2519, 2.35], [2532, 0],
  [2619, 0], [2634, 3.55], [2653, 0], [2676, -2.05], [2694, -2.05], [2703, 0], [2720, 0],
];

export function crown(c) {
  c.scene(2045, 'The sounding bridge');
  c.slab('The hinge', 2070, 2086, 14, -6);
  c.foe('spiker', 'Guard of the keys', 2070, -1.6, { range: 0.45 });
  c.row(2077, -2, [3, 2], 'Start the bridge');
  // These are real moving solids. Each stroke folds a key out from the opposite bank.
  // The hinges come down in front of the rider, with the first trigger beyond the restart.
  const line = s => sample(home, s);
  instrument(c, line);
  c.fruitAt('Take the keys', 2073, 2132, 6, s => sample(home, s));
  c.slab('The long run-up', 2134, 2176, 15, -6);
  c.check(2141, 'Across the ravine');
  c.edge(2176, 15, -6);
  c.fruitAt('Charge for the far bank', 2149, 2194, 4.6, 0, s => 1 + 1.65 * Math.max(0, 1 - ((s - 2182) / 7.5) ** 2));
  c.scene(2187, 'The twin falls');
  falls(c, line);
  c.scene(2299, 'Echo switch');
  c.arrow(2311, 11);
  c.arrow(2315, 11);
  c.bar('Left-hand line', 2318, 2358, 11.85);
  const cross = s =>
    sample(
      [
        [2371, 3.4], [2390, 0],
      ],
      s,
    );
  // Echo the hammer on the takeoff rail. The second line is out of
  // its reach and the deck below runs up to the same checkpoint.
  c.object('enemy', 'The last hammer', 2356.4, 0, 11.85, { foe: 'railRider', aloft: true });
  c.pop(2350, 11.85);
  c.bar('Right-hand line', 2346, 2396, 11.85, cross);
  c.road('Catch lane under the switch', 2328, 2390, 15, { color: C.teal, y: s => 7 + 4 * smooth((s - 2370) / 20) });
  c.fruitAt('Change to the right', 2322, 2346, 6, 0, 1, 11.85);
  c.fruitAt(
    'Over the change',
    2350,
    2362,
    3,
    s => sample(home, s),
    s => 1.15 + 2.4 * Math.max(0, 1 - ((s - 2355) / 5) ** 2),
    11.85,
  );
  c.fruitAt('Back to the middle', 2366, 2390, 6, cross, 1, 11.85);
  c.row(2365, 3.4, 4, 'Pay for the change', 11.85);
  c.slab('Upper quay', 2390, 2424, 16, 11);
  c.check(2410, 'Last chorus');
  c.scene(2410, 'Last chorus');
  throats(c, line);
  c.slab('Sky gate', 2532, 2584, 14, 30.4);
  c.check(2544, 'The crown', 30.4);
  c.scene(2544, 'Crown of the great drum');
  // Roll directly across the unfurling keys or hold the drum for the
  // higher crescent. Both end at the same switch on the sun's forehead.
  c.bar('Lead in', 2565, 2600, 31.25);
  c.arrow(2558, 30.4);
  c.arrow(2562, 30.4);
  c.drum('The high note', 2606, 28.8, 7, 24);
  c.fruitAt('Strike', 2569, 2599, 6, 0, 1.1, 31.25);
  const crescent = s =>
    sample(
      [
        [2622, -1.15], [2637, -4.6], [2651, -4.6], [2671, 4.2], [2691, 3.15], [2700, 0],
      ],
      s,
    );
  const crown = s => 39.9 - 7.04 * smooth((s - 2663) / 22);
  const rim = c.bar('Over the crown', 2615, 2698, crown, crescent);
  c.pop(2641, 39.9, crescent(2641));
  c.object('crystal', 'The crown jewel', 2646, crescent(2646), 42.4);
  c.fruitAt('The way on', 2619, 2697, 5.5, line, 1.1, 32);
  c.fruitAt('Follow the high rim', 2618, 2640, 5, crescent, 1.1, 39.9);
  fan(c, line);
  homeTurn(c, line, rim);
}

function homeTurn(c, line, rim) {
  c.slab('Home above the start', 2653, 2672, 16, 32);
  const y = (s, u) => 32 + 0.05 * Math.max(0, u - 3.5) ** 2 * smooth((s - 2675) / 12) * smooth((2707 - s) / 12);
  c.road('Home above the start', 2672, 2720, 16, { y, cols: 8, ds: 1, depth: 2, sideColor: enamel });
  // The parapet follows the new turn. Below it the entrance is playable,
  // so contain the bridge itself and leave the air above the mouth free.
  guide(c, 'Curve of the brow', 2653, 2720, () => 7.94);
  const b = new Body('Crown · gilded railings');
  for (const k of [-1, 1]) {
    const points = range(2653, 2720, 3.2);
    const at = (s, h) => c.p(s, k * 8.27, h, y(s, k * 8));
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        z = points[i];
      beam(b, at(a, -0.75), at(z, -0.75), 0.93, 2.6, enamel);
      beam(b, at(a, 0.54), at(z, 0.54), 1.15, 0.34, clay);
      beam(b, at(a, 0.75), at(z, 0.75), 1.2, 0.11, flax);
      if (i % 2 === 1) {
        b.box(at(z, -0.48), [1.32, 3.37, 1.21], c.yaw(z), ink);
        b.box(at(z, 1.16), [1.45, 0.35, 1.33], c.yaw(z), flax);
      }
    }
  }
  piece(c, 2670, b);
  c.crate(2692, 3.1, { kind: 'nitrobang', nm: 'Final stroke', y: 32.86 });
  brow(c, line, rim, y);
  c.object('gate', 'The open drum', 2706, 0, 31.6, { yaw: c.yaw(2706) });
}
