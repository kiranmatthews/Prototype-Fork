import { Body, smooth } from '../ripcord-river-greybox/kit.mjs';
import { banner, islet, prop, spray } from './festival.mjs';
import { landing } from './shore.mjs';
import { bridge, frame, beam, piece, roundel, ink, plum, clay, bark, cedar, jade, enamel, cream, flax } from './workshop.mjs';

const fern = '#609846',
  deep = '#246956',
  green = '#529548',
  lime = '#8db149';

function reach(c) {
  // A bare channel down the middle and the darker fern bank on the
  // outside. Hold back the tallest trees until the fork comes into view.
  for (const [s, u, h, w, d, kind, angle] of [
    [1132, 25, -18, 16, 19, 'palm', 13],
    [1148, -27, -10, 22, 18, 'house', 24],
    [1161, 34, -10, 24, 18, 'tree', 12],
    [1179, -20, -15, 14, 16, 'leaves', 7],
    [1194, 21, -21, 14, 14, 'palm', -4],
    [1208, -31, -10, 21, 20, 'house', 24],
    [1222, -21, -17, 15, 13, 'leaves', 12],
    [1237, 29, -10, 24, 20, 'tree', 4],
    [1258, -19, -16, 14, 13, 'palm', -27],
    [1285, -29, -16, 21, 23, 'leaves', 32],
    [1302, 29, -10, 22, 26, 'tree', 4],
    [1322, 24, -13, 17, 18, 'leaves', 14],
    [1339, -23, -22, 20, 16, 'palm', 22],
    [1353, 27, -10, 22, 21, 'house', 19],
    [1368, -32, -11, 17, 22, 'tree', -18],
    [1387, 22, -15, 17, 24, 'palm', -13],
    [1403, -19, -20, 14, 16, 'leaves', 8],
    [1417, 31, -11, 24, 24, 'tree', 19],
  ])
    islet(c, s, u, -31, h, w, d, kind, angle);
  for (const s of [1160, 1224]) {
    const b = new Body('Foundry · anvil and slots');
    const cross = frame(c, s, 0, -13);
    const side = s === 1160 ? -1 : 1, nearPost = 15.9, farPost = 9.7;
    for (const k of [-1, 1]) {
      // Step down the near pier on each diagonal. Keep the camera free
      // to follow a fall onto either side of the green deck.
      const near = k === side;
      const f = frame(c, s, 0, near ? -17.4 : -11.5);
      const u = k * (near ? nearPost : farPost);
      f.box(b, u, -6.7, 0, 3.2, 23, 4.2, plum, { taper: 0.76 });
      f.box(b, u, 1.24, 0, 3.4, 4, 4.44, jade);
      f.box(b, u, -1, 0, 3.78, 0.76, 4.93, ink);
      f.box(b, u, 4.38, 0, 3.86, 2.26, 4.71, cedar, { taper: 1.34 });
      f.box(b, u, 5.58, 0, 5.3, 0.42, 5, flax);
      roundel(b, f, u, 1, -2.23, 1.47, [
        [1, 0.35, ink],
        [0.73, 0.24, clay],
        [0.43, 0.28, cream],
      ]);
      beam(b, cross.at(u, -10, 0), cross.at(0, -8, 0), 1.04, 2.2, cedar);
      // The bars on the approach beam are behind the actual takeoff.
      // A glance down also shows a way through below the obstruction.
      for (let i = 0; i < 3; i++) {
        const q = frame(c, s - 10.7 - i * 1.64, k * 5.67, -13);
        q.box(b, 0, 0.017, 0, 2.1, 0.052, 0.77 - i * 0.15, '#ed5233');
      }
    }
    cross.box(b, side * (nearPost - farPost) / 2, -9, 0, nearPost + farPost, 1.1, 4.96, enamel);
    piece(c, s, b);
  }
  const b = new Body('Shell · inside supports');
  for (const [s, u, h] of [
    [1305, 0, -16], [1340, -6, -21.5], [1354, 7, -17.6], [1383, 0, -20],
  ]) {
    const f = frame(c, s, u, h);
    f.box(b, 0, -8, 0, 5.26, 16, 4.4, enamel, { taper: 0.78 });
    f.box(b, 0, -2.1, 0, 6.3, 1.64, 5.12, cedar);
    f.box(b, 0, -1.29, 0, 7.07, 0.44, 5.47, flax);
    for (const k of [-1, 1]) beam(b, f.at(0, -5.1), f.at(k * 3.31, -0.26), 1.72, 2.46, plum);
  }
  for (const [s, u, y, side] of [
    [1312, -9, -14, -1], [1316, 10, -13, 1], [1341, -11, -17, -1], [1371, 12.61, -16, 1],
  ]) {
    const f = frame(c, s, u, y);
    f.box(b, 0, -7.54, 0, 1.91, 16.12, 2.22, plum);
    banner(c, b, s, u, y, 6.4, side > 0 ? clay : jade, side);
  }
  piece(c, 1342, b);
}

