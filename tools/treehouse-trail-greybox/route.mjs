// The course: every section's start frame, its centre line (frame.walk) and its length. Order matters: S.next = the entry after it.
import { Frame } from './kit.mjs'; import { walk } from './spine.mjs';
const L = (R, turn) => R * Math.abs(turn) * Math.PI / 180, deg = v => (v % 360 + 360) % 360;
/** [id, name, height at its start, centre line: metres straight on | [radius, degrees, + = right]] */
const TABLE = [
  ['s01', '01 Landfall', 1.6, [62]],
  ['s02', '02 Tide Teeth', 2.4, [84]],
  ['s03', '03 The Swell', 3.4, [124]],
  ['s04', '04 Shark Fins', 1.6, [72]],
  ['s05', '05 First Flight', 3, [104]],
  ['s06', '06 The Turn', 1.2, [[44.6, -90]]],
  ['s07', '07 Mill Pool', 5, [116, [36, 18], 16 - L(36, 18)]],
  ['s08', '08 Moon Meadow', 6.3, [102, [40, -13], 10 - L(40, 13)]],
  ['s09', '09 Stump Stair', 9.3, [44, [50, -15], 36 - L(50, 15)]],
  ['s10', '10 Split Lip', 19, [128, [50, 10], 18 - L(50, 10)]],
  ['s11', '11 Cascade Stair', 17.1, [84]],
  ['s12', '12 Crown Village', 32.6, [8, [57.3, -150], 152 - L(57.3, 150)]],
  ['s13', '13 Crown Drop', 36.2, [108, [70, -28], 72 - L(70, 28)]],
  ['s14', '14 Long Root', 18, [100, [50, 20.5], 24 - L(50, 20.5)]],
  ['s15', '15 Fallen Giant', 18.2, [100, [50, 38.5], 36 - L(50, 38.5)]],
  ['s16', '16 Homeward', 24.4, [200, [40, 74], 56 - L(40, 74)]],
  ['s17', '17 Home Tree', 8, [6, [15.5, -162], 14]],
];
const real = []; let F = new Frame(0, 0, 90, 0); for (const [id, name, h, list] of TABLE) { const G = new Frame(F.x, F.z, deg(F.heading), h), W = walk(G, list); G.walk = W; real.push({ id, name, frame: G, len: W.len }); F = W.end; }
real[0].spawn = true; export const END = new Frame(F.x, F.z, deg(F.heading), 21); const s6 = real[5].frame;
export const ROUTE = [
  { id: 'world', name: '00 Shore, sea and camera', frame: new Frame(0, 0, 90, 0), len: s6.x },
  ...real,
];
