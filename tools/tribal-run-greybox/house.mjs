import { guideWidth, release, scoop, overlook } from './organ.mjs';
import { Body, range } from '../ripcord-river-greybox/kit.mjs';
import { prop, islet, banner } from './festival.mjs';
import { trigger, frame, piece, roundel, plum, ink, bark, cedar, clay, flax, cream, jade, enamel } from './workshop.mjs';

// From the turn the hammers are seen end-on. Only after the last
// spring do the rows of pipes separate into a working instrument.
function keys(c) {
  for (const [s, u, y, w, d, what, turn] of [
    [742, 17, -23, 13, 13, 'leaves', 31],
    [758, -22, -15, 15, 20, 'tree', 8],
    [769, 27, -19, 22, 20, 'house', -8],
    [782, -17, -24, 12, 16, 'leaves', -21],
    [802, -27, -13, 19, 22, 'house', 18],
    [815, 17, -25, 14, 14, 'palm', -9],
    [831, -21, -18, 16, 14, 'palm', 12],
    [858, -30, -12, 18, 19, 'house', 11],
    [884, -46, -24, 21, 21, 'tree', -9],
    [903, -28, -19, 16, 15, 'leaves', 16],
    [922, -45, -15, 23, 23, 'tree', 4],
    [973, -45, -21, 17, 16, 'palm', 19],
    [985, -26, -23, 12, 14, 'leaves', 9],
    [1021, -47, -20, 21, 24, 'tree', 23],
    [1057, -29, -20, 19, 16, 'leaves', 6],
    [1099, -41, -18, 17, 21, 'tree', -12],
    [1119, -29, -16, 16, 16, 'house', 18],
  ])
    islet(c, s, u, -31, y, w, d, what, turn);
  const b = new Body('Workshop · flags at the ends of the keys');
  for (const [s, side] of [
    // The last pair is on the far bank. The camera crosses the near
    // one at head height as the last lever comes level with the pad.
    [751, -1], [776, 1], [786, 1], [816, -1], [831, -1], [843, -1],
  ]) {
    const u = (s === 776 || s === 831 ? 9.4 : 8.41) * side;
    const f = frame(c, s, u);
    f.box(b, 0, -6.75, 0, 2.22, 14.5, 2.18, plum, { taper: 0.75 });
    f.box(b, 0, 0.02, 0, 2.27, 1.03, 2.4, clay);
    f.box(b, 0, 0.52, 0, 2.42, 0.25, 2.62, flax);
    banner(c, b, s, u, c.y(s), s === 786 || s === 831 ? 7 : 5, side === 1 || s === 831 ? jade : clay);
  }
  piece(c, 790, b);
}

// A single cutout keeps the point clean when the camera passes close
// to the fascia. The ivory front is backed by a darker bevel.
function chevron(b, f, x, y, d, r) {
  const corners = [
    [-0.82, 1], [0.12, 0], [-0.82, -1], [-0.21, -1], [0.78, 0], [-0.21, 1],
  ];
  const face = (a, scale) => corners.map(([u, v]) => f.at(x + u * r * scale, y + v * r * scale, d + a * r));
  const front = face(0, 1),
    back = face(0.24, 1.12);
  b.add(front, [0, 1, 4, 0, 4, 5, 1, 2, 3, 1, 3, 4], cream);
  for (let i = 0; i < 6; i++) {
    const j = (i + 1) % 6;
    b.quad(front[i], back[i], back[j], front[j], flax);
  }
}

// Inlaid ribs are wider at the bottom of the scoop. They narrow around
// the rider, then open again as depth control returns after the loop.
function cues(c) {
  const cuts = [
    [837, 851, release],
    [863, 882, scoop],
    [882, 896, () => -16],
    [1107, 1120, overlook],
    [1120, 1127, () => -13],
  ];
  for (const [a, b, h] of cuts) {
    // The chevrons are straight but the runway is still turning.
    // Inlay a narrow pair against the rim on either side of the pad.
    const rim = h === release;
    const u = s => (rim ? 5.79 : s < 900 ? 0.32 + guideWidth(s) : 1.07 + Math.max(0, s - 1124) * 0.31);
    for (const side of [-1, 1]) {
      const p = offset => range(a, b, 1.1).map(s => [s, side * (u(s) + offset)]);
      c.paint('Into the organ loft', p(0), rim ? 0.16 : 0.19, cedar, { y: h, lift: 0.046 });
      c.paint('Into the organ loft', p(rim ? 0.12 : 0.15), rim ? 0.09 : 0.11, cream, { y: h, lift: 0.053 });
    }
  }
  const b = new Body('Ivory arrows · the new direction');
  for (const s of [885, 889, 893, 1082, 1086, 1090]) {
    // The paired arrowheads point the same way on the top and on the fascia.
    const h = s < 900 ? -16 : -13,
      f = frame(c, s, 3.62, h, 0);
    f.box(b, 0, -1.09, 0, 3.08, 1.45, 0.19, enamel);
    chevron(b, f, 0, -1.09, -0.206, 0.59);
  }
  piece(c, 890, b, { castShadow: false });
}

