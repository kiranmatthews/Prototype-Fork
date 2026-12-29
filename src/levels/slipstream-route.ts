import { DownhillCourse, mix, readTable, type Point3, type RoadPiece, type SoftTable } from '../downhill/course';
import type { CustomLevelData } from '../level';
import { ASTRA_CHIMEWORKS_LEVEL } from './astra-chimeworks';
import { SLIPSTREAM_1_LEVEL } from './slipstream-1';
import { SLIPSTREAM_2_LEVEL, slipstream2Fork, slipstream2Point } from './slipstream-2';

// The original three-act level's ordered lane, in its original world space.
// Distance along the map stays independent of the pitch of the road.
type Plan = [x: number, z: number];
const reservoir: Plan = [16, -898];
function lane(level: CustomLevelData, [x, z]: Plan, start = Infinity): Plan[] {
  return level.components.filter(c => c.t === 'camnode' && c.p[2] <= start)
    .map(c => [c.p[0] + x, c.p[2] + z]);
}
const step = .5;

// Restore the second spiral of the mountain descent between the landing
// turn and the crescendo. Round its long chords before joining the keys.
function finale(): Plan[] {
  const end = lane(ASTRA_CHIMEWORKS_LEVEL, [0, 0]);
  const before = end.filter(([, z]) => z >= -230), after = end.filter(([, z]) => z <= -427);
  const turns: Plan[] = [[6, -215], [15, -230], [12, -265], [18, -306], [44, -342], [86, -353], [126, -334],
    [142, -293], [130, -253], [93, -230], [54, -237], [14, -264], [-25, -293], [-37, -333], [-21, -376],
    [18, -427], [8, -457]];
  const spiral: Plan[] = [];
  for (let i = 1; i < turns.length - 2; i++) {
    const a = turns[i - 1], b = turns[i], c = turns[i + 1], d = turns[i + 2];
    for (let j = 1; j <= 16; j++) {
      const t = j / 16;
      const arc = (k: number) => mix(b[k], c[k], t * t * (3 - 2 * t))
        + t * (1 - t) * .5 * ((1 - t) * (c[k] - a[k]) - t * (d[k] - b[k]));
      spiral.push([arc(0), arc(1)]);
    }
  }
  return [...before, ...spiral, ...after.slice(1)].map(([x, z]) => [x - 2, z - 1914]);
}

function stations(line: Plan[]): Plan[] {
  const out: Plan[] = [];
  let d = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], length = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (; d < length; d += step) {
      const t = d / length;
      out.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]);
    }
    d -= length;
  }
  return out;
}

function descent(grades: SoftTable): DownhillCourse {
  const line = stations([
    [0, 32], ...lane(SLIPSTREAM_1_LEVEL, [0, 0]),
    ...lane(SLIPSTREAM_2_LEVEL, reservoir, -32), ...finale(), [12, -2688],
  ]);
  // A short smoothing window rounds a corner locally, without
  // displacing later bends or smoothing the climb out of a launch.
  function blend(i: number, axis: number) {
    const n = 13 / step;
    if (i < n || i + n >= line.length) return line[i][axis];
    let sum = 0;
    for (let j = -n; j <= n; j++) sum += line[i + j][axis] * (1 + Math.cos(Math.PI * j / n));
    return sum / (2 * n);
  }
  const path = stations(line.map((_, i) => [blend(i, 0), blend(i, 1)]));
  // Read the change of direction across each pair of half metres,
  // unwrapping both loops. Integrate up from the original valley floor.
  const pieces: RoadPiece[] = [];
  let previous = 0, summit = 17;
  for (let i = 1; i + 1 < path.length; i++) {
    const a = path[i - 1], b = path[i + 1], fall = readTable(grades, step * i);
    const heading = Math.atan2(b[0] - a[0], a[1] - b[1]), turn = heading - previous;
    summit += step * ((pieces[pieces.length - 1]?.[2] ?? fall) + fall) / 2;
    pieces.push([step, Math.atan2(Math.sin(turn), Math.cos(turn)) / step, fall]);
    previous = heading;
  }
  return new DownhillCourse(pieces, { at: [path[0][0], summit, path[0][1]] }, step);
}

