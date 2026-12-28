import { Body, C, hash, shade } from './kit.mjs';
import { chain, limb } from './herd.mjs';

const bark = '#603e4d', rust = '#94494a', dusk = '#754258';
function butte(body, x, z, h, r, cap = C.stone) {
  const turn = hash(x, z) * 2, n = 6 + Math.floor(hash(z, x) * 3);
  const a = Math.min(4.45, r * .22), foot = -13, strata = (h - a - foot) * .61;
  body.drum([x, foot, z], r * 1.25, r * .94, strata, n, dusk, { turn })
    .drum([x, foot + strata, z], r, r * .84, h - a - foot - strata, n, rust, { turn })
    .drum([x, h - a, z], r * .92, r * 1.02, a * .68, n, C.clay, { turn })
    .drum([x, h - a * .32, z], r * 1.02, r * .98, a * .32, n, cap, { turn });
}

// Wide flat tree canopies rhyme with the playable crowns in the gorge.
export function crown(body, x, y, z, w, c = '#4d7161', turn = 0) {
  body.drum([x, y - .23 * w, z], w * .43, w, .17 * w, 7, shade(c, -.19), { turn });
  body.drum([x, y - .06 * w, z], w, w * .85, .1 * w, 7, c, { turn });
}
function acacia(b, x, y, z, h, mirror = 1) {
  const d = h * mirror, at = (u, v, a = 0) => [x + d * u, y + h * v, z + h * a];
  const p = at(.045, .49), q = at(-.07, .22);
  const leaf = hash(x, z) < .6 ? '#3c5658' : '#635060';
  limb(b, at(0, -.11), q, h * .085, h * .056, bark);
  limb(b, q, p, h * .062, h * .046, bark);
  for (const [u, v, a, w] of [[-.47, .86, -.18, .41], [.36, 1, .13, .52], [.09, 1.065, -.28, .36]]) {
    const joint = at(u * .86, v - .35, a * .6), tip = at(u, v - .11, a);
    limb(b, p, joint, h * .047, h * .028, bark, 5);
    limb(b, joint, tip, h * .03, h * .022, bark, 5);
    crown(b, ...at(u, v, a), h * w, leaf, u * 3);
  }
}

