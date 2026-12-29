import { C } from './kit.mjs';

// A dry riverbed cut high in the cliff. Drop into a right-hander,
// then change bank twice across the line of travel.
export function river(k) {
  const { scene, ribbon, stripe, trail, add, cp, row, rail, yaw, p, water, foe, stack, cache } = k;
  scene(6, 'On the high bank');
  const skate = { color: C.ground, side: C.clay, line: C.rim, sweptLanding: true, depth: 6.5, ds: 2 };
  water(450, 567, 22, 65);
  // The long run starts at the watershed. Ease into a trough from a
  // flat checkpoint, then spend the drop on the upturned end of the bank.
  ribbon('Ridge', [[435, 39.5, -8.8, 10.3], [442, 44.35, -8.8, 9.15], [449, 44.35, -9, 9.65],
    [459, 44.35, -9.75, 9.95], [466, 41, -10.5, 10.5]], skate);
  cp(445, 44.35);
  ribbon('High water', [[466, 41, -10.5, 10.5], [474, 38.85, -10, 9.6, .045],
    [479, 38.37, -9.9, 9.85, .02], [483, 38.65, -9, 10], [489, 40.2, -8, 10]], skate);
  stripe(489, 40.2, 1, 17.5, C.orange, .98);
  // The missing lip is a plunge into the scour pool. A low saddle
  // sweeps back onto the road from the left. Carry speed to stay above
  // the water or drop through the broken side and follow the wood out.
  const scour = k.basin('Scour pool', [
    [488.95, -7.94, 9.85, 27, 39.8, 39.8], [493.4, -14.75, 12.9, 27, 39.85, 38.6],
    [498.8, -16.9, 14.55, 27, 37.5, 36.6], [502, -17.65, 14.8, 27, 37.5, 36.45, .15],
    [505.5, -17.75, 14.7, 27, 31.65, 36.6], [510, -17.6, 14.55, 29, 31.65, 36.5],
    [513, -16.6, 13.55, 31.2, 36.85, 36.85, .1], [517, -14.4, 12, 34.15, 36.65, 37.3],
    [520.3, -13, 11.95, 35.95, 36.6, 37.6],
  ], 31.65, { id: 6, rise: 3.25, low: 4.3, high: 3.5, travel: 1.7, wake: 23, start: 'crest' },
  { feeds: [[498.7, 50.85, 18.6, 4.2, 29.35], [498.7, 44.1, -16.75, 4.1, 9.8]], speed: 3.2, river: 22 });
  k.gauges([[496, -13.8], [502.75, -15.35], [508, -6.8]], 31.65, 34.9);
  scour.afloat('Below the lip', [499, -6.4], [499.45, -13.1], [499.25, -10.1]);
  scour.afloat('Below the lip', [501, -7.15], [501.3, -13.9], [501.2, -10.75]);
  k.step('Half a bank', 493.5, 35.2, -7.65, 6.35, 5.6, { vertical: true, depth: 9.2 });
  trail([487.15, 40.6, -6.85], [493.5, 36.1, -7.65], [496.65, 34.45, -9.6],
    [506, 32.32, -10.85], [510.4, 33, -10.45], [516, 34.8, -9.35], [522, 36.83, -7.25]);
  ribbon('Last of the bank', [[480, 38.5, 9.85, 12], [489, 40.2, 9.9, 16.8],
    [501, 37.65, 7, 17.8], [513, 36.3, 9.8, 15]], { ...skate, color: C.stone });
  ribbon('Far lip', [[496.4, 37.9, -4.6, 8.2], [502, 37.45, -4.9, 8.7], [509, 36.78, -4.65, 10.25],
    [516, 36, -5.65, 12], [520.3, 35.95, -6.25, 12], [525, 35.9, -14, 12]], skate);
  ribbon('Scour pool · tail', [[519.95, 35.8, -13, -6.18], [520.3, 35.95, -13, -6.25],
    [525, 35.9, -14, -12.8]], { ...skate, color: C.stone });
  row('Launch lane', 456.4, 44.35, .35, 4);
  trail([439, 43.2], [451.2, 45.1], [462, 43.9], [471.3, 40.48], [478.5, 39.35, -.9],
    [485.6, 40.4, -1.5], [490.4, 42.3, -1.6], [494, 43.1, -1.5], [497.8, 41.9, -1.3],
    [502.3, 38.3, -1], [510, 37.6], [517.5, 36.9, -2.3]);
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
  // A retry lands in the middle of the descent. Keep the board.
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
  // The two giraffe routes come back together on a falling camber.
  // Keep carving on the high right arc to ride up to the jetty. Cut
  // inside as it drops away to skim across the mill's settling pond.
  ribbon('Shale slide', [[725, 20.7, -10.6, 13.2], [731, 19.7, -11.35, 13.35, .08],
    [738, 16.45, -11.75, 13.75, .16]], skate);
  water(741, 803, 2, 55);
  const pond = k.basin('Mill pond', [
    [737.95, -11.65, 13.65, 7.2, 16.1, 19.35], [742, -14.3, 15.85, 7.2, 15.65, 18.6],
    [745.75, -15.65, 16.7, 7.2, 16.3, 17.65, .12], [748.2, -15.5, 16.8, 7.2, 10.45, 17.5],
    [752.8, -15.25, 16.4, 8.7, 10.45, 18.45], [755.4, -14.35, 14.75, 10.15, 15.45, 18, .1],
    [760, -13, 11.95, 12.95, 15.85, 16.1], [762, -12.25, 9.15, 14, 15.55, 15.45],
  ], 10.45, { id: 7, rise: 3.1, low: 4.75, high: 3.75, travel: 1.55, wake: 21, start: 'drain' },
  { feeds: [[743.25, 26.85, -14.85, 3.7, 11.35], [743.25, 28.65, 17.5, 4.05, 15.5]],
    speed: 3.55, river: 2 });
  k.gauges([[741.35, -9.25], [744, 4.15], [753, 4.55], [757.5, -11.6]], 10.45, 13.55);
  // Ride the stream across the middle as the fall swells. At low
  // water all three boxes sit a stroke from the climb to the bonus.
  pond.afloat('Mill race', [746.75, -5.4], [746.25, 2.35], [746.55, -.75]);
  pond.afloat('Mill race', [748.55, -6.25], [748.35, 1.45], [748.45, -1.65]);
  pond.afloat('Mill race', [750.45, -6.9], [750.6, .35], [750.5, -2.65]);
  const arc = { ...skate, base: 2, color: C.stone, side: C.clay, openFront: true };
  ribbon('Mill pond · sweep', [[738, 17.67, 3.25, 13.75, .16], [743, 16.35, 5.25, 14.65, .2],
    [748, 14.82, 6.65, 15.55, .17], [752, 14, 6.4, 14.35, .085],
    [757, 13.92, 3.25, 12.1, .04], [762, 14, .6, 9.2]], arc);
  ribbon('Mill pond · slip', [[738, 15.61, -11.75, 3.25, .16], [741.55, 13.1, -9.45, 2.4, .12],
    [745, 10.28, -6.25, 1.2, .03], [746.35, 9.31, -5.55, .5]], { ...arc, color: C.ground });
  trail([729.8, 20.72, 2.75], [736, 19.05, 6.35], [742, 17.45, 9.15], [748.3, 15.58, 10.8],
    [754.55, 14.88, 8.9], [760.35, 14.9, 5.8], [766.5, 14.92, 2.7]);
  trail([730, 20.34, -1], [736.5, 17.5, -2.3], [742, 13.37, -3.45],
    [754, 11.1, -7.25], [759.25, 13.4, -7.7]);
  // The fixed shelf widens at the bonus and then pinches down. The
  // short rise takes speed off before the turning paddles come into view.
  ribbon('Willowmill jetty', [[762, 14, -12.25, 9.2], [768, 14, -12.8, 8.1],
    [774.15, 14, -8.5, 7.5], [777.8, 15.4, -7.5, 6.8], [782, 15.4, -6.8, 6.8]],
    { base: 1, edges: false });
  add('bonusplatform', 'Willowmill Cache', 767.4, 14, -8.45, { to: p(767.4, 14.1, -3.5) });
  trail([761, 14.65, -4.55], [764.2, 14.9, -6.1], [769.7, 14.9, -2.1]);
  cache('Back from the cache', 773.1, 14, -.5);
  cp(779, 15.4);
}
