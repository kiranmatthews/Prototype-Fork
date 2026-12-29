import { C } from './kit.mjs';

function rideHome(k) {
  const { scene, water, ribbon, stripe, trail, row, rail, stack, cp } = k;
  scene(18, 'The last run of the sun');
  const skate = { color: C.ground, side: C.ledge, line: C.rim, sweptLanding: true, depth: 6.2, ds: 2 };
  // This high channel ends well before the first ford. The next
  // stretch shares XZ with the start, so use shallow reset volumes there.
  water(2002, 2163, 28, 57);
  // Pick up speed as soon as the crown widens, then roll flat across
  // the fallen bark. Lean the long left wall up out of that first dip.
  ribbon('Backlit limb', [[1996, 62.3, -10.4, 10.7], [2000, 61.94, -10.35, 10.15],
    [2006.8, 59.65, -9.35, 9.8], [2014, 59.65, -9.8, 10.25], [2020, 59.2, -11, 11.85, -.12],
    [2034, 56.5, -12.2, 13.1, -.26], [2047, 54.2, -12.8, 11.2, -.19],
    [2051.5, 54.15, -12.65, 15.6, -.13]], skate);
  // Split a single bank across its width. Match the height and cross
  // slope on both halves so a fast deck cannot hit a vertical seam.
  ribbon('Top of the cut', [[2051.5, 54.644, -12.65, 8, -.13],
    [2058, 54.2, -12.5, 9.4, -.045], [2068, 55.95, -10.2, 9.2]], { ...skate, openFront: true });
  row('On the ridge', 2010.2, 59.65, 0, 4);
  stripe(2068, 55.95, -.5, 19.2, C.orange, .94);
  // The low bank peels away first. It dives beneath the raised landing
  // and meets the far end of the opposite bank after the turn.
  ribbon('Undercut', [[2051.5, 52.80775, 8, 15.6, -.13], [2060, 51.3, 8.7, 18],
    [2073, 47.2, 8.75, 20, .06], [2088, 44.9, 11.75, 21.6, .1],
    [2102, 43.3, 12.55, 20.7], [2119, 45.4, 6.85, 14.45]],
    { ...skate, openFront: true, color: C.stone, side: C.clay, depth: 13 });
  ribbon('Across the light', [[2076.2, 53.55, -12.3, 9.35], [2087, 51, -12.7, 11.8, .18],
    [2100, 47.9, -12, 12.8, .24], [2110, 46, -11.6, 12, .14], [2119, 45.4, -10.55, 10.4]], skate);
  // The low route exits wider. Give the board a full turn to merge.
  ribbon('Runout', [[2119, 45.4, -10.55, 14.45], [2126, 45.4, -10.7, 13.25],
    [2135, 45.4, -10.6, 10.3]], { ...skate, openFront: true });
  // Bend back onto the bank early. The ground still turns under the
  // board while it drops from the tip, even with the stick released.
  const hair = [[2050, 56.2, -8.25], [2058, 56.8, -9.3], [2067, 58.4, -10.75],
    [2076, 59.05, -12.75], [2088, 55.25, -14.3], [2101, 49.25, -12.4],
    [2115, 46.9, -4.4], [2126.6, 45.85, -1.3]];
  rail('Whisker', hair);
  for (const [s, y, u] of hair) k.fruit(s, y + 1, u);
  stack('The lower cut', 2073.3, 47.2, 12.25, 3, 'life');
  trail([1995.3, 63.2], [2005.55, 61], [2018, 60.12], [2027, 59.8, 2.35], [2037, 56.7, 3.4],
    [2047, 55.1, .15], [2057, 55.1, -1.25], [2064.5, 56.3, -1.75], [2069, 58.3, -1.9],
    [2074.3, 59.1, -1.95], [2080, 56.9, .25], [2088, 52.6, 3.2],
    [2100, 49.15, 2.55], [2111, 46.93, .4], [2121, 46.3], [2131, 46.3]);
  trail([2044, 54.3, 7.35], [2052, 53.75, 10.6], [2061.4, 51.7, 12.5], [2082, 46.8, 15.45],
    [2093, 45.4, 15.95], [2105, 44.6, 15.15], [2117, 46, 10.2]);
  // A counter-slope spends the speed from the cut. At the top a
  // twist to the left reveals the first little foothold on the tail.
  ribbon('Tail brush', [[2135, 45.4, -10.6, 10.3], [2139, 45.94, -10, 10.35],
    [2145, 48.1, -9.45, 9.85], [2150, 48.1, -8.55, 8.6],
    [2156, 47.15, -7.7, 5.6, .14]], { ...skate, edges: false });
  cp(2147, 48.1);
}

