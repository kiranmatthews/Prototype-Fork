import { DownhillCourse, readTable, type RoadPiece, type SoftTable } from '../downhill/course';
import { CHIMEWORKS_ROUTE } from './astra-chimeworks';
import { SLIPSTREAM_1_LEVEL } from './slipstream-1';
import { SLIPSTREAM_2_END, slipstream2Point } from './slipstream-2';

// Keep the plan of all three acts. The first ribbon needs more room to turn on
// dirt without its banked walls. The second spiral winds out from the long
// straight between the old keys and returns to the start of the crescendo.
type Plan = [x: number, z: number];
function plan(): Plan[] {
  const ribbon = SLIPSTREAM_1_LEVEL.components.find(c => c.t === 'vertramp')!;
  const points: Plan[] = [[0, 32]];
  for (const [x, z] of ribbon.pts!) points.push([x * 1.55, (ribbon.p[2] + z) * 1.55]);
  const reservoir = -930 - 738 * .55;
  for (let s = 0; s <= SLIPSTREAM_2_END; s += 10)
    points.push([16 + slipstream2Point(s)[0], reservoir - s]);
  const { overture, landingTurn, crescendo } = CHIMEWORKS_ROUTE;
  const spiral: Plan[] = [[12, -265], [18, -306], [44, -342], [86, -353], [126, -334],
    [142, -293], [130, -253], [93, -230], [54, -237], [14, -264], [-25, -293], [-37, -333], [-21, -376]];
  const end = reservoir - 984;
  for (const [x, , z] of [...overture, ...landingTurn]) points.push([x - 2, end + z]);
  for (const [x, z] of spiral) points.push([x - 2, end + z]);
  for (const [x, , z] of crescendo) points.push([x - 2, end + z]);
  points.push([12, end - 746]);
  return points;
}

// Spread each change of heading over the approach and exit, so the wheels
// follow a single fair curve even at a join between two of the old decks.
function descent(points: Plan[], grades: SoftTable): DownhillCourse {
  const turns: [station: number, angle: number][] = [];
  let length = 0, heading = 0;
  for (let i = 1; i < points.length; i++) {
    const dx = points[i][0] - points[i - 1][0], dz = points[i][1] - points[i - 1][1];
    const h = Math.atan2(dx, -dz), delta = h - heading;
    turns.push([length, Math.atan2(Math.sin(delta), Math.cos(delta))]);
    length += Math.hypot(dx, dz);
    heading = h;
  }
  const pieces: RoadPiece[] = [];
  for (let s = 2; s <= length; s += 2) {
    let bend = 0;
    for (const [at, turn] of turns) {
      const reach = 54;
      if (Math.abs(s - at) < reach) bend += turn * (1 + Math.cos(Math.PI * (s - at) / reach)) / (2 * reach);
    }
    pieces.push([2, bend, readTable(grades, s)]);
  }
  return new DownhillCourse(pieces, { at: [0, 500, 32] });
}

// Ease the pitch on the way into each spiral. Leave the long fall through
// the reservoir, with shallow rolls where the old launch ramps stood.
export const SLIPSTREAM_ROAD = descent(plan(), [
  [0, .09], [54, .15], [150, .18], [234, .115], [320, .17], [424, .11],
  [500, .12], [560, .085], [752, .09], [877, .145], [1020, .18], [1130, .105],
  [1210, .155], [1330, .18], [1480, .13], [1640, .245], [1710, .035],
  [1780, .19], [1870, .15], [1980, .21], [2040, .065], [2115, .155],
  [2250, .11], [2330, .2], [2390, .075], [2470, .15], [2620, .1],
  [2740, .19], [2800, .225], [2865, .08], [2990, .19], [3090, .135],
  [3200, .165], [3320, .095], [3510, .11], [3630, .18], [3740, .14],
  [3830, .085], [3920, .15], [4020, .22], [4090, .075], [4172, .025],
]);
export const SLIPSTREAM_FINISH = SLIPSTREAM_ROAD.length - 90;

// [upper crossing, tunnel entrance, tunnel exit], all measured along the dirt.
export const SLIPSTREAM_TUNNELS = [[558, 782, 930], [3242, 3582, 3700]] as const;
