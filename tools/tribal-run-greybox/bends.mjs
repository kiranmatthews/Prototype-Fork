// Two long carved turns separate the full spin in the well from the turns through the trees.
import { Body, range, smooth, n2 } from '../ripcord-river-greybox/kit.mjs';
import { C, sample } from './course.mjs';

export const inlay = [
  [604, 0], [615, -0.54], [629, -3.6], [640, -3.6], [676, 0], [695, 0],
];

// Guide a carve into a one-dimensional piece of road. The wall path lets a
// rider carrying too much lateral speed slide along it, even in a hard turn.
export function guide(c, nm, a, b, w, signs = [-1, 1]) {
  for (const sign of signs) {
    const P = s => c.p(s, sign * (w(s) + 0.4), -9);
    const p = P(a);
    c.put({
      t: 'wallpath',
      nm,
      p,
      containment: true,
      invisible: true,
      w: 0.8,
      rise: 30,
      pts: range(a, b, 1.7).map(s => {
        const [x, y, z] = P(s);
        return [n2(x - p[0]), n2(z - p[2]), 0, n2(y - p[1])];
      }),
    });
  }
}

function bowl(c) {
  const a = 625,
    b = 713;
  const bendWeight = s => smooth((s - a) / 19) * smooth((b - s) / 21);
  const h = s => -15 - 4 * smooth((s - 636) / 66);
  const w = s =>
    sample(
      [
        [625, 7], [660, 8.8], [680, 6.8], [705, 6.5],
      ],
      s,
    );
  const y = (s, u) => h(s) + bendWeight(s) * (0.064 * Math.max(0, -u - 1.6) ** 2 + 0.024 * Math.max(0, u - 2) ** 2);
  c.road('Conch · west bank', a, b, 16, {
    edge: s => [-w(s), w(s)],
    y,
    depth: 4,
    cols: 11,
    ds: 1.4,
    color: C.stone,
    sideColor: C.deep,
  });

  const band = new Body('Conch · copper lip');
  for (const sign of [-1, 1]) {
    const line = s => sign * (w(s) - 0.32);
    c.paint(
      'Rim of the conch',
      range(a, b, 1.3).map(s => [s, line(s)]),
      0.38,
      C.red,
      { y, lift: 0.068 },
    );
    for (const s of range(a + 1, b - 1, 3.7)) {
      const u = line(s);
      band.box(c.p(s, u, -0.5, y(s, u)), [1, 1.06, 1.33], c.yaw(s), C.side);
      band.box(c.p(s, u, -0.4, y(s, u)), [1.08, 0.31, 0.82], c.yaw(s), C.gold);
    }
  }
  c.put(band.emit({ castShadow: false }));
  const chevrons = new Body('Conch · this way');
  for (const s of range(644, 698, 8)) {
    for (const sign of [-1, 1]) {
      const u = sign * 1.1;
      chevrons.box(c.p(s, u, -0.014, y(s, u)), [2.76, 0.19, 0.36], c.yaw(s) + sign * 31, C.gold);
    }
  }
  c.put(chevrons.emit({ castShadow: false }));
  return h;
}

export function westTurn(c) {
  c.scene(625, 'The long brass turn');
  const h = bowl(c);
  // Take the outside for a rising brass line. A mistake comes down on the bank,
  // with time to line up the first landing.
  const u = s =>
    sample(
      [
        [633, -3.6], [651, -4.4], [663, -2.85], [679, -1.7],
      ],
      s,
    );
  const high = s =>
    h(s) +
    sample(
      [
        [632, 1.12], [646, 1.36], [659, 1.66], [679, 1.08],
      ],
      s,
    );
  c.bar('The curl above the bank', 631, 679, high, u);
  c.row(651, u, 5, 'Copper seam', high);
  c.fruitAt('Find the brass seam', 623, 647, 4, u, 1, high);
  c.fruitAt('Follow the rim', 655, 697, 4.8, 0.45, 1, h);
  // Reverse the camber as the conch unwinds. The damp trough returns
  // the board from the outer wall and runs flat under the checkpoint.
  const runout = (s, u) =>
    -19 + smooth((s - 713) / 8) * smooth((732 - s) / 8) * (0.132 * u + 0.06 * u * u);
  c.road('East gallery', 713, 732, 13, {
    y: runout,
    cols: 14,
    ds: 1,
    color: C.ice,
    sideColor: C.deep,
    extra: { slip: true, slipGravity: 1.5, iceGrip: 0.85 },
  });
  for (const sign of [-1, 1])
    c.paint('Return seam', range(713, 732, 1).map(s => [s, sign * 6.18]), 0.34, C.red, { y: runout, lift: 0.08 });
  c.slab('East gallery', 732, 754, 13, -19);
  c.check(732, 'The broken keys', -19);
}

