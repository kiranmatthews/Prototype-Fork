// Broad, flat-colour masses hold the route in a single valley. Keep the road brighter
// than the banks and the water, and keep the near bank out of the side camera's way.
import { Body, hash, pick, shade } from '../ripcord-river-greybox/kit.mjs';
import { frame, piece } from './workshop.mjs';

const rock = ['#547b7d', '#62887b', '#628281', '#466d71'];
const moss = ['#498979', '#54986f', '#478e85', '#39796e'];
const foam = '#96e0dc';
const water = '#329bb0';

// Each reach ends at a fall. The uppermost one stops short of the underpass.
// The home deck sits high above the first reach. Its own pool stops
// before the overpass so that no invisible hazard hangs over the start.
function watercourse(c) {
  const sheet = (s, x0, x1, z0, z1, y, across = false) => {
    // Source both contact and the visible surface from the same bank
    // coordinates. A fall on the outside of a turn enters the same pool.
    c.put({
      t: 'pit',
      nm: 'River contact',
      invisible: true,
      grp: c.groupAt(s),
      p: [(x0 + x1) / 2, y, (z0 + z1) / 2],
      s: [x1 - x0, 1, z1 - z0],
    });
    const b = new Body('River surface');
    b.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0], water);
    const n = Math.ceil(((z1 - z0) * (x1 - x0)) / 480);
    for (let i = 0; i < n; i++) {
      const x = x0 + 2 + hash(s, i, 'x') * (x1 - x0 - 4);
      const z = z0 + 2 + hash(s, i, 'z') * (z1 - z0 - 4);
      const a = 0.16 + hash(s, i, 'cut') * 0.52,
        l = 1 + hash(s, i, 'ld') * 9;
      const w = across ? l : a,
        d = across ? a : l,
        h = y + 0.06;
      const tint = pick(['#57b8c8', '#3597b6', '#41a3be', '#72c2ca'], s, i);
      b.quad([x, h, z], [x + w, h, z], [x + w + 0.32, h, z - d], [x + 0.32, h, z - d], tint);
    }
    piece(c, s, b, { castShadow: false });
  };
  for (const [i, x] of [-170, 30, 230, 430, 630].entries()) {
    for (const z of [-765, -565, -365, -165, 35]) sheet(120 + i * 520, x, x + 200, z, z + 200, -31, z < -300);
  }
  // Each raised pool is a complete basin. These curtains are clear of the
  // lower deck in the well and of the air around the final drum.
  const basin = (s, x, X, z, Z, y) => {
    sheet(s, x, X, z, Z, y);
    const b = new Body('Spill over the basin');
    for (const [a, t] of [
      [
        [x, z],
        [X, z],
      ],
      [
        [X, z],
        [X, Z],
      ],
      [
        [X, Z],
        [x, Z],
      ],
      [
        [x, Z],
        [x, z],
      ],
    ]) {
      const l = Math.hypot(a[0] - t[0], a[1] - t[1]),
        yaw = (Math.atan2(t[0] - a[0], t[1] - a[1]) * 180) / Math.PI;
      const angle = ((yaw + 90) * Math.PI) / 180;
      const point = (u, h, r = 0) => [
        a[0] + u * (t[0] - a[0]) + r * Math.sin(angle),
        h,
        a[1] + u * (t[1] - a[1]) + r * Math.cos(angle),
      ];
      b.quad(point(0, y), point(1, y), point(1, -31), point(0, -31), '#2d8fa6');
      for (let i = 1; i < l; i += 3.6) {
        const k = hash(i, s),
          drop = 4 + (y + 27) * k,
          lo = (i - 0.55) / l,
          hi = Math.min(1, (i + 0.7 + 1.4 * k) / l);
        // Foam lies on the receiving water. A ragged edge gives the
        // spray a scalloped outline from the two high crossings.
        const l0 = y - drop;
        b.quad(
          point(lo, y - 0.04, 0.07),
          point(hi, y - 0.04, 0.07),
          point(hi, l0, 0.08),
          point(lo, l0, 0.08),
          k > 0.3 ? '#76cbd4' : '#59c2ce',
        );
        b.quad(
          point((i - 1) / l, -30.88),
          point((i + 2.65) / l, -30.88),
          point((i + 2.2) / l, -30.86, 2 + k * 1.4),
          point((i - 0.8) / l, -30.85, 1.5 + k * 2),
          foam,
        );
      }
    }
    piece(c, s, b, { castShadow: false, doubleSided: true });
  };
  basin(1, -93, 119, -212, 48, -9);
  basin(1920, 288, 687, -262, -62, -17);
  basin(2317, 121, 288, -188, 6, -4);
}

