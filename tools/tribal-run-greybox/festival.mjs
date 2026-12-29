// Background pieces use the island's own grey-box library. Only the visible
// course, mechanisms, and their framing are drawn in level geometry.
import { Body, n2, hash, pick, lerp } from '../ripcord-river-greybox/kit.mjs';
import { fern, bush } from '../ripcord-river-greybox/parts.mjs';
import { frame, piece, beam, plum, bark, cedar, clay, flax, jade, cream, mint } from './workshop.mjs';

export function prop(c, s, u, y, dkind, size, color, nm, turn = 0) {
  c.object('decor', nm, s, u, y, {
    dkind,
    color,
    s: size.map(n2),
    yaw: n2(c.yaw(s) + turn),
    grp: c.groupAt(s),
    scenerySolid: false,
    solid: false,
  });
}

const leaf = ['#427f50', '#609853', '#87ab4a', '#47a365', '#2b966c'];
const base = ['#65867b', '#69877a', '#57847f', '#537274'];
// Keep tall silhouettes out at the bank. The small islands below them
// break the hard line of the water, with a dark waterline and pale wash.
export function islet(c, s, u, bottom, top, w, d, kind = 'leaves', turn = 0) {
  const h = top - bottom,
    k = hash(s, u, 'rock'),
    r = Math.min(w, d),
    e = Math.sign(u);
  prop(
    c,
    s,
    u,
    bottom - 1.2,
    h > 6 ? 'coastv2buttress' : 'treehousemossrock',
    [w, h + 1.38, d],
    pick(base, s, u),
    'Moss at the waterline',
    turn,
  );
  const f = frame(c, s, u, top, c.yaw(s) + turn);
  const b = new Body('Island · cut turf and waterline');
  f.box(b, 0, -0.43, 0, w * 0.78, 1.12, d * 0.81, pick(leaf, s, 'turf'), { taper: 0.91 });
  for (let i = 0; i < 5; i++) {
    const dx = (hash(s, i, u) - 0.5) * 0.6 * w,
      dz = (hash(u, s, i) - 0.5) * 0.5 * d;
    if (kind === 'house' && Math.abs(dx) < 5) continue;
    bush(b, f.at(dx, -0.18, dz), (0.07 + 0.1 * hash(u, i, s)) * r, 'b' + s + '-' + i, pick(leaf, i, s));
  }
  if (kind === 'house') {
    // The buttress falls away on one shoulder. Seat the flat porch on
    // a plinth so the far corner has support in a low, side-on view.
    f.box(b, 0, -1.9, 0, w * 0.57, 3.02, d * 0.59, pick(base, s, u), { taper: 1.21 });
    const size = Math.min(1.6, Math.min(w / 13, d / 13)),
      color = pick([flax, '#df9257', '#edad74'], s, u);
    prop(
      c,
      s,
      u,
      top - 0.44,
      'trialsv2porchhut',
      [11 * size, 8.8 * size, 10 * size],
      color,
      'A house on the terrace',
      turn - e * 60,
    );
    for (const i of [-1, 1]) fern(b, f.at(-e * w * 0.32, 0, d * i * 0.28), 2.25, i + s, mint);
  } else if (kind === 'tree' || kind === 'palm') {
    const palm = kind === 'palm',
      t = Math.min(1.6, 0.45 + r / 23);
    prop(
      c,
      s,
      u,
      top - 0.89,
      palm ? 'junglepalmtree' : 'trialsv2treeb',
      palm ? [13 * t, 18 * t, 13 * t] : [25 * t, 22 * t, 22 * t],
      pick(leaf, s, u),
      palm ? 'Lagoon palm' : 'Shade tree',
      360 * k,
    );
  } else if (kind === 'leaves') {
    prop(c, s, u, top - 0.81, 'mapbanana', [0.92 * r, 0.73 * r, 0.89 * r], pick(leaf, u, s), 'Banana stand', turn + 102 * k);
  }
  piece(c, s, b);
}

