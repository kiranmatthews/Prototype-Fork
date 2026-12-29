// All trim is outside the contact surfaces. The top plane, the face of a
// strike plate and the air over a counter are the only gameplay boundaries.
import { Body, at, C, lerp, range, yaw } from './track.mjs';
import { inProfile } from './route.mjs';

const read = (v, s) => (typeof v === 'function' ? v(s) : v);
const post = '#422843',
  tar = '#271936',
  brass = '#cd703a';
export const unlit = { castShadow: false };

export function brace(b, p, q, width, color, depth = width) {
  const [x, y, z] = p,
    [u, v, w] = q;
  const h = Math.hypot(u - x, w - z);
  b.box(
    [(x + u) / 2, (y + v) / 2, (z + w) / 2],
    [Math.hypot(h, v - y), width, depth],
    (Math.atan2(z - w, u - x) * 180) / Math.PI,
    color,
    { roll: (Math.atan2(v - y, h) * 180) / Math.PI },
  );
}
export function circle(b, p, r, color, width, n = 16) {
  const point = (i) => [p[0] + r * Math.cos((i * 2 * Math.PI) / n), p[1] + r * Math.sin((i * 2 * Math.PI) / n), p[2]];
  for (let i = 0; i < n; i++) brace(b, point(i), point(i + 1), width, color);
}
function pawl(b, x, y, z, w, side, color) {
  for (const e of [-1, 1]) brace(b, [x, y, z], [x - side * w, y + e * w * 0.76, z], w * 0.46, color, w * 0.15);
}

function counter(c, end, y, thick) {
  const [x, , z] = at(end - 5, y, 2.54);
  const b = new Body('Striped valance · under the counter');
  b.box([x, y - (4.55 + thick) / 2, z - 5.01], [9.9, 4.55 - thick, 0.12], 0, tar);
  b.box([x, y - thick / 2, z], [9.96, thick - 0.18, 0.11], 0, post);
  for (let i = 0; i < 13; i++) {
    const u = x + (i - 6) * 0.76;
    const color = i % 2 ? C.ivory : C.pink;
    b.box([u, y - 0.56, z + 0.08], [0.756, 0.74, 0.14], 0, color);
    b.box([u, y - 1.06, z + 0.11], [0.75, 0.31, 0.16], 0, color, { taper: 0.99 });
    b.box([u, y - 1.21, z + 0.11], [0.47, 0.2, 0.16], 0, color, { roll: 45 });
  }
  b.box([x, y - thick + 0.1, z + 0.1], [10, 0.2, 0.24], 0, C.gold);
  for (const e of [-1, 1]) {
    b.box([x + 3.9 * e, y - 1.84, z + 0.09], [1.42, 0.38, 0.14], 0, C.violet);
    for (const k of [-1, 0, 1])
      b.box([x + 3.9 * e + k * 0.49, y - 1.84, z + 0.22], [0.26, 0.26, 0.09], 0, C.gold, { roll: 45 });
  }
  // Point back from the open well. The same mint is used on its floor.
  for (let i = -2; i <= 2; i++) pawl(b, x + i * 0.92 - 0.26, y - 1.84, z + 0.14, 0.36, -1, C.foam);
  c.put(b.emit(unlit));
}

function piers(c) {
  for (const { a, b, y, w, u, thick, grp, road, bank } of c.decks) {
    c.group = grp;
    const profile = inProfile((a + b) / 2);
    const body = new Body(profile ? 'Pier legs and diamond fascia' : 'Boardwalk stilts');
    if (!road && thick > 2) {
      counter(c, b, y, thick);
      continue;
    }
    const full = profile && !road;
    const count = Math.ceil((b - a) / (profile ? 11 : 23));
    const cap = full && y >= -1;
    const top = (k) => read(y, k) - thick;
    for (let i = 0; i < count; i++) {
      const s = lerp(a, b, (i + 0.5) / count),
        h = top(s),
        d = read(w, s) / 2,
        mid = read(u, s);
      const leg = profile ? 0.76 : 1.12;
      // All piles stop at the underside of the lower floor.
      for (const e of [-1, 1]) {
        const v = mid + e * (d - leg - 0.12);
        const ht = h + (bank ? read(bank, s) * (v - mid) : 0);
        const q = at(s, (ht - 7.5) / 2, v);
        body.box(q, [leg, ht + 7.7, leg], yaw(s), post);
        body.box(at(s, ht - 0.57, v), [leg + 0.18, 0.45, leg + 0.18], yaw(s), brass);
        if (profile && ht > -5 && i % 2 === 0) body.box(at(s, -5.8, v), [1.05, 0.54, 1.05], yaw(s), C.pool);
        if (full && b - a >= 7 && ht > -4) {
          for (const dir of [-1, 1]) brace(body, at(s, ht - 2.8, v), at(s + dir * 2.43, ht, v), 0.35, tar);
        }
      }
      body.box(at(s, h - 0.12, mid), [d * 1.78, 0.53, leg * 1.3], yaw(s), tar, {
        roll: (Math.atan(read(bank || 0, s)) * 180) / Math.PI,
      });
    }
    if (cap) {
      const [x, , z] = at((a + b) / 2, y, w / 2 + 0.035);
      body.box([x, y - 0.68, z], [b - a, 0.83, 0.09], 0, post);
      body.box([x, y - 0.35, z + 0.08], [b - a, 0.135, 0.11], 0, C.gold);
      body.box([x, y - 1.19, z], [b - a, 0.24, 0.29], 0, tar);
      for (const v of range(a + 0.7, b - 0.7, 2.55)) {
        const [x0] = at(v, y);
        body.box([x0, y - 0.78, z + 0.08], [0.36, 0.36, 0.09], 0, brass, { roll: 45 });
        body.box([x0, y - 0.78, z + 0.14], [0.2, 0.2, 0.06], 0, C.ivory, { roll: 45 });
      }
    }
    if (body.parts.length) c.put(body.emit(unlit));
  }
}

