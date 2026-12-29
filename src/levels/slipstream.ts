import type { CustomComponent, CustomLevelData } from '../level';
import { mix, smooth, type Point3 } from '../downhill/course';
import type { RoadMeeting } from '../downhill/traffic';
import { lazySourceField } from './lazy-source';
import { ROAD_HALF, RoadKit, round, tint } from './low-road-kit';
import { inStand, RoadScenery } from './low-road-scenery';
import { SLIPSTREAM_FINISH as finish, SLIPSTREAM_ROAD as road } from './slipstream-route';
import { buildMountain, land, sun } from './slipstream-mountain';

// The encounter metre is where the rider meets the hazard, not a spawn point.
// Keep the bends inside the two tunnels clear and bring the stones down the
// high side of each cut. An open lane always leads out of the spill.
const traffic: RoadMeeting[] = [
  { kind: 'stones', at: 166, from: 1 },
  { kind: 'cart', at: 365, way: 'up', speed: 13 },
  { kind: 'cones', at: 490, side: -1, length: 42 },
  { kind: 'stones', at: 1066, from: -1 },
  { kind: 'cart', at: 1264, way: 'up', speed: 14 },
  { kind: 'cart', at: 1498, way: 'down', speed: 10 },
  { kind: 'stones', at: 1608, from: -1 },
  { kind: 'cart', at: 1826, way: 'up', speed: 14, lane: -2.2 },
  { kind: 'cart', at: 1826, way: 'down', speed: 11, lane: 2.2 },
  { kind: 'cones', at: 2016, side: 1, length: 44 },
  { kind: 'stones', at: 2140, from: 1 },
  { kind: 'cart', at: 2480, way: 'up', speed: 15 },
  { kind: 'cart', at: 2606, way: 'down', speed: 9 },
  { kind: 'stones', at: 2760, from: -1 },
  { kind: 'cart', at: 2948, way: 'up', speed: 15, lane: -2.2 },
  { kind: 'cart', at: 2948, way: 'down', speed: 12, lane: 2.2 },
  { kind: 'stones', at: 3114, from: 1 },
  { kind: 'cones', at: 3208, side: -1, length: 51 },
  { kind: 'cart', at: 3516, way: 'up', speed: 12 },
  { kind: 'stones', at: 3790, from: 1 },
  { kind: 'cart', at: 3968, way: 'up', speed: 16 },
];

const checkpoints = [
  [310, 'Into the switchbacks'], [538, 'Above the first tunnel'], [946, 'Out of the spiral'],
  [1226, 'The long descent'], [1540, 'Upper rapids'], [1750, 'Reservoir approach'],
  [1978, 'The spillway'], [2194, 'High route'], [2410, 'The sluice'], [2718, 'Gorge crossing'],
  [3010, 'The last wood'], [3280, 'Second spiral'], [3554, 'The lower tunnel'], [3876, 'Home stretch'],
] as const;

// A short log teaches the grind. The one over the reservoir is propped
// up off the bank and feeds the rider back to the dirt after the crystal.
function logRide(kit: RoadKit, scenery: RoadScenery, from: number, to: number, side: number, height: number) {
  const steps = Math.ceil((to - from) / 2), line: Point3[] = [], pts: NonNullable<CustomComponent['pts']> = [];
  const wood = tint('#604434'), heart = tint('#d6a264');
  for (let i = 0; i <= steps; i++) {
    const t = i / steps, s = mix(from, to, t), u = side * (3.65 - .7 * smooth(.62, 1, t));
    const rise = .42 + height * smooth(0, .62, t) * smooth(1, .7, t);
    const p = kit.point(s, u, rise - .3);
    line.push(p);
    pts.push([round(p[0] - line[0][0]), round(p[2] - line[0][2]), 0, round(p[1] - line[0][1])]);
    if (i % 6 === 3 && rise > .8) {
      const foot = kit.point(s, side * 5.96, -.95), top = road.place(s, side * 5.96, rise - .47);
      const brace = kit.point(s, u, rise - .48);
      const pile = scenery.facets(s, 28, 48);
      scenery.limb(pile, [foot, top], () => .21, 6, () => wood);
      scenery.limb(pile, [top, brace], () => .17, 6, () => wood);
    }
  }
  scenery.limb(scenery.facets(from, line.length * 8 + 2, line.length * 16), line,
    t => .34 - .05 * t, 8, (_, up) => up > .65 ? heart : wood);
  const [x, y, z] = line[0];
  kit.add({ t: 'rail', p: [x, round(y + .3), z], pts, invisible: true, grp: 7, nm: 'Fallen cedar' });
  for (let i = 3; i < steps; i += 4) {
    const [x, y, z] = line[i];
    kit.add({ t: 'wumpa', p: [x, round(y + 1.25), z], grp: 8 });
  }
}

