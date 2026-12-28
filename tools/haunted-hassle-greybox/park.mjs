import { at, C, ease, yaw, range, Body, smooth } from './track.mjs';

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
  c.scene(540, 'Bumper cars');
  const entry = bend(c, 540, 650, 3.4, 3.4, 13, 'Turn down onto the dodgems', 0.14, C.road, [
    [624, 632, 'Into the bumper cars'],
  ]);
  c.line(548, 568, (s) => entry(s) + 1.2, 0, 5, 'Follow the bend');
  c.stack(585, entry.at(585, -2.2), -2.2, 3, 'Inside of the bend');
  c.foe('grunt', 'Drive the usher across the bend', 606, 3.4, 0, { range: 3.5, speed: 3, wake: 20 });
  c.line(612, 619, 4.65, 0, 3.5);
  c.road(650, 704, 3.4, 13, 'Bumper car court');
  c.line(643, 656, 4.56, ease(643, 656, 1.8, 0), 4.2, 'Straighten under the arch');
  c.check(661, 3.4, 'Under the dodgem canopy');
  c.foe('roadblock', 'Hop the first bumper or skate round it', 685, 3.4, 0, { wake: 28 });
  c.stack(686, 3.4, -4.15, 3, 'Outside the first bumper');
  c.road(704, 724, 3.4, 13, 'The second bumper');
  c.jump(724, 734, 3.4, { w: 13, nm: 'Across the live strip' });
  c.landing(734, 760, 3.4, 13, 'Cut between the fenders');
  nitros(c, 749, 3.4, 3.2, 'Keep left of the live bumper');
  c.stack(749, 3.4, -2.4, 3, 'Clear the left bank');
  c.scene(760, 'The cold shoulder');
  const toIce = bend(c, 760, 838, 3.4, 6.4, 12, 'Tilt up to the ice', 0.14);
  c.foe('sideswipe', 'Dodge the car off the inside wall', 785, toIce.at(785, -3.4), -3.4, {
    range: 3.4,
    speed: 4,
    wake: 21,
  });
  c.line(798, 819, (s) => toIce(s) + 1.5, 2.65, 5);
  c.foe('roadblock', 'The ice marshal', 825, toIce.at(825, -0.55), -0.55, { wake: 29 });
  c.stack(829, toIce.at(829, 3.3), 3.3, 3, 'Set a line for the ice');
  c.line(844, 866, 7.58, ease(844, 866, 3, 0));
  c.road(838, 860, 6.4, 12, 'First frozen carry', { extra: { slip: true, iceGrip: 0.19 }, color: C.tread });
  c.road(860, 880, 6.4, 12, 'Dry launch');
  c.jump(880, 890, 6.4, { w: 12, nm: 'Beyond the blue' });
  c.landing(890, 912, 6.4, 12, 'The hot side');
  c.check(905, 6.4, 'The flume');
  c.scene(912, 'The lost flume');
  const g = bend(c, 912, 1048, 6.4, 9, 13, 'Over the pump house', -0.12, C.tread);
  // A curved trough with a smooth floor. Left and right stay open at the
  // outlets. The inside grind skips the turnstile on the outside.
  for (const e of [-1, 1]) {
    c.wall('Flume curb', 920, 1041, {
      side: e,
      u: 6.5 * e,
      thick: 1,
      h: 0.82,
      base: (s) => g(s) - 1.6,
      y: (s) => g(s) - 0.12 * e * 6.5 * Math.sin((Math.PI * (s - 912)) / 136) ** 2,
      color: C.blue,
    });
  }
  const ry = (s) => g(s) + 1.2;
  c.pad(916, g(916), 23, 'Flume · water jet', 3, 2.55);
  c.rail(925, 1030, ry, 2.55, 'Flume · inner brass handrail');
  c.line(926, 949, (s) => ry(s) + 1, 2.55, 5.5, 'Catch the brass');
  c.foe('railRider', 'Spin the buffer', 965, ry(965), 2.55, { aloft: true, wake: 19 });
  c.row(980, ry, 2.55, 4, 'Grind the flume prizes');
  c.foe('spiker', 'Turnstile in the trough', 993, g.at(993, -1.8), -1.8, { range: 1.9, speed: 2.2, wake: 22 });
  c.line(1006, 1038, (s) => g(s) + 1.2, ease(1006, 1038, 2.5, 0));
  c.road(1048, 1073, 9, 11, 'Flume outlet');
  c.jump(1073, 1084, 9, { w: 11, nm: 'The outfall' });
  c.landing(1084, 1110, 9, 11, 'Carousel queue');
  c.scene(1099, 'The black carousel');
  c.check(1099, 9, 'The black carousel');
  const organ = bend(c, 1110, 1310, 9, 2, 14, 'Down around the horses', 0.21, C.road, [
    [1163, 1171, 'Leap at the organ'],
    [1268, 1278, 'Over the missing horses'],
  ]);
  // The outside of each gate closes on the previous line. The three
  // stacks trace the free way round before the verge straightens.
  for (const [s, e] of [
    [1138, -1],
    [1204, 1],
    [1247, -1],
  ]) {
    pennant(c, s, organ.at(s, e * 1.7), e * 1.7, 'Carousel organ', -e);
    c.stack(s, organ.at(s, -e * 2.25), -e * 2.25, 3, 'Brass ring');
    c.line(s - 17, s - 6, (z) => organ.at(z, -e * 2.25) + 1.3, -e * 2.25, 5);
  }
  c.foe('sideswipe', 'Last car on the carousel', 1225, organ.at(1225, -3.5), -3.5, { range: 3, speed: 4, wake: 19 });
  c.scene(1300, 'The ticket exchange');
  c.check(1302, organ(1302), 'Ticket exchange');
  const up = bend(c, 1310, 1450, 2, 3.4, 14, 'Around the calliope', -0.14, C.road);
  const y = (s) => up(s) + 1.18;
  c.pad(1311, up(1311), 22, 'Exchange · express', 3, -2.6);
  c.rail(1319, 1418, y, -2.6, 'Exchange · ride the ticket punch');
  c.line(1318, 1335, (s) => y(s) + 0.95, -2.6, 4.5);
  c.groups.push({ id: 101, nm: 'The ticket punch · reveal the punched strip' });
  c.box(1343, y(1343), -2.6, 'Ticket punch', 'bang', { grp: 101 });
  c.row(1372, y, -2.6, 6, 'Punch six on the return curve', { grp: 101, outline: true });
  c.foe('grunt', 'Bowl along the lower path', 1354, up.at(1354, 1.9), 1.9, { range: 2, speed: 2, wake: 21 });
  c.line(1397, 1430, (s) => up(s) + 1.25, ease(1397, 1430, -2.5, 0), 5);
  c.road(1450, 1510, 3.4, ease(1474, 1509, 14, 5), 'Back to the arcade');
  const wing = ease(1427, 1449, 0.5, 8.25);
  c.road(1427, 1469, up, wing, 'Bonus queue', { u: (z) => 7 + wing(z) / 2, color: C.tread });
  const inner = ease(1474, 1509, 7, 2.5);
  c.road(1469, 1486, 3.4, (z) => 15.25 - inner(z), 'Queue return', {
    u: (z) => (15.25 + inner(z)) / 2,
    color: C.tread,
    extra: { groundSpeedLimit: 9 },
  });
  c.item('bonusplatform', 'The private booth', 1463.1, 3.4, 11.4, { to: at(1466, 3.51, 3.9) });
  c.bars(1452, 3.4, 6.2, C.red, 'Private booth · hop on', 11.4, [3, 0]);
  c.line(1422, 1450, 4.6, ease(1422, 1450, 1, 10.6), 3.6, 'Private booth');
}

