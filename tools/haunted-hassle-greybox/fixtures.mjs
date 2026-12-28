// Non-solid detail on the road. The silver rail owns the grind. Its footings
// make the takeoff end and the height above the bank visible at board speed.
import { Body, C, at, range, yaw, lerp } from './track.mjs';
import { brace, unlit } from './boardwalk.mjs';
import { eyes } from './rides.mjs';
const sample = (v, s) => (typeof v === 'function' ? v(s) : v);
const night = '#271936',
  brass = '#e49034',
  flame = '#ffe975',
  rose = '#c63269';

function handrails(c) {
  for (const { a, b, y, u, nm, grp } of c.rails) {
    c.group = grp;
    const span = new Body(nm + ' · footings');
    let last;
    for (const s of range(a, b, 4)) {
      const d = sample(u, s),
        h = sample(y, s);
      const p = at(s, h - 0.26, d);
      if (last) brace(span, last, p, 0.13, brass);
      last = p;
      const floor = c.decks.find(
        (k) => k.road && k.a <= s && k.b >= s && Math.abs(d - sample(k.u, s)) < sample(k.w, s) * 0.5,
      );
      if (!floor) continue;
      const base = sample(floor.y, s) + sample(floor.bank, s) * (d - sample(floor.u, s));
      if (h - base < 0.25) continue;
      span.box(at(s, (base + h) / 2 - 0.09, d), [0.12, h - base + 0.06, 0.12], yaw(s), night);
      span.box(at(s, base + 0.07, d), [0.41, 0.21, 0.44], yaw(s), brass);
      span.box(at(s, h - 0.24, d), [0.19, 0.28, 0.18], yaw(s), flame);
    }
    c.put(span.emit(unlit));
  }
}

function lanes(c) {
  for (const { a, b, w, y, bank, road, grp, u, ice } of c.decks) {
    if (!road || bank || a < 540 || (a >= 1470 && a < 2160) || a >= 2860 || u) continue;
    c.group = grp;
    for (const e of [-1, 1]) {
      const line = range(a, b, 2).map((s) => [s, e * (sample(w, s) / 2 - 0.24)]);
      c.paint('Painted verge', line, 0.27, e < 0 ? C.pink : C.mint, { y: (s) => sample(y, s) });
    }
    if (!ice) continue;
    // A pair of fine white skids and long, pointed glints belong only to
    // the ice. The two dry launches beyond have the usual three red bands.
    const marks = [];
    for (const e of [-1, 1]) {
      const side = (s, u) => [s, e * u];
      for (const s of range(a + 3, b - 4, 6)) {
        const u = 1.6 + 2.2 * (0.5 + 0.5 * Math.sin(s));
        marks.push([side(s - 1.2, u), side(s - 0.1, u + 0.2), side(s + 2.4, u), side(s + 0.2, u - 0.18)]);
        marks.push([side(s, u - 0.88), side(s + 0.17, u), side(s, u + 1), side(s - 0.14, u)]);
      }
      c.paint(
        'Ice · skate marks',
        [
          [a + 1, 4.9 * e],
          [b - 1, 4.4 * e],
        ],
        0.12,
        '#86ffff',
        { y: (s) => sample(y, s) },
      );
    }
    c.decal('Ice · glints', marks, '#ceffff', { y: (s) => sample(y, s) });
  }
}

