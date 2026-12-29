import { Body, C, rad } from './kit.mjs';

// Each wheel turns out of the approach and into the exit. Stand on the
// outer rim to ride or jump along the shorter, stationary inside shelves.
function millstone(k, start, d, top, speed, count) {
  const { add, p, emit, step, trail } = k;
  const r = 48 / rad(110), u = d * r, y = top - .95;
  const centre = p(start, y, u), angle = rad(-k.yaw(start)) + (d > 0 ? Math.PI : 0);
  const degrees = -speed * 180 / Math.PI;
  const at = (t, radius, h) => [centre[0] + Math.cos(t) * radius, y + h, centre[2] + Math.sin(t) * radius];
  const arc = Math.PI * 2 / count;
  // Size each tread at the pitch circle. Gaps open on the outside edge.
  const pitch = 2 * (r + (d > 0 ? 1.4 : .5)) * Math.tan(arc / 2);
  const wheel = new Body('Willowmill · revolving paddles');
  for (let j = 0; j < count; j++) {
    const a = angle + j * arc, heading = -a * 180 / Math.PI;
    add('mover', 'Willowmill · tread ' + (j + 1), start, y, u, {
      s: [6.8, .67, pitch], axis: 'y', amp: 0, orbit: [r, r], speed, phase: a, spin: degrees, yaw: heading,
      tex: 'solid', color: j % 2 ? C.gold : '#e3903d', edgeGrinding: false,
      depthBias: j === count - 1 && count % 2 ? 1 : -(j % 2),
    });
    wheel.box(at(a, 13.2, -1.62), [23.9, 1.2, 1.7], heading, C.clay);
    wheel.box(at(a, r, -1.05), [5.7, 1.04, 6.3], heading, C.ledge);
    wheel.box(at(a, r + 3.48, -1.85), [1.2, 2.72, 6.85], heading, C.stone);
    const m = a + arc / 2;
    wheel.box(at(m, 19.8 * Math.cos(arc / 2), -1.4), [1.65, 1.5, 39.6 * Math.sin(arc / 2) + .2],
      -m * 180 / Math.PI, C.rim);
  }
  emit(wheel, { origin: centre, turning: { axis: [0, 1, 0], speed: degrees } });
  const hub = new Body('Millstone · spindle');
  const axis = a => [centre[0], a, centre[2]];
  hub.drum(axis(1), 9.1, 7.9, y - 1, 12, C.clay);
  hub.drum(axis(y), 10.1, 10.1, 1.65, 12, C.stone);
  hub.drum(axis(y + 1.65), 8.8, 7, 1.8, 12, C.rim);
  hub.drum(axis(y + 3.45), 3.55, 2.4, d > 0 ? 7 : 12.6, 8, C.ledge);
  emit(hub, { solid: true });
  for (let j = 0; j < 3; j++) {
    const s = start + 9 + j * 15;
    step('Reed shelf', s, top + (j === 1 ? 1.55 : .65), d * (j === 1 ? 10.7 : 8.6),
      7.3, 7, { color: C.nest, side: C.leaf, depth: 2.05, sides: 9 });
  }
  for (let j = 1; j < 8; j++) k.fruit(start + j * 6, y + .93);
  trail([start + 8.6, top + 1.55, d * 8.6], [start + 17, top + 4.2, d * 10.25],
    [start + 31, top + 4.2, d * 9.8], [start + 39, top + 1.55, d * 8.6]);
}

