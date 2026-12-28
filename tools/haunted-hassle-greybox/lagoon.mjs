// Stage wings. A distant trestle, island silhouettes and the plane of the
// water give the long profile shots a horizon and a measure of height.
import { C, Body, at, range } from './track.mjs';
import { brace, unlit } from './boardwalk.mjs';
import { hash } from '../ripcord-river-greybox/kit.mjs';

const ink = '#23203f',
  blue = '#203357',
  pool = '#13696d',
  light = '#438d8c',
  mint = '#2caca0';

function island(c, s, u, y, r, n = 3) {
  const p = at(s, y, u),
    [x, , z] = p;
  const b = new Body('The lagoon · palm cut-outs');
  b.drum([x, -7.7, z], 1.3 * r, 0.83 * r, y + 7.7, 9, blue);
  b.drum([x, y - 0.77, z], 0.95 * r, 0.76 * r, 1.09, 9, '#346169');
  b.drum([x, -6.95, z], r * 1.48, r * 1.49, 0.04, 10, light);
  for (let j = 0; j < n; j++) {
    const k = hash(s, u, j),
      a = (j - 0.5 * (n - 1)) / n,
      d = k > 0.5 ? 1 : -1;
    const ox = x + a * r,
      oz = z + (k - 0.5) * r * 0.73;
    const height = (j === 0 ? 1.3 : 0.8 + k * 0.59) * Math.min(15, r * 1.8);
    const tx = ox + d * 0.22 * height,
      ty = y + height;
    const mid = [ox + d * 0.059 * height, y + 0.48 * height, oz];
    brace(b, [ox, y, oz], mid, height * 0.074, ink);
    brace(b, mid, [tx, ty, oz], height * 0.053, ink);
    // Folded slices of a fan make a jagged, unmistakable shadow against
    // the sky. There are no wind or tree colliders on these islands.
    for (let i = 0; i < 9; i++) {
      const t = ((i + k) * 2 * Math.PI) / 9;
      const len = height * (0.33 + hash(s, j, i) * 0.24);
      const leaf = (r, h, off) => [
        tx + Math.cos(t) * r * len + off * Math.sin(t) * len,
        ty + h * len,
        oz + Math.sin(t) * r * len - off * Math.cos(t) * len,
      ];
      const up = i % 3 === 0 ? 0.5 : i % 3 === 1 ? 0.07 : 0.28;
      const a = leaf(0.52, up + 0.04, -0.19),
        e = leaf(0.52, up + 0.04, 0.19);
      const v = leaf(0.45, up + 0.18, 0);
      b.add(
        [[tx, ty, oz], a, v, e, leaf(1, up - 0.43, 0)],
        [0, 1, 2, 0, 2, 3, 2, 1, 4, 2, 4, 3],
        i % 3 === 0 ? '#216475' : i % 3 === 1 ? '#231f47' : '#15445e',
      );
    }
  }
  c.put(b.emit({ ...unlit, doubleSided: true }));
}

function coaster(c, a, b, u, base, high, period) {
  const height = (s) =>
    base +
    high *
      (0.58 * Math.sin((s / period) * 6.283) +
        0.35 * Math.cos((s / period) * 11.72) +
        0.16 * Math.sin((s / period) * 4.2));
  const [x, , z] = at(a, 0, u),
    pt = (s, h) => [x + s - a, h, z + Math.sin((s - a) / 33) * 9];
  const body = new Body('The far shore · switchback coaster');
  // A pair of narrow ribbons with cross ties, well behind the playable line.
  let last;
  for (const s of range(a, b, 5)) {
    const h = height(s);
    if (last) {
      for (const t of [0, 1.9]) {
        const A = pt(last, height(last) + t),
          B = pt(s, h + t);
        body.quad(A, B, [B[0], B[1] + 0.57, B[2]], [A[0], A[1] + 0.57, A[2]], t ? C.pink : ink);
      }
      brace(body, pt(last, height(last)), pt(s, h + 2), 0.34, ink);
    }
    brace(body, pt(s, -7), pt(s, h + 2.1), 0.58, ink);
    last = s;
  }
  c.put(body.emit({ ...unlit, doubleSided: true }));
}

function foam(c) {
  // Keep low-contrast reflections well below the decks and out of the air.
  for (const [a, k] of [
    [-20, 506],
    [516, 906],
    [915, 1240],
    [1250, 1475],
    [1490, 1790],
    [1800, 2140],
    [2150, 2490],
    [2495, 2770],
    [2780, 3000],
  ]) {
    const b = new Body('Long reflections');
    const profile = a < 500 || (a >= 1490 && a < 2140);
    for (let i = a; i < k; i += 2.8) {
      const d = hash(i, 'length'),
        u = (hash(i, 'side') < 0.5 ? 1 : -1) * (4 + 31 * hash(i, 'width'));
      const [x, y, z] = at(i, -6.93, u);
      const w = (profile ? 1.4 : 0.5) + 6 * d,
        h = 0.06 + 0.47 * hash(i, 'thickness');
      const color = d < 0.19 ? mint : d < 0.71 ? light : '#11515d';
      b.quad([x - w, y, z], [x + w, y, z], [x + w + 0.7, y, z - h], [x - w + 0.7, y, z - h], color);
    }
    c.put(b.emit(unlit));
  }
}