// Take the short wet flume for time, or swing high onto the canopy side
// for the boxes. Both exit at the same height on the quay.
export const outside = [
  [1370, 0], [1396, 2.6], [1416, 5], [1430, 6.5], [1458, 7.3], [1472, 6.1], [1494, 1.2], [1509, 0],
];
export const inside = [
  [1370, 0], [1391, -1.1], [1409, -4.1], [1445, -5.5], [1463, -5.2], [1477, -2.5], [1500, 0],
];

export function eastTurn(c) {
  c.scene(1370, 'The conch · daylight');
  const distance = s => smooth((s - 1407) / 26) * smooth((1485 - s) / 26);
  const centre = s => -13 - 4 * smooth((s - 1421) / 59);
  const outer = s => sample(outside, s),
    inner = s => sample(inside, s);
  const edges = (s, e) =>
    e < 0 ? [-8 - 2 * distance(s), 1 - 3.2 * distance(s)] : [1 + 2.4 * distance(s), 8 + 4 * distance(s)];
  const surface = (s, u, e) => {
    const bank = e < 0 ? Math.max(0, -u - 6) ** 2 * 0.095 : Math.max(0, u - 6.7) ** 2 * 0.103;
    return centre(s) + distance(s) * ((e < 0 ? -2.65 : 1.7) + bank);
  };
  const road = (e, a, b, wet = false) => {
    const y = (s, u) => surface(s, u, e);
    c.road(e < 0 ? (wet ? 'The short chute' : 'Cut through') : 'Run high on the rim', a, b, 8, {
      y,
      edge: s => edges(s, e),
      cols: 6,
      ds: 1.16,
      color: e < 0 && wet ? C.ice : C.stone,
      sideColor: e < 0 ? C.deep : C.side,
      depth: 2.28,
      extra: wet ? { slip: true, iceGrip: 0.78, slipGravity: 0.52 } : {},
    });
    for (const k of [-1, 1]) {
      const edge = s => edges(s, e)[k < 0 ? 0 : 1] - k * 0.35;
      c.paint(
        'The split in the shell',
        range(a, b, 1.29).map(s => [s, edge(s)]),
        0.43,
        k === e ? C.gold : C.red,
        { y, lift: 0.09 },
      );
    }
  };
  c.slab('Foot of the shell', 1390, 1407, 16, -13);
  road(-1, 1407, 1420);
  road(-1, 1420, 1467, true);
  road(-1, 1467, 1485);
  road(1, 1407, 1485);
  c.fruitAt('Under the lip', 1380, 1480, 5.3, inner, 1, s => surface(s, inner(s), -1));
  c.fruitAt('On the ear', 1391, 1484, 5.3, outer, 1, s => surface(s, outer(s), 1));
  c.foe('spiker', 'Edge of the shell', 1441, outer(1441), { range: 0.6, terrainSupports: true });
  c.row(1456, outer, [2, 3, 2], 'Out on the ear', s => surface(s, outer(s), 1));
  const body = new Body('The conch · split ribs');
  for (const s of range(1411, 1483, 5.1)) {
    const h = surface(s, outer(s), 1);
    body.box(c.p(s, outer(s), -2.23, h), [8 + distance(s) * 1.85, 1.24, 0.98], c.yaw(s), C.dark);
    const u = edges(s, 1)[1];
    body.box(c.p(s, u, -1.26, surface(s, u, 1)), [0.85, 2.86, 1.29], c.yaw(s), C.side);
    body.box(c.p(s, u, -0.26, surface(s, u, 1)), [1.06, 0.56, 1.43], c.yaw(s), C.gold);
  }
  c.put(body.emit({ castShadow: false }));
  c.slab('Lower quay', 1485, 1537, 16, -17);
  c.check(1514, 'The water stair', -17);
}
