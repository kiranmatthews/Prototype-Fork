// The keyboard across the cut and the fan on the crown use the same
// hinge. One folds down in front of the board, one catches it from below.
import { Body } from '../ripcord-river-greybox/kit.mjs';
import { C } from './course.mjs';
import { ink, plum, cedar, clay, flax, sun, jade, enamel, trigger, frame, roundel, beam, piece } from './workshop.mjs';

function key(c, a, b, h, line, w, j, fan) {
  const sign = j % 2 ? -1 : 1;
  const s = (a + b) / 2,
    u = line(s);
  const pivot = c.p(s, u + (sign * w) / 2, 0, h);
  const first = c.p(a, line(a) + (sign * w) / 2),
    last = c.p(b, line(b) + (sign * w) / 2);
  const dx = last[0] - first[0],
    dz = last[2] - first[2],
    norm = Math.hypot(dx, dz);
  const axis = [dx / norm, 0, dz / norm].map(k => Math.round(k * 1e4) / 1e4);
  const cue = {
    ...trigger(c, s - (fan ? 36 : 29), { w: 30, h: 32, len: 7 }),
    seconds: 0.69,
    ease: 'slide',
    dust: 2,
    from: { axis, pivot, turn: sign * (fan ? -65 : 82) },
  };
  // Adjacent keys share corners in world space. A rectangle leaves an
  // exposed corner on the inside and a crack on the outside of the bend.
  const [l, r] = [-w / 2, w / 2];
  const foot = c.foot([
    [a, line(a) + l],
    [a, line(a) + r],
    [b, line(b) + r],
    [b, line(b) + l],
  ]);
  const plate = new Body((fan ? 'Fan ' : 'Key ') + (j + 1)).prism(foot, h - 1.64, h, j % 2 ? C.ice : C.stone, {
    capBottom: true,
  });
  piece(c, s, plate, { solid: true, edges: true, cue });
  const tab = new Body('Hinged tab');
  const f = frame(c, s, u, h);
  f.box(tab, 0, -1.82, 0, w * 0.94, 0.43, 2.65, plum);
  f.box(tab, sign * (w / 2 + 0.8), -1.12, 0, 2.8, 2.1, 2.87, cedar);
  f.box(tab, sign * (w / 2 + 1.76), -0.37, 0, 0.69, 2.8, 2.2, flax);
  f.box(tab, sign * (w / 2 - 0.41), -0.62, 0, 1.01, 1.39, 3.3, ink);
  f.box(tab, sign * (w / 2 - 0.41), -0.42, 0, 0.82, 1.07, 1.76, sun);
  for (const k of [-1, 1]) f.box(tab, -sign * (w / 2 - 1.16), -0.32, k * 0.75, 1.39, 0.75, 0.53, C.gold);
  piece(c, s, tab, { cue: { ...cue, dust: 0 }, castShadow: false });
}

export function instrument(c, line) {
  const b = new Body('Sounding bridge · frame');
  for (const k of [-1, 1]) {
    const at = (s, y) => c.p(s, line(s) + k * 7.76, y, -6);
    for (let a = 2086; a < 2134; a += 3) {
      beam(b, at(a, -2.43), at(a + 3, -2.43), 1.53, 1.33, plum);
      beam(b, at(a, -3), at(a + 3, -3), 1.69, 0.26, flax);
    }
  }
  for (let j = 0; j < 8; ++j) {
    const a = 2086 + 6 * j,
      s = a + 3,
      sign = j % 2 ? -1 : 1;
    key(c, a, a + 6, -6, line, 13, j, false);
    const f = frame(c, s, line(s) + sign * 7.87, -6);
    f.box(b, 0, -7, 0, 2.76, 10, 3.4, enamel, { taper: 0.74 });
    f.box(b, 0, -4.33, 0, 3.05, 1.67, 3.8, jade);
    f.box(b, 0, -4.74, 0, 3.14, 0.33, 3.93, flax);
    f.box(b, sign * 1.55, -1.8, 0, 1.24, 5.1, 2.71, cedar);
    f.box(b, sign * 1.55, 0.65, 0, 1.6, 0.62, 3.29, ink);
    roundel(b, f, sign * 1.5, -0.1, -1.6, 1.35, [
      [1, 0.21, plum],
      [0.72, 0.17, flax],
      [0.37, 0.37, clay],
    ]);
  }
  piece(c, 2089, b);
}

export function fan(c, line) {
  const b = new Body('The great fan · braces');
  for (let j = 0; j < 6; ++j) {
    const a = 2614 + 6.5 * j,
      s = a + 3.25,
      sign = j % 2 ? -1 : 1;
    key(c, a, a + 6.5, 32, line, 13, j, true);
    const f = frame(c, s, line(s) + sign * 7.55, 32);
    f.box(b, 0, -3.2, 0, 1.82, 3.8, 3.7, enamel);
    f.box(b, 0, -1.7, 0, 1.81, 0.61, 4, flax);
    f.box(b, 0, -4.8, 0, 2.22, 0.7, 4.8, cedar);
    // The last hinges are already seated in the stone above the ear.
    if (j >= 3) continue;
    f.box(b, 0, -9, 0, 1.21, 8, 1.88, plum);
    beam(b, f.at(0, -4.3), f.at(-sign * 6.3, -12), 0.88, 0.89, cedar);
  }
  piece(c, 2630, b);
}