export function spray(c, s, u, y, w, d, scale = 1) {
  const f = frame(c, s, u, y);
  const b = new Body('White water');
  for (let i = 0; i < 10; i++) {
    const k = hash(s, u, i);
    const point = f.at(w * (hash(i, s, u) - 0.5), 0, d * (hash(i, u, s) - 0.5));
    b.blob(
      point,
      [scale * (1.25 + 1.5 * k), scale * (0.28 + k * 0.74), scale * (0.8 + 1.5 * k)],
      k > 0.5 ? '#ccf4e7' : '#8fddd5',
      i + s,
      0.16,
      true,
    );
  }
  piece(c, s, b, { castShadow: false });
}

// Open, rather than solid, uprights outside the playing surface. The raked
// poles and the cloth describe the height of the next drop in a chase view.
export function banner(c, b, s, u, y, h, tint, side = Math.sign(u), width = 2.55) {
  const f = frame(c, s, u, y);
  const pole = f.at(0, h, 0),
    cap = f.at(0.32 * side, h, 0);
  beam(b, f.at(0, -5, 0), pole, 0.35, 0.35, bark);
  beam(b, cap, f.at((width + 0.52) * side, h, 0), 0.28, 0.26, plum);
  f.box(b, 0, h + 0.05, 0, 0.58, 0.84, 0.59, flax, { taper: 0.7 });
  for (const drop of [0.47, 1.04, h - 0.2]) f.box(b, 0, h - drop, 0, 0.44, 0.27, 0.44, cream);
  const low = h - Math.min(h * 0.83, width * 2.36);
  const stripe = (v, z) => f.at((0.37 + v * width) * side, z, -0.23 * Math.sin((h - z) * 1.1));
  const cloth = (a, z, col) => {
    const t = (v, q) => stripe(side > 0 ? v : 1 - v, q);
    b.quad(t(0, a), t(0, z), t(1, z), t(1, a), col);
  };
  cloth(h - 0.12, h - 0.83, tint);
  cloth(h - 0.83, h - 1.01, cream);
  cloth(h - 1.01, low + 0.81, tint);
  cloth(low + 0.81, low + 0.62, flax);
  for (const sign of [0, 1]) {
    const [a, k] = sign ? [0.5, 1] : [0, 0.5];
    b.add([stripe(a, low + 0.62), stripe(k, low + 0.62), stripe((a + k) / 2, low - 0.6)], [0, 1, 2, 2, 1, 0], tint);
  }
}

// A woven drum is a useful read from under a deck, too. Bare staves at
// the bottom, two diagonal laces per face and a pair of hoops at the rim.
export function shell(c, b, s, u, y, r, h, paint = clay, n = 12) {
  const f = frame(c, s, u, y),
    at = f.at;
  b.drum(at(0, -h, 0), r * 0.69, r, h - 0.45, n, plum);
  const p = (a, v, sc) => at(sc * r * Math.sin(a), v, sc * r * Math.cos(a));
  for (let k = 0; k < n; k++) {
    const a = (2 * Math.PI * k) / n,
      d = Math.PI / n;
    const top = p(a, -0.66, 0.99),
      bot = p(a + d, -h * 0.86, 0.782);
    const next = p(a + 2 * d, -0.66, 0.99);
    const w = Math.max(0.086, r * 0.033);
    beam(b, top, bot, w, w, flax);
    beam(b, bot, next, w, w, flax);
  }
  b.drum(at(0, -h * 0.91, 0), r * 0.806, r * 0.815, h * 0.087, n, paint);
  b.drum(at(0, -1, 0), r * 1.034, r * 1.044, 0.66, n, paint);
  b.drum(at(0, -0.49, 0), r * 1.063, r * 1.063, 0.23, n, flax);
  b.drum(at(0, -0.26, 0), r, r, 0.26, n, cream);
}

