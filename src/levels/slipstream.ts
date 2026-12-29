import type { CustomComponent, CustomLevelData } from '../level';
import { CRATE_SIZE } from '../crateDimensions';
import { mix, smooth, type Point3 } from '../downhill/course';
import type { RoadMeeting } from '../downhill/traffic';
import { lazySourceField } from './lazy-source';
import { ROAD_HALF, RoadKit, round, tint } from './low-road-kit';
import { RoadScenery } from './low-road-scenery';
import { reservoirFork, SLIPSTREAM_FINISH as finish, SLIPSTREAM_ROAD as road, SLIPSTREAM_SPANS, SLIPSTREAM_JUMPS } from './slipstream-route';
import { buildMountain, MountainRoad, sun } from './slipstream-mountain';
import { breakaways } from './slipstream-breakaways';

// Keep the high cuts on the side that sheds rock. The loop, reservoir
// fork and winding part of the slalom have a clear line through them.
const traffic: RoadMeeting[] = [
  { kind: 'stones', at: 132, from: 1 },
  { kind: 'cart', at: 366, way: 'up', speed: 11, lane: -2.95 },
  { kind: 'stones', at: 709, from: -1 },
  { kind: 'cart', at: 862, way: 'up', speed: 14 },
  { kind: 'stones', at: 1016, from: -1 },
  { kind: 'cart', at: 1288, way: 'up', speed: 14, lane: -2.2 },
  { kind: 'cart', at: 1288, way: 'down', speed: 9, lane: 2.2 },
  { kind: 'stones', at: 1394, from: 1 },
  { kind: 'stones', at: 1884, from: 1 },
  { kind: 'cart', at: 2000, way: 'up', speed: 13 },
  { kind: 'cart', at: 2532, way: 'up', speed: 13 },
  { kind: 'stones', at: 2694, from: 1 },
  { kind: 'cart', at: 2860, way: 'up', speed: 12 },
  { kind: 'cart', at: 3078, way: 'up', speed: 14 },
  { kind: 'stones', at: 3304, from: 1 },
];

const checkpoints = [
  [178, 'Upper firs'], [350, 'Above the loop'], [645, 'Out of the mountain'],
  [830, 'Cedar bend'], [982, 'Upper rapids'], [1192, 'Reservoir approach'],
  [1410, 'The reservoir'], [1579, 'High route'], [1722, 'Spillway'],
  [1908, 'Slalom'], [2115, 'Great falls'], [2266, 'The rift'],
  [2456, 'The last wood'], [2650, 'Above the spiral'], [2844, 'The hollow'],
  [3032, 'Lower tunnel'], [3220, 'Crescendo'], [3377, 'Home stretch'],
] as const;

// Ride the top of the trunk. The short one stays on the right shoulder.
// The second follows the original high fork, clearing the river and
// returning to the road beyond the crystal.
function logRide(kit: RoadKit, scenery: RoadScenery, from: number, line: Point3[]) {
  const wood = tint('#604434'), heart = tint('#d6a264');
  const [x, y, z] = line[0];
  const pts: NonNullable<CustomComponent['pts']> = line.map(p =>
    [round(p[0] - x), round(p[2] - z), 0, round(p[1] - y)]);
  scenery.limb(scenery.facets(from, line.length * 8 + 2, line.length * 16), line,
    t => .39 - .1 * t, 8, (_, up) => up > .65 ? heart : wood);
  // Short snapped branches below the worn strip on top of the trunk.
  for (let i = 5; i < line.length - 4; i += i % 2 ? 7 : 5) {
    const [a, b, c] = line[i], side = i % 2 ? -1 : 1;
    const stub: Point3[] = [line[i], [a + side * .66, b - .21, c - .52], [a + side, b - .25, c - .88]];
    scenery.limb(scenery.facets(from, 17, 30), stub, t => .17 - t * .085, 5, t => t === 1 ? heart : wood);
  }
  kit.add({ t: 'rail', p: [x, round(y + .3), z], pts, invisible: true, grp: 7, nm: 'Fallen cedar' });
  for (let i = 3; i < line.length - 1; i += 4) {
    const [x, y, z] = line[i];
    kit.add({ t: 'wumpa', p: [x, round(y + 1.25), z], grp: 8 });
  }
}

