// The sounding well and the theatre. These coordinates are shared with
// gameplay so the big shapes repeat when the player looks back up the river.
import { Body } from '../ripcord-river-greybox/kit.mjs';
import { prop, islet, pennants, banner } from './festival.mjs';
import { frame, piece, beam, roundel, plum, ink, bark, cedar, clay, flax, jade, enamel, sun } from './workshop.mjs';

export function landing(c, s, u, bed, y, w, d, turn = 0) {
  const f = frame(c, s, u, y, c.yaw(s) + turn),
    b = new Body('Terrace · stilt frame');
  for (const e of [-1, 1]) {
    const dx = e * w * 0.38;
    for (const k of [-1, 1]) {
      const dz = k * d * 0.37;
      f.box(b, dx, (bed - y) * 0.5, dz, 1.48, y - bed + 1, 1.62, bark);
      f.box(b, dx, -1.74, dz, 1.87, 1.63, 1.91, clay);
      f.box(b, dx, -1.04, dz, 1.94, 0.36, 1.99, flax);
    }
    beam(b, f.at(dx, -1, -0.38 * d), f.at(-dx, -Math.min(11, (y - bed) * 0.83), -0.38 * d), 0.82, 0.74, cedar);
    f.box(b, dx, -1.15, 0, 1.76, 1.4, d + 0.53, plum);
  }
  f.box(b, 0, -0.47, 0, w, 0.92, d, cedar);
  f.box(b, 0, -0.68, 0, w + 0.22, 0.23, d + 0.2, ink);
  piece(c, s, b);
  return f;
}

// The upper bank and the court below it share almost fifty metres of
// the same plan. Show the underside on the way down, then the hanging
// balconies as the player travels below the first road.
function court(c) {
  const b = new Body('Mill race · the undercroft');
  for (const [i, s] of [501, 521, 541].entries()) {
    const f = frame(c, s, 0, -15),
      w = i === 0 ? 19 : i === 1 ? 17.5 : 14;
    const k = i === 0 ? 9.7 : 12;
    f.box(b, 0, k + 0.73, 0, w * 2, 2.2, 5.2, plum);
    f.box(b, 0, k - 0.31, 0, w * 2, 0.41, 5.54, clay);
    for (const e of [-1, 1]) {
      f.box(b, e * w, -3, 0, 3.25, 32, 5.21, enamel, { taper: 0.73 });
      f.box(b, e * w, 5, 0, 3.61, 3.1, 6.04, jade);
      f.box(b, e * w, 3.71, 0, 3.87, 0.42, 6.18, flax);
      f.box(b, e * w, k - 0.44, 0, 5.2, 3.86, 6.1, cedar);
      beam(b, f.at(e * w, 5.5, 0), f.at(e * (w - 7), k + 0.36, 0), 1.22, 1.48, bark);
      if (i) prop(c, s, e * (w - 0.94), -13.5, 'junglevine', [7.24, 8.1, 2.9], '#4a9864', 'Water vines', 90);
    }
    if (i === 1) {
      // The side door has its own smaller version of the face. Its open
      // centre and warm colour are visible in the previous bend.
      const kiosk = frame(c, 520, 14.35, -15, c.yaw(520) - 73);
      for (const e of [-1, 1]) {
        const x = e * 3.43;
        kiosk.box(b, x, -2.14, 0, 1.03, 13.94, 1.49, enamel);
        kiosk.box(b, x, 3.89, 0, 1.74, 2.55, 1.83, clay, { roll: -e * 15 });
        roundel(b, kiosk, x, 3.8, -0.85, 1.22, [
          [1, 0.28, plum],
          [0.76, 0.26, flax],
          [0.42, 0.24, enamel],
        ]);
      }
      kiosk.box(b, 0, 5.59, 0, 8.32, 1.24, 2.08, cedar);
      kiosk.box(b, 0, 6.3, 0, 8.96, 0.34, 2.31, sun);
      for (let k = -2; k <= 2; k++)
        kiosk.box(b, k * 1.63, 6.75, 0, 1.26, k === 0 ? 2.34 : 1.46, 1.49, jade, { roll: -k * 13 });
    }
  }
  piece(c, 520, b);
}

