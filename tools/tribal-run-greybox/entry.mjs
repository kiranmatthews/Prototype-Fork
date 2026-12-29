import { Body, rad, range, smooth } from '../ripcord-river-greybox/kit.mjs';
import { C, BOX, sample } from './course.mjs';
import { frame, piece, trigger, ink, plum, cedar, clay, flax, cream } from './workshop.mjs';
import { gatehouse } from './gatehouse.mjs';

export const opening = [
  [0, 0], [10, 0], [24, -2.65], [30, -2.65], [48, 1.35], [55, 1.35], [75, -0.55], [92, -2.9], [122, 0],
];
export const jaw = [
  [184, 0], [198, 0], [219, 3.85], [237, 3.85], [253, 0], [280, 0],
];
export const ear = [
  [133, 0], [151, 3.3], [155, 3.3], [168, 0], [190, 0], [206, -1.8], [222, -4.3], [240, -4.3], [263, 0], [285, 1.8],
  [305, 0],
];

// A drum without a rail comes first. The left hem of the ride can be ground
// for a line of boxes while the lower path sweeps under it. Both play the skin.
export function morning(c) {
  c.scene(0, 'Dawn · the balcony');
  c.slab('Listening post', -11, 9, 11, 14, 0, C.stone, 1.7);
  c.object('clock', 'Left for time', 5, -3.35, 14);
  c.road('Curl of the roof', 9, 54, 14, {
    cols: 9,
    edge: s => {
      const w = 5.5 + 2.4 * smooth((s - 9) / 18) - 1.4 * smooth((s - 36) / 18);
      return [-w, w];
    },
    y: (s, u) => c.y(s) + Math.max(0, Math.abs(u) - 3.5) ** 2 * 0.081 * smooth((s - 9) / 18) * smooth((54 - s) / 15),
  });
  c.slab('The last broad tile', 54, 62, 13, 0);
  c.edge(62, 13);
  c.stack(27, -2.8, 2, 'Turn left for the first two');
  c.stack(28.24, -2.8, 3, 'The ridge');
  c.stack(50, 1.35, 3, 'Back across the crest');
  c.fruitAt('Through the two stacks', 11, 47, 4.8, s => sample(opening, s));
  c.fruitAt(
    'The loose tile',
    55,
    78,
    3.7,
    s => sample(opening, s),
    s => 1.3 + 1.8 * Math.max(0, 1 - ((s - 66) / 6) ** 2),
  );
  // The roof is broken above a smaller skin. A roll-off catches it on a
  // missed ollie and returns the rider to the road.
  c.drum('Spare hide under the broken roof', 68.3, -2.45, 7.55, 18, { amp: 0.12 });
  c.road('Broken roof', 74, 86, 13, { y: s => -1.58 + 1.58 * smooth((s - 74) / 12) });
  c.slab('Broken roof · saddle', 86, 99, 13, 0);
  c.arrow(83, 0, -2.9);
  c.arrow(87, 0, -2.9);
  const rim = s =>
    sample(
      [
        [90, -2.9], [106, -4.4], [125, -1.5],
      ],
      s,
    );
  c.bar('Under the left ear', 90, 121, s => 0.85 - 0.95 * smooth((s - 108) / 13), rim);
  c.road('Approach to the great drum', 99, 123, 15, {
    color: C.teal,
    edge: s => {
      const r = 7.5 - 2.9 * smooth((s - 101) / 22);
      return [-r, r];
    },
    y: s => -0.55 * smooth((s - 99) / 16),
  });
  c.fruitAt('The brass edge', 91, 120, 4.25, rim, 1.98);
  for (let i = 0; i < 4; i++) c.crate(106 + i * BOX, rim(106 + i * BOX), { y: 0.85, nm: 'Strike the cheek' });
  c.drum('The morning call', 130, -2.49, 7.9, 22);
  c.fruitAt('Strike the sun', 124, 143, 3.6, 0, s => 1 + 3.5 * Math.max(0, 1 - ((s - 137) / 7) ** 2), 0);
  c.road('The tongue', 138, 150, 16, { y: s => -1.76 + 1.76 * smooth((s - 138) / 12) });
  c.slab('The tongue · flat', 150, 170, 16, 0);
  c.fruitAt('In through the teeth', 142, 161, 4, s => sample(ear, s));
  c.stack(155, 2.8, 2, 'A right turn for five');
  c.stack(155 + BOX, 2.8, 3, 'A right turn for five');
  c.check(165, 'The lower jaw');
  gatehouse(c);
}

