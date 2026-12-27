import { Body, C, rad } from './kit.mjs';

// Graphic marks are part of the grey box. They have no colliders. All
// hands, feet, wheels and grinds meet the unadorned level primitives.
export function arc(body, point, r, w, start, end, tone, slices = 32) {
  const pt = (a, radius) => point(Math.cos(a) * radius, Math.sin(a) * radius);
  for (let i = 0; i < slices; i++) {
    const a = rad(start + (end - start) * i / slices), b = rad(start + (end - start) * (i + 1) / slices);
    body.quad(pt(a, r), pt(b, r), pt(b, r - w), pt(a, r - w), tone);
  }
}

export function arrow(body, point, angle, scale = 1, colour = C.rim, double = false) {
  const c = Math.cos(rad(angle)), s = Math.sin(rad(angle));
  const at = (x, y) => point(scale * (c * x - s * y), scale * (s * x + c * y));
  for (const n of double ? [.5, -.5] : [0]) {
    for (const t of [-1, 1]) {
      body.quad(at(n + .7, 0), at(n - .1, 1.06 * t), at(n - .82, 1.06 * t), at(n - .04, 0), colour);
    }
  }
}

function shores(k) {
  // Thin ochre banks sit on their own rock. The underside of a mint
  // balcony stays clear wherever the normal arc runs beneath it.
  const pieces = k.parts.slice();
  const waterAt = (x, z) => {
    let y = -200;
    for (const w of pieces) if (w.t === 'pit' && Math.abs(x - w.p[0]) <= w.s[0] / 2 && Math.abs(z - w.p[2]) <= w.s[2] / 2) y = Math.max(y, w.p[1]);
    return y;
  };
  const batches = new Map();
  for (const c of pieces) {
    if (c.t !== 'platform' && c.t !== 'trampoline') continue;
    const [x, y, z] = c.p, [w, h, d] = c.s, bottom = y - (c.t === 'trampoline' ? h : h / 2), sea = waterAt(x, z);
    const net = c.t === 'trampoline', nest = c.color === C.nest;
    const side = z === -296 && x > 10 || z === -787 && x > 406;
    if (!batches.has(c.grp)) batches.set(c.grp, new Body('Banks · ' + c.grp));
    const ink = batches.get(c.grp);
    if (net) {
      // A single diamond ring and four short ties on every fixed spring.
      const at = (a, b) => [x + a, y + .012, z - b];
      const r = Math.min(w, d) * .21;
      arc(ink, at, r, .17, 0, 360, '#ffe57a', 4);
      arc(ink, at, .36 * r, .36 * r, 0, 360, '#fff3c5', 4);
      for (const a of [-1, 1]) for (const b of [-1, 1]) {
        const tie = (u, v) => [x + a * (w * .5 - u), y + .014, z + b * (d * .5 - v)];
        ink.quad(tie(.28, .78), tie(.78, .28), tie(1.07, .28), tie(.28, 1.07), '#b84424');
      }
      ink.box([x, bottom - .09, z], [w * .96, .22, d * .96], 0, C.dark);
      // A recessed horizontal spring hangs free. Keep the return below a
      // switchback, and both ways through a fork, completely unobstructed.
      if (sea > bottom - 14 && sea < bottom - 1.1 && c.grp !== 6 && c.grp !== 15) {
        for (const a of [-1, 1]) {
          const at = [x + (side ? 0 : a * w * .335), (sea + bottom) * .5 - .2, z + (side ? a * d * .335 : 0)];
          ink.box(at, [side ? w * .55 : .64, bottom - sea - .18, side ? .64 : d * .55], 0, C.ledge, { taper: 1.1 });
        }
      }
      continue;
    }
    if (nest) {
      ink.box([x, bottom + .02, z], [w - .4, .26, d - .4], 0, C.leaf);
      // high crown teeth have to be visible from both ways through the fork
      if (c.grp === 7) for (const t of [-1, 1]) {
        ink.box([x + t * (w * .5 - .45), bottom - .26, z], [.52, .6, d - .3], 0, C.dark);
      }
      continue;
    }
    const low = sea === -200 ? bottom - 5 : Math.min(bottom - .25, sea - .9);
    const thick = bottom - low;
    ink.box([x, bottom + .29, z], [w + .025, .18, d + .025], 0, C.stone);
    ink.box([x, bottom - .08, z], [w - .12, .27, d - .12], 0, C.clay);
    const cut = Math.min(2.7, thick * .57);
    ink.box([x, bottom - cut * .5 - .1, z], [w * .79, cut, d * .8], 0, C.stone, { taper: 1.19 });
    if (thick > cut + .1) ink.box([x, low + (thick - cut) * .5, z], [w * .84, thick - cut, d * .85], 0, C.clay, { taper: .87 });
  }
  for (const ink of batches.values()) k.emit(ink, { castShadow: false, doubleSided: true });
}