// The ride entrance stands outside the track. The short teeth hang well
// above the camera, clear even on the approach from a high jump.
function arch(c, s, y, turn, width) {
  const origin = at(s, y),
    [x, , z] = origin;
  const b = new Body('Midway · watchful arch');
  const box = (u, h, d, w, t, l, color, roll = 0) => b.box([x + u, y + h, z + d], [w, t, l], 0, color, { roll });
  box(0, 11.7, 0, 2 * width + 2.6, 3, 2.3, night);
  box(0, 11.8, 1.1, 2 * width + 2.3, 1.9, 0.6, rose);
  box(0, 11.99, 1.42, 2 * width + 2, 0.24, 0.2, brass);
  box(0, 14, 0, 11.3, 4.7, 3.6, C.violet);
  box(0, 16, 0, 7.3, 2, 2.9, C.violet);
  for (const e of [-1, 1]) {
    box(width * e, (12 - y - 7) / 2, 0, 1.7, 12 + y + 7, 1.7, night);
    box(width * e, 5.6, 0.97, 1.32, 12, 0.61, rose);
    box(width * e, 12.3, 1.05, 2.84, 2.84, 0.92, night, 45);
    box(width * e, 12.3, 1.63, 1.77, 1.77, 0.82, C.orange, 45);
    for (let i = 0; i < 8; i++) box(width * e, 1 + i * 1.31, 1.37, 0.55, 0.55, 0.31, flame, 45);
    box(e * 5.1, 15, 0, 1.86, 6.75, 1.86, C.pink, -e * 32);
    for (let i = 0; i < 5; i++)
      b.box([x + e * (0.83 + i * 1.74), y + 10.23, z + 1], [0.26, i === 4 ? 3.3 : 1.52, 0.22], 0, flame, { taper: 4.74 });
  }
  eyes(b, [x, y + 14.06, z + 1.89], 0.81);
  c.put(b.turn(turn, [0, 1, 0], origin).emit(unlit));
}

function ticket(c) {
  // Leave the line of sight to the player clear as the view rotates.
  const pivot = at(1473.5, 3.4, 20.5),
    [x, y, z] = pivot;
  const b = new Body('Second show · private ticket booth');
  b.box([x, y - 0.8, z], [8.7, 2, 5], 0, night);
  b.box([x, y - 5, z], [7.6, 11, 4], 0, C.violet);
  b.box([x, y + 3, z - 1.9], [8.6, 6, 0.55], 0, night);
  b.box([x, y + 2.3, z - 0.06], [8.8, 0.47, 5.15], 0, brass);
  b.box([x, y + 1.1, z], [8.6, 2.3, 4.91], 0, rose);
  for (const e of [-1, 1]) {
    b.box([x + 3.86 * e, y + 4, z + 1.8], [0.55, 4, 0.62], 0, C.gold);
    b.box([x + 3.86 * e, y + 7, z + 1.8], [1.7, 1.7, 0.75], 0, C.pink, { roll: 45 });
  }
  b.box([x, y + 6, z], [10.2, 0.35, 5.8], 0, night);
  for (let i = -6; i <= 6; i++) {
    b.box([x + i * 0.76, y + 6.6, z], [0.76, 1.05, 5.8], 0, i % 2 ? C.pink : C.ivory);
    b.box([x + i * 0.76, y + 6, z + 2.9], [0.51, 0.51, 0.17], 0, i % 2 ? C.pink : C.ivory, { roll: 45 });
  }
  eyes(b, [x, y + 4.06, z - 1.48], 0.45);
  // The same pair of yellow chevrons as the bonus step.
  for (const u of [-0.73, 0.73])
    for (const e of [-1, 1])
      b.box([x + u + e * 0.43, y + 1.2, z + 2.48], [1.17, 0.28, 0.22], 0, flame, { roll: -e * 36 });
  c.put(b.turn(-109, [0, 1, 0], pivot).emit(unlit));
}

