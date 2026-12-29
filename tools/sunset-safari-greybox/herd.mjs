import { Body, C, shade } from './kit.mjs';

export function limb(body, a, b, r, tip, color, sides = 7) {
  const d = b.map((v, i) => v - a[i]), h = Math.hypot(...d);
  if (h < .01) return;
  const axis = [d[2], 0, -d[0]], m = Math.hypot(...axis);
  const q = new Body('').drum(a, r, tip, h, sides, color);
  if (m > .001) q.turn(Math.acos(d[1] / h) * 180 / Math.PI, axis, a);
  else if (d[1] < 0) q.turn(180, [1, 0, 0], a);
  body.parts.push(...q.parts);
}
export function chain(body, pts, color) {
  for (let j = 1; j < pts.length; j++) {
    const a = pts[j - 1], b = pts[j];
    limb(body, a.slice(0, 3), b.slice(0, 3), a[3], b[3], color, 8);
  }
}

// Cut across the silhouette of the animal in chamfered sections.
function flank(body, ring, color) {
  let prev;
  for (const [x, y, top, z, w] of ring) {
    const next = [[x, y, z - w * .7], [x, y, z + w * .7], [x, y + 2.9, z + w],
      [x, top - 3.5, z + w], [x, top, z + w * .74], [x, top, z - w * .74],
      [x, top - 3.5, z - w], [x, y + 2.9, z - w]];
    if (prev) {
      for (let j = 0; j < 8; j++) {
        const v = (j + 1) % 8;
        body.quad(prev[j], next[j], next[v], prev[v],
          shade(color, [-.34, -.16, 0, .1, .16, .1, 0, -.16][j]));
      }
    } else for (let j = 2; j < 8; j++) body.add([next[0], next[j], next[j - 1]], [0, 1, 2], color);
    prev = next;
  }
  for (let j = 2; j < 8; j++) body.add([prev[0], prev[j - 1], prev[j]], [0, 1, 2], color);
}

const basalt = '#68465c', plum = '#875469', sand = '#ed9762';

function elephant(k) {
  const { scene, p, emit } = k;
  scene(22, 'Sunback · the ford');
  const cut = new Body('Sunback · four arches');
  flank(cut, [[-25, 20.3, 35.5, -105, 10], [-17, 19.65, 38.6, -107, 15.3],
    [-7, 23.85, 39.7, -108, 16.05], [5, 24.2, 39.65, -107.3, 16.75],
    [14, 22, 38.1, -107.5, 16.25], [26, 17.3, 39.5, -107, 13], [33, 25, 38.9, -106, 8.2]], plum);
  for (const d of [-1, 1]) for (const e of [-1, 1]) {
    // Plant the near foot outside the bank. Bring the knee back under
    // the same shoulder above the turn.
    const step = d > 0 && e > 0 ? 8 : 0;
    const z = e > 0 ? -93.8 : -123.2, x = (e > 0 ? 1.9 : -.9) + d * 16.3 + step;
    const knee = d * .68 + step * .54;
    cut.drum([x, -9, z], 9.05, 6, 16, 8, basalt);
    cut.drum([x, 7, z], 6, 5.5, 3, 8, sand);
    cut.drum([x, 10, z], 5.67, 7.1, 11.5, 8, plum, { dx: -knee, dz: -e * 1.8 });
    cut.drum([x - knee, 21.5, z - e * 1.8], 7.3, 9, 9.5, 8, basalt, { dx: -d - step * .46, dz: -e * 2.5 });
    for (let i = -1; i <= 1; i++)
      cut.box([x - d * 5.85, 3.72, z + 2.45 * i], [2.35, 2.5, 2.1], 0, C.rim, { taper: .7 });
    if (d === -e) cut.box([e > 0 ? -1.75 : 2.75, 23.35, e > 0 ? -93.25 : -122.55],
      [10.65, 6, 7.72], 0, basalt, { taper: 1.32 });
  }
  emit(cut, { doubleSided: true });
  const head = new Body('Sunback · face');
  flank(head, [[-40.7, 25.4, 35, -102, 7.9], [-35.65, 20, 38.1, -102.1, 12.4],
    [-25.2, 18.65, 40.45, -103, 13.15], [-15.6, 22.35, 39.1, -105, 12.95]], basalt);
  for (const d of [-1, 1]) {
    const z = -102.4 + 12.6 * d;
    head.box([-31.5, 30, z], [5.3, 5.3, 1.1], 0, sand, { roll: 45 });
    head.box([-31.55, 30, z + .6 * d], [3.95, 3.95, .8], 0, C.rim, { roll: 45 });
    head.box([-32.25, 29.83, z + 1.08 * d], [2.12, 2.12, .6], 0, C.deep, { roll: 45 });
    head.box([-31.2, 34.7, z + .14 * d], [8.2, 1.3, 1.2], 0, plum, { roll: -12 });
    // The ridge on top of each tusk carries a grind on the return.
    chain(head, [[-34.8, 23.65, z, 2.5], [-41, 20, z + d * 1.3, 2.04], [-50, 19, z + d * 2.35, 1.58],
      [-58, 22.25, z + d * 2.05, 1.1], [-64.1, 29.8, z + d * .85, .05]], '#ffe5ae');
  }
  // The trunk curls back up into the diving lip.
  chain(head, [[-35.3, 29, -101.7, 7.5], [-42, 26.35, -101.4, 6.95], [-48, 18, -101.15, 6.05],
    [-51.9, 10, -102.5, 5.2], [-57.35, 9.65, -104, 4.45], [-59.45, 16.1, -105, 3.74],
    [-59.45, 26.9, -105.5, 3.75], [-58.45, 31.3, -105.45, 3.3]], plum);
  flank(head, [[-60.25, 23.6, 31.04, -105.4, 4.55], [-50, 26.2, 33.7, -101.4, 4.8],
    [-41, 26, 39.4, -101.35, 5.25], [-36, 25.7, 37.65, -102, 6.7]], plum);
  emit(head, { doubleSided: true });
  const ears = new Body('Sunback · ear fans');
  for (const d of [1, -1]) {
    const z = -106.5 + 16.5 * d;
    const rim = [[-22, 23], [-20, 41], [-14, 52.3], [-5, 54.85], [5.25, 52.4],
      [12.5, 43.15], [9.2, 28.6], [2.5, 19.2], [-8.4, 17.25]];
    const pt = ([x, y], f = 1, lift = 0) => [-5 + f * (x + 5), 34 + f * (y - 34) - (d < 0 ? 6 : 0),
      z + d * ((y - 27) * .095 + lift)];
    for (let j = 0; j < rim.length; j++) {
      const a = rim[j], b = rim[(j + 1) % rim.length];
      ears.quad(pt(a), pt(b), pt(b, .82, .55), pt(a, .82, .55), sand);
      ears.add([pt(a, .82, .55), pt(b, .82, .55), pt([-8, 33], 1, 2.6)], [0, 1, 2], j % 2 ? C.clay : '#aa5655');
      ears.quad(pt(a), pt(b), pt(b, .93, -2.8), pt(a, .93, -2.8), basalt);
    }
  }
  // Each fold carries one landing. Supports sit beside the saddle to
  // leave a clear return to the spring after a missed jump.
  for (const [s, h, u] of [[2236.6, 55.7, -6.15], [2244.75, 56.95, -10.75], [2253.7, 58.4, -12.15], [2261.9, 59.25, -8.85]])
    limb(ears, p(s, h - 1.55, u), p(s, h - 7.45, -18.3), 1.65, 1.16, C.ledge);
  chain(ears, [[30, 33.6, -106, 4], [40.6, 36.8, -106.5, 3], [55, 39.7, -105.5, 2.35],
    [65, 38.8, -95.4, 2.25], [76, 40.05, -96.45, 2.05]], plum);
  emit(ears, { doubleSided: true });
}

