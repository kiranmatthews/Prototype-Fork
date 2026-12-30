// The lines of the Castle of Fear and the witch's tower (src/levels/deadwater-cup-park/castle.ts), as a scripted rider rides them (tools/park-rider.mjs, `rideLine`): [x, z] or [x, height, z].
const O = [72, -2], S = Math.SQRT1_2;
/** The castle's own measure: `a` to the left of its nose as one looks at its face, `c` out in front of the middle of its hall. */
const at = (a, c) => [O[0] - (a + c) * S, O[1] + (c - a) * S];
const round = (r, from, to, step = 12) => { const n = Math.max(1, Math.round(Math.abs(to - from) / step));
  return Array.from({ length: n + 1 }, (_, i) => { const q = (from + (to - from) * i / n) * Math.PI / 180; return at(r * Math.sin(q), r * Math.cos(q)); }); };
/** A bend of the ledge on its walls: about a place of that measure, from one angle to another. */
const bend = (a, c, r, from, to) => { const n = Math.ceil(Math.abs(to - from) * Math.PI / 180 * r / 3);
  return Array.from({ length: n + 1 }, (_, i) => { const q = (from + (to - from) * i / n) * Math.PI / 180; return at(a + r * Math.cos(q), c + r * Math.sin(q)); }); };
const ARM = [[8, 18], [22, 19.5], [34, 23.2], [41, 23.6], [46, 22.4]], IN = [...ARM, at(-.2, 29), at(-.6, 23), at(-.6, 17)],
  UP = [...IN, at(-.4, 14.4), at(1.6, 11.2), at(4.4, 8.2), ...round(9.2, 44, 300)];
