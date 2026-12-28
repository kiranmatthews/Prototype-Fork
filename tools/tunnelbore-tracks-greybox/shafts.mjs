import { c, draw, scene, sideCamera, lens, colours as C } from './survey.mjs';
import { WINCH, WELL, ESCAPE } from './route.mjs';

// The galleries are eastbound. Heights on the drawing are relative to the
// threshold of each room, and the playing plane passes through both mitts.
function gallery(s, end, label, lift, distance, last = false) {
  scene(s);
  const y0 = c.y(s);
  const p = (x, y, z = 0) => c.p(s + x, z, 0, y0 + y);
  const add = (t, nm, x, y, options = {}, z) => c.put({ t, nm, p: p(x, y, z), ...options });
  const deck = (a, b, y, nm, { depth = 4.8, thickness = 1, color = C.limestone, ...more } = {}) => {
    // Edges outside the line would pull a grind through a side wall.
    add('platform', nm, (a + b) / 2, y - thickness / 2, {
      s: [b - a, thickness, depth], tex: 'solid', color, edgeGrinding: false, feetOnly: true, ...more,
    });
  };
  const fruit = (...points) => c.fruit(points.map(([x, y]) => p(x, y)), 'Transfer');
  const stacks = (x, y, name, count = 3) => {
    for (let i = 0; i < count; i++)
      add('crate', name, x + (i % 2) * 1.16, y + Math.floor(i / 2) * 1.152, { kind: i === 1 ? 'empty' : 'wood' });
  };
  const checkpoint = (x, y, nm) => add('checkpoint', nm, x, y, { yaw: -90 });
  function ladder(x, bottom, top, nm, swing = 0, phase = 0) {
    add(swing ? 'ropeladder' : 'ladder', nm, x, top,
      { len: top - bottom, yaw: 0, ...(swing ? { amp: swing, speed: 1.38, phase } : {}) }, -.59);
    draw(nm + ' · mounting shoe', b => {
      b.box(p(x, top - .24, -2.73), [1.8, .5, 4.02], 0, C.iron);
      b.box(p(x, top - .12, -.81), [1.72, .25, .32], 0, C.gold);
    });
    for (let y = bottom + 2; y < top - 1; y += 2.8) fruit([x, y]);
  }
  function swing(x, bottom, length, amp, phase, nm) {
    const top = bottom + length;
    add('ropeswing', nm, x, top, { len: length, yaw: 0, speed: 1.42, amp, phase });
    draw(nm + ' · cantilever', b => {
      b.box(p(x, top + .4, -3.4), [.85, .8, 8.6], 0, C.wood);
      b.box(p(x, top + .38), [1, .94, .98], 0, C.gold);
      b.box(p(x, top - .24, -4.6), [1.5, 2.8, 1], 0, C.iron);
    });
  }
  function brink(x, y) {
    draw('Jump stripes', b => {
      for (const d of [.18, .83, 1.46]) b.box(p(x - d, y - .1), [.34, .24, 4.86], 0, C.red);
    });
  }
  // A climber who jumps past the receiving frame can drop back to the
  // launch floor. The stone at the end stops a long jump carrying beyond it.
  function returnFloor(a, b, y, high, name) {
    deck(a, b + 1.5, y, name);
    const top = high - 1.15;
    add('platform', 'End of the catch floor', b + 1.8, (y + top)/2 - .1, {
      s: [1.8, top - y + .2, 4.2], tex: 'solid', color: C.stone, edgeGrinding: false,
    });
  }
  function pool(a, b, y) {
    add('pit', 'Flooded shaft', (a + b) / 2, y, { s: [b - a, 1, 12], invisible: true });
    draw('Flood line', body => body.box(p((a + b) / 2, y - 1.02), [b - a, 2, 18], 0, C.water));
  }
  function bridge(a, b, y, trigger) {
    const pivot = p(b, y);
    draw('Counterweighted drawbridge', beam => {
      beam.box(p((a + b) / 2, y - .41), [b - a, .82, 4.8], 0, C.sleeper);
      for (const u of [-2.2, 2.2]) beam.box(p((a + b) / 2, y - .61, u), [b - a, .5, .45], 0, C.gold);
    }, { solid: true, feetOnly: true, cue: {
      by: 'runner', zone: [...p(trigger, y), 3, 18, 10],
      from: { turn: -79, pivot, axis: [0, 0, 1] }, seconds: 1.12, quake: .44, dust: 3,
    } });
  }

  add('zone', label, (end + 5) / 2, 0, { s: [end - 5, 1, 14], dir: 'E', sideOn: true });
  // A narrowing vestibule catches a wide approach, even during the mandatory
  // dismount. Keep enough depth to shimmy onto the ledges from either side.
  for (const sign of [-1, 1]) {
    const points = [[0, 6.3], [13, .91], [end - 4, .91], [end, 5]];
    add('wallpath', 'Gallery edge', 0, -24, {
      pts: points.map(([x, z]) => [x, sign * z]), rise: 90, w: .6, invisible: true, containment: true,
    });
    add('wall', 'Climbing plane', (13 + end - 4) / 2, -24, {
      s: [end - 17, 90, .6], invisible: true, containment: true,
    }, sign * .91);
  }
  add('tumblezone', 'Stone sill', .25, 5, { s: [15, 12, 1.3], yaw: -90, checkpointTrip: true });
  draw('Dismount sill', b => b.box(p(.25, .08), [1.2, .24, 12], 0, C.gold));
  deck(0, 13, 0, 'Lintel floor', { depth: 14, thickness: 3 });
  if (last) {
    // Keep the bridge in frame during the roll, then clear the last
    // checkpoint with a full side view before the jump stripes.
    lens([s - 10, 27, 9, 45, 2, 2, -9], [s + 5, 30, 11, 44, -3, 1.7, -19],
         [s + 11, 32, 10, 43, -2.5, 1.4, -38], [s + 21, distance, 7, 39, 5, lift, -90]);
  } else {
    lens([s - 14, 21, 5.2, 50, 1, 2.6], [s + 2, 16, 4, 48, 1, 2.4, -10],
         [s + 8, 22, 6.5, 44, .5, 3.2, -35], [s + 15, distance, 8, 39, 6, lift, -90]);
  }
  sideCamera(s, last ? 21 : 15, end - (last ? 0 : 11), lift, distance, label + ' · follow the climb');
  if (!last) lens([s + end - 11, distance, 8, 39, 5, lift, -90],
       [s + end - 3, 25, 6.8, 41, 3, 3.7, -62], [s + end + 6, 19, 5, 50, 2, 2.2, -7]);
  return { add, deck, fruit, ladder, swing, brink, checkpoint, stacks, pool, bridge, returnFloor };
}

