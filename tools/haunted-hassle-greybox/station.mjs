// The finish box and its warp stone are the standard gate. The mouth behind
// them, the moving train and the tracks are stage flats outside the collision.
import { Body, C, at, range } from './track.mjs';
import { unlit } from './boardwalk.mjs';
import { eyes } from './rides.mjs';

const night = '#1c142d',
  voidColor = '#110e21',
  berry = '#7d2857',
  rust = '#b14b52';
const flame = '#ff8133',
  cream = '#fff2ae',
  gold = '#ffd952',
  aquamarine = '#69ffd5';
const trigger = (s, seconds, move, w = 20) => ({
  by: 'runner',
  zone: [...at(s, 10), w, 18, 16],
  seconds,
  to: { move },
  ease: 'slide',
});

// The attraction's name in straight strips of light, built into the brow
// of the station. This is part of the scenery, never a screen overlay.
function marquee(c, [x, y, z]) {
  const letters = {
    G: [[4, 4.9, 3, 6, 1, 6, 0, 5, 0, 1, 1, 0, 4, 0, 4, 2.9, 2.1, 2.9]],
    H: [
      [0, 6, 0, 0],
      [4, 6, 4, 0],
      [0, 3, 4, 3],
    ],
    O: [[0, 1, 0, 5, 1, 6, 3, 6, 4, 5, 4, 1, 3, 0, 1, 0, 0, 1]],
    S: [[4, 5, 3, 6, 1, 6, 0, 5, 0, 4, 1, 3, 3, 3, 4, 2, 4, 1, 3, 0, 1, 0, 0, 1]],
    T: [
      [0, 6, 4, 6],
      [2, 6, 2, 0],
    ],
    R: [
      [0, 0, 0, 6, 3, 6, 4, 5, 4, 4, 3, 3, 0, 3],
      [1.8, 3, 4, 0],
    ],
    A: [
      [0, 0, 0, 4, 1.7, 6, 2.3, 6, 4, 4, 4, 0],
      [0, 2.5, 4, 2.5],
    ],
    I: [
      [0.6, 6, 3.4, 6],
      [2, 6, 2, 0],
      [0.6, 0, 3.4, 0],
    ],
    N: [[0, 0, 0, 6, 4, 0, 4, 6]],
  };
  const b = new Body('Ghost Train · marquee');
  b.box([x, y + 22.5, z + 4.55], [32, 4.87, 1.81], 0, berry);
  b.box([x, y + 22.5, z + 5.47], [31.2, 4.1, 0.54], 0, night);
  for (const e of [-1, 1]) {
    b.box([x, y + 22.5 + e * 2.24, z + 5.65], [31.96, 0.25, 0.56], 0, C.orange);
    b.box([x + 15.92 * e, y + 22.5, z + 5.65], [3.45, 3.45, 0.62], 0, berry, { roll: 45 });
    b.box([x + 15.92 * e, y + 22.5, z + 6.03], [1.84, 1.84, 0.32], 0, cream, { roll: 45 });
  }
  for (const [j, word] of ['GHOST', 'TRAIN'].entries()) {
    for (const [i, letter] of Array.from(word).entries()) {
      const u = x + (j - 0.5) * 15.6 + (i - 2) * 2.81;
      for (const line of letters[letter])
        for (let k = 2; k < line.length; k += 2) {
          const [ax, ay, bx, by] = line.slice(k - 2, k + 2);
          const degrees = (Math.atan2(by - ay, bx - ax) * 180) / Math.PI;
          b.box(
            [u + 0.24 * (ax + bx - 4), y + 22.5 + 0.24 * (ay + by - 6), z + 5.94],
            [0.48 * Math.hypot(bx - ax, by - ay) + 0.41, 0.52, 0.23],
            0,
            cream,
            { roll: degrees },
          );
        }
    }
  }
  b.box([x, y + 22.5, z + 5.98], [1.3, 1.3, 0.46], 0, aquamarine, { roll: 45 });
  c.put(b.emit(unlit));
}