// Timber behind the drums. Split each span at the knots so it reads as a
// hanging cable, with small flags at alternate lashings.
export function pennants(b, a, z, drop, ns = 12, seed = 0) {
  const P = t => a.map((v, i) => lerp(v, z[i], t) - (i === 1 ? 4 * t * (1 - t) * drop : 0));
  for (let k = 0; k < ns; k++) {
    const p = P(k / ns),
      q = P((k + 1) / ns);
    beam(b, p, q, 0.112, 0.132, bark);
    if (k === 0 || k === ns - 1) continue;
    const peak = P((k + 0.46) / ns);
    peak[1] -= 1.35 + hash(seed, k) * 0.68;
    b.add([P((k + 0.14) / ns), P((k + 0.86) / ns), peak], [0, 1, 2, 2, 1, 0], [clay, flax, jade, cream][(k + seed) % 4]);
  }
}

export function morningVillage(c) {
  for (const [s, u, top, w, d, kind, turn] of [
    [8, -22, 10, 19, 23, 'palm', -13],
    [19, 21, 9, 25, 24, 'house', 8],
    [31, -19, 5, 18, 16, 'house', 22],
    [37, 16, 1, 12, 13, 'palm', 23],
    [52, -25, 3, 21, 20, 'palm', 18],
    [50, 33, 15, 19, 18, 'tree', 8],
    [61, 18, -1, 15, 13, 'leaves', 11],
    [71, -15, -3, 11, 10, 'leaves', 17],
    [79, 23, 4, 15, 19, 'house', -14],
    [87, -32, 2, 18, 15, 'tree', -16],
    [105, -15, -3, 11, 13, 'leaves', 7],
    [111, 17, -4, 11, 9, 'leaves', 4],
    [128, -27, 2, 25, 13, 'leaves', 3],
    [171, 21, 3, 18, 17, 'tree', 15],
    [191, -23, 4, 15, 17, 'house', -8],
    [211, 26, 4, 20, 16, 'leaves', 8],
    [229, -24, 7, 18, 18, 'tree', -12],
    [237, 22, -0.5, 14, 12, 'palm', 23],
    [258, -16, -18, 11, 14, 'palm', 11],
  ])
    islet(c, s, u, s < 192 ? -9 : -31, top, w, d, kind, turn);
  const festival = new Body('First light · villa flags');
  for (const side of [-1, 1]) {
    const v = side > 0;
    banner(c, festival, 7.75, side * 6.27, 14, 8, v ? clay : jade, side, 3);
    banner(c, festival, 23, side * 8.54, c.y(23), 6, v ? jade : clay);
    for (const s of [54, 76, 114]) {
      const u = side * (s === 54 ? 8.19 : s === 76 ? 9.61 : 10.95);
      const h = s === 114 ? 4 : s === 54 ? 0.6 : 0.2;
      shell(c, festival, s, u, h, s === 114 ? 2.7 : 1.5, 9, v ? clay : jade);
      if (s !== 76) banner(c, festival, s, u, h, 6.3, s === 114 ? clay : jade);
    }
    pennants(festival, c.p(7.75, side * 6.27, 8, 14), c.p(23, side * 8.54, 6), 2.3, 9, v ? 2 : 0);
  }
  piece(c, 44, festival);
  // Short runs of ivory end grain flank the skateboard. They do not mark
  // a takeoff. The long red stripes stay reserved for actual jump edges.
  const gutter = new Body('The balcony · end grain');
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      const s = -8 + 2 * i;
      gutter.box(c.p(s, side * 5, 0, 14), [0.92, 0.08, 1.93], 0, i % 2 ? cedar : clay);
      gutter.box(c.p(s, side * 4.51, 0, 14), [0.16, 0.1, 2.01], 0, flax);
    }
  }
  piece(c, 0, gutter, { castShadow: false });
}