function sunback(k) {
  const { scene, ribbon, crumble, step, stripe, stack, trail, foe, yaw, cp, add, spring, row } = k;
  scene(19, 'Up the tail');
  for (let s = 2159; s <= 2279; s += 24)
    add('pit', 'Below the back', s, 27.3, 0, { s: [64, 1, 31], yaw: yaw(s), invisible: true });
  const rock = { color: C.ground, side: C.ledge, depth: 5.4 };
  ribbon('Tail', [[2156, 47.15, -7.7, 5.6, .14], [2163, 44.85, -7.45, 1.2, .09],
    [2171, 42.65, -9.1, -3.5], [2179, 42.65, -9.15, -2.75]], { ...rock, color: C.rim, depth: 2.35 });
  stripe(2179, 42.65, -5.95, 6);
  crumble('Loose scales', 2184.4, 43.15, -3.1, 6.6, 5.7, .74);
  step('Tail knot', 2193.3, 43.95, 1.8, 8.85, 8.75, { side: C.ledge });
  stack('A turn in the tail', 2193.3, 43.95, 1.8, 2);
  ribbon('Spine', [[2200.35, 43.95, -.73, 7.85], [2206, 44.85, -3, 9.4], [2214, 44.85, -8.7, 10.65],
    [2225, 44.85, -10, 8.8]], rock);
  foe('Sunbird', 'airlane', 2209.4, 46.4, 2.85, 2.6, 2.7, { aloft: true, yaw: yaw(2209.4), wake: 14 });
  trail([2153, 48.53, -.2], [2161, 46.47, -1.2], [2168.5, 44, -5.35], [2176, 43.55, -6],
    [2180.3, 45.95, -5.3], [2184.4, 44.05, -3.1], [2189, 46.3, -.45],
    [2198.65, 47, 2.75], [2204.8, 45.55, 3.65], [2213, 45.75, .55]);
  cp(2216, 44.85, -.85);

  scene(20, 'The sun in the ear');
  // Both bounces use the same tray. The ordinary one drops into the
  // saddle. For the crystal hold Jump on contact and aim left.
  stripe(2225, 44.85, -3.4, 10.4, C.orange, .89);
  spring('The eardrum', 2228.55, 42.45, -3.4, 11.3, 7.6, 28);
  ribbon('Sunback · saddle', [[2234.4, 44.85, -11.85, 6.75], [2244, 44.85, -14.55, 8.5],
    [2256.3, 44.85, -15.05, 8.4], [2267, 43.9, -12.8, 6.2], [2274, 43.9, -8.4, 7.95]], { ...rock, depth: 4.45 });
  ribbon('Right ear · retry', [[2222, 44.81, 4.1, 9.65], [2230, 44.85, 4.2, 10.1], [2236, 44.81, 4.1, 9.25]],
    { color: C.stone, side: C.ledge, depth: 3.2 });
  const ear = { color: C.nest, side: C.leaf, depth: 1.65 };
  step('Ear · fold', 2236.6, 55.7, -6.15, 6.8, 7.4, ear);
  step('Ear · notch', 2244.75, 56.95, -10.75, 5.9, 6.15, ear);
  step('Ear · tip', 2253.7, 58.4, -12.15, 5.45, 5.9, ear);
  step('Ear · sun', 2261.9, 59.25, -8.85, 6.7, 6.2, { ...ear, color: '#ffda78' });
  add('crystal', 'The sun in the ear', 2261.9, 59.25, -8.85);
  trail([2220.7, 45.75, -2.35], [2224, 45.75, -3.4], [2228.55, 43.35, -3.4],
    [2230.3, 48.8, -2.45], [2233.2, 52.1, -1.2], [2237.3, 45.75, -.55],
    [2243, 45.75], [2249.9, 45.75, 1.35], [2257.5, 45.65, 2.1], [2264, 45.05, 1.1]);
  trail([2229.9, 49.4, -5.2], [2231.4, 54.1, -5.6], [2233.9, 57.65, -5.95], [2236.5, 56.6, -6.1],
    [2240.5, 59, -8.55], [2244.75, 57.85, -10.75], [2249.2, 60.35, -11.6],
    [2253.7, 59.3, -12.15], [2257.9, 61.45, -10.6], [2265.55, 58.7, -6.85], [2268, 53.3, -4.15]);
  row('In the saddle', 2270, 43.9, -.45, 4);
}

