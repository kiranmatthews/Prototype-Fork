// Side elevation. All the supports end *under* the visible walkways,
// with the scenery on the back wall well behind the action plane.
import { Body, range } from '../ripcord-river-greybox/kit.mjs';
import { P } from './course.mjs';
import { dress, frame } from './structures.mjs';

const faded = '#829c9e',
  old = '#7d726f',
  glass = '#48717b',
  steel = '#31586c';

function counter(c, a, b, y, color, { shutter = false } = {}) {
  const { box } = frame(c, (a + b) / 2, 0, y);
  const body = new Body('Striped sun shade · closed');
  const w = b - a - 0.19,
    n = 2 * Math.round(w / 2.7) + 1;
  for (let i = 0; i < n; i++) {
    const d = ((i + 0.5) * w) / n - w / 2;
    box(body, 2.73, -1.18, d, 0.27, 0.88, w / n + 0.02, i % 2 ? P.porcelain : color);
  }
  for (const e of [-1, 1]) {
    box(body, e * 1.8, -1.31, 0, 0.62, 0.45, w - 0.2, P.deep);
    for (const dir of [-1, 1]) {
      box(body, 1.8 * e, -(y - 25) / 2, dir * (w / 2 - 1), 0.57, y - 27, 0.62, steel);
      box(body, 1.8 * e, -2.44, dir * (w / 2 - 1.67), 0.35, 2.7, 0.32, P.rust, { tilt: dir * 36 });
    }
  }
  if (shutter) {
    box(body, -0.3, -(y - 26) / 2, 0, 3, y - 29, w - 2.6, old);
    box(body, 1.27, -4.5, 0, 0.5, 5.7, w - 3.1, steel);
    for (let i = 0; i < 8; i++) box(body, 1.55, -2.4 - i * 0.57, 0, 0.18, 0.46, w - 3.6, glass);
    for (const e of [-1, 1]) box(body, 1.97, -4.5, e * (w / 2 - 3.7), 0.26, 6.1, 0.45, P.rust, { tilt: e * 31 });
    box(body, 1.56, -7.15, 0, 1.9, 0.4, w - 2, P.concrete);
  }
  dress(c, body);
}

function bell(c) {
  // High enough on the cord to make the leap. The two pointers stay
  // behind the rider. On the way down they point to the prize counter.
  const { box } = frame(c, 1098, 0, 52),
    b = new Body('High striker · lost bell');
  for (const e of [-1, 1]) {
    box(b, -6, -12, e * 6, 1.1, 31, 1, P.rust);
    box(b, -6, -1, e * 5, 0.85, 5, 0.65, steel, { tilt: -e * 33 });
    box(b, -5.4, -8, e * 6, 0.25, 0.61, 1.13, P.gold);
    for (let i = 0; i < 4; i++) box(b, -5.4, -11 - i * 2, e * 6, 0.25, 0.36, 0.85, P.porcelain);
    box(b, -3, -7.5 + e * 0.58, 3.9, 0.19, 0.49, 1.53, P.gold, { tilt: -e * 48 });
  }
  box(b, -5.92, 2.75, 0, 1.3, 1.45, 15, P.deep);
  box(b, -2.9, 2.8, 0, 7.3, 1.8, 1.06, P.rust);
  box(b, 0, 1.15, 0, 0.91, 2.21, 1.19, P.deep);
  box(b, 0, 0.57, 0, 1.18, 0.67, 1.66, P.gold);
  dress(c, b);
}

// Window bands sit below the skater's silhouette. Where the floor is
// missing, the tall plain wall catches the shadows of the broken canopy.
function hall(c) {
  const b = new Body('Abandoned amusements');
  for (const [s, w, y, t] of [
    [1087, 27, 51, 0],
    [1122, 45, 52, 0],
    [1158, 26, 52, -2],
    [1184.5, 26, 52, 1],
    [1210, 23, 58, -3],
    [1232, 21, 65, 0],
    [1253, 21, 70, 4],
    [1276, 25, 74, 0],
  ]) {
    const { box } = frame(c, s, 0, 19),
      h = y - 19;
    box(b, -18, h / 2, 0, 10, h, w, faded);
    box(b, -12.5, h - 2, 0, 1, 1, w, old);
    box(b, -12, h - 5.3, 0, 1.35, 4.75, w - 0.4, glass);
    box(b, -13, h, 0, 8, 0.95, w + 0.2, steel, { tilt: t });
    for (const e of [-1, 1]) {
      box(b, -11.5, h * 0.5, e * (w / 2 - 0.37), 2, h, 0.74, steel);
      box(b, -11.5, h - 2.5, e * (w / 2 - 1.5), 1, 4.1, 0.54, P.rust, { tilt: -e * 47 });
    }
    for (const u of range(3, w - 2, 5)) box(b, -11.3, h - 5.3, u - w / 2, 0.38, 4.75, 0.56, faded);
  }
  dress(c, b);
  const cabinets = new Body('Burnt-out games · prize backboard');
  for (const s of [1105, 1109, 1113, 1117, 1121]) {
    const { box } = frame(c, s, -9, 42);
    const col = s === 1117 ? P.rust : steel;
    box(cabinets, 0, -3.9, 0, 2, 12, 3.8, old);
    box(cabinets, 0, 0.18, 0, 2.7, 4.1, 3.23, col);
    box(cabinets, 0.8, 1.64, 0, 2, 3, 3.1, col, { roll: 12 });
    box(cabinets, 1.65, 1.96, 0, 0.36, 1.62, 2.6, glass, { roll: 12 });
    box(cabinets, 1.17, 3.4, 0, 2.9, 0.77, 3.37, P.blue);
    box(cabinets, 1.37, 0.83, 0, 1.56, 0.25, 3.32, P.concrete);
    box(cabinets, 1.86, 1.13, 0.7, 0.24, 0.5, 0.24, P.rust);
  }
  dress(c, cabinets);
  const posts = new Body('Impulse towers · broken light strips');
  for (const [s, h] of [
    [1212.5, 43.1],
    [1233.5, 51.3],
    [1255.5, 57.3],
  ]) {
    const { box } = frame(c, s, 0, h);
    box(posts, -3, -(h - 20) / 2, 0, 1, h - 20, 4.1, P.metal);
    box(posts, 0, -(h - 18) / 2, 0, 3, h - 28, 3, P.deep);
    box(posts, -3, 14.1, 0, 1.2, 1.15, 6.7, P.orange);
    for (let i = -2; i <= 2; i++) box(posts, -2.3, 14.1, i * 1.23, 0.28, 0.62, 0.58, i === 1 ? P.rust : P.porcelain);
    for (let j = 0; j < 4; j++) box(posts, 1.42, -5 - j * 1.9, 0, 0.53, 0.65, 3.66, P.rust, { tilt: j % 2 ? 25 : -25 });
  }
  dress(c, posts);
}

