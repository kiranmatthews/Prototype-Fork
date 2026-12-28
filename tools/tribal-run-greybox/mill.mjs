// A central drum is seen from every face during the descent. Its winding
// case stays put. The paddles turn against the direction of the rider.
import { Body, n2, rad } from '../ripcord-river-greybox/kit.mjs';
import { C } from './course.mjs';
import {
  beam,
  frame,
  piece,
  roundel,
  trigger,
  ink,
  plum,
  bark,
  cedar,
  clay,
  flax,
  jade,
  enamel,
  sun,
  cream,
} from './workshop.mjs';

export function mill(c) {
  const [x, , z] = c.p(423, 33.28);
  const p = (r, a, y) => [x + r * Math.sin(rad(a)), y, z + r * Math.cos(rad(a))];
  const shell = new Body('Rain engine · still house');
  const axle = new Body('Rain engine · crown of paddles');
  const ring = (y, r, r1, h, col, sides = 24) => shell.drum([x, y, z], r, r1, h, sides, col);
  ring(-34, 19, 14, 16, enamel);
  ring(-19, 14, 16, 2, jade);
  ring(-17, 15.8, 15.8, 2, plum);
  ring(-15, 16.1, 16.1, 0.72, flax);
  ring(-14.28, 13.8, 11.1, 27, enamel);
  ring(12.72, 11, 15.5, 1.9, jade);
  ring(14.62, 16, 16, 1.15, plum);
  ring(15.77, 16, 15, 0.64, sun);
  ring(16.41, 14.7, 14.7, 1.62, C.river);
  ring(17.88, 13, 10.9, 2, jade);
  ring(19.88, 10, 7, 10, cedar, 12);
  ring(29.88, 8.4, 5.8, 4, plum, 12);
  ring(33.88, 5.8, 1, 3, sun, 12);
  for (let i = 0; i < 12; ++i) {
    const a = i * 30,
      b = a + 15;
    beam(shell, p(14.9, a, -14.3), p(14.9, a, 14.8), 1.92, 1.9, bark);
    for (const y of [-12.7, 10.1, 12.5]) shell.box(p(15, a, y), [2.46, 1.1, 2.67], a, y === 10.1 ? flax : clay);
    for (const side of [-1, 1]) {
      beam(shell, p(15, a, 7), p(15.1, a + side * 11, 13.6), 0.9, 0.83, cedar);
      beam(shell, p(15, a, -9), p(15.1, a + side * 11, -14), 1.15, 1.07, clay);
    }
    if (i % 2) {
      shell.box(p(16, b, 15.54), [6.2, 1.5, 6.5], b, plum);
      shell.box(p(16, b, 16.9), [5.4, 1.84, 6.3], b, C.river);
      shell.box(p(18.85, b, 16.78), [5.7, 2.3, 1.6], b, C.ice, { tilt: 14 });
      for (const [u, w, h, d, col] of [
        [0, 5.5, 47, 0, C.river],
        [-7, 1.18, 38, 0.12, C.ice],
        [3, 1.58, 46, 0.22, '#4bb6c3'],
        [6, 0.36, 27, 0.24, '#b9f5e0'],
      ]) {
        shell.box(p(19.28 + d, b + u, 17.3 - h / 2), [w, h, 0.82], b, col, { tilt: -1.45 });
      }
      for (const k of [-1, 0, 1])
        shell.drum(p(19.2 + (k ? 0 : 0.9), b + k * 8, -31.3), 3.16, 1.23, 2.8 - Math.abs(k), 8, '#a5e6d6');
    } else {
      for (const k of [-1, 1]) beam(shell, p(16, b + k * 9, 7), p(16, b - k * 9, -9.3), 1.25, 0.74, cedar);
      shell.box(p(16, b, -1.35), [4.28, 4.28, 0.87], b, plum, { roll: 45 });
      shell.box(p(16.6, b, -1.35), [2.62, 2.62, 0.62], b, sun, { roll: 45 });
    }
    const tip = p(15.8, a, 21.3);
    beam(axle, p(7, a, 24), tip, 0.96, 0.94, bark);
    axle.box(tip, [4.88, 6.8, 1.26], a, i % 3 ? jade : C.red, { taper: 1.29, tilt: 14 });
    axle.box(p(15.21, a, 24.27), [6.65, 0.66, 1.58], a, flax, { tilt: 14 });
  }
  axle.drum([x, 22.8, z], 11, 11, 1.9, 24, plum);
  piece(c, 423, shell, { castShadow: false });
  piece(c, 423, axle, { origin: [x, 22.8, z], turning: { axis: [0, 1, 0], speed: 14 } });
}

// A mallet drops into each missing piece of bank. The anvil beneath
// is solid and always visible. The ends never sweep into the racing line.
export function strike(c, s, sign) {
  const f = frame(c, s, sign * 5.8);
  const b = new Body('Rain engine · stone tooth');
  f.box(b, 0, -6, 0, 6.3, 19, 5.15, plum, { taper: 0.92 });
  for (const [h, w, d, col] of [
    [0.22, 6.51, 0.78, cedar],
    [1.83, 6.8, 1.62, clay],
    [2.83, 6.92, 0.41, flax],
    [3.4, 7, 0.69, ink],
  ])
    f.box(b, 0, h, 0, w, d, 5.69, col);
  for (const k of [-1, 0, 1]) f.box(b, k * 1.94, 1.81, -2.89, 1.06, 1.06, 0.23, k ? cream : ink, { roll: 45 });
  const head = new Body('Rain engine · ' + (sign > 0 ? 'inside stroke' : 'outside stroke'));
  f.box(head, 0, 4.85, 0, 5.5, 2.3, 5, jade, { taper: 0.71 });
  f.box(head, 0, 6.3, 0, 3.44, 1.45, 4, enamel);
  roundel(head, f, 0, 5.36, -2.45, 1.8, [
    [1, 0.25, plum],
    [0.79, 0.31, flax],
    [0.57, 0.33, sign > 0 ? jade : C.red],
  ]);
  const pivot = f.at(sign * 10, 6.91, 0);
  beam(head, f.at(0, 5.47), pivot, 1.29, 1.53, bark);
  f.box(b, sign * 10, -5, 0, 2.27, 25.4, 4.67, bark);
  roundel(b, f, sign * 10, 6.91, -2.28, 1.79, [
    [1, 0.34, plum],
    [0.74, 0.38, clay],
    [0.41, 0.56, flax],
  ]);
  const axis = [Math.sin(rad(f.yaw)), 0, Math.cos(rad(f.yaw))].map(n2);
  piece(c, s, b);
  piece(c, s, head, {
    cue: { ...trigger(c, s - 24), from: { axis, pivot, turn: -sign * 44 }, seconds: 0.51, ease: 'slide', dust: 2 },
  });
}
