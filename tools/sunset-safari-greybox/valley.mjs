import { C } from './kit.mjs';

function ribs(k) {
  const { scene, water, ribbon, p, add, step, cp, stripe, trail, cache, foe } = k;
  scene(14, 'Ribs of the gorge');
  water(1499, 1590, -6, 55);
  ribbon('Gully', [[1498, 10, -7.4, 8], [1513, 6, -9.15, 10.2], [1523, 4, -12, 10.8],
    [1544, 4, -11.6, 11.2], [1563, 4, -10, 10], [1575, 5.7, -9, 9]], { base: -7, color: C.stone, side: C.clay });
  // The stone runs below the ribs. It overtakes a runner halfway
  // through the curve and rolls out over the left bank.
  const path = [[1494, 10, 0], [1498, 10, 0], [1505, 8.1, 0], [1513, 6, 0],
    [1523, 4, -.3], [1531, 4, .45], [1539, 4, .1], [1547, 4, -.65], [1554, 4, -1.8],
    [1560, 4, -4.55], [1564, 4, -8.6], [1567, 3.25, -13.5], [1572, -9.5, -24]];
  add('stone', 'Down the gully', ...path[0], {
    radius: 3.85, speed: 18.4, pts: path.map(v => p(...v)),
    cue: { by: 'runner', zone: [...p(1514, 7), 17, 26, 15], delay: .87, quake: .22 },
  });
  for (let j = 0; j < 4; j++) {
    const s = 1505.5 + j * .96;
    k.box('In its path', s, 10 - (s - 1498) * 4 / 15, -.3);
  }
  for (const d of [-1, 1]) {
    const l = 7.1 * d;
    ribbon('Rib foot', [[1516.5, 5.3, l - 2.55, l + 2.55], [1527, 6.4, l - 2.4, l + 2.55],
      [1536, 6.4, l - 2.7, l + 2.7]], { color: C.rim, side: C.stone, base: 2 });
    step('Loose molar', 1543.4, 6.6, l, 6.9, 10.68, { color: C.rim, sides: 12, depth: 2.7 });
    stripe(1536, 6.4, l, 5.35);
    trail([1516.6, 6.4, d * 4.8], [1522.8, 6.85, d * 6.7], [1529, 7.3, l], [1535, 7.3, l],
      [1538.5, 9.3, l], [1543.4, 7.5, l], [1547.7, 7.1, d * 6.25]);
  }
  cache('Shade under the ribs', 1543.4, 6.6, -7.1);
  trail([1497.25, 10.9], [1503, 9.6], [1510.3, 7.6], [1555.8, 4.9, 1.15], [1562, 4.9], [1570, 5.9]);
  foe('After the stone', 'grunt', 1568.1, 4.73, 1, 2.2, 2.3, { wake: 10 });
  ribbon('Worn ivory', [[1575, 5.7, -9, 9], [1583, 6.85, -7, 6.1], [1591, 6.85, -6, 6]],
    { base: -7, color: C.rim });
  cp(1583.5, 6.85);
}

