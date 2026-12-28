import { FALLS } from './course.mjs';
import { reach } from './kit.mjs';

export function river(level) {
  const { scene, add, point, rock, post, moss, lily, pool, stream, wake, eddy, falls, bank, arch, chevron, fruit, cp, boxes, shove, sluice, shift } = reach(level, 0);
  scene(1, 'First drift');
  pool('Reedwater', -32, 213, -.52);
  // The first falls bracket the two moves the river teaches. One is behind a
  // single green leaf, the other behind the islet beside the pair of leaves.
  falls('Spring on the right', 8, 15, -.52, 13, 52);
  falls('Spring on the left', -20, -13.4, -.52, 17, 95);
  falls('Above the ferry', -18, -9.75, -.52, 16, 154);
  rock('Fishing step', -10, 10, 1.8, 12, 0, -1);
  add('clock', 'Upstream time trial', { p: point(-4, 1.8, -2.8) });
  boxes('Split the pair', 6, 1.8, 0, ['w', 'w']);
  moss('First slide', [[10, 1.8, 10], [19, .35, 10, 0, -.48], [27, .35, 9]]);
  rock('Feel the brakes', 27, 37, .35, 9);
  chevron(35, .35);
  lily('First drift', 42.5, 0, 0, 7, 8, { across: 1.45, period: 5.2 });
  rock('The far lip', 48, 59, .7, 9);
  boxes('Catch after the slide', 53, .7, 0, ['w', 'ww']);
  moss('The left fork', [[59, .7, 9], [66, .2, 8.6, -.9, .54], [75, .2, 7.75, -2]]);
  lily('The pair · out', 80.25, 0, -1.9, 6.8, 7, { across: 1.35, phase: .22 });
  lily('The pair · in', 89, 0, .65, 6.8, 7, { across: 1.35, phase: -.02 });
  rock('Broad anvil', 94.5, 120, .8, 13);
  fruit([13, 2.1], [20, 1.2], [25, 1.2], [38.8, 2.55], [41.1, 1.6], [46.6, 2.35],
    [61, 1.4], [67, 1, -1.3], [73, 1, -2], [77.7, 2.6, -2], [84.65, 2.35, -.55], [93.4, 2.45, .7], [97.4, 1.65]);
  // The stationary reward lies on the outside of both drifts. To get it, leave the leaf and return.
  rock('Quiet creek islet', 80.5, 88, .9, 4.4, -10);
  boxes('First detour', 84.2, .9, -10, ['w', 'wL', 'w']);
  fruit([82.2, 2.8, -6.8], [86.8, 2.9, -6.6]);

  scene(2, 'Counterbank');
  cp(101, .8);
  shove('Keeper · room to sidestep', 113, .8);
  boxes('Go around the keeper', 114, .8, -3.8, ['ww', 'w']);
  moss('Counterbank', [[120, .8, 11], [126, .94, 11, -.6, 1.55], [133, .88, 9, -2.5, 1.4], [136, .25, 7.6, -4]]);
  rock('Ferry jetty', 136, 144, .25, 8, -4.85);
  post('Split basalt', 129, 132, -.6, 4.6, 2.3, 5);
  wake(149.7, -.52, 0, 6.9);
  lily('Bank to bank', 149.7, 0, 0, 7.2, 7.6, { across: 5.3, phase: .62, period: 5.6 });
  rock('The opposite bank', 155.5, 169, .65, 8, 5);
  chevron(165, .65, 4);
  moss('On the diagonal', [[172, .65, 7, 3.6], [178, .6, 6.5, 2], [183, .5, 6.5, .3]]);
  rock('Pink water lookout', 185.8, 197, .85, 10);
  boxes('Head for the rose', 188.8, .85, 0, ['w', 'ww', 'w']);
  // The ordinary bounce always gets up. A pink skirt can be read even at water height.
  lily('First flower', 202.5, 0, 0, 7, 8, { across: 1.45, period: 5.2, bounce: 23 });
  rock('Salmon pool sill', 208.05, 226, 5.5, 11, 0, -1);
  falls('Salmon pool · wings', -16, -5.5, -.52, 5.2, 210);
  falls('Salmon pool · wings', 5.5, 16, -.52, 5.2, 210);
  fruit([117, 1.7, -1], [123, 1.65, -2], [129, 1.48, -3], [136, 1.61, -4], [142, 1.1, -4.9],
    [146.3, 2.3, -4.7], [153.8, 2.45, 4.3], [159, 1.5, 5], [170.4, 3.2, 4], [178, 1.4, 2.2],
    [184.5, 2.75, .3], [198.8, 3], [203, 2.15], [204.5, 5.6], [206.8, 8.1], [209, 8.2], [211, 6.55]);

  scene(3, 'Running upstream');
  cp(216, 5.5);
  pool('Kingfisher pool', 213, 303, 4.18);
  // Enter on the right. The first grind carries the rider through the
  // middle. The next bar trails it by one flight, so jump straight ahead.
  shift(0, true);
  falls('Kingfisher · feeder falls', 228, 251, 4.18, 17, 13.6);
  shift(0, false);
  chevron(224.75, 5.5, 2.15);
  stream('Kingfisher · first catch', 233.3, 4.18, 7.4, 3, 9, 2.8);
  stream('Kingfisher · second catch', 245.8, 4.18, 7.4, 3, 9, 2.8, 1.55);
  wake(233.3, 4.18, 0, 13);
  wake(245.8, 4.18, 0, 13);
  rock('Crooked landing', 253, 263, 5.2, 11, -.85);
  boxes('Boat landing', 258, 5.2, -2.15, ['w', 'ww']);
  // Two drifts with the same clock: the second comes to where the first was a second earlier.
  lily('Follow the first', 268.5, 4.7, -1.5, 7.2, 8.2, { across: 2.4, period: 4.2, phase: .31 });
  lily('Its wake', 277, 4.7, -1.5, 7.2, 8.2, { across: 2.4, period: 4.2, phase: .06 });
  rock('Feather stone', 282.5, 288, 5.3, 7.5, -1.5);
  lily('Kingfisher', 293.5, 4.7, -1.5, 7, 7, { across: 1.8, period: 4.4, bounce: 25 });
  rock('Lock landing', 299.1, 323, 11.8, 12, 0, 3.8);
  falls('Kingfisher · left', -17, -6, 4.18, 11.55, 302);
  falls('Kingfisher · right', 6, 20, 4.18, 11.55, 302);
  fruit([221, 6.35, 1.7], [224, 6.35, 2.15], [227.5, 7.75, 2.15], [231, 6.2, 1.7],
    [235, 6.2, .45], [239.5, 7.65], [244, 6.2, -.55], [248, 6.2, -1.8], [251.8, 7.65, -2.15],
    [260, 6.05, -1.4], [265, 7.35, -1.5], [272.8, 7.05, -1.5], [281, 7.2, -1.5],
    [290, 7.5, -1.5], [294.7, 8, -1.3], [296.2, 11.5, -1], [298, 14.1, -.8], [300.3, 14.35, -.6], [302.3, 12.9, -.4]);

  scene(4, 'The sluice');
  cp(307, 11.8);
  pool('The forebay', 303, 394, 10.38);
  // The first gate stays open. Give Spin an object on the approach, in the same lane.
  boxes('Wake the lock', 321.1, 11.8, 0, ['w', 'ww', 'w']);
  sluice('First lock · latches', 322.65, 11.8, 0, 10.5, 5.6);
  rock('Keeper’s foot', 335.5, 343, 12.3, 8);
  moss('Behind the lock', [[343, 12.3, 8], [351, 11.2, 8, 1], [362, 11.2, 7, 3]]);
  shove('Keeper · push back on moss', 354.5, 11.2, 1.8);
  lily('By the sluice', 367.2, 10.9, 3.1, 7.9, 8.6, { across: 2.1, period: 4.5 });
  rock('Fish stair', 373, 378.5, 11.6, 6.8, 2.8);
  lily('Fish stair', 384, 10.9, 2, 7.4, 7.6, { across: 1.6, period: 5, bounce: 26 });
  rock('Rim of the eddy', 389.7, 410, 18.4, 13, 0, 10);
  falls('Fish stair', -18, -6.5, 10.38, 18.12, 392);
  falls('Fish stair', 6.5, 18, 10.38, 18.12, 392);
  fruit([315.5, 12.65], [325, 12.65], [330.5, 12.65], [334.4, 14.25], [340, 13.15], [346, 12.8, .5],
    [358.5, 12, 2.7], [364, 13.36, 3], [371.7, 13.25, 3], [380, 14, 2.6], [385.3, 14.3, 1.8],
    [386.9, 18, 1.5], [389, 20.7, 1.1], [391.2, 21.35, .7], [393.6, 19.6, .3]);

  scene(5, 'The water clock');
  cp(399, 18.4);
  pool('The eddy', 394, 451, 17.05, 50);
  pool('Apron of the lower falls', 451, FALLS + 25, 17.05, 31);
  // A complete circuit. Every 2.6 s the next leaf is at the nose. Staying on it past the exit
  // shows the other side of the rock and brings the rider back to the departure point.
  for (let i = 0; i < 4; i++)
    lily('Clock ' + (i + 1), 423, 17.57, 0, 7.35, 7.35, { along: 7.6, across: 8.4, period: 10.4, phase: .108 + i / 4, spin: -12 });
  eddy(423, 17.05, 8.4, 1);
  rock('Clock spindle', 420.3, 425.7, 18.65, 5.4);
  boxes('Hands of the clock', 423, 18.65, 0, ['w', 'wL', 'w']);
  fruit([406, 19.25], [412.2, 20.5], [417, 18.7, -5.5], [423, 18.7, -8.4], [428.5, 18.7, -5.6],
    [423, 20, -4.3], [423, 20, 4.3], [423, 18.7, 8.4], [434.1, 20.2]);
  rock('Mouth of the falls', 436, 452, 18.25, 12);
  arch('Threshold', 447, 18.25, 13, 8);
  boxes('Last of the river', 442, 18.25, 0, ['ww', 'w']);
  // Continue around the foot of the falls. The left branch runs behind
  // the water to the bonus. The stripe of fruit walks the exposed rim.
  rock('Spillway crescent', 452, FALLS + 17, 17.8, 14, 0);
  rock('Spillway wing', 455, 474, 17.8, 6, -10);
  add('bonusplatform', 'Behind the spillway', { p: point(464, 17.8, -9.7), to: point(464, 17.92, -3.4) });
  fruit([449, 19.1], [455, 18.65], [460, 18.65], [465, 18.65], [470, 18.65], [475, 18.65], [480, 18.65], [485, 18.65],
    [459, 18.65, -4.5], [461, 18.65, -7.7]);
  chevron(457, 17.8, 0, 0, true);
  chevron(473, 17.8, 0, 0, true);
  // The waterfall separates as he comes out of the arch. Its shoulders keep falling on either side.
  for (const sign of [-1, 1]) {
    const zone = [...point(440, 19.5), 22, 16, 16];
    falls('The parting veil', sign < 0 ? -11 : 0, sign < 0 ? 0 : 11, 17, 62, 452,
      { by: 'runner', zone, to: { move: [sign * 12, 0, 0] }, seconds: 1.18, ease: 'slide', dust: 0, gone: true });
  }
  scene(101, 'Banks · lower river');
  // A curtain around the outside of the bend, clear of the bonus pad.
  for (let s = 452; s < FALLS + 14; s += 4) {
    post('Spillway flutes', s, s + 3.95, 14, 2, -16.2, 67);
  }
  for (const sign of [-1, 1]) {
    bank(-16, 110, -.52, 11, 19 * sign);
    bank(110, 213, -.52, 16, 19 * sign);
    bank(213, 303, 4.18, 21, 19 * sign);
    bank(303, 394, 10.38, 22, 19 * sign);
    // Keep the near bank below the lens as the camera pulls out past the arch.
    bank(394, sign > 0 ? 427 : 451, 17.05, 34, 21 * sign);
  }
  // In the narrows the edges are close, but there is water between them and the course.
  for (const [a, b, h, w] of [[-12, 32, 7, 11], [34, 71, 5, 15], [101, 140, 10, 14], [166, 200, 15, 13],
    [215, 244, 22, 15], [254, 292, 13, 15], [308, 333, 24, 12], [341, 382, 20, 16], [436, 451, 38, 11]]) {
    for (const sign of [-1, 1]) post('Gorge', a, b, -1, 7, sign * (w + 3.5), a === 436 && sign > 0 ? 20 : h + (sign === 1 ? 3 : 0));
  }
}
