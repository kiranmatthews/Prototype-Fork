import { smooth, range, Body } from '../ripcord-river-greybox/kit.mjs';
import { BOX, C, sample } from './course.mjs';
import { bridge, piece, frame, roundel, beam, plum, bark, cedar, clay, ink, flax, jade, enamel, cream } from './workshop.mjs';

export const turns = [
  [1514, 0], [1533, -3.8], [1548, -3.8], [1556, -6], [1575, 0], [1618, 0], [1649, -5.95], [1671, -5.95], [1706, 5.8],
  [1723, 5.8], [1751, 0], [1782, 0], [1952, 0], [1985, 0], [2003, -3.85], [2012, -3.75], [2024, 1.45], [2036, 0],
];

function fork(c, line) {
  c.scene(1514, 'Crosscurrent');
  c.slab('Twin piers', 1537, 1549, 16, -17);
  const grp = c.switchFor('The right-hand pier');
  const high = s =>
    sample(
      [
        [1545, 3.8], [1555, 6.2], [1576, 0],
      ],
      s,
    );
  const top = s =>
    -17 +
    sample(
      [
        [1543, 0.85], [1563, 2.65], [1579, 0.85],
      ],
      s,
    );
  const width = s =>
    sample(
      [
        [1549, 4.1], [1557, 3.5], [1579, 5.6],
      ],
      s,
    );
  const h = s => -17 - 0.7 * smooth((s - 1552) / 25);
  c.road('The low bough', 1549, 1579, 8, {
    edge: s => [line(s) - width(s), line(s) + width(s)],
    color: '#d6b78d',
    sideColor: plum,
    y: h,
  });
  bridge(c, 'Low bough · branches', 1549, 1579, s => width(s) * 2, h, { offset: line, skirt: 2.9 });
  c.object('speedpad', 'Climb the fork', 1530, 3.8, -16.94, {
    s: [5.6, 0.12, 4],
    yaw: c.yaw(1530),
    speed: 19,
    cycle: 0.4,
    boards: true,
  });
  c.bar('High bough', 1538, 1580, top, high);
  for (const s of [1524, 1535]) c.arrow(s, -17, high(s));
  c.fruitAt('Drop to the skin', 1526, 1576, 5, line, 1, h);
  c.fruitAt('Up to the switch', 1527, 1576, 6, high, 1, top);
  c.crate(1545, high(1545), { nm: 'Open the seed pods', y: top(1545), kind: 'bang', grp });
  c.row(1557, high, 5, 'Seed pods', top, { grp, outline: true });
  c.object('wall', 'Fork of the river', 1552, 0, -28, { s: [4.2, 16, 5.9], yaw: c.yaw(1552), color: plum, tex: 'solid' });
  c.drum('Crosscurrent', 1586, -18.93, 7, 21.8, { axis: 'x', amp: 2.2 });
  c.road('Branch landing', 1593, 1634, 19, { color: C.stone });
  c.check(1619, 'Canopy fork');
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
  c.scene(1619, 'Canopy weave');
  const bank = (s, u) =>
    c.y(s) + Math.max(0, Math.abs(u) - 7) ** 2 * 0.087 * smooth((s - 1634) / 23) * smooth((1745 - s) / 26);
  const width = s =>
    sample(
      [
        [1634, 9.5], [1656, 11.8], [1672, 11.8], [1687, 8.6], [1706, 11.9], [1721, 11.9], [1745, 8],
      ],
      s,
    );
  const edges = s => [-width(s), width(s)];
  for (const [a, b] of [
    [1634, 1690], [1690, 1745],
  ]) {
    c.road(a === 1634 ? 'The rising bough' : 'The falling bough', a, b, 23, {
      edge: edges,
      cols: 11,
      y: bank,
      sideColor: bark,
    });
  }
  for (const e of [-1, 1]) {
    c.paint(
      'Twisting grain',
      range(1634, 1745, 1.32).map(s => [s, e * (width(s) - 0.36)]),
      0.47,
      cedar,
      { y: bank, lift: 0.1 },
    );
  }
  c.object('speedpad', 'Up the root', 1630, 0, -15.94, {
    s: [13, 0.12, 4],
    yaw: c.yaw(1630),
    speed: 20,
    cycle: 0.45,
    boards: true,
  });
  for (const s of [1654, 1713]) {
    tree(c, s, Math.sign(line(s)));
    c.stack(s, line(s), 3, 'The inside of the turn');
    c.foe('grunt', 'The wide line', s, -6.5 * Math.sign(line(s)), { range: 1.5, terrainSupports: true });
  }
  c.fruitAt('Weave between the roots', 1632, 1744, 5.2, line);
  c.road('An open throat', 1745, 1796, 16);
  c.check(1763, 'Up the vines');
  // The bar overhangs the last 17 m of floor. The far end runs well
  // beyond the catch so there's time to steady the needle after the pop.
  c.object('speedpad', 'Send it up the vine', 1772, 0, -8.94, {
    s: [10, 0.12, 4],
    yaw: c.yaw(1772),
    speed: 23,
    cycle: 0.35,
    boards: true,
  });
  c.bar('Rising vine', 1779, 1842, s => c.y(s) + 0.9);
  c.arrow(1778, c.y(1778));
  c.arrow(1782, c.y(1782));
  // Let a late pop reach the first box from the side. Clipping its
  // underside stops the climb and strands the other two overhead.
  // Follow the uphill grade so a straight grind still clears the row.
  c.row(1811.4, 0, 3, 'Three above the vine', s => c.y(s) + 4.25);
  c.pop(1806, c.y(1806) + 0.9);
  c.fruitAt('First ascent', 1784, 1840, 6, 0, 1.95);
  c.road('Landing under the vine', 1815, 1839, 13, {
    y: s => c.y(s) - 1.1 * (1 - smooth((s - 1815) / 24)),
    color: '#c3cca5',
  });
  c.slab('Stepping off', 1839, 1888, 14, -5);
}

