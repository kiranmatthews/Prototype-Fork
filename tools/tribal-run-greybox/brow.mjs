// Tie the two horizons together. On the way out you see the undercarriage
// and the gilded profile of the high rail. On the way back you can look
// straight through the truss to the road where the run started.
import { Body, rad, range } from '../ripcord-river-greybox/kit.mjs';
import { banner, shell, pennants } from './festival.mjs';
import {
  frame,
  piece,
  trigger,
  beam,
  roundel,
  ink,
  plum,
  bark,
  cedar,
  clay,
  flax,
  cream,
  jade,
  enamel,
  sun,
} from './workshop.mjs';

function pier(c, b, s, u, top, r) {
  const f = frame(c, s, u, top),
    h = top + 10;
  f.box(b, 0, -h / 2, 0, r * 1.44, h, r * 1.62, enamel, { taper: 0.69 });
  for (const [drop, depth, scale, col] of [
    [5.6, 2, 0.67, jade],
    [3.9, 1.54, 0.8, ink],
    [3.15, 0.52, 0.85, flax],
    [1.6, 2.9, 0.82, cedar],
    [0.45, 1.02, 1, plum],
  ])
    f.box(b, 0, -drop, 0, r * scale * 2, depth, r * scale * 2, col);
}

function sky(c) {
  const b = new Body('Drum steps · outriggers');
  // Keep the spaces under the tongues open. Each jaw has a root
  // at its far end and a crossbar between the hinge feet.
  for (const [s, u, h] of [
    [2437, -2.1, 11], [2484, 1.18, 20.2], [2527, 0.5, 30.4], [2547, 0, 30.4], [2580, 0, 30.4],
  ]) {
    pier(c, b, s, u, h - 2.7, 4.2);
    const f = frame(c, s, u, h);
    for (const k of [-1, 1]) beam(b, f.at(0, -8), f.at(6 * k, -2.4), 1.19, 0.81, bark);
  }
  for (const [s, u, h] of [
    [2465, -2.35, 20.2], [2517, 2.35, 30.4],
  ]) {
    const f = frame(c, s, u, h);
    f.box(b, 0, -3.1, 0, 21.56, 1.65, 2.65, cedar);
    f.box(b, 0, -3.5, 0, 21.4, 0.31, 2.7, flax);
    for (const sign of [-1, 1]) beam(b, f.at(sign * 9.45, -9), f.at(sign * 3, -3.5), 1.26, 1.3, plum);
  }
  // A sparse, dark cantilever under the thin gold line. Its far
  // end stops over the drum. No second lip for the rider to aim at.
  const P = (s, h) => c.p(s, 0, h, 31.25);
  for (let i = 0; i < 5; i++) {
    const s = 2584 + 3 * i;
    beam(b, P(s, -0.83), P(s + 3, -0.83), 0.6, 0.45, plum);
    beam(b, P(s, -4.6 + 0.755 * i), P(s + 3, -4.6 + 0.755 * (i + 1)), 0.46, 0.59, cedar);
    beam(b, P(s, -4.6 + 0.755 * i), P(s, -0.75), 0.45, 0.36, cedar);
    b.box(P(s, -0.55), [0.49, 0.54, 0.49], c.yaw(s), flax);
  }
  piece(c, 2538, b);
}

function shoulder(c, line, rim) {
  const b = new Body('Canopy of the great fan');
  // The lower sill disappears behind the rotating ear. The upper sill
  // sits entirely above it. Leave room under the hanging keys at rest.
  pier(c, b, 2619, 0, 18.36, 5.6);
  const f = frame(c, 2619, 0, 0);
  f.box(b, 0, 18.39, 0, 19.48, 1.64, 6.67, enamel);
  f.box(b, 0, 18.07, 0, 19.79, 0.34, 6.81, flax);
  for (const sign of [-1, 1]) {
    beam(b, f.at(sign * 2, 10), f.at(sign * 8.72, 18.13), 1.6, 1.84, cedar);
    const p = (s, y) => c.p(s, line(s) + sign * 7.55, 0, y);
    const stops = range(2615, sign === 1 ? 2644 : 2633.5, 3);
    for (let j = 1; j < stops.length; j++) {
      const a = stops[j - 1],
        z = stops[j];
      beam(b, p(a, 18.86), p(z, 18.86), 2.1, 1.33, jade);
      beam(b, p(a, 18.17), p(z, 18.17), 2.22, 0.35, plum);
    }
    beam(b, p(2625, 18.4), c.p(2619, sign * 3, 0, 11), 1.2, 1.4, plum);
  }
  // Suspend the rail from the outside. Clear the full width of the
  // unfolding fan so either line stays legible from the spring.
  for (const [s, base] of [
    [2619, 18.7], [2638, 27.6], [2657, 29.9],
  ]) {
    const [x, h, z] = rim(s),
      top = h - 0.78;
    const f = frame(c, s, -9.42, base);
    const u = z - f.at()[2];
    f.box(b, 0, (top - base) / 2, 0, 1.3, top - base, 1.74, plum, { taper: 0.67 });
    f.box(b, 0, 0.53, 0, 1.81, 1.47, 2.16, jade);
    f.box(b, 0, top - 1.3 - base, 0, 1.54, 2.97, 2.01, cedar);
    f.box(b, 0, top - 0.5 - base, 0, 1.71, 0.4, 2.23, flax);
    const mid = [x, top, z];
    beam(b, f.at(0, top - base), mid, 0.56, 0.51, plum);
    beam(b, f.at(0, top - base - 4), f.at(-u * 0.68, top - base), 0.48, 0.47, bark);
    b.box(mid, [0.76, 0.96, 0.68], c.yaw(s), cedar);
    b.box([x, h - 0.46, z], [0.88, 0.22, 0.78], c.yaw(s), flax);
  }
  piece(c, 2630, b);
}

