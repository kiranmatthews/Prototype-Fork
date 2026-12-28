import { smooth, range, Body } from '../ripcord-river-greybox/kit.mjs';
import { BOX, C, sample } from './course.mjs';
import { bridge, piece, frame, roundel, beam, plum, bark, cedar, clay, ink, flax, jade, enamel, cream } from './workshop.mjs';

export const turns = [
  [1414, 0], [1433, -3.8], [1448, -3.8], [1456, -6], [1475, 0], [1518, 0], [1549, -5.95], [1571, -5.95], [1606, 5.8],
  [1623, 5.8], [1651, 0], [1682, 0], [1852, 0], [1885, 0], [1903, -3.85], [1912, -3.75], [1924, 1.45], [1936, 0],
];

function fork(c, line) {
  c.scene(1414, 'Crosscurrent');
  c.slab('Twin piers', 1437, 1449, 16, -17);
  const grp = c.switchFor('The right-hand pier');
  const high = s =>
    sample(
      [
        [1445, 3.8], [1455, 6.2], [1476, 0],
      ],
      s,
    );
  const top = s =>
    -17 +
    sample(
      [
        [1443, 0.85], [1463, 2.65], [1479, 0.85],
      ],
      s,
    );
  const width = s =>
    sample(
      [
        [1449, 4.1], [1457, 3.5], [1479, 5.6],
      ],
      s,
    );
  const h = s => -17 - 0.7 * smooth((s - 1452) / 25);
  c.road('The low bough', 1449, 1479, 8, {
    edge: s => [line(s) - width(s), line(s) + width(s)],
    color: '#d6b78d',
    sideColor: plum,
    y: h,
  });
  bridge(c, 'Low bough · branches', 1449, 1479, s => width(s) * 2, h, { offset: line, skirt: 2.9 });
  c.object('speedpad', 'Climb the fork', 1430, 3.8, -16.94, {
    s: [5.6, 0.12, 4],
    yaw: c.yaw(1430),
    speed: 19,
    cycle: 0.4,
    boards: true,
  });
  c.bar('High bough', 1438, 1480, top, high);
  for (const s of [1424, 1435]) c.arrow(s, -17, high(s));
  c.fruitAt('Drop to the skin', 1426, 1476, 5, line, 1, h);
  c.fruitAt('Up to the switch', 1427, 1476, 6, high, 1, top);
  c.crate(1445, high(1445), { nm: 'Open the seed pods', y: top(1445), kind: 'bang', grp });
  c.row(1457, high, 5, 'Seed pods', top, { grp, outline: true });
  c.object('wall', 'Fork of the river', 1452, 0, -28, { s: [4.2, 16, 5.9], yaw: c.yaw(1452), color: plum, tex: 'solid' });
  c.drum('Crosscurrent', 1486, -18.93, 7, 21.8, { axis: 'x', amp: 2.2 });
  c.road('Branch landing', 1493, 1534, 19, { color: C.stone });
  c.check(1519, 'Canopy fork');
}

function tree(c, s, side) {
  const b = new Body('Heartwood');
  const f = frame(c, s, -side * 1.08);
  c.object('wall', 'Forked trunk', s, -side * 1.08, c.y(s) - 4, { s: [5.5, 21, 9.4], yaw: f.yaw, color: bark, tex: 'solid' });
  f.box(b, 0, 3, 0, 6.06, 14, 9.8, bark, { taper: 0.87 });
  f.box(b, 0, 10.4, 0, 5.81, 3.6, 8.93, plum);
  f.box(b, 0, 12.45, 0, 6.14, 0.72, 9.51, clay);
  for (const k of [-1, 1]) {
    f.box(b, k * 1.77, 1.22, -5.03, 1.22, 6.41, 1.03, plum, { roll: k * 6, taper: 0.55 });
    beam(b, f.at(k, 11), f.at(k * 7, 14, -2.4), 2.27, 2.43, cedar);
    beam(b, f.at(k * 7, 14, -2.4), f.at(k * 11, 20.4, -2.92), 1.95, 1.99, bark);
    beam(b, f.at(k * 7, 14, -2.4), f.at(k * 14, 17.4, 1.42), 1.36, 1.2, bark);
    f.box(b, k * 9.1, 17.15, -2.6, 2.61, 0.72, 2.4, flax, { roll: -k * 31 });
  }
  f.box(b, 0, 6.82, -4.6, 5.35, 2.65, 1.07, clay);
  roundel(b, f, 0, 6.82, -5.21, 1.91, [
    [1, 0.33, plum],
    [0.8, 0.24, jade],
    [0.56, 0.32, flax],
  ]);
  for (const e of [-1, 1]) f.box(b, side * 0.18, 6.83 + e * 0.31, -6.32, 1.25, 0.39, 0.21, ink, { roll: -side * e * 35 });
  piece(c, s, b);
}