export function markings(k) {
  k.scene(61, 'Bank faces and spring marks');
  shores(k);
  k.scene(62, 'Route marks');
  const ink = new Body('Turn and launch');
  const ground = (x, y, z) => (u, v) => [x + u, y + .036, z - v];
  const bend = (x, y, z) => { for (const d of [0, 3]) arrow(ink, ground(x + d, y, z), 0, 1.4, C.clay, true); };
  bend(3.5, 6, -296);
  bend(398, 14, -787);
  for (const z of [-787, -790]) arrow(ink, ground(744, 64, z), 90, 1.38, C.clay, true);
  // Gold double chevrons on the high side of each split.
  for (const [x, y, z] of [[0, 4, -204.85], [744, 37, -926.7]]) {
    arrow(ink, ground(x - 2.35, y, z), 107, .93, C.clay, true);
    arrow(ink, ground(x + 2.35, y, z), 73, .93, C.clay);
    for (const u of [-2.35, 2.35]) {
      const pt = (a, b) => [x + u + a, y + .057, z - b];
      arrow(ink, pt, u < 0 ? 107 : 73, .71, u < 0 ? C.gold : C.rim, u < 0);
    }
  }
  // The blowhole always exits to the right. The off-route shelf is
  // marked in mint at the western notch, exactly at the water's mid-stroke.
  arrow(ink, (u, v) => [239.2 + u, 25.4 + v, -300.7], 160, .83, C.nest, true);
  arrow(ink, (u, v) => [253.5 + u, 35 + v, -300.7], 10, 1.14, C.rim, true);
  for (const [x, y, angle] of [[289.9, 36, -13], [285.4, 44.05, 46], [283.2, 38.8, 73]]) {
    arrow(ink, (u, v) => [x + u, y + v, -300.2], angle, .87, angle < 0 ? C.rim : C.gold, angle > 0);
  }
  for (const s of [-19, -16]) arrow(ink, ground(394, 20.8, -316 - s), 90, 1.3, C.clay, true);
  for (const d of [-1, 1]) {
    arrow(ink, ground(394 + d * 3, 10.2, -674), 90 - d * 24, 1.08, C.clay);
    for (const v of [190, 194, 198]) arrow(ink, ground(394 + d * 5, 20.8, -316 - v), 90, 1.28, C.orange);
  }
  k.emit(ink, { castShadow: false, doubleSided: true, depthBias: -1 });
}

// The default moving slab is blue metal. Give the level's movers and
// crumbles their own flat colours, preserving the exact six contact planes.
// The diamond is part of the top face, so it travels with the spring.
export function movingFaces(k) {
  for (const c of k.parts) if (!c.vertices && (c.t === 'mover' || c.t === 'crumble')) {
    const [w, h, d] = c.s.map(v => v / 2), outline = new Body(c.nm);
    const points = [[-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1], [-1, 0]];
    const ring = (x, y, z) => points.map(([u, v]) => [u * x, y, v * z]);
    const bind = (outer, inner, colour) => {
      for (let i = 0; i < 8; i++) {
        const j = (i + 1) % 8;
        outline.quad(outer[i], outer[j], inner[j], inner[i], colour);
      }
    };
    const top = ring(w, h, d), bottom = ring(w, -h, d);
    bind(bottom, top, c.bounce ? '#ca492d' : c.t === 'crumble' ? '#973450' : '#b96530');
    outline.quad(bottom[6], bottom[4], bottom[2], bottom[0], C.dark);
    let inner = ring(w - .19, h, d - .19);
    bind(top, inner, c.t === 'crumble' ? C.orange : C.rim);
    if (c.bounce) {
      const radius = Math.min(w, d) * .47;
      const rhombus = extent => points.map(([u, v]) => [extent * u / (Math.abs(u) + Math.abs(v)), h, extent * v / (Math.abs(u) + Math.abs(v))]);
      bind(inner, rhombus(radius), C.orange);
      inner = rhombus(radius - .2);
      bind(rhombus(radius), inner, '#ffe579');
    }
    for (let i = 0; i < 8; i++)outline.add([inner[i], inner[(i + 1) % 8], [0, h, 0]], [0, 1, 2], c.color);
    const [{ vertices, indices, colors, color }] = outline.emit({ origin: [0, 0, 0] });
    Object.assign(c, { vertices, indices, colors, color });
  }
}