// The fork lives in one great tree. Subsequent boughs reach alternately
// across the road. Clear air opens up again at the pop on the high vine.
function grove(c) {
  for (const [s, u, top, w, d, kind, t] of [
    [1437, -28, -14, 23, 21, 'tree', -12],
    [1443, 20, -19, 18, 17, 'house', 11],
    [1462, 33, -11, 26, 22, 'tree', 13],
    [1474, -23, -17, 18, 15, 'leaves', -21],
    [1497, 21, -19, 16, 13, 'leaves', 18],
    [1506, -33, -10, 25, 21, 'tree', -24],
    [1521, 25, -13, 20, 23, 'house', 8],
    [1536, -21, -13, 16, 19, 'leaves', 9],
    [1552, 27, -17, 22, 21, 'tree', 15],
    [1567, -28, -9, 22, 23, 'tree', -16],
    [1581, 18, -11, 13, 17, 'leaves', 14],
    [1598, 28, -12, 25, 19, 'tree', 19],
    [1599, -25, -8, 19, 18, 'house', -24],
    [1624, 21, -10, 16, 21, 'leaves', 19],
    [1639, -28, -8, 23, 24, 'tree', 6],
    [1656, 24, -6, 18, 17, 'house', -10],
    [1677, -21, -7, 16, 19, 'palm', 28],
  ])
    islet(c, s, u, -31, top, w, d, kind, t);
  const b = new Body('Great tree · buttress roots');
  const f = frame(c, 1452);
  f.box(b, 0, 4.6, 0, 4.47, 18.63, 6.1, bark, { taper: 0.74 });
  for (const k of [-1, 1]) {
    beam(b, f.at(0, 9.2, 0), f.at(k * 8.48, 16.21, 1.36), 2.3, 2.89, cedar);
    beam(b, f.at(0, -4, 0), f.at(k * 5, -3.41, 0), 3.76, 3.12, bark);
    f.box(b, k * 1.46, 1.31, -3, 0.79, 5.5, 1.16, plum, { taper: 0.42, roll: k * 5 });
    prop(c, 1452, k * 9, -2, 'trialsv2crowna', [25, 11, 19], k > 0 ? green : fern, 'Branch over the fork', k * 31);
  }
  f.box(b, 0, 8.24, 0, 4.2, 1.12, 6, plum);
  f.box(b, 0, 8.81, 0, 4.25, 0.37, 6.05, flax);
  f.box(b, 0, -9, 0, 4.34, 13, 5.21, bark);
  for (const s of [1554, 1613]) {
    const f = frame(c, s);
    f.box(b, 0, -10.12, 0, 5.97, 18, 8.7, bark);
    f.box(b, 0, -4.84, 0, 6.5, 1.29, 9.2, plum);
    for (const k of [-1, 1]) {
      prop(
        c,
        s,
        k * 10,
        c.y(s) + 16.7,
        'trialsv2crowna',
        [24.7, 10, 20],
        k > 0 ? green : fern,
        'Shade over the bank',
        k * 19,
      );
      prop(c, s, k * 11, c.y(s) + 12.24, 'junglevine', [5.8, 7.63, 2.33], deep, 'Curtain of leaves', k * 42);
      beam(b, f.at(0, -9, 0), f.at(k * 8.74, -4.2, 0), 2.24, 1.73, cedar);
      beam(b, f.at(0, -9, -1), f.at(k * 5.8, -5.31, 6), 2.15, 1.52, bark);
    }
  }
  piece(c, 1554, b);
  for (const [s, k, y] of [
    [1498, 1, -14], [1548, -1, -7], [1620, 1, -2], [1648, -1, -1],
  ]) {
    const u = k * 18.6;
    // Wooden lookouts, lashed to the live trunks.
    landing(c, s, u, -31, y, 12.7, 10.88, k * 14);
    prop(c, s, u, y, 'trialsv2porchhut', [11.5, 8.4, 10.6], '#d9955c', 'Lookout', -k * 60);
  }
}

