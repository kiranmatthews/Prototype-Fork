import { C, Body } from './kit.mjs';

// A stream draws back from two central banks, leaving a dry path in
// the middle. The permanent deep channel below the banks claims a miss.
function drawdown(k, a, b, floor, surface, start, end, seconds) {
  const { p, emit } = k;
  const river = new Body('The receding river');
  const pt = (s, u, y = surface) => p(s, y, u);
  river.quad(pt(a, -21), pt(a, 21), pt(b, 21), pt(b, -21), C.water);
  for (const d of [-1, 1]) {
    const u = d * 21;
    river.quad(pt(a, u, floor), pt(a, u), pt(b, u), pt(b, u, floor), C.falls);
  }
  for (let i = 0; i < 21; i++) {
    const x = (i * 11 % 21) - 10, s = a + (b - a - 4) * (i % 8) / 8;
    const at = (z, u) => pt(s + z, x * 1.86 + u, surface + .04);
    river.quad(at(0, 0), at(3.6, .12), at(3, .33), at(.28, .12), C.foam);
  }
  // Only the lower sheet is lethal. The water recedes while the player
  // is above it, even at a sprint. Once triggered it stays down.
  emit(river, {
    castShadow: false, doubleSided: true,
    cue: {
      by: 'runner', zone: [...p((start + end) / 2, surface), 38, 35, end - start],
      to: { move: [0, floor - surface - .25, 0] }, seconds, ease: 'slide', quake: .12
    }
  });
}

