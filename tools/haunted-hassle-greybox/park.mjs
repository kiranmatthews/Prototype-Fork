import { dodgems, coldStore, flume, profile, terrace, bumpers } from './terraces.mjs';
import { at, C, ease, yaw, range, Body, smooth } from './track.mjs';
import { SWITCH_OFFSET, switchPedestal } from '../../src/levels/rail-switch.ts';

// The edges follow the lighting stripe up the camber. Only the lit ribbon
// and its coping are solid. The scaffold below them is out of play.
function bend(c, a, b, h0, h1, w, nm, lean, color = C.road, cuts = []) {
  const y = ease(a, b, h0, h1);
  const bank = (s) => {
    const camber = lean * Math.sin((Math.PI * (s - a)) / (b - a)) ** 2;
    return cuts.reduce((d, [start, end]) => d * smooth(Math.max(start - 8 - s, s - end) / 11), camber);
  };
  let from = a;
  for (const [left, right, name] of [...cuts, [b]]) {
    c.road(from, left, y, w, nm, { bank, color });
    for (const e of [-1, 1]) {
      const u = e * (w / 2 - 0.24);
      c.paint(
        nm + ' · outside line',
        range(from, left, 2).map((s) => [s, u]),
        0.27,
        e < 0 ? C.pink : C.mint,
        { y: (s) => y(s) + u * bank(s) },
      );
    }
    if (name) c.jump(left, right, y, { w, nm: name });
    from = right;
  }
  return Object.assign(y, { at: (s, u) => y(s) + bank(s) * u });
}
function pennant(c, s, y, u, nm, side) {
  const w = 5.4;
  c.item('platform', nm, s, y + 1.1, u, { s: [w, 3.6, 3.5], yaw: yaw(s), color: C.violet, tex: 'solid' });
  const b = new Body(nm + ' · lid');
  for (const e of [-1, 1])
    b.box(at(s - 1.81, y + 1.25 + e * 0.38, u), [1.85, 0.3, 0.12], yaw(s), C.gold, { roll: -side * e * 26 });
  c.put(b.emit());
}
function nitros(c, s, y, u, nm) {
  for (const dx of [-0.576, 0.576]) c.box(s + dx, y, u, nm, 'nitro');
}

