import { at, C, ease, lerp, range, smooth } from './track.mjs';

// Consecutive ramps have a flat landing between them. Sample the same
// height for the slab, the obstacle standing on it and the verge paint.
export const profile =
  (start, ...ramps) =>
  (s) => {
    let y = start;
    for (const [a, b, h] of ramps) {
      if (s < a) break;
      y = lerp(y, h, smooth((s - a) / (b - a)));
    }
    return y;
  };

export function terrace(c, name, a, b, left, right, y, color, settings = {}) {
  const { thick = 2, step = 1.5, ...opt } = settings;
  const w = right - left,
    mid = (left + right) / 2;
  c.road(a, b, y, w, name, { u: mid, thick, step, color, ...opt });
  for (const u of [left + 0.19, right - 0.19])
    c.paint(
      name + ' · coping',
      range(a, b, step).map((s) => [s, u]),
      0.24,
      u < mid ? C.pink : C.mint,
      { y },
    );
}

// The car park opens vertically. The same jump has a short high route
// across the ticket windows and a lower launch out of the dodgem pit.
export function dodgems(c) {
  c.scene(561, 'Dodgem roofs');
  c.line(519, 557, 4.6, 0, 4.75, 'Round the corner');
  c.road(561, 573, 3.4, ease(561, 573, 13, 16), 'Choose a ticket window');
  const top = profile(3.4, [573, 593, 7.35], [609, 621, 8.65], [633, 654, 3.4]);
  const pit = profile(3.4, [576, 599, 1.15], [611, 623, 2.35], [633, 649, 3.4]);
  for (const [a, b] of [
    [573, 624],
    [632, 654],
  ]) {
    terrace(c, 'Ticket window roofs', a, b, -8, -1.5, top, C.ivory, { thick: 8 });
    terrace(c, 'Lower dodgem pit', a, b, -1.5, 8, pit, C.road);
  }
  c.line(565, 590, (s) => top(s) + 1.24, ease(565, 578, -1.1, -4.8), 4.5, 'Up to the windows');
  c.stack(599, top(599), -4.65, 3, 'The upper till');
  c.row(606, top, -4.65, 3, 'Across the ticket windows');
  c.foe('grunt', 'Clear the lower pit', 606, pit(606), 2.65, { range: 2.35, speed: 2.6, wake: 20 });
  c.pad(606, top(606), 21, 'The roof kicker', 3.6, -4.65);
  c.line(594, 616, (s) => pit(s) + 1.16, 2.5, 4.5, 'Under the windows');
  c.jump(624, 632, top, { w: 6.6, u: -4.75, nm: 'Over the canopy' });
  c.jump(624, 632, pit, { w: 9.5, u: 3.25, nm: 'Into the bumper cars' });
  c.line(637, 656, (s) => top(s) + 1.14, ease(643, 656, -4.75, 0), 4, 'Back to the court');
  c.road(654, 671, 3.4, ease(654, 671, 16, 17), 'Bumper car court');
  c.check(661, 3.4, 'Under the dodgem canopy');

  // The shutter blocks a straight run at the fork. Left curls under the
  // trestle, right climbs to a fuse. The live row lies OUTSIDE the bounce.
  const upper = profile(3.4, [672, 684, 5.4], [704, 721, 3.4]);
  const under = profile(3.4, [676, 695, 0.65], [698, 720, 3.4]);
  terrace(c, 'Balcony · run for the red box', 671, 722, 1, 8.5, upper, C.tread, { thick: 5.8 });
  terrace(c, 'Service road · dip under the train', 671, 722, -8.5, 1, under, C.ivory);
  c.foe('roadblock', 'The raised bumper', 678, under(678), -0.9, { wake: 25 });
  c.line(664, 682, (s) => under(s) + 1.18, ease(664, 676, -0.5, -4), 4, 'Through the tunnel');
  c.line(663, 681, (s) => upper(s) + 1.12, ease(663, 676, 0.6, 4), 4, 'Up the access ramp');
  c.pad(686.1, 5.4, 22, 'Live wire · charge', 4, 4);
  c.bars(686.8, (s) => upper(s) + (s >= 684 ? 0.115 : 0), 4.5, C.red, 'Light the red box from above', 4, [4, 2, 0]);
  c.fruit(691, 8.12, 4, 'Stomp the fuse');
  for (const s of [698.948, 700.1, 701.252]) c.box(s, 5.4, 4, 'Three seconds to leave the balcony', 'tnt');
  for (const s of [701.25, 700.098]) c.box(s, 5.4, 6.4, 'Live fence', 'nitro');
  c.stack(698.65, 5.4, 6.4, 3, 'Let the cable take the stack');
  c.line(701, 708, (s) => upper(s) + 1.7, 4, 3.5, 'Get clear of the fuse');
  c.road(722, 724, 3.4, 17, 'The live strip');
  c.jump(724, 734, 3.4, { w: 16, nm: 'Across the live strip' });
  c.landing(734, 760, 3.4, 14, 'Cut between the fenders');
  for (const s of [748.424, 749.576]) c.box(s, 3.4, 3.2, 'Keep left of the live bumper', 'nitro');
  c.stack(749, 3.4, -2.4, 3, 'Clear the left bank');
}