// A rising half sun behind the warp pad answers the one that woke up
// below. Its lower rim stays hidden by the far end of the bridge.
function sunrise(c, bank) {
  const b = new Body('Home · festival dais');
  for (const s of [2699, 2715]) pier(c, b, s, 0, 30.19, 5.45);
  for (const side of [-1, 1]) {
    for (const [s, h] of [
      [2707, 5.8], [2715, 11.2],
    ]) {
      const u = side * 9.56;
      const f = frame(c, s, u, 32);
      f.box(b, 0, -3.6, 0, 3.27, 4, 3.27, enamel);
      beam(b, f.at(0, -3), f.at(-6.4 * side, -5), 1.52, 1.76, cedar);
      shell(c, b, s, u, 33.62, 2.02, 6.57, h > 6 ? clay : jade);
      banner(c, b, s, u, 33.62, h, h > 6 ? jade : clay, side, h > 6 ? 3.2 : 2.16);
    }
    const line = range(2687, 2705, 1.25).map(s => [s, side * (6.3 - Math.max(0, s - 2695) * 0.19)]);
    c.paint('The last bend', line, 0.47, jade, { y: bank, lift: 0.074 });
  }
  pennants(b, c.p(2715, -9.56, 0, 44.8), c.p(2715, 9.56, 0, 44.8), 2.35, 16, 1);
  piece(c, 2705, b);
  const point = (a, r) => [2706 + r * Math.cos(a), r * Math.sin(a)];
  const rings = [],
    light = [],
    rays = [];
  for (let i = 0; i < 32; i++) {
    const a = (2 * Math.PI * i) / 32,
      d = Math.PI / 16;
    rings.push([point(a, 1.61), point(a, 2.78), point(a + d, 2.78), point(a + d, 1.61)]);
    light.push([point(a, 2.49), point(a, 2.74), point(a + d, 2.74), point(a + d, 2.49)]);
    if (i % 2 === 0) rays.push([point(a, 2.85), point(a + d, 4.15), point(a + 1.7 * d, 2.85)]);
  }
  c.decal('Home · halo', rings, jade, { y: bank });
  c.decal('Home · inlay', light, cream, { y: bank, lift: 0.057 });
  c.decal('Home · rays', rays, clay, { y: bank });
  const sunface = new Body('Sunrise');
  const f = frame(c, 2724, 0, 30.89);
  roundel(
    sunface,
    f,
    0,
    0,
    0,
    7.71,
    [
      [1, 0.75, ink],
      [0.939, 0.22, clay],
      [0.88, 0.28, flax],
      [0.82, 0.17, sun],
      [0.58, 0.03, cream],
    ],
    32,
  );
  for (let i = -6; i <= 6; i++) {
    const a = i * 13,
      t = rad(a),
      r = i % 2 === 0 ? 8.91 : 8.27;
    f.box(sunface, r * Math.sin(t), r * Math.cos(t), 0.3, 1.45, (r - 7) * 2 + 0.52, 0.75, i % 2 === 0 ? flax : clay, {
      roll: -a,
      taper: 0.54,
    });
  }
  piece(c, 2719, sunface, {
    cue: { ...trigger(c, 2674, { y: 35, h: 20, len: 7 }), from: { move: [0, -10.43, 0] }, seconds: 1.31, ease: 'slide' },
  });
}

export function brow(c, line, rim, bank) {
  sky(c);
  shoulder(c, line, rim);
  sunrise(c, bank);
}
