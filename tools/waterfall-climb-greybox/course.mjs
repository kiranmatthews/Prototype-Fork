// The river is laid out in running metres, independent of elevation. Heading
// is clockwise from north. A constant bearing leaves room to wait for a boat
// or time a jump. The ramps into and out of a bend ease the yaw rate.
export const FALLS = 470;
export const MILL = FALLS + 40; // forty extra metres to turn off the first cliff
export const UPPER = MILL + 405;
export const CROWN = UPPER + 442;
export const LOCK = CROWN + 32;
export const FOUNTAIN = LOCK + 26;

const bearing = [
  [-32, 0], [4, 0], [44, 46], [51, 46], [134, -52], [158, -52],
  [218, 0], [246, 0], [310, 88], [338, 88], [398, 0],
  [451, 0], [FALLS + 17, 90],
  [FALLS + 280, 90], [FALLS + 316, 0],
  [MILL + 285, 0], [MILL + 339, 78], [MILL + 364, 78],
  // Relax the bend between the teeth. A charged board on moss needs the
  // available turning grip for the crossing, then for the cut to the boxes.
  [UPPER + 8, 144], [UPPER + 43, 151], [UPPER + 84, 150],
  [UPPER + 107, 155], [UPPER + 130, 164], [UPPER + 149, 158],
  [UPPER + 168, 180], [UPPER + 190, 180], [UPPER + 247, 90],
  [UPPER + 339, 90], [UPPER + 409, 0],
  [CROWN - 16, 0], [CROWN + 15, 90],
  [CROWN + 166, 90], [LOCK + 164, 0],
  [LOCK + 185, 0], [LOCK + 217, -27], [LOCK + 250, 0],
  [LOCK + 264, 0], [FOUNTAIN + 268, 90], [FOUNTAIN + 420, 90],
];

const rad = Math.PI / 180;
// A trapezoidal rate gives a circular middle and a soft entry and exit.
// Unlike a spline through distant targets, a flight never gains length.
export function heading(d) {
  const i = bearing.findIndex(([end]) => d < end);
  if (i === -1) return bearing.at(-1)[1];
  if (i === 0) return bearing[0][1];
  const [start, a] = bearing[i - 1], [end, b] = bearing[i];
  const t = (d - start) / (end - start), k = .11;
  const ramp = x => x * x / (2 * k);
  const turn = t < k ? ramp(t) : t > 1 - k ? 1 - k - ramp(1 - t) : t - k / 2;
  return a + (b - a) * turn / (1 - k);
}

// Integrate once at quarter-metre intervals. A local offset is always
// perpendicular to the water, including at the seam between two scenes.
const samples = [[0, 0]];
for (let i = 0; i < bearing.at(-1)[0] * 4; i++) {
  const [x, z] = samples[i], a = heading((i + .5) / 4) * rad;
  samples.push([x + .25 * Math.sin(a), z - .25 * Math.cos(a)]);
}
export function frame(d) {
  const k = Math.max(0, Math.min(samples.length - 1, Math.floor(4 * d)));
  const [x, z] = samples[k], angle = heading(d), f = angle * rad;
  const tx = Math.sin(f), tz = -Math.cos(f), left = d - k / 4;
  return { x: x + left * tx, z: z + left * tz, tx, tz, angle };
}
export function place(d, y, u = 0) {
  const { x, z, tx, tz } = frame(d);
  return [x - u * tz, y, z + u * tx];
}

// Walk the painted strip in short chords. Keep the same stations for the
// visible water, the kill polygon, the coping and the supports they meet.
export function cuts(a, b, step = 2.5) {
  const knots = [a, ...bearing.map(p => p[0]).filter(d => d > a && d < b), b];
  const out = [a];
  for (let i = 1; i < knots.length; i++) {
    const x = knots[i - 1], y = knots[i];
    const count = heading(x) === heading(y) ? 1 : Math.ceil((y - x) / step);
    for (let j = 1; j <= count; j++) out.push(x + (y - x) * j / count);
  }
  return out;
}

// On the five sandstone aprons the path turns *through* the frame. Keep
// north as screen-up so the stick rolls to the right as the ledge does.
export const aprons = [
  [439, FALLS + 20], [FALLS + 274, MILL + 279],
  [CROWN - 24, CROWN + 20], [CROWN + 161, LOCK + 169],
  [LOCK + 254, FOUNTAIN + 271],
];
export const stages = [
  [FALLS + 18, FALLS + 276, 14, 75],
  [CROWN + 16, CROWN + 163, 78, 115],
  [FOUNTAIN + 269, FOUNTAIN + 412, 112, 183],
];

// Projection onto the bend for the input-only route tests. Use the
// nearest *horizontal* station so going high does not skip part of a jump.
export function project(x, z, near, lo = near - 30, hi = near + 30) {
  let d = near, best = Infinity;
  for (let t = lo; t <= hi; t += 4) {
    const f = frame(t), q = (x - f.x) ** 2 + (z - f.z) ** 2;
    if (q < best) { d = t; best = q; }
  }
  let u;
  for (let i = 0; i < 6; i++) {
    const f = frame(d), dx = x - f.x, dz = z - f.z;
    u = -dx * f.tz + dz * f.tx;
    const k = (heading(d + .1) - heading(d - .1)) * rad / .2;
    d += (dx * f.tx + dz * f.tz) / Math.max(.4, 1 - u * k);
  }
  return { d, u };
}
