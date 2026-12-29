import { Body, C } from './kit.mjs';

export function bluffs(k) {
  const { scene, ribbon, stack, cp, trail, cache, step, box, row, crumble, spring,
    water, p, yaw, add, emit, stripe, foe, glide } = k;
  scene(4, 'A fork in the tree');
  water(166, 231, -2, 56);
  ribbon('Root ball', [[150, 4.5, -8.6, 5], [157, 5.9, -7, 7], [165, 5.9, -6, 9]], { base: -9 });
  cp(159.5, 5.9, .25);
  const log = { color: C.rim, side: C.clay, depth: 2.35, line: C.stone };
  // The left limb rises, crosses the other one on the bend and snaps
  // off. The low limb passes right underneath it.
  ribbon('Split trunk · high fork', [[165, 5.9, -6, .3], [173, 8.8, -8.4, -3],
    [182, 12.9, -6.7, -1.2], [190, 14.85, -.4, 4.6], [196, 14.45, 3.5, 8.5]], log);
  ribbon('Split trunk · low fork', [[165, 5.9, .4, 9], [174, 4.8, 4, 10],
    [184, 4.8, 1.5, 7.6], [193, 5.1, -6.6, -.65], [198, 5.95, -9, -3.3]], log);
  step('Broken bough', 202.4, 13.15, 5.1, 6.4, 6.9, { color: C.nest, side: C.leaf });
  stack('The weaver nest', 202.6, 13.15, 5.15, 3, 'life');
  stripe(198, 5.95, -6.1, 5.5, C.orange);
  spring('Spring in the hollow', 201.7, 3.55, -5, 8, 7.7, 26);
  ribbon('Crotch', [[207, 10, -7.5, 7.8], [214, 10, -9, 8],
    [222, 12.8, -6, 7], [228, 13.5, -7, 6.2], [237, 13.5, -7, 6.4]], { base: -4 });
  trail([165, 6.8, -2.9], [171, 9, -5.3], [178, 12, -5.1], [185, 14.5, -1.8],
    [191, 15.7, 2.8], [195, 15.45, 5.6], [197.7, 17.1, 5.7], [205.3, 13.9, 4.75], [209, 10.9, 2.6]);
  trail([165, 6.8, 4.3], [172, 6, 6.8], [179, 5.7, 6.1], [185, 5.7, 3.5], [191, 5.9, -1.9],
    [197, 6.7, -6], [201, 4.7, -5], [203, 10, -4.7], [206, 12.3, -4], [210, 10.9, -2.9]);
  foe('Fork lookout', 'grunt', 212, 10, 0, 2.6, 2.25, { wake: 14 });
  cache('The two limbs meet', 231.4, 13.5, -.8);

  // Spin to lay down a limb or skip the hinge via the two loose rafts.
  water(231, 297, 4.6, 52);
  add('spinbridge', 'Split out the heartwood', 236.9, 13.5, -2.7, {
    yaw: 90 + yaw(237), s: [16.2, .87, 5.7], cycle: .72, color: C.gold, tex: 'solid',
  });
  for (const [s, y, u] of [[241.6, 13, 5.15], [250.6, 13.5, 6.9]]) crumble('Sloughing bark', s, y, u, 6, 6, .93);
  ribbon('Broken end', [[253, 13.5, -6.5, 8.6], [261, 14.3, -7, 9.5], [268, 14.3, -6, 7]], { base: 3 });
  for (let i = 0; i < 4; i++) box('The broken ring', 264, 14.3, -2.7 + .96 * i);
  box('Above the crack', 264, 15.26, -1.74);
  ribbon('Next ring', [[271.4, 15.4, -2, 7.8], [277, 18.95, -4, 8.5], [281.7, 21.65, -5.7, 7.7], [286, 21.65, -7, 7]], { base: 2 });
  stripe(268, 14.3, 1.7, 5.4);
  cp(283, 21.65);
  trail([221, 13.35, .7], [227, 14.4, -.8], [235, 14.4, -2.6], [240, 14.4, -2.7], [246, 14.4, -2.7],
    [251, 14.4, -2.7], [257, 14.8, -2], [267.3, 15.2, .9], [269.6, 17.3, 1.45], [274, 18.1, 2.25]);

  scene(5, 'The oxbow');
  // The outside seam stays above the spray. Inside the turn the two
  // lifts shorten the climb, but the first one sinks below the flood.
  water(297, 377, 9, 52);
  // Give the outside rail a downhill run-in directly off the checkpoint.
  // The short inside prow runs out over the first lift.
  ribbon('Overhang', [[286, 21.65, -7, 7], [288.4, 21.06, -8.45, 7.1], [292, 19.1, -10, 6.8],
    [295, 17.75, -11, 6]], { base: 7, sweptLanding: true });
  ribbon('Ochre seam', [[295, 17.75, -11, -7.4], [299, 18.3, -14.3, -10.45], [304, 19.8, -15, -11.15], [311, 20, -16, -10.8]],
    { base: 8, line: C.rim });
  ribbon('Saddle', [[313, 20.8, -16, -10], [320, 21.3, -15.4, -8.4], [327, 21.3, -15, -8]], { base: 8 });
  step('Stone fig', 334, 22.4, -11.4, 8.45, 12.25, { depth: 15 });
  ribbon('Around the falls', [[340, 23.6, -13, -7.3], [349, 26.1, -11, -4.7],
    [357, 26.1, -10, -3.9], [363, 26.6, -9, -2.6]], { base: 8, line: C.rim });
  // Hold the outside seam on a board by catching the bar at the
  // first break. It sweeps over the pool and rejoins before the veil.
  k.rail('Arc through the spray', [[287.5, 21.85, -2.35], [293.7, 19.4, -3.05],
    [301, 18.1, -3.65], [308, 18.35, -4.15], [314, 19.16, -4.6],
    [320, 20.38, -5.7], [324, 21.15, -7.45], [329.25, 22.4, -9.6]]);
  stack('A clutch in the spray', 352.7, 26.1, -7.4, 3, 'life');
  const curtain = new Body('The parting falls');
  for (let j = 0; j < 8; j++)
    curtain.box(p(348.3, 33.1, -12.2 + j * 1.27), [1.31, 15.2, .72], yaw(348.3), [C.water, C.falls, C.foam, C.falls][j % 4]);
  emit(curtain, { doubleSided: true, castShadow: false,
    cue: { by: 'runner', zone: [...p(340.5, 24, -10), 13, 22, 13], to: { move: [0, 13, 0] }, seconds: .68, ease: 'slide' } });
  trail([289.3, 21.45, -4], [295, 18.65, -9.2], [302, 20.3, -11.7], [308, 20.8, -13.3],
    [312, 23.6, -13.8], [317, 21.95, -12.1], [325.5, 22.2, -11.2], [328.2, 24.5, -11.7],
    [332.6, 23.3, -11.6], [338, 25.5, -11], [343.5, 25.5, -9], [349, 27, -7.85], [360, 27.2, -6.4]);
  const oxbow = k.basin('Spring under the seam', [
    [294.95, -10.75, 5.8, 9.55, 19.9, 19.8], [300, -15.1, 13.5, 9.55, 22.7, 21.5],
    [304, -16.5, 15.35, 9.55, 23.2, 21.4, 1, .12], [307.5, -17.6, 15.45, 9.55, 23.6, 13.4],
    [312.5, -18.3, 15.75, 9.55, 23.25, 13.4], [318, -17.7, 15.8, 10.65, 24, 13.4],
    [321.5, -16.8, 15.3, 13.45, 23.75, 21.55, 1, .15], [326, -16.3, 14.75, 17.8, 24.2, 22.65],
    [328, -15.9, 14.4, 19.4, 24.5, 22.9],
  ], 13.4, { id: 4, rise: 3.85, low: 3.8, travel: 1.85, high: 4.1, wake: 9, start: 'drain' },
  { feeds: [[302, 30.6, -16.3, 5.6, 13], [302, 27.2, 14.4, 3.8, 6.1]], speed: 3.35, river: 9 });
  k.gauges([[298, -4.8], [302, 10.9], [312.5, -7], [319, 12]], 13.4, 17.25);
  // Wood takes the sheltered inlet under the arc. Keep the Nitro
  // downstream, with room to break both boxes before it crosses.
  oxbow.afloat('Under the arc', [300.25, -6.45], [300.55, -3.35], [300.42, -4.5]);
  oxbow.afloat('Under the arc', [302.22, -7.8], [302.65, -4.3], [302.45, -5.95]);
  ribbon('Climb to the saddle', [[309.3, 10.7, -9.55, -5.7], [314, 14.15, -9.5, -5.15],
    [319, 17.4, -8.65, -5.3], [324, 20.05, -8.15, -5.95], [327, 21.3, -8.2, -5.97],
    [332, 22.4, -9.65, -6.9]], { base: 9, color: C.nest, side: C.leaf });
  trail([306.1, 14.05, -8.4], [311, 14.1, -7.8], [316.3, 16.5, -7.4], [322.5, 20.2, -7.05], [328, 22.5, -7.55]);
  step('First basin', 302, 15.65, 2.5, 8.4, 9, { vertical: true, depth: 7 });
  glide('Rising water', 313, 17.42, 6.95, 7.1, 7.4, 0, 1.3, 0, 1.5, 1);
  // Only the first swimming channel has a charge. A swimmer who
  // ducks behind the lift can ride the next rise up the sloping bed.
  k.drift(4, 'Caught in the spring', 13.11, 'nitro', [307.8, -4.9], [306.65, 8.15], [307.75, 1.6]);
  ribbon('Wet step', [[313, 10, -3.8, 2], [319.5, 15.13, -3, 3.6],
    [324, 18.82, -.85, 5.75], [327.2, 19.6, 1, 6.8]], { base: 9, color: C.nest, side: C.leaf });
  step('Second basin', 325, 19.75, 8.6, 9, 8, { depth: 11 });
  glide('Full spring', 337.5, 22.35, 6.5, 6.7, 6.9, 0, 1.85, 0, 1.8, 3);
  step('Overflow', 347, 24.2, 2.4, 7.9, 8.1, { depth: 17 });
  step('Above the falls', 357.8, 25, 4.2, 7, 9, { depth: 17 });
  trail([287, 22.32, 1], [294, 18.65, 1.65], [296.7, 20.7, 2.15], [302, 16.55, 2.5],
    [307.6, 19.2, 4.5], [313, 19.75, 6.9], [319.8, 21.5, 7.95], [325, 20.65, 8.6],
    [331.6, 24.8, 7.8], [337.5, 25.2, 6.5], [342.5, 27.4, 4.5], [347, 25.1, 2.4],
    [352.4, 27.4, 3.1], [357.8, 25.9, 4.2], [363, 28.1, 3.7]);
  ribbon('Spill lip', [[365, 26.6, -9, 7], [372, 26.6, -7.2, 7], [385.5, 26.6, -6, 6.5]], { base: 7 });
  cp(372, 26.6);
  row('Flood debris', 379, 26.6, 0, 4);
  stripe(385.5, 26.6, -.45, 7, C.orange);
  water(377, 450, 17, 55);
  // A dry run for the ear. A normal bounce reaches the left ledge,
  // a held bounce reaches the high shelf on the right.
  spring('Over the dam', 389.1, 24.2, 0, 9, 7.9, 28);
  ribbon('The lower step', [[395, 29.7, -7.4, 2], [400, 29.7, -9.7, .6],
    [410, 32.9, -11, -2.6], [414, 32.9, -10.5, -2.9]], { base: 15 });
  step('Sunward', 397.3, 37.25, 5.1, 6.85, 7.85, { color: C.nest, side: C.leaf, depth: 20 });
  step('Fig crown', 407.35, 38.45, 6.6, 7.2, 9.6, { color: C.nest, side: C.leaf, depth: 22 });
  stack('The high fig', 407.5, 38.45, 6.5, 2, 'life');
  ribbon('Dam crown', [[417, 34.7, -8.5, 9], [421, 34.7, -7.7, 9.5],
    [435, 39.5, -8.8, 10.3]], { base: 16, line: C.rim });
  trail([384.5, 27.5], [389.1, 25.1], [390.7, 30, -.9], [393.5, 33.3, -1.7],
    [398, 30.6, -3.7], [405, 32.3, -6.1], [412, 33.8, -6.7], [415.5, 36.1, -6.2], [420, 35.6, -4]);
  trail([389.9, 30.7, 2.85], [392, 36, 3.9], [394.6, 39, 4.4], [398, 38.15, 5.2],
    [402.7, 41.4, 5.8], [411.8, 41, 5.6], [418.5, 35.6, 3.2], [425, 37, .8], [431, 39, 0]);
}