// Behind the rider the brass plungers descend in trios. Gaps between
// them open onto the water, and the two falls stay visible between beats.
function pipes(c) {
  const b = new Body('Resonators · ranks of pipes');
  const stone = '#2b6269';
  for (const [s, h, k, n] of [
    [905, 13, 1, 4], [939, 9, -1, 2], [982, 8, -1, 3], [1024, 14, 1, 3], [1056, 15, -1, 3], [1096, 13, 1, 5],
  ]) {
    const y = s < 1016 ? -16 : -13;
    for (let j = 0; j < n; j++) {
      const u = h - 2.9 * j;
      const f = frame(c, s + k * j * 3.35, -19.72 - (j % 2) * 1.02, y, 0);
      const length = y + 32 + u;
      f.box(b, 0, u - length * 0.5, 0, 2.86, length, 3.4, stone);
      f.box(b, -0.71, u - length * 0.52, 0, 1.17, length * 0.91, 3.56, '#377269');
      f.box(b, 0, u - 0.72, 0, 3.26, 1.44, 4.01, plum);
      f.box(b, 0, u - 0.21, 0, 3.39, 0.35, 4.18, '#ae8660');
      f.box(b, 0, u - 3.57, -1.86, 1.65, 3.17, 0.24, enamel);
      f.box(b, 0, -6.49, 0, 3.08, 1.15, 3.84, plum);
    }
  }
  piece(c, 991, b, { castShadow: false });
  // Vines and thatch belong at the very back of the stage. Keep the
  // near edge of the side-scroll deck completely open to the lens.
  const arch = new Body('Resonators · back wall');
  for (const [s, y] of [
    [914, -6], [950, -7], [1001, -8], [1048, -4], [1089, -5],
  ]) {
    const f = frame(c, s, -33.5, y + 10.35, 0);
    f.box(arch, 0, 0, 0, 14.6, 2.37, 5.25, enamel);
    f.box(arch, 0, 1.22, 0, 16.3, 0.93, 6.48, jade);
    for (const k of [-1, 1]) f.box(arch, k * 5.88, -19, 0, 1.7, 38, 2.8, bark);
    prop(c, s, -32, y, 'junglevine', [11.76, 11.54, 3.06], '#468860', 'Falling vines', 90);
  }
  piece(c, 982, arch, { castShadow: false });
}

function housing(c) {
  const b = new Body('Bridge of cups · front aprons');
  for (const [s, length, y] of [
    [898.5, 33, -16], [947, 20, -16], [1064.5, 59, -13],
  ]) {
    const f = frame(c, s, 2.18, y, 0);
    f.box(b, 0, -2.88, 0, length, 1.6, 2.69, enamel);
    f.box(b, 0, -2.31, 0, length, 0.32, 2.91, clay);
    f.box(b, 0, -3.48, 0, length, 0.23, 3.04, flax);
    const count = Math.round(length / 6),
      d = length / count;
    for (let i = 0; i < count; i++) {
      const v = -length / 2 + (i + 0.5) * d;
      f.box(b, v, -3.11, -0.43, 0.83, 2.21, 2.56, plum);
      f.box(b, v, -3.1, -1.77, 0.62, 0.63, 0.29, clay, { roll: 45 });
    }
  }
  for (const s of [926, 968]) {
    const f = frame(c, s, 0, -16, 0);
    f.box(b, 0, -8.36, 0, 18, 4.81, 6.3, plum, { taper: 1.23 });
    for (const sign of [-1, 1]) {
      const v = sign * 8.18;
      f.box(b, v, -8.36, 0, 2.58, 16, 6.94, enamel);
      f.box(b, v, -4, 0, 3.02, 0.56, 7.15, cedar);
      f.box(b, v, -5.24, 0, 2.83, 0.32, 7.07, flax);
      roundel(
        b,
        f,
        v,
        -2.41,
        -3.51,
        1.18,
        [
          [1, 0.28, ink],
          [0.78, 0.15, clay],
          [0.39, 0.17, flax],
        ],
        12,
      );
    }
  }
  piece(c, 966, b, { castShadow: false });
}

// The arrow is edge-on when the board is still coming down the last key.
// It rises out of its sleeve as the camera comes round to see its face.
function pointer(c) {
  const s = 874,
    f = frame(c, s, -10.65, -13.33, 0);
  const b = new Body('Bellows · socket');
  f.box(b, 0, -13.6, 0, 2.63, 14.4, 2.56, enamel);
  f.box(b, 0, -7.04, 0, 3.13, 1.05, 2.91, plum);
  f.box(b, 0, -6.57, 0, 3.36, 0.42, 3.2, flax);
  piece(c, s, b);
  const a = new Body('Bellows · pointer');
  f.box(a, 0, -5.22, 0, 1.22, 8.6, 1.27, cedar);
  f.box(a, 0, -3.3, 0, 1.51, 0.75, 1.6, clay);
  f.box(a, 0, -3.45, 0, 1.61, 0.27, 1.67, flax);
  roundel(a, f, 0, 0, 0, 2.64, [
    [1, 0.62, ink],
    [0.91, 0.23, flax],
    [0.828, 0.21, enamel],
  ]);
  for (const x of [-0.76, 0.82]) chevron(a, f, x, 0, -1.29, 1.12);
  piece(c, s, a, {
    castShadow: false,
    cue: { ...trigger(c, 851.5), from: { move: [0, -5.3, 0] }, seconds: 0.55, ease: 'slide' },
  });
  // On the way out, read the very same pair flat on the landing.
  const y = s => {
    const t = Math.min(1, (s - 1107) / 13);
    return -15.26 + 2.26 * t * t * (3 - 2 * t);
  };
  for (const s of [1121, 1124.4]) {
    const d = s - 1.66;
    c.decal(
      'Back behind the board',
      [-1, 1].map(k => [
        [s, 0],
        [d, 1.91 * k],
        [d - 0.8, 1.91 * k],
        [s - 0.8, 0],
      ]),
      jade,
      { y, lift: 0.065 },
    );
  }
}

export function theatre(c) {
  pointer(c);
  keys(c);
  cues(c);
  pipes(c);
  housing(c);
}
