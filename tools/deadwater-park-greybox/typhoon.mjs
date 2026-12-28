import { Body, range, smooth } from '../ripcord-river-greybox/kit.mjs';
import { P } from './course.mjs';
import { dress, frame, flood } from './structures.mjs';
import { baffle, trough } from './river.mjs';

function mouth(c) {
  c.scene('Typhoon · back into the flume');
  // Reopen the running line and bend it away from the seats. Save
  // the speed pad and the patrol until the road faces forwards again.
  const width = s => 6 + 12 * smooth((s - 1514) / 53);
  c.road('Typhoon · open the throttle', 1514, 1630, width, P.tile, { ds: 1.25 });
  // The front edge passes between the camera and the wheels here.
  // Grow a curb back into a rail as the road turns away.
  for (const e of [-1, 1])
    c.guard('Raceway rail', 1514, 1630, s => width(s) - 1, {
      ds: 1.25,
      ends: [e],
      h: e === 1 ? s => 0.16 + 0.94 * smooth((s - 1546) / 21) : 1.1,
    });
  c.pad('Return to your board', 1574, 16, 22);
  for (const s of [1518, 1526, 1534, 1542, 1550, 1560, 1567]) c.arrow(s);
  c.foe('roadblock', 'Race starter · dodge the stop bar', 1586, 0.2, { range: 2.6, wake: 32 });
  for (const [s, u] of [
    [1588, -3.8],
    [1605, 2.85],
  ])
    c.pack('Alternate lane prizes', s, u, [2, 2]);
  const aim = s => -3.8 * smooth((s - 1569) / 17) + 6.65 * smooth((s - 1590) / 15) - 2.85 * smooth((s - 1607) / 14);
  c.trail('Link the two channels', 1516, 1626, aim, { ds: 5 });
  c.check(1626, 'Typhoon drop');
}

function jump(c) {
  c.scene('Typhoon · the tipping bucket');
  c.road('Down the tube', 1630, 1676, 18, P.tile, { ds: 1, gravityTrack: true });
  c.road('Typhoon takeoff', 1676, 1692, 18, P.orange, { ds: 1, gravityTrack: true });
  c.guard('Slide coping', 1630, 1692, 17, { ds: 1.6, h: 1.4 });
  c.jump(1692, 16.9);
  c.trail('Hold for the red stripes', 1631, 1681, 0, { ds: 6 });
  flood(c, 'Old overflow', 1705, 19, 36, 40);
  c.road('Across the spillway', 1719, 1804, 23, P.tile, { gravityTrack: true });
  c.guard('Spillway return', 1719, 1804, 22);
  c.road('Look down at the figure eight', 1804, 1838, 18, P.foam);
  c.guard('Bridge edge', 1804, 1838, 17);
  tipper(c);
  c.check(1836, 'Turbine house');
  // The two neutral shots meet the gravity camera at its own distance.
  // Return behind the board before even a roll-off can touch down.
  c.trackView('Typhoon drop-in', 1609, 1660, { anchor: 53, width: 56, height: 52, feather: 20 });
  c.view('Into the bucket', 1664, 1714, {
    heading: 19,
    anchor: 42,
    height: 40,
    pitch: 19,
    distance: 17.8,
    lift: 2.6,
    fov: 57,
    feather: 15,
  });
  c.trackView('Out of the bucket', 1714, 1778, { anchor: 32, width: 42, height: 36, feather: 11 });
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
  const f = frame(c, 1713, 0, 37.5),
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
  // The live rail passes directly below the left bearing. Set that
  // pillar back on the bank and carry the axle on a high bracket.
  f.box(support, 19.6, -17, 0, 2.2, 46, 3.2, P.deep);
  f.box(support, -19.6, -26.5, -24, 2.2, 27, 3.2, P.deep);
  f.box(support, -19.6, -14, -12, 2.5, 2.3, 27.6, P.deep);
  f.box(support, -19.6, -4, 0, 2.2, 20, 3.2, P.deep);
  f.box(support, -19.6, -7, -12, 1.64, 1.5, 26, P.rust, { tilt: 28 });
  for (const e of [-1, 1]) {
    f.box(support, e * 19, 0, 0, 4.2, 3.5, 3.5, P.gold);
    f.box(support, e * 20, -10, 0, 2.7, 1, 3.7, P.rust);
  }
  dress(c, support);
  c.put(
    b.emit({
      cue: {
        ...c.cue(1640, { h: 41 }),
        from: { turn: -78, axis: [1, 0, 0], pivot: f.p() },
        seconds: 1.62,
        ease: 'slide',
        dust: 0,
      },
    })
  );
  // Catch the rising trajectories before late ollies and full charges
  // diverge. Leave plenty of space overhead for the cleanest launches.
  c.trail('Through the tank', 1694, 1745, 0, { ds: 6, base: s => 30 + 6.6 * Math.sin((Math.PI * (s - 1690)) / 59) });
  for (const u of [-0.576, 0.576]) c.row('Bullseye · release on red', 1703, u, 2, 35.1);
}

