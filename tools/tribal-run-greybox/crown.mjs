import { Body, smooth, range, n2 } from '../ripcord-river-greybox/kit.mjs';
import { C, sample } from './course.mjs';

export const home = [[1945, 0], [1999, -3], [2036, 0], [2100, 0], [2124, 4], [2158, -4],
  [2181, 0], [2212, 0], [2250, 0], [2264, 3.4], [2290, 0], [2324, 0], [2356, -4.2],
  [2394, 4.2], [2420, 0], [2620, 0]];

export function crown(c) {
  c.scene(1945, '12  The sounding bridge');
  c.slab('The hinge', 1970, 1986, 14, -6);
  c.foe('spiker', 'Guard of the keys', 1970, -1.6, { range: .45 });
  c.stack(1977, -2, 3, 'Start the bridge');
  c.stack(1978.16, -2, 2, 'Start the bridge');
  // These are real moving solids. Each stroke folds a key out from the opposite bank.
  // The hinges come down in front of the rider, with the first trigger beyond the restart.
  for (let i = 0; i < 8; i++) {
    const s = 1989 + i * 6, side = i % 2 ? -1 : 1, u = sample(home, s);
    const b = new Body('Key ' + (i + 1)).box(c.p(s, u, -1), [6, 2, 13], 0, i % 2 ? C.ice : C.stone);
    c.put(b.emit({ solid: true, edges: true, cue: {
      by: 'runner', zone: [...c.p(s - 29), 9, 22, 28], seconds: .77, ease: 'slide', dust: 2,
      from: { turn: -side * 85, axis: [1, 0, 0], pivot: c.p(s, u + side * 6.5) },
    } }));
  }
  c.fruitAt('Take the keys', 1973, 2032, 6, s => sample(home, s));
  c.slab('The long run-up', 2034, 2076, 15, -6);
  c.check(2041, 'Across the ravine');
  c.edge(2076, 15, -6);
  c.breach(2081.5, -5.5, -17, 21);
  c.fruitAt('Charge for the far bank', 2049, 2094, 4.6, 0, s => 1 + 1.65 * Math.max(0, 1 - ((s - 2082) / 7.5) ** 2));
  c.scene(2087, '13  The twin falls');
  c.road('The long climb', 2087, 2192, 18);
  for (const [s, sign] of [[2124, -1], [2158, 1]]) {
    c.slab('Fire altar', s - 2, s + 2, 4, c.y(s), sign * 11, C.dark, 6);
    c.object('firetiki', 'Breath across the falls', s, sign * 11, undefined,
      { yaw: c.yaw(s) - sign * 90, w: 1.1, range: 10.2, amp: 18, cycle: 5, phase: sign < 0 ? 1 : 3.5 });
    c.stack(s, -sign * 4, 3, 'The dry side');
    c.stack(s, sign * 1, 2, 'The hot side', undefined, { kind: 'nitro' });
  }
  c.fruitAt('Wind up the falls', 2103, 2175, 6, s => sample(home, s));

  c.slab('Twin bars', 2192, 2228, 16, 7);
  c.check(2199, 'Change trains');
  c.scene(2199, '14  Echo switch');
  c.arrow(2211, 7); c.arrow(2215, 7);
  c.bar('Left-hand line', 2218, 2258, 7.85);
  const cross = s => sample([[2271, 3.4], [2290, 0]], s);
  c.pop(2250, 7.85);
  c.bar('Right-hand line', 2246, 2296, 7.85, cross);
  c.road('Catch lane under the switch', 2228, 2290, 15, { color: C.teal,
    y: s => 3 + 4 * smooth((s - 2270) / 20) });
  c.fruitAt('Change to the right', 2222, 2246, 6, 0, 1, 7.85);
  c.fruitAt('Over the change', 2250, 2262, 3, s => sample(home, s), s => 1.15 + 2.4 * Math.max(0, 1 - ((s - 2255) / 5) ** 2), 7.85);
  c.fruitAt('Back to the middle', 2266, 2290, 6, cross, 1, 7.85);
  c.row(2265, 3.4, 4, 'Pay for the change', 7.85);
  c.slab('Upper quay', 2290, 2324, 16, 7);
  c.check(2310, 'Last chorus');
  c.scene(2310, '15  Last chorus');
  c.road('From the shade into the light', 2324, 2432, 13, {
    edge: s => { const u = sample(home, s); return [u - 6.5, u + 6.5]; },
  });
  c.fruitAt('Trace the last turn', 2328, 2412, 6, s => sample(home, s));
  for (const s of [2356, 2394]) {
    const u = sample(home, s);
    const guard = s - 7, line = sample(home, guard);
    c.foe('spiker', 'Outside the post', guard, line, { range: .5, terrainSupports: true });
    c.stack(s, u, 3, 'The last echo');
    c.object('wall', 'Keep outside the column', s, -Math.sign(u) * 1.7, c.y(s) - 8,
      { s: [5, 14, 6], yaw: 90, color: C.dark, tex: 'solid' });
  }
  c.slab('Sky gate', 2432, 2484, 14, 18);
  c.check(2444, 'The crown', 18);
  c.scene(2444, '16  Crown of the great drum');
  // One skin, two arcs. Jump held puts a rider above the lower bar. Its upper
  // partner leads to a pop at the disc, and then the same landing as the bypass.
  c.bar('Lead in', 2465, 2500, 18.85);
  c.arrow(2458, 18); c.arrow(2462, 18);
  c.drum('The high note', 2506, 16.4, 7, 24);
  c.bar('Over the first echo', 2515, 2583, 20.6);
  c.bar('Over the crown', 2515, 2576, s => 27.5 - 6.9 * smooth((s - 2552) / 24));
  c.pop(2541, 27.5);
  c.object('crystal', 'The crown jewel', 2546, 0, 30);
  c.fruitAt('Strike', 2469, 2499, 6, 0, 1.1, 18.85);
  c.fruitAt('The way on', 2519, 2563, 6, 0, 1.1, 20.6);
  c.fruitAt('Follow the high rim', 2518, 2540, 5, 0, 1.1, 27.5);
  c.slab('Home above the start', 2553, 2620, 16, 19.6);
  // The home stretch crosses the first drum. Contain the runout on the
  // bridge itself, leaving the air above the opening clear of any pit.
  for (const u of [-8.3, 8.3]) {
    c.object('wall', 'Home parapet', 2586.5, u, 18, { s: [1, 3.6, 67], color: C.deep, tex: 'solid', yaw: 90 });
  }
  c.crate(2579, 0, { kind: 'nitrobang', nm: 'Final stroke', y: 20.6 });
  c.object('gate', 'The open drum', 2606, 0, 19.2, { yaw: 90 });
}