const WALLS = [at(-6, 8.4), at(-1, 11.8), at(5, 12.6), at(9.6, 10.6), at(12.6, 6), at(13, 1), at(13, -6), at(11, -11), at(6, -13), at(0, -13), at(-4, -12.8), at(-9, -12)];
/** The end of the red door's ramp, onto the way home. */
const TABLE = [at(3.15, 4.4), at(3.1, -.4), at(3, -5)], RAMP = [at(0, -12), at(0, -17), [85.5, -17.6], [86.5, -22.2], [86.9, -28.8]];
const HOMEWARD = [[87, -36], [87.8, -40.5], [88.9, -45], [89, -49.4], [87.9, -53.6], [86.4, -57.4]];
export const LINES = [
  { name: 'Down the throat, round the Winding, round the walls, onto the way home', path: [...UP, ...WALLS, [89, -1.4], [91.6, 3], [92.4, 9], [91.6, 20], [89, 35]], y: -4.6, speed: 24, seconds: 26,
      cues: [{ do: 'pump', at: at(8.4, 3), until: [77.2, 5.2] }] },
  { name: 'Round the crown and out at the eye', path: [at(-6.4, 9.4), at(-2, 12.6), at(4, 12.6), ...round(11.5, 38, 292, 9), at(-9.9, 6.6), at(-8.2, 11), at(-6.4, 16), at(-5, 22), at(-3, 30)],
      y: 8.5, speed: 13, seconds: 14, calm: true, cues: [{ do: 'pop', at: at(6.4, 10.2), r: 1 }, { do: 'grind', at: at(7.4, 9), for: 9, r: 1.4 }] },
  { name: 'All along the battlements', path: [at(-4, 11.8), at(1, 12.2), at(5.4, 11.2), at(8.6, 9.6), ...bend(9, 3, 6, 64, 0), ...bend(6, -6, 9, 0, -90), ...bend(-3, -7, 8, -90, -124),
        at(-10.8, -11), [89.2, -3.4], [91.4, 1.4], [92.3, 8], [91.6, 20], [89, 35]], y: 8.5, speed: 13, seconds: 18, calm: true,
      cues: [{ do: 'pop', at: at(10.4, 8.95), r: 1 }, { do: 'grind', at: at(12.4, 7.9), for: 5, r: 1.2 }] },
  { name: 'All along the battlements, downhill', path: [[91.8, 6], [91.6, 1.4], [89.6, -4], at(-10.4, -11.4), ...bend(-3, -7, 8, -124, -90), ...bend(6, -6, 9, -90, 0), ...bend(9, 3, 6, 0, 66),
        at(8.6, 9.8), at(5, 11.4), at(0, 12.4), at(-6, 11.4)], y: 12.2, speed: 10, seconds: 18, calm: true,
      cues: [{ do: 'pop', at: at(-9.6, -11.8), r: 1 }, { do: 'grind', at: at(-8.4, -12.8), for: 5, r: 1.6 }] },
  { name: 'Down the short parapet and out at the eye', path: [[91.8, -9], [91.2, -4], [88.6, 0], at(-12.4, -8.8), ...bend(-7, -3, 8, 214, 180), ...bend(-9, 3, 6, 180, 126), at(-9.4, 11),
        at(-6.8, 15), at(-5.4, 20), at(-3.4, 28), at(-1.6, 36)], y: 11, speed: 12, seconds: 14, calm: true,
      cues: [{ do: 'pop', at: at(-12.6, -8.6), r: 1 }, { do: 'grind', at: at(-13.4, -7.6), for: 3, r: 1.6 }] },
  { name: 'In at the mouth, out at the eye', path: [...UP.slice(0, -1), at(-7.6, 7), at(-6.6, 11), at(-6.2, 16), at(-5, 22), at(-3, 30), at(-1.4, 38)], y: -4.6, speed: 24, seconds: 18,
      cues: [{ do: 'pump', at: at(8.4, 3), for: 20 }] },
  { name: 'The red door, round the trap', path: [...IN, at(-1.8, 13), at(-4.6, 8), at(-6.7, 2), at(-6.2, -4), at(-2.8, -8.8), ...RAMP, ...HOMEWARD], y: -4.6, speed: 24, seconds: 16 },
  { name: 'Over the founder\'s table, and out by the red door', path: [...IN, at(1.1, 13), at(2.7, 8), ...TABLE, at(1.4, -8.6), ...RAMP, ...HOMEWARD], y: -4.6, speed: 24, seconds: 18 },
  { name: 'The red door, over the trap', path: [at(0, 29), at(0, 20), at(0, 12), at(0, 5), at(0, -6), ...RAMP, ...HOMEWARD], y: 0,
      speed: 19, seconds: 16, cues: [{ do: 'pump', at: at(0, 27), until: at(0, 7.4) }] },
  { name: 'The trapdoor', path: [...IN, at(-.4, 12), at(-1, 4), at(-1.2, -3.4), at(-1.6, 2), [66.8, 4.4], [64.8, 9.2], [64.4, 14], [65.2, 19.4], [66.6, 25.6], [68.4, 31], [69.4, 36], [70.4, 41]], y: -4.6,
      speed: 24, seconds: 20 },
  { name: 'Past every door and out by the green one', path: [at(0, 29), at(0, 20), at(1.2, 12.4), at(2.7, 8), ...TABLE, at(2.6, -8), at(.6, -10), at(-3.4, -9.6), at(-7, -7),
        at(-9, -3.6), at(-9.2, .4), at(-8, 3.6), [72.4, 6], [72, 9], [72, 14], [72, 21], [72.6, 26], [74.4, 32], [75.3, 37], [75.6, 42]], y: 0, speed: 12, seconds: 20,
      cues: [{ do: 'brake', at: at(3.1, -1.4), for: .35 }] },
  { name: 'Spat out', path: [[84.4, -62], ...[...HOMEWARD].reverse(), [86.9, -28.8], [86.5, -22.2], [85.5, -17.6], at(0, -16), at(0, -12), at(0, -5), at(0, 5), at(0, 13), at(0, 20),
        at(-.6, 28), at(-1.4, 36), [42, 23.6]], y: 4.8, speed: 12, seconds: 16 },
  { name: 'The witch falls, and up her back', path: [[43.8, 97], [43.8, 88], [43.8, 74], [42.6, 60], [41.8, 52], [42.6, 47.2], [46, 43.3], [52, 37.2], [60, 29.2], [68, 21.2], at(-13.4, 12),
        at(-13.2, 5), at(-13.2, -2), at(-13.4, -7.4), [90.4, -2.2], [92.2, -5.6], [92.7, -12], [92.4, -28]], y: 12.85, speed: 6, seconds: 22,
      cues: [{ do: 'brake', at: [43.4, 68], for: .7 }, { do: 'pump', at: [54, 35.2], for: 3 }, { do: 'brake', at: at(-13.2, 1), for: .3 }] },
  { name: 'Up the witch, once round the walls, and down her again', path: [[43.8, 97], [43.8, 88], [43.8, 74], [42.6, 60], [41.8, 52], [42.6, 47.2], [46, 43.3], [52, 37.2], [60, 29.2], [68, 21.2],
        at(-13.4, 12), at(-13, 4), at(-12.6, -4), at(-11.6, -8.6), at(-8.4, -12), at(-3, -13), at(3, -13), at(9, -11.6), at(12.4, -8), at(13, -2), at(13, 3), at(11.4, 8), at(7.6, 11.4), at(2, 11.8),
        at(-4, 10.8), at(-9, 9.8), at(-12.2, 11.2), at(-13.5, 14.6), at(-13.6, 19), [66, 23.2], [58, 31.2], [50, 39.2], [43.6, 45.6], [41, 50], [40.4, 55]], y: 12.85, speed: 6, seconds: 34,
      cues: [{ do: 'brake', at: [43.4, 68], for: .7 }, { do: 'pump', at: [54, 35.2], for: 3 }, { do: 'brake', at: at(3, 11.8), for: .5 }, { do: 'brake', at: [54, 35.2], for: .5 }] },
];