function mouth(c) {
  const [x, y, z] = at(2989.4, 9.2);
  const b = new Body('Ghost Train · the ticket eater');
  const box = (dx, h, d, w, H, D, color, roll = 0) => b.box([x + dx, y + h, z + d], [w, H, D], 0, color, { roll });
  box(0, 15, -4, 36, 12, 9.5, berry);
  box(0, 15.1, 1, 27, 12, 4, rust);
  box(0, 21, 0, 25, 4, 4, berry);
  marquee(c, [x, y, z]);
  box(0, 10.11, 1.91, 16.6, 1.89, 2.6, night);
  box(0, 9.51, 2.2, 16.6, 0.92, 2.6, C.pink);
  for (const e of [-1, 1]) {
    // The smaller arch belongs to the train. The player takes the centre one.
    box(e * 14, 4.3, -2.12, 5, 19, 12, berry);
    box(e * 7, 3.7, -2, 2.47, 12, 10, C.violet);
    box(e * 10.3, 8.35, -2.32, 8, 2.8, 12, night);
    box(e * 9.35, 4, -9, 5.24, 12, 0.7, voidColor);
    box(e * 14, 7, 3, 4, 14, 2, rust);
    box(e * 14, 1.4, 4, 4.8, 3, 2, night);
    box(e * 14, 14.2, 4.1, 4.7, 3, 2, night, 45);
    box(e * 14, 14.2, 5.08, 2.4, 2.4, 0.3, flame, 45);
    box(e * 14, 14.2, 5.31, 1.26, 1.26, 0.29, cream, 45);
    for (let i = 0; i < 7; i++) box(14 * e, 3.65 + i * 1.28, 4.17, 0.77, 0.77, 0.6, i % 2 ? gold : C.pink, 45);
    for (let i = 0; i < 5; i++)
      box(e * (12 + 1.1 * i), 17.5 + i * 0.9, -0.1, 2.25, 7, 4, i % 2 ? flame : berry, -e * (29 + i * 5));
    for (let i = 0; i < 4; i++) box(e * (1.94 + 3.15 * i), 20.8, 1, 2.73, 6.5 - i * 0.78, 2.8, i % 2 ? rust : berry, 45);
    box(e * 6.19, 4.73, 3.26, 1.58, 9.48, 1.19, night);
    box(e * 6.36, 4.73, 3.56, 0.48, 9.48, 1.24, C.pink);
    for (let i = 0; i < 8; i++) box(e * 6.39, 0.72 + i * 1.15, 4.21, 0.34, 0.34, 0.32, cream, 45);
    // Curved down to the fangs with straight blocks.
    box(e * 5.14, 8.96, 3.08, 3.92, 1.84, 1.41, night, e * -28);
    box(e * 5.14, 9.02, 3.68, 3.92, 0.86, 0.59, C.pink, e * -28);
    for (let i = 0; i < 3; i++) {
      const u = e * (0.89 + i * 1.76);
      b.box([x + u, y + 9 - (i === 2 ? 1.85 : 0.82), z + 2.61], [0.38, i === 2 ? 4.42 : 1.78, 0.26], 0, cream, {
        taper: 4.16,
        roll: e * (i === 2 ? -9 : 0),
      });
    }
  }
  eyes(b, [x, y + 15.45, z + 3.3], 1.49);
  // Continue the track bed under the sleepers beyond the finish. Otherwise
  // the camera sees water between the two rails through the open mouth.
  box(0, -0.55, -15, 13, 1, 31, night);
  box(0, 4.4, -30, 16, 14, 0.6, voidColor);
  box(0, 9.5, -15, 15, 2, 29, night);
  for (const e of [-1, 1]) box(e * 6.8, 3.74, -16, 2, 14, 30, night);
  for (let i = 0; i < 6; i++) {
    const t = -3 - i * 4.6;
    for (const e of [-1, 1]) {
      box(e * 5.5, 4, t, 0.5, 9, 0.35, C.violet);
      box(e * 5.19, 4, t, 0.21, 1.4, 0.23, aquamarine);
    }
    box(0, 8.22, t, 11.43, 0.48, 0.46, C.violet);
  }
  c.put(b.emit(unlit));
  const shutter = new Body('Ghost Train · the jaws open');
  shutter.box([x, y + 4.23, z + 0.91], [11.94, 8.98, 0.6], 0, night);
  for (let i = -3; i <= 3; i++)
    shutter.box([x + i * 1.56, y + 1.31, z + 1.31], [1.48, 3.78, 0.92], 0, cream, { taper: 0.42 });
  shutter.box([x, y + 0.33, z + 1.9], [12, 1, 0.8], 0, berry);
  shutter.box([x, y + 0.93, z + 2.18], [12, 0.38, 0.39], 0, C.pink);
  c.put(shutter.emit({ ...unlit, cue: trigger(2947, 1.2, [0, -10.4, 0]) }));
}

