// Hand-built grey box. The boards and stones in each mechanism share the
// same pivot and cue. Hanging pieces have no hidden collision.
import { Body, n2, rad, range } from '../ripcord-river-greybox/kit.mjs';

export const ink = '#302740',
  plum = '#583346',
  bark = '#804337',
  cedar = '#ae5b39',
  clay = '#d36c39',
  flax = '#f3ba62',
  jade = '#267d75',
  enamel = '#123e52',
  sun = '#ffbf32',
  cream = '#ffe3a2',
  mint = '#6fc29b',
  shade = '#346b67';

export function trigger(c, s, { u = 0, y = c.y(s), w = 38, h = 40, len = 5 } = {}) {
  return { by: 'runner', zone: [...c.p(s, u, 0, y), w, h, len, c.yaw(s)] };
}

export function piece(c, s, body, extra = {}) {
  body.group = c.groupAt(s);
  c.put(body.emit(extra));
}

// At a given place along the course. Values along the path before the origin
// are negative. A cut across a curve stays straight, like a real beam.
export function frame(c, s, u = 0, y = c.y(s), yaw = c.yaw(s)) {
  const [x, , z] = c.p(s, u),
    a = rad(yaw),
    cs = Math.cos(a),
    sn = Math.sin(a);
  const at = (v = 0, h = 0, d = 0) => [x + v * cs - d * sn, y + h, z - v * sn - d * cs].map(n2);
  const box = (b, v, h, d, w, high, deep, col, details) => b.box(at(v, h, d), [w, high, deep], yaw, col, details);
  return { at, box, yaw };
}

// A round striking face, in the plane of an arch or a cliff wall. Its
// mounting is flush with the face. Return the axis for a working wheel.
export function roundel(b, f, v, y, d, r, rings, n = 16) {
  const center = f.at(v, y, d);
  const t = new Body('Disc');
  let h = 0;
  for (const [size, depth, color] of rings) {
    t.drum([center[0], center[1] + h, center[2]], r * size, r * size, depth, n, color);
    h += depth;
  }
  t.turn(90, [1, 0, 0], center).turn(f.yaw, [0, 1, 0], center);
  b.parts.push(...t.parts);
  return [Math.sin(rad(f.yaw)), 0, Math.cos(rad(f.yaw))].map(n2);
}

// A run of alternating triangular braces. Beam endpoints, including height,
// are taken from the real spans so the braces still meet on a grade or bend.
export function beam(b, a, z, width, thick, color) {
  const dx = z[0] - a[0],
    dy = z[1] - a[1],
    dz = z[2] - a[2],
    length = Math.hypot(dx, dz);
  if (length < 0.001 && Math.abs(dy) < 0.001) return;
  const angle = (Math.atan2(dx, dz) * 180) / Math.PI;
  b.box(
    a.map((x, i) => (x + z[i]) / 2),
    [width, thick, Math.hypot(length, dy)],
    angle,
    color,
    { tilt: (-Math.atan2(dy, length) * 180) / Math.PI },
  );
}

export function bridge(c, name, start, end, width, top, { offset = () => 0, skirt = 1.45, step = 5.5 } = {}) {
  const b = new Body(name);
  const stops = range(start, end, step);
  for (const e of [-1, 1]) {
    const P = (s, drop) => c.p(s, offset(s) + e * (width(s) / 2 - 0.22), -drop, top(s));
    for (let i = 1; i < stops.length; i++) {
      const a = stops[i - 1],
        z = stops[i];
      beam(b, P(a, skirt), P(z, skirt), 0.76, 0.47, plum);
      beam(b, P(a, skirt + 2.1), P(z, skirt + 2.1), 0.56, 0.42, bark);
      beam(b, P(a, skirt + (i % 2) * 2.1), P(z, skirt + ((i + 1) % 2) * 2.1), 0.47, 0.39, cedar);
      b.box(P(a, skirt + 1), [0.8, 2.85, 0.73], c.yaw(a), bark);
      b.box(P(a, skirt + 0.2), [0.93, 0.36, 0.82], c.yaw(a), flax);
    }
  }
  piece(c, start, b, { castShadow: false });
}
