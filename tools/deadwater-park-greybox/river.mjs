import { Body, n2, range, smooth } from '../ripcord-river-greybox/kit.mjs';
import { P } from './course.mjs';
import { dress, frame, sign, ribs, stilts } from './structures.mjs';

// The actual floor makes the curve up the walls. A route along the base, a
// high carve and a long balance on the coping all meet at the same footbridge.
export function trough(c, nm, a, b, width, r, color = P.tile) {
  const start = c.p(a);
  const sections = range(a, b, 4);
  const pts = sections.map(s => {
    const [x, y, z] = c.p(s);
    return [n2(x - start[0]), n2(z - start[2]), 0, n2(y - start[1])];
  });
  c.put({
    t: 'vertramp',
    p: start,
    pts,
    curve: 'spline',
    w: width / 2,
    rise: r,
    vkind: 'half',
    arc: 90,
    rails: true,
    hangLock: true,
    tex: 'solid',
    color,
    nm,
  });
  const fascia = new Body(nm + ' · underside');
  for (const e of [-1, 1]) {
    // A straight panel between two posts cuts into the outside curve
    // if both ends touch the coping. Set the panels back under a cap.
    const u = e * (width / 2 + r + 0.32),
      lip = e * (width / 2 + r - 0.015);
    for (let i = 1; i < sections.length; i++) {
      const a = sections[i - 1],
        b = sections[i];
      fascia.quad(c.p(a, lip, r - 0.04), c.p(b, lip, r - 0.04), c.p(b, u, r - 0.03), c.p(a, u, r - 0.03), P.tile);
      fascia.quad(c.p(a, u, r - 0.03), c.p(a, u, -1.8), c.p(b, u, -1.8), c.p(b, u, r - 0.03), i % 2 ? P.blue : P.deep);
      fascia.quad(c.p(a, u, -1.8), c.p(a, 0, -1.8), c.p(b, 0, -1.8), c.p(b, u, -1.8), P.deep);
    }
    c.paint(
      'Pool lane marker',
      sections.map(s => [s, e * (width / 2 - 0.19)]),
      0.32,
      P.porcelain,
      { lift: 0.085 }
    );
    c.guard('Beyond the coping', a, b, width + 2 * r + 1.4, {
      h: r + 0.55,
      ends: [e],
      base: s => c.y(s) - 1.85,
      color: P.blue,
    });
  }
  dress(c, fascia, { doubleSided: true });
}
const riverRail = s =>
  95.82 +
  4.7 * smooth((s - 298) / 35) -
  4.7 * smooth((s - 346) / 30) +
  Math.min(0, -10 + 10 * Math.cos((Math.PI * Math.max(0, s - 348)) / 106));

// The outer baffles meet the edge. Nothing can wedge behind a loose piece.
export function baffle(c, nm, s, side, reach = 5, w = 16, high = 2.7) {
  const u = (side * (w - reach)) / 2,
    f = frame(c, s, u);
  c.thing('wall', nm, s, u, c.y(s) - 1.4, {
    s: [reach, high + 1.4, 2.3],
    yaw: f.yaw,
    tex: 'solid',
    color: P.metal,
    containment: true,
  });
  const b = new Body(nm + ' · warning');
  f.box(b, 0, high - 0.25, 0, reach + 0.06, 0.46, 2.37, P.rust);
  for (let i = 1; i <= 3; i++) {
    f.box(b, side * (reach / 2 - i * 0.92), high * 0.5, -1.17, 0.46, high * 0.77, 0.09, P.gold, { roll: side * 27 });
  }
  dress(c, b);
}
function filter(c, s, side) {
  const f = frame(c, s, side * 5.4),
    b = new Body('Slipped filter panel');
  f.box(b, 0, 1, 0, 5.2, 3, 2, P.deep);
  for (let i = 0; i < 5; i++) f.box(b, 0, i * 0.46 + 0.25, -1.04, 4.8, 0.16, 0.12, P.gold);
  for (const e of [-1, 1]) f.box(b, e * 2.5, 1.4, 0, 0.36, 2.6, 2, P.rust);
  c.put(
    b.emit({
      solid: true,
      cue: {
        ...c.cue(s - 42),
        from: { move: [0, 13, 0], turn: -34 * side, axis: [0, 0, 1], pivot: f.p() },
        seconds: 0.66,
        dust: 3,
      },
    })
  );
}