function roots(c, line) {
  c.scene(1519, 'Canopy weave');
  const bank = (s, u) =>
    c.y(s) + Math.max(0, Math.abs(u) - 7) ** 2 * 0.087 * smooth((s - 1534) / 23) * smooth((1645 - s) / 26);
  const width = s =>
    sample(
      [
        [1534, 9.5], [1556, 11.8], [1572, 11.8], [1587, 8.6], [1606, 11.9], [1621, 11.9], [1645, 8],
      ],
      s,
    );
  const edges = s => [-width(s), width(s)];
  for (const [a, b] of [
    [1534, 1590], [1590, 1645],
  ]) {
    c.road(a === 1534 ? 'The rising bough' : 'The falling bough', a, b, 23, {
      edge: edges,
      cols: 11,
      y: bank,
      sideColor: bark,
    });
  }
  for (const e of [-1, 1]) {
    c.paint(
      'Twisting grain',
      range(1534, 1645, 1.32).map(s => [s, e * (width(s) - 0.36)]),
      0.47,
      cedar,
      { y: bank, lift: 0.1 },
    );
  }
  c.object('speedpad', 'Up the root', 1530, 0, -15.94, {
    s: [13, 0.12, 4],
    yaw: c.yaw(1530),
    speed: 20,
    cycle: 0.45,
    boards: true,
  });
  for (const s of [1554, 1613]) {
    tree(c, s, Math.sign(line(s)));
    c.stack(s, line(s), 3, 'The inside of the turn');
    c.foe('grunt', 'The wide line', s, -6.5 * Math.sign(line(s)), { range: 1.5, terrainSupports: true });
  }
  c.fruitAt('Weave between the roots', 1532, 1644, 5.2, line);
  c.road('An open throat', 1645, 1696, 16);
  c.check(1663, 'Up the vines');
  // The bar overhangs the last 17 m of floor. The far end runs well
  // beyond the catch so there's time to steady the needle after the pop.
  c.object('speedpad', 'Send it up the vine', 1672, 0, -8.94, {
    s: [10, 0.12, 4],
    yaw: c.yaw(1672),
    speed: 23,
    cycle: 0.35,
    boards: true,
  });
  c.bar('Rising vine', 1679, 1742, s => c.y(s) + 0.9);
  c.arrow(1678, c.y(1678));
  c.arrow(1682, c.y(1682));
  // The board climbs under each box. Leave the rider's head room to
  // clear the far edge on a plain grind. The pop is the crystal rehearsal.
  for (let i = 0; i < 3; ++i) {
    const s = 1710 + BOX * i;
    c.crate(s, 0, { nm: 'Three above the vine', y: c.y(s) + 4.25 });
  }
  c.pop(1706, c.y(1706) + 0.9);
  c.fruitAt('First ascent', 1684, 1740, 6, 0, 1.95);
  c.road('Landing under the vine', 1715, 1739, 13, {
    y: s => c.y(s) - 1.1 * (1 - smooth((s - 1715) / 24)),
    color: '#c3cca5',
  });
  c.slab('Stepping off', 1739, 1788, 14, -5);
}

