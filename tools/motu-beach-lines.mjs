// The named lines of the Motu Beach Invitational's grey box, as a scripted rider rides them (tools/park-rider.mjs, `rideLine`).
// A path is the way over the ground, [x, z] or [x, height, z] in level metres. tools/test-motu-beach-greybox.mjs rides them all.
// The park itself, its districts and what each of these lines is about: docs/MOTU_BEACH_PARK.md.

// ---- ways that several lines share
/** From the start down the channel to the river. */
const CHANNEL = [[-13.5, 80.4], [-19, 80.2], [-25, 76.5], [-30, 70.5], [-32.6, 66], [-36, 62.1], [-41, 59.6], [-46.6, 59.4], [-51.6, 61.1], [-56, 63.3], [-62, 64.5], [-70, 63], [-76.5, 58.6], [-80.8, 52], [-82, 45], [-81, 39], [-79, 34.5], [-75.2, 27.5]];
/** From the start straight down the spillway. */
const SPILLWAY = [[-13, 78.2], [-12.4, 66], [-10.9, 54], [-8.8, 42.6], [-6, 34]];
/** Round the forum's island: from the turtle's nose by the west arm, along the wave from west to east, through the barrel, the arena and the east arm. */
const FORUM = [[-8, -22], [-14, -28.4], [-21, -37], [-30, -45.6], [-39.6, -54], [-47.4, -63.6], [-49.4, -74], [-42.4, -84], [-29, -86.6], [-14, -84.4], [-2, -84.8], [10, -88], [22, -91.4], [33, -93.6], [43, -93.8], [50.2, -90.6], [56, -84.8], [60.6, -77], [63.4, -69], [65.6, -58], [66, -48], [63.6, -36], [57, -27], [47, -21.6], [36, -20.4], [26, -21], [14, -22.4], [3, -22.6], [-8, -22]];
/** Round the turtle, against the clock. */
const ORBIT = [[-29, 36], [-20, 35.5], [-11, 33], [-4.5, 26], [-1.4, 18], [-.6, 10], [-1.4, 3], [-4, -4], [-6, -11], [-10, -20], [-17, -25.5], [-26, -24.5], [-34, -23.6], [-42, -23.6], [-50, -20.6], [-56, -15], [-60, -8], [-63, 0], [-65.6, 8], [-66, 16], [-62.6, 24.4], [-55, 31], [-45, 35], [-36, 35.8], [-29, 36]];
const back = path => [...path].reverse(), around = path => [...path, ...path.slice(1)];
/** A place on the parade: metres down it from the rim, metres to its right. */
const way = 13.3 * Math.PI / 180, pro = (s, right = 0) => [3 + Math.sin(way) * s + Math.cos(way) * right, 77 - Math.cos(way) * s + Math.sin(way) * right];
const RIM = 22.4, BED = -3.1;

const LONG_WATER = [...CHANNEL, [-70.5, 19], [-67.2, 10], [-64, 1], [-60, -8], [-55, -16], [-47, -21.6], [-38, -23.8], [-28, -24.6], [-18, -25], [-6, -23.4], ...back(FORUM).slice(1, -1), [-9, -23], [-6, -14], [-4, -4], [-1.4, 4], [-.6, 11], [-1.6, 19], [-5, 26.6], [-12, 33], [-21, 36], [-32, 36.4], [-43, 37], [-53, 41]];
/** With a push he comes round the west basin too fast for the forum's side of it: he goes round the long boat instead. */
const ROUND_THE_BOAT = [[-14, -84.4], [-26, -86.5], [-38, -86.4], [-49, -83.6], [-58.6, -78], [-65.4, -70], [-68.6, -61], [-67.6, -51.6], [-62, -43.8], [-54, -39.6], [-45, -38.4], [-36, -37.4], [-27.6, -35], [-19, -31], [-11, -26]];
const LONG_WATER_PUSHED = [...LONG_WATER.slice(0, LONG_WATER.findIndex(([x, z]) => x === -14 && z === -84.4)), ...ROUND_THE_BOAT, ...LONG_WATER.slice(LONG_WATER.findIndex(([x, z]) => x === -6 && z === -14))];
const SPILLWAY_AND_WAVE = [...SPILLWAY, [-3.4, 26], [-1.4, 18], [-.8, 10], [-2, 2], [-4, -6], [-6.4, -15], ...FORUM.slice(1, -1), [-9, -23], [-18, -25.4], [-28, -24.6], [-38, -23.8], [-47, -21.6], [-55, -16], [-60, -8], [-63.6, 1], [-65, 10], [-65, 18], [-62.6, 27], [-60, 36], [-59, 42]];

export const LINES = [
  // the river: a figure of eight of 600 metres out of one drop, with and without a push
  { name: 'The Long Water, never a button', path: LONG_WATER, y: RIM, speed: 6, seconds: 50 },
  { name: 'The Long Water, pushing', path: LONG_WATER_PUSHED, y: RIM, speed: 6, seconds: 40, pump: true },
  { name: 'Spillway and Wave, never a button', path: SPILLWAY_AND_WAVE, y: RIM, speed: 5, seconds: 50 },
  { name: 'Spillway and Wave, pushing', path: SPILLWAY_AND_WAVE, y: RIM, speed: 5, seconds: 40, pump: true },
  // its two rings, both ways round
  { name: 'Round the turtle, against the clock', path: around(ORBIT), y: BED, speed: 14, seconds: 26, pump: true },
  { name: 'Round the turtle, with the clock', path: around(back(ORBIT)), y: BED, speed: 14, seconds: 26, pump: true },
  { name: 'Round the forum, with the clock', path: FORUM, y: BED, speed: 24, seconds: 24, pump: true },
  { name: 'Round the forum, against the clock', path: [...back(FORUM).slice(0, back(FORUM).findIndex(([x, z]) => x === -14 && z === -84.4)), ...ROUND_THE_BOAT], y: BED, speed: 24, seconds: 24, pump: true },
  // from the rim's other two doors
  { name: 'The Big One', path: [[14, 88.5], [24.6, 87.4], [31, 89], [38, 92], [47, 94], [54, 91], [57.8, 85.6], [58.7, 78], [58.7, 66], [58.7, 53], [58.6, 40.5], [58.5, 30], [58.4, 22.7], [58.8, 12], [60, 0], [62.4, -14], [65, -30], [66.6, -46], [66, -58], [63.7, -69], [60.8, -77], [56, -84.8], [50.2, -91], [43, -94.6], [33, -94.6], [22, -92], [10, -88], [-2, -84.5]], y: RIM, speed: 8, seconds: 20, pump: true },
  { name: 'The Parade, by its banks', path: [pro(-3, 8), pro(1, 8), pro(13, 8), pro(26, 8), pro(38, 7.4), pro(52, 5.8), pro(64, 3.8), pro(76, 1.6), pro(88, 0), pro(98, 0), pro(111, 0)], y: RIM, speed: 8, seconds: 16 },
].map(line => line.name.startsWith('The Parade') ? line : { ...line, on: 'Baths' }); // (all but one go down into the baths and stay in them)
