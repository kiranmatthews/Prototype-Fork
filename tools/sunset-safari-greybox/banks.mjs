import { C } from './kit.mjs';

// A dry path is faster. For the first two crossings, a miss just puts the
// player in the pool. The last ledge has a beach to walk back out on.
export function banks(k) {
  const { reach, scene, add, deck, ledge, wall, stripe, spring, cp, stack, cache, row,
    trail, foe, breach, water, lane, bar, pool, beach, ferry } = k;
  reach(0, 0);
  scene(1, 'The watering hole');
  lane(-10, 0);
  deck('Lookout', -6, 13, 0, 0, 10);
  water(-12, 98, -6.5);
  add('clock', 'Time trial', 4, 0, 3.4);
  cache('First spin', 7, 0);
  stripe(13, 0, 0, 10, C.orange);
  pool('Still water', 12, 45, -.5, 23);
  ferry('Driftwood', 19.8, -.1, 0, 7.6, 8.6, 'x', 2.1, .85);
  bar('Heron island', 26.9, 35.4, .42, -2.8, 7.9, -5);
  cache('Dry feet', 31.2, .42, -2.8);
  beach('Sand shallows', 35, 45, -4.35, .9, 22);
  deck('The bathing spot', 45, 58, .9, 0, 15);
  trail([10, .9], [14, 2.1], [19, 1], [24.9, 2, -.8], [28.8, 1.4, -2.35],
    [35, 1.7, -2.8], [40, .1, -1.9], [45, 1.8, -.8], [51, 1.8]);
  // Shorter, deeper and occupied. A jump or an early stroke towards
  // the far shoal evades the first rush. Watch its outline from shore.
  pool('Ripple pool', 57, 86, .35, 22);
  foe('The first wake', 'skimmer', 69, .35, -1.75, 4.1, 2.7, { aloft: true });
  bar('Heron roost', 61.55, 74.6, 1.3, 5.9, 6.4, -4);
  row('Out of the reach of the wake', 69.2, 1.3, 5.9, 4);
  beach('Far shallows', 76, 86, -3.5, .9, 22);
  trail([53, 1.8, 2], [57, 1.8, 4.6], [61, 3.65, 5.55], [65.8, 2.2, 5.9],
    [74, 2.2, 5.6], [78, .9, 4.4], [82, .9, 3.25], [87, 1.8, 1.4]);
  deck('On the opposite bank', 86, 106, .9, 0, 13);
  stack('Between the prints', 90, .9, 1.2, 3);

  scene(2, 'Flood marks');
  lane(94, .9);
  cp(96, .9);
  water(98, 190, -6.5);
  // A pulse shows how to leave the ground before the ring reaches you.
  // The next has room to go around it to the outside of the spit.
  bar('Mud flat', 105, 131, .9, -.5, 13.5, -8);
  foe('Drum under the sand', 'pulse', 113, .9, 0, 0, 0);
  cache('Tucked behind', 123, .9);
  trail([103, 1.8], [108, 2.1], [111, 3.7], [115, 4.3], [118, 1.8], [127, 1.8]);
  // The first ordinary throw climbs out of the channel. The second
  // version at the next checkpoint will have a high exit as well.
  stripe(130.9, .9, -.5, 6.6);
  spring('First spout', 134.1, -1.5, 0, 9.4, 6.6, 24.8);
  bar('Up the bank', 139.1, 161, 4, 1, 12, -8);
  trail([132, -.6], [134, 4], [137, 8.6], [140, 7.45], [144, 4.9], [148, 4.9, 1]);
  foe('At the outside edge', 'pulse', 152, 4, .2, 0, 0);
  stack('Low nest', 155.6, 4, 3.9);
  // Two fingers of land almost touch. The pool below this one is dark.
  bar('Heron bill', 159, 176, 4, 3.4, 7.6, -8);
  stripe(175.8, 4, 3.4, 3.75, C.orange);
  breach('Whiskers', 177.8, 4.8, -6.5, 1.5, 6.3, { wake: 15, phase: 1.35 });
  bar('Near reeds', 179, 194.3, 4, -.25, 9.2, -8);
  trail([158, 4.9, 3.9], [165, 4.9, 3.4], [171, 4.9, 3.3], [175, 5.6, 2.9],
    [177.8, 6.9, 1.48], [181.2, 4.95, .5], [188, 4.95, 0]);
  scene(3, 'Split millrace');
  lane(198, 4);
  k.forkShot(182, 217, 4, 3.4, 14, 14);
  water(190, 314, -5, 56, -11);
  // An underlap outside the bend keeps the upper bank's downward view
  // over water all the way to the distant bluff at White Falls.
  water(181, 294, -7.1, 132, 80);
  deck('The split', 194, 207, 4, 0, 8);
  cp(197, 4);
  stripe(207, 4, 0, 8);
  spring('Choose a bank', 210, 1.6, 0, 8.4, 6, 25);
  // A miss to the left drops onto a spring. It can be tried again or steered to the right bank.
  spring('Try the high bank again', 217.5, 1.45, -1.6, 2.8, 7.2, 25);
  ledge('Nest · high bank', 215.35, 229, 13.3, -5.45, 4.6);
  cache('Nest · first clutch', 224, 13.3, -5.35);
  ledge('Nest · across', 232, 237.8, 13.8, -4.6, 4.6);
  stripe(229, 13.3, -5.35, 4.8, C.orange);
  ledge('Nest · last branch', 240.7, 248.2, 13.3, -3.75, 4.6);
  stripe(237.8, 13.8, -4.6, 4.6, C.orange);
  stack('Nest · the highest egg', 244.4, 13.3, -3.75, 2, 'life');
  stripe(248.2, 13.3, -3.75, 4.6);
  trail([211, 8.1, -1.2], [213, 13.2, -2.75], [216, 16.9, -4.4], [219, 15.2, -5.35],
    [230.5, 16.2, -5], [235, 14.7, -4.6], [239.2, 16.7, -4.2], [248.5, 13, -3.5]);
  deck('Millrace · fast bank', 215.2, 230, 4, 3, 6.2);
  spring('Millrace · against the flow', 233.4, 1.6, 4.5, 6.8, 6.8, 23, { axis: 'x', amp: 1.7, speed: 1.23, phase: .3 });
  deck('Millrace · shoal', 238.2, 247, 4, 2.7, 6);
  stripe(230, 4, 3, 6.2);
  trail([204.5, 4.9], [209, 2.6], [211, 7.8, .75], [215, 11.7, 2.25], [219.2, 5.4, 3.1], [225, 4.9, 3.5],
    [229, 4.9, 4], [234, 4, 4.4], [238, 10, 3.5], [242, 4.3, 2.7]);
  deck('Where the water meets', 247, 271, 4, 0, 11);
  stripe(271, 4, 0, 11);
  foe('Along the bank', 'turtle', 257, 4, 0, .82, 1.8, { yaw: 90, wake: 14 });
  cache('Beyond the shell', 264, 4);
  spring('From the bluff to the ledge', 274.6, 1.6, 0, 11.8, 7.2, 26);
  deck('The lookout', 282, 291, 6, 0, 9);
  trail([251.6, 4.9, -2.4], [255.2, 6.9, -.5], [261, 4.9], [269.2, 4.9],
    [273, 2.5], [276, 9.6], [280, 12.5], [283.8, 6.9]);
  lane(288, 6);
  // The waterfall stops forward motion. An eastward drop leaves this court behind.
  deck('Bend below White Falls', 291, 301, 6, 2, 15);
  wall('The falls', 301, 304.5, -6, 23, .5, 19, C.falls);
  wall('Near bank', 291, 301, -6, 17, -6.5, 2, C.clay);
  trail([292, 6.9], [296, 6.9, .2], [296, 6.9, 3.5], [296, 6.9, 7]);
  add('zone', 'Face the falls', 279, 5, -2.5, { dir: 'S', s: [43, 1, 50] });
}