// The fling travels straight while the player and the board turn.
// On a miss the green switch at the crown can still clear this cluster.
function target(c) {
  const s = 2004,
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
  const post = frame(c, 2008, 1.09, -5.72);
  const keeper = new Body('Inner knuckle');
  c.object('wall', 'Inner knuckle', 2008, 1.09, -16, { s: [3.01, 14, 5.18], yaw: c.yaw(2008), color: enamel, tex: 'solid' });
  post.box(keeper, 0, 1, 0, 3.27, 5, 5.27, jade, { taper: 0.84 });
  post.box(keeper, 0, 2.8, 0, 3.36, 1.08, 5.34, plum);
  post.box(keeper, 0, 3.47, 0, 3.55, 0.38, 5.4, flax);
  roundel(keeper, post, 0, 1.4, -2.62, 1.51, [
    [1, 0.25, plum],
    [0.76, 0.22, cedar],
    [0.49, 0.32, flax],
  ]);
  piece(c, 2008, keeper);
}

function stair(c) {
  c.scene(1842, 'The water stair');
  c.check(1855, 'The drum stair', -5);
  c.edge(1888, 14, -5, false);
  c.fruitAt('First throw', 1860, 1885, 5, 0, 1, -5);
  c.drum('Low note', 1895, -7, 6.9, 21);
  c.fruitAt('Through the first rim', 1894, 1901, 3.5, 0, s => 6.6 - 0.14 * (s - 1897.5) ** 2, -7);
  c.bar('Middle note', 1903, 1932, -2.8);
  c.road('The saddle below', 1902, 1931, 11, { color: C.teal, y: s => -5.2 + 1.55 * smooth((s - 1907) / 22) });
  c.row(1917, 0, 4, 'Between beats', -2.8);
  c.drum('High note', 1938, -5, 6.95, 23);
  c.fruitAt('Through the second rim', 1939, 1947, 4, 0, s => 7.8 - 0.14 * (s - 1943) ** 2, -5);
  const bar = s => -0.2 - 2.55 * smooth((s - 1960) / 30);
  c.bar('Over the high pass', 1946, 1988, bar);
  c.fruitAt('Lower crossing', 1907, 1931, 6, 0, 1.05, -2.8);
  c.row(1955, 0, 3, 'Play it again', -0.2);
  // The low deck passes cleanly under the flier. On the brass line the
  // rider can spin it off the end of the curve towards a suspended target.
  c.object('enemy', 'Wing over the high pass', 1974, 0, bar(1974) + 1.1, {
    foe: 'airlane',
    range: 0.12,
    speed: 0,
    yaw: c.yaw(1974),
    aloft: true,
    wake: 29,
  });
  c.fruitAt('Over the pass', 1950, 1963, 6, 0, 1.1, bar);

  const deck = s =>
    sample(
      [
        [1945, -2.6], [1961, -1.7], [1996, -4.8], [2016, -6],
      ],
      s,
    );
  const away = s => sample(turns, s);
  c.road('Bend of the hand', 1945, 2016, 15, {
    edge: s => {
      const d = away(s) * 0.65;
      return [d - 7, d + 7];
    },
    color: '#d5d7b8',
    y: deck,
    sideColor: plum,
  });
  c.fruitAt('Through the hand', 1988, 2035, 4.9, away, 1, deck);
  target(c);
  c.slab('West landing', 2016, 2070, 16, -6);
  c.check(2045, 'The home run', -6);
}

export function canopy(c) {
  const line = s => sample(turns, s);
  fork(c, line);
  roots(c, line);
  stair(c);
}