export function fair(c) {
  dodgems(c);
  coldStore(c);
  flume(c);
  c.scene(1099, 'The black carousel');
  c.check(1099, 9, 'The black carousel');
  // Three raised keys curl around the organ. The floor comes back
  // level between them, leaving room to cross to the next ramp.
  for (const [a, b, s, e, h, top, drop] of [
    [1110, 1153, 1136, 1, 9, 11.7, 7.6],
    [1187, 1217, 1202, -1, 7.6, 10.1, 5.8],
    [1229, 1264, 1247, 1, 5.8, 8.2, 4.6],
  ]) {
    const up = profile(h, [a, s - 5, top], [s + 3, b, drop]);
    const down = profile(h, [a, s - 5, drop - 1.3], [s + 3, b, drop]);
    const keyboard = (u, y, nm, col) =>
      terrace(c, nm, a, b, Math.min(u * 8, 0), Math.max(u * 8, 0), y, col, { thick: 5.7 });
    keyboard(e, up, 'Carousel · ivory key', C.ivory);
    keyboard(-e, down, 'Carousel · organ pit', C.road);
    pennant(c, s, down(s), -e * 2.85, 'Carousel organ', e);
    c.stack(s, up(s), e * 3.3, 3, 'Brass ring');
    c.line(a + 2, s - 6, (z) => up(z) + 1.3, e * 3.3, 4.5, 'Ride the white key');
    c.line(s + 4, b, (z) => up(z) + 1.16, e * 3.3, 4, 'Down the return ramp');
  }
  c.road(1153, 1163, 7.6, 16, 'Organ · change sides');
  c.jump(1163, 1171, 7.6, { w: 16, nm: 'Leap at the organ' });
  c.landing(1171, 1187, 7.6, 16, 'Organ · cut left');
  c.road(1217, 1229, 5.8, 16, 'Carousel crossing');
  c.foe('sideswipe', 'Last car on the carousel', 1224, 5.8, -3.5, { range: 3, speed: 4, wake: 21 });
  c.road(1264, 1268, 4.6, 16, 'Out through the organ');
  c.jump(1268, 1278, 4.6, { to: 3.5, w: 16, nm: 'Over the missing horses' });
  c.road(1278, 1310, ease(1281, 1299, 3.5, 6.7), ease(1278, 1299, 16, 14), 'Exchange landing');
  c.scene(1300, 'The ticket exchange');
  c.check(1302, 6.7, 'Ticket exchange');
  const up = bend(c, 1310, 1370, 6.7, 3.4, 14, 'Around the calliope', -0.14, C.road);
  bumpers(c, up);
  const y = (s) => up(s) + 1.15;
  c.pad(1377, 3.4, 21, 'Exchange · express', 4.5, -2.6);
  c.rail(1319, 1370, y, -2.6, 'Exchange · ride the ticket punch');
  c.line(1318, 1335, (s) => y(s) + 0.95, -2.6, 4.5);
  c.groups.push({ id: 101, nm: 'The ticket punch · reveal the punched strip' });
  const punch = -2.6 - SWITCH_OFFSET.diagonal;
  // Clear the high bank by a metre so road seating leaves the box on its shelf.
  const bank = up.at(1343, punch);
  const shelf = Math.max(y(1343), bank + 1);
  c.put(switchPedestal('Ticket punch', at(1343, shelf, punch), bank - 0.1, yaw(1343), C.gold, C.ink));
  c.box(1343, shelf, punch, 'Ticket punch', 'bang', { grp: 101 });
  c.row(1353, y, -2.6, 6, 'Punch six on the return curve', { grp: 101, outline: true });
  c.foe('grunt', 'Bowl along the lower path', 1354, up.at(1354, 1.9), 1.9, { range: 2, speed: 2, wake: 21 });
  c.line(1362, 1390, (s) => up(s) + 1.25, ease(1362, 1390, -2.5, 0), 5);
  c.road(1370, 1439, 3.4, 14, 'Second show');
  c.road(1439, 1510, 3.4, ease(1439, 1490, 14, 5), 'Turn onto the arcade');
  c.line(1446, 1484, 4.6, 0, 4.5, 'Round the corner');
  // The rail curls back to the road behind the booth. Skaters who
  // miss the pad can follow the fence back towards the arcade.
  const wing = ease(1377, 1399, 0.5, 8.25);
  const taper = ease(1429, 1438.75, 8.25, 0.45);
  c.road(1377, 1429, 3.4, wing, 'Bonus queue', { u: (z) => 7 + wing(z) / 2, color: C.tread });
  c.road(1429, 1438.75, 3.4, taper, 'Queue return', {
    u: (z) => 7 + taper(z) / 2,
    step: 0.75,
    color: C.tread,
    extra: { groundSpeedLimit: 9 },
  });
  c.item('bonusplatform', 'The private booth', 1426.1, 3.4, 11.4, { to: at(1431, 3.51, 3.9) });
  c.bars(1414, 3.4, 6.2, C.red, 'Private booth · hop on', 11.4, [3, 0]);
  c.line(1372, 1412, 4.6, ease(1372, 1406, 1, 11.4), 4, 'Private booth');
  c.put({
    t: 'wallpath',
    nm: 'Private booth · queue fence',
    p: at(1399, 3.1, 15.16),
    pts: [
      [0, 0],
      ...range(1429, 1438.75, 0.75).map((s) => [taper(s) - 8.25, 1399 - s]),
    ],
    w: 0.55,
    rise: 1.3,
    containment: true,
    tex: 'solid',
    color: C.pink,
  });
}

