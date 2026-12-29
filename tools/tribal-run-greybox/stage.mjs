import { climb } from './climb.mjs';
import { forest } from './forest.mjs';
import { theatre } from './house.mjs';
import { riverStage } from './shore.mjs';
// A greybox reads at board speed. A broad band on the face of a lip reads in
// profile, thin bars on top read on approach. The same colours mean the same move.
import { morningVillage } from './festival.mjs';
import { Body, n2, range } from '../ripcord-river-greybox/kit.mjs';
import { C } from './course.mjs';
import { valley } from './valley.mjs';
import { piece } from './workshop.mjs';

const clay = '#ae5943',
  belt = '#734044',
  ochre = '#c78637';
const solid = (c, s, b) => piece(c, s, b, { castShadow: false });

function deck(c, { a, b, top, width, u, color, h }) {
  // The apparent top and both grindable edges belong to the actual platform.
  if (b - a < 5.5 || h < 1 || color === C.deep) return;
  const mid = (a + b) / 2,
    at = c.yaw(mid),
    key = new Body('Deck face');
  const box = (s, offset, dy, w, d, height, col) => key.box(c.p(s, u + offset, dy, top), [w, height, d], at, col);
  box(mid, 0, -h + 0.22, width + 0.09, b - a + 0.05, 0.58, C.dark);
  box(mid, 0, -h + 0.67, width + 0.08, b - a + 0.04, 0.31, C.side);
  // Brackets and small ivory ticks give a physical scale to a long flat.
  for (const s of range(a + 1.5, b - 1.5, 8)) {
    box(s, 0, -h + 0.36, width + 0.26, 0.66, 0.95, belt);
    for (const sign of [-1, 1]) {
      box(s, sign * (width / 2 - 0.24), -0.28, 0.54, 0.8, 0.6, C.bone);
      box(s, sign * (width / 2 - 0.24), -0.22, 0.61, 0.28, 0.59, ochre);
    }
  }
  if (b - a > 16) {
    for (const s of range(a + 6, b - 6, 23)) {
      const foot = Math.min(-29, top - 15),
        height = top - h - foot;
      // Leave the line of the first drum clear under the home stretch.
      if (s > 2600 && Math.abs(2670 - s) < 14) continue;
      box(s, 0, -h - height / 2, width * 0.58, 4, height, C.deep);
      box(s, 0, -h - 1.4, width * 0.85, 4.6, 1.15, C.dark);
      box(s, 0, -h - 0.5, width * 0.76, 3.4, 1.4, clay);
    }
  }
  solid(c, mid, key);
}

function band(c, { s, w, y, jump, u }) {
  const key = new Body(jump ? 'Release on red' : 'Roll off white');
  // The top stripes are flush with the actual swept surface. Colour only
  // the end grain here. Repeating a straight bar above them on a bend
  // draws two different takeoff lines.
  const tone = jump ? C.red : C.bone;
  const end = (a, h) => c.p(s + 0.028, u + (a * w) / 2, -h, y);
  for (const [a, d, col] of [
    [0.01, 0.74, tone],
    [0.74, 0.97, C.dark],
  ])
    key.quad(end(-1, a), end(-1, d), end(1, d), end(1, a), col);
  piece(c, s, key, { castShadow: false, doubleSided: true });
}

// A coloured stringer immediately below the rail. The actual tube and
// its supports stay native rails, so a face-on miss has a physical cost.
function rim(c, { a, b, at, rimHalfWidth }) {
  const body = new Body('Gilt rim'),
    steps = range(a, b, 1.5);
  const sections = steps.map(s => {
    const p = at(s),
      before = at(Math.max(a, s - 0.1)),
      after = at(Math.min(b, s + 0.1));
    const x = before[2] - after[2],
      z = after[0] - before[0],
      length = Math.hypot(x, z);
    const w = rimHalfWidth?.(s) ?? 0.18;
    const point = (side, down) => [p[0] + (side * w * x) / length, p[1] - down, p[2] + (side * w * z) / length];
    return [point(-1, 0.06), point(1, 0.06), point(1, 0.31), point(-1, 0.31)];
  });
  // Reuse the two vertices along a shared edge instead of emitting them
  // again for each quad. All faces are still present at every distance.
  for (let k = 0; k < 4; ++k) {
    const points = sections.flatMap(v => [v[k], v[(k + 1) % 4]]),
      indices = [];
    for (let j = 0; j < points.length - 2; j += 2) indices.push(j, j + 1, j + 3, j, j + 3, j + 2);
    body.add(points, indices, k === 2 ? belt : C.gold);
  }
  for (const s of range(a + 0.8, b - 0.8, 6)) {
    const [x, y, z] = at(s);
    body.box([x, y - 0.31, z], [0.54, 0.29, 0.37], c.yaw(s), ochre);
  }
  piece(c, a, body, { doubleSided: true, castShadow: false });
}

