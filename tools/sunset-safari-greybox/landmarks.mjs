import { Body, C } from './kit.mjs';
import { arc, arrow } from './markings.mjs';

// A simple post and beam identifies a change of pace. The feet remain
// outside the playable slab. Leave the skyline free over jumping lines.
function lintel(body, at, w, base, h, red = false) {
  for (const side of [-1, 1]) {
    const x = side * w / 2;
    body.box(at(x, (h + base) / 2), [1.42, h - base, 1.25], 0, C.dark, { taper: .84 });
    body.box(at(x, base + 1), [1.78, 2.4, 1.65], 0, C.clay);
    for (const y of [h - .3, h - 1.06]) body.box(at(x, y), [1.4, .29, 1.45], 0, red ? C.orange : C.gold);
  }
  body.box(at(0, h), [w + 4, .69, 1.25], 0, C.ledge);
  body.box(at(0, h + .5), [w + 4.72, .36, 1.57], 0, C.stone);
  body.box(at(0, h), [2.32, 2.32, 1.42], 0, C.clay, { roll: 45 });
  body.box(at(0, h), [1.48, 1.48, 1.49], 0, red ? C.orange : C.gold, { roll: 45 });
}

export function landmarks(k) {
  const { scene, emit, reach, p } = k;
  scene(69, 'Beyond the ford');
  reach(394, -316);
  const channel = new Body('Tracks, landing and lock');
  // Broad tracks cross the sand in the exact lanes used by the herd.
  for (const s of [57, 81]) for (let i = -5; i <= 5; i++) {
    const at = (x, z) => p(s + z + (i % 2 === 0 ? .69 : -.69), 20.824, i * 2.12 + x);
    arc(channel, at, .63, .63, 0, 360, C.stone, 7);
    for (const j of [-1, 0, 1]) arc(channel, (x, z) => at(x + .52 - Math.abs(j) * .09, z + .47 * j), .22, .22, 0, 360, C.clay, 6);
  }
  for (const [s, w, base, h] of [[113, 19, 13, 30], [246, 16, 9, 28], [447, 23, 2, 25]]) {
    lintel(channel, (u, y) => p(s, y, u), w, base, h);
  }
  for (const [s, y] of [[276, 18], [352, 12.5]]) {
    for (const d of [-1, 1]) {
      channel.box(p(s, y - 5, d * 10), [3, 21, 5], 0, C.ledge);
      for (const drop of [0, 2.7, 5.4]) channel.box(p(s, y - drop, d * 10), [3.4, .42, 5.45], 0, C.foam);
    }
  }
  for (const y of [15, 22, 29]) channel.box(p(476.8, y), [19, .78, .62], 0, C.stone);
  arc(channel, (x, y) => p(476.32, y + 21, x), 5.1, .71, 0, 360, C.gold);
  arrow(channel, (x, y) => p(476.25, y + 21, x), 0, 2.14, C.rim, true);
  emit(channel, { castShadow: false, doubleSided: true });

  scene(70, 'Reflection and home bank');
  reach(744, -787);
  const sun = new Body('Ripples · the final cascade');
  // The spray shifts towards the warm reflection as the valley opens.
  for (const [s, u, y, r, tint] of [[384, 0, -41, 7.8, C.foam], [396, -7.3, -51, 8.9, C.foam],
  [412.3, 1.9, -63, 9.3, '#f8cf76']]) {
    for (const side of [-1, 1]) {
      const a = side < 0 ? 180 : 0;
      arc(sun, (x, z) => p(s + z, y + .04, u + x), r, .38, a - 43, a + 34, tint, 12);
      arc(sun, (x, z) => p(s + z, y + .04, u + x), r + 1.6, .19, a - 28, a + 24, tint, 10);
    }
  }
  const pool = (x, z) => p(459 + z, -86.72, x);
  for (const r of [6.2, 7.6, 9.4, 11.1]) for (const a of [8, 137, 234]) {
    arc(sun, pool, r, .32, a, a + 83, r < 8 ? C.gold : C.foam, 18);
  }
  // Pick up the bands of the low sun in the water. They widen to mark
  // the safe destination of the dive and then break up towards the bank.
  for (let i = 0; i < 19; i++) {
    const s = 452.5 + i * 1.41;
    const width = 1.5 + Math.max(0, 6.25 - Math.abs(5 - i) * .65) + (i * 7 % 5) * .34;
    const gleam = (x, d) => p(s + d, -86.69, x + Math.cos(i * 2.1) * 1.07);
    const color = i % 3 === 0 ? '#fff4a4' : i % 2 === 0 ? '#ffba49' : '#ffdd69';
    sun.quad(gleam(-width, 0), gleam(width * .81, 0), gleam(width, .34), gleam(-width * .68, .34 + i % 3 * .19), color);
  }
  const sunPath = (u, v) => p(442.6 + v, -44.45, u);
  arc(sun, sunPath, 2.6, .35, 0, 360, C.gold);
  arrow(sun, sunPath, 90, 1.05, C.clay, true);
  arc(sun, (x, z) => p(504 + z, -85.98, x), 2.36, .31, 0, 360, C.leaf);
  for (const u of [-6.4, 6.4]) {
    const y = -86;
    sun.box(p(519, y - 4.2, u), [2, 17.9, 2], 0, C.clay, { taper: .75 });
    sun.box(p(519, y + 4.6, u), [2.1, .55, 2.1], 0, C.gold);
    sun.box(p(519, y + 5.6, u), [1.2, 1.2, 1.2], 0, C.rim, { roll: 45 });
  }
  emit(sun, { castShadow: false, doubleSided: true });
}
