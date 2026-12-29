// Coordinates are [distance along the route, feet height, metres right].
// Crossings use the same XZ at different heights.
import { Body, Plan, slim, shade, rad, lerp, hash } from '../ripcord-river-greybox/kit.mjs';
export { Body, shade, rad, hash, lerp };

// Degrees clockwise from -Z. Ease into each bend except on the two
// wheel rims, where the camera follows an exact circle.
export const turns = [
  [26, -26], [41, 57], [24, -31], [29, -9], [30, 9],
  [76, -62], [11, -4], [18, 0], [7, 4], [19, -10],
  [94, 129], [60, -57], [25, 12], [36, -24], [29, 12],
  [110, 91], [78, -49], [69, 48], [39, -55], [48, 110, true],
  [26, 0], [48, -110, true], [28, 55], [55, -21], [95, 68],
  [58, -15], [62, 47], [47, 33], [61, -70], [41, 48],
  [96, 85], [90, -85], [61, 10], [92, 80], [23, -11],
  [17, 11], [224, 360], [60, 26], [47, -51], [51, 25],
  [42, 11], [42, -11], [30, -13], [26, 13], [24, 28], [28, -28],
];
export function bearing() {
  const plan = new Plan();
  for (const [len, turn, circular] of turns) {
    if (!circular) plan.go(len, turn);
    else for (let j = 0; j < len * 2; j++) plan.go(.5, turn / (len * 2));
  }
  return plan;
}

export const C = {
  ground: '#f2cb8e', stone: '#d98c59', rim: '#ffe1a3', dark: '#583d51', clay: '#a45546',
  leaf: '#528976', nest: '#86dcc1', gold: '#ffbf38', orange: '#ff782f', red: '#dc4142',
  water: '#237f96', foam: '#91ebe5', falls: '#459faf', ledge: '#815060', deep: '#3c324c',
};
const grid = .96;
const round = n => Math.round(n * 1000) / 1000;