function treetops(k) {
  const { scene, water, spring, step, ribbon, glide, stripe, cache, stack, add, yaw, trail, cp, crumble } = k;
  scene(15, 'The umbrella trees');
  water(1590, 1746, -6, 55);
  stripe(1591, 6.85, 0, 9.6, C.orange);
  spring('Out of the gorge', 1594.5, 4.45, 0, 9.7, 7.25, 26);
  const leaf = { color: '#bbd68b', side: C.leaf, depth: 2.15, sides: 9 };
  const twigs = { color: C.rim, side: C.clay, depth: 1.85 };
  step('Low canopy', 1606, 10.2, -1.7, 16.2, 15.25, leaf);
  ribbon('Forking branch', [[1610, 10.16, -4.1, .6], [1618, 11.2, .2, 5.6], [1623, 11.2, 3.1, 8.2]], twigs);
  step('The near crown', 1631.8, 12.4, 6.7, 12.4, 12, leaf);
  step('The far crown', 1639.1, 14.1, -3.2, 10.8, 12.15, leaf);
  trail([1589, 7.75], [1594.1, 5.4], [1596.7, 11.6, -.4], [1599.5, 14, -1],
    [1604, 11.1, -1.7], [1610, 11.1, -1.8], [1615.5, 11.85, 1.65], [1622, 12.1, 5.1],
    [1625.45, 14.25, 6.35], [1630.25, 13.3, 6.7], [1634.9, 15.4, 1.1], [1639.1, 15, -3.2]);
  cache('The low nest', 1606.8, 10.2, -1.7);
  // From here the inside is a balance route. The outside line commits
  // to a diagonal across to another crown and a swaying bough.
  add('mover', 'Wind in the branches', 1650.8, 14, -5.1, {
    s: [8.2, .9, 8.65], axis: 'y', orbit: [2.4, .87], speed: 1.14, phase: 1.25, yaw: yaw(1651),
    amp: .56, spin: -23, tex: 'solid', color: C.gold, edgeGrinding: false,
  });
  step('Great acacia', 1663, 15.2, -3.1, 15.7, 15.35, leaf);
  ribbon('Thin branch', [[1636, 12.28, 5.35, 9.55], [1643.4, 12.15, 5.3, 9.4]], twigs);
  crumble('The loose nest', 1649.4, 12.75, 7.55, 5.7, 5.6);
  step('White nest', 1657.85, 13.86, 6.25, 6.25, 8.5, { ...leaf, color: C.nest });
  stack('Plover nest', 1657.85, 13.86, 6.25, 3, 'life');
  trail([1642, 15, -3.35], [1646.2, 17.3, -4.45], [1650.8, 15.2, -5.1],
    [1656, 17.2, -4.7], [1660, 16.1, -3.4], [1664.7, 16.1, -2.2]);
  trail([1641, 13.15, 7.4], [1645.5, 15.3, 7.6], [1649.7, 13.65, 7.65],
    [1653.3, 15.5, 7], [1660.6, 16.2, 3.05]);
  ribbon('Windblown', [[1669, 15.12, -7.5, -2.5], [1676, 14.25, -9, -4.3],
    [1683, 13.5, -9.3, -3.75]], twigs);
  glide('Swinging nest', 1689.35, 14, -5.3, 7.4, 8.2, 0, 0, 1.78, 1.22, .8);
  step('Inside branch', 1676.7, 16.1, 2.9, 6.35, 8.5, leaf);
  step('Inside tip', 1687.75, 17.35, 6.2, 7.15, 8.4, { ...leaf, color: C.nest });
  cache('Above the pool', 1687.75, 17.35, 6.2);
  step('Branch landing', 1699.7, 14.7, .1, 17.45, 14.5, leaf);
  trail([1669.5, 16, -5.25], [1676, 15.15, -6.7], [1682, 14.4, -6], [1685, 16.7, -5.8],
    [1689.8, 15, -5.3], [1695.1, 17.3, -2.9], [1699.7, 15.6]);
  trail([1672, 18, 1.7], [1676.7, 17, 2.9], [1682.35, 19.5, 4.6], [1687.75, 18.25, 6.2], [1693.6, 20.2, 4.55]);
  cp(1702.5, 14.7);
  // Between the last crown and the buttress the ground cups around
  // a spring. Root knees climb on the right, with a single unbroken
  // roll down the outside and back up to the base of the tree.
  ribbon('Root crown', [[1702.5, 14.69, -5.5, 5.65], [1707.25, 14.68, -6.15, 6.05]],
    { base: -6, color: C.leaf });
  const springPool = k.basin('Root spring', [
    [1707.17, -6.1, 6, 5.5, 17.1, 16.7], [1711.5, -11.8, 12.55, 5.5, 17.55, 17.2],
    [1716.8, -15.4, 15, 5.5, 16.35, 17.25, 1, .14],
    [1719.25, -15.25, 15.6, 5.5, 17.7, 9.45], [1723.55, -14.5, 15.35, 8.55, 17.2, 9.45],
    [1726.5, -13.85, 13.45, 11.05, 18.5, 18.25, 1, .12], [1730, -11.3, 10.45, 14.15, 20.25, 20.7],
    [1734, -7.15, 7.45, 17.75, 21.75, 20.9],
  ], 9.45, { id: 8, rise: 3.8, low: 3.55, high: 3.55, travel: 1.55, wake: 9.25, start: 'drain' },
  { feeds: [[1714, 25.5, 14.45, 4.5, 11.5], [1714, 24.6, -15.1, 3.6, 12.7]], speed: 4.1, river: -6 });
  k.gauges([[1711.95, 10.85], [1716.3, -13.75], [1725.7, 10.2]], 9.45, 13.25);
  ribbon('Down to the roots', [[1707.25, 14.68, -6.15, -.55], [1711.5, 12.9, -10.1, -3.8, -.28],
    [1716.5, 11.1, -12.8, -6.45, -.36], [1720.5, 11.15, -12.2, -6.2, -.32],
    [1725.5, 12.6, -11.1, -4.6, -.21], [1730, 15.42, -9.45, -2.95, -.16],
    [1734, 17.82, -7.15, .8]], { base: 3, color: C.rim, side: C.clay, ds: 1.35,
      sweptLanding: true, openFront: true });
  step('High knee', 1711.8, 13.68, 6.15, 7, 6.35, { vertical: true, depth: 10, color: C.nest });
  step('Low knee', 1719.8, 11.74, 7.35, 6.85, 6.2, { vertical: true, depth: 9, color: C.rim });
  step('Buttress knee', 1728.1, 14.25, 4.55, 7.45, 8.25, { vertical: true, depth: 10, color: C.nest });
  // At the crest this diagonal swings away from the outlet and into
  // the path of a late rider. The high knee remains a dry way out.
  springPool.afloat('Root tangle', [1715.85, 3.85], [1716.1, -3.85], [1715.95, -.7]);
  springPool.afloat('Root tangle', [1717.55, 2.85], [1717.8, -4.65], [1717.6, -1.55]);
  springPool.afloat('Root tangle', [1719.2, 1.35], [1719.65, -5.15], [1719.45, -2.7]);
  trail([1706.2, 15.6, -2.1], [1711, 13.88, -6.1], [1716, 12.1, -9.8], [1721, 12, -8.85],
    [1727.6, 14.83, -7.1], [1734, 18.65, -3.4]);
  trail([1706.6, 15.6, 2.9], [1712, 14.58, 6.15], [1716.6, 15.85, 7.35], [1719.8, 12.64, 7.35],
    [1724, 15.1, 5.7], [1728, 15.15, 4.5], [1731.4, 17.25, 1.4]);
}

