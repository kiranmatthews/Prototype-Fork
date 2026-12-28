// From the bank above the last gong the courtyards step up with the pools.
// Put architecture across each outside bend where the eye arrives first.
// On the inside edge the next lane, lever, or fire mouth needs clear air.
import { Body, range, smooth } from '../ripcord-river-greybox/kit.mjs';
import { falls } from './valley.mjs';
import { frame, piece, roundel, beam, bridge, ink, plum, cedar, clay, flax, jade, enamel, cream } from './workshop.mjs';
import { banner, prop, islet, shell, pennants } from './festival.mjs';

function bank(c, s, u) {
  const [x, , z] = c.p(s, u);
  if (x <= 119) return -9;
  if (x <= 288 && z <= 6) return -4;
  if (x <= 430 || z >= -38) return -17;
  return -31;
}

function courts(c) {
  for (const [s, u, y, w, d, kind, t] of [
    [1944, 28, -6, 18, 19, 'palm', -12],
    [1956, -26, -8, 20, 22, 'leaves', 26],
    [1976, 22, -7, 18, 21, 'house', -8],
    [1994, -24, -5, 22, 23, 'palm', 0],
    [2020, 27, -8, 19, 24, 'tree', -13],
    [2036, -31, -8, 18, 18, 'leaves', -2],
    [2059, 26, -9, 23, 19, 'house', 13],
    [2077, -25, -6, 16, 23, 'palm', 17],
    [2108, 27, -6, 23, 26, 'tree', -21],
    [2143, 25, 3, 26, 21, 'house', 21],
    [2169, 25, -1, 19, 25, 'palm', -33],
    [2186, -24, 1, 21, 19, 'leaves', -20],
    [2201, 23, 2, 16, 19, 'leaves', 22],
    [2223, -30, -2, 23, 21, 'palm', 15],
    [2244, 27, 1, 22, 20, 'tree', 12],
    [2262, -21, 0, 14, 17, 'leaves', 11],
    [2288, -27, 2, 25, 22, 'palm', -14],
    [2299, 21, 6, 16, 13, 'house', 9],
    [2328, -31, 4, 22, 22, 'tree', 0],
    [2355, -26, 8, 19, 16, 'palm', -10],
    [2369, 23, 8, 17, 22, 'house', 11],
    [2408, 27, 12, 21, 21, 'tree', 23],
    [2438, -24, 16, 19, 24, 'leaves', -14],
    [2463, 36, 21, 19, 19, 'palm', 23],
    [2492, 25, 14, 17, 18, 'leaves', -19],
  ])
    islet(c, s, u, bank(c, s, u), y, w, d, kind, t);
  // Each court is sighted twice. The little porch beyond the sluice
  // comes back as the near bank as the board swings up the far side.
  for (const [s, u, y, w, turn] of [
    [2012, -44, 1, 22, -12], [2126, -29, 11, 19, 14], [2192, 52, 16, 26, 24], [2314, 32, 15, 17, 27],
    [2388, -40, 24, 21, 12], [2444, 36, 27, 19, -16],
  ]) {
    const bottom = bank(c, s, u);
    prop(c, s, u, bottom - 2, 'coastv2buttress', [w * 1.45, y - bottom + 2, w + 6], '#517977', 'High terrace', turn);
    prop(c, s, u, y - 0.35, 'roofedtemple', [w, 14.6, w * 0.88], '#d5b273', 'House of the keys', turn);
    const f = frame(c, s, u, y, c.yaw(s) + turn);
    const b = new Body('Terrace · ochre lintel');
    f.box(b, 0, -1.35, 0, w + 2.8, 2.5, w + 1.9, enamel, { taper: 1.1 });
    f.box(b, 0, -0.37, 0, w + 3.26, 0.45, w + 2.3, flax);
    f.box(b, 0, -3.1, 0, w + 1.43, 1.3, w + 0.66, jade);
    for (const k of [-1, 1]) {
      f.box(b, k * (w * 0.39), -5.06, 0, 1.57, 6.3, w + 1.06, plum, { taper: 1.35 });
      prop(c, s, u + k * (w / 2 + 2.54), y - 2.39, 'mapbanana', [6.78, 5.2, 6.02], '#6c993e', 'Temple steps', k * 64);
    }
    piece(c, s, b);
  }
}