// Put the cue where Jump is released. On an anvil this is several metres
// *past* the last slab, since a rider launching from its edge lands on the box.
function pop(c, { s, y, u }) {
  const b = new Body('Pop off the rim');
  for (const back of [0, 1.65, 3.3]) {
    const d = s - back,
      dy = s === 1806 ? c.y(d) - c.y(s) : 0;
    b.box(c.p(d, u, dy - 0.22, y), [back ? 0.68 : 1.08, 0.49, back ? 0.31 : 0.82], c.yaw(d), C.red);
  }
  if (s === 2350)
    for (const u of [1.2, 2.1])
      for (const sign of [-1, 1])
        b.box(c.p(s - 1.5 + 0.5 * sign, u, -0.25, y), [1.47, 0.18, 0.31], c.yaw(s) - 45 * sign, C.gold);
  solid(c, s, b);
}

function foot(c, { s, y, radius, u = 0 }) {
  const b = new Body('Drum stand');
  const foot = s > 2400 ? -10 : s > 1732 ? -19 : -33;
  const low = y - 18,
    r = radius;
  if (foot < low + 4) b.drum(c.p(s, u, 0, foot), 0.85 * r, 0.49 * r, low + 4 - foot, 12, C.deep);
  b.drum(c.p(s, u, 0, low), 0.78 * r, 0.49 * r, 12, 12, C.dark);
  b.drum(c.p(s, u, -6.1, y), 0.59 * r, 0.78 * r, 2.9, 12, clay);
  b.drum(c.p(s, u, -6.1, y), 0.63 * r, 0.65 * r, 0.45, 12, ochre);
  b.drum(c.p(s, u, -3.35, y), 0.83 * r, 0.82 * r, 0.45, 12, belt);
  b.drum(c.p(s, u, -2.91, y), 0.72 * r, 0.51 * r, 2.1, 12, C.dark);
  piece(c, s, b);
}

// A large upright diagram of the skin. The concentric circles remain legible
// both with a moving camera and on the other side of the gorge.
function disc(c, s, u, y, radius, facing = 0, dark = false) {
  const b = new Body('Sounding disc'),
    p = c.p(s, u, 0, y),
    r = radius;
  const ring = (f, back, height, col, n = 24) => b.drum([p[0], p[1] + back, p[2]], r * f, r * f, height, n, col);
  ring(1, -1.4, 1.6, C.dark);
  ring(0.96, 0.2, 0.42, dark ? C.teal : ochre);
  ring(0.89, 0.62, 0.16, dark ? C.deep : clay);
  ring(0.75, 0.78, 0.12, dark ? '#589282' : '#ffc368');
  ring(0.71, 0.9, 0.12, dark ? C.deep : belt);
  ring(0.5, 1.02, 0.15, dark ? '#376f77' : clay);
  ring(0.34, 1.17, 0.42, dark ? '#509085' : C.bone, 16);
  ring(0.23, 1.59, 0.43, dark ? C.deep : ochre, 12);
  for (let i = 0; i < 12; i++) {
    const a = (i * Math.PI) / 6;
    const centre = [p[0] + Math.sin(a) * 0.817 * r, p[1] + 0.86, p[2] + Math.cos(a) * 0.817 * r];
    b.box(centre, [0.065 * r, 0.28, 0.09 * r], 30 * i, dark ? '#75a897' : '#ffdb8d');
  }
  return b.turn(90, [1, 0, 0], p).turn(c.yaw(s) + facing, [0, 1, 0], p);
}

function pylons(c, s, span, top, height, w, over = true) {
  const b = new Body('Gateposts'),
    yaw = c.yaw(s);
  for (const sign of [-1, 1]) {
    const at = (dy, left = 0) => c.p(s, (span + left) * sign, dy, top);
    const drop = Math.max(42, top + height + 34);
    b.box(at(height - drop / 2), [w, drop, w * 1.5], yaw, C.dark, { taper: 0.89 });
    b.box(at(height - 2), [w + 0.6, 3.1, w * 1.7], yaw, clay);
    b.box(at(height - 3.8), [w + 0.7, 0.46, w * 1.72], yaw, ochre);
    b.box(at(height), [w + 1.5, 1.4, w * 1.8], yaw, C.deep);
    b.box(at(height + 1), [w + 0.8, 0.88, w * 1.72], yaw, '#6a9b75');
    b.box(at(0.8), [w + 0.1, 0.45, w * 1.55], yaw, ochre);
    b.box(at(-0.85), [w + 0.45, 2.4, w * 1.64], yaw, belt);
    b.box(at(-2.5), [w + 0.8, 0.66, w * 1.69], yaw, C.deep);
  }
  if (over) {
    b.box(c.p(s, 0, height - 0.75, top), [2 * span, 2.7, w + 0.35], yaw, C.dark);
    b.box(c.p(s, 0, height + 0.66, top), [2 * span, 0.45, w + 0.58], yaw, clay);
  }
  piece(c, s, b);
}