// The fling travels straight while the player and the board turn.
// On a miss the green switch at the crown can still clear this cluster.
function target(c) {
  const s = 1904,
    f = frame(c, s, -10.6, -3.67, 90);
  const b = new Body('Pinwheel · supporting fork');
  const mark = new Body('Pinwheel · gong');
  const pivot = f.at(0, 1.77, 2.36);
  roundel(
    mark,
    f,
    0,
    1.77,
    2.36,
    4.66,
    [
      [1, 0.43, enamel],
      [0.92, 0.41, clay],
      [0.83, 0.14, flax],
      [0.77, 0.12, bark],
      [0.68, 0.12, ink],
    ],
    20,
  );
  for (let i = 0; i < 12; i++) {
    const a = (Math.PI / 6) * i;
    f.box(mark, Math.sin(a) * 4.04, 1.77 + Math.cos(a) * 4.04, 1.31, 0.49, 0.57, 0.27, cream, { roll: -30 * i });
  }
  piece(c, s, mark, { origin: pivot, turning: { axis: [1, 0, 0], speed: -15 } });
  f.box(b, 0, -5.44, 3, 3.3, 16, 3.38, enamel);
  f.box(b, 0, -1.65, 2.94, 4.45, 1.9, 3.97, jade);
  for (const sign of [-1, 1]) {
    f.box(b, sign * 2.98, -6.14, 2.92, 1.26, 14.81, 1.63, bark, { roll: sign * -6 });
    beam(b, f.at(sign * 2.61, -1.1, 2.24), f.at(sign * 1.78, -0.77, 0), 0.6, 0.73, cedar);
  }
  piece(c, s, b);
  // A flat 3 by 3 face normal to the shot. Use the world axes of the
  // cartons, not the oblique bank beneath them.
  c.put({
    t: 'platform',
    nm: 'Pinwheel · striking plate',
    p: f.at(0, -0.62, 0.05),
    s: [2.05, 1.24, 4.58],
    tex: 'solid',
    color: cedar,
  });
  for (let i = -1; i <= 1; i++)
    for (let j = 0; j < 3; j++) {
      const kind = i === 0 && j === 1 ? 'nitro' : i === 0 && j === 2 ? 'life' : 'wood';
      c.put({ t: 'crate', kind, p: f.at(i * BOX, j * BOX, 0), nm: 'Knock out the centre' });
    }
  // Half of the finger points toward the outside porch. The other half
  // marks the sheltered return from the lower saddle.
  const post = frame(c, 1908, 1.09, -5.72);
  const keeper = new Body('Inner knuckle');
  c.object('wall', 'Inner knuckle', 1908, 1.09, -16, { s: [3.01, 14, 5.18], yaw: c.yaw(1908), color: enamel, tex: 'solid' });
  post.box(keeper, 0, 1, 0, 3.27, 5, 5.27, jade, { taper: 0.84 });
  post.box(keeper, 0, 2.8, 0, 3.36, 1.08, 5.34, plum);
  post.box(keeper, 0, 3.47, 0, 3.55, 0.38, 5.4, flax);
  roundel(keeper, post, 0, 1.4, -2.62, 1.51, [
    [1, 0.25, plum],
    [0.76, 0.22, cedar],
    [0.49, 0.32, flax],
  ]);
  piece(c, 1908, keeper);
}

function stair(c) {
  c.scene(1742, 'The water stair');
  c.check(1755, 'The drum stair', -5);
  c.edge(1788, 14, -5, false);
  c.fruitAt('First throw', 1760, 1785, 5, 0, 1, -5);
  c.drum('Low note', 1795, -7, 6.9, 21);
  c.fruitAt('Through the first rim', 1794, 1801, 3.5, 0, s => 6.6 - 0.14 * (s - 1797.5) ** 2, -7);
  c.bar('Middle note', 1803, 1832, -2.8);
  c.road('The saddle below', 1802, 1831, 11, { color: C.teal, y: s => -5.2 + 1.55 * smooth((s - 1807) / 22) });
  c.row(1817, 0, 4, 'Between beats', -2.8);
  c.drum('High note', 1838, -5, 6.95, 23);
  c.fruitAt('Through the second rim', 1839, 1847, 4, 0, s => 7.8 - 0.14 * (s - 1843) ** 2, -5);
  const bar = s => -0.2 - 2.55 * smooth((s - 1860) / 30);
  c.bar('Over the high pass', 1846, 1888, bar);
  c.fruitAt('Lower crossing', 1807, 1831, 6, 0, 1.05, -2.8);
  c.row(1855, 0, 3, 'Play it again', -0.2);
  // The low deck passes cleanly under the flier. On the brass line the
  // rider can spin it off the end of the curve towards a suspended target.
  c.object('enemy', 'Wing over the high pass', 1874, 0, bar(1874) + 1.1, {
    foe: 'airlane',
    range: 0.12,
    speed: 0,
    yaw: c.yaw(1874),
    aloft: true,
    wake: 29,
  });
  c.fruitAt('Over the pass', 1850, 1863, 6, 0, 1.1, bar);

  const deck = s =>
    sample(
      [
        [1845, -2.6], [1861, -1.7], [1896, -4.8], [1916, -6],
      ],
      s,
    );
  const away = s => sample(turns, s);
  c.road('Bend of the hand', 1845, 1916, 15, {
    edge: s => {
      const d = away(s) * 0.65;
      return [d - 7, d + 7];
    },
    color: '#d5d7b8',
    y: deck,
    sideColor: plum,
  });
  c.fruitAt('Through the hand', 1888, 1935, 4.9, away, 1, deck);
  target(c);
  c.slab('West landing', 1916, 1970, 16, -6);
  c.check(1945, 'The home run', -6);
}

export function canopy(c) {
  const line = s => sample(turns, s);
  fork(c, line);
  roots(c, line);
  stair(c);
}
