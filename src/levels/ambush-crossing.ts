import type { CustomComponent } from '../level';

// The eastward traverse between the crystal court and the crusher hill.
// Pier Pressure's 28 fixed steps are 4.2 m at a run. The cargo counts in
// single beats, the two flights of steps in pairs.
const BEAT = 28 / 60;
export const AMBUSH_STRIDE = 9 * BEAT;
export const AMBUSH_LINE = -1720;
const HOP = 2 * AMBUSH_STRIDE;
const r = (v: number) => Math.round(v * 1000) / 1000;
const mid = (a: number, b: number) => r((a + b) / 2);
type Point = [number, number, number];

/** Shape the native shelves before their solid rock, roots and turf are made.
 * The extra timber and nets use their own exposed, shallow profiles. */
export function buildAmbushCrossing(at: (index: number) => CustomComponent): CustomComponent[] {
  const extra: CustomComponent[] = [];
  const line = AMBUSH_LINE;
  function shelf(index: number, a: number, b: number, y: number, depth = 6, thickness = 1) {
    const c = at(index);
    c.p = [mid(a, b), r(y - thickness / 2), line];
    c.s = [r(b - a), thickness, depth];
  }
  function plank(a: number, b: number, y: number, nm: string) {
    extra.push({ t: 'platform', p: [mid(a, b), y - .35, line], s: [r(b - a), .7, 5],
      tex: 'coast-timber', color: '#cf9563', nm });
  }
  function net(a: number, b: number, y: number, bounce: number, nm: string) {
    extra.push({ t: 'trampoline', p: [mid(a, b), y, line], s: [r(b - a), .3, 4.6],
      bounce, amp: 1.15, color: '#ed8048', nm });
  }

  // The two crest checkpoints were only 32 m apart on a single ramp.
  // Keep its top stop and bank the turn instead. K/L use authoring order.
  for (let i = 407; i < 410; i++) at(i).p = at(i + 1).p;
  // Leave two beats to the first stack for a rolling restart. The next
  // checkpoint meets riders as they come down from the net at full speed.
  at(410).p = [10.6, -19, line];
  at(411).p = [73.2, -16, line];

  // Stone, timber, net. The last hop puts the runner on a spring that
  // carries them onto the checkpoint shelf without another button press.
  const first = 35.8;
  shelf(49, 13, first, -19, 8);
  shelf(50, first + 3.1, first + HOP, -18.5);
  // The shorter board run-up from the checkpoint lands on this plank.
  // Extend its approach by a metre while keeping the next takeoff on beat.
  plank(first + HOP + AMBUSH_STRIDE / 2, first + 2 * HOP, -18, 'Ambush · second step');
  net(first + 2 * HOP + 3, 61, -17.5, 17.3, 'Ambush · catch and throw');
  const second = 77.8;
  // Keep the scalloped sides beyond grind reach on the approach. A held
  // Grind should catch the rail ahead, even on the outside of the turn.
  shelf(51, 61.8, second, -16, 13);

  // Repeat the taps below the rail. The middle step rises and falls,
  // with a landing available at every phase. Jump + Grind takes the rail.
  // Tuck the bar behind the jumping lane. An early tap from the exact
  // centre of a checkpoint retry must clear the nose without grinding.
  const rail = at(146), railLine = line - .62;
  rail.p = [78.5, -13.45, railLine];
  rail.pts = [[0, 0, 0, 0], [20.1, 0, 0, -.18]];
  rail.color = '#ecae55';
  plank(second + 3, second + HOP + .5, -16.5, 'Ambush · below the grind');
  const lift = at(492);
  const liftStart = second + HOP + 2.6, liftEnd = second + 2 * HOP + .5;
  lift.p = [mid(liftStart, liftEnd), -16.5, line];
  lift.s = [r(liftEnd - liftStart), .8, 5];
  lift.axis = 'y';
  lift.amp = .35;
  lift.speed = Math.PI / (4 * BEAT);
  shelf(52, second + 2 * HOP + 2.9, 116.8, -16);

  // Spin the spiker and hop onto the net for the high cargo.
  // Walk across it or ollie past it for the low road. The balcony leaves air
  // underneath where the deep stone roots used to catch the runner.
  net(116.8, 120.4, -16.2, 21, 'Ambush · loft spring');
  // A double jump from the stone lip can also reach the first board.
  // Match the suspended planks' thickness for the jump underneath.
  shelf(53, 123, 136.5, -11.5, 5, .18);
  at(53).tex = 'wood';
  shelf(54, 120.4, 132.6, -17.05);
  shelf(55, 135.6, 142.5, -16.45);
  extra.push({ t: 'pit', p: [85, -24.5, line], s: [108, 1, 12], invisible: true, nm: 'Ambush · ravine' });

  // Walkers and boards can enter off centre. Sweep them onto the same
  // line through the court, then open it up before the downhill turn.
  const fence = (path: [number, number][], nm: string) => {
    const [x0, z0] = path[0];
    extra.push({ t: 'wallpath', p: [x0, -40, line + z0], w: .6, rise: 60,
      invisible: true, containment: true, collisionHeight: 60, nm,
      pts: path.map(([x, z]) => [r(x - x0), r(z - z0), 0, 0]) });
  };
  // Open the far bank just around the grind, then guide the dismount
  // back into the spiker's lane before the two paths split.
  fence([[-5.5, 10], [-5.5, 4.5], [.5, -1], [74, -1], [78, -1.56], [99, -1.56], [104, -1],
    [141, -1], [146.5, -6.5], [146.5, -11]], 'Ambush · far bank');
  fence([[6.5, 13], [6.5, 9], [7.5, 4], [9.5, 2], [13.5, 1], [152, 1], [157.5, -4.5], [157.5, -11]], 'Ambush · near bank');
  const from = 7, to = 145;
  const zone = at(506);
  zone.p = [mid(from, to), -16, line];
  zone.s = [to - from, 1, 22];
  zone.sideOn = true;
  // Start pulling back on the approach to the court. Hold the full shot
  // through the high drop, easing back in as the path turns downhill.
  // Match the height of Pier's frame from closer in this foggy canyon.
  const left = -9, right = 152, centre = mid(left, right), feather = 16;
  const distance = 36, pitch = 7 * Math.PI / 180;
  extra.push({ t: 'camnode', p: [centre, -14, line], s: [right - left, 80, 2 * feather + 12],
    cameraView: true, cameraPresentationOnly: true, cameraKeepDistance: true, cameraTelephoto: true,
    cameraPosition: [centre, r(-14 + distance * Math.sin(pitch)), r(line + distance * Math.cos(pitch))],
    cameraTarget: [centre, -14, line], cameraFollowDistance: distance, cameraFov: 26,
    cameraFollowLead: .32, radius: feather, nm: 'Ambush · across the ravine' });

  const fruit = (x: number, y: number, z = line) => {
    const p: Point = [r(x), r(y), r(z)];
    extra.push({ t: 'wumpa', p, nm: 'Ambush · crossing trail' });
  };
  // Lead through both bends, including the first safe side of the crushers.
  for (let i = 0; i <= 5; i++) {
    const a = i * Math.PI / 10;
    fruit(12 - 12 * Math.cos(a), -17.8, line + 12 - 12 * Math.sin(a));
    fruit(142 + 10 * Math.sin(a), -14.8, line - 10 + 10 * Math.cos(a));
  }
  // The magnet starts collecting ahead of the body. These arcs mark
  // half beats on the run, measured from the release of each jump.
  for (let i = 0; i < 3; i++) {
    const edge = first + i * HOP;
    fruit(edge - .1, -17.8 + i * .5);
    fruit(edge + 1.9, -15.9 + i * .5);
    fruit(edge + 3.8, -17.3 + i * .5);
  }
  fruit(58.4, -15.4);
  fruit(60.3, -13.4);
  fruit(62.25, -11.15);
  fruit(63.7, -12.5);
  fruit(65.3, -14.5);
  // The board accelerates along the rail. Spread its count out a little.
  [80.5, 85.2, 89.5, 93.9, 98.4].forEach((x, i) => fruit(x, -9.45 - .04 * i, railLine));
  for (let i = 0; i < 3; i++) fruit(second + 2 + i * HOP, -15.4);
  fruit(103, -14.8);
  fruit(114, -14.8);
  fruit(116.1, -13.4);
  fruit(117.7, -12.4);
  fruit(119.9, -14.4);
  fruit(121.8, -11.6);
  fruit(124.3, -8.8);
  fruit(127, -9.2);
  for (let i = 0; i < 3; i++) fruit(123.7 + i * AMBUSH_STRIDE, -15.85);
  fruit(134.2, -14.25);
  fruit(136.1, -15.25);
  fruit(137.5, -10.4);
  fruit(139.5, -12.3);
  // Hold the centre through the narrow, scalloped section of the hill.
  // There's room to carve right as it widens into the first press.
  for (let i = 0; i < 8; i++) {
    const down = 6 + HOP * i;
    fruit(i === 7 ? 153.2 : 152, -16 - down / 7 + 1.2, -1730 - down);
  }
  // Opposite phases, with enough road to change lanes at downhill speed.
  for (const i of [500, 501]) {
    at(i).p[2] = i === 500 ? -1810.5 : -1833.6;
    at(i).cycle = 8 * BEAT;
    at(i).phase = i === 500 ? 0 : 4 * BEAT;
  }
  fruit(154, -24.4, -1801.5);
  fruit(154.7, -24.4, -1810.5);
  fruit(154.4, -24.4, -1814.7);
  fruit(153.1, -24.4, -1818.7);
  fruit(151.2, -24.4, -1822.4);
  fruit(149.8, -24.4, -1826.4);
  fruit(149.3, -24.4, -1833.6);
  fruit(150.6, -24.4, -1837.6);
  fruit(152, -24.4, -1841.6);
  return extra;
}
