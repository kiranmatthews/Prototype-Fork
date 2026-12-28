// Flat cut-outs and open frameworks, the way they would be blocked out
// on a fairground. Keep silhouettes behind the player in the two side views.
import { C, Body, at, rad } from './track.mjs';
import { brace, circle, unlit } from './boardwalk.mjs';

const steel = '#36305c',
  night = '#201735',
  melon = '#d94a71',
  brass = '#fc9738',
  gold = '#ffdd70',
  lagoon = '#2e938e';
const bulb = '#fff2a3',
  paper = '#fff3bf';

// A mask with one hinged jaw is the recurring sign on this midway. The
// dark sockets repeat at the end on the two sides of a real train doorway.
export function eyes(b, [x, y, z], k) {
  for (const e of [-1, 1]) {
    const p = (d, h, a = 0) => [x + e * d * k, y + h * k, z + a * k];
    const tile = (d, h, a, w, H, ink, r) => b.box(p(d, h, a), [w * k, H * k, 0.16 * k], 0, ink, { roll: e * r });
    tile(3.6, 0, 0, 5.1, 3.35, night, 19);
    tile(3.63, -0.13, 0.16, 3.89, 1.96, C.orange, 19);
    tile(3.55, -0.12, 0.28, 3.12, 1.41, bulb, 19);
    tile(3.28, -0.28, 0.4, 0.76, 1.59, night, 8);
    tile(3.12, -0.02, 0.5, 0.26, 0.45, C.ivory, 8);
    tile(3.6, 1.56, 0.63, 6.38, 0.76, brass, 24);
    tile(5.92, 2.76, 0.79, 1.96, 0.29, C.gold, 24);
    tile(0.6, -1.93, 0.06, 0.62, 2.3, night, 19);
  }
}
function wheel(c, s, u, y, r, speed) {
  const center = at(s, y, u),
    [x, , z] = center;
  const b = new Body('Observation wheel · forks');
  for (const e of [-1, 1]) {
    brace(b, [x + e * r * 0.78, -7, z + 0.12], center, r * 0.078, steel);
    brace(b, [x + e * r * 0.78, -7, z - 3], [x, y, z - 2], r * 0.13, night);
    b.box([x + e * r * 0.67, -5.6, z - 1], [r * 0.52, 4, 6], 0, melon);
  }
  b.box([x, -4, z - 1], [r * 1.87, 0.88, 5], 0, steel);
  c.put(b.emit(unlit));
  const rotor = new Body('Observation wheel · twelve cages');
  const point = (t, m = 1, d = 0) => [x + Math.sin(t) * r * m, y + Math.cos(t) * r * m, z + d];
  for (let i = 0; i < 12; i++) {
    const t = (i * Math.PI) / 6,
      paint = i % 2 ? C.pink : C.orange;
    brace(rotor, point(t, 0.15), point(t), r * 0.03, steel);
    for (const e of [-1, 1]) brace(rotor, point(t, 0.66), point(t + (e * Math.PI) / 6, 0.91), r * 0.018, melon);
    for (const d of [0.45, 0.92])
      brace(rotor, point(t, d), point(t + Math.PI / 6, d), r * 0.033, d > 0.5 ? brass : steel);
    const p = point(t, 1, 0.35);
    // The little diamond cages turn with the wheel.
    rotor.box(p, [r * 0.148, r * 0.148, 2], 0, night, { roll: 45 });
    rotor.box(point(t, 1, 1.42), [r * 0.132, r * 0.132, 0.29], 0, paint, { roll: 45 });
    rotor.box(point(t, 1, 1.6), [r * 0.077, r * 0.077, 0.18], 0, bulb, { roll: 45 });
    rotor.box(point(t, 0.67, 0.36), [0.66, 0.66, 0.46], 0, C.gold, { roll: 45 });
    rotor.box(point(t + Math.PI / 12, 0.889, 0.4), [0.53, 0.53, 0.42], 0, bulb);
  }
  for (let i = 0; i < 4; i++) rotor.box([x, y, z + 1.17], [0.35 * r, 0.35 * r, 1.6], 0, melon, { roll: i * 22.5 });
  c.put(rotor.emit({ ...unlit, origin: center, turning: { axis: [0, 0, 1], speed } }));
  const sign = new Body('The face of the hour wheel');
  eyes(sign, [x, y, z + 2.5], r * 0.024);
  c.put(sign.emit(unlit));
}
function loop(c, s, y) {
  const [x, , z] = at(s, y + 4, -4.9);
  const b = new Body('Serpent · light chase');
  for (const d of [5.55, 6.22]) circle(b, [x, y + 4, z], d, d > 6 ? steel : melon, 0.38, 32);
  for (let i = 0; i < 32; i++) {
    const t = (i * Math.PI) / 16;
    b.box([x + Math.cos(t) * 5.88, y + 4 + Math.sin(t) * 5.88, z + 0.22], [0.24, 0.24, 0.22], 0, i % 2 ? bulb : brass, {
      roll: 45,
    });
  }
  for (const e of [-1, 1]) brace(b, [x + e * 9, -7, z], [x + e * 3.83, y + 7.92, z], 1, steel);
  c.put(b.emit(unlit));
  const dial = new Body('Serpent · pinwheel');
  for (let i = 0; i < 10; i++) {
    const a = rad(i * 36);
    const pt = (r, t) => [x + Math.cos(a + t) * r, y + 4 + Math.sin(a + t) * r, z - 1];
    dial.quad(pt(0.8, 0), pt(4, 0.18), pt(4, 0.5), pt(0.8, 0.31), i % 2 ? melon : lagoon);
  }
  c.put(dial.emit({ ...unlit, origin: [x, y + 4, z - 1], turning: { axis: [0, 0, 1], speed: 19 } }));
}