function terraces(c) {
  for (const [s, u, y, w, d, what, turn] of [
    [264, -25, -5, 19, 12, 'house', 24],
    [273, -15, -8, 11, 13, 'leaves', 12],
    [284, -32, 2, 24, 18, 'tree', 27],
    [305, -24, -2, 14, 16, 'palm', -14],
    [328, -26, 7, 18, 20, 'house', 22],
    [373, -25, -12, 15, 19, 'leaves', -4],
    [388, -33, -5, 24, 21, 'tree', 10],
    [402, -18, -13, 13, 12, 'leaves', 21],
    [419, -29, 1, 24, 20, 'house', -22],
    [432, -21, -9, 18, 14, 'palm', -8],
    [445, -35, -7, 23, 20, 'tree', 6],
    [463, -25, -8, 21, 19, 'leaves', 19],
    [495, -37, -17, 17, 21, 'leaves', 4],
    [523, -33, -18, 17, 16, 'palm', 9],
    [569, -20, -17, 17, 14, 'leaves', 11],
    [581, 24, -11, 21, 15, 'house', 8],
    [600, 18, -19, 12, 13, 'palm', 7],
    [615, -18, -16, 16, 14, 'tree', -8],
    [631, 24, -13, 17, 22, 'palm', 21],
    [648, -19, -18, 14, 17, 'leaves', 20],
    [655, 34, -9, 21, 24, 'tree', -28],
    [667, -32, -8, 17, 21, 'house', -6],
    [681, 18, -24, 13, 16, 'leaves', 5],
    [697, -23, -18, 16, 19, 'palm', 17],
    [707, 33, -17, 22, 22, 'tree', 22],
    [724, -28, -6, 22, 24, 'house', 14],
  ])
    islet(c, s, u, -31, y, w, d, what, turn);
  const b = new Body('The hammer road · awnings');
  const host = landing(c, 410, -24, -31, -7.8, 14, 12, 5);
  for (const k of [-1, 1]) {
    host.box(b, k * 5.1, 4.2, -4, 1, 9, 1, bark);
    host.box(b, k * 5.1, 8.29, -4, 1.42, 0.77, 1.42, flax);
  }
  pennants(b, host.at(-5, 8.51, -4), host.at(5, 8.51, -4), 0.93, 7, 1);
  prop(c, 410, -24, -7.79, 'trialsv2porchhut', [11.7, 8.9, 10.1], '#f6ad68', 'Mill keeper', 74);
  // Red clay and blue-green cloth alternate in time with the mallets.
  for (const [s, u, top, tone] of [
    [347, 12, 1, clay],
    [378, -15, -7, jade],
    [416, 13, -9, clay],
    [471, -14, -15, jade],
    [489, -16, -15, clay],
    [556, -12, -15, jade],
    [614, 11, -15, clay],
  ]) {
    banner(c, b, s, u, top, 8, tone);
    const f = frame(c, s, u, top);
    f.box(b, 0, -10, 0, 2.42, 20, 2.41, enamel);
    f.box(b, 0, -0.51, 0, 3.03, 1.38, 3.16, cedar);
    f.box(b, 0, 0.06, 0, 3.16, 0.45, 3.33, flax);
  }
  piece(c, 415, b);
}

// The dry channel turns through the legs of the village. No upright
// between player and camera during the low sweep down to the keys.
function fireStreet(c) {
  const b = new Body('The kiln · flared chimneys');
  for (const [s, k] of [
    [568, 1], [594, -1],
  ]) {
    const f = frame(c, s + (k > 0 ? 7 : 0), k * 12.34, -15);
    f.box(b, 0, -1, 0, 3.4, 31, 5.45, plum, { taper: 0.74 });
    for (const [z, col] of [
      [0.6, clay],
      [6.4, enamel],
      [10.6, cedar],
    ]) {
      f.box(b, 0, z, 0, 3.65, 1.43, 5.86, col);
      f.box(b, 0, z + 0.68, 0, 3.93, 0.42, 6.16, flax);
    }
    for (const e of [-1, 1]) {
      f.box(b, -k * 1.65, 3, e * 3.5, 0.95, 7.4, 1.07, bark);
      f.box(b, -k * 1.65, 6.3, e * 3.5, 1.3, 0.73, 1.46, sun);
      beam(b, f.at(k * 0.57, 11, 0), f.at(-k * 1.65, 6.31, e * 3.5), 0.54, 0.73, clay);
      if (k > 0) beam(b, f.at(-1, 3.8, 0), c.p(s + e * 1.8, 10.54, 1.15, -15), 0.73, 0.89, cedar);
    }
    f.box(b, 0, 14, 0, 4.36, 1.86, 6.53, clay, { taper: 1.23 });
    f.box(b, 0, 15.02, 0, 5.25, 0.39, 7.88, ink);
  }
  piece(c, 576, b);
}

export function riverStage(c) {
  court(c);
  terraces(c);
  fireStreet(c);
}