export function mill(k) {
  const { scene, water, ribbon, row, stack, cp, stripe, trail, p, yaw, emit, spring, foe, cache, box } = k;
  scene(8, 'Willowmill');
  water(803, 963, 2, 43);
  ribbon('Forebay', [[782, 14, -10, 9], [793, 14, -9.4, 6.5], [802, 15.8, -6.4, 6.3],
    [806.5, 15.8, -6, 6]], { base: .45 });
  ribbon('Feed channel', [[809.4, 14, -5.9, 5.9], [819.8, 14, -4.45, 4.45]], { depth: .82 });
  row('Against the grain', 789, 14, -.45, 4);
  trail([785, 14.9, -.45], [794.5, 15.2], [801, 16.5], [805.5, 16.7], [808.6, 18.6], [813.7, 14.9], [819, 14.9]);
  stripe(819.8, 14, 0, 8.8);
  millstone(k, 821, 1, 14, .294, 14);
  cache('Kingfisher landing', 845, 15.55, 10.7);
  ribbon('The waist', [[870.1, 14, -5, 5], [877, 14, -6, 6], [886, 16.5, -6, 6], [893.9, 16.5, -5, 5]],
    { depth: .88, line: C.rim });
  foe('Mill guard', 'grunt', 874.2, 14, .4, 1.75, 2.3, { wake: 11, yaw: yaw(874.2) });
  cp(888.7, 16.5);
  trail([866.2, 15.9], [869.4, 16.4], [872, 14.9], [880, 15.7], [885, 17.15], [892.8, 17.4]);
  stripe(893.9, 16.5, 0, 9.85);
  millstone(k, 895, -1, 16.5, -.363, 13);
  stack('The inside turn', 919, 18.05, -10.7, 3, 'life');
  ribbon('Tailrace', [[944.2, 16.5, -5.5, 5.5], [952, 16.5, -6.75, 6.75],
    [963, 18.8, -7.5, 7.5], [966.6, 18.8, -7.5, 7.5]], { base: 6 });
  trail([940, 17.95], [942.8, 18.7], [946, 17.4], [953, 17.9], [959, 18.9], [964.8, 19.7]);

  scene(9, 'Open the sluices');
  water(963, 1038, 7, 51);
  cp(963.8, 18.8);
  const key = k.wire(51, 'Powder and ghost boxes');
  // The right wall rides straight to the jet. To the left, the powder
  // bar dips below the flood between two dry lips. The first low lasts
  // long enough to land on the fuse and leave by the far slope.
  k.basin('Powder sluice', [
    [966.55, -7.4, 7.4, 10, 21, 21], [969.8, -14.5, 12.8, 10, 20.9, 22.1],
    [972.25, -15.45, 13.3, 10, 20, 21.25, .12], [973.5, -15.5, 13.45, 10, 13.8, 21.4],
    [977.5, -15.15, 12.45, 10, 13.8, 20.5], [979, -12, 11.5, 14.6, 20.55, 20.8, .08],
    [979.95, -7, 6.7, 18.8, 20.5, 20.8],
  ], 13.8, { id: 5, rise: 3.85, low: 4.85, travel: 1.7, high: 3.05, wake: 5.5 },
  { feeds: [[971.1, 26.95, 12.9, 2.9, 4.15], [971.1, 27.4, -14.4, 2.6, 1.65]], speed: 3.45, river: 7 });
  k.gauges([[969, -6.15], [975.5, -11.35], [974.5, 8.8]], 13.8, 17.65);
  ribbon('Race wall', [[966.6, 18.8, 1.45, 7.5], [973, 18.8, 1.45, 7.55], [980, 18.8, 1.45, 6.7]],
    { base: 7, line: C.rim, color: C.stone, side: C.clay });
  ribbon('Powder bar', [[966.6, 18.8, -7.5, 1.45], [969.38, 16.3, -6.45, 1.45],
    [975.4, 16.3, -6.45, 1.45], [978.5, 18.8, -7, 1.45], [980, 18.8, -7, 1.45]], { base: 7 });
  ribbon('Powder catch', [[969.4, 16.3, -11.85, -7.95], [975.2, 16.3, -11.85, -7.95]],
    { base: 7, color: C.nest, side: C.leaf });
  // The two fuses stay together. At the far stop they are clear of
  // the blast radius, at the third they can still reach the switch.
  for (const s of [971.35, 972.4]) k.drift(5, 'Drifting powder', 16.3, 'tnt',
    [s, -1.7], [s, -9.2], [s, -3.4]);
  // The lighter bookends travel farther, peeling away from the
  // switch. They can still set off a chain from the far shelf.
  for (const s of [970.35, 974.4]) k.drift(5, 'Powder', 16.3, 'wood',
    [s, -1.7], [s, -10.4], [s, -4.6]);
  box('Powder', 973.42, 16.3, -1.7, 'bang', { grp: key });
  trail([967.8, 19.7, 2.35], [972, 19.7, 3.7], [976, 19.7, 2.7], [979, 19.7, 1.5]);
  stripe(980, 18.8, .3, 9, C.orange);
  spring('Jet below the lock', 983.6, 16.4, .3, 9.5, 7.7, 26);
  // A level row across the apex. Spin through from the spring.
  for (const u of [-2.61, -1.65, -.69])
    box('Flood debris', 989.55, 26.18, u, 'wood', { grp: key, outline: true });
  ribbon('Locks', [[989.6, 20.6, -7, 6.8], [995, 20.6, -7, 7]], { base: 6 });
  trail([983.6, 17.3, .3], [985, 22.3], [987.8, 25.1], [991.5, 21.5, .4], [994, 21.5]);
  // Set the hinge across each local tangent so the lock doors fan
  // out on the bend. A second player arriving late gets the same walk.
  const pivots = new Body('Sluice pivots');
  for (const [i, u] of [-1, .4, 2.3].entries()) {
    const s = 1000.2 + 8.35 * i, height = 21.45 + .85 * i;
    const lock = new Body('Falling lock ' + (i + 1)), a = rad(-yaw(s));
    for (let j = 0; j < 5; j++)
      lock.box(p(s + (j - 2) * 1.16, height - .45, u), [6.6, .9, 1.21], yaw(s), j === 4 ? C.rim : C.ground);
    for (const v of [u - 2.55, u + 2.55]) {
      lock.box(p(s, height - 1, v), [.52, .36, 5.92], yaw(s), C.clay);
      pivots.drum(p(s + 2.15, 6, v), .85, .6, height - 7.1, 6, C.ledge);
      pivots.box(p(s + 2.15, height - .85, v), [1.6, 1.23, 1.35], yaw(s), C.gold);
    }
    emit(lock, { solid: true, cue: {
      by: 'runner', zone: [...p(s - 14, height), 17, 34, 17],
      from: { axis: [Math.cos(a), 0, Math.sin(a)], pivot: p(s + 2.9, height, u), turn: -84 },
      seconds: .8, ease: 'fall', dust: .18, quake: .09,
    } });
    trail([s - 4.35, height + 2.45, u], [s, height + .9, u]);
  }
  emit(pivots);
  ribbon('Last lock', [[1022.5, 24, -2, 7.7], [1030, 24, -5.5, 8], [1040, 22, -8, 7.5]], { base: 6 });
  trail([1021.25, 26.3, 1.8], [1024, 24.9, 1.7], [1036, 23.7, 1.1]);
  cache('Last grains', 1029.2, 24, 1.8);
}