// Two counterweighted roofs share the opening. They pass at the
// middle. Keep the red stripe on the cloth so it moves with the rider.
function awnings(c) {
  for (const e of [-1, 1]) {
    const u = e * 3.25;
    const name = e < 0 ? 'Port awning' : 'Starboard awning';
    const cloth = new Body(name);
    cloth.box([0, 0, 0], [6.5, 1, 34], 0, e < 0 ? C.tread : C.ivory);
    for (const k of [-1, 1]) {
      cloth.box([3.05 * k, 0.5, 0], [0.28, 0.025, 34], 0, k < 0 ? C.pink : C.mint);
    }
    for (const d of [0, 3, 6]) {
      const span = d ? 0.24 : 0.82;
      cloth.box([0, 0.5, d - 15.35], [5.65, 0.03, span + 0.3], 0, C.ink);
      cloth.box([0, 0.523, d - 15.35], [5.35, 0.02, span], 0, C.red);
    }
    for (const x of [-2.5, -1.25, 0, 1.25, 2.5]) cloth.box([x, 0, 17], [1.15, 0.9, 0.1], 0, x % 2.5 ? C.gold : C.pink);
    const [{ solid, ...part }] = cloth.emit({ origin: [0, 0, 0] });
    c.put({
      ...part,
      t: 'mover',
      p: at(2521, 9.15, u),
      s: [6.5, 1, 34],
      yaw: yaw(2521),
      axis: 'y',
      amp: 2.1,
      speed: 1.35,
      phase: e < 0 ? 0 : Math.PI,
    });
    c.line(2496, 2504, (t) => 11.03 + 1.15 * Math.sin(((t - 2496) / 10) * Math.PI), u, 3, 'Land on the lower roof');
    c.line(2539, 2547, (t) => 9.55 + 1.48 * Math.sin(((t - 2538) / 10) * Math.PI), u, 3, 'Lift off the awning');
    const winch = new Body(name + ' · counterweight');
    for (const end of [2508, 2536]) {
      winch.box(at(end, 2.8, e * 7.4), [0.82, 20, 0.82], yaw(end), C.ink);
      for (const h of [7.05, 11.25]) winch.box(at(end, h, e * 7.4), [1.1, 0.48, 1.1], yaw(end), C.gold);
    }
    c.put(winch.emit({ castShadow: false }));
  }
}

// The higher line climbs a mansard and catches a brass parapet.
// Below it the board cuts past the cars, dips, and kicks up again.
function parapet(c) {
  c.road(2546.8, 2572, ease(2546.8, 2554, 7, 8), 14, 'Awning run-out');
  const high = profile(8, [2572, 2595, 12.25], [2604, 2627, 9.25], [2658, 2680, 4]);
  const low = profile(8, [2572, 2599, 3.2], [2607, 2621, 5.1], [2653, 2678, 4]);
  for (const [a, b] of [
    [2572, 2632],
    [2642, 2680],
  ]) {
    terrace(c, 'Brass parapet', a, b, -8, -1.3, high, C.ivory, { thick: 10 });
    terrace(c, 'Under the tiles', a, b, -1.3, 8, low, C.road);
  }
  // The second roof wraps around the outside of the bend. Carry
  // a straight ollie wide into the bank and carve back down off it.
  const width = ease(2642, 2657, 4, 6.25);
  c.ground('Gutter · banked turn', 2642, 2680, {
    edge: (s) => [8, 8 + width(s)],
    color: C.tread,
    ds: 1,
    cols: 6,
    depth: 2,
    y: (s, u) => low(s) + Math.max(0, u - 8) ** 2 * 0.134,
  });
  c.line(2555, 2583, (s) => high(s) + 1.23, ease(2555, 2570, 0, -4.25), 4, 'Up the parapet');
  c.line(2578, 2598, (s) => low(s) + 1.2, 1.4, 4, 'Through the gutters');
  c.foe('sideswipe', 'One final shove', 2600, 3.2, 3.3, { range: 3.5, speed: 4, wake: 23 });
  c.pad(2597, 12.25, 25, 'Parapet · express', 4, -4.25);
  c.jump(2632, 2642, low, { w: 9.3, u: 3.35, nm: 'Skip the gutter' });
  c.jump(2632, 2642, high, { w: 6.7, u: -4.65, nm: 'Jump the parapet', fruit: false });
  const rail = (s) => high(s) + 1.3;
  c.rail(2607, 2671, rail, -4.25, 'Roof relay parapet');
  c.row(2649, rail, -4.25, 5, 'Five on the parapet');
  c.line(2606, 2625, (s) => rail(s) + 1, -4.25, 4, 'Above the broken roof');
  c.line(2660, 2684, (s) => high(s) + 1.6, ease(2667, 2684, -4.25, 0));
}

