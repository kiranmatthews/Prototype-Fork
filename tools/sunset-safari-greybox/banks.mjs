import { Body, C } from './kit.mjs';

// Forty metres above the ford is the way home.
export function banks(k) {
  const { scene, shot, water, ribbon, pool, step, glide, cache, stack, row, cp,
    trail, stripe, add, p, emit, foe } = k;
  scene(1, 'The first print');
  water(-14, 166, -8, 58);
  // Keep the low view through the elephant's legs at rest. Release
  // it over the whole approach and first landing, with no cut above
  // the toes, so the turn can carry the camera round to the saddle.
  shot('Through the legs', -21, 21, 1, 4.75, 15.15, 1.3, 61, 21, 58, 74);
  ribbon('Broken rim', [[-10, 0, -7, 9], [-2, 0, -8, 7], [5, 0, -11, 5], [9, 0, -11.5, 6.5]],
    { base: -9 });
  stripe(9, 0, .3, 6);
  pool('Heel pool', [[9, -7, 6.5], [13, -9, 9], [22, -11, 11], [28, -9.5, 10], [39, -6, 8]], -1.45, 28, .4);
  // The left arc breaks once. Its last slope pitches you inwards.
  ribbon('High instep', [[8.97, 0, -11.5, -6], [15, .85, -14, -8.1], [21, 1.65, -15, -9]],
    { line: C.rim, base: -9 });
  ribbon('Broken heel', [[24.3, 1.7, -14, -9], [30, 1.7, -13, -7.5], [39, .4, -10, -4.2]], { base: -9 });
  // The inner edge dips under the water. A swimmer coming back
  // from a missed toe can see the way out and run up the slope.
  ribbon('Cut bank', [[9, 0, 6.3, 9], [12.5, -1.1, 6.9, 11.5, .64],
    [16, -1.1, 7.1, 13, .62], [22, -.75, 9.15, 14, .88],
    [28, -.78, 8.55, 15, .64], [34, -.35, 7.5, 13.6, .37], [39, .4, 7.6, 12]],
    { base: -9, color: C.stone, side: C.clay });
  step('Toe · little', 14.8, .8, -2.4, 6.75, 6.8, { vertical: true, depth: 6.8 });
  // A rounded print with a wet apron at the back. Form the outer
  // slope from the same vertices so there is no slot between the
  // landing and the bank that a swimmer can fall into.
  const middle = [
    [20, 1.7, .45, 3.05], [20.9, 1.7, -1.1, 4.6], [22.15, 1.7, -2.15, 5.65],
    [24.5, 1.7, -2.15, 5.65], [26.6, 1.7, -.7, 5.1], [28.8, -.4, -1.65, 4.65],
    [31.85, -3.4, -2.5, 2.58],
  ];
  ribbon('Toe · middle', middle, { base: -6, ds: Infinity });
  // Fan the apron out at the corners so a swimmer can actually
  // plant their feet, even on a diagonal approach to the print.
  const foot = [[15.9, 5.5], [17.7, 8.5], [20.5, 10.6], [24.5, 10.8],
    [28.5, 9.95], [31.8, 7.5], [33.25, 5.1]];
  const apron = new Body('Sloping toe'), top = [], tiles = [];
  for (const [i, [s, y, , u]] of middle.entries()) {
    const j = 2 * i, [at, edge] = foot[i];
    top.push(p(s, y, u), p(at, -3.4, edge));
    if (i) tiles.push(j - 2, j - 1, j + 1, j - 2, j + 1, j);
  }
  apron.add(top, tiles, C.nest);
  apron.add([top[0], p(20, -3.4, 3.05), top[1]], [0, 1, 2], C.leaf);
  emit(apron, { solid: true, smoothCollision: true, edges: true, grindTopTriangles: tiles.length / 3 });
  step('Toe · long', 33.3, 1.15, 4.3, 6.7, 7.3, { vertical: true, depth: 5 });
  cache('In the footprint', 23.7, 1.7, 1.75);
  trail([3, .9, -.45], [7, .9, -1.5], [11.2, 3, -2.25], [15, 1.7, -2.4],
    [19.3, 4, -.2], [28.4, 4.1, 3], [33.2, 2.05, 4.3], [38.7, 1.3, 3.8]);
  trail([4.4, .92, -7.65], [12, 1.4, -10.15], [17, 2.1, -11.5],
    [22.5, 4.5, -11], [27, 2.6, -10.1], [32, 2.32, -8.6]);
  // Grind the inside edge of the broken heel, leave it on the
  // saddle and steer back out onto the high bank before the flood.
  add('speedpad', 'Catch the instep', 6.5, .045, -9.1,
    { s: [3.1, .2, 2.55], yaw: k.yaw(6.5) + 23, boards: true, speed: 21, cycle: .94, edgeGrinding: false });
  k.rail('High instep · grind', [[9.4, .53, -9.65], [13, 1.38, -10.15],
    [18.5, 2.05, -8.6], [23, 2.48, -8.1], [30, 2.12, -6.7], [36, 1.38, -5.6], [41, .89, -6.35]]);
  ribbon('Bar between the prints', [[39, .4, -10, 12], [44, .4, -10.5, 10], [48, 1.15, -11.8, 12]], { base: -9 });
  foe('In from the reeds', 'grunt', 42.3, .4, 3.2, 2.2, 2, { wake: 12 });

  scene(2, 'A track still filling');
  // Line the start of the climb up with the end of the opening shot
  // across the whole river. Overlapping tilted volumes made the shot
  // switch mid-jump on one side of the print. Follow the bend in yaw.
  const crossing = shot('Into the second print', 21, 82, -2, 3.6, 14.6, 42, 61, 20, 74, 115);
  crossing.cameraFollowCourse = true;
  crossing.yaw = 0;
  crossing.p = [0, 0, -(21 + 82) / 2];
  // Watch the three boxes ride out to the right from the dry bar.
  // The third landing splits them. The next flood gathers them again.
  // A saddle separates the two prints. Even the fullest pool stays
  // below the saddle and the ramp under the elephant's ankle.
  k.basin('Rain in the track', [
    [47.9, -11.95, 10.9, -6.9, 1.15, 2.45], [54, -16.6, 15.6, -7.3, 4.8, 1.7],
    [60, -17.2, 16.65, -7.3, 5.6, 2.5], [64, -17.8, 15.65, -7.3, 5, 3.3, 1, .1],
    [67, -17.15, 14.8, -7, 4.7, -3.6], [70, -16.5, 13.6, -6.55, 4.4, -3.6],
    [73.5, -15.45, 11.55, -5.45, 4, -3.6], [76, -14.4, 8.4, -2.1, 3.55, 2.9, 1, .1],
    [81, -11, 6, 1.35, 1.65, 3.55],
  ], -3.6,
    { id: 1, rise: 3.85, low: 3.3, travel: 1.9, high: 3.45, start: 'crest', wake: 24.5 },
    { feeds: [[60, 14.1, -17.05, 5.8, 12.15], [60.2, 11.5, 16.25, 4.5, 10.65]], speed: 2.95, river: -8 });
  k.gauges([[51.8, -8.1], [51.5, 7.7], [63.8, -11.9], [70.7, 7.5]], -3.6, .25);
  ribbon('Wet clay', [[48, 1.15, -11.8, -5.5], [54, 2.65, -15, -7.1, -.12], [64, 3.65, -17, -9.7, -.24],
    [70, 3.65, -16, -9.8, -.2], [81, 1.35, -11, -6.6]],
    { base: -9, color: C.stone, side: C.clay, line: C.rim, sweptLanding: true, ds: 1.8 });
  trail([44.6, 1.45, -5.55], [48.2, 2.15, -7.9], [53.7, 3.55, -11.4], [59.1, 4.48, -13.35],
    [65.4, 4.56, -14], [71.45, 4.21, -12.4], [77.6, 2.9, -10], [83, 3.08, -5.3]);
  // The high bank dies out. Cut back over the moving toe or drop into the shallows.
  ribbon('Rind', [[48, 1.15, 6.6, 12], [53.45, -1.6, 8.8, 14.55], [60.95, -1.6, 8.6, 13.25],
    [64, .6, 7.4, 13.5], [68.5, .6, 4.9, 10.5]], { color: C.nest, side: C.leaf, base: -9, line: C.rim });
  step('Outer toe', 57, -1.6, .5, 8.5, 9.5, { vertical: true, depth: 7 });
  k.drift(1, 'From the heel', -1.6, 'wood', [54.4, .25], [54.65, 11.2], [54.6, 1.95]);
  k.drift(1, 'From the heel', -1.6, 'wood', [56.9, 1.7], [57.15, 11.55], [57.2, 3.3]);
  k.drift(1, 'From the heel', -1.6, 'wood', [59.5, 2.1], [59.75, 11.9], [59.1, 9.65]);
  glide('An unsettled toe', 67.1, -.9, -1.2, 7.3, 6.5, 2.4, 0, 0, 1.24, -.45);
  step('Dry toe', 76, .55, -3.45, 9.35, 7.4, { vertical: true, depth: 7 });
  stack('Above the wash', 76, .55, -4, 2);
  stripe(48, 1.15, 1.35, 5.8, C.orange, .65);
  trail([44.5, 1.45, 2.9], [47.2, 2.05, 1.8], [51.2, 3.65, 1.2], [52.25, 2.45, .35],
    [62.15, 1.5, -.4], [67.1, 0, -1.2], [71.7, 2.3, -2.8], [79, 1.45, -3.2]);
  trail([50.2, .95, 9.4], [53.2, -.38, 11.1], [61.8, .15, 10.94], [64, 1.5, 10.7],
    [67.2, 1.5, 6.85], [71.45, 4.15, 1.3]);
  k.box('Silk moth', 64.2, .6, 10.75, 'life');

  scene(3, 'Walk between the feet');
  ribbon('Ankle', [[81, 1.35, -11, 8], [85, 3, -10, 7], [89, 3, -8, 8], [103, 3, -7, 7]], { base: -9 });
  cp(87.5, 3, -1.4);
  const scars = new Body('Where the feet fall');
  for (const [s, d, phase] of [[98, -1, .1], [128, 1, .61]]) {
    add('crusher', 'Stamp', s, 3, 3.9 * d, { s: [9.4, 18, 6.4], cycle: 3.45, phase, color: C.ledge, tex: 'solid' });
    for (let j = 0; j < 7; j++)
      scars.box(p(s - 3.7, 3.018, 3.9 * d + (j - 3) * 1.23), [.62, .025, .86], -32, C.red);
  }
  emit(scars, { castShadow: false });
  step('Ball of the foot', 109.5, 4.45, 3.2, 8, 8.7, { depth: 13 });
  step('Cross step', 118.8, 3.85, -2, 7.5, 8.25, { depth: 13 });
  stack('Above the ankle', 109.5, 4.45, 3.2);
  trail([92, 3.9, 2], [97.8, 3.9, 3.85], [102, 3.9, 4.1], [104.6, 6.1, 3.9],
    [114.6, 7, .35], [119.6, 4.75, -2], [124, 5.9, -3], [128, 3.9, -3.6], [133, 3.9, -3]);
  stripe(103, 3, 3.5, 5.4);
  ribbon('Inside ankle', [[102.9, 2.98, -7, -2], [108, .4, -10, -5], [113, .4, -10, -5.7]],
    { color: C.nest, side: C.leaf, base: -9 });
  ribbon('Under the heel', [[116, .8, -10.4, -6], [120, 1.4, -10.5, -6.1], [125, 3, -8.3, -4.4]],
    { color: C.nest, side: C.leaf, base: -9 });
  trail([101, 3.9, -4.3], [107, 1.8, -7.1], [111, 1.3, -8], [114.6, 3.6, -8.4], [119.1, 2.1, -8.6]);
  ribbon('Last footfall', [[124.6, 3, -8.3, 7.9], [134, 3, -7, 8], [141, 4.5, -9.4, 6.2],
    [150, 4.5, -8.6, 5]], { base: -9 });
  row('Sun-dried clay', 145, 4.5, -1.6, 4);
  trail([138.6, 4.9, -2.2], [142.5, 5.4, -1.65], [149, 5.4, -1.55]);
}