export function river(c) {
  c.scene('Lazy river · the dry moat');
  const bank = (s, u) => c.y(s) + 0.17 * u * Math.sin((Math.PI * (s - 214)) / 79) ** 2;
  c.road('Bend into the drained channel', 214, 293, 18, P.tile, { height: bank });
  c.guard('Tiled curve', 214, 293, 17, { height: bank });
  for (const s of [219, 234, 248, 260]) c.arrow(s, 0, { y: bank });
  c.foe('roadblock', 'Brake bar · roll round the intake', 256, 0, { range: 2.8, wake: 28 });
  c.trail('Pass the bar on the left', 231, 275, -3.7, { base: s => bank(s, -3.7) });
  c.pack('Inside of the bend', 276, -3.5, [1, 2], { base: s => bank(s, -3.5) });
  c.road('Broken riverbed', 293, 348, 18, P.foam);
  c.guard('Marquee curb', 293, 348, 17);
  c.arrow(291, -3, { y: bank });
  c.bar('Marquee handrail', 297, 383, -3.2, riverRail);
  const posts = new Body('Marquee handrail brackets');
  for (const s of range(298, 382, 7)) {
    const height = riverRail(s) - c.y(s);
    frame(c, s, -3.2).box(posts, 0, height / 2, 0, 0.19, height, 0.19, P.rust);
  }
  dress(c, posts);
  c.trail('Read the handrail', 301, 372, -3.2, { base: riverRail, ds: 7 });
  c.row('Battery leak · pick a side', 315, 0, 2, 95, { top: 'nitro' });
  c.row('Skim the shutter boxes', 330, -3.2, 4, riverRail(332));
  c.foe('railRider', 'Shutter carriage · spin or hop', 357, -3.2, {
    y: riverRail(357),
    aloft: true,
    range: 0,
    speed: 0,
    wake: 32,
  });
  c.stack('Behind the carriage', 373, -3.2, 2, { y: riverRail(373) });
  c.foe('grunt', 'Maintenance patrol beneath the rail', 321, 2.6, { range: 2.2, wake: 23 });
  baffle(c, 'Shutter in the low way', 338, 1, 7.1, 17);
  c.trail('Cut under the marquee', 304, 334, s => 3.3 - 4.3 * smooth((s - 317) / 17));
  ribs(c, 326, 343, 19, { h: 15, step: 9 });
  c.scene('Lifeguard bend · the empty ride');
  trough(c, 'Lazy river halfpipe', 348, 474, 10, 3.5);
  c.trail('Across the channel', 385, 406, s => -2.7 + 5.9 * smooth((s - 385) / 21));
  c.foe('spiker', 'Don’t stomp the drain cleaner', 400, -1.1, { range: 1.4, speed: 2.4 });
  c.pack('Far bank under the lifeguard', 411, 3.2, [2, 2]);
  c.trail('Set up the cutback', 425, 464, s => 3.2 - 6.6 * smooth((s - 425) / 27));
  c.foe('sideswipe', 'First shoulder check · room to spin', 450, 2.4, { range: 2.5, wake: 24 });
  for (const [s, u] of [
    [387, -2.4],
    [406, 3.1],
    [455, -3],
    [466, -3],
  ])
    c.arrow(s, u);
  c.road('Intake grating', 474, 534, 18, P.foam);
  c.guard('Intake edge', 474, 534, 17);
  c.check(484, 'At the filters');
  c.scene('Filter house · under your own bridge');
  filter(c, 513, 1);
  filter(c, 551, -1);
  c.trail('Follow the moving shadows', 494, 555, s => -3 + 6 * smooth((s - 514) / 34));
  c.stack('Dry side of the filter', 515, -3, 2);
  c.stack('Wet side of the filter', 552, 3, 2);
  c.road('Turn beneath the bridge', 534, 613, 18, P.blue);
  c.guard('Wet tile edge', 534, 613, 17);
  for (const s of [565, 574, 583, 593]) c.arrow(s);
  c.foe('airlane', 'Low ceiling · stay down', 579, 0, { y: c.y(579) + 3, aloft: true, range: 3.5, wake: 34 });
  c.trail('Into the pool', 575, 606);
  stilts(c, 270, 359, 13, 39, { step: 24 });
  stilts(c, 371, 542, 12, 39, { step: 21 });
  // Looking through the middle of the spiral is looking at a destination.
  // Hurricane fencing and the horizontal water marks put a scale on the basin.
  const ruin = new Body('Empty plunge pool and stricken diving tower');
  ruin.drum([-106, 38, -8], 31, 31, 10, 22, P.deep);
  ruin.drum([-106, 48, -8], 30.7, 30.7, 1, 22, P.water);
  for (const e of [-1, 1]) ruin.box([-106 + e * 4, 78, -8], [2, 61, 4], 0, P.rust, { roll: 3 });
  for (let j = 0; j < 5; j++) {
    ruin.box([-106, 68 + 10 * j, -8], [18, 1.7, 12], 0, P.concrete);
    ruin.box([-97, 69 + 10 * j, -8], [15, 0.65, 3], 0, P.orange, { roll: j === 4 ? -19 : 0 });
  }
  dress(c, ruin);
  sign(c, 'WAVE COURT', 615, -16, 68, { width: 12, feet: 54, angle: -26 });
  c.view('Above the shutter line', 276, 354, { heading: -75, distance: 14, pitch: 23, fov: 57, feather: 17 });
  c.view('Out from under the crossing', 568, 610, { heading: -4, distance: 11.5, pitch: 17, feather: 16 });
}