// A shooting-gallery flat springs up behind the pins. Keep its base
// behind the boardwalk so it never hides the enemy, rider or jump marks.
function jack(c, s, h, trigger) {
  const [x, y, z] = at(s, h + 5.2, -12);
  const b = new Body('Knockdown booth · pop-up skull');
  const tile = (u, v, d, w, H, ink, roll = 0) => b.box([x + u, y + v, z + d], [w, H, 0.42], 0, ink, { roll });
  tile(0, -8, 0, 0.45, 15, night);
  tile(0, -0.3, 0, 7.2, 3.4, night);
  tile(0, 0, 0.3, 5.2, 5.2, night, 45);
  tile(0, 0, 0.54, 4.8, 4.8, '#56b7bc', 45);
  tile(0, 0.67, 0.72, 5.46, 2.6, '#85dfcd');
  tile(0, -0.3, 0.82, 5, 2.02, '#85dfcd');
  tile(0, -1.55, 0.85, 3.83, 1.6, '#85dfcd');
  for (const e of [-1, 1]) {
    tile(e * 1.25, 0.33, 1.15, 2.24, 1.35, night, 19 * e);
    tile(e * 1.25, 0.26, 1.44, 1.15, 0.65, flame, 19 * e);
    tile(e * 0.21, -0.82, 1.12, 0.31, 0.92, night, 19 * e);
    tile(e * 3.5, -0.48, 0.51, 1.39, 1.39, rose, 45);
    tile(e * 3.5, -0.48, 0.87, 0.68, 0.68, brass, 45);
  }
  for (const u of [-1, 0, 1]) tile(u, -2.02, 1.13, 0.33, 1.11, night);
  c.put(
    b.emit({
      ...unlit,
      cue: {
        by: 'runner',
        zone: [...at(trigger, h + 1), 5, 8, 9],
        seconds: 0.46,
        from: { move: [0, -(h + 16), 0] },
        ease: 'launch',
        hidden: true,
      },
    }),
  );
}

function lights(c, a, b, h) {
  const string = new Body('Midway · festoon');
  for (const s of [a, b]) {
    string.box(at(s, (h - 7) / 2, -6.7), [0.36, h + 7, 0.36], 0, night);
    string.box(at(s, h, -6.7), [0.77, 0.77, 0.77], 0, brass, { roll: 45 });
  }
  let prev;
  for (const [i, t] of range(0, 1, 0.0625).entries()) {
    const [x, y, z] = at(lerp(a, b, t), h - 2.6 * t * (1 - t) * 4, -6.7);
    if (prev) brace(string, prev, [x, y, z], 0.068, night);
    prev = [x, y, z];
    if (i % 4 === 0) continue;
    const tint = [C.mint, flame, '#ed6599'][i % 3];
    string.box([x, y - 0.26, z], [0.38, 0.5, 0.38], 0, tint, { roll: 45 });
  }
  c.put(string.emit(unlit));
}

function signs(c, s, h, e) {
  const origin = at(s, h, -e * 9.35),
    [x, , z] = origin;
  const b = new Body('Follow the switchback');
  b.box([x, (h - 7) / 2, z], [0.56, h + 7, 0.56], 0, night);
  b.box([x, h, z], [3.96, 2.47, 0.47], 0, night);
  for (const k of [-1, 1]) {
    b.box([x, h + k * 1.16, z + 0.24], [4, 0.15, 0.28], 0, rose);
    for (const i of [-1, 0, 1])
      b.box([x + i * 1.21, h + k * 0.38, z + 0.27], [1.26, 0.28, 0.29], 0, flame, { roll: -e * k * 42 });
  }
  c.put(b.turn(yaw(s), [0, 1, 0], origin).emit(unlit));
}

export function fixtures(c) {
  lanes(c);
  handrails(c);
  c.group = 82;
  arch(c, 661, 3.4, 0, 9.3);
  arch(c, 2291, 2, 0, 9.2);
  ticket(c);
  for (const p of [
    [26, 0, 16],
    [198, 4.3, 183],
    [300, 12.4, 288],
    [1539, 3.4, 1526],
    [1739, 10, 1729],
    [2057, 7, 2044],
  ])
    jack(c, ...p);
  for (const p of [
    [-18, 8, 11.7],
    [52, 84, 9.7],
    [184, 215, 16.18],
    [385, 408, 15.7],
    [1510, 1549, 15.2],
    [1776, 1810, 18.8],
    [1946, 1976, 30.2],
    [2053, 2081, 19.4],
  ])
    lights(c, ...p);
  for (const p of [
    [589, 5.4, -1],
    [613, 5.5, -1],
    [794, 6.9, -1],
    [953, 10, 1],
    [1003, 11.2, 1],
    [1160, 10.1, -1],
    [1222, 8.4, -1],
    [1351, 5.2, 1],
    [1392, 6.6, 1],
    [2211, 7.7, -1],
    [2390, 6.1, 1],
    [2603, 9.5, -1],
    [2649, 7.2, -1],
    [2786, 9.1, 1],
  ])
    signs(c, ...p);
}
