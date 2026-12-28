// Small pieces of the old park. The sign faces are the lettering already in
// this greybox. All the rest is colour-blocking with boxes and cylinders.
import { Body, n2, range, rad } from '../ripcord-river-greybox/kit.mjs';
import { P } from './course.mjs';

// Local metres, with +d down the ride, so queues, rails and shutters keep
// their registration with a turn even where the deck is on a slope.
export function frame(c, s, u = 0, y = c.y(s), yaw = c.yaw(s)) {
  const [x, , z] = c.p(s, u),
    a = rad(yaw),
    cos = Math.cos(a),
    sin = Math.sin(a);
  const p = (v = 0, h = 0, d = 0) => [x + v * cos - d * sin, y + h, z - v * sin - d * cos].map(n2);
  const box = (b, v, h, d, w, r, l, color, tilt) => b.box(p(v, h, d), [w, r, l], yaw, color, tilt);
  return { p, box, yaw };
}
export function dress(c, body, extra = {}) {
  c.put(body.emit({ scenerySolid: false, ...extra }));
}

// Reuse a sign once, so that each retained shape is still identifiable
// after the rework, independent of where it stood.
export function sign(c, word, s, u, y, { width, angle, ink = P.porcelain, bg = P.deep, trim = P.orange, feet } = {}) {
  const old = c.parts.find(q => q.nm === word + ' raised sign lettering');
  if (!old) throw Error('Missing greybox lettering: ' + word);
  const vertices = old.vertices;
  const extent = k => Math.max(...vertices.filter((_, i) => i % 3 === k).map(Math.abs));
  const scale = n2((width ?? extent(0) * 2) / (extent(0) * 2)),
    w = 2 * extent(0) * scale + 1.45,
    h = 2 * extent(1) * scale + 1.25;
  const f = frame(c, s, u, y, angle),
    b = new Body(word + ' · enamel board');
  f.box(b, 0, 0, 0.36, w + 0.38, h + 0.38, 0.64, trim);
  f.box(b, 0, 0, 0.17, w, h, 0.35, bg);
  for (const e of [-1, 1]) {
    if (feet != null) f.box(b, e * w * 0.415, (feet - y) / 2, 0.68, 0.58, y - feet, 0.58, P.rust);
    for (const d of [-1, 1]) f.box(b, e * (w / 2 - 0.28), d * (h / 2 - 0.28), -0.03, 0.17, 0.17, 0.1, P.foam);
  }
  dress(c, b);
  c.put({ ...old, p: f.p(), yaw: f.yaw, s: [scale, scale, 1], color: ink, scenerySolid: false, grp: c.group });
}
export function ribs(c, a, b, w, { step = 14, h = 9, roof = P.metal, posts = P.rust, tilt = 0 } = {}) {
  const body = new Body('Bent service frames');
  for (const s of range(a, b, step)) {
    const { box } = frame(c, s);
    for (const e of [-1, 1]) {
      box(body, (e * w) / 2, (h - 3) / 2, 0, 0.8, h + 3, 1, posts);
      box(body, e * (w / 2 - 1.15), h - 1.25, 0, 0.58, 4.2, 0.82, roof, { roll: e * 43 });
      box(body, (e * w) / 2, 0.7, 0, 1.6, 3, 1.6, P.concrete);
    }
    box(body, 0, h, 0, w + 2, 0.85, 1.5, roof, { roll: tilt });
    box(body, 0, h + 0.58, 0, w + 2.3, 0.3, 1.62, P.gold, { roll: tilt });
  }
  dress(c, body);
}
export function stilts(c, a, b, w, bottom, { step = 20, height = s => c.y(s), brace = true } = {}) {
  const body = new Body('Exposed slide supports');
  for (const s of range(a, b, step)) {
    const y = height(s),
      low = typeof bottom === 'number' ? bottom : bottom(s),
      h = y - low;
    if (h < 3) continue;
    const { box } = frame(c, s, 0, y);
    for (const e of [-1, 1]) {
      box(body, (e * w) / 2, -h / 2 - 1, 0, 0.77, h - 1, 1.2, P.metal);
      box(body, (e * w) / 2, -h, 0, 2.5, 2, 2.5, P.concrete);
      if (brace)
        box(body, e * w * 0.29, -4, 0, 0.42, Math.hypot(w * 0.5, 5), 0.5, P.rust, {
          roll: (e * Math.atan2(w * 0.5, 5) * 180) / Math.PI,
        });
    }
    box(body, 0, -2, 0, w + 2.8, 1, 1.2, P.deep);
  }
  dress(c, body);
}
export function gatehouse(c, s, u, y, shade) {
  const b = new Body('Shuttered ticket booth'),
    { box } = frame(c, s, u, y);
  box(b, 0, 2, 0, 9.8, 6, 7.6, P.concrete);
  box(b, 0, 4.75, 0, 11, 0.75, 8.5, shade);
  box(b, 0, 5.2, 0, 11.5, 0.28, 8.8, P.porcelain);
  box(b, 0, 2, -3.9, 8, 3.75, 0.35, P.deep);
  for (let i = 0; i < 8; i++) box(b, 0, i * 0.44 + 0.35, -4.11, 7.8, 0.34, 0.17, P.blue);
  for (const e of [-1, 1]) {
    box(b, e * 2, 2.1, -4.28, 0.44, 5, 0.16, P.rust, { roll: e * -35 });
    box(b, e * 4, 2.3, 0, 0.4, 5, 8.3, P.orange);
  }
  dress(c, b);
}
export function flood(c, nm, s, y, w, len, u = 0) {
  const f = frame(c, s, u, y);
  c.thing('pit', nm, s, u, y, { s: [w, 1, len], yaw: f.yaw, invisible: true });
  const b = new Body(nm + ' · stagnant water');
  f.box(b, 0, -0.29, 0, w, 0.62, len, P.water);
  for (const e of [-1, 1]) {
    f.box(b, e * (w / 2 - 0.45), 0.04, 0, 0.7, 0.065, len - 0.2, P.blue);
    for (let j = 0; j < 5; j++)
      f.box(
        b,
        e * (w / 2 - 1.3 - j * 0.71),
        0.044,
        ((j % 3) - 1) * len * 0.22,
        0.24,
        0.06,
        len * (j % 2 ? 0.12 : 0.24),
        P.tile
      );
  }
  dress(c, b, { castShadow: false });
}
// A metal pedestrian bridge on one remaining hinge. Its leading corner
// and its painted rim land together, then it is a single collision surface.
export function hinge(c, nm, a, b, w, y, trigger, { fold = 68, time = 0.62, color = P.gold, axis = 'width' } = {}) {
  const mid = (a + b) / 2,
    { p, box } = frame(c, mid, 0, y),
    body = new Body(nm);
  box(body, 0, -0.93, 0, w, 1.7, b - a, P.rust);
  box(body, 0, -0.085, 0, w, 0.17, b - a, color);
  for (const e of [-1, 1]) box(body, e * (w / 2 - 0.3), -0.9, 0, 0.6, 1.8, b - a, P.porcelain);
  const [x, , z] = p(),
    unit = axis === 'width' ? p(1) : p(0, 0, 1);
  const cue = {
    ...c.cue(trigger),
    from: {
      turn: fold,
      axis: [n2(unit[0] - x), 0, n2(unit[2] - z)],
      pivot: axis === 'width' ? p(0, 0, (b - a) / 2) : p(w / 2),
    },
    seconds: time,
    ease: 'slide',
    dust: 2,
  };
  c.put(body.emit({ solid: true, edges: true, cue }));
}