function vents(c) {
  // Visual-only green eco from this grey box's original seven vents.
  for (const [i, [s, h, u]] of [
    [22, -0.4, -5],
    [92, -1.2, -6.5],
    [398, 3.5, -8],
    [730, 2, -8],
    [1453, 2.8, -8],
    [1780, 5, -7],
    [2979, 10, -6],
  ].entries()) {
    const b = new Body('Steam organ · foot');
    b.drum(at(s, -7, u), 1.42, 1.03, h + 7, 8, ink);
    b.drum(at(s, h - 0.68, u), 1.42, 1.45, 0.72, 8, C.violet);
    b.drum(at(s, h - 0.53, u), 1.47, 1.49, 0.21, 8, C.gold);
    c.put(b.emit(unlit));
    c.item('decor', 'Steam organ · green eco ' + (i + 1), s, h, u, { dkind: 'greenecovent', w: 1.2, seed: 101 + 17 * i });
  }
}

// Folded silhouettes on the far shore, always beyond the rides. Two
// staggered edges break up the long horizontal join of water and sky.
function ridge(c, ax, az, bx, bz, scale = 1) {
  const b = new Body('The far shore · volcanic ridge');
  const dx = bx - ax,
    dz = bz - az,
    len = Math.hypot(dx, dz);
  const pos = (s, h, d) => [ax + (s * dx - d * dz) / len, h, az + (s * dz + d * dx) / len];
  const peak = (s) => 0.48 + 0.38 * Math.cos(s / 26) + 0.31 * Math.cos(s / 63);
  let prev;
  for (const s of range(0, len, 11)) {
    const d = hash(ax, az, s) * 12;
    const h = (0.2 + peak(s) + hash(ax, s, 'top') * 0.79) * scale;
    const row = [pos(s, -7.5, d + 8), pos(s, h * 6 - 5, d + 5), pos(s, h * 15 - 5.3, d - 8)];
    if (prev)
      for (let i = 0; i < 2; i++) {
        b.add(
          [prev[i], row[i], row[i + 1], prev[i + 1]],
          [0, 1, 2, 0, 2, 3],
          i ? (d > 5 ? '#35204b' : '#292044') : '#232044',
        );
      }
    prev = row;
  }
  c.put(b.emit({ ...unlit, doubleSided: true }));
}

export function lagoon(c) {
  c.group = 81;
  c.groups.push({ id: 81, nm: 'The lagoon', editorOnly: true });
  c.put({ t: 'pit', p: [720, -7, -550], s: [1850, 1, 1580], invisible: true, nm: 'Lagoon contact' });
  for (const x of [-205, 165, 535, 905, 1275, 1645])
    for (const z of [-1735, -1340, -945, -550, -155]) {
      const b = new Body('The lagoon');
      b.quad([x, -7, z + 395], [x + 370, -7, z + 395], [x + 370, -7, z], [x, -7, z], pool);
      c.put(b.emit(unlit));
    }
  for (const p of [
    [-119, -129, 445, -129],
    [329, -144, 329, -700, 1.25],
    [730, 47, 761, -435, 1.35],
    [523, -730, 1146, -730],
    [1121, -698, 1121, -1212],
    [1430, -503, 1517, -690],
    [1580, -675, 1611, -1102, 1.4],
    [1090, -1291, 1530, -1291, 1.7],
    [1580, -1110, 1379, -1149, 0.82],
  ])
    ridge(c, ...p);
  foam(c);
  vents(c);
  for (const p of [
    [-9, -23, -2, 7, 2],
    [26, -19, -3.7, 6, 2],
    [53, -37, -1, 9],
    [95, -20, -2, 7, 2],
    [126, -31, -1, 7],
    [195, -26, 0, 9],
    [230, -42, -2, 10],
    [296, -33, 1, 11, 2],
    [389, -23, -2, 8],
    [448, -27, 1, 8, 2],
    [506, -38, -3, 8],
    [568, 36, -2, 10],
    [635, 37, -2, 15],
    [677, 24, -3, 9],
    [749, -30, -2, 9],
    [811, -31, 0, 11],
    [871, 24, -1, 7],
    [934, -25, -3, 10],
    [1011, -23, -1, 8],
    [1062, 30, 1, 8],
    [1164, 25, -2, 8],
    [1286, -30, -2, 9],
    [1335, -27, -2, 10],
    [1403, -30, -2, 10],
    [1511, -30, -2, 7],
    [1552, -18, -2, 7, 2],
    [1655, -28, 2, 12],
    [1733, -22, -2, 8],
    [1787, -31, 1, 8],
    [1851, -42, 0, 13],
    [1967, -24, 2, 12],
    [2011, -34, -1, 9],
    [2086, -24, 1, 8],
    [2154, -21, -3, 7],
    [2192, -35, -1, 13],
    [2277, 27, -2, 9],
    [2360, 31, -1, 10],
    [2425, -23, 0, 10],
    [2540, 26, 0, 10],
    [2594, -15, -3, 5, 2],
    [2664, 25, -1, 10],
    [2744, 34, -2, 12],
    [2799, -23, -1, 8],
    [2892, 29, 2, 13],
    [2938, -33, 2, 12],
    [3009, 28, 4, 13],
  ])
    island(c, ...p);
  coaster(c, -123, 418, -101, 7.5, 12, 166);
  coaster(c, 1444, 2140, -93, 13, 17, 227);
}