export function layout() {
  const plan = bearing();
  const components = [], groups = [];
  let group, section, number = 0;
  const yaw = s => (-plan.at(s).h % 360 + 540) % 360 - 180;
  const p = (s, y, u = 0) => {
    const [x, z] = plan.world(s, u);
    return [x, y, z];
  };
  function scene(id, name) {
    section = name;
    group = id;
    groups.push({ id, nm: String(id).padStart(2, '0') + ' · ' + name, editorOnly: true });
  }
  const wire = (id, nm) => { groups.push({ id, nm }); return id; };
  function put(part) {
    const c = { grp: group, ...part };
    components.push(c);
    return c;
  }
  function add(t, nm, s, y, u = 0, extra) { return put({ t, nm, p: p(s, y, u), ...extra }); }

  // Skirts and tops use separate vertices so smoothing the bank cannot
  // pitch a board down over its edge.
  function normals({ vertices: v, indices: ix }) {
    const n = v.map(() => 0);
    for (let j = 0; j < ix.length; j += 3) {
      const a = ix[j] * 3, b = ix[j + 1] * 3, c = ix[j + 2] * 3;
      const x = v[b] - v[a], y = v[b + 1] - v[a + 1], z = v[b + 2] - v[a + 2];
      const i = v[c] - v[a], l = v[c + 1] - v[a + 1], m = v[c + 2] - v[a + 2];
      for (const k of [a, b, c]) {
        n[k] += y * m - z * l; n[k + 1] += z * i - x * m; n[k + 2] += x * l - y * i;
      }
    }
    for (let k = 0; k < n.length; k += 3) {
      const length = Math.hypot(n[k], n[k + 1], n[k + 2]) || 1;
      for (let j = 0; j < 3; j++) n[k + j] /= length;
    }
    return n;
  }
  function emit(body, props) {
    for (const part of body.emit(props)) {
      if (part.smoothCollision) part.normals = normals(part);
      put(slim(part));
    }
  }
  function spring(nm, s, y, u, w, len, bounce, movement) {
    return add(movement ? 'mover' : 'trampoline', nm, s, y, u, {
      s: [w, .36, len], yaw: yaw(s), color: C.orange, tex: 'solid', bounce, amp: 1.25, ...movement,
    });
  }
  function crumble(nm, s, y, u = 0, w = 5, len = 5, shake = .85) {
    return add('crumble', nm, s, y, u, { s: [w, .8, len], yaw: yaw(s), shake, speed: 36, color: C.red, tex: 'solid' });
  }
  function box(nm, s, y, u = 0, kind = 'wood', extra) { return add('crate', nm, s, y, u, { kind, ...extra }); }
  function stack(nm, s, y, u = 0, height = 2, kind = 'wood', extra) {
    for (let i = 0; i < height; i++) box(nm, s, y + i * grid, u, i === height - 1 ? kind : 'wood', extra);
  }
  function row(nm, s, y, u = 0, n = 3, extra) {
    for (let i = 0; i < n; i++) box(nm, s + (i - (n - 1) * .5) * grid, y, u, 'wood', extra);
  }
  function cache(nm, s, y, u = 0, extra) {
    row(nm, s, y, u, 2, extra); box(nm, s, y + grid, u, 'wood', extra);
  }
  function fruit(s, y, u = 0, nm = 'Trail') { return add('wumpa', nm, s, y, u); }
  function trail(...points) { for (const point of points) fruit(...point); }
  function cp(s, y, u = 0, extra) { return add('checkpoint', 'Checkpoint ' + ++number + ' · ' + section, s, y, u, extra); }
  function foe(nm, foe, s, y, u, range, speed, options) { return add('enemy', nm, s, y, u, { foe, range, speed, ...options }); }

  // [station, centre height, left, right, bank (dy/dx)]. Interpolate
  // across the bend. Weld the top to avoid interior grinds at seams.
  function ribbon(nm, rows, opts = {}) {
    const { color = C.ground, side = C.stone, depth = 3.8, base, ds = 3,
      edges = true, line, openFront = false, ...extra } = opts;
    const body = new Body(nm), v = [], i = [], skirt = [], faces = [];
    const sections = [];
    for (let j = 1; j < rows.length; j++) {
      const a = rows[j - 1], b = rows[j];
      if (b[0] <= a[0] || b[3] <= b[2] || a[3] <= a[2]) throw Error(nm);
      const n = Math.max(1, Math.ceil((b[0] - a[0]) / ds));
      for (let l = 0; l < n; l++) sections.push([0, 1, 2, 3, 4].map(k => lerp(a[k] ?? 0, b[k] ?? 0, l / n)));
    }
    sections.push(rows.at(-1));
    for (const [s, h, l, r, bank = 0] of sections) {
      const k = v.length;
      for (const u of [l, r]) {
        const y = h + (u - (l + r) / 2) * bank;
        const point = p(s, y, u);
        v.push(point);
        skirt.push(point, p(s, base ?? y - depth, u));
      }
      if (k) {
        i.push(k - 2, k - 1, k + 1, k - 2, k + 1, k);
        const t = 2 * k;
        faces.push(t, t + 1, t - 3, t, t - 3, t - 4,
                   t - 2, t - 1, t + 3, t - 2, t + 3, t + 2);
      }
    }
    const e = skirt.length - 4;
    if (!openFront) faces.push(0, 1, 3, 0, 3, 2);
    faces.push(e + 2, e + 3, e + 1, e + 2, e + 1, e);
    body.add(v, i, color).add(skirt, faces, side);
    emit(body, { solid: true, edges, grindTopTriangles: i.length / 3, smoothCollision: true, ...extra });
    if (line) {
      const paint = new Body(nm + ' · lip');
      for (const d of [0, 1]) {
        const mark = (j, t) => v[j + d].map((x, k) => lerp(x, v[j + 1 - d][k], t) + (k === 1 ? .025 : 0));
        for (let j = 2; j < v.length; j += 2)
          paint.quad(mark(j - 2, 0), mark(j - 2, .04), mark(j, .04), mark(j, 0), line);
      }
      emit(paint, { castShadow: false, doubleSided: true, depthBias: -1 });
    }
  }
  // Four points per cross-section keep the flat and the rising bank on
  // one surface. Only the outer edges should ever catch a grind.
  function bank(nm, rows, bottom, capEnds = false) {
    const body = new Body(nm), top = rows.flat(), triangles = [];
    for (let i = 4; i < top.length; i += 4) {
      for (let j = i; j < i + 3; j++) triangles.push(j-4, j-3, j+1, j-4, j+1, j);
    }
    body.add(top, triangles, C.ground);
    const base = ([x, , z]) => [x, bottom, z];
    const wall = (a, b) => body.quad(a, base(a), base(b), b, C.stone);
    for (let i = 4; i < top.length; i += 4) {
      wall(top[i - 4], top[i]);
      wall(top[i + 3], top[i - 1]);
    }
    if (capEnds) for (let i = 0; i < 3; i++) {
      wall(top[i], top[i + 1]);
      wall(top.at(-1 - i), top.at(-2 - i));
    }
    emit(body, { solid: true, smoothCollision: true, sweptLanding: true, edges: true, grindTopTriangles: triangles.length / 3 });
  }
  function ledge(nm, a, b, y, u = 0, w = 6, opts = {}) {
    ribbon(nm, [[a, y, u - w / 2, u + w / 2], [b, y, u - w / 2, u + w / 2]], opts);
  }
  function step(nm, s, y, u, w, len, opts = {}) {
    const { color = C.ground, side = C.stone, depth = 3.6, sides = 10,
      edges = false, vertical = false, ...props } = opts;
    const body = new Body(nm), a = rad(yaw(s)), [x, , z] = p(s, y, u);
    const ring = (h, t) => Array.from({ length: sides }, (_, j) => {
      const v = Math.PI * 2 * j / sides;
      const b = .5 * t * w * Math.cos(v), d = .5 * t * len * Math.sin(v);
      return [x + b * Math.cos(a) - d * Math.sin(a), h, z - b * Math.sin(a) - d * Math.cos(a)];
    });
    // The side sweep registers vertical triangles. Swimmers must go
    // around a raised toe even when the water is well below its lip.
    const cap = ring(y, 1), lip = ring(y - .49, vertical ? 1 : 1.03);
    const bottom = ring(y - depth, vertical ? 1 : .8);
    const idx = [], walls = [];
    for (let j = 1; j < sides - 1; j++) idx.push(0, j, j + 1);
    for (let j = 0; j < sides; j++) {
      const k = (j + 1) % sides;
      walls.push(j, j + sides, k + sides, j, k + sides, k);
    }
    body.add(cap, idx, color).add([...cap, ...lip], walls, shade(color, -.16)).add([...lip, ...bottom], walls, side);
    emit(body, { solid: true, edges, grindTopTriangles: sides - 2, ...props });
  }
  function rail(nm, points, color = C.gold) {
    const q = points.map(t => p(...t)), [x, y, z] = q[0];
    // The editor rounds a node in all three dimensions. Leave the
    // straight approach and the last tangent intact for catching and
    // leaving the rail, and ease through the changes of bank in between.
    const pts = q.map(([a, b, c], j) => {
      const arm = i => Math.hypot(q[i][0] - a, q[i][2] - c);
      const trim = j && j + 1 < q.length ? Math.min(5, .42 * arm(j - 1), .42 * arm(j + 1)) : 0;
      return [a - x, c - z, trim, b - y];
    });
    put({ t: 'rail', nm, p: q[0], pts, tex: 'solid', color });
  }
  function glide(nm, s, y, u, w, len, dx, dy, dz, speed = 1, phase = 0, opts = {}) {
    const axis = dx ? 'x' : dy ? 'y' : 'z';
    return add('mover', nm, s, y, u, { s: [w, .85, len], yaw: yaw(s), axis, amp: dx || dy || dz, speed, phase,
      tex: 'solid', color: C.gold, edgeGrinding: false, ...opts });
  }

  // Each stop is a real spot on the curved trail. The crate keeps its
  // identity (and checkpoint state) as the flood carries it between them.
  function drift(pool, nm, y, kind, ...places) {
    const [[s, u], ...later] = places, [x, , z] = p(s, y, u);
    const stops = later.map(([station, side]) => {
      const [tx, , tz] = p(station, y, side);
      return [tx - x, tz - z];
    });
    box(nm, s, y, u, kind, { drift: { pool, stops } });
  }
  // Seat the bottom of a wooden crate just below the surface, including
  // at low tide. The boxes that beach on higher ledges still use drift.
  function poolCargo(low, tide) {
    const bottom = low - .29;
    return {
      afloat(nm, ...places) {
        if (places.length !== (tide ? 3 : 1)) throw Error('Check the water stops for ' + nm);
        if (tide) drift(tide.id, nm, bottom, 'wood', ...places);
        else box(nm, places[0][0], bottom, places[0][1]);
      },
    };
  }
  // White bands on the measuring sticks are the low and high marks.
  // Keep the tips visible at high tide even from the water.
  function gauges(points, low, high) {
    const body = new Body('Flood marks');
    for (const [s, u] of points) {
      const h = high - low;
      body.drum(p(s, low - 1, u), .24, .18, h + 1.85, 8, C.dark);
      for (const y of [low, low + h / 2, high]) body.drum(p(s, y - .12, u), .28, .28, .24, 8, '#fff5cd');
      body.drum(p(s, high + .21, u), .31, .31, .5, 8, C.orange)
        .drum(p(s, high + .71, u), .31, .14, .21, 8, C.gold);
    }
    emit(body, { castShadow: false });
  }
  function poolSurface(nm, rows, y, tide, depth = 5) {
    const sheet = new Body(nm), foam = new Body(nm + ' · waterline');
    for (let j = 1; j < rows.length; j++) {
      const a = rows[j - 1], b = rows[j];
      const at = ([s, l, r], f, dy = 0) => p(s, y + dy, lerp(l, r, f));
      sheet.quad(at(a, 0), at(a, 1), at(b, 1), at(b, 0), '#3ed6cb');
      for (const u of [.045, .93])
        foam.quad(at(a, u, .055), at(a, u + .012, .055), at(b, u + .018, .055), at(b, u, .055), C.foam);
    }
    emit(sheet, { materialStyle: 'water', swimDepth: depth + (tide?.rise ?? 0), tide,
      doubleSided: true, castShadow: false, opacity: tide ? .89 : .79 });
    if (!tide) emit(foam, { castShadow: false, doubleSided: true });
  }
  // The two shores and the bed share every cross section with the water.
  // Stations give left and right water limits, bed height, and the heights
  // of the enclosing ground. A low shoulder is a spillway at the crest.
  function basin(nm, rows, low, tide, { feeds, speed, river, waves = [1, -.9, -.82] }) {
    const high = low + tide.rise;
    // Cut one notch down to the resting waterline. Derive the funnel
    // from the two ends of the cut, including on the outside of a turn.
    const side = rows.some(r => r[4] === low) ? -1 : 1;
    const opening = rows.filter(r => r[side < 0 ? 4 : 5] === low);
    if (opening.length < 2) throw Error('No outlet at ' + nm);
    const lip = r => p(r[0], low, r[side < 0 ? 1 : 2]);
    const [ax,,az] = lip(opening[0]), [bx,,bz] = lip(opening.at(-1));
    const nx = (az - bz) * side / 2, nz = (bx - ax) * side / 2;
    const sources = feeds.map(([s, y, u, w, reach]) => [...p(s, y, u), w, reach]);
    const dx = sources[1][0] - sources[0][0], dz = sources[1][2] - sources[0][2];
    const length = Math.hypot(dx, dz), fx = dx / length, fz = dz / length;
    poolSurface(nm, rows, low, { ...tide, spill: 0, current: [speed * fx, speed * fz] }, Math.max(5, low - river + .35));
    const surface = components.at(-1), [ox,,oz] = surface.p;
    surface.tide.channels = {
      falls: sources.map(([x, y, z, w, reach]) => [x - ox, z - oz, y - low, w, reach]),
      outlet: [(ax + bx) / 2 - ox, (az + bz) / 2 - oz, nx, nz], waves,
    };
    // The two rock channels stay above the flood even when the jets
    // contract to a trickle. Leave the playing surface clear below.
    const cut = new Body(nm + ' · headwaters');
    for (const [i, [x, y, z, w]] of sources.entries()) {
      const d = i ? -1 : 1;
      const at = (a, h, b) => [x + d * (fx * a - fz * b), y + h, z + d * (fz * a + fx * b)];
      const heading = Math.atan2(-fz, fx) * 180 / Math.PI;
      const base = y - river + 1;
      cut.box(at(-6.2, -base / 2 - 1, 0), [10.8, base, w + 5], heading, C.clay, { taper: .92 })
        .box(at(-4.4, -1.08, 0), [8.6, 1.82, w + 3], heading, C.stone)
        .box(at(-4.4, -.12, 0), [8.86, .24, w], heading, C.falls)
        .box(at(-.12, -.04, 0), [.42, .17, w], heading, C.foam);
      for (const edge of [-1, 1]) {
        cut.drum(at(-5.9, -base, edge * (w / 2 + 2.4)), 4.4, 3, base + 2.7 + i + edge, 7, C.ledge)
          .box(at(-3.7, .32, edge * (w / 2 + .65)), [6.35, 1.2, 1.4], heading, C.clay, { taper: .88 });
      }
    }
    emit(cut);
    const brink = new Body(nm + ' · spillway');
    // Striped danger posts flank the drop. White gauges elsewhere
    // only indicate depth. The river below is the actual lethal water.
    for (const row of [opening[0], opening.at(-1)]) {
      const [x,,z] = lip(row);
      brink.drum([x, river - .5, z], .52, .31, high - river + 2, 8, C.dark);
      for (let j = 0; j < 5; j++) brink.drum([x, high - .18 + .36 * j, z], .38, .38, .36, 8, j % 2 ? C.rim : C.red);
    }
    emit(brink, { castShadow: false });
    const bed = rows.map(([s, a, b, y]) => [s, y, a - .25, b + .25]);
    // Extend the dry end past the waterline, including on the inside of
    // the turn where separate rounded vertices could show a thin seam.
    const [end, y, l, r] = bed.at(-1);
    bed.push([end + .16, y, l, r]);
    // The same clay is exposed all the way up the exit as the tide
    // recedes. Only the horizontal water surface should read as blue.
    ribbon(nm + ' · bed', bed, { ds: Infinity, depth: 1.3, color: '#bd8362', side: C.clay, edges: false });
    const colors = ['#517f73', '#976257', C.clay, C.stone, '#668164', C.ledge];
    for (const d of [-1, 1]) {
      const bank = new Body(nm + (d < 0 ? ' · left bank' : ' · right bank'));
      // Carry the sides past the two dry lips and taper them down into
      // the approach. This also closes the rock when seen from above.
      function headland(s, edge, sign, row) {
        const at = (dist, u, y) => p(s + sign * dist, y, edge + d * u);
        const base = row[3][1], toe = at(0, -.27, -12);
        const tip = at(8.75, 1.6, base - 2.6), foot = at(8.75, 1.6, -12);
        const cap = [at(4.8, -.32, base - .9), at(6.9, 2.5, base + .25),
          at(5.7, 5.8, base), at(6.1, 8.1, -12)];
        for (let i = 0; i < 3; i++)
          bank.quad(row[i + 3], row[i + 4], cap[i + 1], cap[i], colors[i + 3]);
        bank.quad(row[3], cap[0], foot, toe, C.clay);
        bank.add([cap[0], cap[1], tip, foot], [0, 1, 2, 0, 2, 3], C.stone);
        bank.add([cap[1], cap[2], tip], [0, 1, 2], colors[4]);
        bank.quad(cap[2], cap[3], foot, tip, C.ledge);
      }
      let prev;
      // The optional scale factors taper the land outside each shore.
      // Keep the inner slope and the waterline fixed.
      for (const [s, l, r, floor, left, right, spreadLeft = 1, spreadRight = 1] of rows) {
        const edge = d < 0 ? l : r, top = d < 0 ? left : right;
        const spread = d < 0 ? spreadLeft : spreadRight;
        const point = (out, y) => p(s, y, edge + d * (out > 0 ? out * spread : out));
        const spill = top < high;
        // Dark wet clay slopes up from the bed. The rock behind it is
        // upright so a swimmer meets the bank before reaching the edge
        // of the water mesh. Leave no walkable shelf beyond a spillway.
        const line = Math.min(top - .15, Math.max(high + .12, floor + .06));
        const toe = Math.min(line - .12, Math.max(low - .36, floor + .05));
        const out = spill ? 0 : 2.4 + 3.6 * hash(s, d);
        const shoulder = spill ? top : top + spread * (1.3 + 3 * hash(s, 'hill' + d));
        const row = [
          point(-2.2, floor - .05), point(-1.14, toe), point(-.27, line),
          point(-.27, top), point(out, shoulder), point(out + (spill ? .02 : 4.6), shoulder - .24),
          point(out + (spill ? .02 : 7.5), -12),
        ];
        if (!prev) headland(s, edge, -1, row);
        if (s === end) headland(s, edge, 1, row);
        if (prev) for (let i = 0; i < colors.length; i++) {
          const a = d < 0 ? i + 1 : i, b = d < 0 ? i : i + 1;
          bank.quad(prev[a], prev[b], row[b], row[a], colors[i]);
        }
        prev = row;
      }
      emit(bank, { solid: true, doubleSided: true });
    }
    return poolCargo(low, tide);
  }
  // Give shallow water a bed rising continuously through the exit.
  function pool(nm, rows, y, exit, top) {
    poolSurface(nm, rows, y);
    const end = rows.at(-1)[0], low = y - 3.85;
    ribbon(nm + ' · ford', rows.map(([s, l, r, bed]) => [
      s, bed ?? lerp(low, top, Math.max(0, (s - exit) / (end - exit))), l - .18, r + .18
    ]), { color: '#409d9d', side: C.water, depth: 1.3, edges: false });
    return poolCargo(y);
  }
  function water(a, b, y, span = 64) {
    // A pit backs up the sheet for momentarily invulnerable players.
    const count = Math.ceil((b - a) / 22);
    for (let j = 0; j < count; j++)
      add('pit', 'River · reset', lerp(a, b, (j + .5) / count), y, 0, { s: [span, 1, span], invisible: true });
    const body = new Body('Deep channel'), banks = new Body('Cut banks');
    const n = Math.ceil((b - a) / 5);
    for (let j = 0; j < n; j++) {
      const x = lerp(a, b, j / n), z = lerp(a, b, (j + 1) / n);
      const at = (s, d, h = y - .02) => p(s, h, d * span / 2);
      body.quad(at(x, -1), at(x, 1), at(z, 1), at(z, -1), C.water);
      for (const side of [-1, 1]) {
        const d = s => side * (1.25 + .13 * Math.sin(s / 24 + side * 2));
        const q = s => at(s, d(s), y + .24);
        banks.quad(at(x, side), at(z, side), q(z), q(x), C.leaf);
        banks.quad(q(x), q(z), at(z, d(z) + side * .12, -14), at(x, d(x) + side * .12, -14), C.clay);
      }
      if (!j || j === n - 1) {
        const s = j ? b : a;
        banks.quad(at(s, -1.4), at(s, 1.4), at(s, 1.4, -14), at(s, -1.4, -14), C.falls);
      }
    }
    emit(body, { solid: true, lethal: true, castShadow: false });
    emit(banks, { doubleSided: true, castShadow: false });
  }
  function stripe(s, y, u, w, color = C.rim, d = .45) {
    const at = (a, b) => p(s + a * d, y + .018, u + b * w / 2);
    emit(new Body('Edge').add([at(0, -1), at(0, 1), at(-1, 1), at(-1, -1)], [0, 2, 1, 0, 3, 2], color),
      { castShadow: false, doubleSided: true, depthBias: -1 });
  }
  function lane(s, y, u = 0, radius = 0) { add('camnode', 'Travel', s, y, u, { radius }); }
  // Presentation only. Keep the input axes on the course tangent.
  function shot(nm, a, b, y, height, distance, pitch, fov = 59, feather = 10, vertical = 44, width = 46, lookLeft = 0, u = 0) {
    const s = (a + b) / 2, t = rad(pitch), h = rad(-yaw(s) - lookLeft);
    const target = p(s, y + height, u);
    return add('camnode', nm, s, y, u, {
      cameraView: true, cameraPresentationOnly: true, cameraKeepDistance: true,
      cameraFollowDistance: distance, cameraFollowTargetHeight: height, cameraFov: fov, cameraAspect: 16 / 9,
      cameraPosition: [target[0] - Math.sin(h) * distance * Math.cos(t), target[1] + distance * Math.sin(t),
        target[2] + Math.cos(h) * distance * Math.cos(t)], cameraTarget: target,
      yaw: yaw(s), s: [width, vertical, b - a], radius: feather,
    });
  }
  function spine(profile) {
    for (let i = 1; i < profile.length; i++) {
      const [a, lo] = profile[i - 1], [b, hi] = profile[i];
      const n = Math.ceil((b - a) / 2.75);
      for (let j = 0; j < n; j++) lane(lerp(a, b, j / n), lerp(lo, hi, j / n));
    }
    lane(...profile.at(-1));
  }
  function finish() {
    const data = {
      v: 1, name: 'Sunset Safari (Grey Box)', spawn: [0, 2.67, 0], killY: -26, startWarpPad: false,
      hugeDropBail: false, sky: 'sunset', jungleStyle: 'greybox', jungleDepthFade: false,
      greyboxColours: true, batchedBlocks: true, keepPlayFog: true,
      cameraRig: { camDist: 11.3, camHeight: 7.65, camPitch: 24, camFov: 61, holdJumpHeight: true },
      cameraAirLift: .35, cameraLookAhead: 8,
      // Keep the base turn visible during a bounce. A stronger lift loses
      // the high landing on ascent and unwinds the bend on touchdown.
      trampolineCamera: { weight: .32, sideTilt: 14 },
      atmosphere: {
        backdrop: 'fog', fallbackRidges: false, fallbackTop: '#946698', fallbackBottom: '#ffcc83',
        fallbackFog: '#f8b782', fogEnabled: true, fogColor: '#efa485', fogNear: 53, fogFar: 273,
        ambientSky: '#f5efff', ambientGround: '#bb9293', ambientIntensity: 1.3,
        sunDirection: [-.48, .72, .45], sunColor: '#ffdfb8', sunIntensity: 2.05, fillColor: '#dbe9ff',
        fillIntensity: .57, shadowStrength: .72, drawDistance: 295,
      },
      medalTimes: { gold: 272, silver: 340, bronze: 445 }, groups, components,
    };
    return JSON.parse(JSON.stringify(data, (_key, v) => typeof v === 'number' ? round(v) : v));
  }
  return {
    plan, parts: components, scene, wire, p, yaw, add, emit, ledge, spring, crumble,
    box, stack, row, cache, fruit, trail, cp, foe, water, stripe, shot, spine,
    ribbon, bank, step, rail, pool, basin, gauges, drift, glide, finish,
  };
}
