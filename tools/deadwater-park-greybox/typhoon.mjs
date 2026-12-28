import { Body, range, smooth } from '../ripcord-river-greybox/kit.mjs';
import { P } from './course.mjs';
import { dress, frame, flood } from './structures.mjs';
import { baffle, trough } from './river.mjs';

function mouth(c) {
  c.scene('Typhoon · back into the flume');
  const bank = (s, u) => c.y(s) + 0.21 * u * Math.sin((Math.PI * (s - 1376)) / 116) ** 2;
  c.road('Typhoon · open the throttle', 1376, 1492, 18, P.tile, { height: bank });
  c.guard('Raceway rail', 1376, 1492, 17, { height: bank });
  c.view('Out of the bleachers', 1380, 1413, { heading: 57, pitch: 18, lift: 2.1, fov: 53, distance: 14, feather: 13 });
  c.pad('Return to your board', 1386, 16, 22);
  for (const [s, u] of [
    [1384, 0],
    [1395, 0],
    [1429, -3.5],
    [1446, 0],
    [1471, 2],
  ])
    c.arrow(s, u, { y: bank });
  c.foe('roadblock', 'Race starter · dodge the stop bar', 1416, 0.2, { range: 2.6, wake: 30 });
  for (const [s, u] of [
    [1423, -4.2],
    [1456, 3.7],
  ]) {
    c.pack('Alternate lane prizes', s, u, [2, 2], { base: s => bank(s, u) });
  }
  const aim = s => -4.2 * smooth((s - 1390) / 23) + 7.9 * smooth((s - 1426) / 30) - 3.7 * smooth((s - 1460) / 22);
  c.trail('Link the two channels', 1390, 1482, aim, { base: s => bank(s, aim(s)), ds: 5.5 });
  c.check(1484, 'Typhoon drop');
}

function jump(c) {
  c.scene('Typhoon · the tipping bucket');
  c.road('Down the tube', 1492, 1538, 18, P.tile, { ds: 1, gravityTrack: true });
  c.road('Typhoon takeoff', 1538, 1554, 18, P.orange, { ds: 1, gravityTrack: true });
  c.guard('Slide coping', 1492, 1554, 17, { ds: 1.6, h: 1.4 });
  c.jump(1554, 16.9);
  c.trail('Hold for the red stripes', 1493, 1543, 0, { ds: 6 });
  flood(c, 'Old overflow', 1567, 19, 36, 40);
  c.road('Across the spillway', 1581, 1666, 23, P.tile, { gravityTrack: true });
  c.guard('Spillway return', 1581, 1666, 22);
  c.road('Look down at the figure eight', 1666, 1700, 18, P.foam);
  c.guard('Bridge edge', 1666, 1700, 17);
  tipper(c);
  c.check(1698, 'Turbine house');
  c.view('Into the bucket', 1526, 1599, {
    heading: 19,
    anchor: 42,
    height: 40,
    pitch: 19,
    distance: 17.8,
    lift: 2.6,
    fov: 57,
    feather: 17,
  });
}

export function typhoon(c) {
  mouth(c);
  jump(c);
  drains(c);
  tornado(c);
}

// A bottomless tipping bucket. Its axle turns with the runner's approach
// and presents the hole in its base just as the takeoff comes into view.
function tipper(c) {
  const f = frame(c, 1589, 0, 41.8),
    b = new Body('Tip tank · missing bottom'),
    support = new Body('Tip tank bearings');
  const n = 24;
  for (let i = 0; i < n; i++) {
    const t = (i * 2 * Math.PI) / n;
    const ring = (r, d, h, l, color) =>
      f.box(b, -r * Math.sin(t), r * Math.cos(t), d, 2 * r * Math.tan(Math.PI / n) + 0.12, h, l, color, {
        roll: (i * 360) / n,
      });
    ring(18.8, 0, 1, 13, i % 4 < 2 ? P.orange : P.rust);
    ring(18.7, -6.5, 1.7, 1, P.porcelain);
    ring(18.7, 6.5, 1.7, 1, P.gold);
    if (!(i % 2)) ring(18.79, 0, 1.25, 0.9, P.porcelain);
  }
  for (const e of [-1, 1]) {
    f.box(support, e * 19.6, -17, 0, 2.2, 46, 3.2, P.deep);
    f.box(support, e * 19, 0, 0, 4.2, 3.5, 3.5, P.gold);
    f.box(support, e * 20, -10, 0, 2.7, 1, 3.7, P.rust);
  }
  dress(c, support);
  c.put(
    b.emit({
      cue: {
        ...c.cue(1507, { h: 41 }),
        from: { turn: -78, axis: [1, 0, 0], pivot: f.p() },
        seconds: 1.62,
        ease: 'slide',
        dust: 0,
      },
    })
  );
  c.trail('Through the tank', 1556, 1618, 0, { ds: 6, base: s => 30 + 12.3 * Math.sin((Math.PI * (s - 1551)) / 78) });
  for (const u of [-0.576, 0.576]) c.stack('Bullseye · release on red', 1588, u, 2, { y: 42.35 });
}

