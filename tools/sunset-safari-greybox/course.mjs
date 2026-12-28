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
  [-10, 0], [9, 0], [23, 1.6], [39, .4], [48, 1.15], [57, -1.6], [67, -.9], [76, .55], [87, 3], [98, 3], [112, 4.15], [128, 3],
  [150, 4.5], [165, 5.9], [181, 9], [198, 10], [214, 10], [228, 13.5], [253, 13.5], [268, 14.3],
  [278, 16.9], [295, 17.75], [315, 20.6], [335, 22.5], [353, 25.2], [365, 26.6], [386, 26.6],
  [397, 29.7], [420, 34.7], [442, 41], [466, 41], [489, 40.2], [515, 36], [563, 33], [583, 32],
  [624, 27.6], [649, 27.6], [672, 25], [693, 23.7], [721, 20.7], [751, 14], [793, 14],
  [803, 15.8], [812, 14], [821, 13.05], [869, 13.05], [877, 14], [886, 16.5], [895, 15.55], [943, 15.55],
  [952, 16.5], [963, 18.8], [980, 18.8], [993, 20.6], [1024, 24], [1032, 24], [1045, 22], [1164, 22],
  [1173, 18.5], [1200, 17.6], [1224, 19.3], [1235, 20.8], [1262, 20.8], [1271, 18.65], [1338, 18.65], [1351, 20],
  [1390, 18], [1405, 13.6], [1416, 8.1], [1426, 8.9], [1436, 7.9], [1456, 11.4], [1468, 10.65], [1498, 10], [1523, 4], [1563, 4],
  [1583, 6.85], [1591, 6.85], [1606, 10.2], [1630, 12.4], [1642, 14.1], [1663, 15.2], [1705, 14.7],
  [1729, 18], [1745, 20.4], [1770, 22.8], [1782, 22.8], [1799, 28.8], [1817, 31.7], [1843, 34.45],
  [1866, 39.6], [1886, 39.6], [1897, 43], [1920, 47.2], [1934, 50.25], [1951, 55.6], [1966, 57.1],
  [1985, 62.3], [2009, 62.3], [2049, 54.2], [2069, 55.95], [2087, 51], [2119, 45.4], [2155, 45.4],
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
  // Let the camera rise over the first wheel to show where to get
  // off. A feather longer than the half-width keeps the underlying
  // turn moving through the shot, even in the middle of the wheel.
  k.shot('The eye of the mill', 820, 870, 14, 2.25, 17.7, 54, 61, 34, 49, 57);
  // Let the player see the two destinations before dropping onto a
  // spring. Return to the running pitch as the lift takes over.
  k.shot('Look up to the fig', 367, 398.5, 29.5, 5.65, 15.8, 10.75, 61, 11.5, 44);
  k.shot('Round the upper trunk', 1873, 1900, 40, 3.55, 13.7, 17.75, 61, 13.45, 40);
  // Lift past the ledge, drop to face the first drifting charge,
  // then turn with the river to see the swim lane behind the switch.
  k.shot('Over the herd', 1148, 1189, 16, 3.75, 16, 49, 61, 13, 46, 58);
  k.shot('The green switch', 1192, 1226, 16, 3.75, 16, 60, 61, 12, 46, 58, 7);
  // Rise as the river goes down so the toes emerge on the inside
  // of the turn before the runner commits to either bank.
  k.shot('As the river falls', 1380, 1423.3, 12, 2.2, 17.85, 40, 61, 20, 49);
  // Swing over the channel between the second and third toes. The
  // water, the shallow ramp and the high landing share the frame.
  k.shot('Into the eddy', 1424, 1461, 8, 2, 16.85, 59, 61, 13.5, 45, 54);
  // The stone overtakes from behind. Look over its top at the refuges
  // on the two sides of the curve, then duck back under the rib cage.
  k.shot('Over the stone', 1496, 1550, 6, 1.9, 17.55, 40, 61, 18, 48);
  // The landing on the ear is high above the takeoff. Show the crystal
  // before we reach the spring. Feather out in time for the first jump.
  k.shot('Between the ears', 2196, 2236, 46, 5.65, 15.8, 10.75, 61, 15, 40);
  k.spine(heights);
  return k.finish();
}
