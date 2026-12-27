import { C } from './kit.mjs';

// The rim of the gorge, seen across the water. The landing for the high
// crossing comes into view while the player is still on the rising column.
export function bluffs(k) {
  const { reach, scene, add, deck, ledge, stripe, spring, cp, stack, cache, row, trail,
    foe, breach, water, lane, profile, ferry, spout, pool, beach } = k;
  reach(0, -296, true);
  scene(4, 'White Falls');
  // Close down to one line before the one-way drop.
  deck('Throat', 9.5, 21, 6, 0, 10);
  for (const side of [-1, 1]) {
    add('wallpath', 'Throat guide', 7.5, 4, 0, {
      pts: [[0, side * 5.3], [8.9, side * 1.55], [10.7, side * 1.08], [12.35, side * .965], [13.5, side * .965]],
      w: .62, rise: 22, containment: true, invisible: true,
    });
  }
  stripe(21, 6, 0, 6);
  lane(19, 6);
  // On the runway the eye of the sun should pass BELOW the lives counter
  // and be in the picture before the player's feet leave the bank.
  k.frame(214, 348, 2, 65, 10, 33, 63, .575, 6.35);
  profile(19, 383, -6, 58, 12, 23, 52);
  water(17, 141, -5.8, 42);
  deck('The gallery', 21, 44, 1);
  cp(30, 1);
  trail([12, 6.9], [16, 6.9], [20, 6.9], [23, 4.4], [26, 1.9]);
  cache('Ferry fare', 36, 1);
  // The ferry shuttles past a low fruit line. The pool under it has a
  // beach. Miss the ferry here and the water delivers you to the same dock.
  pool('Ferry pool', 43.6, 76.8, .1, 26, -9, true);
  ferry('First ferry', 59, 1.12, 0, 5.9, 13, 'x', 8.4, 1.1);
  beach('Landing slip', 67.8, 76.8, -3.9, 1, 7.2, 0, true);
  trail([43, 1.9], [47, 3.1], [51.5, 2.1], [56, 2.1], [61, 2.1], [65, 2.1], [70, 2.1], [74, 2.1]);
  deck('The mooring', 76.8, 99, 1);
  foe('Chase them onto the sand', 'hunter', 87, 1, 0, 4, 2, { wake: 11 });
  stack('A wall to knock down', 92, 1, 0, 3);
  stripe(99, 1, 0, 6, C.orange);
  // Water carries a whole heavy slab. This short stroke lets a normal
  // jump get across even if the rider leaves a little before the crest.
  spout('The first blowhole', 105.4, .2, 4.5, 0, 5.7, 7.8, 4.6);
  trail([97, 1.9], [101, 3.7], [105.4, 5.5], [110, 6.2], [114, 5.6]);
  deck('Above the blowhole', 111.8, 142, 4.7);
  cache('On the sunning ledge', 120, 4.7);

  scene(5, 'The drinking line');
  cp(133, 4.7);
  water(141, 221, -2.9, 42);
  // The burrow breaks up a long approach. Its warning comes up under a
  // line of fruit. A shell beyond the burrow can be kept for a second try.
  deck('Soft ground', 142, 164, 4.7);
  foe('Underfoot', 'burrower', 145, 4.7, 0, 0, 0, { wake: 10.8 });
  trail([140, 5.6], [144.9, 6.8], [148.6, 5.6], [152, 5.6]);
  foe('Mobile spring', 'turtle', 156, 4.7, 0, .8, 1.6, { yaw: 90, wake: 9 });
  row('Out of reach', 158.9, 10.85, 0, 3);
  stripe(164, 4.7, 0, 6, C.orange);
  // A quicker stroke after the moving shell. This one raises the rider
  // past a jump's reach before the next crossing.
  spout('Kingfisher vent', 171.1, 3.8, 10.2, 0, 6.2, 9, 4, 1.2);
  deck('Bedrock', 178, 195, 9.3);
  stack('At the neck', 185, 9.3);
  trail([163, 5.6], [166, 7.4], [171.1, 10.8], [176, 11.8], [181, 10.2]);
  stripe(195, 9.3, 0, 6);
  spring('A breach in the ledge', 198.5, 6.9, 0, 6, 7, 26);
  breach('From the waterfall', 203.6, 13.8, -2.9, 0, 4.5, { yaw: 90, wake: 13, phase: 1.7 });
  trail([194, 10.2], [197, 7.8], [200.2, 15.6], [204, 18], [207, 14.8], [210, 12.5]);
  deck('Foot of the cataract', 205.4, 238, 11.6);
  cache('The catch', 215, 11.6);
  scene(6, 'The great blowhole');
  cp(224, 11.6);
  lane(232, 11.6);
  water(221, 265, 3.5, 42);
  stripe(238, 11.6, 0, 6, C.orange);
  spout('Blowhole · main vent', 246.3, 10.6, 34, 0, 6.1, 11.8, 6.5, .6);
  // A shelf ABOVE the entry, visible throughout the ride up. Leave the
  // rising water to the left for the life. The spout comes back for you.
  ledge('Osprey shelf', 226.6, 237.8, 23, 0, 5);
  stack('Osprey eggs', 232.65, 23, 0, 3, 'life');
  trail([230, 12.5], [235.5, 12.5], [239, 14.3], [245.6, 15.3], [245.6, 19.5],
    [245.6, 24], [241, 25.4], [236.5, 23.9], [245.6, 29.5], [248, 34.7], [253.4, 35.7], [259, 34.1]);
  deck('Head of the cataract', 254.2, 280, 33.2);
  water(265, 349, 23, 42);

  scene(7, 'Sun crown');
  lane(266, 33.2);
  cp(266, 33.2);
  cache('At the base of the crown', 271, 33.2);
  stripe(280, 33.2, 0, 6);
  spring('High or low', 283.1, 30.8, 0, 5.6, 6.2, 26);
  // The upper way is entered on a held bounce. The ordinary arc passes
  // BELOW the balcony. It always has a safe path straight through.
  deck('Through the eye', 288.6, 328, 33.2);
  ledge('Sun crown · rim', 289.75, 296, 44.5, 0, 4.5);
  stack('Sun crown · clutch', 293.6, 44.5);
  ledge('Sun crown · tooth', 299.1, 302.8, 45.6, 0, 4.3);
  ledge('Sun crown · far tooth', 306, 309.6, 44, 0, 4);
  ledge('Sun crown · setting', 312.7, 318.5, 45.2, 0, 4.4);
  add('crystal', 'The eye of the sun', 315.6, 45.2);
  stripe(296, 44.5, 0, 4.5, C.orange);
  stripe(302.8, 45.6, 0, 4.3, C.orange);
  stripe(309.6, 44, 0, 4, C.orange);
  stripe(318.5, 45.2, 0, 4.4);
  trail([281.9, 31.7], [285.2, 39.6], [288, 41.6], [292, 34.1],
    [287, 45.1], [289.5, 47.3], [297.5, 47.4], [301, 46.55], [304.4, 48.55], [307.8, 44.9],
    [311, 46.9], [319.5, 44.7], [321.2, 41.6], [322.7, 36.8]);
  foe('Under the crown', 'grunt', 300, 33.2, 0, 2, 2.2, { wake: 11 });
  foe('Across the door', 'turtle', 311, 33.2, 0, .8, 1.2, { wake: 10 });
  trail([297, 34.1], [303, 34.1], [308, 36.1], [312, 37.7], [316, 34.1]);
}
