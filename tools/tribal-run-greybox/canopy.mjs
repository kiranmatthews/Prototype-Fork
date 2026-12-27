import { smooth } from '../ripcord-river-greybox/kit.mjs';
import { BOX, C, sample } from './course.mjs';

// Two approaches to a travelling drum. On the right, grinding through the switch
// builds a line of boxes in front of the rider. On the left, one broad swing.
export const turns = [[1414, 0], [1433, -3.8], [1448, -3.8], [1473, 0], [1518, 0],
  [1558, -5.6], [1570, -5.6], [1609, 5.6], [1622, 5.6], [1653, 0],
  [1695, 0], [1730, 0], [1760, 0]];
export function canopy(c) {
  c.scene(1414, '09  Crosscurrent');
  c.slab('Twin piers', 1437, 1449, 16, -17);
  const grp = c.switchFor('The right-hand pier');
  for (const sign of [-1, 1]) {
    const u = s => sign * sample([[1445, 3.8], [1455, 6], [1476, 0]], s);
    c.bar(sign === 1 ? 'The high part' : 'The low part', 1438, 1480, -16.15, u);
    c.arrow(1430, -17, u(1430)); c.arrow(1434, -17, u(1434));
    c.fruitAt('Pick a rim', 1426, 1476, 6, u, 1.9);
    if (sign > 0) {
      c.crate(1445, u(1445), { nm: 'Make the answer', y: -16.15, kind: 'bang', grp });
      for (let i = 0; i < 5; i++) {
        const s = 1455 + BOX * i;
        c.crate(s, u(s), { nm: 'The answer', y: -16.15, grp, outline: true });
      }
    }
  }
  c.object('wall', 'Fork of the river', 1452, 0, -28, { s: [4.4, 18, 6], color: C.dark, tex: 'solid' });
  c.drum('Crosscurrent', 1486, -18.7, 7, 21, { axis: 'x', amp: 2.2 });
  c.road('Branch landing', 1493, 1534, 19, { color: C.stone });
  c.check(1519, 'Canopy fork');
  c.scene(1519, '10  Canopy weave');
  const line = s => sample(turns, s);
  const bank = (s, u) => c.y(s) + Math.max(0, Math.abs(u) - 7) ** 2 * .09;
  c.road('The rising bough', 1534, 1590, 24, { cols: 9, y: bank });
  c.road('The falling bough', 1590, 1645, 24, { cols: 9, y: bank });
  for (const s of [1564, 1616]) {
    c.object('wall', 'Forked trunk', s, 0, c.y(s) - 4,
      { s: [5.8, 22, 10], yaw: c.yaw(s), color: C.side, tex: 'solid' });
    c.stack(s, line(s), 3, 'The inside of the turn');
    const side = -Math.sign(line(s));
    c.foe('grunt', 'The wide line', s, 6.5 * side, { range: 1.5, terrainSupports: true });
  }
  c.fruitAt('Weave between the roots', 1532, 1644, 6, line);
  c.road('An open throat', 1645, 1689, 16);
  c.check(1663, 'Up the vines');
  // The two rails curve with the branch, opening up a sightline to the jump
  // before the rise. The runout flattens well before the first launch.
  c.object('speedpad', 'Send it up the vine', 1672, 0, -8.94,
    { s: [8, .12, 4], yaw: c.yaw(1672), speed: 23, cycle: .35, boards: true });
  c.bar('Rising vine', 1679, 1742, s => c.y(s) + .9);
  // Pop off the rising bar into a floating row. Missing it leaves the same
  // permanent rail underneath. This is the second half of the final move.
  for (let i = 0; i < 3; i++) {
    const s = 1710 + BOX * i;
    c.crate(s, 0, { nm: 'Three above the vine', y: c.y(s) + 3.1 });
  }
  c.pop(1706, c.y(1706) + .9);
  c.fruitAt('First ascent', 1684, 1740, 6, 0, 1.95);
  c.slab('Stepping off', 1739, 1788, 14, -5);
  c.scene(1742, '11  The water stair');
  c.check(1755, 'The drum stair', -5);
  c.edge(1788, 14, -5, false);
  c.drum('Low note', 1795, -7, 6.9, 21);
  c.fruitAt('Through the first rim', 1794, 1801, 3.5, 0, s => 6.6 - .14 * (s - 1797.5) ** 2, -7);
  c.bar('Middle note', 1803, 1832, -2.8);
  c.row(1817, 0, 4, 'Between beats', -2.8);
  c.drum('High note', 1838, -5, 6.95, 23);
  c.fruitAt('Through the second rim', 1839, 1847, 4, 0, s => 7.8 - .14 * (s - 1843) ** 2, -5);
  c.bar('Over the high pass', 1846, 1923, s => -.2 - 5 * smooth((s - 1860) / 54));
  c.fruitAt('Lower crossing', 1807, 1831, 6, 0, 1.05, -2.8);
  c.row(1855, 0, 3, 'Play it again', -.2);
  c.fruitAt('Over the pass', 1851, 1920, 6, 0, 1.1, s => -.2 - 5 * smooth((s - 1860) / 54));
  c.slab('West landing', 1916, 1970, 16, -6);
  c.check(1945, 'The home run', -6);
}