// Striped polygon roofs. The carousel is on the inside of its own bend.
function canopy(c, s, u, h, r, rotates = false) {
  const [x, , z] = at(s, h, u),
    floor = h - r * 0.61;
  const frame = new Body(rotates ? 'The black carousel' : 'Pavilion');
  frame.drum([x, -7, z], r * 0.85, r * 0.85, floor + 7, 12, steel);
  frame.drum([x, floor, z], r, r, 0.59, 16, melon);
  frame.drum([x, floor, z], r * 0.13, r * 0.13, h - floor + r * 0.84, 8, night);
  frame.box([x, h + r * 0.89, z], [r * 0.16, r * 0.16, r * 0.16], 0, gold, { roll: 45 });
  c.put(frame.emit(unlit));
  const b = new Body(rotates ? 'Flying lanterns' : 'Striped canopy');
  const P = (i, m, y = h) => [x + Math.sin((i * Math.PI) / 8) * m * r, y, z + Math.cos((i * Math.PI) / 8) * m * r];
  for (let i = 0; i < 16; i++) {
    const ink = i % 2 ? melon : paper;
    b.quad(P(i, 1.04), P(i + 1, 1.04), P(i + 1, 0.08, h + 0.58 * r), P(i, 0.08, h + 0.58 * r), ink);
    b.quad(P(i, 1.04, h - 0.08 * r), P(i + 1, 1.04, h - 0.08 * r), P(i + 1, 1.04), P(i, 1.04), i % 2 ? night : brass);
    if (i % 2) continue;
    b.box(P(i, 0.81, h - 0.28 * r), [0.35, h - floor, 0.35], 0, gold);
    if (rotates) {
      b.box(P(i, 0.81, h - r * (i % 4 ? 0.28 : 0.39)), [3, 2.3, 3], 0, lagoon, { roll: 45 });
      b.box(P(i, 0.81, h - r * (i % 4 ? 0.28 : 0.39)), [3.45, 0.68, 3.45], 0, bulb);
    }
  }
  c.put(
    b.emit({
      ...unlit,
      origin: [x, h, z],
      ...(rotates ? { turning: { axis: [0, 1, 0], speed: rotates === true ? 17 : rotates } } : {}),
    }),
  );
}