function hollow(k) {
  k.scene(23, 'Sun and water');
  const ground = new Body('Flood plain');
  const at = (x, z) => [x, -11.75, z];
  for (let x = -540; x < 900; x += 100) for (let z = -990; z < 390; z += 100)
    ground.quad(at(x, z), at(x, z + 100), at(x + 100, z + 100), at(x + 100, z), '#426479');
  // Broken light on the far bank picks up the stripes of the sun as
  // the dive camera flattens out and the rider reaches the exit pad.
  for (const [i, x] of [-231, -222, -212, -204, -192, -179, -168, -155, -141, -126].entries()) {
    const w = 14 - i * 1.27, z = -113.8 - (x + 81) * .186 + Math.sin(i * 3.4) * 1.2;
    ground.quad([x, -11.57, z - w], [x, -11.57, z + w], [x + 2.4, -11.57, z + .6 * w],
      [x + 2.4, -11.57, z - .83 * w], i % 2 === 0 ? '#ffda91' : '#e99765');
  }
  k.emit(ground, { castShadow: false });
  // A cut-paper disk behind the ford. Its base is broken by the
  // horizon. The back is open to the valley on the far side.
  function sun(x, y, z, r, west) {
    const disk = new Body(west ? 'Last light' : 'Low sun');
    const point = (a, sign) => {
      const u = sign * r * Math.cos(a), v = y + r * Math.sin(a);
      return west ? [x, v, z - u] : [x + u, v, z];
    };
    for (let i = -12; i < 16; i++) {
      if (i === -8 || i === -5 || i === -3) continue;
      const a = i * Math.PI / 32, b = (i + 1) * Math.PI / 32;
      const color = i < -4 ? '#ffbc68' : '#ffe393';
      if (i === 15) disk.add([point(a, -1), point(a, 1), point(b, 1)], [0, 1, 2], color);
      else disk.quad(point(a, -1), point(a, 1), point(b, 1), point(b, -1), color);
    }
    k.emit(disk, { castShadow: false, fog: west, emissive: '#ba793a' });
  }
  sun(52, 65, -226, 53, false);
  // The ford and the gate face different horizons. Reveal the last
  // slice through the mist as we turn into the channel beyond the pool.
  sun(-264, 3.5, -79.8, 24.2, true);
  const shore = new Body('Tracks on the bank');
  for (const [a, b, h, t, tree] of [
    [-32, -11, 3, 11, 14], [-43, -36, 8, 16, 16], [-38, -53, -1, 12], [-39, -68, 2, 9, 9],
    [26, -5, 5, 12, 15], [36, -23, 7.5, 15], [24, -43, 1.5, 9.5, 17],
    [29, -64, 4, 14, 15], [47, -64, 8, 15], [49, -91, 2, 12],
    [94, -100, 30.8, 44], [79, -73, 26.1, 19, 18], [63, -113, 17, 17, 17], [85, -142, 22, 21],
    [-43, -148, 7.35, 11, 13], [-37, -133, 1.6, 9.45], [-33, -159, 5, 12],
    [-75, -54, 22, 23, 16], [-86, -17, 24, 25], [-85, -81, 11, 13], [-100, -154, 7, 20, 15],
    // Leave the gate clear as the overhead dive turns out to the horizon.
    [-117, -74, 5, 17, 13], [-135, -145, 1, 14, 18], [-146, -57, 3, 16, 15],
    [-149, -124, -6, 8, 10], [-174, -69, -.7, 14, 16], [-177, -149, 6, 14],
    [-205, -104, -7.2, 13, 8], [-223, -126, -2, 16], [-201, -38, 5, 23, 15],
    [44, -142, 9, 21, 26], [30, -170, 15, 18], [20, -169, 9.5, 10, 15],
    [75, -203, 26, 27, 23], [103, -219, 40, 26], [132, -189, 18.5, 35],
    [-62, -173, 12.5, 16, 24], [-86, -168, 18, 21], [-119, -174, 14, 20, 18],
  ]) {
    butte(shore, a, b, h, t, h < 4 ? '#bb855b' : C.stone);
    if (tree) acacia(shore, a, h, b, tree, a > 0 ? -1 : 1);
  }
  k.emit(shore, { doubleSided: true });
}

