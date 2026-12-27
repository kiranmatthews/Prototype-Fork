import { C } from './kit.mjs';

// A dry riverbed cut high in the cliff. Drop into a right-hander,
// then change bank twice across the line of travel.
export function river(k) {
  const { scene, ribbon, stripe, trail, add, cp, row, rail, yaw, p, water, foe, stack, cache } = k;
  scene(6, 'On the high bank');
  const skate = { color: C.ground, side: C.clay, line: C.rim, sweptLanding: true, depth: 6.5, ds: 2 };
  water(450, 567, 22, 65);
  ribbon('Ridge', [[435, 39.5, -8.8, 10.3], [442, 41, -10, 11], [466, 41, -10.5, 10.5]], skate);
  cp(445, 41);
  add('speedpad', 'Into the valley', 454, 41.04, 0, { yaw: yaw(454), s: [21, .2, 4], boards: true, speed: 21, cycle: 1.24 });
  ribbon('High water', [[466, 41, -10.5, 10.5], [477, 39, -10, 9.6, .045],
    [483, 39, -9, 10], [489, 40.2, -8, 10]], skate);
  stripe(489, 40.2, 1, 17.5, C.orange, .98);
  // The flood tore out the centre of the lip. Charge a jump over it
  // or steer onto the continuous shelf on the right.
  ribbon('Last of the bank', [[480, 39.38, 9.85, 12], [489, 40.2, 9.9, 16.8],
    [501, 37.65, 7, 17.8], [513, 36.3, 9.8, 15]], { ...skate, color: C.stone });
  ribbon('Far lip', [[496.4, 37.9, -11.8, 8.2], [506, 37.1, -13, 9.25], [516, 36, -13, 12],
    [525, 35.9, -14, 12]], skate);
  row('Launch lane', 463, 41, .4, 4);
  trail([439, 41.3], [450.2, 41.9], [458, 41.9], [471.3, 41.1], [478.5, 39.9, -.9],
    [485.6, 40.4, -1.5], [490.4, 42.3, -1.6], [494, 43.1, -1.5], [497.8, 41.9, -1.3],
    [502.3, 39, -1], [510, 37.6], [517.5, 36.9, -2.3]);
  trail([478, 40.2, 6.1], [484, 40.4, 9], [490, 40.85, 12.5], [497, 39.55, 12.2], [505, 38.2, 11.4]);
  // A wide bowl with a bite missing. Grind across the bite above the apex.
  ribbon('Outside of the oxbow', [[525, 35.9, -14, 12], [538, 34.6, -16, 11, -.14],
    [550, 33, -16.5, 6, -.27], [562, 33, -17, 1, -.36],
    [580, 32.4, -18.5, -1.5, -.39], [598, 30.1, -17, 2.5, -.29],
    [613, 27.9, -13.5, 9, -.15], [624, 27.6, -12, 12], [637, 27.6, -11, 11]], skate);
  water(567, 658, 15.3, 64);
  const inside = [[537, 34.7, 4.3], [545, 34.1, 5.45], [553, 34.35, 7.3], [564, 35.6, 9.2],
    [575, 36.5, 10.6], [586, 35.4, 10.8], [597, 33.1, 9.5], [607, 30.8, 8.15],
    [617, 29.45, 6.75], [625, 28.25, 5.1]];
  rail('Inside horn', inside);
  for (const [s, y, u] of inside) k.fruit(s, y + 1, u, 'Cut across the bite');
  trail([525, 36.8, -2.7], [535, 36.2, -4.1], [544, 35.02, -6.3], [553, 34.85, -8.4],
    [562, 34.2, -9.1], [572, 33.85, -9.4], [582, 32.9, -8.55], [593, 32, -8],
    [602, 30.7, -6.1], [610, 29.3, -4], [617, 28.6, -2.8], [627, 28.5, -1.8]);
  foe('Bird around the bend', 'airlane', 582, 34.2, -9.6, 2.25, 2.3, { wake: 24, aloft: true, yaw: yaw(582) });
  row('Two ways home', 632, 27.6, 0, 5);

  scene(7, 'Giraffe gate');
  ribbon('Two heads', [[637, 27.6, -11, 11], [649, 27.6, -11, 11], [663, 25.4, -14.5, 13, .12]], skate);
  // This checkpoint is after the speed pad. Keep the board on a retry.
  cp(641.7, 27.6, 0, { boards: true });
  water(658, 741, 6, 65);
  // A fast chute between the two necks. Keep height on the outside to
  // reach the stack, but that commits you to a jump on the falling bank.
  ribbon('Between their knees', [[663, 24.488, -14.5, -2.2, .12], [674, 21.8, -13.8, -3.3, .09],
    [688, 20.7, -12.1, -1], [698, 20.7, -9.1, .8], [709, 20.7, -11, 3.7]],
    { ...skate, openFront: true, color: C.rim, side: C.stone });
  ribbon('Up the shoulder', [[663, 26.48, 2.8, 13.7, .12], [675, 28.2, 4.4, 15.45, .26],
    [687, 28.3, 5.5, 15, .19], [693, 28.3, 5, 15]], { ...skate, openFront: true, color: C.nest, side: C.leaf });
  stripe(693, 28.3, 10, 10, C.orange, .85);
  ribbon('Falling mane', [[701, 26.9, 4.45, 15], [709, 24.5, 3.6, 14.8],
    [721, 20.7, 2.9, 13.2]], { ...skate, color: C.nest, side: C.leaf });
  stack('Plover eggs', 689.3, 28.3, 10.05, 3, 'life');
  ribbon('Between the two', [[709, 20.7, -11, 3.7], [721, 20.7, -11, 3.15], [725, 20.7, -10.6, 3]],
    { ...skate, color: C.rim });
  ribbon('Flank', [[721, 20.7, 3.15, 13.2], [725, 20.7, 3, 13.2]], skate);
  foe('In the shade', 'turtle', 695.75, 20.7, -2.82, 1.25, 2.2, { yaw: yaw(693), wake: 21 });
  trail([648, 28.5], [656, 27.1, -3.3], [664, 25.45, -7], [673, 23.05, -9],
    [681, 22.1, -8.4], [691, 21.6, -7.5], [697, 21.6, -6.9], [704, 21.6, -4.55], [710, 21.6, -3.2], [719.5, 21.6, -.65]);
  trail([653, 28.1, 4.65], [661, 27.6, 7.2], [668, 27.95, 8.9], [676, 29, 9.8], [684.4, 29.3, 10],
    [692, 29.2, 10], [695.2, 30.6, 10], [698.5, 31, 10], [702, 29.6, 9.45], [707, 26.2, 8.9],
    [716.3, 23.1, 7.9], [723.4, 21.6, 6]);
  ribbon('Shale slide', [[725, 20.7, -10.6, 13.2], [739.5, 17.85, -12, 13.6, -.18],
    [751, 14, -12, 10.4], [757, 14, -11.2, 9]], skate);
  water(741, 803, 2, 55);
  ribbon('Willowmill jetty', [[757, 14, -11.2, 9], [771, 14, -12.8, 8], [782, 14, -10, 9]],
    { base: 1, feetOnly: true, edges: false });
  trail([730, 20.6, 2.2], [739, 18.9], [746, 16.6, -1], [753, 14.9, -1.1], [761, 14.9, -.6]);
  add('bonusplatform', 'Willowmill Cache', 767.4, 14, -8.45, { to: p(767.4, 14.1, -3.5) });
  trail([761, 14.9, -4.55], [764.2, 14.9, -6.1], [769.7, 14.9, -2.1]);
  cache('Back from the cache', 773.1, 14, -.5);
  cp(779, 14);
}