function stage(c) {
  // A billboard whose top is the live rail. Its run of bulbs ends
  // exactly where the metal does. Leave the missing panel open to sky.
  const b = new Body('Boomerang · tiled pool faces');
  for (const [a, z, base] of [
    [1288, 1338, 56],
    [1338, 1363, 66],
    [1363, 1423, 51],
    [1423, 1514, 66],
  ]) {
    const { box } = frame(c, (a + z) / 2, 0, base),
      w = z - a;
    box(b, -0.75, -4.3, 0, 6.18, 5.6, w, P.deep);
    box(b, 2.6, -2.41, 0, 0.88, 0.5, w - 0.04, P.porcelain);
    box(b, 2.6, -3.24, 0, 0.88, 0.55, w - 0.04, P.blue);
    const h = base - 14;
    for (const d of range(4, w - 4, 13)) {
      box(b, 0, -h / 2 - 1, d - w / 2, 5.34, h - 3, 2.65, P.metal);
      box(b, 0, -9, d - w / 2, 5.95, 3.97, 3.8, P.rust);
      for (const e of [-1, 1]) box(b, 2.23, -9.73, d - w / 2 + 2.8 * e, 0.5, 10, 0.7, P.rust, { tilt: e * 38 });
    }
  }
  // Back wall only, so the near lip never hides the climb.
  for (const [s, w, y] of [
    [1314, 32, 56],
    [1393, 42, 51],
  ]) {
    const { box } = frame(c, s, -9.6, y);
    box(b, 0, 1, 0, 4, 25, w + 14, glass);
    box(b, 0, 12, 0, 6, 0.71, w + 16, P.concrete);
    box(b, 0, 8, 0, 4.3, 0.49, w + 14, faded);
    for (const e of [-1, 1])
      for (let k = 0; k < 6; k++)
        box(b, 2.14, 2.1 + k * 1.69, e * (w * 0.32 + k * 0.74), 0.31, 0.54, 2.2, k % 2 ? P.blue : faded);
  }
  dress(c, b);
  const stands = new Body('Shattered light boxes');
  for (const [a, z, h] of [
    [1334, 1354, 6],
    [1418, 1430, 9],
    [1434, 1447, 8],
    [1448, 1466, 5],
    [1467, 1480, 1],
  ]) {
    const { box } = frame(c, (a + z) / 2, -5, 66),
      w = z - a;
    box(stands, 0, (h - 5) / 2, 0, 1, h + 5, w - 0.42, steel);
    box(stands, 0.57, (h - 4.8) / 2, 0, 0.33, h + 3.7, w - 1.2, glass);
    for (const e of [-1, 1]) box(stands, 0.18, (h - 12) / 2, e * (w / 2 - 0.32), 0.94, h + 13, 0.4, P.rust);
  }
  dress(c, stands);
}

export function gallery(c) {
  c.scene('Grounds · the old games hall');
  hall(c);
  bell(c);
  for (const [a, b, y, ink, shutter] of [
    [1069, 1093, 39, P.blue, true],
    [1103, 1142.5, 42, P.rust, true],
    [1155.5, 1172.25, 42, P.blue],
    [1185.5, 1190, 42, P.rust],
    [1199, 1210, 43.1, P.blue],
    [1218, 1231, 51.3, P.orange, true],
    [1239, 1253, 57.3, P.rust, true],
    [1262, 1288, 68, P.blue, true],
  ])
    counter(c, a, b, y, ink, { shutter });
  c.scene('Grounds · the old double');
  stage(c);
}