// A collection of separate stepped outcrops. Each makes a silhouette of
// its own from above. The hot side of the gorge is drier than the far bank.
const spires = [
  [-77, 5, 35, 28], [-81, -58, 21, 28], [-74, -124, 43, 23], [-113, -186, 60, 34], [-117, -247, 27, 43],
  [-111, -317, 55, 54], [-70, -388, 24, 36], [-37, -460, 46, 37], [45, -522, 19, 42], [86, -645, 60, 38],
  [212, -694, 36, 45], [311, -604, 40, 56], [425, -692, 54, 42], [548, -713, 28, 49], [629, -632, 42, 35],
  [718, -535, 61, 49], [730, -397, 42, 44], [706, -324, 44, 32], [713, -216, 32, 58], [675, -113, 61, 49],
  [614, -35, 36, 42], [628, 71, 26, 27], [579, 160, 59, 34],
  [492, 201, 28, 47], [384, 217, 57, 63], [323, 125, 42, 39], [272, 76, 31, 42], [194, 64, 66, 51], [129, 75, 48, 49],
  [46, 56, 36, 48], [91, -271, 34, 26], [134, -246, 17, 32], [190, -237, 38, 42], [247, -241, 47, 34],
  [405, -331, 32, 46], [303, -307, 26, 29], [81, -32, 37, 22], [60, -78, 13, 19],
];
function skyline(c) {
  for (const [x, z, h, r] of spires) {
    const s = c.plan.station(x, z);
    const b = new Body('Outcrop');
    for (let j = 0; j < 5; j++) {
      const a = j * 2.3 + hash(x, z) * 3,
        reach = j ? r * 0.81 : 0;
      const u = x + Math.cos(a) * reach,
        v = z + Math.sin(a) * reach;
      const w = r * (j ? 0.32 + hash(z, j) * 0.26 : 0.82),
        y = j ? h - (h + 30) * (0.22 + hash(x, j) * 0.55) : h;
      const tint = pick(rock, x, j),
        shift = (hash(u, v) - 0.5) * 0.25 * w;
      b.drum([u, -34, v], w * 1.13, w * 0.87, y + 34, 7, tint, { turn: a, dx: shift });
      b.drum([u + shift, y - 1.5, v], w * 0.9, w * 0.85, 2.4, 7, pick(moss, u, j), { turn: a });
      b.drum([u + shift, y - 3.2, v], w * 0.875, w * 0.881, 1.1, 7, shade(tint, -0.11), { turn: a });
      if (j === 0 || j === 2)
        for (let i = 0; i < 3; i++) {
          const dx = (i - 1) * w * 0.39;
          b.blob(
            [u + dx, y + 1, v + ((i % 2) - 0.5) * w * 0.5],
            [w * 0.47, w * (0.18 + 0.22 * hash(z, i)), w * 0.48],
            pick(moss, s, i),
            s + i,
            0.19,
            true,
          );
        }
    }
    piece(c, s, b, { castShadow: false });
  }
}

// Water rolls out past the lip. The sheet cleaves into a handful of strips
// with different widths. White at the ends, quiet in the centre behind a jump.
export function falls(c, s, u, top, bottom, width, { yaw = c.yaw(s), base = true } = {}) {
  const b = new Body('The fall'),
    f = frame(c, s, u, 0, yaw),
    e = u > 0 ? -1 : 1;
  const h = top - bottom;
  const P = (x, y, d) => f.at(e * x, y, d);
  if (base) {
    const [x, , z] = P(-6, 0, 0);
    c.put({
      t: 'decor',
      dkind: 'coastv2buttress',
      p: [x, bottom - 1, z],
      s: [14, h + 1.28, width + 7],
      yaw,
      scenerySolid: false,
      solid: false,
      color: pick(rock, s, u),
      nm: 'The spillway · buttress',
      grp: c.groupAt(s),
    });
  }
  f.box(b, 0, top - 1.6, 0, 5, 3.4, width + 3, shade(pick(rock, s), 0.04));
  f.box(b, 0, top + 0.02, 0, 5.4, 0.8, width, foam);
  const strip = (a, z, d, drop, col) => {
    const points = [
      [2, top + 0.39],
      [3.12, top + 0.24],
      [4.16, top - 0.46],
      [4.76, top - 2.14],
      [5.15, top - drop],
    ];
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i - 1],
        [tx, ty] = points[i];
      b.quad(P(x + d, y, a), P(tx + d, ty, a), P(tx + d, ty, z), P(x + d, y, z), col);
    }
  };
  strip(-width / 2, width / 2, 0, h, '#4aadc8');
  for (let j = 0; j < 12; j++) {
    const t = hash(s, j),
      a = (-0.5 + j / 12) * width;
    strip(a, a + width * (0.015 + t * 0.063), 0.12 + 0.19 * t, h * (0.12 + 0.88 * t), j % 3 ? '#8fdadc' : foam);
    b.blob(P(5, bottom, a), [3.5, 0.56 + t, width * 0.19], foam, s + j, 0.24, true);
  }
  piece(c, s, b, { castShadow: false, doubleSided: true });
}

export function valley(c) {
  watercourse(c);
  skyline(c);
  // Leave a window of open water behind each turn. Set the falls
  // back so their crests stay above the line of fruit.
  falls(c, 871, -48, -9, -31, 17);
  falls(c, 1246, -46, -5, -31, 19, { yaw: -105 });
  for (const [s, u, top, y, w] of [
    [98, -33, 12, -9, 16], [94, 33, 14, -9, 22], [207, -32, 18, -31, 14], [574, -32, 13, -31, 23],
    [645, -39, 7, -31, 24], [928, -29, 5, -31, 16], [988, -33, 7, -31, 22], [1033, -33, 8, -31, 18],
    [1080, -35, 2, -31, 19], [1130, -44, 6, -31, 21], [1477, 46, 8, -31, 12], [1565, -37, 1, -31, 19],
    [1904, 38, 7, -17, 21], [2201, -38, 15, -31, 29], [2368, -37, 12, -4, 24],
  ])
    falls(c, s, u, top, y, w);
}
