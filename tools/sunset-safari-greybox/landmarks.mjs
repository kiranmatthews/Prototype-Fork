import { Body, C, rad, hash } from './kit.mjs';
import { herd, chain, limb } from './herd.mjs';
import { habitat, crown } from './habitat.mjs';

// The landmarks are built up to the undersides of the playable surfaces.
// Keep these in their own editor groups so the route can be seen alone.
function roots(k) {
  k.scene(25, 'The heartwood');
  const { p, emit } = k;
  const fork = new Body('The split trunk');
  const butt = (s, y, u, w, low) => {
    fork.drum(p(s, low, u), w * 1.2, w * .9, y - low - .42, 8, C.clay);
    fork.drum(p(s, y - .42, u), w * .9, w * 1.08, .4, 8, C.ledge);
  };
  butt(162, 5.35, 1, 6.7, -9);
  butt(202, 11.15, 5.2, 2.75, -4);
  butt(201.7, 3.15, -5, 3.9, -4);
  const track = row => row.map(([s, y, u, r]) => [...p(s, y, u), r]);
  chain(fork, track([[162, 1.1, 1, 3.6], [172, 4.15, -5.1, 2.8], [182, 10.1, -4, 1.35],
    [189, 11.65, 1.55, 1.46], [195, 12.05, 5.7, 1.73]]), C.ledge);
  chain(fork, track([[162, 1, 1, 2.8], [176, 1.6, 7, 2.5], [184, 1.85, 5, 2.25],
    [194, 2.65, -3.75, 1.7], [198, 3.6, -6.1, 1.8]]), C.clay);
  for (const [s, u, y] of [[240, 5, 9.2], [251, 7, 10.6], [232.6, -3, 11.4],
    [389, 0, 23.8], [815, 0, 12.8], [881, 0, 13.9], [888, 0, 15.4],
    [951, 0, 15.35], [961, 0, 17.25], [975, 0, 17.5], [984, 0, 16]]) {
    const low = s < 300 ? 3.7 : s < 500 ? 16 : 1.7;
    butt(s, y, u, s > 300 ? 3.7 : 2.45, low);
  }
  emit(fork, { doubleSided: true });
}

function bones(k) {
  k.scene(26, 'Fossil bed');
  const { p, emit } = k;
  const ribs = new Body('The gully is a rib cage');
  // Break the near ribs down. Leave an opening over the first refuge
  // for the high look back along the path of the stone.
  for (const [i, s] of [1501, 1513, 1525, 1539, 1552, 1564, 1575].entries()) {
    const h = [13, 17, 21, 25.8, 23.3, 18.8, 14][i];
    for (const d of [-1, 1]) {
      const a = d * (i % 2 ? 1.4 : -1);
      const path = [[s, -6, 15.6, 3.45], [s, 5.1, 15.65, 2.6], [s + a, 10.8, 16.25, 2.25],
        [s + 2 * a, 7.2 + h * .63, 12.45, 1.85], [s + 3 * a, 5 + h, 7.4, 1.32], [s + 3.5 * a, 6 + h, 2.25, .25]];
      const n = i === 0 || (i === 1 && d < 0) || i === 6 ? 4 : i === 2 || (i === 5 && d > 0) ? 5 : 6;
      chain(ribs, path.slice(0, n).map(([t, y, u, r], j) => [...p(t, y, u * d), j === n - 1 ? .45 : r]), '#edb988');
      ribs.drum(p(s, -.45, 15.7 * d), 4, 3, i === 0 ? 4.9 : 3.9, 6, C.ledge);
    }
  }
  emit(ribs, { doubleSided: true });
}

function umbrellas(k) {
  k.scene(27, 'Branches and knots');
  const { p, emit } = k;
  const b = new Body('Branches below the crowns');
  for (const [s, y, u, r] of [[1606, 10.2, -1.7, 7], [1631.8, 12.4, 6.7, 5.6],
    [1639.1, 14.1, -3.2, 5.44], [1663, 15.2, -3.1, 7.3], [1687.75, 17.35, 6.2, 3.4], [1699.7, 14.7, .1, 7.8]]) {
    const q = p(s, y * .45, u + Math.sin(s) * 2);
    limb(b, p(s + 2, -7, u), q, r * .45, r * .24, C.dark);
    for (const d of [-1, 1]) {
      const mid = p(s - d, y * .71, u + d * 2.85);
      limb(b, q, mid, 1.36, .84, C.clay);
      limb(b, mid, p(s - d, y - 1.6, u + d * .54 * r), .84, 1.45, C.clay);
    }
    crown(b, ...p(s, y - 1.78, u), r * 1.13, C.leaf);
  }
  limb(b, p(1657.85, 12.65, 6.25), p(1663, 6.5, -2.4), 1.24, 1.5, C.dark);
  limb(b, p(1676.7, 14.55, 2.9), p(1687, 8.5, 6.2), 1.33, 1.67, C.dark);
  limb(b, p(1663, 9.25, -3.1), p(1682, 11.35, -6.45), 1.7, 1.15, C.clay);
  emit(b, { doubleSided: true });
}

