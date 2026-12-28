import { Plan, rad } from '../ripcord-river-greybox/kit.mjs';

// The survey is in metres along the centre of the track. Positive u is right
// on the road, towards the camera on the two eastbound promenades.
export const plan = new Plan({ heading: 90 });
for (const [s, heading] of [
  [510, 90],
  [554, 0],
  [760, 0],
  [838, -55],
  [912, -55],
  [1048, 55],
  [1110, 55],
  [1300, -72],
  [1368, 0],
  [1446, 0],
  [1490, 90],
  [2120, 90],
  [2164, 0],
  [2350, 0],
  [2460, 73],
  [2550, 73],
  [2680, -71],
  [2745, -71],
  [2860, 0],
  [3000, 0],
])
  plan.go(s - plan.length, heading - plan.h.at(-1));

export const corner = 44;
export const profiles = [
  [-27, 510],
  [1490, 2120],
];
export const inProfile = (s) => profiles.some(([a, b]) => s >= a && s <= b);

// Project on the local tangent, including the fraction between survey points.
export function locate(pos, guess) {
  const i = plan.station(pos.x, pos.z, guess),
    { x, z, h } = plan.at(i),
    dx = pos.x - x,
    dz = pos.z - z;
  const sin = Math.sin(rad(h)),
    cos = Math.cos(rad(h));
  return { s: i + dx * sin - dz * cos, u: dx * cos + dz * sin, h };
}