export function windingHouse() {
  const { deck, fruit, ladder, swing, brink, checkpoint, stacks, pool, bridge, returnFloor } =
    gallery(WINCH, 157, 'The winding house', 3.5, 26);
  deck(13, 34, 0, 'Apron');
  checkpoint(16, 0, 'The winding house');
  stacks(22, 0, 'Provision boxes');
  brink(34, 0);
  swing(36.9, -.45, 8.4, .245, .8, 'Practice swing');
  fruit([33, 1], [35, 2.2], [38, 3], [41.5, 1.8]);
  // A missed catch here costs only the climb out of the shallow tray.
  deck(34, 42.3, -1.55, 'Practice tray', { color: C.jade });
  returnFloor(42.3, 68.15, 0, 16.1, 'Foot of the winding house');
  stacks(50, 0, 'Stores');
  ladder(63, 0, 11.2, 'First ascent');
  ladder(67.4, 5.6, 16.1, 'Step across');
  fruit([64.5, 11.6], [65.8, 12.4]);
  returnFloor(68.15, 105.35, 16.1, 32.9, 'Winch landing');
  scene(WINCH + 77);
  checkpoint(78, 16.1, 'Winch landing');
  stacks(83, 16.1, 'Tools');
  ladder(94, 16.1, 25.9, 'Broken hoist');
  swing(98.2, 24, 9.1, .265, 2.4, 'Hoist cable');
  ladder(104.6, 20.3, 32.9, 'Receiving ladder', .046);
  fruit([95.7, 26.2], [97.1, 27.1], [101, 26.7], [102.5, 26.3]);
  deck(105.35, 123, 32.9, 'Hoist head');
  bridge(123, 136, 32.9, 109);
  pool(122, 137, 22);
  deck(136, 153, 32.9, 'Bridgehead');
  checkpoint(146, 32.9, 'Over the counterweight');
}