// Runner cues play once per approach. All the travel is clear of the playable
// surface by the time the rider reaches the arch, even on a charged start.
function beat(c, s, wake, height, r, span) {
  pylons(c, s, span, c.y(s), height, 3.2);
  const b = disc(c, s - 2, 0, c.y(s) + height, r);
  piece(c, s, b, {
    cue: {
      by: 'runner',
      zone: [...c.p(wake), 26, 22, 8, c.yaw(wake)],
      from: { move: [0, n2(-height + r + 0.25), 0] },
      ease: 'slide',
      seconds: 0.86,
      quake: 0.17,
      dust: 2,
    },
  });
}

// On the water stair a rim swings upright off the water as the board
// reaches each skin. The opening frames the next rail on both throws.
// Nothing solid is introduced into the landing or the arc of the jump.
function liftRim(c, s, y, skin, surface, extra = 0) {
  const rim = new Body('Answering rim'),
    pivot = c.p(s, 0, -7.8 - extra, y);
  const point = (k, r, d) => {
    const a = (k * Math.PI) / 12;
    return c.p(s + d, Math.cos(a) * (r + extra), Math.sin(a) * (r + extra), y);
  };
  const band = (k, r, d, outer, back, color) =>
    rim.quad(point(k, r, d), point(k + 1, r, d), point(k + 1, outer, back), point(k, outer, back), color);
  for (let k = 0; k < 24; k++) {
    band(k, 7, -0.55, 7.4, -0.75, C.bone);
    band(k, 7.4, -0.75, 8.5, -0.75, k % 3 ? belt : ochre);
    band(k, 8.5, -0.75, 8.8, -0.42, C.dark);
    band(k, 8.8, -0.42, 8.8, 0.5, clay);
    band(k, 8.8, 0.5, 7, 0.5, C.dark);
    band(k, 7, 0.5, 7, -0.55, ochre);
  }
  const h = pivot[1] + 20;
  piece(
    c,
    s,
    new Body('Hinge')
      .box(c.p(s, 0, -h / 2 - 7.8 - extra, y), [5, h, 2.6], c.yaw(s), C.deep)
      .box(pivot, [6, 1.35, 2.8], c.yaw(s), C.dark),
  );
  piece(c, s, rim, {
    doubleSided: true,
    cue: {
      by: 'runner',
      zone: [...c.p(skin, 0, 0, surface), 14, 2.6, 14, c.yaw(skin)],
      from: { turn: 88, axis: [Math.cos((c.yaw(s) * Math.PI) / 180), 0, -Math.sin((c.yaw(s) * Math.PI) / 180)], pivot },
      seconds: 0.55,
      ease: 'slide',
      dust: 0,
    },
  });
}

function orchestra(c) {
  // On the far side of the gallery. Frame the circles without placing any
  // scenery between the approach, the westbound camera arm, and the deck.
  for (const [s, lift, r] of [
    [966, 1, 7.1], [1008, 1, 7.1], [1053, 2, 10.4], [1114, 4, 10.6],
  ]) {
    piece(c, s, disc(c, s, -13.5, c.y(s) + lift, r, 90, true));
  }
  pylons(c, 1530, 13, -17, 11.7, 3.2, false);
  pylons(c, 1848, 11, -5, 14, 4.5, false);
  liftRim(c, 1905, 0, 1895, -7);
  // Leave room on the outside for the sweep into the target shot.
  liftRim(c, 1946, 3, 1938, -5, 3.5);
  pylons(c, 2019, 12, -6, 15, 4.5, false);
  pylons(c, 2144, 11, -6, 11, 4, false);
  pylons(c, 2303, 11, 11, 10, 3.8);
  pylons(c, 2420, 11, 11, 10, 3.8, false);
  beat(c, 2530, 2498, 13, 6.1, 11);
}

export function stage(c) {
  valley(c);
  morningVillage(c);
  riverStage(c);
  theatre(c);
  forest(c);
  climb(c);
  orchestra(c);
  for (const note of c.notes) {
    if (note.kind === 'deck') deck(c, note);
    if (note.kind === 'edge') band(c, note);
    if (note.kind === 'rail') rim(c, note);
    if (note.kind === 'drum') foot(c, note);
    if (note.kind === 'pop') pop(c, note);
  }
}
