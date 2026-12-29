import { guideWidth, release, scoop, overlook } from './organ.mjs';
import { Body, range } from '../ripcord-river-greybox/kit.mjs';
import { prop, islet, banner } from './festival.mjs';
import { trigger, frame, piece, beam, roundel, plum, ink, bark, cedar, clay, flax, cream, jade, enamel } from './workshop.mjs';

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
    [853, -31, -23, 14, 15, 'palm', 8],
    [877, -24, -23, 12, 13, 'leaves', -18],
    [903, -35, -16, 18, 19, 'house', 11],
    [924, -46, -24, 21, 21, 'tree', -9],
    [943, -28, -19, 16, 15, 'leaves', 16],
    [962, -45, -15, 23, 23, 'tree', 4],
    [1013, -45, -21, 17, 16, 'palm', 19],
    [1025, -26, -23, 12, 14, 'leaves', 9],
    [1061, -47, -20, 21, 24, 'tree', 23],
    [1097, -29, -20, 19, 16, 'leaves', 6],
    [1139, -41, -18, 17, 21, 'tree', -12],
    [1186, -27, -24, 14, 16, 'leaves', 18],
    [1224, -22, -24, 12, 14, 'leaves', -13],
  ])
    islet(c, s, u, -31, y, w, d, what, turn);
  const b = new Body('Workshop · flags at the ends of the keys');
  for (const [s, side] of [
    // Keep the inside of the final bend open across the lens.
    [751, -1], [776, 1], [786, 1], [816, -1], [831, -1],
  ]) {
    const u = (s === 831 ? 12.2 : s === 776 ? 9.4 : 8.41) * side;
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
    [837, 891, release],
    [903, 922, scoop],
    [922, 936, () => -16],
    [1147, 1211, overlook],
  ];
  for (const [a, b, h] of cuts) {
    for (const side of [-1, 1]) {
      const inset = a === 837 ? 0.12 : 0;
      const p = offset => range(a, b, 1).map(s => [s, side * (guideWidth(s) + offset - inset)]);
      c.paint('Into the organ loft', p(0), 0.28, cedar, { y: h, lift: 0.06 });
      c.paint('Into the organ loft', p(0.15), 0.18, cream, { y: h, lift: 0.072 });
    }
  }
  const b = new Body('Ivory arrows · the new direction');
  for (const s of [925, 929, 933, 1122, 1126, 1130]) {
    // The paired arrowheads point the same way on the top and on the fascia.
    const h = s < 940 ? -16 : -13,
      f = frame(c, s, 3.62, h, 0);
    f.box(b, 0, -1.09, 0, 3.08, 1.45, 0.19, enamel);
    chevron(b, f, 0, -1.09, -0.206, 0.59);
  }
  piece(c, 930, b, { castShadow: false });
}

// Behind the rider the brass plungers descend in trios. Gaps between
// them open onto the water, and the two falls stay visible between beats.
function pipes(c) {
  const b = new Body('Resonators · ranks of pipes');
  const stone = '#2b6269';
  for (const [s, h, k, n] of [
    [945, 13, 1, 4], [979, 9, -1, 2], [1022, 8, -1, 3], [1064, 14, 1, 3], [1096, 15, -1, 3], [1136, 13, 1, 5],
  ]) {
    const y = s < 1056 ? -16 : -13;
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
  piece(c, 1031, b, { castShadow: false });
  // Vines and thatch belong at the very back of the stage. Keep the
  // near edge of the side-scroll deck completely open to the lens.
  const arch = new Body('Resonators · back wall');
  for (const [s, y] of [
    [954, -6], [990, -7], [1041, -8], [1088, -4], [1129, -5],
  ]) {
    const f = frame(c, s, -33.5, y + 10.35, 0);
    f.box(arch, 0, 0, 0, 14.6, 2.37, 5.25, enamel);
    f.box(arch, 0, 1.22, 0, 16.3, 0.93, 6.48, jade);
    for (const k of [-1, 1]) f.box(arch, k * 5.88, -19, 0, 1.7, 38, 2.8, bark);
    prop(c, s, -32, y, 'junglevine', [11.76, 11.54, 3.06], '#468860', 'Falling vines', 90);
  }
  piece(c, 1022, arch, { castShadow: false });
}

// The double brackets are visible end-on from the keys and the loop.
// Leave open water between them so the arcs read in silhouette.
function trestles(c) {
  for (const [stations, h] of [
    [[857, 882], release],
    [[1155, 1179, 1204], overlook],
  ]) {
    const b = new Body('Drum gallery · forked piers');
    for (const s of stations) {
      const y = h(s), f = frame(c, s, 0, y);
      const height = y + 32;
      f.box(b, 0, -height / 2, 0, 3.8, height - 1.5, 3.74, enamel, { taper: 0.82 });
      f.box(b, 0, -5.95, 0, 4.25, 1.24, 4.2, plum);
      f.box(b, 0, -6.5, 0, 4.34, 0.31, 4.37, cedar);
      for (const k of [-1, 1]) {
        beam(b, f.at(0, -5.72, k), c.p(s + k * 7.4, 0, -2.62, h(s + k * 7.4)), 2.44, 1.26, jade);
      }
      f.box(b, 0, -3.3, 0, 6.9, 1.7, 2.9, plum, { taper: 1.14 });
      f.box(b, 0, -3.35, 0, 7.61, 0.41, 3.1, clay);
    }
    piece(c, stations[0], b, { castShadow: false });
  }
}

function housing(c) {
  const b = new Body('Bridge of cups · front aprons');
  for (const [s, length, y] of [
    [938.5, 33, -16], [987, 20, -16], [1104.5, 59, -13],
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
  for (const s of [966, 1008]) {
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
  piece(c, 1006, b, { castShadow: false });
}

// Seen from the landing, the pointer rises on the outside of
// the curve. Keep it out beyond the rider's line through the turn.
function pointer(c) {
  const s = 857,
    f = frame(c, s, -11.8, -13.88, 0);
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
    cue: { ...trigger(c, 826), from: { move: [0, -5.3, 0] }, seconds: 0.55, ease: 'slide' },
  });
  // On the way out, read the very same pair flat on the landing.
  const y = overlook;
  for (const s of [1187, 1190.4, 1207, 1210.4]) {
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
  trestles(c);
}
