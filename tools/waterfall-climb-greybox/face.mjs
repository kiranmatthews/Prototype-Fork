import { reach } from './kit.mjs';
import { FALLS, MILL } from './course.mjs';

export function face(level) {
  const { scene, rock, post, moss, lily, pool, falls, chevron, fruit, cp, boxes, fish, shove, sluice, shift } = reach(level, FALLS, true);
  scene(6, 'Petal steps');
  rock('First ledge', 17, 35, 17.8, 6, 0, 14);
  cp(22, 17.8);
  pool('Under the first step', 25, 76, 15.48);
  moss('Wet lip', [[35, 17.8, 6], [43, 16.5, 6], [50, 16.5, 5]]);
  lily('Skip', 55.45, 16, 0, 7, 6.2, { along: 1.1, period: 3.8 });
  lily('Step', 64.35, 16, 0, 7, 6.2, { along: 1.1, period: 3.8, bounce: 25 });
  rock('Little step', 69.65, 84, 23, 6, 0, 14);
  pool('Above the first step', 76, 100, 21.68);
  lily('High step', 89.5, 22.2, 0, 7.2, 6.6, { along: .9, period: 3.7, bounce: 26 });
  rock('Crown of the first stair', 95.1, 113, 30, 6, 0, 20);
  // High pair visible from the first flight. Hold Jump as he touches the second flower.
  boxes('Pollen · hold on the second', 95, 37.5, 0, ['w', 'w']);
  fruit([31, 18.65], [38, 18.2], [44, 17.35], [48, 17.35], [51.7, 18.9], [60, 18.45],
    [65.4, 19.55], [67.1, 23.4], [69, 25.6], [71, 25.9], [73, 23.85], [82, 23.85],
    [85.6, 25.2], [90.8, 26.3], [92.6, 30.15], [94.6, 32.6], [96.6, 33.2], [99, 30.85]);

  scene(7, 'The spill stair');
  cp(101, 30);
  pool('Spill stair · tailrace', 100, 148, 28.75);
  sluice('Spring lock · take the leaf', 112.65, 30, 0, 10.4, 5.2, 4.6);
  lily('Unlatched', 128.45, 29.27, 0, 7.4, 6, { along: 1.35, period: 4.2 });
  lily('Spill stair', 137.9, 29.27, 0, 7.2, 6, { along: 1.35, period: 4.2, bounce: 27 });
  rock('First narrow foothold', 143.55, 156, 37.5, 6, 0, 28);
  pool('Spill stair · headrace', 148, 194, 36.52);
  moss('Spray tooth', [[158.5, 38.6, 5], [164.7, 38.6, 5]]);
  rock('Keeper’s seat', 167.3, 175.5, 39.6, 6, 0, 35);
  fish('Silver fin · drop past the bill', 177.1, 36.52, 0, 4.8, 2.2, .5);
  lily('Long drop', 181.4, 37.04, 0, 7.4, 6.4, { along: .9, period: 3.8, bounce: 30 });
  rock('Tail of the race', 188.3, 208, 47.5, 6, 0, 35);
  boxes('Catch between flights', 149, 37.5, 0, ['w', 'ww', 'w']);
  fruit([108, 30.85], [115.4, 30.85], [120.5, 30.85], [124.9, 32.3], [133.1, 31.7],
    [139.2, 33.3], [141.2, 37.75], [143, 40], [145, 40.7],
    [157.2, 40.1], [161.3, 39.45], [166, 41.15], [172.6, 40.45], [177.3, 42.1],
    [183.3, 42.1], [185, 46], [187.3, 49.85], [189.6, 51], [192, 48.35]);

  scene(8, 'On the lip');
  cp(196, 47.5);
  pool('Lower lip', 194, 218, 46.17);
  // Reverse the first stair. This time there is no stone between the flowers:
  // the current at the top of the fall brings the catch to him.
  lily('Over the lip', 213.5, 46.69, 0, 7.3, 6.3, { along: .65, period: 3.6, bounce: 25 });
  pool('Moving landing', 218, 243, 52.5, 22, 46.17);
  lily('At the lip', 222.2, 53.02, 0, 6.9, 6.6, { along: .65, period: 3.6 });
  lily('Out of the lip', 231, 53.02, 0, 7.1, 6.2, { along: .65, period: 3.6, bounce: 26 });
  rock('Shield', 236.75, 257.4, 60.5, 6, 0, 50);
  shove('Keeper · bet on the dry stone', 248, 60.5);
  pool('Shield pool', 243, 278, 59.14);
  moss('Between two fins', [[260, 60.1, 5], [267.4, 60.1, 5]]);
  fish('Silver fin · on the way in', 258.7, 59.14, 0, 2.65, 2.5, .62, 19);
  fish('Silver fin · on the way out', 268.65, 59.14, 0, 2.9, 2.7, .62, 19);
  rock('Head of the mill slide', 270, 280, 61, 8, 0, 57);
  fruit([203, 48.35], [209.6, 49.85], [214.7, 50.25], [216.6, 54.55], [218.8, 56.4], [221, 56.2],
    [226.6, 55.5], [232, 56.3], [233.75, 60.25], [236, 63.45], [238.3, 63.55], [241.2, 61.35],
    [254, 61.4], [258.8, 63.1], [263.4, 60.95], [268.8, 62.75], [272.6, 61.85]);

  scene(9, 'Mill slide');
  cp(277, 61);
  // The old side view gives up depth on solid ground. The exposed
  // outside of the turn looks down into the mill pond. Turn into it.
  pool('Mill intake', 278, 318, 54.48, 28);
  rock('Mill intake · rim', 280, 318, 61, 10, 0, 53);
  for (const d of [282, 293, 304, 315]) chevron(d, 61, 0, 0, true);
  fruit([279, 61.85], [285, 61.85], [290, 61.85], [296, 61.85],
    [301, 61.85], [307, 61.85], [312, 61.85], [317, 61.85]);
  post('Waterwheel pier', 282, 311, 53, 3, -10, 32);
  falls('Waterwheel chute', 284, 310, 54.48, 81, -8.2);
  shift(MILL - FALLS);
  rock('Mill intake · drop', 278, 288, 61, 9, 0, 53);
  pool('Mill pond', 278, 335, 54.48, 32);
  // A full-speed descent one can leave early. The first leaf is long enough to catch
  // both an ordinary hop and the slide. It cancels the downhill pull before the next jump.
  moss('Mill slide', [[288, 61, 9], [292, 60.3, 9, 0, -.35], [303, 56.5, 8.6, 0, -.8], [306.95, 55.7, 8]], .52, .24);
  lily('Brake', 315, 55, 0, 11.8, 9.6, { along: .85, period: 4.8 });
  lily('Return', 326.5, 55, 0, 8, 8.5, { along: .85, period: 4.8, bounce: 28 });
  rock('Sluice rest', 332, 351, 64, 9, 0, 52);
  pool('The last lock', 335, 372, 62.65);
  boxes('Before the upper lock', 338, 64, 0, ['ww', 'w', 'w']);
  sluice('Upper lock · open from below', 350.6, 65.3, 0, 9.5, 5.2, 4.2);
  rock('The latch', 362.4, 380, 65.6, 8.5, 0, 60);
  fruit([284, 61.85], [291, 61.55], [296, 59.83], [301, 58.1], [305, 56.95], [309, 58.25],
    [315.8, 56.05], [321.5, 57.5], [327.7, 59], [329.7, 63], [332.1, 66.5], [334, 67.6],
    [348, 65.85], [351.5, 67.1], [355, 66.15], [358.4, 66.15], [361.25, 67.6]);

  scene(10, 'Window in the falls');
  cp(369, 65.6);
  pool('Window pool', 372, 398, 64.12);
  lily('Window', 385.5, 64.64, 0, 7.8, 8.5, { along: 1.2, period: 4.4, bounce: 33 });
  rock('Window sill', 392.5, 412, 77, 13, 0, 61);
  fruit([376, 66.45], [381.7, 67.8], [386.5, 68.8], [388.3, 73.5], [390.5, 78],
    [392.4, 80.6], [395, 81.5], [397.5, 79.9], [400.5, 77.85], [406, 77.85]);
  chevron(402.5, 77, 0, 0, true);

  scene(102, 'Curtains · first falls');
  shift(FALLS - MILL);
  // Tall vertical sheets behind the springs are the height markers. Break them with
  // backing piers on the rests, leaving depth to read the near edge of a moving pad.
  for (const [a, b, low, high, u] of [
    [19, 48, 13, 59, -10], [51, 73, 14, 77, -7], [81, 100, 19, 78, -9],
    [111, 145, 26, 68, -12], [149, 162, 34, 64, -8], [175, 191, 34, 98, -12],
    [205, 220, 44, 96, -7], [220, 240, 49, 110, -10], [253, 273, 57, 99, -9],
    [282, 301, 48, 90, -8], [305, 333, 51, 112, -11], [345, 363, 60, 120, -9],
    [377, 397, 61, 118, -7],
  ]) {
    const extra = a >= 280 ? MILL - FALLS : 0;
    falls('Plunging water', a + extra, b + extra, low, high, u);
  }
  for (const [a, b, y] of [[21, 99, 12], [99, 192, 26], [192, 277, 43], [322, 411, 48], [411, 436, 59]]) {
    post('Basalt face', a, b, y - 9, 5, -16, 69);
  }
}