export function sunWell() {
  const { add, deck, fruit, ladder, swing, brink, checkpoint, stacks, pool, bridge, returnFloor } =
    gallery(WELL, 190, 'The sun well', 3.7, 28);
  deck(13, 34, 0, 'Pump platform');
  checkpoint(16, 0, 'Pump platform');
  stacks(22, 0, 'Survey cases', 4);
  brink(34, 0);
  swing(36.9, -.65, 10, .212, 1.2, 'Over the flood');
  ladder(43.5, -5.6, 9.8, 'High water mark', .04, 1);
  pool(33, 45, -8.4);
  fruit([33, 1], [35.4, 2.1], [39.6, 2.6], [41.8, 2.2]);
  deck(44.25, 62, 9.8, 'The weir');
  bridge(62, 76, 9.8, 45.5);
  pool(61, 77, -2.8);
  scene(WELL + 85);
  returnFloor(76, 114.25, 9.8, 33.6, 'Shaft floor');
  checkpoint(87, 9.8, 'The sun well');
  ladder(99, 9.8, 23.8, 'Fourteen metre climb');
  ladder(103.3, 17.5, 28.7, 'Split stile', .046, 2.7);
  swing(107.6, 26.3, 8.8, .275, .9, 'Sun chain');
  ladder(113.5, 21, 33.6, 'East stile');
  fruit([100.5, 24.1], [101.7, 24.8], [105, 29], [106.1, 29.6], [110.4, 29.5], [111.7, 29.1]);
  // From the lip jump back to the short, high ladder. Its only landing is
  // to the left. Jump right to rejoin the same lip above the swing.
  ladder(108.9, 32.9, 39.9, 'The crown', .065, 3.3);
  deck(101, 108.15, 39.9, 'Sun dial', { color: C.aqua });
  add('crystal', 'Heart of the sun', 104.75, 39.9);
  fruit([112.15, 35.6], [110.75, 36.3]);
  deck(114.25, 143, 33.6, 'East balcony');
  scene(WELL + 128);
  checkpoint(126, 33.6, 'The split bridge');
  stacks(131.5, 33.6, 'Spare ropes');
  brink(143, 33.6);
  swing(145.9, 33.1, 9.8, .22, .45, 'West tow rope');
  swing(152.9, 32.9, 10.2, .26, .45 + Math.PI, 'East tow rope');
  pool(142, 160, 22);
  fruit([142, 34.65], [144.3, 36], [149.5, 36.7], [151, 36.8], [156, 36.3], [158, 35]);
  deck(157.8, 164, 33.6, 'Bridge head', { color: C.sleeper });
  for (let i = 0; i < 4; i++) add('crumble', 'Failing sleepers', 165.5 + 3 * i, 33.6,
    { s: [3, .54, 4.8], tex: 'solid', color: C.red, shake: 1.25, speed: 22, edgeGrinding: false });
  pool(163, 177, 22);
  deck(176, 186, 33.6, 'Signal box');
  checkpoint(182, 33.6, 'Signal box');
  add('bonusplatform', 'Willowmill siding', 203, 33.6, { to: c.p(WELL + 207, 2, .18) }, 4.5);
  lens([WELL + 203, 21, 8, 47, 2.5, 1.2]);
}

export function daybreak() {
  const { add, deck, fruit, swing, ladder, brink, checkpoint, stacks, pool } =
    gallery(ESCAPE, 77, 'Daybreak', 3.3, 26, true);
  deck(13, 33, 0, 'Last pier');
  checkpoint(16, 0, 'Last pier');
  brink(33, 0);
  swing(35.9, -.8, 11.2, .195, 2.8, 'The last swing');
  ladder(41.7, -5.6, 9.8, 'Daylight');
  fruit([32, 1.2], [34.4, 2.3], [39, 2.8], [41, 2.2]);
  pool(32, 44, -9);
  deck(42.45, 77, 9.8, 'The sun gate', { thickness: 2 });
  stacks(54, 9.8, 'Lost freight', 4);
  add('gate', 'The sun gate', 68, 9.8, { yaw: -90 });
}
