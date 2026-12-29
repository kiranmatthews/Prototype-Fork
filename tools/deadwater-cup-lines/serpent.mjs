// The named lines of the Sea Serpent, the way home and the Skyway (src/levels/deadwater-cup-park/serpent.ts), as a scripted rider rides them (tools/park-rider.mjs, `rideLine`).
// A path is the way over the ground, [x, z]; a cue is what he does on the way.
const OUT = [[-7.5, 91.5], [-12.5, 91], [-17.4, 90.2], [-22.1, 88.6], [-31.2, 84.4], [-40.1, 79.7], [-52.9, 71.9], [-61, 66.2], [-68.6, 59.6], [-75, 52], [-80.3, 43.5], [-85.3, 34.8], [-89.2, 25.6], [-91.4, 15.9], [-92.5, 5.9], [-92.4, -9.1], [-91.8, -24], [-90.4, -33.9], [-87.9, -43.6], [-84.5, -53], [-79.8, -61.8], [-74.1, -70.1], [-67.1, -77.1], [-58.7, -82.6], [-49.2, -85.6], [-37, -86.2]];
// (past the castle he keeps a little to the left: on his right the red door's ramp comes onto the track)
const HOME = [[37, -86.2], [47, -86], [56.7, -83.8], [65.9, -79.9], [73.9, -73.9], [80.7, -66.6], [86.2, -58.4], [90, -49], [92.2, -39.1], [92.8, -29.1], [92.8, -11.6], [92.5, 5.9], [91.6, 20.9], [89.4, 35.7], [84.3, 49.8], [75.9, 62.1], [64.6, 72], [51.6, 79.3], [37.6, 84.9], [23.4, 89.7], [7.5, 92]];
/** The low road, on drums under the rotten boards: from the beach between the beast's legs up to the pier's head, along the brink there, on to the foot of the Serpent, and through the KEEP OUT into the ballroom. */
const LOW = [[-84.6, 14], [-84.6, 2], [-84.6, -4], [-84.9, -13], [-86.2, -22.4], [-88.9, -33.1], [-89.4, -40.5], [-87.1, -48.6], [-83.7, -56], [-79.6, -62.9], [-74.8, -69.3], [-69.3, -75.1], [-63.1, -80.1], [-58.6, -81.9], [-54, -81.2], [-49.8, -80.7], [-45.6, -80.6], [-42, -80.7], [-39.4, -81.2], [-36.8, -82.6], [-34.2, -84], [-29, -85.4], [-22, -85.6], [-14, -85]];
/** The same way, so many metres to its right. */
const beside = (path, by) => path.map((p, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [p[0] - (b[1] - a[1]) / l * by, p[1] + (b[0] - a[0]) / l * by]; });
const BACK = [...HOME].reverse(), WIRE = [[10, 94.2], [9.4, 91.8], [8.9, 89.6], [8.7, 88.2], [17, -13]], CATCH = [{ do: 'pop', at: [9.4, 91.8], r: .6 }, { do: 'grind', at: [9, 90.4], r: .6, for: 3 }];
export const LINES = [
  { name: 'The Serpent, out', path: [...OUT, [-26, -85]], y: 24, speed: 8, seconds: 22, pump: true },
  { name: 'The ring in one go', path: [...OUT, [-26, -85.4], [-14, -85], [0, -85], [14, -85], [26, -85.6], ...HOME, [2, 93]], y: 24, speed: 8, seconds: 60, pump: true },
  { name: 'He who stops on the rotten boards: through them on to the low road, and into the ballroom all the same', path: [[-85.6, -50.4], ...LOW.slice(8)], y: 3.9, speed: 0, seconds: 16, cues: [{ do: 'pump', at: [-79.6, -62.9], for: 9 }] },
  { name: 'The low road: from the beach between its legs to the ballroom', path: LOW, y: -9.3, speed: 10, seconds: 18, pump: true },
  { name: 'The low road, down to the beach', path: [...LOW].reverse(), y: -3, speed: 10, seconds: 18, pump: true },
  { name: 'The way home', path: [[30, -86], ...HOME, [2, 93]], y: -2.9, speed: 14, seconds: 34, pump: true },
  { name: 'The way home, backwards', path: [...BACK, [26, -86], [16, -86]], y: 24, speed: 8, seconds: 24, pump: true },
  { name: 'The wire, end to end', path: [...WIRE, [30, -97], [43.4, -140]], y: 24, speed: 6, seconds: 30, cues: CATCH },
  { name: 'The wire, off early over the squid', path: [...WIRE.slice(0, 4), [16.4, -6], [23.4, -10], [26.4, -20], [26.4, -31]], y: 24, speed: 6, seconds: 14, cues: [...CATCH, { do: 'pop', at: [16.4, -6], r: 1.2 }] },
  { name: 'The hump into the finals', path: [...OUT.slice(0, 9), [-72.6, 54.6], [-74.6, 50.6], [-72, 47.4], [-67.4, 47.6], [-63.6, 45.6], [-62, 42], [-62, 29], [-62, 14.6], [-62, 8], [-62, -.5], [-62, -10.5], [-62, -19]], y: 24, speed: 8, seconds: 16, cues: [{ do: 'brake', at: [-70, 58], for: .55 }] },
  { name: "The beast's back: one grind from its gill to the KEEP OUT", path: beside(OUT, -2.7), y: 24, speed: 7, seconds: 24, cues: [{ do: 'pop', at: [-16.6, 92.9], r: 1 }, { do: 'grind', at: [-18, 92.6], r: 1, for: 22 }] },
  { name: 'The banister: the way home on its outer edge, all the way down', path: [[8.4, 91.4], [13, 92], [17, 92.6], ...beside([...BACK, [30, -86]], 2.7).slice(1)], y: 24, speed: 7, seconds: 24, cues: [{ do: 'pop', at: [15.6, 92.4], r: 1 }, { do: 'grind', at: [17, 92.6], r: 1, for: 22 }] },
];
