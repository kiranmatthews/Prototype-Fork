// 2 PILLAR RAVINE — pick your line. A drowned pillar hall, a fork high or low over the water, a fallen column, and a leap at the far bank.
// Everything here is about height, and a fall only gets him wet: he is back on the road within seconds. One crab, on the first weir.
// Low things stand on the right, high things on the left, so the shrine and the temple stay in sight between them.
import { C } from '../kit.mjs';

export function build(course, a, next) {
  const P1 = -5.2, P2 = -4.4, deep = -9; // the floors of the pools; the water stands 1.2 m over them
  const col = (f0, f1, r0, r1, y, more = {}) => a.block(f0, f1, r0, r1, y, { bottom: deep, c: C.ledge, nm: 'pillar', ...more });
  /** A pillar: a cap to land on and a slimmer shaft under it. A long cap lies on two shafts. */
  const pillar = (f0, f1, r0, r1, y, c = C.ledge, nm = 'pillar') => {
    const F = f1 - f0, R = r1 - r0, foot = (p0, p1, q0, q1) => a.block(p0, p1, q0, q1, y - .9, { bottom: deep, c: C.temple2, nm: 'shaft' });
    a.block(f0, f1, r0, r1, y, { h: 1.2, c, nm });
    if (Math.max(F, R) < 4.7) foot(f0 + .55, f1 - .55, r0 + .55, r1 - .55);
    else if (F > R) { foot(f0 + .5, f0 + 2.1, r0 + .5, r1 - .5); foot(f1 - 2.1, f1 - .5, r0 + .5, r1 - .5); }
    else { foot(f0 + .5, f1 - .5, r0 + .5, r0 + 2.1); foot(f0 + .5, f1 - .5, r1 - 2.1, r1 - .5); }
  };
  const high = (f0, f1, r0, r1, y) => pillar(f0, f1, r0, r1, y, C.option, 'high pillar');
  /** A pool: its floor, and a picture of water over it. He wades slower than he runs, so nobody saves time down here. */
  const pool = (f0, f1, r0, r1, y) => {
    a.block(f0, f1, r0, r1, y, { bottom: deep - 1, c: C.shallow, nm: 'pool floor', groundSpeedLimit: 5 });
    const o = a.at((f0 + f1) / 2, (r0 + r1) / 2, y + 1.2), w = (r1 - r0) / 2, d = (f1 - f0) / 2;
    course.add({ t: 'mesh', p: o, vertices: [-w, 0, d, w, 0, d, w, 0, -d, -w, 0, -d], indices: [0, 1, 2, 0, 2, 3], solid: false, doubleSided: true, opacity: .5, edgeGrinding: false, castShadow: false, tex: 'solid', color: C.water, nm: 'water' });
  };
  /** While he wades here, below `top`, the lens swings up and looks down on him: no pillar and no weir hides him, and he sees the way out. */
  const wade = (f0, f1, r0, r1, y, top, feather = 4, turn = 0) => a.view(f0, f1, r0, r1, y - feather - 1, top, { dist: 16, tilt: 76, aim: .8, fov: 59, feather, turn, nm: 'view while he wades' });
  /** A block that leads out of the water, with one fruit over it as a sign. */
  const out = (f0, f1, r0, r1, y, sign = true) => { col(f0, f1, r0, r1, y, { c: C.ledge, nm: 'way out of the water' }); if (sign) a.fruit((f0 + f1) / 2, (r0 + r1) / 2, y); };

  // ---- the sill: two light steps up behind the last columns of the road, and the ravine lies open. So high that those columns stay under the lens.
  // The steps begin 3.5 m behind the columns and the west bank: from nearer he could jump onto the tops of those walls.
  const dark = -12.4; // these stand in the drop beside the road, so they reach down into its dark floor
  a.block(1, 3.5, -5, 5, -.1, { bottom: dark, nm: 'road' }); a.block(3.5, 5.5, -5, 5, 1.6, { bottom: dark, c: C.ledge, nm: 'step to the sill' }); a.block(5.5, 7, -5, 5, 3.2, { bottom: dark, c: C.ledge, nm: 'step to the sill' }); a.block(7, 10.3, -9, 12, 3.2, { bottom: dark, nm: 'sill' });
  a.block(7.2, 9, -15.9, 27.9, -1.4, { bottom: dark, c: C.temple2, nm: 'dam' }); a.crates(8.6, 9.6, 'ww', 3.2);

  // ---- the pillar hall: low on the right, high on the left, and two pillars in the middle to change over ------------------
  pool(8, 40.4, -16, 28, P1); wade(3.5, 45, -20.5, 32.5, P1, .1); wade(6, 47, -23, 3, P1, 3, 6.5);
  pillar(13.8, 17.2, 3.2, 6.6, 2.2); pillar(20.2, 23.2, 7, 13, 1.2, C.ledge, 'lintel'); pillar(26.4, 30.2, 4.4, 7.8, 1.4); pillar(32.6, 36.8, 8.6, 12.4, 2);
  pillar(20.6, 23.8, -1.5, 2.3, 2.4); pillar(33, 37, .2, 4.6, 3.2);
  high(13.8, 17, -5.6, -2.2, 3.6); high(19.8, 24, -10.8, -6.2, 4.2); high(27, 30.6, -5, -1.4, 4); high(34, 37.4, -8.8, -5.2, 5);
  a.crates(22.6, -9.6, 'w/ww', 4.2);
  a.arc(10.3, 13.8, { r0: 3.6, r1: 4.6, y0: 3.2, y1: 2.2 }); a.arc(23.2, 26.4, { r0: 8, r1: 7, y0: 1.2, y1: 1.4 }); a.arc(24, 27, { r0: -7, r1: -4.6, y0: 4.2, y1: 4 });

  // ---- shelf 1: its left half is the start of the high road ---------------------------------------------------------------
  a.block(40.4, 43.4, -.4, 28, 2.4, { bottom: deep, nm: 'weir' }); a.block(43.4, 50.4, -.4, 16, 2.4, { bottom: deep, nm: 'weir' }); a.block(40.4, 50.4, -16, -.4, 4.8, { bottom: deep, nm: 'weir' });
  a.block(37.8, 40.4, -.4, 28, -1.4, { bottom: deep, c: C.ledge, nm: 'way out of the water' }); for (const r of [1.4, 14.4]) a.fruit(39.1, r, -1.4);
  a.checkpoint(42, 7.2, 2.4, 'first weir'); a.enemy('grunt', 47.8, 10.6, 2.4, { walk: 'across', range: 2.8, speed: 1.7, nm: 'crab on the weir' }); a.crates(43, -12.4, 'ww/ww', 4.8); a.crates(41.9, 26.2, 'w/w', 2.4);

  // ---- the fork ---------------------------------------------------------------------------------------------------------
  pool(43, 93.2, -16.1, 34, P2); wade(36.5, 100, -22.5, 40.5, P2, -.9, 6); wade(36, 100.5, -23, 4.4, P2, 3, 6.5); wade(38.5, 98, 19.6, 38.5, P2, .1);
  // high: one height. Off a long cap he has room for a long jump, off a short one he only taps.
  high(53, 59.4, -7.8, -4.4, 4.8); high(63.6, 67, -7.8, -4.4, 4.8); high(69.6, 76, -5.4, -1.4, 4.8); high(80.2, 83.6, -4.8, -1.4, 4.8); high(71.2, 74.8, -11.8, -8.2, 5.6);
  a.crates(73.6, -10.6, 'w/w/w', 5.6); a.trail(55, 58, { r0: -6.1, y0: 4.8, n: 2 }); a.arc(59.4, 63.6, { r0: -6.1, y0: 4.8 }); a.trail(71.4, 74.6, { r0: -3.1, y0: 4.8, n: 2 }); a.arc(76, 80.2, { r0: -3.1, y0: 4.8 });
  // low: down the steps to the water, along a pier, right along a broad slab, and up a tall ledge
  const low = { nm: 'low slab' };
  a.block(50.4, 52.8, 4, 14, 1.2, { bottom: deep, c: C.floor2, nm: 'steps to the water' }); a.block(52.8, 55.2, 4, 14, 0, { bottom: deep, c: C.floor2, nm: 'steps to the water' }); a.block(55.2, 59, 4, 14, -1, { bottom: deep, nm: 'steps to the water' });
  col(63.8, 70.6, 5, 9.4, -1.8, low); col(74.2, 78, 8.4, 18, -1, low); col(82.6, 87.4, 12, 17.4, -1, low); a.block(87.4, 89.8, 9, 19.4, -2.8, { bottom: deep, c: C.ledge, nm: 'foot of the ledge' }); col(89.8, 93.2, -.4, 19, 2.2, { nm: 'tall ledge' });
  a.crates(76, 16.6, 'w/w', -1); a.trail(66.4, 69.4, { r0: 7.4, y0: -1.8, n: 2 }); a.arc(78, 82.6, { r0: 13.4, r1: 14.2, y0: -1 });

  // ---- shelf 2 ----------------------------------------------------------------------------------------------------------
  a.block(87, 102, -16, -.4, 4.8, { bottom: deep, nm: 'weir' }); a.block(93.2, 97.2, -.4, 34, 3.4, { bottom: deep, nm: 'weir' }); a.block(97.2, 102, -.4, 24, 3.4, { bottom: deep, nm: 'weir' });
  a.block(87.4, 89.8, -.4, 9, -1.1, { bottom: deep, c: C.ledge, nm: 'way out of the water' }); a.fruit(88.6, 4.4, -1.1); a.crates(99.6, -8, 'www', 4.8);

  // ---- the fallen column: along it, over the break, and right along its other half ----------------------------------------
  // The break is the course's first long leap: 5.6 m, with a run-up of 13 m, a wide head to land on and only water below. A short press carries him
  // over from the last metre only, a long press from 2 m before the edge.
  pool(97, 152.2, -4, 60, P2); wade(92.5, 147.4, -8.5, 64.5, P2, -.3, 4, 22); // turned half-way to the camera's line, which runs slanting here
  const beam = (f0, f1, r0, r1, y) => a.block(f0, f1, r0, r1, y, { h: 2.4, c: C.ledge, nm: 'fallen column' }), rest = (f0, f1, r0, r1, y) => a.block(f0, f1, r0, r1, y, { bottom: deep, c: C.temple2, nm: 'shaft' });
  pillar(105.2, 108.2, 11.8, 16.2, 4.2, C.ledge, 'column base'); beam(108.2, 118.8, 12.8, 15.2, 4); rest(115, 118.2, 13.1, 14.9, 1.8); a.trail(110, 115.4, { r0: 14, y0: 4, n: 3 }); a.arc(118.8, 124.4, { r0: 14, y0: 4, y1: 3, up: 2.2 });
  a.block(124.4, 130.8, 10.9, 17.1, 3, { h: 1.2, c: C.ledge, nm: 'column head' }); rest(125.6, 129.6, 12.1, 15.9, 2.1); beam(126.4, 128.8, 17.1, 31, 2.9); rest(126.7, 128.5, 27.2, 30.4, .7); a.trail(127.6, 127.6, { r0: 19.6, r1: 29, y0: 2.9, n: 4 });
  col(126.4, 128.8, 5.4, 10.9, 2.9, { nm: 'fallen column' }); a.crates(127.6, 6.6, 'w/w', 2.9); out(122.9, 126.4, 5.4, 9.2, -.9);
  col(121.4, 132.4, 34.4, 44.6, 4.4, { nm: 'stump' }); out(117.9, 121.4, 37, 44, .9, false); out(114.4, 117.9, 37, 44, -.9);

  // ---- leap onto the drum, run down the slope behind it, leap at the wall: the far bank's gate stands over all of it --------
  // The drum lies only a little under the stump, so he sees that there is a hole before he leaps. The slope is wider than the drum: he sees it on both sides.
  col(136.4, 139.6, 36.8, 41.2, 3.7, { nm: 'fallen drum' }); a.ramp(139.6, 146, 3.6, 0, 6.4, { r: 39, nm: 'slope from the drum' }); a.body(139.6, 146, 3.6, 0, 6.4, { r: 39 }); col(137.6, 147.6, 34, 44, 0, { c: C.floor, nm: 'slab' }); out(139.2, 142.8, 30.4, 34, -2.6); a.block(147.6, 152.2, 31, 47, -1.9, { bottom: deep, c: C.ledge, nm: 'foot of the bank' });
  a.net(152.2, 39, 5, { len: 6.9, w: 6.4 }); a.arc(132.4, 136.4, { r0: 40.4, y0: 4.4, y1: 3.7, up: 1.3 }); for (const y of [-.4, 1.2, 2.8]) a.fruit(151.4, 39, y);
  a.wall(151.2, 154.2, 30.8, 32.8, deep, 12.4, { nm: 'gate post' }); a.block(151.2, 154.2, 44.4, 46.4, 7.2, { bottom: deep, c: C.wall, nm: 'broken gate post' });
  // a shallow stream with a bent edge crosses the top of the bank: he leaps it at a run, or wades and loses a moment. Two fallen drums lead over it, with crates on them
  const top = { bottom: deep, nm: 'far bank' };
  a.block(152.2, 162.4, 25, 60, 5, top); a.block(162.4, 164.8, 25, 36, 5, top); a.block(166.4, 168.7, 36, 60, 5, top); a.block(168.7, 171, 25, 60, 5, top); a.block(162.4, 168.7, 25, 60, 3.9, { bottom: deep, c: C.shallow, nm: 'stream', groundSpeedLimit: 5 });
  a.checkpoint(157.4, 36.8, 5, 'far bank'); a.trail(157, 160.6, { r0: 39.6, r1: 40.6, y0: 5, n: 2 }); a.arc(162.4, 166.4, { r0: 41, r1: 42, y0: 5 });
  col(158.6, 162, 48.6, 52, 6.2, { nm: 'drum' }); col(162, 165.4, 51.6, 55, 7.4, { nm: 'drum' }); a.crates(163.7, 53.3, 'w/ww', 7.4);

  // ---- what stands beside it: a rock face on the west, low banks on the east, and the rest of the hall --------------------
  const bank = (f0, f1, r0, r1, y, c = C.jungle, nm = 'bank') => a.wall(f0, f1, r0, r1, deep, y, { c, nm });
  course.pit(-80, 40, -197, -192, -6.5, { nm: 'dark under the road' }); // the drop beside the steps goes on to the dam
  bank(1, 24, -38, -15, 15, C.wall2, 'rock face'); bank(24, 60, -38, -15.4, 17, C.wall, 'rock face'); bank(60, 104, -38, -15, 17.6, C.jungle);
  bank(102, 152.2, -34, -4, 14.6, C.jungle2); bank(152.2, 171, -10, 25, 13, C.jungle);
  bank(1, 48, 28, 50, 12); bank(48, 104, 34, 62, 11.4, C.jungle2); bank(104, 171, 60, 90, 18);
  for (const [f, r, y] of [[14, 21.6, 13], [57, 27.6, 14], [83, 30.8, 13.4], [108, 51, 14], [139.6, 53, 13]]) a.wall(f - 1.6, f + 1.6, r - 1.6, r + 1.6, deep, y, { c: C.wall, nm: 'standing column' });
  for (const [f, r, y] of [[27, 23, 3.4], [70, 29.2, .8], [123, 53, 2.4]]) a.block(f - 1.6, f + 1.6, r - 1.6, r + 1.6, y, { bottom: deep, c: C.wall, nm: 'broken column' });

  // ---- the camera's line and the scripted player --------------------------------------------------------------------------
  for (const [f, r, y, q] of [[2, 0, .5], [6.6, .3, 3], [12, 1, 2.6], [18, 1.8, 2], [24, 2.6, 1.6], [30, 3.3, 1.6], [36, 4, 2], [42, 4.8, 2.4], [48, 5.5, 2.4], [54, 6.2, .6], [60, 7, -.6], [66, 7.8, -.8], [72, 8.5, -.6], [78, 9.2, 0], [84, 10, .6], [91, 10.8, 3], [97, 12, 3.4, 6], [101, 16, 3.6], [106, 21, 4], [111, 26, 4], [116, 31, 4], [120, 35, 4], [124, 39, 4.4, 6], [129, 39, 4.4], [134, 39, 4], [139, 39, 3.7], [143, 39, 1.6], [147, 39, 0], [151, 39, 2], [155, 39, 5], [160, 40.8, 5], [165, 42.8, 5]]) a.cam(f, r, y, q);
  // the road: low through the hall, low through the fork, along the column, down and up
  a.run(2, 0).run(8, 1, { y: 3.2 }).hop(10.3, 15.6, { r: 3.6, r1: 4.9, y: 3.2, y1: 2.2, hold: 'tap' }).hop(17.2, 21.8, { r: 5.8, r1: 8.8, y: 2.2, y1: 1.2 }).hop(23.2, 28.6, { r: 8, r1: 6.4, y: 1.2, y1: 1.4 }).hop(30.2, 34.8, { r: 6.8, r1: 10, y: 1.4, y1: 2 }).hop(36.8, 42, { r: 9.8, y: 2, y1: 2.4 });
  a.act('hit', 47.8, 9.4, 2.4).run(57, 8, { y: -1 }).hop(59, 66, { r: 7.4, y: -1, y1: -1.8, hold: 'full' }).hop(70.6, 76, { r: 7.8, r1: 9.8, y: -1.8, y1: -1 }).run(75.6, 12.4, { y: -1 }).hop(78, 84.6, { r: 13.6, r1: 14.4, y: -1, hold: 'full' }).hop(87.4, 91, { r: 14.6, y: -1, y1: 2.2, hang: true }).run(95, 14, { y: 3.4 });
  a.run(99, 14, { y: 3.4 }).hop(102, 106.6, { r: 14, y: 3.4, y1: 4.2 }).run(111, 14, { y: 4 }).hop(118.8, 126.8, { r: 14, y: 4, y1: 3, hold: 'full' }).run(127.6, 18.6, { y: 2.9 });
  a.hop(127.6, 127.4, { r: 31, r1: 36.2, y: 2.9, y1: 4.4 }).run(128.6, 38.8, { y: 4.4 }).hop(132.4, 138.2, { r: 39, y: 4.4, y1: 3.7 }).run(144, 39, { y: 0 }).hop(147.6, 151.6, { r: 39, y: 0, y1: 1.4, onto: 'net' }).act('climb', 154.2, 39, 5).hop(162.4, 168.6, { r: 41, r1: 43, y: 5 }).run(170, 44.6, { y: 5 });
  // the high line, the pillars in the middle, and the climb from the low half of the shelf to the high one
  course.alt('high line', a.at(7.4, -2, 3.2), () => { a.hop(10.3, 15.4, { r: -3.4, r1: -3.9, y: 3.2, y1: 3.6, hold: 'tap' }).hop(17, 21.8, { r: -4.8, r1: -7.6, y: 3.6, y1: 4.2, hold: 'tap' }).hop(24, 28.8, { r: -7, r1: -4, y: 4.2, y1: 4, hold: 'tap' }).hop(30.6, 35.7, { r: -4.4, r1: -6.6, y: 4, y1: 5, hold: 'tap' }).hop(37.4, 42.4, { r: -7, r1: -6.6, y: 5, y1: 4.8 }); });
  course.alt('changing over', a.at(7.4, 2, 3.2), () => { a.hop(10.3, 15.6, { r: 3.6, r1: 4.6, y: 3.2, y1: 2.2, hold: 'tap' }).hop(17.2, 22.2, { r: 3.8, r1: 1.2, y: 2.2, y1: 2.4 }).hop(23.8, 28.4, { r: 1.8, r1: 5.6, y: 2.4, y1: 1.4 }).hop(30.2, 35, { r: 5, r1: 3.2, y: 1.4, y1: 3.2, hang: true }).hop(37, 42.4, { r: 1.2, r1: -2, y: 3.2, y1: 4.8, hang: true }); });
  course.alt('low to high', a.at(14.6, 4.8, 2.2), () => { a.hop(17.2, 22.2, { r: 3.8, r1: .8, y: 2.2, y1: 2.4 }).hop(23.8, 28.6, { r: -.6, r1: -2.8, y: 2.4, y1: 4, hold: 'tap', hang: true }).hop(30.6, 35.7, { r: -4.4, r1: -6.6, y: 4, y1: 5, hold: 'tap' }); });
  course.alt('high to low', a.at(14.4, -4, 3.6), () => { a.hop(17, 22.2, { r: -3, r1: .2, y: 3.6, y1: 2.4, hold: 'tap' }).hop(23.8, 28.4, { r: 1.8, r1: 5.6, y: 2.4, y1: 1.4 }); });
  course.alt('up the shelf', a.at(48.6, 7, 2.4), () => { a.hop(48.6, 48.6, { r: 1, r1: -3, y: 2.4, y1: 4.8, hold: 'tap', hang: true }); });
  course.alt('high road', a.at(46, -6, 4.8), () => { a.hop(50.4, 55, { r: -6, y: 4.8 }).hop(59.4, 65, { r: -6, y: 4.8, hold: 'full' }).hop(67, 71.6, { r: -5.4, r1: -3.6, y: 4.8 }).hop(76, 81.6, { r: -3, y: 4.8, hold: 'full' }).hop(83.6, 88.8, { r: -3, y: 4.8 }).run(95, 5, { y: 3.4 }); });
  course.alt('high crates', a.at(71.4, -2.8, 4.8), () => { a.hop(73, 73, { r: -5.4, r1: -9.4, y: 4.8, y1: 5.6, hold: 'tap' }).hop(73, 73.6, { r: -8.2, r1: -3.6, y: 5.6, y1: 4.8, hold: 'tap' }); });
  course.alt('column stub', a.at(127.6, 14, 3), () => { a.run(127.6, 8.6, { y: 2.9 }); });
  course.alt('drums', a.at(154, 40, 5), () => { a.run(160.3, 50.3, { y: 6.2 }).run(162.6, 52.4, { y: 7.4 }).run(168, 51, { y: 5 }); });
  // out of the water
  course.alt('out of the hall', a.at(20, -3, P1), () => { a.run(24.8, -1.8, { y: P1 }).run(31, 3, { y: P1 }).run(35.6, 6.6, { y: P1 }).hop(37.4, 39, { r: 6.6, y: P1, y1: -1.4, hold: 'tap', hang: true }).hop(39.6, 42, { r: 6.6, y: -1.4, y1: 2.4, hang: true }); });
  course.alt('out of the fork', a.at(70, 0, P2), () => { a.run(84, 3.4, { y: P2 }).hop(87, 88.6, { r: 4.4, y: P2, y1: -1.1, hold: 'tap', hang: true }).hop(89, 91.4, { r: 4.4, y: -1.1, y1: 2.2, hang: true }).run(95, 7, { y: 3.4 }); });
  course.alt('onto a low slab', a.at(70, 0, P2), () => { a.run(72.6, 4, { y: P2 }).run(71.8, 12, { y: P2 }).hop(73.6, 76, { r: 12.4, y: P2, y1: -1, hold: 'tap', hang: true }); });
  course.alt('under the ledge', a.at(88.6, 14.6, -2.8), () => { a.run(86, 14.6, { y: -1 }).run(84.4, 14.6, { y: -1 }).hop(87.4, 91, { r: 14.6, y: -1, y1: 2.2, hang: true }); });
  course.alt('out by the break', a.at(121.6, 14, P2), () => { a.run(120, 7.6, { y: P2 }).hop(122.4, 124.4, { r: 7.4, y: P2, y1: -.9, hold: 'tap', hang: true }).hop(125.9, 127.5, { r: 8, y: -.9, y1: 2.9, hang: true }).run(127.6, 14, { y: 3 }); });
  course.alt('out by the stump', a.at(119, 24, P2), () => { a.run(112, 38, { y: P2 }).hop(114, 116.2, { r: 40, y: P2, y1: -.9, hold: 'tap', hang: true }).run(119.4, 40, { y: .9 }).hop(120.8, 123.4, { r: 40, y: .9, y1: 4.4, hang: true }); });
  course.alt('out by the slab', a.at(134.6, 39, P2), () => { a.run(136, 32, { y: P2 }).run(141, 32.2, { y: -2.6 }).hop(141, 141, { r: 33.4, r1: 36, y: -2.6, y1: 0, hang: true }); });
  course.alt('short of the net', a.at(149.6, 36, -1.9), () => { a.act('climb', 154.2, 39, 5, { at: a.at(151.2, 39, -1.9) }); });
}