function valleyWalls(k) {
  k.scene(24, 'The cut through the cliffs');
  const { p, emit, yaw } = k;
  // Long stretches of bare sky are deliberate. An outcrop occupies
  // the inside of one turn, then the next landmark opens on the outside.
  const skyline = new Body('Escarpment');
  for (const [x, z, h, r, t] of [
    [-183, -181, 55, 40], [-167, -247, 35, 29, 17], [-169, -295, 47, 32, 24],
    [-136, -326, 43, 26], [-154, -395, 53, 41], [-122, -422, 34, 25, 23],
    [-152, -496, 64, 48], [-73, -566, 51, 41, 29], [-29, -546, 34, 18],
    [-8, -370, 49, 31, 28], [29, -317, 66, 32], [79, -356, 82, 44, 36],
    [28, -436, 28, 29, 26], [87, -471, 40, 30, 18], [128, -418, 20, 37],
    [40, -622, 44, 49], [134, -625, 29, 28, 25], [206, -654, 65, 33],
    [272, -622, 34, 30, 22], [355, -651, 42, 32], [460, -626, 52, 41, 24],
    [359, -521, 34, 27, 19], [404, -481, 23, 31, 22], [258, -392, 48, 51, 18],
    [281, -464, 30, 32, 21], [181, -460, 36, 34], [227, -420, 47, 24],
    [526, -571, 33, 35, 16], [560, -492, 43, 29], [566, -421, 56, 47, 23],
    [570, -343, 28, 23, 21], [617, -279, 43, 51], [555, -244, 15, 27, 17],
    [475, -207, 24, 28, 19], [481, -106, 49, 37, 24], [454, -27, 43, 32],
    [428, -338, 32, 42], [355, -272, 39, 38, 35], [337, -197, 43, 35, 26],
    [205, -216, 51, 43, 22], [279, -290, 29, 41, 22], [358, -21, 23, 36, 19],
    [257, 26, 19, 43, 33], [180, 10, 26, 44], [88, 47, 13, 22, 17],
  ]) {
    butte(skyline, x, z, h, r);
    if (t) acacia(skyline, x, h, z, t, hash(x, z) > .5 ? -1 : 1);
  }
  emit(skyline, { doubleSided: true, castShadow: false, limit: 1800 });

  const faces = new Body('Inside the bends');
  for (const [s, u, y, r, t] of [
    [181, 28, 11, 12, 18], [218, -21, 5, 8.4, 13], [275, 24, 20, 12, 14],
    [304, -32, 28, 13], [329, -37, 41, 18], [348, -31, 43, 16, 17], [370, -29, 34, 14],
    [391, 25, 32, 12], [413, 28, 25, 12, 20], [448, -30, 44, 15, 21],
    [476, -30, 38, 13], [530, 34, 27.5, 17, 18], [554, -39, 39, 16, 14],
    [591, -42, 46, 18], [609, -31, 34, 12], [629, 36, 26, 20, 15],
    [717, 34, 23, 13, 12], [735, 39, 18, 17], [766, -33, 17, 15, 14],
    [830, -39, 14, 18, 16], [934, 33, 16, 15], [973, -32, 26, 14, 18],
    [1014, 33, 16, 13, 14], [1062, -32, 21, 16, 21], [1090, 34, 17, 11],
    [1122, -36, 15, 16, 16], [1176, 35, 19, 15, 14], [1200, -39, 24, 17],
    [1246, -36, 18, 16, 17], [1289, 38, 20, 16, 14], [1342, -37, 17, 14, 20],
    [1370, 35, 18, 16], [1429, -42, 14, 20, 16], [1456, 36, 5, 15],
    [1492, -30, 12, 14, 14], [1527, 33, 19, 15], [1547, -37, 15, 19],
    [1586, 26, 14, 12, 21], [1620, -33, 5, 15, 18], [1672, 33, 4, 11, 17],
    [1712, -31, 13, 16, 17], [1766, -34, 6, 15, 25], [1852, -44, 31, 19, 18],
    [2038, 40, 33, 12, 19], [2078, -38, 39, 19, 24], [2112, 41, 34, 19, 12],
  ]) {
    const [x, , z] = p(s, y, u);
    butte(faces, x, z, y, r, u < 0 ? '#d47e49' : '#c77b50');
    if (t) acacia(faces, x, y, z, t, u > 0 ? -1 : 1);
  }
  emit(faces, { doubleSided: true, limit: 1700 });

  const spring = new Body('The waterfall cleft');
  spring.box(p(348.3, 42, -16.5), [27.2, 5, 9.85], yaw(348.3), C.clay, { taper: 1.06 });
  for (const [s, u] of [[313, 6.9], [337.5, 6.5]]) {
    spring.drum(p(s, 8.7, u), 3.35, 2.4, s < 320 ? 7.6 : 10.65, 8, C.falls);
    spring.drum(p(s, 9.04, u), 5.35, 5.1, .18, 9, C.foam);
  }
  for (const [s, d, y] of [[560, 8.4, 34.9], [576, 10.6, 35.7], [597, 9.5, 32.28], [608, 8.15, 29.8]])
    spring.drum(p(s, 15, d), 2.25, .67, y - 15, 6, C.ledge);
  emit(spring);
}

export function habitat(k) {
  hollow(k);
  valleyWalls(k);
}