export function relay(c) {
  c.scene(2160, 'Coaster yard');
  const slope = bend(c, 2160, 2270, 7, 2, 13, 'Into the yard', 0.2, C.road, [[2245, 2254, 'Over the signal box']]);
  c.line(2169, 2189, (s) => slope(s) + 1.2, -1, 4.8);
  c.foe('sideswipe', 'Race for the platform', 2210, slope.at(2210, -3.5), -3.5, { range: 3, speed: 4.7, wake: 21 });
  c.line(2220, 2237, (s) => slope(s) + 1.2, ease(2220, 2237, 2.25, 0), 5);
  c.road(2270, 2310, 2, 12, 'The front car');
  c.check(2275, 2, 'The switch yard');
  c.jump(2310, 2321, 2, { w: 12, nm: 'Over the points' });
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
  c.road(2460, 2496, 10, 11, 'The first roof');
  c.check(2466, 10, 'The roof relay');
  c.jump(2496, 2506, 10, { w: 11, nm: 'Roof to roof' });
  c.landing(2506, 2538, 10, 11, 'The torn awning', C.pink);
  c.stack(2520, 10, 1.7, 3, 'Peel the right awning');
  nitros(c, 2520, 10, -2, 'Live side of the awning');
  c.jump(2538, 2548.35, 10, { to: 8, w: 11, nm: 'Over the cables' });
  const curve = bend(c, 2548.35, 2680, 8, 4, 14, 'Across the old roofline', 0.16, C.road, [
    [2632, 2642, 'Cross the broken parapet'],
  ]);
  c.line(2560, 2580, (s) => curve(s) + 1.4, ease(2560, 2580, 0, -3.8));
  c.foe('sideswipe', 'One final shove', 2596, curve.at(2596, 3.3), 3.3, { range: 3.5, speed: 4, wake: 23 });

  c.rail(2607, 2671, (s) => curve(s) + 1.3, -4.25, 'Roof relay parapet');
  c.row(2649, (s) => curve(s) + 1.3, -4.25, 5, 'Five on the parapet');
  c.line(2606, 2625, (s) => curve(s) + 2.2, -4.25, 4, 'Above the broken roof');
  c.line(2660, 2679, (s) => curve(s) + 1.23, ease(2659, 2679, -4.25, 0));
  c.road(2680, 2710, 4, 12, 'Ice above the station', { color: C.tread, extra: { slip: true, iceGrip: 0.19 } });
  c.road(2710, 2724, 4, 12, 'Final dry strip');
  c.jump(2724, 2734, 4, { w: 12, nm: 'On to the crown' });
  c.landing(2734, 2745, 4, 12, 'Crown landing');
  c.scene(2745, 'Crown sweep');
  // Wide, connected wedges replace the three staggered building corners.
  const crown = (s) => 4 + [2758, 2790, 2827].reduce((y, k) => y + 2.4 * smooth((s - k) / 15), 0);
  c.road(2745, 2817, crown, 12, 'The three gables');
  c.jump(2817, 2825, crown, { w: 12, nm: 'Jump to the last gable' });
  c.road(2825, 2860, crown, 12, 'Last gable');
  c.check(2750, 4, 'The last climb');
  for (const [i, s] of [2779, 2808, 2848].entries()) {
    const e = i % 2 ? 1 : -1;
    c.stack(s, crown(s), e * 2.3, 3, 'Gable ' + (i + 1));
    c.line(s - 13, s - 5, (z) => crown(z) + 0.95, e * 2.3, 4);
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
  c.box(2964, 9.2, -2.65, 'Cut the power', 'nitrobang');
  c.line(2969, 2979, 10.4, ease(2959, 2979, -1.5, 0), 4, 'All aboard');
  c.item('gate', 'Ghost Train · entrance', 2987, 9.2);
}
