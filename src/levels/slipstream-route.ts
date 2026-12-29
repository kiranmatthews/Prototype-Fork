import { DownhillCourse, mix, type Point3, type RoadPiece } from '../downhill/course';
import type { CustomLevelData } from '../level';
import { ASTRA_CHIMEWORKS_LEVEL } from './astra-chimeworks';
import { SLIPSTREAM_1_LEVEL } from './slipstream-1';
import { SLIPSTREAM_2_LEVEL, slipstream2Fork, slipstream2Point } from './slipstream-2';

// The original three-act level's ordered lane, in its original world space.
// The straight approaches join the ends of the acts. Keep the reservoir
// slalom and the line down the middle of the keys, right up to the gate.
const reservoir: Point3 = [16, 60, -898];
function lane(level: CustomLevelData, [x, y, z]: Point3, start = Infinity): Point3[] {
  return level.components.filter(c => c.t === 'camnode' && c.p[2] <= start)
    .map(c => [c.p[0] + x, c.p[1] + y, c.p[2] + z]);
}
const step = .5;

// Re-space by distance on the map, independently of the grade. A short
// smoothing window rounds a corner locally, without displacing later bends.
function stations(line: Point3[]): Point3[] {
  const out: Point3[] = [];
  let d = 0;
  for (let i = 1; i < line.length; i++) {
    const a = line[i - 1], b = line[i], length = Math.hypot(b[0] - a[0], b[2] - a[2]);
    for (; d < length; d += step) {
      const t = d / length;
      out.push([mix(a[0], b[0], t), mix(a[1], b[1], t), mix(a[2], b[2], t)]);
    }
    d -= length;
  }
  return out;
}

function descent(): DownhillCourse {
  const line = stations([
    [0, 276, 32],
    ...lane(SLIPSTREAM_1_LEVEL, [0, 126, 0]),
    ...lane(SLIPSTREAM_2_LEVEL, reservoir, -32),
    ...lane(ASTRA_CHIMEWORKS_LEVEL, [-2, 12, -1914]),
    [12, 17, -2660],
  ]);
  // The old launch lips and landings become rolls in the dirt. Blend
  // elevation over more of the approach than the left/right steering.
  function blend(i: number, axis: number, reach: number) {
    const n = reach / step;
    if (axis !== 1 && (i < n || i + n >= line.length)) return line[i][axis];
    let sum = 0;
    for (let j = -n; j <= n; j++) {
      const index = Math.max(0, Math.min(line.length - 1, i + j));
      sum += line[index][axis] * (1 + Math.cos(Math.PI * j / n));
    }
    return sum / (2 * n);
  }
  const path = stations(line.map((_, i) => [blend(i, 0, 13), blend(i, 1, 26), blend(i, 2, 13)]));
  // DownhillCourse eases between successive bends. Read the change of
  // direction across each pair of half metres, unwrapping the full loop.
  const pieces: RoadPiece[] = [];
  let previous = 0;
  for (let i = 1; i + 1 < path.length; i++) {
    const a = path[i - 1], b = path[i + 1];
    const heading = Math.atan2(b[0] - a[0], a[2] - b[2]), turn = heading - previous;
    pieces.push([step, Math.atan2(Math.sin(turn), Math.cos(turn)) / step, (a[1] - b[1]) / (2 * step)]);
    previous = heading;
  }
  return new DownhillCourse(pieces, { at: path[0] }, step);
}

export const SLIPSTREAM_ROAD = descent();
export const SLIPSTREAM_FINISH = SLIPSTREAM_ROAD.locate(12, -2570).s;

// The lower pass of the original loop and a second cut through the
// Chimeworks bend. Only the first carries another leg of the road above it.
export const SLIPSTREAM_TUNNELS = [
  { from: 498, to: 632, over: 373 },
  { from: 2508, to: 2616 },
];

// The elevated fork is measured along -Z in the reservoir source. Keep
// that separate reference so the cedar spans the river on the old line.
export function reservoirFork(s: number, lift: number): Point3 {
  const fork = slipstream2Fork(s);
  const [x, y, z] = slipstream2Point(s, -2 * fork, .4 * fork + lift);
  return [x + reservoir[0], y + reservoir[1], z + reservoir[2]];
}