export function relay(c) {
  c.scene(2171, 'Coaster yard');
  // The train dives below the maintenance catwalk. The two lines
  // look across the same crossing, then feed a common landing.
  const fast = profile(7, [2176, 2197, 11], [2210, 2237, 6], [2256, 2275, 2]);
  const low = profile(7, [2176, 2204, 1.5], [2220, 2241, 4], [2256, 2275, 2]);
  c.road(2171, 2176, 7, ease(2171, 2176, 13, 16), 'Coaster platform');
  c.line(2128, 2166, 8.2, 0, 4.8, 'Round the signal tower');
  for (const [a, b] of [
    [2176, 2245],
    [2254, 2275],
  ]) {
    terrace(c, 'Signal cabin roof', a, b, 1.2, 8, fast, C.ivory, { thick: 5.5 });
    terrace(c, 'Rail cutting', a, b, -8, 1.2, low, C.road);
  }
  c.line(2168, 2196, (s) => fast(s) + 1.2, ease(2168, 2178, 0.6, 4.5), 4.8, 'Above the train');
  c.row(2202, fast, 4.5, 4, 'Stationmaster’s locker');
  c.foe('sideswipe', 'Race for the platform', 2210, 1.5, -3.5, { range: 3, speed: 4.7, wake: 21 });
  c.line(2197, 2226, 2.85, -1.6, 5, 'Under the signals');
  c.jump(2245, 2254, fast, { w: 6.8, u: 4.6, nm: 'Over the signal box' });
  c.jump(2245, 2254, low, { w: 9.2, u: -3.4, nm: 'Across the sleepers' });
  c.road(2275, 2292, 2, ease(2275, 2292, 16, 12), 'Signal box · forecourt');
  c.check(2288, 2, 'The switch yard');
  // A restart here begins below the descending approaches. Recover
  // the through speed on the flat before the climb starts.
  c.pad(2291.85, 2, 22, 'The points · rolling start', 9);
  const kicker = profile(2, [2294, 2307, 4.25]);
  c.road(2292, 2310, kicker, 12, 'The front car · kicker', { step: 1.25, color: C.tread });
  c.jump(2310, 2321, kicker, { w: 12, to: 2, nm: 'Over the points' });
  c.landing(2321, 2350, 2, 12, 'The points');
  c.foe('roadblock', 'Hop the raised barrier', 2343, 2, 0, { wake: 29 });
  c.stack(2343, 2, 4, 3, 'Around the right fender');
  c.scene(2350, 'The switch yard');
  c.road(2350, 2369, 2, 12, 'Motor pool');
  const hill = bend(c, 2369, 2460, 2, 10, 12, 'The chain lift', -0.14);
  c.pad(2364, 2, 24, 'Start the chain', 3.8, -2.8);
  c.rail(2371, 2434, (s) => hill(s) + 1.1, -2.8, 'Pass the live rails');
  c.line(2371, 2386, (s) => hill(s) + 2, -2.8);
  c.box(2398, hill(2398) + 1.1, -2.8, 'Jump the broken insulator', 'nitro');
  c.row(2425, (s) => hill(s) + 1.1, -2.8, 4, 'Tickets after the rail hop');
  c.foe('spiker', 'Ride the outer verge', 2411, hill.at(2411, 2), 2, { range: 2.25, speed: 2.8, wake: 23 });
  c.line(2436, 2459, (s) => hill(s) + 1.2, ease(2443, 2459, -2.6, 0));
  c.scene(2460, 'The roof relay');
  c.road(2460, 2496, 10, ease(2460, 2485, 12, 13), 'The first roof');
  c.check(2466, 10, 'The roof relay');
  c.stack(2482, 10, -2.9, 3, 'Peel the left awning');
  nitros(c, 2481, 10, 3.9, 'Live side of the awning');
  c.line(2469, 2478, 11.12, ease(2467, 2478, -0.5, -2.9), 3, 'Left for the tally');
  c.jump(2496, 2504, 10, { w: 13, to: 9.15, nm: 'Pick a descending awning', fruit: false });
  awnings(c);
  parapet(c);
  c.road(2680, 2710, 4, 12, 'Ice above the station', { color: C.tread, extra: { slip: true, iceGrip: 0.19 } });
  c.road(2710, 2724, 4, 12, 'Final dry strip');
  c.jump(2724, 2734, 4, { w: 12, nm: 'On to the crown' });
  c.landing(2734, 2745, 4, 12, 'Crown landing');
  c.scene(2745, 'Crown sweep');
  // The roofs step out on alternate sides of the track. A broad
  // overlap through the middle keeps a straight speed run possible.
  const gables = [
    [2779, -2.3],
    [2808, 2.3],
    [2848, -2.3],
  ];
  const crown = profile(4, [2758, 2773, 6.4], [2790, 2805, 8.8], [2827, 2842, 11.2]);
  const ridge = profile(0, [2756, 2774, -2.3], [2781, 2802, 2.3], [2825, 2845, -2.3], [2850, 2860, 0]);
  for (const [a, b] of [
    [2745, 2817],
    [2825, 2860],
  ]) {
    c.road(a, b, crown, 12, 'Over the gables', { u: ridge, step: 1.25, thick: 3.35 });
    for (const e of [-1, 1])
      c.paint(
        'Roof flashing',
        range(a, b, 1.25).map((s) => [s, ridge(s) + 5.72 * e]),
        0.34,
        e < 0 ? C.pink : C.mint,
        { y: crown },
      );
  }
  c.jump(2817, 2825, crown, { w: 12, u: ridge(2817), nm: 'Jump to the last gable' });
  c.check(2750, 4, 'The last climb');
  for (const [i, [s, u]] of gables.entries()) {
    c.stack(s, crown(s), u, 3, 'Gable ' + (i + 1));
    c.line(s - 17, s - 4, (z) => crown(z) + 1.08, ridge, 4.5, 'Ride the roof ridge');
  }
  c.scene(2860, 'Ghost train');
  c.road(2860, 2900, 11.2, 12, 'Platform nine');
  c.foe('grunt', 'Ring out the last conductor', 2873, 11.2, 0, { range: 2.9, speed: 3.6, wake: 22 });
  c.stack(2879.5, 11.2, 0, 3, 'Last three pins');
  c.jump(2900, 2911, 11.2, { to: 9.2, w: 12, nm: 'Over the last car' });
  c.road(2911, 3000, 9.2, ease(2911, 2995, 12, 8), 'Platform zero');
  c.rail(2883, 2940, (s) => ease(2896, 2918, 12.3, 10.3)(s), 3.3, 'The conductor’s shortcut');
  c.row(2926, 10.3, 3.3, 4, 'Four fare dodgers');
  c.line(2942, 2958, 10.4, ease(2942, 2958, 3.25, -1.2), 3.6, 'Cross over to the switch');
  c.box(2964, 9.2, -2.32, 'Cut the power', 'nitrobang');
  c.line(2969, 2979, 10.4, ease(2959, 2979, -1.5, 0), 4, 'All aboard');
  c.item('gate', 'Ghost Train · entrance', 2987, 9.2);
}