function portico(c) {
  // The side ropes splay out so that the full alternating stroke is
  // visible from the entry. Each half of the bridge has a different rake.
  const b = new Body('Bellows · two banks');
  for (const k of [-1, 1]) {
    let last;
    for (const [s, h] of [
      [1965, 6], [1984, 13.8], [2011, 10.2], [2036, 15.2], [2054, 6.8],
    ]) {
      const u = k * (s === 2011 ? 16.5 : 13.5) - (s === 2011 ? 2 : 0);
      const top = -6 + h,
        base = bank(c, s, u) - 1.1;
      const f = frame(c, s, u, top);
      const pin = f.at(0, -0.4, 0);
      f.box(b, 0, (base - top) * 0.5, 0, 2.11, top - base, 2.66, enamel, { taper: 0.7 });
      f.box(b, 0, 0.46, 0, 2.27, 1.21, 2.83, cedar);
      f.box(b, 0, 0.86, 0, 2.43, 0.27, 2.91, flax);
      f.box(b, 0, -3.75, 0, 2.18, 0.8, 2.81, jade);
      f.box(b, 0, -h - 2, 0, 2.68, 1.17, 3.91, plum);
      beam(b, f.at(0, -h - 6, 0), f.at(-u * 0.74, -h - 1.7, 0), 1.06, 0.91, cedar);
      if (last) pennants(b, last, pin, 2.34, 10, s);
      last = pin;
    }
  }
  piece(c, 2011, b, { doubleSided: true });
  for (const [s, k] of [
    [1981, 1], [2032, -1], [2059, -1],
  ]) {
    const b = new Body('Key court · the watch');
    const u = k * 10.1;
    shell(c, b, s, u, -4.7, 2.55, 7.25, k > 0 ? jade : clay, 9);
    b.drum(c.p(s, u, 0, -18), 2.58, 1.95, 7, 10, enamel);
    banner(c, b, s, u, -4.8, 8.8, k > 0 ? clay : jade, k, 3.15);
    piece(c, s, b);
  }
}

// Over the two jet mouths the calm pools rise in a horseshoe. Brackets
// on the outside tie the ledges together when seen from inside the turn.
function spillway(c) {
  falls(c, 2125, 38, 10, -17, 21);
  falls(c, 2168, 46, 18, -4, 24);
  const b = new Body('Sluice · ribs');
  for (const s of range(2091, 2192, 9)) {
    const f = frame(c, s),
      h = c.y(s) - bank(c, s, 0);
    f.box(b, 0, -h * 0.5 - 1, 0, 4.6, h + 1.6, 3.8, enamel, { taper: 0.72 });
    f.box(b, 0, -2.99, 0, 16.2, 1.02, 2.38, plum);
    f.box(b, 0, -3.54, 0, 15.1, 0.34, 1.79, clay);
    for (const k of [-1, 1]) beam(b, f.at(k * 1.1, -8.44), f.at(k * 7.19, -3.25), 1.57, 0.92, cedar);
  }
  for (const [s, k] of [
    [2091, 1], [2101, 1], [2113, 1], [2136, -1], [2144, -1], [2153, -1], [2181, 1],
  ]) {
    const u = k * 11.4,
      f = frame(c, s, u);
    f.box(b, 0, -6.12, 0, 2.3, 13.87, 1.96, ink, { taper: 0.78 });
    f.box(b, 0, -0.22, 0, 2.34, 0.58, 2.18, clay);
    f.box(b, 0, 0.92, 0, 2.64, 0.42, 2.43, flax);
    banner(c, b, s, u, c.y(s) + 1.13, 7.54, k === 1 ? jade : clay, k);
  }
  piece(c, 2139, b);
}

function change(c) {
  const b = new Body('The switch · fluted piers');
  bridge(
    c,
    'Echo switch · beams',
    2225,
    2290,
    () => 15,
    s => (s <= 2270 ? 7 : 7 + 4 * smooth((s - 2270) / 20)),
  );
  for (const [s, h] of [
    [2224, 11], [2254, 7], [2284, 10.2], [2308, 11],
  ]) {
    const f = frame(c, s, 0, h);
    for (const k of [-1, 1]) {
      const u = k * 8.37;
      f.box(b, u, -10, 0, 2.5, 18, 3.77, jade);
      f.box(b, u, -1.56, 0, 3.06, 2.83, 4.56, plum);
      f.box(b, u, -0.37, 0, 3.24, 0.36, 4.67, flax);
      beam(b, f.at(u, -8.45, 0), f.at(0.1 * u, -2.66, 0), 1.1, 1.2, cedar);
      prop(c, s, u, h - 0.23, 'mapbanana', [3, 3.7, 3.15], '#678748', 'In the stonework', s);
    }
    f.box(b, 0, -3, 0, 16, 1.47, 3.34, plum);
  }
  // Keep a clean silhouette behind the four boxes on the far line.
  // A bank of tilted keys only on the opposite side points across.
  for (let j = 0; j < 3; j++) {
    const s = 2240 + j * 5.5,
      f = frame(c, s, -11.2, 11);
    const r = 2.24 - 0.39 * j;
    f.box(b, 0, -5.7, 0, 2.57, 21, 2.62, plum, { taper: 0.62 });
    f.box(b, 0, 3.42, 0, 2.32, 1.96, 2.24, jade);
    roundel(
      b,
      f,
      0,
      3.47,
      -0.77,
      r,
      [
        [1, 0.58, ink],
        [0.87, 0.23, flax],
        [0.75, 0.23, cedar],
      ],
      12,
    );
    for (const k of [-1, 1]) f.box(b, 0, 3.47 + k * r * 0.244, -2.02, r * 0.84, 0.342, 0.34, cream, { roll: -k * 38 });
  }
  piece(c, 2254, b);
}

export function climb(c) {
  courts(c);
  portico(c);
  spillway(c);
  change(c);
}
