import { clamp, mix, smooth, type Point3 } from '../downhill/course';
import type { RoadMeeting } from '../downhill/traffic';
import { ROAD_HALF as half, blend, dice, noise, rough, shade, tint, type RoadKit, type RoadLand, type Tint } from './low-road-kit';
import { riverMesh } from './low-road-river';
import { hem } from './low-road-canyon-wear';
import type { RoadScenery } from './low-road-scenery';
import { SLIPSTREAM_ROAD as road, SLIPSTREAM_TUNNELS as tunnels } from './slipstream-route';
import { buildTunnels } from './slipstream-tunnels';
import { plantMountain } from './slipstream-forest';

export const sun: Point3 = [.48, .73, -.49];
const edge = half + .35;
const clay = tint('#956040'), dust = tint('#ce9e6e'), gravel = tint('#6b5242');
const shale = tint('#7c8180'), loam = tint('#5d6457'), moss = tint('#859272');
const rivers = [[0, 434], [944, 2270], [2390, 3170], [3722, road.length]] as const;
const bridges = [1702, 2840];

// The river cuts under the two old launch straights. Its far bank rises
// again, so even an outside bend looks into a mountain, not an empty sky.
function channel(s: number) {
  const crossing = s < 2330 ? bridges[0] : bridges[1];
  const side = s < 700 ? 2 * smooth(490, 570, s) - 1
    : s >= 2270 && s <= 2390 ? 2 * smooth(2270, 2390, s) - 1 : 1 - 2 * smooth(-28, 28, s - crossing);
  return side * (12.8 + 1.1 * noise(.018 * s, 41));
}
function flow(s: number) {
  for (const [a, b] of rivers) if (s >= a && s <= b)
    return smooth(a, a + 32, s) * smooth(b, b - 36, s);
  return 0;
}
const depth = (s: number) => 1.3 + .82 * noise(.013 * s, 2) + 4.2 * (1 - smooth(2, 13, Math.abs(channel(s))));
const bore = (s: number) => tunnels.some(([, a, b]) => s > a && s < b);

function beside(s: number, u: number) {
  const d = Math.max(0, Math.abs(u) - edge), mid = channel(s), river = flow(s);
  const crag = noise(s * .039, u * .085), seam = noise(s * .17, u * .23);
  const bank = Math.max(0, d - .95) * (.86 + .3 * crag) + .42 * seam * smooth(1, 4, d);
  const drop = -Math.min(12, d * (1.26 + crag * .45)) + d * .22;
  const upland = mix(bank, drop, smooth(-6, 6, mid * Math.sign(u)));
  const cut = Math.abs(u - mid);
  let bed = -depth(s) - 1.65 + .45 * seam + Math.max(0, cut - 3.25) * (1.4 + .3 * crag);
  if (mid * u > 0 && Math.abs(u) < Math.abs(mid)) bed = Math.min(bed, -.68 * d);
  const hill = mix(upland, Math.min(bank, bed), river);
  let h = -.07 + hill * smooth(0, Math.abs(mid) < 11 ? .65 : 1.4, d);
  // Keep the upper shelf well above the lower bore, including its ragdoll
  // collision, and leave a continuous strip under each portal.
  for (const [above, a, b] of tunnels) {
    if (Math.abs(s - above) < 110) h = Math.max(h, -5);
    if (s > a - 12 && s < b + 12) h = Math.min(h, 10);
  }
  return h;
}

function colour(s: number, u: number, _y: number, steep: number, x: number, z: number): Tint {
  const cover = clamp(.52 + noise(.06 * x, .06 * z) * .5);
  const rock = blend(blend(loam, moss, cover), shale, smooth(.24, .78, steep));
  return shade(blend(gravel, rock, smooth(edge, edge + 1.4, Math.abs(u))), .91 + .14 * noise(s * .12, u * .35));
}

function surface(s: number, u: number): Tint {
  const grit = rough(.16 * s, 1.3 * u, 3), a = Math.abs(u) / half;
  // Two paler packed tracks, a loose central ridge and crumbling dark edges.
  const wheel = Math.exp(-(((a - .31 + noise(s * .012, 3) * .06) * 7) ** 2));
  const earth = blend(clay, dust, clamp(.11 + wheel * .83 + grit * .6));
  return shade(blend(earth, gravel, smooth(.72, 1.08, a + grit * .18)),
    (.97 + .13 * grit) * (bore(s) ? .72 : 1));
}

export const land: RoadLand = {
  course: road, half, beside, colour, surface, reach: [31, 31],
  far(x, z, y, near) {
    // The grid is the top of the mountain above the bore. If it were at
    // wheel height, the outer ends of the upper banks would cut the tunnel.
    if (bore(near.s)) y = Math.max(y, road.at(near.s).y + 16 * smooth(40, 17, near.distance));
    const ridge = rough(x * .009, z * .009, 4);
    return mix(y, road.at(near.s).y + near.distance * (.47 + ridge * .58) - 11, smooth(25, 65, near.distance));
  },
  grain: { road: { tex: 'dirt', size: 6, mean: [.75, .64, .47] } },
};