export function race(k) {
  const { reach, scene, add, deck, wall, stripe, cp, stack, cache, row, trail, bar, beach, pool,
    fruit, foe, breach, water, lane, ferry, emit, p } = k;
  scene(8, 'Behind the veil');
  stripe(328, 33.2, 0, 6);
  deck('Heron point', 328, 349, 29, 0, 6.5);
  cp(337, 29);
  cache('Above the pool', 342, 29);
  stripe(349, 29, 0, 6.5, C.orange);
  lane(350, 29);
  // You may dive straight in. To stay dry, jump out from the last
  // orange metre onto the little island only visible through the falls.
  pool('Bath under the falls', 348.8, 383, 19.9, 24, -8, true);
  bar('The hidden cove', 355, 365, 24.4, 0, 6, 13);
  stack('Kingfisher eggs', 360, 24.4, 0, 3, 'life');
  beach('Out of the spray', 373, 383, 15.9, 20.8, 8, 0, true);
  trail([330, 32], [334, 29.9], [347, 29.9], [351.7, 32], [355.1, 27.9], [358, 25.3],
    [364, 25.3], [367, 23], [370, 20.35], [376, 20.35], [382, 21.35]);
  const part = new Body('Lift the curtain');
  for (let i = 0; i < 8; i++) {
    const x = 351 + i * 1.71;
    part.box(p(x, 29, 3.55), [1.73, 21 + (i % 3), .5], 0, [C.water, C.falls, C.foam, C.falls][i % 4]);
  }
  emit(part, {
    castShadow: false, cue: {
      by: 'runner', zone: [...p(342, 29), 7, 15, 10],
      to: { move: [0, 20, -.7] }, seconds: 1.18, ease: 'slide', quake: .08
    }
  });
  deck('The beach', 382.92, 400, 20.8, 0, 13);
  wall('Outer bank', 400, 404, 12, 31, 0, 15, C.clay);
  lane(388, 20.8);
  lane(394, 20.8);
  wall('Reed bank', 383, 400, 10, 24, 7.5, 2, C.clay);
  // The turn is made on foot on this shore. The camera leaves the side
  // on a flat walk, with the herd visible ahead before the first crossing.
  trail([386, 21.7], [390, 21.7], [394, 21.7, -.6], [394, 21.7, -4], [394, 21.7, -8]);
  reach(394, -316);
  deck('Tracks to the watering hole', -13.5, 43, 20.8, 0, 11);
  water(-38, 130, 13, 104, -6);
  lane(1, 20.8);
  add('zone', 'Look upstream', 2, 20.8, 0, { dir: 'S', s: [25, 1, 65] });
  trail([-8, 21.7], [-3, 21.7], [2, 21.7], [6, 21.7], [11, 21.7], [17, 21.7]);
  foe('The scout', 'grunt', 8, 20.8, 0, 3.6, 3, { wake: 13 });
  row('Across the tracks', 19, 20.8);

  scene(9, 'The migration');
  cp(27, 20.8);
  lane(39, 20.8);
  // The hard centre is the shortest way across. Take the wide muddy
  // crescent on the outside if you want to watch the backs pass instead.
  bar('Elephant plain', 41, 100, 20.8, 0, 30, 10);
  for (const [s, offset, speed] of [[57, 0, 2.3], [81, 0, 3.55]]) {
    // The backs stand 2 m tall. Take off from a raised, dry lip so
    // an ordinary running jump clears the whole shell even mid-crossing.
    beach('Mud bank', s - 10.28, s - 6.55, 20.8, 22.95, 5.6);
    deck('Over the tracks', s - 6.55, s - 2.62, 22.95, 0, 5.6, { thick: 2.15 });
    stripe(s - 2.62, 22.95, 0, 5.6, C.orange, .82);
    add('grindosaurus', 'Crossing the river', s, 20.8, offset, { yaw: 0, range: 6.8, speed, coverage: .55 });
    for (const x of [-11, 11]) trail([s - 5, 21.7, x], [s, 21.7, x], [s + 5, 21.7, x]);
    trail([s - 8.6, 22.7], [s - 4, 23.85], [s, 26.05], [s + 4, 21.7]);
  }
  // Green bushes divide the two safe shoulders from the short centre line.
  // The matching switch is on dry ground beyond the plunge pool.
  for (const d of [-1, 1]) for (const s of [68.5, 69.46]) k.box('Watch the shoulders', s, 20.8, 6 * d, 'nitro');
  cache('Island between herds', 69.5, 20.8);
  row('The lonely herd', 90.5, 20.8, 0, 4);
  deck('Past the crossing', 97, 126, 20.8, 0, 16);
  lane(99, 20.8);
  trail([42, 21.7], [47, 21.7, -6], [47, 21.7, 6], [94, 21.7, 5.6], [94, 21.7, -5.6], [102, 21.7]);

  scene(10, 'Water under the wheels');
  cp(107, 20.8);
  water(130, 260, 11, 86);
  add('speedpad', 'Run into the river', 116, 20.84, 0, { s: [16, .2, 4], boards: true, speed: 20, cycle: 1.05 });
  // Take the board onto real water. A reed island holds crates above the
  // surface on the left. Swimmers can also walk out along either beach.
  pool('The broad reach', 124, 168, 19.85, 32);
  bar('Reed island', 136, 151, 20.2, -5, 7, 14);
  row('First landing', 145, 20.2, -5, 4);
  foe('The long wake', 'skimmer', 148, 19.85, 4.5, 4.1, 2.8, { aloft: true });
  beach('High and dry', 156, 168, 15.9, 20.8, 31);
  trail([112, 21.7], [120, 21.7, -1], [125, 21.7, -2.4], [130, 20.45, -4], [136, 21.15, -5],
    [140, 21.15, -5], [150, 21.15, -5], [156, 20.45, -3], [163, 20.45, -1], [168, 21.7]);
  deck('A break in the reeds', 168, 201, 20.8, 0, 15);
  lane(177, 20.8);
  row('Across dry land', 180, 20.8, 0, 5);
  add('speedpad', 'Jump the river', 190, 20.84, 0, { s: [15, .2, 4], boards: true, speed: 23, cycle: 1.04 });
  stripe(201, 20.8, 0, 15, C.orange, 1.2);
  pool('The long shortcut', 200, 232, 17.05, 28);
  beach('Under the crossing', 219, 232, 13, 18, 26);
  ferry('Cargo raft', 214, 18.25, 0, 11, 12, 'x', 3.1, 1.12, 1.3);
  breach('Flying fish', 208, 21.8, 17, 0, 9, { wake: 22, phase: 1.8 });
  trail([185, 21.7], [196, 21.7], [201, 22.8], [206, 24.3], [211, 22.8], [216, 19.25], [222, 18.1], [228, 17.75]);
  deck('High water mark', 232, 276, 18, 0, 13, { feetOnly: true });
  lane(240, 18);
  stack('Above the high water mark', 244, 18, 0, 3);

  scene(11, 'The river falls away');
  cp(256, 18);
  water(260, 378, 3, 70);
  drawdown(k, 276, 333, 3, 17.6, 253.5, 262.5, 2.75);
  // Dry steps appear in the mud as the water runs out. The first waits
  // directly underfoot. The other bank is still high above the water.
  stripe(276, 18, 0, 13);
  bar('The first tide line', 275.9, 290, 15.4, -1.4, 13, 2);
  stack('Left high and dry', 282.4, 15.4, -2, 3);
  foe('Under the surface', 'burrower', 287.9, 15.4, -2, 0, 0, { wake: 9 });
  bar('The second tide line', 289.8, 307, 12.7, -3, 10, 2);
  trail([269, 18.9], [275, 18.9, -.5], [279, 16.3, -2], [288, 18, -2], [294, 13.6, -3], [301, 13.6, -3]);
  stripe(307, 12.7, -3, 5, C.orange);
  bar('A dry river bed', 310.2, 334, 12.5, .6, 14, 2);
  row('Salvage', 317, 12.5, .6, 4);
  trail([305.5, 13.6, -2], [308.6, 15.55, -1], [312.6, 13.4, .5], [321, 13.4, .6]);
  foe('The mud crab', 'stompOnly', 327.7, 12.5, .4, 2.35, 2.4, { wake: 13 });
  lane(330, 12.5);
  deck('Channel floor', 333.5, 352, 12.5, 0, 10);
  scene(12, 'The dry fork');
  cp(341, 12.5);
  water(378, 485, 2, 68, -5);
  // Include the restart as well as the run-up. A checkpoint skip has
  // no memory of the water lowering on approach.
  drawdown(k, 352, 413, 2, 11.85, 330.5, 343.5, 2.95);
  // Two roads exposed at once. A straight bed of loose mud across the
  // right, a firm shelf with supplies tucked behind a rock on the left.
  stripe(352, 12.5, 0, 10);
  bar('Split channel', 351.8, 368, 10.2, 0, 13, 1);
  for (const u of [-.48, .48]) k.box('Divide here', 362, 10.2, u, 'nitro');
  wall('Stone in the stream', 364, 383, 1, 16, 0, 3.9, C.clay);
  bar('The far side of the stone', 366.6, 384.8, 10.2, -5.55, 7.25, 1);
  row('Under the lee', 375.2, 10.2, -5.55, 5);
  foe('An ambush', 'hunter', 381.75, 10.2, -5.55, 2, 1.45, { wake: 9 });
  k.crumble('Fording the mud', 374.9, 10.24, 5.34, 6.6, 20.4, 2.68);
  bar('Long sand spit', 387.5, 411, 11.3, 0, 16, 1);
  trail([354, 11.1], [360, 11.1, -3], [365, 11.1, -4.8], [371, 11.1, -5.5], [384, 11.4, -5.55],
    [385.9, 13, -4.6], [389, 12.2, -2.9], [396, 12.2]);
  for (const s of [360, 366, 371, 376, 381, 384, 386, 389]) fruit(s, s > 383 ? 12.9 : 11.1, s > 384 ? 3.5 : 5.3);
  cache('Backwater cache', 403, 11.3);
  beach('Mill approach', 411, 425, 11.3, 14, 10);
  deck('Willowmill landing', 425, 466, 14, -2, 20);
  lane(430, 14);
  foe('At the mill door', 'pulse', 441, 14, 0, 0, 0);
  trail([410, 12.2], [416, 13.2], [422, 14.35], [429, 14.95], [435, 14.95], [441, 17.3], [447, 14.95]);
  add('bonusplatform', 'Willowmill Cache', 459.3, 14, -7.7, { to: k.p(459.3, 14.1, -3.5) });
  trail([452, 14.9, -1.4], [455, 14.9, -3.5], [457.4, 15.6, -5.45]);
  deck('Beneath the crown', 466, 477, 14, 1, 18);
  lane(471, 14);
  wall('At the mill', 477, 480, 0, 33, 0, 21, C.clay);
  wall('Mill rock', 466, 477, 0, 24, -9.5, 3, C.clay);
  add('zone', 'Bend at the mill', 453, 14, -3, { dir: 'S', s: [46, 1, 77] });
  stack('Turn beneath the crown', 467, 14, 0);
  trail([454, 14.9], [459, 14.9], [463, 14.9], [471, 14.9, 1], [471, 14.9, 4], [471, 14.9, 8]);
}