function baobab(k) {
  const { scene, water, ribbon, step, cp, stripe, glide, trail, crumble, spring, foe, row, stack, cache } = k;
  const wood = { color: C.rim, side: C.clay, depth: 3.5, line: C.stone };
  const moss = { color: C.nest, side: C.leaf, depth: 2.3 };
  scene(16, 'Through the roots');
  water(1746, 2002, 3.4, 42);
  ribbon('Buttress root', [[1734, 17.75, -7.15, 7.45], [1735, 18, -7.05, 7.15], [1739.25, 18, -6.2, 5.7],
    [1745, 20.4, -7.9, 1.6]], { ...wood, base: -7, openFront: true, sweptLanding: true });
  row('At the root', 1737.3, 18, 0, 3);
  step('First bracket', 1752.3, 21.45, -4.15, 7.4, 8.55, { ...moss, depth: 4.6 });
  step('Second bracket', 1762.5, 22.35, .8, 8.1, 8.75, { ...moss, depth: 5.1 });
  ribbon('Entrance under the crown', [[1769.55, 22.8, -3.55, 7.65], [1782, 22.8, -6.35, 7.4],
    [1792, 27.65, -8.2, 4.75], [1799, 28.8, -7.9, 3.35], [1806.3, 28.8, -6.8, 3.6]], wood);
  cp(1774, 22.8, 1.3);
  trail([1735, 18.9, .4], [1743.65, 20.85, -2.7], [1746.3, 23.8, -3.45], [1752.3, 22.35, -4.15],
    [1757.85, 24.75, -1.3], [1762.5, 23.25, .8], [1767.3, 25.45, 1.6], [1771, 23.7, 1.45],
    [1780, 23.7, .9], [1786.35, 25.95, -.7], [1791.75, 28.65, -2.05], [1798, 29.65, -2.75], [1805, 29.7, -2.4]);
  foe('The root guard', 'grunt', 1798.85, 28.8, -2.7, 2, 2.3, { wake: 12 });
  stripe(1806.3, 28.8, -1.6, 8);
  ribbon('Winding root', [[1809, 29.45, -6.5, 3.5], [1817, 31.7, -5.15, 7.35], [1826, 31.7, -3.8, 9.35]], wood);
  cache('Above the cave', 1819.95, 31.7, .2);
  // Inside is much shorter but the dry knots shrink as they go up.
  ribbon('Outside groove', [[1826, 31.7, -3.8, 1.3], [1834, 32.9, -7.5, -1.2], [1843, 34.45, -9, -3.5]], wood);
  crumble('Flaking bark', 1847.7, 35.15, -6.25, 6.65, 6.2, .9);
  ribbon('Second groove', [[1852.45, 35.95, -8.8, -2.6], [1857, 36.5, -7.45, -.35],
    [1866, 39.6, -6.75, 3.45]], wood);
  step('Inside knot', 1833.8, 33.4, 7.6, 5.95, 6.45, moss);
  step('Above a hollow', 1846.1, 35, 9.7, 5.8, 6.35, moss);
  step('Over the bark', 1858.2, 37.2, 6.45, 6.75, 7.45, moss);
  stack('The hollow', 1846.1, 35, 9.7, 3, 'life');
  trail([1807.45, 32, -2.25], [1814, 31.8, -.75], [1824, 32.6, -1], [1830, 33.25, -2.9],
    [1837, 34.35, -5.4], [1842, 35.2, -6.2], [1844.65, 37.55, -6.25], [1847.6, 36, -6.25],
    [1851, 38.25, -5.8], [1856, 37.3, -4.1], [1863, 39.45, -2.55], [1868.7, 40.5, .6]);
  trail([1825, 32.6, 5.75], [1828.55, 35, 7.1], [1833.8, 34.3, 7.6], [1840.2, 36.85, 8.9],
    [1852.2, 38.45, 8.1], [1858.2, 38.1, 6.45], [1863.65, 40.6, 5.35], [1867, 40.5, 4.3]);
  ribbon('Far side', [[1866, 39.6, -6.75, 8.25], [1878, 39.6, -7.55, 8.75], [1886, 39.6, -5.4, 7.2]], wood);
  cp(1873.5, 39.6, 1.9);

  scene(17, 'Around the crown');
  stripe(1886, 39.6, 1, 9.55, C.orange);
  spring('Lift above the bark', 1889.4, 37.2, 1, 9.55, 7.25, 28);
  ribbon('Upper spiral', [[1895, 43, -4.8, 7], [1903, 43, -4.75, 7.9],
    [1915, 47.2, -6.6, 8.2], [1920.2, 47.2, -8.3, 7.65]], wood);
  cache('Under the crown', 1901, 43, 1.1);
  trail([1878.9, 40.5, 1.5], [1884.9, 40.5, 1.3], [1889, 38.15, 1.3], [1891.4, 44.2, .8],
    [1895, 47.35, .65], [1905.1, 44.6, .85], [1910, 46.35, 1.35], [1918, 48.1, 2.3]);
  // The long way changes sides as the camera comes back towards the valley.
  glide('Rising bracket', 1927, 48.78, 3.2, 7.9, 8.25, 0, .97, 0, 1.45, .45);
  ribbon('The rising seam', [[1934.3, 50.25, 1.1, 8.65], [1942, 52.55, -1.6, 9.4],
    [1951, 55.6, -8.75, 6.5], [1959, 55.6, -7, 5.6]], wood);
  step('Knot · lower', 1926.35, 48.75, -5.7, 6.85, 8.35, moss);
  step('Knot · middle', 1935, 50.4, -7.7, 6.65, 8.35, moss);
  step('Knot · upper', 1944.25, 52.4, -7.5, 6.8, 8.85, moss);
  stack('Open to the sky', 1935, 50.4, -7.7, 2);
  trail([1923.25, 50.6, 3], [1927, 51.35, 3.2], [1932.2, 53.75, 4.1], [1936.65, 51.8, 4.3],
    [1941.65, 53.55, 3.5], [1947.25, 55.35, 1.7], [1953, 56.5, -.8]);
  trail([1922, 50.25, -4.6], [1926.5, 49.65, -5.7], [1930.65, 52, -6.9], [1935, 51.3, -7.7],
    [1939.2, 53.25, -7.55], [1944.25, 53.3, -7.5], [1949, 56, -6.75]);
  step('Over the entrance', 1965.6, 57.1, -1.2, 9.45, 8.85, { ...moss, depth: 3.1 });
  ribbon('The last limb', [[1973, 58.1, -4.7, 7.55], [1985, 62.3, -8.4, 8.5],
    [1996, 62.3, -10.4, 10.7]], wood);
  trail([1958.4, 56.5, -1.1], [1960.6, 58.9, -1.35], [1965.6, 58, -1.2],
    [1969.9, 59.9, 0], [1974.8, 59.6, .2], [1981.4, 61.95, .65], [1987.9, 63.2]);
  cp(1989.5, 62.3);
}
export function valley(k) { ribs(k); treetops(k); baobab(k); }
