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
  shot('Through the legs', -21, 21, 2, 3.5, 15.15, 9.5, 61, 21, 58, 74);
  // Split the brow under the player. The left side drops into a long
  // sweeping trough. The short right tongue stays high over the toes.
  ribbon('Broken rim', [[-10, 2.55, -7, 9], [-2, 2.55, -7.5, 7.5], [2, 2.55, -8.5, 6.5]], { base: -9 });
  ribbon('First tongue', [[2, 2.55, -1.8, 6.5], [5.75, 2.45, -2.7, 5.75], [9, 1.9, -3.7, 6.5]],
    { base: -9, openFront: true });
  stripe(9, 1.9, .25, 5.8);
  const heel = pool('Heel pool', [[9, -7, 6.5], [13, -9, 9], [22, -11, 11], [28, -9.5, 10],
    [32.3, -8.25, 9.6], [39, -6, 8]], -1.45, 32.3, .4);
  // The back of the middle toe slides into a quiet pocket. Take this
  // line to learn the water spin before the first moving cargo.
  // Leave a stroke of clear water below the apron before the first box.
  // The rider's head reaches the surface before the feet leave the slope.
  heel.afloat('In the heel', [34.17, -.6]);
  heel.afloat('In the heel', [34.33, -2.55]);
  const instep = { line: C.rim, base: -9, ds: 1.45, sweptLanding: true };
  ribbon('High instep', [[2, 2.55, -8.5, -1.8], [6, 1.74, -10.1, -3.35, -.1],
    [10.5, .36, -11.6, -4.9, -.15], [15, -.14, -12.6, -6.25, -.18],
    [20, .42, -13.95, -7.6, -.17], [25, 1.54, -14, -8.05, -.09], [30, 1.72, -13, -7.25],
    [34, 1.17, -11.8, -5.95, -.09], [37, .68, -10.95, -5.4, -.05], [39, .4, -10, -5.45]], { ...instep, openFront: true });
  // The inner edge dips under the water. A swimmer coming back
  // from a missed toe can see the way out and run up the slope.
  ribbon('Cut bank', [[9, 0, 6.3, 9], [12.5, -1.1, 6.9, 11.5, .64],
    [16, -1.1, 7.1, 13, .62], [22, -.75, 9.15, 14, .88],
    [28, -.78, 8.55, 15, .64], [34, -.35, 7.5, 13.6, .37], [39, .4, 7.6, 12]],
    { base: -9, color: C.stone, side: C.clay });
  step('Toe · little', 14.8, 1.1, -1.55, 6.75, 6.8, { vertical: true, depth: 6.8 });
  // A rounded print with a wet apron at the back. Form the outer
  // slope from the same vertices so there is no slot between the
  // landing and the bank that a swimmer can fall into.
  const middle = [
    [20, 1.7, .45, 3.05], [20.9, 1.7, -1.1, 4.6], [22.15, 1.7, -2.15, 5.65],
    [24.5, 1.7, -2.15, 5.65], [26.6, 1.7, -.7, 5.1], [28.53, -.4, -1.65, 4.65],
    [30.95, -3.4, -2.5, 2.58],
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
  trail([3, 3.45, .15], [7, 3.15, -.5], [11.2, 4, -1.2], [15, 2, -1.55],
    [19.3, 4, -.2], [28.4, 4.1, 3], [33.2, 2.05, 4.3], [38.7, 1.3, 3.8]);
  trail([27.4, 1.83, .3], [29.45, -.23, -.15], [36, -.84, -.65]);
  trail([4.5, 3, -4.25], [9.5, 1.57, -6.6], [15, 1.45, -8.4], [22, 2.85, -8.45],
    [29, 3.2, -7.75], [36, 2.13, -6.6]);
  // The rail comes out of the slope at wheel height. Its last tangent
  // runs straight into the next bank, leaving time to carve away.
  k.rail('High instep · grind', [[8, 1.38, -6.1], [11.6, .8, -7.4], [15, .66, -8.4],
    [22, 1.88, -8.45], [29, 2.27, -7.75], [36, 1.21, -6.6], [41.5, .81, -6.65]]);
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
  const secondPrint = k.basin('Rain in the track', [
    [47.9, -11.95, 10.9, -6.9, 1.15, 2.45], [54, -16.6, 15.6, -7.3, 4.8, 1.7],
    [60, -17.2, 16.65, -7.3, 5.6, 2.5], [64, -17.8, 15.65, -7.3, 5, 3.3, 1, .1],
    [67, -17.15, 14.8, -7, 4.7, -3.6], [70, -16.5, 13.6, -6.55, 4.4, -3.6],
    [73.5, -15.45, 11.55, -5.45, 4, -3.6], [76, -14.4, 8.4, -2.1, 3.55, 2.9, 1, .1],
    [81, -11, 6, 1.35, 1.65, 3.55],
  ], -3.6,
    { id: 1, rise: 3.85, low: 3.3, travel: 1.9, high: 3.45, start: 'crest', wake: 24.5 },
    { feeds: [[60, 14.1, -17.05, 5.8, 12.15], [60.2, 11.5, 16.25, 4.5, 10.65]], speed: 2.95, river: -8 });
  secondPrint.afloat('First wash', [51.05, -.6], [51.35, 6.1], [51.12, 3.5]);
  k.gauges([[51.8, -8.1], [50.7, -4.15], [63.8, -11.9], [70.7, 7.5]], -3.6, .25);
  ribbon('Wet clay', [[48, 1.15, -11.8, -4.25], [53, 1.46, -14.35, -5.65, -.16],
    [59, 2.4, -16.35, -7.5, -.33], [64, 3.12, -17, -9.2, -.35],
    [70, 3.05, -16, -9.8, -.27], [75, 2, -14.1, -8.45, -.16], [81, 1.35, -11, -6.6]],
    { base: -9, color: C.stone, side: C.clay, line: C.rim, sweptLanding: true, ds: 1.55 });
  trail([44.6, 1.45, -7], [48.2, 2.15, -8.35], [53.7, 2.55, -10.45], [59.1, 3.47, -12.55],
    [65.4, 4.18, -13.65], [71.45, 3.76, -12.4], [77.6, 2.66, -10], [83, 3.08, -5.3]);
  // The high bank dies out. Cut back over the moving toe or drop into the shallows.
  ribbon('Rind', [[48, 1.15, 6.6, 12], [53.45, -1.6, 8.8, 14.55], [60.95, -1.6, 8.6, 13.25],
    [64, .6, 7.4, 13.5], [68.5, .6, 4.9, 10.5]], { color: C.nest, side: C.leaf, base: -9, line: C.rim });
  // The second stop puts cargo along the right wall. Grade the
  // inside edge down into the channel to reach it even at low water.
  ribbon('Rind · shallows', [[52.6, -4.25, 5.85, 8.25, .92], [53.45, -3.38, 4.75, 8.8, .88],
    [57.2, -3.36, 4.7, 8.7, .88], [60.95, -3.45, 4.4, 8.6, .88]],
    { base: -8, color: C.nest, side: C.leaf });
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
  // A fast rail exit carries diagonally past the checkpoint. Curl the
  // far shoulder up to bleed off speed before the first stamp. The
  // flat inside it stays wide enough to charge a jump past the foot.
  k.bank('Ankle', [
    [81, 1.35, -11, 5.8, 8, 0], [83, 2.175, -10.5, 5.7, 7.5, 0],
    [85, 3, -10, 5.65, 7.2, 0], [87, 3, -9, 5.85, 8.8, .32],
    [89, 3, -8, 6.1, 11.8, 1.6], [91, 3, -7.8, 6.25, 14.35, 2.99],
    [94, 3, -7.55, 6.4, 16.55, 4.36], [96.5, 3, -7.35, 6.35, 16.5, 4.28],
    [99, 3, -7.2, 6.05, 13.7, 2.82], [101.3, 3, -7, 5.9, 10.2, .96],
    [103, 3, -7, 5.8, 7, 0],
  ].map(([s, y, l, toe, r, rise]) => [
    p(s, y, l), p(s, y, toe), p(s, y + rise * .21, toe + .46 * (r - toe)), p(s, y + rise, r),
  ]), -9, true);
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
