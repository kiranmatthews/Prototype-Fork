import { Body, C, rad } from './kit.mjs';

// Behind the water. The paddles are level movers, not decoration animated
// over a stationary floor. Only the axle and spokes are scenery.
function wheel(k, s, y, r, count, rate, b) {
  const { p, add, emit } = k;
  const hub = p(s, y - .35, -3.45);
  const mill = new Body('Wheel · spokes');
  const pt = (i, d, z) => p(s + d * Math.cos(i), y - .35 + d * Math.sin(i), z);
  for (let i = 0; i < count; i++) {
    const angle = i * 360 / count, a = rad(angle);
    add('mover', b ? 'Casting wheel · net' : 'Lifting wheel · paddle', s, y, 0, {
      axis: 'z', amp: 0, orbit: [r, r], speed: -rate, phase: a, s: [b ? 5.45 : 5.1, .7, 5.4],
      edgeGrinding: false, color: b ? C.orange : C.gold, tex: 'solid', ...(b ? { bounce: b } : {}),
    });
    mill.box(pt(a, r * .5, -3.45), [r, .52, .72], 0, C.clay, { roll: angle });
    mill.box(pt(a, r, -3.05), [.87, .87, 1.25], 0, C.dark, { roll: angle });
    mill.box(pt(a, r, -2.56), [.49, .49, 1], 0, C.rim, { roll: angle });
    const side = 2 * r * Math.sin(Math.PI / count), mid = a + Math.PI / count;
    mill.box(pt(mid, r * Math.cos(Math.PI / count), -3.45), [.52, side, .72], 0, C.stone, { roll: angle + 180 / count });
  }
  mill.box(hub, [2.3, 2.3, 1.4], 0, C.dark, { roll: 45 });
  mill.box(p(s, y - .35, -2.7), [1.5, 1.5, .4], 0, C.gold);
  emit(mill, { origin: hub, turning: { axis: [0, 0, 1], speed: -rate * 180 / Math.PI }, castShadow: false });
}