function gantry(c) {
  const [x, , z] = at(1699, 0, -5.5);
  const b = new Body('The swinging ship · gantry');
  for (const e of [-1, 1]) {
    const side = x + e * 19;
    brace(b, [side, -7, z], [x, 41, z], 2.6, steel);
    brace(b, [side, -7, z + 1], [x, 41, z + 1], 0.7, brass);
    b.box([side, -3, z], [7, 9, 6], 0, night);
  }
  for (const k of [10, 20, 30]) b.box([x, k, z], [0.79 * (41 - k), 1, 1], 0, steel);
  circle(b, [x, 41, z], 4, melon, 0.95);
  c.put(b.emit(unlit));
  const ropes = new Body('Broadside · masts and brass');
  for (const e of [-1, 1]) {
    brace(ropes, [x + 14 * e, 10.6, z + 2], [x, 41, z + 2], 0.69, brass);
    brace(ropes, [x + 14 * e, 10.6, z + 2.52], [x, 41, z + 2.52], 0.23, steel);
  }
  for (let i = -4; i <= 4; i++) {
    ropes.box([x + i * 2.63, 8.37, z + 8.04], [1.39, 1.39, 0.31], 0, brass, { roll: 45 });
    ropes.box([x + i * 2.63, 8.37, z + 8.24], [0.94, 0.94, 0.14], 0, night, { roll: 45 });
  }
  ropes.box([x - 0.8, 10.32, z + 8.01], [33.6, 0.32, 0.21], 0, C.pink);
  const { cue } = c.out.find((p) => p.nm === 'Broadside · boarding deck');
  c.put(ropes.emit({ ...unlit, cue: { ...cue, quake: 0, dust: 0 } }));
}

function prizeRings(c) {
  for (const [s, y] of [
    [340.25, 20.9],
    [1887.25, 27.45],
  ]) {
    const p = at(s, y, -2.89),
      b = new Body('The high wire · gold hoop');
    circle(b, p, 2.8, night, 0.48);
    circle(b, [p[0], y, p[2] + 0.22], 2.66, gold, 0.22);
    for (let i = 0; i < 12; i++) {
      const t = rad(i * 30);
      b.box([p[0] + Math.sin(t) * 2.9, y + Math.cos(t) * 2.9, p[2] + 0.26], [0.37, 0.37, 0.28], 0, bulb, { roll: 45 });
    }
    c.put(b.emit(unlit));
  }
}

export function rides(c) {
  c.group = 82;
  c.groups.push({ id: 82, nm: 'Rides and marquees', editorOnly: true });
  wheel(c, 14, -57, 10.5, 15, 6);
  wheel(c, 1888, -33, 13.6, 18, -5);
  wheel(c, 630, -42, 15, 19, -6);
  wheel(c, 2650, -39, 20.5, 24, 5);
  for (const p of [
    [70, -24, 6.1, 11],
    [165, -40, 12, 16],
    [263, -27, 7.8, 12],
    [353, -27, 12, 10],
    [470, -31, 8.5, 13],
    [701, -26, 9, 11],
    [792, 28, 10, 11],
    [978, 38, 13, 13, -15],
    [1204, -40, 16, 28, true],
    [1376, 32, 10, 14, true],
    [1459, 29, 11, 12],
    [1591, -24, 9, 13],
    [1755, -37, 13, 16],
    [2050, -30, 12, 16],
    [2220, 30, 13, 12],
    [2324, -30, 6, 9],
    [2496, 35, 15, 16],
  ])
    canopy(c, ...p);
  loop(c, 432, 5.4);
  loop(c, 1930, 20.2);
  gantry(c);
  prizeRings(c);
}