// A line of coarse ride cars runs on flat bars. The same train crosses
// the midway at the bumper cars before passing the rider at the station.
function train(c, p, turn, cue) {
  const [x, y, z] = p,
    b = new Body('Ghost Train · empty cars');
  for (let j = 0; j < 5; j++) {
    const d = z + j * 5.9;
    const paint = j % 2 ? C.violet : berry;
    b.box([x, y + 0.48, d], [3.05, 0.39, 6.1], 0, night);
    b.box([x, y + 1.08, d], [3.67, 1.15, 5.48], 0, paint, { taper: 1.11 });
    b.box([x, y + 1.69, d], [4.25, 0.29, 6.12], 0, flame);
    b.box([x, y + 1.84, d], [3.44, 0.26, 4.85], 0, night);
    b.box([x, y + 2.18, d + 1.9], [3.7, 1.47, 0.93], 0, paint, { tilt: 12 });
    b.box([x, y + 2.82, d + 2], [3.73, 0.43, 0.82], 0, gold);
    for (const e of [-1, 1]) {
      for (const f of [-1, 1]) {
        b.box([x + e * 1.56, y + 0.36, d + 1.8 * f], [0.57, 0.71, 0.71], 0, night, { tilt: 45 });
        b.box([x + e * 1.91, y + 0.37, d + 1.8 * f], [0.17, 0.47, 0.47], 0, brass, { tilt: 45 });
      }
      b.box([x + e * 1.84, y + 1.16, d], [0.25, 0.49, 0.49], 0, cream, { tilt: 45 });
    }
    if (j === 0) {
      b.box([x, y + 2, d - 2], [3.78, 2.24, 1.91], 0, night);
      b.box([x, y + 2.8, d - 2.2], [2.64, 2.2, 1.7], 0, berry, { taper: 1.2 });
      b.drum([x, y + 3.4, d - 2.2], 0.61, 0.97, 1.9, 8, night);
      b.drum([x, y + 5.1, d - 2.2], 1.04, 1.04, 0.31, 8, gold);
      for (const e of [-1, 1]) {
        b.box([x + e * 1.43, y + 2.64, d - 2.16], [0.33, 0.79, 0.86], 0, cream, { tilt: 45 });
        b.box([x + e * 0.83, y + 2.44, d - 3.1], [0.87, 0.61, 0.22], 0, cream, { roll: e * 26 });
      }
    }
  }
  if (turn) b.turn(turn, [0, 1, 0], p);
  c.put(b.emit({ ...unlit, cue }));
}
const brass = '#df8343';
function tracks(c) {
  const b = new Body('Station · sleepers');
  // Inlaid on the last platform. No protruding rail collider at the gate.
  for (const s of range(2912, 3015, 1.9)) b.box(at(s, 9.218), [3.4, 0.028, 0.39], 0, rust);
  for (const e of [-1, 1]) {
    b.box(at(2964, 9.242, 1.22 * e), [0.16, 0.042, 104], 0, night);
    b.box(at(2964, 9.28, 1.19 * e), [0.061, 0.044, 104], 0, C.gold);
    const u = 9.69 * e;
    b.box(at(2929, 8.16, u), [4.3, 0.9, 157], 0, night);
    for (const j of [-1, 1]) b.box(at(2929, 8.97, u + j * 1.5), [0.27, 0.25, 157], 0, brass);
    for (const s of range(2851, 3006, 3)) b.box(at(s, 8.74, u), [4.78, 0.43, 0.83], 0, C.wood);
    for (const s of range(2858, 2998, 14)) b.box(at(s, 0.6, u), [2.06, 15.55, 1.56], 0, night);
    for (const s of range(2917, 2979, 11.8)) {
      b.box(at(s, 12.58, 13.6 * e), [0.69, 10.04, 0.69], 0, night);
      b.box(at(s, 7.96, 11.69 * e), [4.81, 0.74, 1.02], 0, night);
      b.box(at(s, 17.3, 11.55 * e), [5.13, 0.6, 0.65], 0, rust);
      b.box(at(s, 16, 9.1 * e), [0.53, 2.58, 0.53], 0, gold);
      b.box(at(s, 14.7, 9.1 * e), [0.85, 0.85, 0.76], 0, aquamarine, { roll: 45 });
    }
  }
  c.put(b.emit(unlit));
  train(c, at(2886, 9.17, 9.69), 0, trigger(2876, 5.7, [0, 0, -109]));
  train(c, at(2982, 9.17, -9.69), 180, trigger(2920, 4.15, [0, 0, 105]));
}

function trestle(c) {
  const [x, y, z] = at(697, 19.5);
  const b = new Body('Elevated train · first crossing');
  for (const e of [-1, 1]) {
    b.box([x, y - 0.27, z + 1.5 * e], [120, 0.52, 0.41], 0, brass);
    b.box([x, y - 1.63, z + 1.5 * e], [120, 1.26, 0.51], 0, night);
  }
  for (const d of range(-59, 59, 2.75)) b.box([x + d, y - 0.76, z], [0.95, 0.58, 4.75], 0, berry);
  for (const e of [-1, 1]) for (const d of [10, 29, 48]) b.box([x + d * e, 5.25, z], [2.17, 26.5, 3.3], 0, night);
  c.put(b.emit(unlit));
  train(c, [x - 31, y, z], -90, trigger(661, 4.6, [85, 0, 0]));
}
export function station(c) {
  c.group = 83;
  c.groups.push({ id: 83, nm: 'The ghost train', editorOnly: true });
  trestle(c);
  tracks(c);
  mouth(c);
}