export function coldStore(c) {
  c.scene(760, 'Cold store');
  const steps = profile(3.4, [765, 779, 5.7], [789, 803, 7.9], [810, 825, 10.6]);
  c.road(760, 838, steps, 14, 'Ramp up three storeys', { color: C.road, step: 1.25, thick: 4 });
  c.foe('sideswipe', 'Dodge the car off the inside wall', 785, 5.7, -3.4, { range: 3.4, speed: 4, wake: 21 });
  for (const [s, u] of [
    [767, -0.4],
    [793, 1],
    [815, 3.3],
  ]) {
    c.line(s, s + 9, (q) => steps(q) + 1.24, u, 3, 'Up a floor');
    c.bars(s, steps, 4, C.gold, 'Loading dock · uphill', u, [1.5, 0]);
  }
  c.pad(805, 7.9, 21, 'Up to the cold store', 4, 3.3);
  c.foe('roadblock', 'The ice marshal', 826, 10.6, -0.55, { wake: 29 });
  c.stack(831, 10.6, 3.3, 3, 'Set a line for the ice');
  const descent = profile(10.6, [839, 858, 6.4]);
  c.line(844, 866, (s) => descent(s) + 1.17, ease(844, 866, 3, 0));
  c.road(838, 860, descent, 14, 'Frozen chute', { extra: { slip: true, iceGrip: 0.19 }, color: C.tread, step: 1.25 });
  c.road(860, 880, 6.4, ease(860, 879, 14, 12), 'Dry launch');
  c.jump(880, 890, 6.4, { w: 12, nm: 'Beyond the blue' });
  c.landing(890, 912, 6.4, 12, 'The hot side');
  c.check(905, 6.4, 'The flume');
}

// A swept halfpipe like the original aqueduct, with a flat through
// path and run-outs that blend both shoulders back into the road.
export function flume(c) {
  c.scene(912, 'The lost flume');
  const y = profile(6.4, [918, 951, 7.8], [1005, 1044, 9]);
  const rise = 3.5,
    half = 4.95,
    deck = 2.35,
    edge = rise + half + deck;
  const path = range(926, 1034, 2).map((s) => at(s, y(s)));
  const [x, h, z] = path[0];
  c.put({
    t: 'vertramp',
    nm: 'The aqueduct · bank to bank',
    vkind: 'half',
    p: path[0],
    pts: path.map(([a, b, d]) => [a - x, d - z, 0, b - h]),
    w: half,
    rise,
    deck,
    arc: 90,
    hangLock: true,
    bank: 0,
    rails: false,
    tex: 'solid',
    color: C.tread,
  });
  c.road(926, 1034, (s) => y(s) - 0.11, edge * 2, 'Aqueduct retaining wall', {
    thick: 2.5,
    rims: [0, 0],
    color: C.blue,
  });
  for (const [a, b, from, to] of [
    [912, 926, 0, 1],
    [1034, 1048, 1, 0],
  ]) {
    const k = ease(a, b, from, to);
    c.ground(from ? 'Flume exit' : 'Flume entry', a, b, {
      edge: (s) => {
        const w = lerp(6, edge, k(s));
        return [-w, w];
      },
      ds: 1.25,
      cols: 21,
      depth: 1.5,
      color: C.tread,
      y: (s, u) => {
        const d = Math.min(rise, Math.max(0, Math.abs(u) - half));
        return y(s) + k(s) * (rise - Math.sqrt(Math.max(0, rise * rise - d * d)));
      },
    });
  }
  const ry = profile(7.6, [926, 966, 11.55], [992, 1030, 10.1]);
  c.pad(915, 6.4, 27, 'Flume · water jet', 3, 2.55);
  c.rail(925, 1030, ry, 2.55, 'Flume · rising brass handrail');
  c.line(926, 949, (s) => ry(s) + 1, 2.55, 5.5, 'Catch the brass');
  c.foe('railRider', 'Spin the buffer', 965, ry(965), 2.55, { aloft: true, wake: 19 });
  c.row(980, ry, 2.55, 4, 'Grind the flume prizes');
  c.foe('spiker', 'Turnstile in the trough', 993, y(993), -1.8, { range: 1.9, speed: 2.2, wake: 22 });
  c.line(1006, 1038, (s) => ry(s) + 1.1, ease(1006, 1038, 2.5, 0));
  c.road(1048, 1073, 9, 11, 'Flume outlet');
  c.jump(1073, 1084, 9, { w: 11, nm: 'The outfall' });
  c.landing(1084, 1110, 9, 11, 'Carousel queue');
}

// Raised edges contain a hard carve at the exchange. The bumpers follow
// the actual crossfall. Both curls run down flush before the bonus queue.
export function bumpers(c, road) {
  for (const e of [-1, 1]) {
    const side = (s) => ease(1278, 1299, 8, 7)(s);
    const y = (s) => (s < 1310 ? ease(1281, 1299, 3.5, 6.7)(s) : road.at(Math.min(1370, s), e * 7));
    const width = (s) => 0.55 + 3.2 * smooth((s - 1282) / 17) * smooth((1376 - s) / 16);
    const top = (s, u) => y(s) + 0.136 * (u - e * side(s)) ** 2;
    c.ground('Ticket exchange · bank', 1282, 1376, {
      edge: (s) => (e < 0 ? [-side(s) - width(s), -side(s)] : [side(s), side(s) + width(s)]),
      y: top,
      cols: 5,
      ds: 1.6,
      // A constant depth is measured from top(s, 0), far up the
      // opposite side of this parabola. Keep both skirts below the seam.
      depth: (s) => y(s) - 1.45,
      color: C.tread,
      rims: e < 0 ? [1, 0] : [0, 1],
    });
    const line = range(1282, 1376, 2).map((s) => {
      const u = e * (side(s) + width(s) - 0.15);
      return at(s, top(s, u) - 0.19, u);
    });
    const [a, b, d] = line[0];
    c.put({
      t: 'wallpath',
      nm: 'Ticket exchange · bumper',
      p: line[0],
      pts: line.map(([x, y, z]) => [x - a, z - d, 0, y - b]),
      w: 0.52,
      rise: 1.26,
      containment: true,
      color: e < 0 ? C.pink : C.mint,
      tex: 'solid',
    });
  }
}