export function mill(k) {
  const { reach, scene, add, deck, wall, stripe, spring, cp, box, stack, cache, row, trail,
    foe, breach, water, lane, profile, p, emit } = k;
  reach(394, -787, true);
  scene(13, 'Willowmill');
  deck('Past the mill door', 10, 22, 14, 0, 11);
  for (const d of [-1, 1]) {
    add('wallpath', 'Splayed entrance', 8, 10, 0, {
      pts: [[0, d * 5.55], [9.25, d * 1.5], [11.2, d * 1.05], [12.85, d * .965], [14, d * .965]],
      w: .62, rise: 25, containment: true, invisible: true,
    });
  }
  stripe(22, 14, 0, 6);
  trail([13, 14.9], [17, 14.9], [21, 14.9], [24, 13.4], [27, 10.9]);
  lane(19, 14);
  k.frame(285, 350, 31, 82, 13, 28, 55, .29, 3.8);
  profile(20, 344, -7, 82, 11, 24, 53);
  water(20.5, 78, -.5, 42);
  deck('On the sill', 22, 44, 10);
  cp(31, 10);
  cache('Before the wheel', 37, 10);
  stripe(44, 10, 0, 6, C.orange);
  wheel(k, 54, 8.5, 6, 5, .68);
  // An even tread across the crest, with room to ride a paddle all the way over.
  trail([42, 10.9], [46, 12.85], [49.1, 12.8], [50.7, 14.75], [54, 15.4], [57.3, 14.75], [61, 16.2], [65, 13.5]);
  deck('The weir', 63.1, 83, 12.6);
  row('Between wheels', 71, 12.6, 0, 4);
  stripe(83, 12.6, 0, 6);
  water(78, 121, 2, 42);
  spring('Onto the mill', 86.2, 10.2, 0, 5.5, 6.4, 26);
  wheel(k, 96, 13, 4.9, 5, .78, 26);
  trail([80, 13.5], [85, 11.1], [87.2, 16.7], [90, 20.45], [93, 19.7],
    [96, 18.9], [99, 22.5], [102.3, 24.5], [105, 19.7]);
  deck('Above the mill', 103.45, 127, 18.8);
  lane(115, 18.8);
  cache('Above the wheel', 114, 18.8);

  scene(14, 'Break the dam');
  cp(121, 18.8);
  water(121, 180, 10, 42);
  deck('Powder store', 127, 157, 18.8);
  // Stomp the TNT, then leave it. Its fuse clears the two wooden boxes
  // and trips the yellow ! that fills in the outlines over the spring.
  const key = k.wire(51, 'Powder store · switch and boxes');
  box('Powder store · timber', 133.56, 18.8);
  for (const s of [134.52, 135.48]) box('Powder store · fuse', s, 18.8, 0, 'tnt');
  box('Powder store · wake the nest', 136.44, 18.8, 0, 'bang', { grp: key });
  box('Powder store · timber', 137.4, 18.8);
  trail([127, 19.7], [129.5, 19.7], [131, 21.1], [133, 21.9], [135, 21], [138.4, 23.1], [141.5, 22], [145, 19.7], [148, 19.7]);
  const gate = new Body('Powder store · floodgate');
  for (let i = 0; i < 7; i++) gate.box(p(154, 19.35 + i * 1.1), [.67, 1.05, 6.6], 0, i % 3 ? C.stone : C.clay);
  for (const u of [-2.2, 2.2]) gate.box(p(153.5, 22.3, u), [.4, 8, .34], 0, C.gold);
  emit(gate, {
    solid: true,
    cue: {
      by: 'runner', zone: [...p(146, 22), 6, 28, 11], delay: .16, shake: .16,
      to: { move: [0, 14, 0] }, seconds: .71, ease: 'slide', quake: .22, dust: .4,
    },
  });
  stripe(157, 18.8, 0, 6);
  spring('Above the spill', 160.1, 16.4, 0, 5.45, 6.2, 24);
  row('The floating nest', 165, 25.1, 0, 3, { grp: key, outline: true });
  trail([152, 19.7], [156, 19.7], [159, 17.3], [161, 22.4], [168, 23.8], [172, 21.5]);
  deck('Before the locks', 166.2, 184, 20.6);
  foe('Watching the locks', 'grunt', 177.4, 20.6, 0, 1.85, 2.6, { wake: 13 });
  stripe(184, 20.6, 0, 6, C.orange);
  water(180, 224, 12, 42);
  // Each lock falls flat ahead of the rider. After opening it stays down.
  const pivots = new Body('Lock pivots');
  for (let i = 0; i < 3; i++) {
    const a = 186.9 + i * 8.2, y = 21.3 + i * .7, lock = new Body('Falling lock ' + (i + 1));
    for (let j = 0; j < 5; j++) lock.box(p(a + .54 + j * 1.08, y - .45), [1.08, .9, 5.25], 0, j === 4 ? C.orange : C.ground);
    for (const u of [-1.9, 1.9]) lock.box(p(a + 2.7, y - 1.02, u), [5.4, .27, .56], 0, C.clay);
    emit(lock, {
      solid: true, cue: {
        by: 'runner', zone: [...p(a - 12, y), 7, 40, 14],
        from: { axis: [0, 0, 1], pivot: p(a + 5.4, y), turn: -86 }, seconds: .78, ease: 'fall', quake: .13, dust: .25
      }
    });
    // Recess the supports behind the far edge of each folding lock.
    for (const u of [-1.9, 1.9]) {
      pivots.box(p(a + 4.7, (y + 10) * .5, u), [1.3, y - 12.8, .8], 0, C.ledge);
      pivots.box(p(a + 5, y - .78, u), [1.8, .66, 1.2], 0, C.clay);
      pivots.box(p(a + 5.13, y - .7, u), [.68, .68, 1.28], 0, C.gold, { roll: 45 });
    }
    trail([a - 1.45, y + 2.3], [a + 2.65, y + .9]);
  }
  breach('Let loose', 210.1, 23, 12, 0, 4.15, { yaw: 90, wake: 13.5, phase: 1.6 });
  emit(pivots, { castShadow: false });
  trail([210.1, 25.5], [213, 24.9]);
  deck('Inner lock', 211.6, 231, 24);
  lane(217, 24);

  scene(15, 'The log drive');
  cp(220, 24);
  water(224, 254, 15, 42);
  // Against the current. The belt brings a stack to the player even
  // when they wait. The millstone rolls down the incline into the wash.
  add('conveyor', 'Incoming timber', 238.5, 24, 0, { s: [15, .7, 5.9], axis: 'x', speed: -3.3, color: C.leaf });
  stack('Returned timber', 235, 24, 0, 3);
  row('Rolling stock', 243, 24, 0, 3);
  deck('Below the slip', 246, 257, 24);
  water(254, 292, 19, 42);
  stripe(248.7, 24, 0, 5.65, C.orange, .72);
  k.beach('Up the spillway', 257, 284, 24, 37.8, 6, 0, true);
  const roll = s => p(s, 24 + .51111 * (s - 257));
  add('stone', 'Loose millstone', 272, 31.67, 0, {
    pts: [roll(272), roll(257), p(246, 24), p(241, 21, -6), p(238, 16, -11)], radius: .7, speed: 11.5,
    cue: { by: 'runner', zone: [...p(245.45, 26), 7, 14, 8], delay: .18, quake: .13 },
  });
  trail([226, 24.9], [230, 24.9], [235, 24.9], [241, 24.9], [246, 24.9], [248, 25.1], [251.4, 27.15], [254.5, 25.45],
    [257, 24.9], [261, 26.95], [266, 29.5], [269, 31], [272, 32.55], [278, 35.65], [283, 38.15]);
  deck('Highest quay', 284, 302, 37.8);
  lane(289, 37.8);

  scene(16, 'The flood tide');
  cp(290, 37.8);
  water(292, 328, 28, 42);
  cache('Under the fall', 296, 37.8);
  stripe(302, 37.8, 0, 6, C.orange);
  // A single fountain now carries the player sideways as well as up.
  // Its moving crest parts the fall and reveals the way downriver.
  const bore = k.spout('The great surge', 311, 36.8, 64.8, 0, 6.1, 12, 6.1, 0);
  Object.assign(bore, { axis: 'z', amp: 0, orbit: [3.6, 14] });
  trail([302, 38.7], [305.6, 40.4], [310, 39.7], [313, 44.6], [314, 49.6], [314, 54.6],
    [314, 59.6], [315.5, 64.8], [319.4, 66.4], [323, 65.8], [327, 64.9]);
  for (const sign of [-1, 1]) {
    const wash = new Body('The parting fall');
    for (let j = 0; j < 5; j++) wash.box(p(310 + sign * (1.37 + 2.75 * j), 62, -4.2), [2.76, 28 - j, 1], 0, j % 2 ? C.water : C.falls);
    wash.box(p(310 + sign * 6.87, 74.5, -3.9), [13.77, 1.2, 1.1], 0, C.foam);
    emit(wash, {
      castShadow: false, cue: {
        by: 'runner', zone: [...p(311, 58), 26, 7, 9],
        to: { move: [sign * 18, -7, -2] }, seconds: 1.3, ease: 'slide', quake: .09
      }
    });
  }
  deck('At the crest', 319.85, 344, 64);
  water(328, 344, 52, 45);
  foe('Last guard', 'grunt', 331.7, 64, 0, 1.3, 2.15, { wake: 11.8 });
  cache('Out in the light', 336.8, 64);
  lane(339, 64);
  deck('Look down', 344, 356, 64, 0, 11);
  wall('Look out', 356, 359, 51, 69, .1, 12, C.clay);
  trail([342, 64.9], [347, 64.9], [350, 64.9], [350, 64.9, -3.5]);
  reach(744, -787);
  lane(0, 64);
  add('zone', 'Over the ridge', 16, 64, 11, { dir: 'S', s: [34, 1, 60] });
  deck('The last bend', 5.5, 21, 64, 0, 10);
  water(-10, 28, 52, 44, 16);
}
