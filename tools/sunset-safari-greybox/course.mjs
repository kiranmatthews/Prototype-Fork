import { layout } from './kit.mjs';
import { banks } from './banks.mjs';
import { bluffs } from './bluffs.mjs';
import { river } from './river.mjs';
import { mill } from './mill.mjs';
import { race } from './race.mjs';
import { valley } from './valley.mjs';
import { falls } from './falls.mjs';
import { landmarks } from './landmarks.mjs';
import { markings } from './markings.mjs';

// Guide the engine's nearest-segment search even through gaps. The climb
// wraps a whole turn, and the end passes straight over the beginning.
// Both need distinct heights on the way past the same point twice.
export const heights = [
  [-10, 2.55], [2, 2.55], [9, 1.9], [23, 1.6], [39, .4], [48, 1.15], [57, -1.6], [67, -.9], [76, .55], [87, 3], [98, 3], [112, 4.15], [128, 3],
  [150, 4.5], [165, 5.9], [181, 9], [198, 10], [214, 10], [228, 13.5], [253, 13.5], [268, 14.3],
  [277, 18.95], [283, 21.65], [286, 21.65], [295, 17.75], [315, 20.6], [335, 22.5], [353, 25.2], [365, 26.6], [386, 26.6],
  [397, 29.7], [420, 34.7], [442, 44.35], [449, 44.35], [466, 41], [479, 38.37], [489, 40.2], [515, 36], [563, 33], [583, 32],
  [624, 27.6], [649, 27.6], [672, 25], [693, 23.7], [721, 20.7], [738, 16.45], [746, 10.45], [755, 10.45], [762, 14], [774, 14], [779, 15.4], [793, 15.4],
  [803, 15.8], [812, 14], [821, 13.05], [869, 13.05], [877, 14], [886, 16.5], [895, 15.55], [943, 15.55],
  [949, 17.05], [954, 20.5], [959, 20.5], [964, 15.35], [973, 16.3], [980, 18.8], [993, 20.6], [1024, 24], [1032, 24], [1045, 22], [1152, 23.85], [1164, 22],
  [1173, 18.5], [1200, 17.6], [1224, 19.3], [1235, 20.8], [1250, 23.5], [1262, 20.1], [1271, 18.65], [1338, 18.65], [1351, 20],
  [1390, 18], [1405, 13.6], [1416, 8.1], [1426, 8.9], [1436, 7.9], [1456, 11.4], [1468, 10.65], [1498, 10], [1523, 4], [1563, 4],
  [1583, 6.85], [1591, 6.85], [1606, 10.2], [1630, 12.4], [1642, 14.1], [1663, 15.2], [1705, 14.7],
  [1707, 14.7], [1717, 10.6], [1725, 11], [1734, 17.75], [1745, 20.4], [1770, 22.8], [1782, 22.8], [1799, 28.8], [1817, 31.7], [1843, 34.45],
  [1866, 39.6], [1886, 39.6], [1897, 43], [1920, 47.2], [1934, 50.25], [1951, 55.6], [1966, 57.1],
  [1985, 62.3], [1996, 62.3], [2009, 59.65], [2049, 54.2], [2069, 55.95], [2087, 51], [2119, 45.4], [2135, 45.4], [2147, 48.1], [2155, 47.15],
  [2171, 42.65], [2194, 43.95], [2206, 44.85], [2256, 44.85], [2274, 43.9], [2285, 42.6],
  [2302, 33.45], [2309, 34.05], [2318, -.75], [2327, -.75], [2333, -.48], [2350, -.48],
];

export function course() {
  const k = layout();
  banks(k);
  bluffs(k);
  river(k);
  mill(k);
  race(k);
  valley(k);
  falls(k);
  landmarks(k);
  markings(k);
  k.scene(30, 'The camera path');
  // Tuck under the crossing limb with a low runner. The upper fork
  // is outside this volume. Both paths keep the same input direction.
  k.shot('In the hollow', 177, 201.5, 2.7, 1.72, 6.8, 16, 61, 8.5, 17.6);
  // Aim the steady part of the shot at the spindle. At the very
  // centre every spoke is equally close to the steering path.
  // Leave the outside paddles in the feather so the turn still reads.
  k.shot('The eye of the mill', 806, 884, 15, 2.5, 17.7, 61, 61, 26, 76, 72, 0, 25);
  // This wheel faces +X. Trim the exit end of its volume while
  // keeping the entrance fixed. The fixed view needs to fade all
  // the way out before the turn down to the sluice can take over.
  const millExit = k.shot('The second spindle', 880, 958, 17, 2.5, 17.7, 61, 61, 26, 76, 72, 0, -25);
  millExit.s[2] -= 13;
  millExit.p[0] -= 6.5;
  // Let the player see the two destinations before dropping onto a
  // spring. Return to the running pitch as the lift takes over.
  k.shot('Look up to the fig', 367, 398.5, 29.5, 5.65, 15.8, 10.75, 61, 11.5, 44);
  k.shot('Round the upper trunk', 1873, 1900, 40, 3.55, 13.7, 17.75, 61, 13.45, 40);
  // One smooth climb above each pool. Ride the bend throughout,
  // including the turn out of the sluice when the rim is submerged.
  k.shot('Under the arc', 269, 335, 17.5, 2.7, 16.65, 62, 61, 20, 62, 58).cameraFollowCourse = true;
  k.shot('Over the scour', 463, 527, 35, 3, 18.3, 62, 61, 22, 66, 64).cameraFollowCourse = true;
  k.shot('Onto the powder bar', 952, 986, 17, 3, 16.85, 62, 61, 10, 52, 43).cameraFollowCourse = true;
  k.shot('Over the herd', 1139, 1243, 17, 3.65, 16.65, 50, 61, 26, 78, 96).cameraFollowCourse = true;
  k.shot('Into the eddy', 1375, 1474, 11, 3, 17.5, 51, 61, 28, 80, 112).cameraFollowCourse = true;
  k.shot('Between the roots', 1686, 1748, 13, 2.75, 16.9, 66, 61, 16, 46, 51).cameraFollowCourse = true;
  // The stone overtakes from behind. Look over its top at the refuges
  // on the two sides of the curve, then duck back under the rib cage.
  k.shot('Over the stone', 1496, 1550, 6, 1.9, 17.55, 40, 61, 18, 48);
  // The landing on the ear is high above the takeoff. Show the crystal
  // before we reach the spring. Feather out in time for the first jump.
  k.shot('Between the ears', 2196, 2236, 46, 5.65, 15.8, 10.75, 61, 15, 40);
  k.spine(heights);
  return k.finish();
}