// The fork in the bank is cut all the way through. Put the lower
// shoulder in the slot and leave a generous clearance above both lanes.
function giraffes(k) {
  const { p, yaw, emit } = k;
  const ochre = '#d48638', sun = '#ffbd64', mane = '#703a49';
  for (const [s, u, h, d] of [[676.7, .45, 46.5, -1], [701.8, -19.6, 48.5, 1]]) {
    const a = new Body('Giraffe gate · neck'), b = new Body('Giraffe gate · head');
    const pt = (x, y, z = 0) => p(s + z, y, u + x * d);
    const offset = y => Math.max(0, (y - 34) / (h - 34)) * 5;
    a.drum(pt(0, 5), 4.8, 3.25, 14, 8, ochre);
    a.drum(pt(0, 19), 3.25, 2.15, 5.2, 8, sun);
    a.drum(pt(0, 24.2), 2.15, 1.6, 9.8, 8, ochre);
    limb(a, pt(0, 34), pt(5, h), 1.7, 1.35, sun);
    emit(a, { solid: true, edges: false });
    for (let y = 25; y < h - 1; y += 4.4) {
      b.box(pt(offset(y), y, -1.56), [2.15, 2.35, .72], yaw(s), C.clay, { roll: 24 * d, taper: .7 });
      b.box(pt(offset(y) - 1.6, y + .6, 0), [1.15, 4.65, 1.4], yaw(s), mane, { roll: (y > 32 ? -18 : -5) * d });
    }
    b.box(pt(5.25, h), [5.5, 5.45, 4.8], yaw(s), sun, { roll: -10 * d, taper: .87 });
    b.box(pt(8.25, h - 1.2), [6.75, 3.65, 4], yaw(s), ochre, { roll: -13 * d });
    b.box(pt(10.7, h - 1.9), [3.25, 2.85, 4.15], yaw(s), mane, { roll: -12 * d });
    for (const t of [-1, 1]) {
      limb(b, pt(4, h + 1, t), pt(3.1, h + 4.3, t * 1.3), .47, .35, mane);
      b.drum(pt(3.1, h + 4.1, t * 1.3), .72, .58, 1, 6, mane);
      b.box(pt(5.8, h + .35, 2.37 * t), [1.8, 1.85, .7], yaw(s), C.rim, { roll: 45 });
      b.box(pt(6, h + .27, 2.77 * t), [1, 1, .35], yaw(s), C.deep, { roll: 45 });
      b.box(pt(3.6, h + 1.85, t * 2.85), [3.4, 1.5, 2], yaw(s) + d * t * 27, ochre, { roll: -18 * d, taper: .6 });
    }
    emit(b, { doubleSided: true });
  }
}

export function herd(k) {
  elephant(k);
  giraffes(k);
}
