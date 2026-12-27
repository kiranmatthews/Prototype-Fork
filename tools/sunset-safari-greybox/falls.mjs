import { C } from './kit.mjs';

// Past the mill the whole river drops away. Each terrace is another
// starting line. A missed back resets at the water right beneath it.
export function falls(k) {
  const { scene, add, deck, ledge, stripe, spring, crumble, cp, box, stack, cache, row, trail,
    foe, breach, water, lane } = k;
  scene(17, 'The fan');
  cp(13, 64);
  deck('First brink', 21, 32, 64, 0, 10);
  cache('Over the edge', 23, 64);
  stripe(32, 64, 0, 10);
  water(28, 40, 53, 100);
  water(40, 54, 46, 100);
  water(54, 66, 41, 100);
  water(66, 92, 31, 100);
  spring('Fan · diving off', 36.4, 61.6, 0, 11, 8.8, 30);
  spring('Fan · left', 45.6, 54, -6.7, 8.4, 9, 32);
  // Break the fall on a projecting tongue of rock. Cut across it,
  // past the hoard, to set up a single long throw over the next lip.
  deck('Basalt tongue', 54.4, 67.25, 49, -.65, 14.8);
  row('Fishers’ supplies', 62.5, 49, -.6, 3);
  stripe(67.25, 49, 1.9, 9.4);
  spring('Across the mist', 71.6, 46.6, 3.2, 10.8, 8.7, 33);
  trail([28, 64.9], [31, 64.9], [34.1, 62.6], [37.1, 70.5, -2.8], [40, 75.9, -5.4], [43, 70, -6.3], [45.6, 54.9, -6.7],
    [48.6, 65, -4.2], [51.5, 70, -1.6], [54.5, 65, -.8], [57.4, 50, -.65], [65, 49.9, .6], [68, 49.9, 2.7],
    [70, 49.3, 3], [73, 58.9, 3.1], [76.4, 63.8, 3.2], [80, 61.4, 2.7], [83, 48.9, 2.45], [86, 37.9, 2.45]);
  deck('A shingle beach', 79.2, 101, 37, 2.45, 10);
  lane(90, 37);
  water(92, 149, 29, 90);
  foe('Landing patrol', 'grunt', 92.5, 37, 2.4, 1.5, 2.2, { wake: 13 });
  row('The pins', 96.4, 37, 2.45, 3);
  stripe(101, 37, 2.45, 10, C.orange);
  crumble('Loose shale', 106.25, 37, .2, 5.8, 5.1, .8);
  crumble('Last bit of shale', 114.45, 37, -3.35, 5.8, 5.4, .8);
  breach('A flash in the rapids', 110.4, 37.75, 29, -1.6, 5.8, { wake: 15, phase: 1.6 });
  deck('Far spit', 120, 129, 37, -3, 7);
  trail([100, 37.9, 1.6], [102.5, 39.8, .75], [106.3, 37.9, .2], [110.4, 40, -1.6], [114.45, 37.9, -3.35],
    [118.5, 39.9, -3.2], [122, 37.9, -3]);
  stack('Last deposits', 124.55, 37, -3.1);

  scene(18, 'Birds of a feather');
  deck('The high country', 129, 142, 37, 0, 9.5);
  lane(132, 37);
  k.forkShot(120, 152, 37, 5.5, 17, 10);
  cp(132, 37);
  stripe(142, 37, 0, 9.5);
  water(149, 164, 17, 92);
  water(164, 180, 10, 92);
  water(180, 228, 0, 92);
  spring('Skim or soar', 146, 34.6, 0, 10.5, 8, 32);
  // High ledges to the left. Their dive lands in the same place as
  // the running herd to the right. Nothing on the low path is counted.
  ledge('Nest · back to the sun', 153.25, 168.5, 54.3, -7.2, 6.4);
  row('Nest · down the back', 161, 54.3, -7.2, 4);
  stripe(168.5, 54.3, -7.2, 6.4, C.orange);
  ledge('Nest · the leap of faith', 171.6, 179.1, 53.4, -6.2, 7);
  stack('Nest · the last egg', 175.65, 53.4, -6.2, 3, 'life');
  stripe(179.1, 53.4, -6.2, 7);
  spring('Nest · tip of the wing', 182.3, 50.8, -6.2, 7.4, 6.4, 18);
  spring('Skim · lead back', 156.8, 25, 6.3, 9.65, 11, 34);
  spring('Skim · head downstream', 172.6, 20, 5.25, 9.65, 12.6, 33, { axis: 'y', amp: 1.5, speed: 1.65 });
  foe('Low over the spray', 'airlane', 165, 42.1, 6.1, 1.65, 1.32, { wake: 20, aloft: true });
  spring('All together again', 190, 12, -1.6, 13.8, 17.6, 39);
  trail([138, 37.9], [141, 37.9], [144, 35.5], [146, 44.5, 1.35], [150, 50.8, 4.45], [154, 45.4, 5.95], [157, 25.9, 6.3],
    [160, 36.8, 6.2], [164.2, 42.8, 6], [169, 40.8, 5.55], [172.6, 20.9, 5.2], [176, 32, 3],
    [179.6, 37, -.3], [183.2, 31, -1.3], [188, 13, -1.6],
    [146.5, 46, -2.65], [150, 55, -5.3], [154, 59.5, -7], [157.6, 55.2, -7.2], [166.8, 55.2, -7.1],
    [170, 57.2, -6.7], [174, 54.3, -6.2], [178.3, 54.3, -6.2], [181, 51.7, -6.2], [184, 55, -4.1], [187, 54, -2.55], [189, 42, -2.2], [191, 26, -1.95],
    [192, 27, -1.25], [196, 34.6, -.55], [200, 35, -.25], [204, 23.5], [206, 10]);
  deck('The watering hole', 199, 230, 8, 0, 12);
  lane(210, 8);
  foe('Court of the king', 'grunt', 217, 8, .5, 1.6, 2.3, { wake: 10 });
  cache('Nest on dry land', 223.5, 8, 0);
  lane(237, 8);

  scene(19, 'Racing the flock');
  deck('The runway', 230, 246, 8, 0, 9);
  cp(232, 8);
  row('On the wing', 239, 8, 0, 3);
  stripe(246, 8, 0, 9);
  water(228, 254, -3, 100);
  water(254, 273, -11, 100);
  water(273, 292, -20, 100);
  water(292, 304, -28, 100);
  water(304, 368, -39, 100);
  // A single broad arc across the valley. The moving receivers drift
  // WITH the river. Success means easing the turn as it comes round.
  spring('The flock · take off', 250, 5.6, 0, 9.4, 8, 30);
  spring('The flock · outer bank', 260.4, 1, 6, 7.9, 8.3, 33, { axis: 'z', amp: 1.32, speed: 1.96 });
  spring('The flock · far bend', 275.25, -5.4, 9.8, 8.8, 10.6, 37);
  spring('The flock · sweep back', 291.5, -14, 5, 10.5, 12.2, 37, { axis: 'y', amp: 1.74, speed: 1.55, phase: .1 });
  trail([244, 8.9], [248, 6.5], [251, 13.8, 2.9], [254.4, 19.75, 5.1], [257.5, 14.6, 5.5], [260.4, 1.9, 6],
    [263.3, 11.2, 7.4], [267.8, 18, 9.1], [271, 14.9, 9.6], [274, 2.7, 9.7], [275.2, -4.5, 9.8],
    [279, 8.75, 7.2], [283, 15.8, 5.7], [287, 11.8, 5.45], [290, -2.5, 5], [291.5, -13, 5],
    [295, -1, 4.1], [299, 6.7, 3.6], [303, 7.1, 3.5], [306, -1.2, 3.45], [309, -16, 3.4], [312, -27.1, 3.45]);
  foe('The first bird', 'airlane', 268, 17.5, 9, 2.45, 2.05, { wake: 13, aloft: true });
  foe('Guarding the spit', 'airlane', 300, 6.9, 3.65, 2.3, 2.05, { wake: 16, aloft: true });
  deck('The island', 306.1, 329, -28, 3.45, 10);
  lane(314, -28);
  cache('The last nest', 322, -28, 3.45);
  stripe(329, -28, 3.45, 10, C.orange);
  deck('Between streams', 332.1, 337.6, -27.1, .9, 5.6);
  stripe(337.6, -27.1, .9, 5.6, C.orange);
  crumble('One last loose step', 343.3, -27.1, -2.1, 5.8, 5.6, .75);
  breach('Against the tide', 347.5, -26.45, -39, -1.9, 5.8, { wake: 14.5, phase: 1.4 });
  deck('The sun deck', 349, 360, -28, -1.5, 8.5);
  stack('Beyond the fish', 354.4, -28, -1.9, 3);
  trail([327, -27.1, 2.2], [330.55, -25, 1.25], [334.8, -26.2, .9], [339, -24.2, -.7], [343.3, -26.2, -2.1],
    [347.5, -24.1, -2], [350.4, -27.1, -1.9]);

  scene(20, 'Through the sun');
  deck('Last light', 360, 379, -28, 0, 10);
  lane(365, -28);
  cp(363, -28);
  foe('The sentry', 'grunt', 371, -28, 0, 2, 2.25, { wake: 13 });
  cache('One for the road', 374, -28);
  stripe(379, -28, 0, 10);
  water(368, 389, -41, 116);
  water(389, 406, -51, 116);
  water(406, 429, -63, 116);
  water(429, 446, -74, 116);
  water(446, 547, -99, 116);
  spring('Last light · cast off', 384, -30.4, 0, 11, 10, 36);
  spring('Last light · outward', 396, -40, -7.3, 9.5, 12, 38);
  spring('Last light · pass the sun', 412.3, -50, 1.9, 10.6, 13.6, 32);
  // After the last arc there is dry land to stop on. The warm circle
  // below is a reflection, not a spring. Even a slow step ends in water.
  deck('The diving rock', 420.4, 447, -44.5, 0, 14);
  lane(431, -44.5);
  k.forkShot(429, 475, -66, 1.2, 17.5, 80, 'Look into the sun pool');
  stripe(447, -44.5, 0, 14, C.foam, 1.1);
  trail([378, -27.1], [381, -29.5], [384, -18.8, -2.5], [389, -10.3, -5.65], [392, -14, -6.7],
    [395, -29, -7.2], [396, -39.1, -7.3], [399, -25, -4.55], [403, -18.8, -1], [406, -18.2, .45],
    [409, -24.4, 1.4], [412, -44, 1.85], [413, -49.1, 1.9], [416, -36.5, 1.1], [419, -34.4, .6], [423, -39, .25],
    [428, -43.6], [433, -43.6], [440, -43.6], [445, -43.6], [449, -47], [451, -53], [453, -65], [455, -79]);
  k.pool('The sun pool', 445.9, 487, -86.8, 41);
  k.beach('Trail out of the sun', 474, 487, -90.75, -86, 40);
  trail([457, -86.25], [461, -86.25], [465, -86.25], [469, -86.25], [473, -86.25],
    [477, -86.25], [481, -86.25], [485, -85.85], [488, -85.1]);
  deck('Home bank', 487, 500, -86, 0, 17);
  lane(481, -86);
  row('Touchdown', 493, -86, 0, 4);
  deck('The last crossing', 500, 524, -86, 0, 10);
  box('Clear the sluice', 504, -86, 0, 'nitrobang');
  trail([495, -85.1], [499, -85.1], [509, -85.1], [512, -85.1], [515, -85.1]);
  add('gate', 'Sunset Safari', 518, -86);
  lane(524, -86);
}