// A pair of racing lines runs right round the inside of a vert. The
// short perpendicular bars mark the last few metres of the climb.
export function lining(c) {
  for (const { start, y, near, far, flat, end, width, grp } of c.poolStations) {
    const b = new Body('Waterline tiles · ' + start),
      edge = width / 2 - 0.48;
    const floor = start + near;
    for (const e of [-1, 1]) {
      const u = e * edge;
      const strip = (l, r, col) => {
        b.quad(l(u - 0.23), r(u - 0.23), r(u + 0.23), l(u + 0.23), col);
      };
      strip(
        v => c.p(floor, v, 0.065, y),
        v => c.p(floor + flat, v, 0.065, y),
        P.porcelain
      );
      for (const [s, r, dir] of [
        [floor, near, -1],
        [end - far, far, 1],
      ]) {
        if (!r) continue;
        const point = (a, v) => c.p(s + dir * (r - 0.08) * Math.sin(a), v, 0, y + r - (r - 0.08) * Math.cos(a));
        const arc = range(0, Math.PI / 2, 0.087);
        for (let i = 0; i < arc.length - 1; i++) {
          const a = arc[i],
            z = arc[i + 1];
          const accent = i % 3 === 0 && dir === 1;
          strip(
            v => point(a, v),
            v => point(z, v),
            accent ? P.deep : P.porcelain
          );
          if (accent && i > 4) {
            const w = u - e * (i === 15 ? 1.77 : 1.04),
              m = a + 0.4 / r;
            b.quad(point(a, w), point(a, u), point(m, u), point(m, w), i === 15 ? P.red : P.deep);
          }
        }
      }
    }
    dress(c, b, { doubleSided: true, castShadow: false, grp });
  }
}