function finishLine(kit: RoadKit, scenery: RoadScenery) {
  const dark = tint('#313236'), light = tint('#f5e5c6'), wood = tint('#795642');
  kit.finish(finish);
  scenery.chequers(finish, dark, light);
  // Mark the whole width of the finish well before the line comes into
  // view below the last crest. Keep both shoulders free for grinds.
  const f = scenery.stand(finish, 0);
  for (const side of [-1, 1]) {
    scenery.box(scenery.facets(finish, 8, 10), f, [side * 6.7, 2.5, 0], [.42, 11, .42], wood);
  }
  for (let i = 0; i < 18; i++) for (let row = 0; row < 2; row++) {
    const x = i * .75 - 6.75, y = 5.9 + row * .75;
    scenery.face(scenery.sheet(finish, 4, 2), [inStand(f, x, y, 0), inStand(f, x + .75, y, 0),
      inStand(f, x + .75, y + .75, 0), inStand(f, x, y + .75, 0)], (i + row) % 2 ? dark : light);
  }
  scenery.barrier(road.length - 4);
}

function stock(kit: RoadKit, scenery: RoadScenery) {
  kit.add({ t: 'clock', p: kit.point(24, 3.2), grp: 8 });
  for (const [s, name] of checkpoints) kit.checkpoint(s, 0, name);
  finishLine(kit, scenery);
  scenery.barrier(4);

  logRide(kit, scenery, 1324, 1390, 1, .72);
  logRide(kit, scenery, 2230, 2350, -1, 3.8);
  kit.add({ t: 'crystal', p: kit.point(2309, -3.64, 5.25), grp: 8, nm: 'Reservoir high route' });

  // Short runs trace the escape lane ahead of a spill or lead into the
  // inside of a corner. Leave room ahead of each checkpoint to straighten.
  for (const [from, to, u] of [
    [43, 72, 1.25], [120, 176, -2.65], [244, 273, -1.8], [347, 375, 1.25],
    [473, 521, 2], [590, 625, -1.7], [704, 732, -1.45], [842, 884, -.6],
    [1026, 1075, 2.65], [1130, 1165, 1.9], [1300, 1321, 3.65],
    [1460, 1502, -1.4], [1572, 1621, 2.7], [1686, 1728, 0], [1804, 1839, 0],
    [1890, 1925, 1.4], [2014, 2063, -1.8], [2098, 2147, -2.55],
    [2208, 2229, -3.65], [2442, 2477, 1.35], [2520, 2555, -1.65],
    [2654, 2682, 1.65], [2732, 2774, 2.6], [2835, 2870, 0], [2927, 2962, 0],
    [3079, 3121, -2.65], [3196, 3259, 1.9], [3334, 3376, 1.5],
    [3478, 3520, 1.25], [3620, 3662, 0], [3755, 3804, -2.65],
    [3926, 3975, 1.5], [4022, 4064, 0],
  ]) kit.fruit(from, to, 7, () => u);

  // The box line changes sides between straights. The last box in the
  // two longest rows pays for riding right alongside the drop.
  // After the high grind a perfect exit carries him closer to the middle.
  const outer = 4.05;
  for (const [s, lane, count] of [[82, outer, 3], [392, -outer, 3], [988, outer, 3], [1430, -outer, 4],
    [1762, -outer, 3], [2083, -outer, 3], [2378, -2.65, 3], [2564, -outer, 3], [2816, outer, 4],
    [3030, -outer, 3], [3563, outer, 3], [4000, -outer, 3]]) {
    for (let i = 0; i < count; i++) {
      const at = s + i * 3.2;
      kit.add({ t: 'crate', kind: i === 3 ? 'life' : 'wood', p: kit.point(at, lane, -.035),
        yaw: kit.yaw(at), grp: 8, nm: 'Edge line' });
    }
  }
}

function buildComponents() {
  const kit = new RoadKit(land);
  kit.road();
  const scenery = new RoadScenery(kit, { sun, grp: 6, stretch: 100, seed: 928 });
  buildMountain(kit, scenery, traffic);
  stock(kit, scenery);
  scenery.flush();
  kit.spine();
  return kit.components;
}

const start = road.place(14, 0, .25);
export const SLIPSTREAM_LEVEL: CustomLevelData = {
  v: 1, name: 'The Slipstream', spawn: start, killY: -205, startWarpPad: false, alwaysSkate: true,
  allBalanceCrates: true, perfectGrindBoost: true, jungleStyle: 'greybox', greyboxColours: true,
  downhill: { halfWidth: ROAD_HALF, forgiving: [192, 430], manuals: true, fatalEdges: true, surface: 'dirt', traffic, earth: '#806851' },
  medalTimes: { gold: 160, silver: 210, bronze: 285 },
  sky: 'day', keepPlayFog: true,
  atmosphere: {
    backdrop: 'sky', fogEnabled: true, fogNear: 40, fogFar: 390, fogColor: '#bacecf', drawDistance: 520,
    ambientSky: '#c6d6e4', ambientGround: '#94816c', ambientIntensity: 1.2,
    sunColor: '#ffe1b0', sunIntensity: 4.8, sunDirection: sun, fillColor: '#b0c3dc', fillIntensity: .4, shadowStrength: .95,
  },
  groups: ['Dirt road', 'Course markers', 'Cut banks', 'Mountain ridges', 'Rapids', 'Forest',
    'Rails and barriers', 'Checkpoints and pickups', 'Road centre', 'Tunnel bores'].map((nm, i) => ({ id: i + 1, nm, editorOnly: true })),
  components: [],
};
lazySourceField(SLIPSTREAM_LEVEL, 'components', buildComponents);
