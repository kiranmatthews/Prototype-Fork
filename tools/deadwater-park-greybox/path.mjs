// The admission deck and the chute use their own local coordinates up
// to the photo bridge. From the bridge (170), s measures distance in
// plan. On the coaster, s is distance along the valley floor.
import { Plan, rad } from '../ripcord-river-greybox/kit.mjs';

export const raceway = new Plan({ x: -18, z: 100, heading: 180 }).go(60).go(116, -180).go(62);
export const plan = new Plan({ x: -18, z: 224 });
export const tangents = [
  [0, 0],
  [214, 0],
  [296, -90],
  [351, -90],
  [475, -270],
  [530, -270],
  [614, -360],
  [763, -360],
  [850, -302],
  [927, -302],
  [979, -360],
  [1021, -360],
  [1067, -270],
  [1514, -270],
  [1570, -360],
  [1622, -360],
  [1768, -360],
  [1832, -450],
  [1838, -450],
  [1950, -573],
  [2064, -694],
  [2115, -694],
  [2158, -720],
  [2308, -720],
];
for (let i = 1; i < tangents.length; i++) {
  const [s, h] = tangents[i],
    [last, prev] = tangents[i - 1];
  plan.go(s - last, h - prev);
}

// Both quarter turns run under the same north-facing lens.
export const side = [1067, 1514];
// Off-course buildings in the lower terraces keep their local registration.
export const lower = [plan.at(1622).x - 605.13, 0, plan.at(1622).z + 362.6];
export function across(s, p) {
  const { x, z, h } = plan.at(s);
  return (p.x - x) * Math.cos(rad(h)) + (p.z - z) * Math.sin(rad(h));
}

// The old splash coaster has three 20 m side steps. The track and the ordered camera
// spine go over the top. The profile describes the approach and exit decks.
export const summit = 2308;
export const hoops = [90, 160, 428].map(s => summit + s);
plan.go(520);
export const gate = summit + 482;
export const profile = [
  [-16, 130],
  [69, 130],
  [116, 70],
  [124, 70],
  [162, 108],
  [214, 108],
  [293, 95],
  [348, 95],
  [454, 75],
  [523, 75],
  [606, 60],
  [630, 60],
  [654, 60],
  [686, 58],
  [714, 58],
  [752, 58],
  [850, 43],
  [872, 43],
  [887, 39],
  [1093, 39],
  [1103, 42],
  [1186, 42],
  [1196, 42.3],
  [1199, 43.1],
  [1210, 43.1],
  [1218, 51.3],
  [1231, 51.3],
  [1239, 57.3],
  [1253, 57.3],
  [1262, 68],
  [1288, 68],
  [1298, 68],
  [1330, 66],
  [1378, 66],
  [1458, 66],
  [1514, 66],
  [1570, 61],
  [1622, 53],
  [1630, 53],
  [1676, 25],
  [1692, 30],
  [1768, 26],
  [1838, 26],
  [1918, 15],
  [2008, 8],
  [2110, -10],
  [2158, -10],
  [2200, -30],
  [2218, -21],
  [2250, -24],
  [2308, -24],
  [2388, -94],
  [2402, -94],
  [2456, -116],
  [2472, -116],
  [2506, -132],
  [2508, -132],
  [2528, -130],
  [2560, -136],
  [2650, -136],
  [2722, -201],
  [2828, -201],
];
export function elevation(s) {
  // Ease out of the trough over four metres, then hold one launch
  // angle through every takeoff mark on the tipping-bucket ramp.
  if (s >= 1676 && s <= 1692) {
    const d = s - 1676;
    return 25 + (5 / 14) * (d < 4 ? (d * d) / 8 : d - 2);
  }
  const i = profile.findIndex(k => k[0] >= s);
  if (i <= 0) return profile[i < 0 ? profile.length - 1 : 0][1];
  const [a, from] = profile[i - 1],
    [b, to] = profile[i];
  const f = (s - a) / (b - a);
  return from + (to - from) * (0.5 - 0.5 * Math.cos(Math.PI * f));
}