function drains(c) {
  c.scene('Turbine house · the reverse bend');
  trough(c, 'Dry splashway', 1700, 1810, 11, 3.3, P.foam);
  c.foe('jet', 'Leaking sprinkler · skim behind the nozzle', 1727, -0.5, { range: 0, wake: 29, yaw: 90 });
  c.trail('Miss the nozzle', 1707, 1741, -3.6);
  c.pack('Sprinkler blind side', 1734, -3.5, [2, 1]);
  c.trail('Out to the far lip', 1745, 1784, s => -3.5 + 6.9 * smooth((s - 1745) / 27));
  c.foe('sideswipe', 'Cut across the lifeguard', 1779, -2.6, { range: 3.6, wake: 35 });
  c.pack('Inside of the spray', 1786, 3.4, [1, 2]);
  for (const [s, u] of [
    [1714, -3.5],
    [1752, -2.8],
    [1766, 2.7],
    [1802, 2],
  ])
    c.arrow(s, u);
  c.scene('Lower sluice · the last live rail');
  c.road('Collector channel', 1810, 2017, 18, P.blue);
  c.guard('Channel edge', 1810, 2017, 17);
  // Look across the wire as the first three prizes break. Straight
  // behind, the fruit and balance meter sit right over the Nitro.
  c.view('Jump the live wire', 1900, 1966, {
    heading: 2,
    pitch: 26,
    lead: 0.22,
    anchor: -2.5,
    width: 46,
    height: 43,
    fov: 57,
    distance: 14,
    feather: 24,
    lift: 1.8,
  });
  baffle(c, 'Collapsed handrail', 1820, -1, 8.3, 17);
  baffle(c, 'Off its hinges', 1861, 1, 8.3, 17);
  c.trail('Last cutback', 1803, 1868, s => 3.4 - 7 * smooth((s - 1822) / 29));
  c.foe('roadblock', 'Guard the high rail', 1843, 1.9, { range: 2.2, wake: 28 });
  c.arrow(1852, -3.6);
  const height = s => c.y(s) + 0.86 + 5 * smooth((s - 1868) / 39) - 5 * smooth((s - 1961) / 21);
  c.bar('The live rail', 1866, 1985, -3.6, height, { wobble: 0.64 });
  const b = new Body('Sluice braces');
  for (const s of range(1867, 1984, 7.8)) {
    const h = height(s) - c.y(s);
    frame(c, s, -3.6).box(b, 0, h / 2, 0, 0.21, h, 0.21, P.rust);
  }
  dress(c, b);
  const grp = c.circuit('Last rail · light the tunnel');
  c.thing('crate', 'Light the tunnel', 1884, -3.6, height(1884), { grp, kind: 'bang' });
  c.foe('railRider', 'Spin above the spillway', 1909, -3.6, { y: height(1909), range: 0, speed: 0, aloft: true, wake: 37 });
  c.trail('Into the tunnel', 1868, 1940, -3.6, { base: height, ds: 6 });
  for (const s of [1920, 1973]) c.pack('Live wire winnings', s, -3.6, [1, 1, 1], { base: height, outline: true, grp });
  const signal = new Body('Burnt fuses · pop the wire');
  for (const s of [1935, 1939, 1942]) {
    const { box } = frame(c, s, -3.6, height(s));
    box(signal, 0, -0.19, 0, 1.52, 0.28, 0.82, P.red);
    for (const e of [-1, 1]) box(signal, 0.84 * e, -0.04, 0, 0.21, 0.54, 0.66, P.porcelain);
  }
  dress(c, signal);
  c.trail('Jump the fuse', 1943, 1955, -3.6, {
    base: height,
    lift: s => 1.14 + 2.15 * Math.sin((Math.PI * (s - 1942)) / 16),
    ds: 3,
  });
  c.stack('Short circuit · jump and catch again', 1949, -3.6, 1, { y: height(1949), top: 'nitro' });
  c.trail('Grind again', 1955, 1984, -3.6, { base: height, ds: 5 });
  c.trail('Under the bridge', 1875, 1988, s => -3.2 + 6.5 * smooth((s - 1875) / 26), { ds: 7 });
  c.foe('spiker', 'Filter guard below the rail', 1917, 1, { range: 1.6, wake: 33 });
  c.foe('jet', 'Leaking return · behind the nozzle', 1960, -0.6, { range: 0, wake: 35, yaw: -90 });
  c.arrow(1997);
  c.check(2004, 'Tornado');
}

function tornado(c) {
  c.scene('Tornado · over the falls');
  c.road('Last descent', 2017, 2062, 18, P.tile, { ds: 1, gravityTrack: true });
  c.road('Tornado ramp', 2062, 2080, 18, P.orange, { ds: 1, gravityTrack: true });
  c.guard('Tornado lip', 2017, 2080, 17, { ds: 1.6 });
  c.jump(2080, 17);
  c.trail('Down the funnel', 2018, 2066);
  flood(c, 'Tornado basin', 2096, -41, 52, 54);
  c.slab('Loop plaza', 2112, 2170, 25, -24, P.porcelain, { d: 4 });
  c.guard('Plaza coping', 2112, 2170, 23);
  c.thing('crate', 'Blow the last circuit', 2149, -2.4, -24, { kind: 'nitrobang' });
  c.check(2164, 'Triple Death Loop');
}