function rapids(kit: RoadKit, scenery: RoadScenery) {
  const timber = tint('#614b39'), riverbed = tint('#566060'), random = dice(178);
  for (const [a, b] of rivers) {
    riverMesh(kit, a, b, channel, s => road.at(s).y - depth(s) - 14 * (1 - flow(s)));
    for (let s = a + 30; s < b - 35; s += 8 + random() * 12) {
      const u = channel(s) + (random() - .5) * 7;
      if (Math.abs(u) < 7) continue;
      const f = scenery.facing(road.place(s, u, -depth(s) - .35), random() * 6);
      const r = .8 + random() * .9;
      scenery.lump(scenery.facets(s, 12, 20), f, [0, 0, 0], [r, .76 * r, 1.3 * r], 0, .4, s,
        up => shade(riverbed, .9 + .45 * up));
    }
  }
  // Wooden abutments and a gravel deck over the stream. The beam on
  // either side doubles as an optional grind, turned in at the far end.
  for (const s of bridges) for (const side of [-1, 1]) {
    scenery.guardrail(s - 33, s + 34, side * (half - .16));
    for (let a = s - 17; a < s + 18; a += 2) {
      const f = scenery.facing(road.place(a, side * edge, -.73), road.at(a).heading);
      scenery.box(scenery.facets(a, 8, 10), f, [0, 0, 0], [.42, 1.05, 2.1], timber);
      if (a % 6 === 1) scenery.box(scenery.facets(a, 8, 10), f, [0, -3.85, 0], [.68, 7.6, .68], shade(timber, .72));
    }
  }
}

function markers(scenery: RoadScenery, slides: Extract<RoadMeeting, { kind: 'stones' }>[]) {
  for (const [a, b] of [[240, 294], [441, 498], [573, 762], [950, 1000], [1124, 1193], [1898, 1928],
    [2125, 2156], [2430, 2466], [2513, 2553], [2596, 2641], [2668, 2709], [3036, 3061], [3134, 3167],
    [3290, 3575], [3713, 3754], [3815, 3870], [3925, 3972]]) {
    const right = road.at((a + b) / 2).bend > 0;
    const u = (right ? -1 : 1) * (edge + .53);
    if (!bore(a - 30)) scenery.warning(a - 30, u, right ? 'right' : 'left');
    scenery.chevrons(a, b, u, 1 + Math.ceil((b - a) / 16), right);
  }
  const black = tint('#272727'), amber = tint('#ffbc38');
  for (const { at, from } of slides) {
    // A falling-rock diamond on the side that will spill, far enough up
    // the road for a rider in a tuck to cross the lane before it lands.
    scenery.board(at - 58, from * (edge + .65), 1.8, 1.8, 1.35, amber, shape => {
      shape([[-.53, -.1], [-.31, -.36], [-.13, .01], [-.22, .44]], black);
      for (const [x, y, r] of [[0, .33, .105], [.25, 0, .135], [.08, -.34, .18]])
        shape([[x - r, y], [x - .33 * r, y - r], [x + r, y - .4 * r], [x + .75 * r, y + r], [x - .5 * r, y + .8 * r]], black);
    }, { diamond: true, turn: from * -8 });
    for (const d of [-16, -13, 9, 13]) {
      const s = at + d, f = scenery.stand(s, from * (10 + noise(s, 0)), { turn: 12 * d });
      scenery.lump(scenery.facets(s, 12, 20), f, [0, 0, 0], [3, 5.8, 3.2], 0, .27, s, up => shade(shale, .88 + up * .4));
    }
  }
  for (const [a, b, side] of [[22, 217, -1], [305, 432, -1], [977, 1440, 1], [1464, 1660, 1],
    [1746, 1872, -1], [1970, 2190, -1], [2420, 2588, 1], [2673, 2800, 1], [2884, 3160, -1], [3886, 4077, -1]])
    scenery.posts(a, b, side * (edge + .18), 17);
}

// Clumps of scree and low brush break up the banks. Keep the swept path of
// each rockfall open, with the loose gravel stopping at the road edge.
function banks(scenery: RoadScenery, slides: readonly number[]) {
  const random = dice(901), brush = tint('#677a54');
  for (const side of [-1, 1]) {
    for (let s = 5; s < road.length; s += 4 + random() * 11) {
      if (bore(s) || slides.some(at => Math.abs(at - s) < 12) || bridges.some(at => Math.abs(at - s) < 20)) continue;
      const r = .55 + random() * 1.7, u = side * (edge + r * 1.4 + .32 + random() * 2.5);
      const f = scenery.stand(s, u, { turn: random() * 360 });
      const c = random() < .5 ? blend(shale, gravel, random() * .5) : brush;
      scenery.lump(scenery.facets(s, 12, 20), f, [0, 0, 0], [r, r * (.6 + random()), r * 1.16], 0, .38, s,
        (up, out) => shade(c, .85 + .36 * up + .21 * out));
      if (random() > .58) scenery.stone(s + 1, side * (edge + random() * .7), .24 + random() * .21, gravel);
    }
  }
}

export function buildMountain(kit: RoadKit, scenery: RoadScenery, traffic: RoadMeeting[]) {
  kit.verges();
  for (let s = 0; s < road.length; s += 300) hem(kit, shade(gravel, .6), s, Math.min(road.length, s + 300));
  kit.country([-480, -3460, 480, 380], 14, { most: 310 });
  rapids(kit, scenery);
  const slides = traffic.filter(m => m.kind === 'stones');
  markers(scenery, slides);
  buildTunnels(kit, sun);
  const clear = slides.map(slide => slide.at);
  plantMountain(kit, sun, s => flow(s) > .18 ? channel(s) : 0, clear);
  banks(scenery, clear);
  for (const [a, b, side] of [[219, 299, 1], [586, 755, 1], [1118, 1220, -1], [1880, 1956, -1],
    [2614, 2660, 1], [3310, 3530, -1], [3810, 3860, 1]]) scenery.guardrail(a, b, side * (half - .12));
  for (const [, a, b] of tunnels) for (const side of [-1, 1]) scenery.guardrail(a - 4, b + 4, side * (half - .16));
}