function suspension(c) {
  // The far cable hangs between two towers. Brace the near side from
  // underneath so the lens can swing out over it at the pop.
  const b = new Body('The crossing · suspender');
  for (const k of [-1, 1]) {
    for (const s of [1692, 1723]) {
      const u = (s === 1692 ? 10.1 : 9.24) * k;
      const f = frame(c, s, u);
      if (k > 0) {
        f.box(b, 0, -7, 0, 1.68, 9.2, 1.65, bark, { taper: 0.8 });
        f.box(b, 0, -2.8, 0, 1.82, 0.78, 1.87, clay);
        beam(b, f.at(0, -8.2), f.at(-u * 0.92, -3.65), 1.32, 1.22, cedar);
        continue;
      }
      f.box(b, 0, 0.06, 0, 1.51, 23.1, 1.44, bark, { taper: 0.67 });
      f.box(b, 0, 9.44, 0, 1.68, 1.65, 1.87, plum);
      f.box(b, 0, 10.52, 0, 1.72, 0.64, 1.96, flax);
      beam(b, f.at(0, -7.42), f.at(-u * 0.92, -3.65), 1.32, 1.22, cedar);
    }
    const p = s =>
      c.p(
        s,
        k * (10.1 - (0.86 * (s - 1692)) / 31),
        k > 0 ? -2.97 - 3.52 * (1 - ((s - 1707.5) / 15.5) ** 2) : 9.64 - 6.5 * (1 - ((s - 1707.5) / 15.5) ** 2),
      );
    for (let j = 0; j < 8; j++) {
      const a = 1692 + (31 * j) / 8,
        z = a + 31 / 8;
      beam(b, p(a), p(z), 0.37, 0.37, plum);
      if (j > 0) {
        const low = c.p(a, k * 7.9, k > 0 ? -2.71 : -3.61);
        beam(b, p(a), low, 0.18, 0.18, cedar);
        beam(b, low, c.p(a, 0, -2.68), 0.48, 0.65, bark);
      }
    }
    if (k > 0) continue;
    const sign = new Body('Over the crown · handhold');
    banner(c, sign, 1731, k * 8.36, -5.41, 7.64, k > 0 ? jade : clay, k);
    piece(c, 1731, sign);
  }
  piece(c, 1710, b);
}

function stair(c) {
  const stone = s => (s < 1815 ? green : lime);
  for (const [s, u, top, w, d, kind, t] of [
    [1734, -24, -8, 17, 24, 'leaves', 14],
    [1757, 24, -9, 18, 24, 'palm', -21],
    [1774, -23, -7, 18, 15, 'house', 12],
    [1794, 21, -10, 17, 15, 'leaves', -9],
    [1809, -31, -6, 21, 24, 'tree', 21],
    [1827, 30, -9, 24, 20, 'house', -18],
    [1833, -21, -12, 14, 15, 'palm', 17],
    [1856, -33, -10, 26, 21, 'leaves', -4],
    [1871, 26, -11, 19, 20, 'palm', -7],
    [1896, -37, -7, 22, 23, 'tree', 12],
    [1915, 25, -11, 22, 17, 'leaves', 21],
    [1931, -23, -8, 18, 21, 'palm', -8],
  ])
    islet(c, s, u, -17, top, w, d, kind, t);
  bridge(
    c,
    'Saddle · sling',
    1802,
    1831,
    () => 11,
    s => -5.2 + 1.55 * smooth((s - 1807) / 22),
  );
  const b = new Body('The water stair · near bank');
  for (const [s, k] of [
    [1768, 1], [1784, -1], [1815, 1], [1826, -1], [1858, 1], [1899, 1], [1926, -1],
  ]) {
    const h = s < 1840 ? -5 : s < 1876 ? -1 : -6,
      u = k * (s < 1840 ? 8.65 : 10.51);
    const f = frame(c, s, u, h);
    f.box(b, 0, -8, 0, 1.66, 16.31, 1.62, plum, { taper: 0.8 });
    f.box(b, 0, -0.62, 0, 2.16, 1.25, 2.03, cedar);
    f.box(b, 0, 0.1, 0, 2.06, 0.41, 1.93, flax);
    prop(c, s, u, h + 0.15, 'mapbanana', [4.32, 3.87, 4.1], stone(s), 'Fresh shoots', k * 78);
  }
  for (const s of [1795, 1838])
    for (const k of [-1, 1]) {
      spray(c, s, k * 7.48, -16.91, 2.64, 12, 1.05);
    }
  piece(c, 1832, b);
}

export function forest(c) {
  reach(c);
  grove(c);
  suspension(c);
  stair(c);
}