function highStriker(c, { s, y, top, grp, nm, marks, open, offset }) {
  c.group = grp;
  const [x, , z] = at(s, top),
    center = x - 2.4;
  const b = new Body(nm + ' · high striker');
  // A continuous dark inset separates airborne fruit from the skyline.
  b.box([center, (top + y) / 2 + 2, z - 3.48], [6.1, top - y + 5.4, 0.55], 0, tar);
  b.box([center, (top + y) / 2 + 1.6, z - 3.18], [4.75, top - y + 5, 0.16], 0, '#452456');
  b.box([center, (top + y) / 2 + 1.5, z - 3], [0.48, top - y + 4.5, 0.2], 0, post);
  for (const e of [-1, 1]) {
    b.box([center + e * 3.05, (top + y) / 2 + 2, z - 3.3], [0.37, top - y + 5.7, 1], 0, C.pink);
    for (const k of range(y + 0.45, top + 4.3, 1.03))
      b.box([center + e * 3.05, k, z - 2.73], [0.2, 0.2, 0.11], 0, C.gold, { roll: 45 });
  }
  // Yellow ribs on the faces that take an input, at rebound height.
  for (const mark of marks) {
    const { e, h } = mark,
      [side] = at(mark.x, h);
    for (const j of [0, 0.26, 0.52])
      b.box([side + e * 0.22, h + j, z - 0.85], [0.56, 0.13, 3.42], 0, j === 0.26 ? C.ivory : C.gold);
    pawl(b, side - e * 1.63, h + 0.64, z - 2.66, 0.57, e, C.mint);
    b.box([center, h + 0.23, z - 2.84], [0.55, 0.55, 0.12], 0, C.orange, { roll: 45 });
  }
  for (const e of [-1, 1]) {
    const k = (e > 0 ? x + 0.28 : x - 5.3) - offset;
    const h = e > 0 ? y : y + open;
    b.box([k, h + 0.1, z - 0.85], [e > 0 ? 0.59 : 1.05, 0.19, 3.45], 0, C.gold);
  }
  circle(b, [center, top + 4, z - 3.1], 1.51, C.gold, 0.28);
  c.put(b.emit(unlit));
  // The dial only flies up to the bell once the rider is over the rim.
  const flag = new Body(nm + ' · ring out');
  flag.box([center, top + 3.99, z - 2.5], [1.6, 1.6, 0.25], 0, C.pink, { roll: 45 });
  flag.box([center, top + 3.99, z - 2.32], [1.04, 1.04, 0.18], 0, C.gold, { roll: 45 });
  flag.box([center, top + 3.99, z - 2.2], [0.62, 0.62, 0.12], 0, C.ivory, { roll: 45 });
  c.put(
    flag.emit({
      ...unlit,
      cue: {
        by: 'runner',
        zone: [...at(s + 1.1, top + 1), 3, 4, 7],
        seconds: 0.33,
        from: { move: [0, -(top - y + 3.55), 0] },
        ease: 'launch',
      },
    }),
  );
}

function springs(c) {
  for (const k of c.out.filter((q) => q.t === 'trampoline')) {
    c.group = k.grp;
    const [x, y, z] = k.p,
      w = k.s[0];
    const b = new Body(k.nm + ' · spring stripes');
    b.box([x, y - 0.48, z], [w, 0.6, 4.89], 0, tar);
    for (const edge of [-1, 1]) {
      b.box([x + edge * (w / 2 - 0.14), y - 0.25, z], [0.28, 0.45, 5], 0, C.gold);
      b.box([x + edge * (w / 2 - 0.56), (y - 7.82) / 2, z], [0.52, y + 6.42, 2.8], 0, tar);
    }
    for (const px of range(x - w / 2 + 1, x + w / 2 - 1, 1.7)) {
      for (const e of [-1, 1]) {
        b.box([px + e * 0.31, y - 0.42, z + 2.53], [0.83, 0.15, 0.08], 0, C.foam, { roll: -e * 35 });
        b.box([px + e * 0.31, y + 0.017, z], [0.88, 0.035, 0.24], e * 35, C.gold);
      }
    }
    c.put(b.emit(unlit));
  }
}

export function boardwalk(c) {
  piers(c);
  for (const tower of c.towers) highStriker(c, tower);
  springs(c);
}