function baobabTrunk(k) {
  k.scene(28, 'Mother of the forest');
  const { emit, p } = k;
  const tree = new Body('Baobab · trunk');
  const axis = (y, dx = 0, dz = 0) => [274.65 + dx, y, -128.45 + dz];
  const ring = (a, r, y) => axis(y, r * Math.cos(a), r * Math.sin(a));
  const bark = '#85444b', split = '#633b51';
  tree.drum(axis(-6), 24, 15, 22, 12, split);
  tree.drum(axis(16), 15, 11, 16, 12, bark);
  tree.drum(axis(32), 11, 10.4, 25, 12, '#ad5947');
  tree.drum(axis(57), 10.4, 7.5, 15, 12, bark);
  for (let j = 0; j < 11; j++) {
    const a = j * Math.PI * 2 / 11, size = 1 + hash(j, 'root');
    chain(tree, [[...ring(a, 10.2, 45 + 7 * size), 1.68],
      [...ring(a, 10, 22), size * 1.9], [...ring(a, 19, 11.4), 2.7 * size],
      [...ring(a, 26 + 6 * hash(a), 1), 4]], j % 2 ? bark : split);
  }
  // Attach the alternating inside and outside paths to the tree.
  for (const [s, y, u, r] of [[1745, 16, -3, 3], [1753, 18, -4.1, 2.6], [1762, 19, 1.3, 3.1],
    [1775, 19.4, .75, 3.8], [1798, 26, -2, 3.1], [1819, 28.7, .5, 3.6], [1834, 30.2, -4.2, 2.4],
    [1834, 31.4, 7.6, 1.65], [1846, 33, 9.7, 1.6], [1858, 35, 6.45, 1.75], [1859, 34.25, -4, 2.2],
    [1873, 36.7, 1, 3.4], [1889, 36.65, 1, 2.55], [1904, 40.7, .8, 2.5], [1918, 44, 0, 3.25],
    [1926, 46.8, -5.7, 2.05], [1935, 48.45, -7.7, 2.3], [1944, 50.4, -7.5, 2.15], [1941, 49.8, 4, 2.25],
    [1956, 52.45, -1.5, 3.2], [1965.6, 54.65, -1, 2.35], [1982, 57.4, .7, 3.1]]) {
    const end = p(s, y, u), off = [end[0] - 274.65, end[2] + 128.45];
    const base = axis(y - 12, off[0] * .15, off[1] * .15);
    const elbow = axis(y - 6, off[0] * .76, off[1] * .76);
    limb(tree, base, elbow, r * 1.48, r * .81, split);
    limb(tree, elbow, end, r * .87, r, bark);
  }
  emit(tree, { doubleSided: true });
  const top = new Body('Baobab · six crowns');
  for (let j = 0; j < 6; j++) {
    const a = j * Math.PI / 3 + .4, h = 85 + 6.5 * Math.sin(j * 3.76);
    const r = 21 + 7.5 * hash('arm', j);
    const joint = ring(a, r * .54, h - 9.25);
    limb(top, axis(63), joint, 5.4, 3.4, split);
    for (const d of [-1, 1]) {
      const end = ring(a + .28 * d, r + d * 2, h + 2.2 * d);
      limb(top, joint, end, 3.75, 2.25, bark);
      crown(top, end[0], end[1] + 1.35, end[2], 11.5 + hash(d, j) * 5,
        d > 0 ? '#466456' : '#68805b', rad(j * 21));
    }
  }
  emit(top, { doubleSided: true });
}

export function landmarks(k) {
  herd(k);
  habitat(k);
  roots(k);
  bones(k);
  umbrellas(k);
  baobabTrunk(k);
}
