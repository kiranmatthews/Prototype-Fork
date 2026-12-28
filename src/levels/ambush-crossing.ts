import type { CustomComponent } from '../level';

// East, from the crystal court to the two stampers on the descent.
export const AMBUSH_BEAT = 28 / 60;
export const AMBUSH_STRIDE = 9 * AMBUSH_BEAT;
export const AMBUSH_LINE = -1720;
const r = (v: number) => Math.round(v * 1000) / 1000;
const mid = (a: number, b: number) => r((a + b) / 2);

/** The rock profiles, checkpoint order and travel corridor are authored on
 * the native course. The thin bridges leave space to play underneath them. */
export function buildAmbushCrossing(at: (index: number) => CustomComponent): CustomComponent[] {
  const extra: CustomComponent[] = [];
  const line = AMBUSH_LINE;
  function shelf(index: number, a: number, b: number, y: number, depth = 6, thickness = 1) {
    const c = at(index);
    c.p = [mid(a, b), r(y - thickness / 2), line];
    c.s = [r(b - a), thickness, depth];
  }
  function timber(a: number, b: number, top: number, nm: string, shake?: number) {
    const s: [number, number, number] = [r(b - a), .55, 4.8];
    extra.push({ t: shake ? 'crumble' : 'platform', p: [mid(a, b), shake ? top : top - s[1] / 2, line],
      s, shake, tex: 'coast-timber', color: '#cd915a', nm });
  }
  function net(a: number, b: number, y: number, bounce: number, nm: string) {
    extra.push({ t: 'trampoline', p: [mid(a, b), y, line], s: [r(b - a), .3, 4.8],
      bounce, amp: 1.15, color: '#ed8048', nm });
  }
  const fruit = (x: number, y: number, z = line) => {
    extra.push({ t: 'wumpa', p: [r(x), r(y), r(z)], nm: 'Ambush · crossing trail' });
  };
  function arc(...points: [number, number][]) {
    for (const [x, y] of points) fruit(x, y);
  }

  // Bank the turn instead of saving twice on the uphill ramp. K/L follow
  // component order. Both retries have a run-up before the first leap.
  for (let i = 407; i < 410; i++) at(i).p = at(i + 1).p;
  at(410).p = [10.6, -19, line];
  at(411).p = [71, -16, line];
  for (let i = 0; i <= 5; i++) {
    const a = i * Math.PI / 10;
    fruit(12 - 12 * Math.cos(a), -17.8, line + 12 - 12 * Math.sin(a));
    fruit(142 + 10 * Math.sin(a), -14.8, line - 10 + 10 * Math.cos(a));
  }

  // Short, short, THROW. The first board gives way. The second tap
  // lands on the net below it. Take a breather on top of the rock,
  // then drop to the suspended spar and hop back up to the checkpoint.
  shelf(49, 13, 24.8, -19, 8);
  // The running line takes two taps. A single charged ollie from the
  // same lip reaches the net just beyond the plank. Sink it under the
  // wheels so a short ollie rolls off the board into the same throw.
  timber(27.6, 32.67, -18.3, 'Ambush · loose toe board', .65);
  net(33.26, 42.4, -18.95, 20.2, 'Ambush · slingshot');
  shelf(50, 44.5, 51.6, -15.6, 7);
  timber(54.5, 60.25, -16.32, 'Ambush · hanging spar');
  shelf(51, 62.7, 77.8, -16, 12);
  arc([24.4,-17.8], [26.5,-16.1], [28.6,-16.8],
      [32.1,-17.1], [35,-15.5], [37,-16.8],
      [39.4,-16.7], [41.4,-13.4], [43.4,-12.4], [45.5,-13.4],
      [51.1,-14.4], [53.5,-12.9], [56,-14.2], [59.6,-15.12],
      [61.7,-14.1], [63.8,-14.5]);

  // The player gets to choose the shape of the next crossing. Make the
  // high line a real arch with the cargo visible against the sky. Its
  // nose sits behind the foot lane so even a full jump can pass it.
  const rail = at(146), railLine = line - 1.18;
  rail.p = [78.25, -13.55, railLine];
  rail.pts = [[0,0,0,0], [5,0,0,-.55], [11,0,0,-.25], [16,0,0,.25],
    [21,0,0,-.15], [26,0,0,-1.25]];
  rail.wobble = .55;
  rail.color = '#ecae55';
  fruit(78.7, -12.1, railLine);
  fruit(86.5, -12.65, railLine);
  fruit(94.9, -12.1, railLine);
  fruit(103.3, -13.45, railLine);
  // Below, the lift bobs to the count of four. The first pad falls away,
  // so a missed lift is caught by the LOW end of the next rise.
  timber(80.6, 86.25, -17.35, 'Ambush · dropping rung', .65);
  const lift = at(492);
  lift.p = [91.6, -17.4, line];
  lift.s = [6.2, .8, 5];
  lift.axis = 'y';
  lift.amp = .55;
  lift.speed = Math.PI / (4 * AMBUSH_BEAT);
  shelf(52, 97, 116.8, -16);
  arc([77.25,-14.8], [79.35,-13.5], [81.45,-14.4], [85.7,-15.7],
      [87.8,-14.4], [90,-15.5], [94,-15.8], [96.1,-14.3], [98.2,-14.7],
      [102.4,-14.8], [106.6,-14.8]);

  // Spin past the guard, leap onto the second net, then use the loose
  // half of the bridge as a foothold. At speed the same throw
  // lands on the solid half. Clear the net to slip underneath instead.
  net(116.8, 120.4, -16.2, 21, 'Ambush · loft spring');
  timber(122, 127.15, -11.65, 'Ambush · loose balcony', .72);
  shelf(53, 127.25, 136.7, -11.65, 5, .32);
  at(53).tex = 'wood';
  // A running jump under the balcony needs room for the head and
  // the two cross ropes. Bring the next lip in to catch the higher step.
  shelf(54, 120.4, 132.6, -17.75);
  shelf(55, 135.3, 142.5, -16.45);
  arc([114,-14.8], [116.1,-13.4], [117.7,-12.4], [119.9,-14.4],
      [121.8,-11.6], [124.3,-8.8], [127,-9.6], [129,-10.45],
      [123.7,-16.55], [127.9,-16.55], [132.1,-16.55], [134.2,-14.45],
      [136.1,-15.25], [137.5,-10.45], [139.5,-12.3]);
  extra.push({ t: 'pit', p: [82, -25.5, line], s: [120, 1, 12], invisible: true, nm: 'Ambush · ravine' });

  // Sweep both entries onto the same line. Give the rail just enough
  // room along the far wall and close it down again before the guard.
  const fence = (path: [number, number][], nm: string) => {
    const [x0, z0] = path[0];
    extra.push({ t: 'wallpath', p: [x0, -40, line + z0], w: .6, rise: 60,
      invisible: true, containment: true, collisionHeight: 60, nm,
      pts: path.map(([x, z]) => [r(x - x0), r(z - z0), 0, 0]) });
  };
  fence([[-5.5,10], [-5.5,4.5], [.5,-1], [73,-1], [78,-2.1], [104.5,-2.1], [109,-1],
    [141,-1], [146.5,-6.5], [146.5,-11]], 'Ambush · far bank');
  fence([[6.5,13], [6.5,9], [7.5,4], [9.5,2], [13.5,1], [152,1], [157.5,-4.5], [157.5,-11]], 'Ambush · near bank');
  const from = 7, to = 145;
  const zone = at(506);
  zone.p = [mid(from, to), -16, line];
  zone.s = [to - from, 1, 22];
  zone.sideOn = true;

  // See both levels of the bridge at once. Show more than two footfalls
  // ahead on the narrow lens and give the high dismount a long pan out.
  const left = -9, right = 154, centre = mid(left, right), feather = 16;
  const distance = 37, pitch = 6 * Math.PI / 180;
  extra.push({ t: 'camnode', p: [centre, -14, line], s: [right - left, 80, 2 * feather + 12],
    cameraView: true, cameraPresentationOnly: true, cameraKeepDistance: true, cameraTelephoto: true,
    cameraPosition: [centre, r(-14 + distance * Math.sin(pitch)), r(line + distance * Math.cos(pitch))],
    cameraTarget: [centre, -14, line], cameraFollowDistance: distance, cameraFov: 26,
    cameraFollowLead: .36, radius: feather, nm: 'Ambush · across the ravine' });

  // Opposite phases, with enough road to change lanes at downhill speed.
  for (const i of [500, 501]) {
    at(i).p[2] = i === 500 ? -1810.5 : -1833.6;
    at(i).cycle = 8 * AMBUSH_BEAT;
    at(i).phase = i === 500 ? 0 : 4 * AMBUSH_BEAT;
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
