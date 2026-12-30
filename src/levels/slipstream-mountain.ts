import { clamp, mix, readTable, smooth, type Point3, type SoftTable } from '../downhill/course';
import type { RoadMeeting } from '../downhill/traffic';
import { ROAD_HALF as half, blend, dice, noise, rough, shade, tint, RoadKit, type RoadLand, type Tint } from './low-road-kit';
import { riverMesh } from './low-road-river';
import { hem } from './low-road-canyon-wear';
import type { RoadScenery } from './low-road-scenery';
import { reservoirFork, SLIPSTREAM_ROAD as road, SLIPSTREAM_TUNNELS as tunnels, SLIPSTREAM_SPANS, SLIPSTREAM_JUMPS } from './slipstream-route';
import { buildRavines, cutRavine } from './slipstream-ravines';
import { buildTunnels } from './slipstream-tunnels';
import { plantMountain } from './slipstream-forest';

export const sun: Point3 = [.48, .73, -.49];
const edge = half + .35;
const clay = tint('#956040'), dust = tint('#ce9e6e'), gravel = tint('#6b5242');
const shale = tint('#7c8180'), loam = tint('#5d6457'), moss = tint('#859272');
const rivers = [[0, 278], [648, 1870], [2110, 2498], [2690, 2990], [3124, road.length]]
  .flatMap(([start, end]) => SLIPSTREAM_SPANS.map(([a, b]) => [Math.max(a, start), Math.min(b, end)]))
  .filter(([a, b]) => b - a >= 66);
const crossings = [1168, 2260];