function tusks(k) {
  const { scene, cp, ribbon, stripe, trail, rail, pool, water, add, yaw, cache, shot } = k;
  scene(21, 'Follow the tusks');
  ribbon('Forehead', [[2274, 43.9, -8.4, 7.95], [2280.2, 42.6, -10.75, 11.4], [2285.4, 42.6, -9.3, 10.3]],
    { color: C.ground, side: C.ledge, depth: 9, line: C.rim });
  cp(2281.75, 42.6, .25);
  // Grinds leave the face on opposite sides. Between them the trunk
  // slopes down and curls back up over the diving pool.
  for (const d of [-1, 1]) {
    // The upsweep spends the speed gained on the fall. A flatter tip
    // throws a balanced rider right over the pool onto the dry bank.
    const way = [[2284.15, 43.3, 4.85 * d], [2288.25, 41.1, 7.9 * d],
      [2293.2, 35.35, 10.15 * d], [2296.65, 32.6, 10.6 * d], [2298.4, 32.15, 10.6 * d],
      [2299.95, 32.55, 10.38 * d], [2301.45, 33.65, 10.05 * d],
      [2305, 36.9, 8.8 * d], [2308.45, 40.5, 7.6 * d]];
    rail(d < 0 ? 'Left tusk' : 'Right tusk', way, C.gold);
    ribbon('Ivory', way.map(([s, y, u], j) => {
      const w = 2.1 - j * .165;
      return [s, y - .64, u - w, u + w];
    }), { color: '#fff3c7', side: '#eab576', depth: 1.9, edges: false, sweptLanding: true });
    trail(...way.filter((_, i) => i !== 3 && i !== 5).map(([s, y, u]) => [s, y + 1.05, u]));
  }
  ribbon('Bridge of the trunk', [[2285.4, 42.6, -4.6, 4.85], [2295.4, 37.45, -3.2, 4.6],
    [2302, 33.45, -4.6, 3.7], [2306, 33.45, -4.9, 3.55], [2309, 34.05, -4.25, 4.35]],
    { color: C.ground, side: C.ledge, depth: 6.2, line: C.rim, sweptLanding: true });
  cache('Last load', 2303.3, 33.45);
  stripe(2309, 34.05, 0, 8.5, C.foam, 1);
  trail([2286, 43.2, .4], [2292.2, 39.95, .9], [2299.4, 35.95], [2308.7, 34.9], [2311.14, 31.46],
    [2312.93, 23.33], [2314.13, 16.4], [2315.93, 6]);
  shot('Look down into the sun pool', 2279, 2339, 17, 1.55, 17.85, 81.5, 61, 20, 96, 72);
  water(2278, 2356, -9.5, 56);
  // Leave deep water under both landings. Roll out almost flush with
  // the surface so a paddleboard can keep moving towards the gate.
  const sunPool = pool('The sun pool', [[2282, -11, 12], [2296, -17, 16.4], [2307, -19, 19],
    [2319, -17.6, 17.55], [2322, -17.6, 17.1], [2328.25, -13.75, 13.9, -1.18], [2333, -10.6, 11]], -.75, 2322, -.48);
  // A swimmer following the dive through the rings passes the last
  // two boxes before the shallows. The tusk lines land on either side.
  sunPool.afloat('In the sun pool', [2321.25, 1.55]);
  sunPool.afloat('In the sun pool', [2323.15, .45]);
  ribbon('Sunset Safari', [[2333, -.48, -10.6, 11], [2340, -.48, -9.6, 10.5], [2350, -.48, -10, 10]],
    { base: -11, color: C.ground, side: C.stone });
  trail([2319, -2.15], [2324, -1.06], [2328, -.84], [2332, .14], [2336, .42]);
  add('gate', 'Sunset Safari', 2342, -.48, 0, { yaw: yaw(2342) });
}

export function falls(k) {
  rideHome(k);
  sunback(k);
  tusks(k);
}