function stock(kit: RoadKit, scenery: RoadScenery) {
  kit.add({ t: 'clock', p: kit.point(24, 3.2), grp: 8 });
  for (const [s, name] of checkpoints) kit.checkpoint(s, 0, name);
  kit.finish(finish);

  logRide(kit, scenery, 914, Array.from({ length: 31 }, (_, i) =>
    kit.point(914 + 2 * i, mix(3.65, 2.9, smooth(18, 30, i)), .13 + .72 * Math.sin(Math.PI * i / 30))));
  logRide(kit, scenery, 1608, Array.from({ length: 53 }, (_, i) => {
    const s = 270 + 2 * i, p = reservoirFork(s, .35);
    // Bed both ends in the dirt. After the crystal the tip stays in
    // the left lane so it doesn't run under a rider taking the middle.
    p[0] -= 2.6 * smooth(348, 374, s);
    const at = road.locate(p[0], p[2], 1660, 70);
    p[1] = mix(road.at(at.s).y + .1, p[1], smooth(270, 282, s) * smooth(374, 348, s));
    return p;
  }));
  kit.add({ t: 'crystal', p: reservoirFork(348, 1.6), grp: 8, nm: 'Reservoir high route' });

  // Trace the way out of each spill and into the tight turns with fruit.
  for (const [from, to, u] of [
    [45, 66, 1.2], [90, 139, -2.65], [158, 193, -1.8], [279, 307, 1.8],
    [325, 346, 1.8], [362, 404, 1.6], [442, 477, -1.6], [512, 547, -1.3],
    [575, 617, -.7], [667, 716, 2.65], [748, 783, 1.8], [841, 876, 1.55],
    [892, 913, 3.65], [981, 1023, 2.65], [1032, 1046, 0], [1199, 1234, 0],
    [1260, 1302, 0], [1351, 1400, -2.65], [1430, 1451, .5], [1586, 1607, -2.55],
    [1850, 1892, -2.65], [1942, 1970, -1.7], [1987, 2008, 1.6],
    [2026, 2061, -1.6], [2088, 2123, 1.55], [2254, 2289, 1.2], [2398, 2447, -2.5],
    [2500, 2542, 1.6], [2584, 2612, -.6], [2666, 2701, -2.65], [2731, 2780, -2.6],
    [2835, 2870, 1.6], [2911, 2946, 1.6], [2983, 3018, 1.4], [3044, 3086, 1.6],
    [3120, 3155, 1.6], [3190, 3225, 0], [3268, 3310, -2.65], [3358, 3393, 1.4],
  ]) kit.fruit(from, to, 7, () => u);

  // Keep the fruit on the projected flight, above the empty crossing.
  for (const { lip, bank, pitch } of SLIPSTREAM_JUMPS) {
    const run = bank + 6 - lip, p = road.at(lip), q = road.at(lip + run);
    kit.fruit(lip - 21, lip, 7, () => 0);
    for (let d = 7; d < run; d += 7) {
      const t = d / run;
      const y = mix(p.y, q.y, t) + t * (1 - t) * (pitch * run + p.y - q.y);
      kit.add({ t: 'wumpa', p: [mix(p.x, q.x, t), y + .92, mix(p.z, q.z, t)], grp: 8 });
    }
  }

  // Short clusters let a rider take the whole row in one spin. The last
  // box of each long row pays for holding the line alongside the drop.
  const outer = 4.05;
  for (const [s, lane, count] of [[76, outer, 3], [283, outer, 3], [665, outer, 3], [809, -outer, 4],
    [1000, outer, 3], [1208, -outer, 3], [1352, -outer, 3], [1541, -outer, 3], [1845, -outer, 4],
    [2275, outer, 3], [2612, -outer, 3], [2827, outer, 3], [3150, -outer, 3], [3382, outer, 3]]) {
    // The boxes stay aligned to world axes. Measure a metre along this
    // lane so their faces stay about 8 cm apart even on a diagonal bend.
    const a = road.place(s + 1, lane), b = road.place(s + 2, lane);
    const spacing = (CRATE_SIZE + .08) / Math.max(Math.abs(b[0] - a[0]), Math.abs(b[2] - a[2]));
    for (let i = 0; i < count; i++) {
      kit.add({ t: 'crate', kind: i === 3 ? 'life' : 'wood', p: kit.point(s + i * spacing, lane, -.035),
        grp: 8, nm: 'Edge line' });
    }
  }
}

function buildComponents() {
  const kit = new MountainRoad();
  for (const [from, to] of SLIPSTREAM_SPANS) kit.road(from, to);
  const scenery = new RoadScenery(kit, { sun, grp: 3, stretch: 100, seed: 928, facetsName: 'Boulders and brush' });
  buildMountain(kit, scenery, traffic);
  scenery.flush();
  breakaways(kit, sun);
  const wood = new RoadScenery(kit, { sun, grp: 7, facetsName: 'Fallen timber' });
  stock(kit, wood);
  wood.flush();
  kit.spine();
  return kit.components;
}

const start = road.place(14, 0, .25);
export const SLIPSTREAM_LEVEL: CustomLevelData = {
  v: 1, name: 'The Slipstream', spawn: start, killY: -24, startWarpPad: false, alwaysSkate: true,
  allBalanceCrates: true, crateLayoutRevision: 1, perfectGrindBoost: true, jungleStyle: 'greybox', greyboxColours: true,
  downhill: { halfWidth: ROAD_HALF, forgiving: [192, 430], manuals: true, fatalEdges: true, frameLaunches: true,
    surface: 'dirt', traffic, earth: '#806851' },
  medalTimes: { gold: 160, silver: 210, bronze: 285 },
  sky: 'day', keepPlayFog: true,
  atmosphere: {
    backdrop: 'sky', fogEnabled: true, fogNear: 40, fogFar: 390, fogColor: '#bacecf', drawDistance: 520,
    ambientSky: '#c6d6e4', ambientGround: '#94816c', ambientIntensity: 1.2,
    sunColor: '#ffe1b0', sunIntensity: 4.8, sunDirection: sun, fillColor: '#b0c3dc', fillIntensity: .4, shadowStrength: .95,
  },
  groups: ['Dirt road', 'Road edges', 'Cut banks', 'Mountain ridges', 'Rapids', 'Forest',
    'Trunks and cedars', 'Checkpoints and pickups', 'Road centre', 'Stone tunnels', 'Breakaways'].map((nm, i) => ({ id: i + 1, nm, editorOnly: true })),
  components: [],
};
lazySourceField(SLIPSTREAM_LEVEL, 'components', buildComponents);
