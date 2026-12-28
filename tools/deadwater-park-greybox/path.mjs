// Metres along the unloaded slide, beginning 40 m back from the old admission gantry.
// The projected distance stays still while the rider turns upside down in a ring.
import { Plan, rad } from '../ripcord-river-greybox/kit.mjs';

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
  [983, -270],
  [1390, -270],
  [1484, -360],
  [1630, -360],
  [1694, -450],
  [1700, -450],
  [1812, -573],
  [1926, -694],
  [1977, -694],
  [2020, -720],
  [2170, -720],
];
for (let i = 1; i < tangents.length; i++) {
  const [s, h] = tangents[i],
    [last, prev] = tangents[i - 1];
  plan.go(s - last, h - prev);
}

export const side = [988, 1376];
export const yaw = s => ((((180 - plan.at(s).h) % 360) + 360) % 360) - 180;
export function across(s, p) {
  const { x, z, h } = plan.at(s);
  return (p.x - x) * Math.cos(rad(h)) + (p.z - z) * Math.sin(rad(h));
}

// The old splash coaster has three 20 m side steps. Each one starts and ends at
// the same station. Only the actual loop and its camera knots climb over the top.
export const summit = 2170;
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
  [1009, 39],
  [1019, 42],
  [1040, 42],
  [1061, 45.3],
  [1072, 45.3],
  [1080, 51.3],
  [1093, 51.3],
  [1101, 57.3],
  [1115, 57.3],
  [1124, 68],
  [1150, 68],
  [1160, 68],
  [1192, 66],
  [1240, 66],
  [1320, 66],
  [1386, 66],
  [1484, 53],
  [1492, 53],
  [1538, 25],
  [1554, 30],
  [1630, 26],
  [1700, 26],
  [1780, 15],
  [1870, 8],
  [1972, -10],
  [2020, -10],
  [2062, -30],
  [2080, -21],
  [2112, -24],
  [2170, -24],
  [2250, -94],
  [2264, -94],
  [2318, -116],
  [2334, -116],
  [2368, -132],
  [2370, -132],
  [2390, -130],
  [2422, -136],
  [2512, -136],
  [2584, -201],
  [2690, -201],
];
export function elevation(s) {
  const i = profile.findIndex(k => k[0] >= s);
  if (i <= 0) return profile[i < 0 ? profile.length - 1 : 0][1];
  const [a, from] = profile[i - 1],
    [b, to] = profile[i];
  const f = (s - a) / (b - a);
  return from + (to - from) * (0.5 - 0.5 * Math.cos(Math.PI * f));
}