// The throat echoes a choice made on the roof. The ribs peel open in front
// of the rider. Take the high string for a switch, or cruise under it and
// spin a guard into the stack. The upper and lower lines meet at one skin.
export function throat(c) {
  c.scene(165, 'Under the tongue');
  c.slab('Lower jaw', 170, 205, 17, 0);
  c.foe('grunt', 'The first guard', 186, 0, { range: 0.78 });
  c.stack(192, 0, 2, 'Knock the guard through');
  c.stack(193.4, 0, 2, 'Knock the guard through');
  c.road('The windpipe', 205, 255.8, 18, {
    cols: 7,
    edge: s => {
      const k = smooth((s - 231) / 24);
      return [-8.5 + 4 * k, 8.5 - 4 * k];
    },
    y: (s, u) => -0.42 * smooth((s - 207) / 23) + 0.08 * Math.max(0, Math.abs(u) - 4.7) ** 2 * smooth((s - 205) / 14),
  });
  const u = s =>
    sample(
      [
        [210, -4.3], [234, -5], [253, -3.14], [257, -3.14],
      ],
      s,
    );
  const high = s =>
    sample(
      [
        [215, 1.13], [226, 1.54], [238, 1.57], [255, 0.5],
      ],
      s,
    );
  c.bar('Collar string', 212, 256, high, u);
  c.arrow(203, 0, -4.3);
  c.arrow(207, 0, -4.3);
  const grp = c.switchFor('Over the collar');
  // Keep the outside bank open for riders passing below the string.
  // On the inside the post sits ahead of the clapper, clear of both approaches.
  c.railSwitch(220, u(220), 1, high(220), -0.3, 'The collar switch', grp);
  for (let k = 0; k < 3; k++) {
    const s = 235 + k * BOX;
    c.crate(s, u(s), { nm: 'The golden teeth', y: high(s), grp, outline: true });
  }
  c.fruitAt('Hear the echo', 210, 253, 4.8, u, 1.08, high);
  for (const du of [-0.69, 0.69]) c.stack(223, du, 2, 'The clapper', -0.25, { kind: 'metal' });
  c.fruitAt('Low under the string', 204, 253, 5.1, s => sample(jaw, s), 1);
  c.object('speedpad', 'Fast way through the teeth', 232.5, 3.82, -0.36, {
    s: [4.3, 0.12, 3.8],
    yaw: c.yaw(232.5),
    speed: 20,
    cycle: 0.46,
    boards: true,
  });
  c.drum('Collar drum', 263, -2.36, 7.35, 23);
  c.fruitAt('Out through the open collar', 261, 280, 4, 0, s => 0.51 + 4.9 * Math.max(0, 1 - ((s - 271) / 9) ** 2), 0);
  const curl = s =>
    sample(
      [
        [270, -3.14], [277, -3.14], [289, -4.36], [302, -1.7], [305, -1.7],
      ],
      s,
    );
  c.bar('The rising curl', 273, 305, 2.54, curl);
  c.row(288, curl, 3, 'An answering chord', 2.54, { grp, outline: true });
  c.crate(291.75, curl(291.75), { nm: 'An answering chord', kind: 'life', outline: true, grp, y: 2.54 });
  c.fruitAt('Catch the rising curl', 280, 303, 5.3, curl, 1.15, 2.54);
  // The fast lane exits the jaws to the right of centre. Leave room
  // for the speed pad's outward drift. Ride the bank back towards the
  // overlook while the camera shows the line underneath.
  const flare = s => smooth((s - 269.5) / 11) * smooth((309 - s) / 17);
  const ledge = s => 7 + 4.2 * flare(s);
  const wind = (s, u) => -2 + 3.5 * smooth((s - 274) / 32) + 0.089 * Math.max(0, u - 5.6) ** 2 * flare(s);
  c.road('Wind from the other side', 269.5, 309, 14, { edge: s => [-7, ledge(s)], cols: 10, y: wind });
  c.paint(
    'Curl back in',
    range(269.5, 309, 1.2).map(s => [s, ledge(s) - 0.43]),
    0.39,
    C.gold,
    { y: wind, lift: 0.087 },
  );
  c.slab('The gorge overlook', 309, 320, 17, 1.5);
  c.check(316, 'Rainwash', 1.5);
  // The crossed ivory spars unlace a pair at a time. Their front edges
  // never dip into the shot from behind when the board reaches them.
  for (let i = 0; i < 6; i++) {
    const s = 174 + i * 13.6;
    const f = frame(c, s, 0, 0);
    const shell = new Body('Rib ' + (i + 1) + ' · socket');
    for (const side of [-1, 1]) {
      f.box(shell, side * 13, 2, 0, 6, 23, 4.25, i % 2 ? ink : plum, { taper: 0.65 });
      f.box(shell, side * 12, 7, 0, 5, 2, 6, cedar);
      const at = f.at(side * 11, 6, 0),
        key = new Body('Rib ' + (i + 1) + ' · lifted ivory');
      f.box(key, side * 10.2, 12, 0, 2.18, 13, 2.1, cream, { roll: side * 8, taper: 0.5 });
      f.box(key, side * 10.8, 7, 0, 2.81, 1.4, 2.85, clay);
      f.box(key, side * 9.4, 17.62, 0, 1.62, 1.21, 2.15, flax);
      piece(c, s, key, {
        cue: {
          ...trigger(c, s - 32),
          from: { pivot: at, axis: [Math.sin(rad(f.yaw)), 0, Math.cos(rad(f.yaw))], turn: side * 65 },
          seconds: 0.78,
          delay: 0.035 * i,
          ease: 'slide',
          dust: 0,
        },
      });
    }
    piece(c, s, shell);
  }
}