// Lip and far bank in metres along the road. Each bowl eases from
// downhill into an uphill face, with the last few metres at full pitch.
// The line through the air is only a reference for the camera and river.
export const SLIPSTREAM_JUMPS = [
  { name: 'Fir hollow', lip: 237, bank: 256, pitch: .4, drop: 7 },
  { name: 'Upper rapids', falls: { side: -1, high: 12, width: 13 }, lip: 1078, bank: 1109, pitch: .47, drop: 9 },
  { name: 'Reservoir breach', lip: 1484, bank: 1509, pitch: .43, drop: 7 },
  { name: 'Broken sluice', falls: { side: 1, high: 6, width: 8 }, lip: 1772, bank: 1801, pitch: .45, drop: 9 },
  { name: 'Great falls', falls: { side: -1, high: 26, width: 21 }, lip: 2181, bank: 2226, pitch: .55, drop: 10 },
  { name: 'Rift', lip: 2336, bank: 2368, pitch: .46, drop: 8 },
  { name: 'Last flight', lip: 3476, bank: 3500, pitch: .47, drop: 8 },
];

function bowl(index: number, run: number, plunge: number, catchGrade: number): SoftTable {
  const { lip, bank, pitch, drop } = SLIPSTREAM_JUMPS[index];
  const through = drop / (bank - lip);
  return [[lip - run, plunge], [lip - 3, -pitch], [lip, -pitch],
    [lip + .5, through], [bank - .5, through], [bank, catchGrade]];
}

// Positive grades fall. Uphill shelves take speed back out of the
// straight runs before the rider has to lean into the next switchback.
export const SLIPSTREAM_ROAD = descent([
  [0, 0], [16, .05], [48, .31], [96, .24], [139, .14], [170, -.09], [193, .32],
  ...bowl(0, 17, .53, .09), [278, -.11], [305, .09], [354, .14],
  [414, .21], [462, .11], [519, .18], [566, .09], [612, .08],
  [655, .15], [697, .32], [744, -.13], [782, .08], [835, .24], [894, .14],
  [936, .04], [968, -.07], [999, .23], [1034, .53],
  ...bowl(1, 22, .54, .12), [1139, -.08], [1178, .06], [1210, -.16], [1252, .11],
  [1280, .26], [1328, .14], [1378, .09], [1410, .19], [1445, .48],
  ...bowl(2, 17, .52, .06), [1526, -.13], [1550, .05], [1590, .07],
  [1638, .12], [1678, .035], [1715, -.055], [1728, -.045], [1740, .7],
  ...bowl(3, 16, .66, .05), [1828, -.17], [1856, .06], [1896, .15],
  [1945, .025], [1986, .09], [2026, .04], [2078, .085], [2102, .13],
  [2128, .64], ...bowl(4, 25, .62, .13), [2249, -.15], [2262, .015],
  [2291, .53], ...bowl(5, 21, .55, .09), [2391, -.085], [2438, .13],
  [2480, .31], [2518, .18], [2564, .055], [2606, .105], [2645, .18],
  [2686, .32], [2738, .07], [2774, -.07], [2830, .12], [2890, .16],
  [2940, .055], [3000, .18], [3058, .28], [3118, .08], [3162, .135],
  [3202, .25], [3250, -.11], [3280, .08], [3320, .24], [3360, .08],
  [3414, .09], [3444, .54], ...bowl(6, 17, .59, .07), [3520, 0],
]);
// Give the final jump the full straight out of the last turn. The gate
// stands another 28 metres along its original run-out.
export const SLIPSTREAM_FINISH = SLIPSTREAM_ROAD.locate(12, -2598).s;

/** The road, both verges and their edge dressing end together. */
export const SLIPSTREAM_SPANS = [0, ...SLIPSTREAM_JUMPS.map(j => j.bank)]
  .map((from, i) => [from, SLIPSTREAM_JUMPS[i]?.lip ?? SLIPSTREAM_ROAD.length] as const);

export const SLIPSTREAM_TUNNELS = [
  { from: 498, to: 632, over: 373 },
  { from: 2508, to: 2616 },
  { from: 2998, to: 3116, over: 2658 },
];

// Track the new grade directly across from the high cedar, preserving
// the reservoir's authored lateral split and rise above the rapids.
export function reservoirFork(s: number, lift: number): Point3 {
  const fork = slipstream2Fork(s);
  const [x, , z] = slipstream2Point(s, -2 * fork);
  const { s: station } = SLIPSTREAM_ROAD.locate(x + reservoir[0] + 2 * fork, z + reservoir[1], 1660, 74);
  return [x + reservoir[0], SLIPSTREAM_ROAD.at(station).y + .4 * fork + lift, z + reservoir[1]];
}