function drains(c) {
  c.scene('Turbine house · the reverse bend');
  trough(c, 'Dry splashway', 1838, 1948, 11, 3.3, P.foam);
  c.foe('jet', 'Leaking sprinkler · skim behind the nozzle', 1865, -0.5, { range: 0, wake: 29, yaw: 90 });
  c.trail('Miss the nozzle', 1845, 1879, -3.6);
  c.pack('Sprinkler blind side', 1872, -3.5, [2, 1]);
  c.trail('Out to the far lip', 1883, 1922, s => -3.5 + 6.9 * smooth((s - 1883) / 27));
  c.foe('sideswipe', 'Cut across the lifeguard', 1917, -2.6, { range: 3.6, wake: 35 });
  c.pack('Inside of the spray', 1924, 3.4, [1, 2]);
  for (const [s, u] of [
    [1852, -3.5],
    [1890, -2.8],
    [1904, 2.7],
    [1940, 2],
  ])
    c.arrow(s, u);
  c.scene('Lower sluice · the last live rail');
  c.road('Collector channel', 1948, 2155, 18, P.blue);
  c.guard('Channel edge', 1948, 2155, 17);
  // Look across the wire as the first three prizes break. Straight
  // behind, the fruit and balance meter sit right over the Nitro.
  c.view('Jump the live wire', 2038, 2104, {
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
  baffle(c, 'Collapsed handrail', 1958, -1, 8.3, 17);
  baffle(c, 'Off its hinges', 1999, 1, 8.3, 17);
  // Fork the fruit before the head of the rail. The high line rises
  // onto the wire, the low one passes between the wire and the baffle.
  c.trail('Last cutback', 1941, 2001, s => 3.4 - 7 * smooth((s - 1960) / 29), {
    lift: s => 0.95 + 0.86 * smooth((s - 1990) / 16),
  });
  c.foe('roadblock', 'Guard the high rail', 1981, 1.9, { range: 2.2, wake: 28 });
  c.arrow(1990, -3.6);
  const height = s => c.y(s) + 0.86 + 5 * smooth((s - 2006) / 39) - 5 * smooth((s - 2099) / 21);
  c.bar('The live rail', 2004, 2123, -3.6, height, { wobble: 0.64 });
  const b = new Body('Sluice braces');
  for (const s of range(2005, 2122, 7.8)) {
    const h = height(s) - c.y(s);
    frame(c, s, -3.6).box(b, 0, h / 2, 0, 0.21, h, 0.21, P.rust);
  }
  dress(c, b);
  const grp = c.circuit('Last rail · light the tunnel');
  // Keep the metal box off the centre of the grind. An intentional
  // spin from the rail can hit it, then the first prizes light up.
  const bracket = new Body('Live rail · switch pedestal');
  const f = frame(c, 2022, -5.25, height(2022));
  f.box(bracket, 0, -0.15, 0, 1.74, 0.3, 1.74, P.gold);
  f.box(bracket, 0, -2.1, 0, 0.38, 3.8, 0.38, P.rust);
  dress(c, bracket);
  c.thing('crate', 'Light the tunnel', 2022, -5.25, height(2022), { grp, kind: 'bang' });
  c.foe('railRider', 'Spin above the spillway', 2047, -3.6, {
    y: height(2047),
    range: 0,
    speed: 0,
    aloft: true,
    wake: 37,
  });
  c.trail('Into the tunnel', 2006, 2078, -3.6, { base: height, ds: 6 });
  for (const s of [2058, 2111]) c.pack('Live wire winnings', s, -3.6, [1, 1, 1], { base: height, outline: true, grp });
  const signal = new Body('Burnt fuses · pop the wire');
  for (const s of [2073, 2077, 2080]) {
    const { box } = frame(c, s, -3.6, height(s));
    box(signal, 0, -0.19, 0, 1.52, 0.28, 0.82, P.red);
    for (const e of [-1, 1]) box(signal, 0.84 * e, -0.04, 0, 0.21, 0.54, 0.66, P.porcelain);
  }
  dress(c, signal);
  c.trail('Jump the fuse', 2081, 2093, -3.6, {
    base: height,
    lift: s => 1.14 + 2.15 * Math.sin((Math.PI * (s - 2080)) / 16),
    ds: 3,
  });
  c.stack('Short circuit · jump and catch again', 2087, -3.6, 1, { y: height(2087), top: 'nitro' });
  c.trail('Grind again', 2093, 2122, -3.6, { base: height, ds: 5 });
  c.arrow(2006, -1.65, { color: P.porcelain, size: 0.58 });
  c.trail('Under the bridge', 1999, 2126, s => -1.65 + 4.95 * smooth((s - 2012) / 26), { ds: 7 });
  c.foe('spiker', 'Filter guard below the rail', 2055, 1, { range: 1.6, wake: 33 });
  c.foe('jet', 'Leaking return · behind the nozzle', 2098, -0.6, { range: 0, wake: 35, yaw: -90 });
  c.arrow(2135);
  c.check(2142, 'Tornado');
}

function tornado(c) {
  c.scene('Tornado · over the falls');
  c.trackView('Tornado drop-in', 2127, 2182, { heading: 4, anchor: -10, width: 52, height: 46, feather: 18 });
  c.road('Last descent', 2155, 2200, 18, P.tile, { ds: 1, gravityTrack: true });
  c.road('Tornado ramp', 2200, 2218, 18, P.orange, { ds: 1, gravityTrack: true });
  // Set the coping ends in from the exposed faces of both decks.
  c.guard('Tornado lip', 2155, 2217.88, 17, { ds: 1.6 });
  c.jump(2218, 17);
  c.trail('Down the funnel', 2156, 2204);
  flood(c, 'Tornado basin', 2234, -41, 52, 54);
  c.slab('Loop plaza', 2250, 2308, 25, -24, P.porcelain, { d: 4 });
  c.guard('Plaza coping', 2250.12, 2307.88, 23);
  c.thing('crate', 'Blow the last circuit', 2287, -2.4, -24, { kind: 'nitrobang' });
  c.check(2302, 'Triple Death Loop');
}
