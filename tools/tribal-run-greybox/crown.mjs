import { brow } from './brow.mjs';
import { instrument, fan } from './lyre.mjs';
import { falls, throats } from './rises.mjs';
import { Body, smooth, range } from '../ripcord-river-greybox/kit.mjs';
import { guide } from './bends.mjs';
import { piece, beam, ink, clay, flax, enamel } from './workshop.mjs';
import { C, sample } from './course.mjs';

export const home = [
  [1945, 0], [1999, -3], [2036, 0], [2100, 0], [2119, 4], [2126, 4], [2159, -4], [2166, -4], [2181, 0], [2212, 0],
  [2250, 0], [2264, 3.4], [2290, 0], [2324, 0], [2343, -2.35], [2370, -2.35], [2394, 2.35], [2419, 2.35], [2432, 0],
  [2519, 0], [2534, 3.55], [2553, 0], [2576, -2.05], [2594, -2.05], [2603, 0], [2620, 0],
];

export function crown(c) {
  c.scene(1945, 'The sounding bridge');
  c.slab('The hinge', 1970, 1986, 14, -6);
  c.foe('spiker', 'Guard of the keys', 1970, -1.6, { range: 0.45 });
  c.stack(1977, -2, 3, 'Start the bridge');
  c.stack(1978.16, -2, 2, 'Start the bridge');
  // These are real moving solids. Each stroke folds a key out from the opposite bank.
  // The hinges come down in front of the rider, with the first trigger beyond the restart.
  const line = s => sample(home, s);
  instrument(c, line);
  c.fruitAt('Take the keys', 1973, 2032, 6, s => sample(home, s));
  c.slab('The long run-up', 2034, 2076, 15, -6);
  c.check(2041, 'Across the ravine');
  c.edge(2076, 15, -6);
  c.fruitAt('Charge for the far bank', 2049, 2094, 4.6, 0, s => 1 + 1.65 * Math.max(0, 1 - ((s - 2082) / 7.5) ** 2));
  c.scene(2087, 'The twin falls');
  falls(c, line);
  c.scene(2199, 'Echo switch');
  c.arrow(2211, 11);
  c.arrow(2215, 11);
  c.bar('Left-hand line', 2218, 2258, 11.85);
  const cross = s =>
    sample(
      [
        [2271, 3.4], [2290, 0],
      ],
      s,
    );
  // Echo the hammer on the takeoff rail. The second line is out of
  // its reach and the deck below runs up to the same checkpoint.
  c.object('enemy', 'The last hammer', 2256.4, 0, 11.85, { foe: 'railRider', aloft: true });
  c.pop(2250, 11.85);
  c.bar('Right-hand line', 2246, 2296, 11.85, cross);
  c.road('Catch lane under the switch', 2228, 2290, 15, { color: C.teal, y: s => 7 + 4 * smooth((s - 2270) / 20) });
  c.fruitAt('Change to the right', 2222, 2246, 6, 0, 1, 11.85);
  c.fruitAt(
    'Over the change',
    2250,
    2262,
    3,
    s => sample(home, s),
    s => 1.15 + 2.4 * Math.max(0, 1 - ((s - 2255) / 5) ** 2),
    11.85,
  );
  c.fruitAt('Back to the middle', 2266, 2290, 6, cross, 1, 11.85);
  c.row(2265, 3.4, 4, 'Pay for the change', 11.85);
  c.slab('Upper quay', 2290, 2324, 16, 11);
  c.check(2310, 'Last chorus');
  c.scene(2310, 'Last chorus');
  throats(c, line);
  c.slab('Sky gate', 2432, 2484, 14, 30.4);
  c.check(2444, 'The crown', 30.4);
  c.scene(2444, 'Crown of the great drum');
  // Roll directly across the unfurling keys or hold the drum for the
  // higher crescent. Both end at the same switch on the sun's forehead.
  c.bar('Lead in', 2465, 2500, 31.25);
  c.arrow(2458, 30.4);
  c.arrow(2462, 30.4);
  c.drum('The high note', 2506, 28.8, 7, 24);
  c.fruitAt('Strike', 2469, 2499, 6, 0, 1.1, 31.25);
  const crescent = s =>
    sample(
      [
        [2522, -1.15], [2537, -4.6], [2551, -4.6], [2571, 4.2], [2591, 3.15], [2600, 0],
      ],
      s,
    );
  const crown = s => 39.9 - 7.04 * smooth((s - 2563) / 22);
  const rim = c.bar('Over the crown', 2515, 2598, crown, crescent);
  c.pop(2541, 39.9, crescent(2541));
  c.object('crystal', 'The crown jewel', 2546, crescent(2546), 42.4);
  c.fruitAt('The way on', 2519, 2597, 5.5, line, 1.1, 32);
  c.fruitAt('Follow the high rim', 2518, 2540, 5, crescent, 1.1, 39.9);
  fan(c, line);
  homeTurn(c, line, rim);
}

function homeTurn(c, line, rim) {
  c.slab('Home above the start', 2553, 2572, 16, 32);
  const y = (s, u) => 32 + 0.05 * Math.max(0, u - 3.5) ** 2 * smooth((s - 2575) / 12) * smooth((2607 - s) / 12);
  c.road('Home above the start', 2572, 2620, 16, { y, cols: 8, ds: 1, depth: 2, sideColor: enamel });
  // The parapet follows the new turn. Below it the entrance is playable,
  // so contain the bridge itself and leave the air above the mouth free.
  guide(c, 'Curve of the brow', 2553, 2620, () => 7.94);
  const b = new Body('Crown · gilded railings');
  for (const k of [-1, 1]) {
    const points = range(2553, 2620, 3.2);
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
  piece(c, 2570, b);
  c.crate(2592, 3.1, { kind: 'nitrobang', nm: 'Final stroke', y: 32.86 });
  brow(c, line, rim, y);
  c.object('gate', 'The open drum', 2606, 0, 31.6, { yaw: c.yaw(2606) });
}
