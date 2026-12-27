import { Body, C } from './kit.mjs';

// A pale lagoon really supports swimming and paddleboarding. The deep blue
// river underneath the falls is still a pit. Every pool has a sloping exit.
export function crossings(k) {
  const { add, emit, p, size, wall } = k;
  function beach(nm, a, b, low, top, w, u = 0, east = false) {
    add('ramp', nm, (a + b) / 2, low, u, {
      w, rise: top - low, len: b - a, yaw: east ? -90 : 0, tex: 'solid', color: C.ground,
    });
  }
  function pool(nm, a, b, y, width, u = 0, east = false) {
    const x = width / 2;
    const pt = (s, d) => p(s, y, d + u);
    const surface = new Body(nm);
    surface.quad(pt(a, -x), pt(a, x), pt(b, x), pt(b, -x), '#40dccc');
    emit(surface, {
      materialStyle: 'water', swimDepth: 5, solid: false, doubleSided: true,
      castShadow: false, opacity: .79
    });
    const bed = new Body(nm + ' · sandy floor');
    bed.box(p((a + b) / 2, y - 4.45, u), size(width, 1, b - a), 0, '#369f9d');
    emit(bed, { solid: true, castShadow: false });
    if (east) {
      // The profile camera can see under a single water plane. Close the
      // near face of the pool without concealing a swimmer's silhouette.
      const face = new Body(nm + ' · waterline');
      const edge = (s, drop) => p(s, y - drop, x + u);
      face.quad(edge(a, 0), edge(a, 4.45), edge(b, 4.45), edge(b, 0), '#37bfbb');
      emit(face, { solid: false, castShadow: false, doubleSided: true, opacity: .53 });
    }
    const wash = new Body(nm + ' · ripples');
    for (const side of [-1, 1]) {
      const l = u + side * (x - .8);
      if (!east) wall(nm + ' · bank', a, b, y - 5, y + 1.35, l + side * 2, 3.2, C.clay);
      for (let i = 0; a + 2 + i * 3.4 < b; i++) {
        const r = a + i * 3.4;
        const d = l - side * (i % 3) * .32;
        const v = (s, w) => p(r + s, y + .065, d + side * w);
        wash.quad(v(.1, 0), v(2.75, -.24), v(2.24, -.38), v(.32, -.22), '#a9fff4');
      }
    }
    emit(wash, { castShadow: false, doubleSided: true });
  }
  // A sandbar with an irregular, broad top. One mesh owns the contact and
  // the shoulders from the dry cap down to the bottom of the river.
  function bar(nm, a, b, y, u, w, bed, tone = C.ground) {
    const body = new Body(nm), mid = (a + b) / 2, len = b - a;
    const points = [[0, -.28], [0, .32], [.19, .5], [.8, .46], [1, .25], [1, -.33], [.76, -.5], [.2, -.47]];
    const pt = (i, h, scale = 1) => {
      const [s, d] = points[i % points.length];
      return p(mid + (s - .5) * len * scale, h, u + d * w * scale);
    };
    for (let i = 0; i < points.length; i++) {
      body.add([p(mid, y, u), pt(i, y), pt(i + 1, y)], [0, 1, 2], tone);
    }
    for (const [top, bottom, a0, a1, c] of [[y, y - .38, 1, 1, C.stone],
    [y - .38, y - .95, 1, .91, C.clay], [y - .95, bed, .91, .86, C.ledge]]) {
      for (let i = 0; i < points.length; i++) body.quad(pt(i + 1, top, a0), pt(i, top, a0),
        pt(i, bottom, a1), pt(i + 1, bottom, a1), c);
    }
    emit(body, { solid: true, doubleSided: true, edges: true, grindTopTriangles: points.length });
  }
  function ferry(nm, s, y, u, w, length, axis, amp, speed, phase = 0) {
    return add('mover', nm, s, y, u, {
      s: size(w, .56, length), axis, amp, speed, phase,
      tex: 'solid', color: C.gold
    });
  }
  // A column is a single solid mover. Its painted vertical stream travels
  // with the top of the spray, including at the extremes of its stroke.
  function spout(nm, s, low, high, u, w, length, period, phase = 0) {
    const height = high - low + 12, amp = (high - low) / 2;
    const m = add('mover', nm, s, low + amp, u, {
      s: size(w, height, length), axis: 'y', amp,
      speed: 2 * Math.PI / period, phase, tex: 'solid'
    });
    const [dx, , dz] = m.s, h = height / 2;
    const body = new Body(nm);
    body.box([0, h - .32, 0], [dx, .64, dz], 0, C.foam);
    body.box([0, h - .86, 0], [dx * .94, .44, dz * .94], 0, '#5fc8cf');
    for (let i = 0; i < 7; i++) {
      body.box([(i - 3) * dx / 7.5, -.54, 0], [dx / 7.5, height - 1.08, dz * (.84 + i % 3 * .055)], 0,
        ['#2b899c', '#84d9d4', '#459faf', '#5dc6c8'][i % 4]);
    }
    const [{ vertices, indices, color, colors }] = body.emit({ origin: [0, 0, 0] });
    Object.assign(m, { vertices, indices, color, colors });
    return m;
  }
  return { pool, bar, beach, ferry, spout };
}
