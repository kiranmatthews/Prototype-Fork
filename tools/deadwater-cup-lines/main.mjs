// The named lines of the whole of the Deadwater Cup's grey box, as a scripted rider rides them (tools/park-rider.mjs, `rideLine`). A path is the way over the ground, [x, z] or [x, height, z].
export const LINES = [
  { name: 'The Ninth Arm: the axis', path: [[0, 90], [0, 58], [0, 40], [0, 24], [-5, 8], [-9, -6], [-7.5, -15], [-6, -24], [-3, -32], [0, -40], [0, -56], [0, -67], [2, -78], [3, -88]], y: 24, speed: 5, seconds: 16, pump: true },
  { name: 'The Serpent, out', path: [[-7.5, 91.5], [-18, 90], [-34, 83], [-52, 72.5], [-68, 60], [-80, 44], [-89, 27], [-92.2, 10], [-92.4, -7], [-92, -22], [-89.5, -38], [-84, -54], [-75, -69], [-66, -78], [-56.5, -83.6], [-46.5, -86], [-37, -86.2], [-26, -85]], y: 24, speed: 8, seconds: 22, pump: true },
  { name: 'The way home', path: [[30, -86], [37, -86.2], [50, -85.6], [68, -78.6], [84, -62], [91, -42], [92.6, -22], [92.6, 0], [91.5, 22], [87, 44], [76, 62], [60, 75], [40, 84], [22, 90], [7.5, 92], [2, 93]], y: -2.9, speed: 14, seconds: 34, pump: true },
];