// Keep the rapids on the low side of the cut. They run underneath two
// natural rock shelves, then below the reservoir's original high fork.
function channel(s: number) {
  const crossing = s < 1990 ? crossings[0] : crossings[1];
  const side = s < 480 ? 2 * smooth(264, 345, s) - 1
    : s >= 1870 && s <= 2110 ? 2 * smooth(1870, 2110, s) - 1 : 1 - 2 * smooth(-28, 28, s - crossing);
  return side * (12.8 + 1.1 * noise(.018 * s, 41));
}
function flow(s: number) {
  for (const [a, b] of rivers) if (s >= a && s <= b)
    return smooth(a, a + 32, s) * smooth(b, b - 36, s);
  return 0;
}
// The river keeps dropping even when the road climbs away from it.
const water: number[] = [];
for (let s = 0; s <= Math.ceil(road.length); s++) {
  const bed = road.at(s).y - 1.3 - .82 * noise(.013 * s, 2) - 4.2 * (1 - smooth(2, 13, Math.abs(channel(s))));
  water.push(Math.min(bed, (water[s - 1] ?? Infinity) - .018));
}
const depth = (s: number) => road.at(s).y - mix(water[Math.floor(s)], water[Math.ceil(s)], s % 1);
const bore = (s: number, shelf = 0) => tunnels.some(({ from, to, over }) =>
  s > from && s < to + (over === undefined ? 0 : shelf));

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
  for (const { over, from, to } of tunnels) {
    if (over !== undefined && Math.abs(s - over) < 105) h = Math.max(h, -5);
    if (s > from - 12 && s < to + 12) h = Math.min(h, 10);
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

const land: RoadLand = {
  course: road, half, beside, colour, surface, reach: [31, 31],
  far(x, z, y, near) {
    // The swept bank ends early inside the reservoir bend and slalom.
    // Keep the coarser hillside below the dirt edges and grind lines.
    const insideFork = near.s > 1565 && near.s < 1650 && near.u > 0;
    if ((insideFork || near.s > 1880 && near.s < 2110 || near.s > road.length - 15) && near.distance < 20)
      y = Math.min(y, road.at(near.s).y - 2);
    // The upper bank joins this grid. Carry its rock shelf past the
    // loop's tunnel mouth so the join clears the lower left grind.
    if (bore(near.s, 12)) y = Math.max(y, road.at(near.s).y + 16 * smooth(40, 17, near.distance));
    // The lower spur reaches the upper road as it emerges from the
    // short tunnel. Do not sew the roof into that bank across the lane.
    if (near.s > 2580 && near.s < 2660 && near.distance < 16)
      y = Math.min(y, road.at(near.s).y - 3);
    const ridge = rough(x * .009, z * .009, 4);
    const hill = mix(y, road.at(near.s).y + near.distance * (.47 + ridge * .58) - 11, smooth(25, 65, near.distance));
    return cutRavine(near.s, near.distance, hill);
  },
  grain: { road: { tex: 'dirt', size: 6, mean: [.75, .64, .47] } },
};

// The old ribbon rolled up the outside of the turns. Keep the centre
// clear for the wheels and put the rise into the riding surface itself,
// carrying the crest past the grind line into the mountain.
const rims: SoftTable = [
  [0, 0], [275, 0], [312, 1.05], [348, .3], [393, 2.2], [475, 2.25], [528, 1.45],
  [624, .8], [669, 1.15], [705, 0], [751, -1.65], [802, -.6], [848, 0],
  [1850, 0], [1892, -.86], [1932, 0], [1963, .8], [2028, .65], [2073, 0],
  [2704, 0], [2747, -1.55], [2840, -2.3], [2940, -1.9], [2998, -.68], [3045, 0],
  [3090, 0], [3144, -1.55], [3198, 0], [3254, 1.15], [3300, 0],
];
export class MountainRoad extends RoadKit {
  constructor() { super(land); }
  override height(s: number, u: number) {
    const base = super.height(s, u), d = Math.abs(u);
    if (d <= 2.7 || d >= edge + 4) return base;
    const rim = readTable(rims, s);
    const rise = Math.abs(rim) * (rim * u > 0 ? 1 : .32);
    return base + rise * clamp((d - 2.7) / (edge - 2.7)) ** 2 * smooth(edge + 4, edge, d);
  }
}

function rapids(kit: RoadKit, scenery: RoadScenery) {
  const riverbed = tint('#566060'), random = dice(178);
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
  // The shelves have the same broken strata as the cliffs. The open
  // channel stays below the dirt, with bare shoulders to grind.
  for (const s of crossings) for (const side of [-1, 1]) {
    for (let a = s - 16; a <= s + 16; a += 3) {
      const f = scenery.facing(road.place(a, side * (edge - .8), -1.3), road.at(a).heading);
      scenery.lump(scenery.facets(a, 12, 20), f, [0, 0, 0], [1.8, 1, 2.8], 0, .2, a,
        up => shade(shale, .68 + .22 * up));
    }
  }
  // The long cedar catches on three broken outcrops in the rapids.
  for (const s of [290, 318, 341]) {
    const [x, y, z] = reservoirFork(s, .1);
    const near = road.locate(x, z, 1660, 70);
    const h = y - road.at(near.s).y + depth(near.s) + 2;
    const f = scenery.facing([x, y - h, z], road.at(near.s).heading);
    for (const [u, along, r, rise] of [[0, 0, 2.15, 1.08], [-1.9, -1.8, 2, .73], [-.2, 2.4, 1.5, .56]])
      scenery.lump(scenery.facets(near.s, 12, 20), f, [u, 0, along], [r, h * rise, r * 1.3], 0, .14, s + along,
        up => shade(riverbed, 1 + .45 * up));
  }
}

// Bare scars flank the moving rock. Keep the space between them clear
// so the rider can see the first stones break loose above the road.
function outcrops(scenery: RoadScenery, slides: Extract<RoadMeeting, { kind: 'stones' }>[]) {
  for (const { at, from } of slides) {
    for (const d of [-17, -13, 9, 14]) {
      const s = at + d, f = scenery.stand(s, from * (10 + noise(s, 0)), { turn: 12 * d });
      scenery.lump(scenery.facets(s, 12, 20), f, [0, 0, 0], [3, 5.8, 3.2], 0, .27, s, up => shade(shale, .88 + up * .4));
    }
  }
}

// Clumps of scree and low brush break up the banks. Keep the swept path of
// each rockfall open, with the loose gravel stopping at the road edge.
function banks(scenery: RoadScenery, slides: readonly number[]) {
  const random = dice(901), brush = tint('#677a54');
  for (const side of [-1, 1]) {
    // Small piles at the base of the rock wall give the dark bends depth.
    for (const { from, to } of tunnels) {
      for (let s = from - 3; s < to + 3; s += 3 + random() * 9) {
        const r = .55 + .93 * random();
        const f = scenery.facing(road.place(s, side * (6.55 + .72 * r), -.6), road.at(s).heading);
        for (const [u, h, z, k] of [[0, 0, 0, 1], [-.45 * side, .22, 1.4, .5]])
          scenery.lump(scenery.facets(s, 12, 20), f, [u, h, z], [r * k, 1.9 * r * k, 1.45 * r * k], 0, .34, s + z,
            up => shade(shale, .9 + .36 * up));
      }
    }
    for (let s = 5; s < road.length; s += 4 + random() * 11) {
      if (bore(s) || SLIPSTREAM_JUMPS.some(j => s >= j.lip - 3 && s <= j.bank + 3) || slides.some(at => Math.abs(at - s) < 12) || crossings.some(at => Math.abs(at - s) < 20)) continue;
      const r = .55 + random() * 1.7, u = side * (edge + r * 1.4 + .32 + random() * 2.5);
      const f = scenery.stand(s, u, { turn: random() * 360 });
      f.at[1] = scenery.kit.bankHeight(s, u);
      const c = random() < .5 ? blend(shale, gravel, random() * .5) : brush;
      scenery.lump(scenery.facets(s, 12, 20), f, [0, 0, 0], [r, r * (.6 + random()), r * 1.16], 0, .38, s,
        (up, out) => shade(c, .85 + .36 * up + .21 * out));
      if (random() > .58) scenery.stone(s + 1, side * (edge + .46 + random() * .7), .24 + random() * .21, gravel);
    }
  }
}

export function buildMountain(kit: RoadKit, scenery: RoadScenery, traffic: RoadMeeting[]) {
  for (const [from, to] of SLIPSTREAM_SPANS) {
    kit.verges(from, to);
    for (let s = from; s < to; s += 300) hem(kit, shade(gravel, .6), s, Math.min(to, s + 300));
  }
  kit.country([-430, -2980, 390, 360], 10, { most: 310 });
  buildRavines(kit, scenery);
  rapids(kit, scenery);
  const slides = traffic.filter(m => m.kind === 'stones');
  outcrops(scenery, slides);
  buildTunnels(kit);
  const clear = [...slides.map(slide => slide.at), 2430, 2730, 2810];
  plantMountain(kit, sun, s => flow(s) > .18 ? channel(s) : 0, clear);
  banks(scenery, clear);
}
