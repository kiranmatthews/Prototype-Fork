// HANK HAYWIRE'S FACE on the health bar: node tools/hank/draw-portraits.mjs [out.png] [cel,cel,...]
//
// Draws public/boss-hud/hank.png, twelve cels of 448 in four columns, in a browser's canvas. There is no picture to start from: he is
// a dozen lists of numbers (CELS, at the foot of this), and what is here above them is the paint. A shape is blown up like a
// cushion, lit from the upper left, and inked; the sack is woven, creased and stuffed in the same go, so that the folds are folds and
// not lines. The rest is stalks of straw, one by one.
import { createRequire } from 'node:module';
import { writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { deflateSync } from 'node:zlib';
import { PNG } from 'pngjs';

function paint(only) {
  const CELL = 448, FINE = 2, COLS = 4, INK = '#25110f', TAU = Math.PI * 2, RAD = Math.PI / 180;
  const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t, smooth = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const hash = (x, y = 0) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y) => { const i = Math.floor(x), j = Math.floor(y), u = smooth(x - i), v = smooth(y - j); return lerp(lerp(hash(i, j), hash(i + 1, j), u), lerp(hash(i, j + 1), hash(i + 1, j + 1), u), v); };
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const surface = (w, h) => { const e = document.createElement('canvas'); e.width = w; e.height = h; return e.getContext('2d', { willReadFrequently: true }); };

  // What he is made of, from its shade to its light.
  const SACK = ['#5c331c', '#a66f3b', '#dcb172', '#f4d69b', '#fff2ca'], LID = ['#452214', '#7f4c29', '#b68349', '#d6a968', '#f0d295'];
  const HAT = ['#4f2a12', '#94601f', '#cf9434', '#efc05a', '#ffe79a'], COAT = ['#191638', '#2f2c63', '#4b4a8c', '#7473bd', '#aeb0ec'];
  const FELT = ['#7d6046', '#bda684', '#ece0c4', '#fdf6e2', '#ffffff'], JET = ['#020307', '#07080d', '#12131b', '#2b2e40', '#b4bfe2'], SLATE = ['#0b0e20', '#1b2244', '#34437a', '#6684c4', '#d5e3ff'];
  const PATCH = ['#29345c', '#465b8c', '#6f86b8', '#97add8', '#c9daf6'], MUSTARD = ['#5f3f14', '#946f25', '#c7a24a', '#e6c873', '#fff0ae'];
  const FEATHER = ['#06070d', '#10121b', '#20232f', '#3a4463', '#7f97c9'], NOSE = ['#532c1a', '#90592f', '#c78e52', '#e8bb80', '#fde2b2'], WOOD = ['#3d2415', '#6b4a2e', '#94714c', '#bd9a6f', '#e6cda4'];
  const THREAD = '#fbeecb';

  let c, mat = [1, 0, 0, 1, 0, 0];
  const put = ([x, y]) => [mat[0] * x + mat[2] * y + mat[4], mat[1] * x + mat[3] * y + mat[5]];
  /** Everything within is moved, turned (deg) and stretched. */
  function within({ x = 0, y = 0, turn = 0, sx = 1, sy = 1 }, draw) {
    const was = mat, s = Math.sin(turn * RAD), k = Math.cos(turn * RAD), [a, b, d, e, f, g] = mat, m = [k * sx, s * sx, -s * sy, k * sy, x, y];
    mat = [a * m[0] + d * m[1], b * m[0] + e * m[1], a * m[2] + d * m[3], b * m[2] + e * m[3], a * m[4] + d * m[5] + f, b * m[4] + e * m[5] + g];
    draw(); mat = was;
  }

  /** A curve through these places; a third number of 1 makes a corner of one. */
  function curve(points, closed = false, fine = 9) {
    const n = points.length, out = [], at = i => points[closed ? (i + n) % n : clamp(i, 0, n - 1)], slope = i => at(i)[2] ? [0, 0] : [(at(i + 1)[0] - at(i - 1)[0]) / 2, (at(i + 1)[1] - at(i - 1)[1]) / 2];
    for (let i = 0; i < (closed ? n : n - 1); i++) {
      const p = at(i), q = at(i + 1), u = slope(i), v = slope(i + 1);
      for (let k = 0; k < fine; k++) { const t = k / fine, t2 = t * t, t3 = t2 * t, a = 2 * t3 - 3 * t2 + 1, b = t3 - 2 * t2 + t, d = 3 * t2 - 2 * t3, e = t3 - t2; out.push([a * p[0] + b * u[0] + d * q[0] + e * v[0], a * p[1] + b * u[1] + d * q[1] + e * v[1]]); }
    }
    if (!closed) out.push(points[n - 1].slice(0, 2)); return out;
  }
  /** A closed outline, in the cel's own measure from here on. */
  function shape(dense) {
    const pts = dense.map(put), path = new Path2D(); let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const [x, y] of pts) { path.lineTo(x, y); x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); } path.closePath();
    return { pts, path, box: [Math.floor(x0) - 3, Math.floor(y0) - 3, Math.ceil(x1) + 3, Math.ceil(y1) + 3] };
  }
  const blob = points => shape(curve(points, true));
  const oval = (x, y, rx, ry = rx, n = 48) => shape(Array.from({ length: n }, (_, i) => [x + rx * Math.cos(i * TAU / n), y + ry * Math.sin(i * TAU / n)]));

  /** The line round it: heavier underneath and on the far side from the light. */
  function ink(s, w = 4.5, colour = INK) {
    c.save(); c.lineJoin = c.lineCap = 'round'; c.strokeStyle = c.fillStyle = colour; c.lineWidth = w * 1.55; c.stroke(s.path); c.translate(w * .3, w * .5); c.lineWidth = w * 1.5; c.stroke(s.path); c.restore();
  }
  /** What it keeps the light from. */
  function shadow(s, dx = 4, dy = 9, soft = 7, dark = .5) {
    c.save(); c.globalCompositeOperation = 'source-atop'; c.filter = `blur(${soft * FINE}px)`; c.globalAlpha = dark; c.fillStyle = '#2a0f16'; c.translate(dx, dy); c.fill(s.path); c.restore();
  }
  /** A stroke of the brush, thick in the middle and thin at the ends (or as `w` says for t of 0..1). */
  function brush(points, w, colour = INK, alpha = 1, dense = false) {
    const line = (dense ? points : curve(points)).map(put), n = line.length - 1, a = [], b = [];
    line.forEach(([x, y], i) => { const [px, py] = line[Math.max(0, i - 1)], [qx, qy] = line[Math.min(n, i + 1)], l = Math.hypot(qx - px, qy - py) || 1, k = (typeof w === 'function' ? w(i / n) : w * Math.sin(Math.PI * lerp(.06, .94, i / n)) ** .7) / 2; a.push([x - (qy - py) / l * k, y + (qx - px) / l * k]); b.unshift([x + (qy - py) / l * k, y - (qx - px) / l * k]); });
    c.save(); c.globalAlpha *= alpha; c.fillStyle = colour; c.beginPath(); for (const [x, y] of [...a, ...b]) c.lineTo(x, y); c.closePath(); c.fill(); c.restore();
  }

  /** How high a cushion of this outline stands at every pixel of its box. */
  function swell(s) {
    const [x0, y0, x1, y1] = s.box, W = x1 - x0, H = y1 - y0; let last = null, lw = 0, lh = 0;
    for (const step of [8, 4, 2, 1]) {
      const w = Math.ceil(W / step) + 2, h = Math.ceil(H / step) + 2, m = surface(w, h); m.setTransform(1 / step, 0, 0, 1 / step, -x0 / step + 1, -y0 / step + 1); m.fill(s.path);
      const inside = m.getImageData(0, 0, w, h).data, u = new Float32Array(w * h), add = 4 * step * step;
      if (last) for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) if (inside[(y * w + x) * 4 + 3] > 100) {
        const gx = clamp((x - 1) / 2 + .75, 0, lw - 1.01), gy = clamp((y - 1) / 2 + .75, 0, lh - 1.01), i = Math.floor(gx), j = Math.floor(gy), a = gx - i, b = gy - j;
        u[y * w + x] = lerp(lerp(last[j * lw + i], last[j * lw + i + 1], a), lerp(last[(j + 1) * lw + i], last[(j + 1) * lw + i + 1], a), b);
      }
      for (let k = 0, N = step === 8 ? 90 : step === 1 ? 26 : 44; k < N; k++) for (let y = 1; y < h - 1; y++) for (let x = 1 + ((y + k) & 1); x < w - 1; x += 2) { const i = y * w + x; if (inside[i * 4 + 3] > 100) u[i] += 1.55 * ((u[i - 1] + u[i + 1] + u[i - w] + u[i + w] + add) / 4 - u[i]); }
      last = u; lw = w; lh = h;
    }
    const out = new Float32Array(W * H); for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) out[y * W + x] = Math.sqrt(Math.max(0, last[(y + 1) * lw + x + 1])); return out;
  }
  /** Paint it: blown up (`puffy`), with whatever stands up from it or is pressed into it (`bump`, in px at a place), in five colours from shade to light. */
  function solid(s, colours, { puffy = .8, height, bump, tint, shine = .15, tight = 18, rim = .3, dark = 0 } = {}) {
    const [x0, y0, x1, y1] = s.box, W = x1 - x0, H = y1 - y0, up = height ? null : swell(s), h = new Float32Array(W * H), ramp = colours.map(rgb);
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) h[y * W + x] = (up ? up[y * W + x] * puffy : height(x + x0, y + y0)) + (bump ? bump(x + x0, y + y0) : 0);
    const layer = surface(W, H), image = layer.createImageData(W, H), d = image.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, gx = (h[y * W + Math.min(W - 1, x + 1)] - h[y * W + Math.max(0, x - 1)]) / 2, gy = (h[Math.min(H - 1, y + 1) * W + x] - h[Math.max(0, y - 1) * W + x]) / 2;
      const n = 1 / Math.hypot(gx, gy, 1), nx = -gx * n, ny = -gy * n, key = nx * -.46 + ny * -.62 + n * .635, back = Math.max(0, nx * .8 + ny * .5) * (1 - n);
      const t = clamp((key + .28) / 1.24 - dark) * 4, k = Math.min(3, Math.floor(t)), f = t - k, gleam = shine * Math.max(0, nx * -.25 + ny * -.36 + n * .9) ** tight, edge = 1 - .42 * (1 - n) ** 3;
      const m = edge * (tint ? tint(x + x0, y + y0) : 1);
      for (let q = 0; q < 3; q++) d[i * 4 + q] = lerp(ramp[k][q], ramp[k + 1][q], f) * m + gleam * 255 + back * rim * [120, 128, 205][q];
      d[i * 4 + 3] = 255;
    }
    layer.putImageData(image, 0, 0); c.save(); c.clip(s.path); c.imageSmoothingQuality = 'high'; c.drawImage(layer.canvas, x0, y0); c.restore();
  }

  // ------------------------------------------------------------- the stuffs --

  /** Burlap: thick threads over and under one another, none of them quite straight. */
  const weave = (x0, y0, pitch = 7.4, deep = .95) => {
    const thread = (x, y) => { const dx = x - x0, dy = y - y0, r = (dx * dx + dy * dy) / 52000, w = noise(x / 34, y / 34) * 3; return [(dx * (1 + r) + w + dy * .06) / pitch, (dy * (1 + r) - w - dx * .06) / pitch]; };
    return {
      bump: (x, y) => { const [u, v] = thread(x, y), i = Math.floor(u), j = Math.floor(v), a = Math.sin(Math.PI * (u - i)), b = Math.sin(Math.PI * (v - j)); return deep * ((i + j) & 1 ? b * (.45 + .55 * a) : a * (.45 + .55 * b)); },
      tint: (x, y) => { const [u, v] = thread(x, y), i = Math.floor(u), j = Math.floor(v); return .955 + .09 * ((i + j) & 1 ? hash(j, 3) : hash(i, 9)) + .1 * (noise(x / 46 + 7, y / 46) - .5); },
    };
  };
  /** Plaited straw, round and round from the middle of the hat. */
  const plait = (x0, y0, flat, turn = 0, pitch = 11) => {
    const k = Math.cos(turn * RAD), s = Math.sin(turn * RAD), polar = (x, y) => { const dx = x - x0, dy = y - y0, u = dx * k + dy * s, v = (dy * k - dx * s) / flat; return [Math.hypot(u, v) / pitch, Math.atan2(v, u)]; };
    return {
      bump: (x, y) => { const [r, a] = polar(x, y), ring = Math.floor(r), f = r - ring, along = a * (ring + .5) * 1.15 + (ring & 1 ? .5 : 0) + (f - .5) * (ring & 1 ? .8 : -.8), g = along - Math.floor(along); return 1.5 * Math.sin(Math.PI * f) ** .6 * (.6 + .4 * Math.sin(Math.PI * g)); },
      tint: (x, y) => { const [r, a] = polar(x, y), ring = Math.floor(r); return .93 + .13 * hash(ring, Math.floor(a * (ring + .5) * 1.15)) - .1 * (r - ring < .1 ? 1 : 0); },
    };
  };
  const cloth = (x, y) => .97 + .05 * hash(Math.floor((x + y) / 2.2), Math.floor((x - y) / 5)) + .1 * (noise(x / 26, y / 26) - .5);

  /** One straw along this line, so thick; cut off square, or drawn out to a point. */
  function straw(mid, w, { point = false, dim = 0, line = 2.6, root = .55 } = {}) {
    const n = mid.length - 1, way = mid.map((_, i) => { const p = mid[Math.max(0, i - 1)], q = mid[Math.min(n, i + 1)]; return Math.atan2(q[1] - p[1], q[0] - p[0]); });
    const wide = t => w * (point ? (1 - .1 * t) * Math.min(1, (1 - t) * 1.9 + .05) : lerp(1, .8, t)) / 2, off = o => mid.map(([u, v], i) => [u - Math.sin(way[i]) * o, v + Math.cos(way[i]) * o]);
    const edge = k => mid.map(([u, v], i) => { const o = wide(i / n) * k, slant = i === n && !point ? w * .14 * k : 0; return [u - Math.sin(way[i]) * o + Math.cos(way[i]) * slant, v + Math.cos(way[i]) * o + Math.sin(way[i]) * slant]; });
    const s = shape([...edge(1), ...edge(-1).reverse()]); ink(s, line);
    // (which of its sides is up to the light: seen from the middle of it, however he is turned)
    const m = Math.round(n / 2), [ax, ay] = put(off(4)[m]), [bx, by] = put(mid[m]), lit = (ax - bx) * -.46 + (ay - by) * -.62 > 0 ? 1 : -1;
    c.save(); c.fillStyle = '#f0bd45'; c.fill(s.path); c.clip(s.path);
    brush(off(-lit * w * .38), () => w * .4, '#ad6f1e', .85, true); brush(off(lit * w * .2), () => w * .46, '#ffe582', .95, true); brush(off(lit * w * .3), t => w * .17 * Math.sin(Math.PI * t) ** .5, '#fffbd2', .95, true);
    const [q0x, q0y] = put(mid[0]), [q1x, q1y] = put(mid[n]), base = c.createLinearGradient(q0x, q0y, q1x, q1y); base.addColorStop(0, `rgba(74,28,12,${clamp(root + dim)})`); base.addColorStop(.42, `rgba(96,44,12,${dim})`); base.addColorStop(1, `rgba(96,44,12,${dim})`); c.fillStyle = base; c.fill(s.path);
    c.restore();
  }
  /** One from here, that way (deg), so long, and bent by so much on the way. */
  function stalk(x, y, way, length, w, { bend = 0, ...how } = {}) {
    const mid = [], n = 14; for (let i = 0; i <= n; i++) { mid.push([x, y]); const a = (way + bend * (i / n) ** 1.3) * RAD; x += Math.cos(a) * length / n; y += Math.sin(a) * length / n; } straw(mid, w, how);
  }
  /** A handful of it, fanned from one way to the other; the middle ones lie on top. */
  function tuft(x, y, from, to, n, length, w, seed, { point = .5, bend = 14, spread = 9, dim = 0 } = {}) {
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => hash(a, seed) - hash(b, seed)), across = ((from + to) / 2 + 90) * RAD;
    for (const i of order) { const f = n > 1 ? i / (n - 1) : .5, o = (f - .5) * spread * n * .5; stalk(x + Math.cos(across) * o, y + Math.sin(across) * o, lerp(from, to, f) + (hash(i, seed + 1) - .5) * 13, length * lerp(.72, 1.08, hash(i, seed + 2)), w * lerp(.8, 1.12, hash(i, seed + 3)), { bend: (hash(i, seed + 4) - .5) * 2 * bend, point: hash(i, seed + 5) < point, dim }); }
  }
  /** Thread, from here to there, over what is under it. */
  function thread(points, w = 6.5, colour = THREAD, under = '#c3a271') {
    c.save(); c.lineJoin = c.lineCap = 'round'; const path = new Path2D(); for (const p of points) path.lineTo(...put(p));
    c.strokeStyle = INK; c.lineWidth = w + 5; c.stroke(path); c.translate(.6, 1.2); c.stroke(path); c.translate(-.6, -1.2); c.strokeStyle = under; c.lineWidth = w; c.stroke(path); c.translate(-.5, -.8); c.strokeStyle = colour; c.lineWidth = w * .72; c.stroke(path); c.restore();
  }
  const stitch = (x, y, way, l = 13, w = 3.6, colour = '#5b4a55', under = '#2b1d25') => { const a = way * RAD; thread([[x - Math.cos(a) * l / 2, y - Math.sin(a) * l / 2], [x + Math.cos(a) * l / 2, y + Math.sin(a) * l / 2]], w, colour, under); };

  // ---------------------------------------------------------------- his parts --

  /** An eye: a round of felt, and a button sewn on it. A button cannot turn, so he looks by where on the felt it is. */
  function button({ x, y, r, big, look = [0, 0], turn = 0, wide = big ? .72 : .76 }) {
    const flip = Math.sign(mat[0] * mat[3] - mat[1] * mat[2]), felt = oval(x, y, r), [fx, fy] = put([x, y]), size = Math.hypot(mat[0], mat[1]); shadow(felt, 3, 7, 5, .55); ink(felt, 4.6);
    solid(felt, FELT, { height: (u, v) => { const d = Math.hypot(u - fx, v - fy) / (r * size); return r * .16 * Math.sqrt(Math.max(0, 1.02 - d * d)); }, tint: (u, v) => .96 + .07 * noise(u / 3, v / 3), shine: .05, rim: .4 });
    within({ x: x + look[0], y: y + look[1], turn }, () => {
      const R = r * wide, [mx, my] = put([0, 0]), s = oval(0, 0, R), k = R / 40; c.save(); c.clip(felt.path); shadow(s, 3 * k, 6 * k, 4, .6); c.restore(); ink(s, 3.4);
      solid(s, big ? JET : SLATE, { height: (u, v) => { const d = Math.hypot(u - mx, v - my) / (R * size); return R * (.2 * Math.sin(Math.PI * clamp((d - .56) / .5)) ** 1.5 + .04 * (1 - d)); }, shine: .5, tight: 11, rim: .7 });
      const holes = [[-1, -1], [1, 1], [1, -1], [-1, 1]].map(([u, v]) => [u * R * .27, v * R * .27]); for (const [u, v] of holes) { const o = oval(u, v, R * .15, R * .15, 20); c.fillStyle = '#020208'; c.fill(o.path); }
      thread([holes[0], holes[1]], R * .15); thread([holes[2], holes[3]], R * .15);
      // (a window in it, up where the light is)
      within({ turn: -turn, sx: flip }, () => brush([[-.8, -.3], [-.62, -.58], [-.32, -.77]].map(([u, v]) => [u * R, v * R]), R * .15, '#ffffff', .92));
    });
  }
  /** The sack over an eye: so much of it from above, so much from below, each at its slant. */
  function lids({ x, y, r, top = 0, slant = 0, low = 0, rise = 0, sag = .16, lift = .2 }) {
    const R = r * 1.03 + 2.5, w = weave(200, 230, 6.6, .8), part = (cut, turn, bow, under) => within({ x, y, turn }, () => {
      const h = lerp(-R, R, cut), a = Math.acos(clamp(-h / R, -1, 1)), pts = []; for (let i = 0; i <= 24; i++) { const g = lerp(-Math.PI / 2 - a, -Math.PI / 2 + a, i / 24); pts.push([Math.cos(g) * R, Math.sin(g) * R]); }
      const half = Math.sin(a) * R, edge = []; for (let i = 0; i <= 14; i++) { const t = i / 14; edge.push([lerp(half, -half, t), h + bow * R * Math.sin(Math.PI * t)]); }
      const s = shape([...pts, ...edge.slice(1, -1)]); shadow(s, 1, 6, 3, .55); ink(s, 3.4); solid(s, LID, { puffy: .62, bump: w.bump, tint: w.tint, shine: .05, dark: under ? .1 : .02, rim: .12 }); brush(edge, 6.4, INK, 1, true);
    });
    if (low) part(low, 180 + rise, -lift * -1, true); if (top) part(top, slant, sag, false);
  }
  /** A brow: a sheaf of straws along a line, from the inner end of it to the outer, where they come apart. */
  function brow({ at, w = 26, n = 5, seed = 3 }) {
    const line = curve(at, false, 14), L = line.length - 1, s = shape(line.map(([x, y], i) => [x, y]).concat(line.map(([x, y]) => [x, y + w * .5]).reverse())); shadow(s, 2, 8, 6, .5);
    const straws = Array.from({ length: n }, (_, i) => {
      const k = [0, n - 1, 1, n - 2, 2, 3][i] ?? i, o = (k / (n - 1) - .5) * w * .8, from = Math.round(L * .16 * hash(k, seed)), to = Math.round(L * lerp(.78, 1, hash(k, seed + 2)));
      return { point: hash(k, seed + 4) < .7, mid: line.slice(from, to + 1).map(([x, y], m) => { const g = line[Math.min(L, from + m + 1)], b = line[Math.max(0, from + m - 1)], a = Math.atan2(g[1] - b[1], g[0] - b[0]), t = m / (to - from), f = o * lerp(.72, 1.5, t * t); return [x - Math.sin(a) * f, y + Math.cos(a) * f]; }) };
    });
    // (inked together first, so that against the hat they are one thing)
    for (const { mid } of straws) brush(mid, () => w / n * 1.5 + 11, INK, 1, true);
    for (const { mid, point } of straws) straw(mid, w / n * 1.56, { point, root: .3 });
  }
  /** His mouth: a rip with its hem rolled back, sewn up from lip to lip. `up` and `down` run from one corner to the other. */
  function mouth({ up, down, sew = 8, lip = 11, slack = 0, loose = 0, stuffed = 1 }) {
    const a = curve(up), b = curve(down), s = shape([...a, ...b.slice(1, -1).reverse()]);
    c.save(); c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = lip * 2 + 8; c.stroke(s.path); c.translate(1, 3); c.stroke(s.path); c.restore();
    c.save(); c.lineJoin = 'round'; c.strokeStyle = '#a57643'; c.lineWidth = lip * 2; c.stroke(s.path); c.translate(-.8, -1.8); c.strokeStyle = '#dcb87c'; c.lineWidth = lip * 1.35; c.stroke(s.path); c.translate(-.6, -1.4); c.strokeStyle = '#f7dfa9'; c.lineWidth = lip * .42; c.stroke(s.path); c.restore();
    c.save(); c.strokeStyle = INK; c.lineWidth = 5; c.stroke(s.path); const [, y0, , y1] = s.box, g = c.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#12060a'); g.addColorStop(.55, '#2b0f12'); g.addColorStop(1, '#5c2a18'); c.fillStyle = g; c.fill(s.path); c.clip(s.path);
    // (what there is of him to be seen in there)
    const deep = Math.max(...b.map((p, i) => p[1] - a[Math.min(a.length - 1, i)][1])); if (deep > 40 && stuffed) for (let i = 0; i < 11; i++) { const t = (i + .5) / 11, p = b[Math.round(t * (b.length - 1))]; stalk(p[0] + (hash(i, 4) - .5) * 14, p[1] + 9, -90 + (t - .5) * 70 + (hash(i, 8) - .5) * 40, deep * lerp(.2, .42, hash(i, 2)) * stuffed, 11, { bend: 20, point: true, dim: .22 }); }
    c.restore();
    // the thread: in at one lip, out at the other
    const N = sew * 2 + 1, on = (line, t) => line[Math.round(clamp(t) * (line.length - 1))], holes = [];
    for (let i = 0; i < N; i++) { const t = lerp(.035, .965, i / (N - 1)), top = i % 2 === 0, p = on(top ? a : b, t); holes.push([p[0], p[1] + (top ? -lip * .62 : lip * .62), t]); }
    const cut = loose ? Math.round(N * (1 - loose)) : N; for (const [x, y] of holes) { const o = oval(x, y, 4.6, 4, 14); c.fillStyle = INK; c.fill(o.path); }
    const run = holes.slice(0, cut).flatMap(([x, y], i) => { const n = holes[i + 1]; return slack && n && i < cut - 1 ? [[x, y], [(x + n[0]) / 2 + slack * .3, (y + n[1]) / 2 + slack]] : [[x, y]]; });
    if (cut < N) { const [x, y] = holes[cut - 1]; run.push(...curve([[x, y], [x + 10, y + 26], [x + 2, y + 44], [x + 12, y + 58]]).slice(1)); }
    thread(slack ? curve(run) : run, 6.4);
  }

  /** The hat. `lean` it, and bite the brim. */
  function hat({ x, y, turn = 0, sx = 1, sy = 1, feather = 0 }) {
    within({ x, y, turn, sx, sy }, () => {
      // round the brim from the left, over the back, and home by the front; then somebody had a bite of it
      const brim = [[-198, 6], [-184, -22], [-126, -45], [-40, -56], [50, -56], [124, -47], [184, -30, 1], [160, -24], [156, -6, 1], [130, -5], [128, 14, 1], [106, 17], [114, 36, 1], [108, 47, 1], [30, 54], [-60, 54], [-130, 43], [-182, 27]];
      const s = blob(brim), [ox, oy] = put([0, -8]), p = plait(ox, oy, .3, turn + Math.atan2(mat[1], mat[0]) / RAD - turn, 12);
      shadow(s, 2, 24, 11, .75);
      within({ y: 8 }, () => { const under = blob(brim); ink(under, 5.6); c.fillStyle = '#7b4a18'; c.fill(under.path); });
      ink(s, 4); solid(s, HAT, { puffy: .22, bump: p.bump, tint: p.tint, shine: .06, rim: .4 });
      // what is left standing where the teeth went in
      for (const [u, v, a, l] of [[168, -25, 30, 20], [158, -14, 4, 17], [144, -5, 40, 22], [131, -1, 8, 19], [118, 15, 38, 24], [110, 24, 20, 17]]) stalk(u - 5, v, a, l, 7.5, { point: true, line: 2.6, root: .3 });
      const crown = blob([[-106, -4], [-103, -44], [-90, -82], [-62, -104], [-24, -102], [4, -90], [36, -106], [68, -95], [90, -66], [101, -34], [106, 0], [60, 16], [0, 21], [-62, 14]]), q = plait(...put([0, 60]), .92, 0, 13);
      shadow(crown, 3, 9, 6, .6); ink(crown, 4.6); solid(crown, HAT, { puffy: .72, bump: (u, v) => { const [dx, dy] = [u - put([2, -100])[0], v - put([2, -100])[1]]; return q.bump(u, v) - 15 * Math.exp(-(dx * dx / 900 + dy * dy / 1500)); }, tint: q.tint, shine: .08, rim: .5 });
      brush([[4, -91], [0, -77], [-8, -62]], 6); brush([[-62, -103], [-70, -88], [-72, -76]], 4, INK, .7);
      const band = blob([[-105, -10, 1], [-102, -40, 1], [-50, -25], [0, -20], [52, -25], [99, -40, 1], [104, -8, 1], [56, 9], [0, 15], [-56, 9]]); shadow(band, 1, 4, 3, .4); ink(band, 3.6); solid(band, COAT, { puffy: .5, tint: cloth, shine: .1, rim: .5 });
      for (const [u, v, a] of [[-24, -4, 3], [12, -3, -1], [48, -7, -8], [82, -15, -15]]) stitch(u, v, a, 14, 3.4, '#e6dcc2', '#b3a27e');
      plume({ x: -66, y: -6, turn: -44 + feather, bend: -30 });
      const patch = blob([[-86, -31, 1], [-48, -23, 1], [-52, 8, 1], [-90, -1, 1]]); ink(patch, 3); solid(patch, MUSTARD, { puffy: .35, tint: cloth, shine: .05 }); for (const [u, v, a] of [[-89, -15, 100], [-49, -8, 100], [-68, -28, 12], [-70, 4, 12]]) stitch(u, v, a, 10, 2.8);
    });
  }
  /** A crow's feather. One of them will have wanted it back. */
  function plume({ x, y, turn = 0, l = 138, bend = 26 }) {
    within({ x, y, turn }, () => {
      const at = t => [Math.sin(t * 1.4) * bend, -l * t], left = [], right = [];
      for (const [t, w] of [[.12, 5], [.24, 17], [.4, 23], [.43, 14, 1], [.47, 24], [.64, 24], [.67, 15, 1], [.71, 22], [.86, 16], [1, 1, 1]]) left.push([at(t)[0] - w, at(t)[1] - w * .3, w === 14 || w === 15 ? 1 : 0]);
      for (const [t, w] of [[.12, 4], [.26, 15], [.5, 20], [.54, 11, 1], [.58, 19], [.78, 16], [.92, 9]]) right.unshift([at(t)[0] + w, at(t)[1] - w * .4, w === 11 ? 1 : 0]);
      const s = blob([...left, ...right]); ink(s, 4.4); const [ax, ay] = put(at(.1)), [bx, by] = put(at(1)), dx = bx - ax, dy = by - ay, L = Math.hypot(dx, dy);
      solid(s, FEATHER, { puffy: .6, shine: .3, tight: 9, rim: .9, bump: (u, v) => { const o = ((u - ax) * dy - (v - ay) * dx) / L, k = ((u - ax) * dx + (v - ay) * dy) / L; return 1.4 * Math.abs(Math.sin((k * .5 - Math.abs(o) * .55) * .55)); } });
      brush([[0, 6], at(.2), at(.5), at(.94)], t => lerp(7, 1.6, t), INK); brush([[0, 6], at(.2), at(.5), at(.9)], t => lerp(4, .8, t), '#cfd8ee');
    });
  }
  /** One of those it is all about, and what she thinks of him. */
  function crow({ x, y, turn = 0, s = 1 }) {
    within({ x, y, turn, sx: s, sy: s }, () => {
      for (const u of [-6, 14]) { brush([[u, -14], [u + 1, -4], [u, 6]], () => 6, INK); brush([[u - 12, 7], [u, 2], [u + 13, 7]], () => 6.5, INK); brush([[u - 10, 6], [u, 2], [u + 11, 6]], () => 2.4, '#d9a441'); }
      const tail = blob([[30, -44], [70, -36], [112, -16, 1], [96, -14, 1], [98, -4, 1], [62, -12], [26, -20]]); ink(tail, 4); solid(tail, FEATHER, { puffy: .6, shine: .3, tight: 9, rim: .8 });
      const beak = blob([[-46, -92], [-68, -86], [-88, -72, 1], [-64, -68], [-44, -72]]); ink(beak, 4); solid(beak, ['#5e3a12', '#a06f22', '#d9a441', '#f2cc74', '#ffedb8'], { puffy: .8, shine: .2 }); brush([[-84, -73], [-64, -78], [-48, -80]], 3);
      const body = blob([[-54, -86], [-44, -108], [-20, -114], [2, -102], [14, -80], [40, -58], [48, -34], [26, -14], [-6, -8], [-32, -18], [-42, -42], [-40, -62], [-52, -72]]); ink(body, 4.6); solid(body, FEATHER, { puffy: .8, shine: .34, tight: 8, rim: .9 });
      const wing = blob([[-14, -62], [14, -66], [44, -46], [72, -22, 1], [48, -22, 1], [42, -12, 1], [20, -20], [-8, -36]]); ink(wing, 3.8); solid(wing, FEATHER, { puffy: .7, shine: .3, tight: 8, rim: .9, bump: (u, v) => 1.2 * Math.sin((u + v) * .42) });
      const eye = oval(-30, -90, 9.5, 9.5, 24); ink(eye, 2.6); c.fillStyle = '#f7e9c4'; c.fill(eye.path); const pupil = oval(-32, -88, 4.4, 4.8, 16); c.fillStyle = INK; c.fill(pupil.path); brush([[-44, -98], [-32, -99], [-18, -94]], 6);
    });
  }
  /** His collar: straw round his neck like a ruff, and the coat turned up on either side of it. */
  function bust({ x = 206, y = 378, straw: much = 1, wind = 0, seed = 5, kite = false }) {
    if (!kite) within({ x, y }, () => {
      const side = k => {
        // the part that is turned up, and the edge of it, folded over towards him
        const s = blob([[k * 26, 18, 1], [k * 66, -10], [k * 108, -44], [k * 138, -80, 1], [k * 166, -44], [k * 160, 6], [k * 124, 42], [k * 14, 62, 1]]); ink(s, 5);
        solid(s, COAT, { puffy: .42, tint: cloth, shine: .08, rim: .6, dark: .04, bump: (u, v) => 2.2 * Math.sin((u * k + v * .7) * .11) });
        const fold = blob([[k * 34, 20, 1], [k * 68, -4], [k * 104, -36], [k * 138, -80, 1], [k * 134, -34], [k * 146, -18, 1], [k * 116, 6], [k * 118, 24, 1], [k * 78, 40], [k * 40, 50, 1]]); shadow(fold, k * 2, 6, 5, .5); ink(fold, 3.8); solid(fold, COAT, { puffy: .55, tint: cloth, shine: .12, rim: .5, dark: -.06 });
        for (const [u, v, a] of [[118, -42, 62], [96, -17, 48], [70, 6, 40]]) stitch(k * u, v, k * -a, 12, 3, '#d9d6ff', '#8f8cc9');
      };
      side(-1); side(1);
      within({ y: 34 }, () => { const s = blob([[-74, -34], [-30, -22], [30, -22], [74, -34], [92, 4], [52, 27], [0, 32], [-52, 27], [-92, 4]]); ink(s, 5); solid(s, COAT, { puffy: .5, tint: cloth, dark: .16, rim: .6 }); });
    }); else sail({ x, y });
    within({ x, y }, () => {
      const n = Math.round(15 * much); for (let pass = 0; pass < 2; pass++) for (let i = 0; i < n; i++) { const t = (i + .5) / n, a = lerp(170, 10, t) + (hash(i, seed + pass) - .5) * 16 + wind; stalk(Math.cos(a * RAD) * (pass ? 34 : 56), -6 + Math.sin(a * RAD) * 9 + pass * 4, a, (pass ? 46 : 58) * lerp(.75, 1.15, hash(i, seed + 7 + pass)), 11, { bend: (hash(i, seed + 3) - .5) * 34, point: hash(i, seed + 9 + pass) < .45 }); }
    });
  }

  /** And at the end, when there is nothing in him: two sticks and a rag. */
  function sail({ x, y }) {
    within({ x, y }, () => {
      const rag = blob([[-196, -66, 1], [-120, -40], [0, -30], [120, -40], [212, -72, 1], [176, -14], [184, 2, 1], [132, 24], [128, 40, 1], [70, 40], [40, 62, 1], [0, 52], [-34, 64, 1], [-70, 38], [-118, 42, 1], [-128, 22], [-176, 6, 1], [-164, -14]]), [mx, my] = put([0, 0]); ink(rag, 5);
      solid(rag, COAT, { puffy: .55, tint: cloth, shine: .1, rim: .6, bump: (u, v) => 5 * Math.sin(Math.atan2(v - my + 90, u - mx) * 15) });
      for (const k of [-1, 1]) for (const [u, v, a] of [[164, -34, 28], [138, -23, 20], [110, -17, 12]]) stitch(k * u, v, k * -a, 13, 3, '#d9d6ff', '#8f8cc9');
      const patch = blob([[-132, -12, 1], [-98, -20, 1], [-92, 14, 1], [-126, 20, 1]]); ink(patch, 3); solid(patch, MUSTARD, { puffy: .35, tint: cloth, shine: .05 }); for (const [u, v, a] of [[-131, 4, 0], [-94, -2, 0], [-116, -17, 80], [-110, 18, 80]]) stitch(u, v, a, 11, 2.8);
      // the stick he is stretched on, and what holds his cuffs to it
      for (const k of [-1, 1]) { const stick = blob([[k * 60, -44, 1], [k * (k > 0 ? 224 : 208), -88 - (k > 0 ? 6 : 0), 1], [k * (k > 0 ? 227 : 211), -76 - (k > 0 ? 6 : 0), 1], [k * 60, -30, 1]]); ink(stick, 4); solid(stick, WOOD, { puffy: .9, shine: .1, tint: (u, v) => .9 + .2 * noise(u / 14, v / 2.5) }); for (const o of [176, 186, 196]) stitch(k * (o + (k > 0 ? 8 : 0)), -72 - (o - 176) * .3 - (k > 0 ? 6 : 0), k * 74, 17, 4.4, '#e2c48e', '#a5814e'); }
    });
  }

  /** All of him. */
  function hank(k) {
    const { head, big, small, mouth: lips, hat: cap, hair = [], brows = [], bits = [], collar = {}, forms = [], creases = [], lines = [], flush = 0, pale = 0, nose = [222, 262], patch, over } = k;
    bust(collar);
    for (const h of hair) tuft(...h);
    const s = blob(head), w = weave(205, 250), size = Math.hypot(mat[0], mat[1]), lumps = forms.map(([x, y, rx, ry, up]) => [...put([x, y]), rx * size, ry * size, up]), cuts = creases.map(([w, deep, ...pts]) => ({ w: w * size, deep, pts: curve(pts, false, 7).map(put) })), [, top, , foot] = s.box;
    shadow(s, 2, 12, 9, .6); ink(s, 5);
    solid(s, SACK, {
      puffy: k.puffy ?? .74, shine: .07, tight: 10, rim: .42,
      bump: (x, y) => {
        let h = w.bump(x, y); for (const [fx, fy, rx, ry, up] of lumps) { const dx = (x - fx) / rx, dy = (y - fy) / ry, d = dx * dx + dy * dy; if (d < 6) h += up * Math.exp(-d); }
        for (const { w, deep, pts } of cuts) { let near = 1e9; for (let i = 1; i < pts.length; i++) { const [ax, ay] = pts[i - 1], bx = pts[i][0] - ax, by = pts[i][1] - ay, t = clamp(((x - ax) * bx + (y - ay) * by) / (bx * bx + by * by || 1)), dx = x - ax - bx * t, dy = y - ay - by * t, d = dx * dx + dy * dy; if (d < near) near = d; } near /= w * w; if (near < 9) h -= deep * (Math.exp(-near) - .5 * Math.exp(-near / 3.2)); }
        return h;
      },
      tint: (x, y) => w.tint(x, y) * (1 - .1 * pale),
    });
    if (flush) { c.save(); c.globalCompositeOperation = 'multiply'; c.clip(s.path); const g = c.createLinearGradient(0, top, 0, foot); g.addColorStop(0, `rgba(214,96,42,${flush})`); g.addColorStop(.75, 'rgba(230,150,80,0)'); c.fillStyle = g; c.fillRect(0, 0, CELL, CELL); c.restore(); }
    // his face is a piece by itself, and has been sewn on
    if (k.sewn) for (const side of k.sewn) { const run = curve(side, false, 10); brush(run, 3, INK, .75, true); for (let i = 4; i < run.length - 3; i += 7) { const [x, y] = run[i], [u, v] = run[i + 1]; stitch(x, y, Math.atan2(v - y, u - x) / RAD + 90, 15, 3.4); } }
    if (patch) within(patch, () => { const p = blob([[-24, -20, 1], [2, -24], [25, -18, 1], [22, 20, 1], [-4, 24], [-26, 19, 1]]); ink(p, 3.2); solid(p, PATCH, { puffy: .34, tint: cloth, shine: .05 }); for (const [u, v, a] of [[-25, -6, 0], [-24, 11, 0], [-10, 22, 90], [9, 21, 90], [24, 2, 0], [-8, -22, 90], [12, -21, 90]]) stitch(u, v, a, 12, 3); });
    for (const [w, alpha, ...pts] of lines) brush(pts, w, INK, alpha);
    if (lips) mouth(lips);
    for (const eye of [small, big]) if (eye?.seat) {
      // where it was: the sack has kept its colour under it, and there are the holes
      const [x, y, r, sewn] = eye.seat, o = oval(x, y, r, r * .94), [mx, my] = put([x, y]); solid(o, ['#6a4022', '#a87a48', '#e0c08a', '#f6e2b2', '#fff3d2'], { height: (u, v) => 5 * smooth(Math.hypot(u - mx, v - my) / r), bump: w.bump, tint: w.tint, shine: 0, rim: 0 }); c.save(); c.strokeStyle = INK; c.globalAlpha = .55; c.lineWidth = 2.6; c.stroke(o.path); c.restore();
      if (sewn) for (const a of [45, -45]) stitch(x, y, a, sewn, 9, '#4a4890', '#2b2858'); else for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const h = oval(x + u * r * .27, y + v * r * .25, 4.6, 4.2, 14); c.fillStyle = INK; c.fill(h.path); }
    }
    if (nose) within({ x: nose[0], y: nose[1], turn: nose[2] ?? 0, sx: nose[3] ?? 1, sy: nose[4] ?? 1 }, () => { const p = blob([[-4, -26], [14, -10], [31, 10], [24, 24], [2, 27], [-20, 22], [-25, 8], [-14, -10]]), v = weave(...put([0, 0]), 6.4, .8); shadow(p, 3, 9, 5, .55); ink(p, 3.8); solid(p, NOSE, { puffy: .86, bump: v.bump, tint: v.tint, shine: .18, rim: .15 }); for (const [u, v, a] of [[-17, -6, -42], [-23, 12, 10], [19, -8, 48]]) stitch(u, v, a, 12, 3); });
    for (const eye of [small, big]) if (eye) {
      if (eye.cord) { const hole = oval(eye.cord[0][0], eye.cord[0][1], 6, 5, 16); c.fillStyle = INK; c.fill(hole.path); thread(curve(eye.cord), 5); }
      if (!eye.gone) { button(eye); lids(eye); }
    }
    if (cap) hat(cap);
    // (his brows are worn over the hat: there is no telling what he thinks without them)
    for (const b of brows) brow(b);
    for (const [x, y, way, l, w = 11, bend = 12, point = false] of bits) stalk(x, y, way, l, w, { bend, point });
    if (over) over();
  }

  // --------------------------------------------------------------- the drawings --
  const CELS = (() => {
    const FULL = [[108, 98], [205, 78], [298, 96], [334, 158], [345, 232], [337, 306], [294, 356], [244, 384], [206, 391], [162, 384], [112, 358], [74, 304], [64, 232], [74, 156]];
    /** The same with nothing on it: a sack, with two corners to it. */
    const BARE = [[92, 132], [98, 92], [84, 58], [122, 62], [164, 50], [212, 54], [262, 44], [308, 36], [312, 76], [332, 142], [342, 226], [333, 302], [292, 356], [244, 384], [206, 391], [162, 384], [114, 358], [80, 302], [70, 232], [78, 172]];
    const at = { x: 24, y: -2, sx: .985, sy: .985 };
    const cheeks = [[7, 5, [84, 268], [80, 296], [96, 326]], [7, 5, [336, 216], [344, 246], [332, 276]]], neck = [[5, 4, [180, 390], [170, 376], [140, 362]], [5, 4, [230, 390], [244, 376], [272, 360]]];
    const seam = { over: () => { brush([[118, 104], [168, 116], [220, 112], [270, 96]], 4.4); for (const [x, y, a] of [[136, 109, 100], [158, 114, 94], [181, 116, 88], [204, 115, 84], [227, 112, 80], [249, 105, 74]]) stitch(x, y, a, 17, 3.6); } };

    /** His big eye is the left one, which is on the right of the picture: a pair of eyes, brows and all, laid out the other way about. */
    const about = (k, axis = 213) => {
      const x = v => 2 * axis - v, pts = l => l?.map(([u, v, c]) => [x(u), v, c ?? 0]), eye = e => e && { ...e, x: x(e.x), turn: -(e.turn ?? 0), slant: -(e.slant ?? 0), rise: -(e.rise ?? 0), cord: pts(e.cord), seat: e.seat && [x(e.seat[0]), ...e.seat.slice(1)] };
      return { ...k, big: eye(k.big), small: eye(k.small), brows: k.brows.map(b => ({ ...b, at: pts(b.at) })), nose: k.nose && [x(k.nose[0]) + 6, k.nose[1], -(k.nose[2] ?? 0), ...k.nose.slice(3)] };
    };
    const sly = {
      all: at, head: FULL, sewn: [[[104, 176], [92, 226], [92, 262]], [[334, 160], [340, 206], [337, 236]]], patch: { x: 92, y: 272, turn: -8, sx: .88, sy: .88 }, nose: [238, 262],
      hair: [[94, 172, 212, 122, 13, 86, 11.5, 21, { spread: 7 }], [322, 172, -32, 58, 11, 76, 11.5, 33, { spread: 7 }]],
      big: { x: 158, y: 214, r: 54, big: true, look: [9, 6], turn: 8, top: .3, slant: 9 }, small: { x: 294, y: 212, r: 36, look: [4, 4], turn: -14, top: .33, slant: -15 },
      brows: [{ at: [[222, 188], [168, 146], [92, 140]], seed: 3 }, { at: [[250, 186], [292, 164], [350, 126]], w: 24, seed: 8 }],
      mouth: { up: [[98, 300], [154, 318], [216, 320], [280, 300], [328, 250]], down: [[98, 300], [144, 348], [214, 366], [290, 336], [328, 250]], sew: 7 },
      forms: [[88, 284, 40, 34, 13], [330, 232, 26, 30, 12], [206, 362, 60, 24, 9], [160, 160, 60, 22, 7], [292, 166, 44, 20, 6]],
      creases: [...cheeks, ...neck], lines: [[5, .9, [80, 278], [84, 304], [102, 326]], [5, .9, [342, 230], [345, 252], [330, 278]]],
      hat: { x: 206, y: 112, turn: -7, sx: .94, sy: .86 }, collar: { y: 373 },
    };
    const shut = k => ({ ...k, big: { ...k.big, top: .6, slant: 4, sag: .3, low: .4 }, small: { ...k.small, top: .6, slant: -8, sag: .3, low: .4 } });
    const blink = { ...shut(sly), brows: [{ at: [[222, 194], [168, 156], [92, 150]], seed: 3 }, { at: [[250, 190], [292, 170], [350, 134]], w: 24, seed: 8 }] };

    const gloat = {
      ...sly, all: { x: 24, y: 52, sx: .895, sy: .895, turn: -8 }, head: [[108, 92], [205, 72], [298, 90], [334, 152], [350, 226], [346, 306], [306, 372], [250, 406], [206, 412], [156, 404], [100, 368], [66, 304], [62, 226], [74, 150]], nose: [240, 226, -6, 1, .92], patch: null,
      big: { ...sly.big, y: 186, look: [8, -4], top: .2, slant: 14, low: .3, rise: -6 }, small: { ...sly.small, y: 184, look: [3, -3], top: .22, slant: -18, low: .3, rise: 8 },
      brows: [{ at: [[222, 158], [170, 112], [94, 104]], seed: 3 }, { at: [[254, 156], [296, 130], [354, 90]], w: 24, seed: 8 }],
      mouth: { up: [[86, 252], [146, 274], [214, 276], [284, 256], [336, 206]], down: [[86, 252], [108, 344], [206, 390], [308, 336], [336, 206]], sew: 6, lip: 12 },
      forms: [[86, 236, 38, 30, 12], [336, 192, 24, 26, 11]], creases: [...neck.map(([w, d, ...p]) => [w, d, ...p.map(([x, y]) => [x, y + 18])])], lines: [[5, .9, [70, 236], [74, 256], [88, 276]], [5, .9, [348, 186], [352, 208], [340, 230]]],
      hat: { x: 200, y: 86, turn: -11, sx: .94, sy: .86, feather: -8 }, collar: { y: 385 },
    };

    const struck = {
      all: { x: 34, y: 24, sx: .9, sy: .9 }, head: [[70, 206], [120, 176], [206, 168], [292, 176], [344, 206], [380, 258], [376, 318], [324, 366], [250, 386], [206, 390], [160, 386], [88, 366], [36, 318], [32, 258]], puffy: .6, nose: [212, 276, 0, 1.25, .76], patch: null,
      hair: [[206, 190, 212, 328, 15, 104, 11.5, 14, { spread: 15 }], [60, 262, 206, 140, 7, 66, 11.5, 21, { spread: 10 }], [354, 262, -26, 40, 7, 66, 11.5, 33, { spread: 10 }]],
      big: { x: 92, y: 206, r: 56, big: true, look: [-6, -4], turn: -22, seat: [160, 256, 40], cord: [[160, 258], [140, 252], [112, 226]] }, small: { x: 340, y: 190, r: 38, look: [2, -3], turn: 24, seat: [274, 254, 27], cord: [[274, 256], [300, 246], [324, 212]] },
      brows: [{ at: [[180, 168], [140, 128], [86, 126]], seed: 3 }, { at: [[256, 164], [292, 126], [342, 128]], w: 24, seed: 8 }],
      mouth: { up: [[84, 332], [122, 306], [164, 326], [208, 304], [252, 326], [296, 304], [332, 328]], down: [[84, 332], [122, 344], [164, 364], [208, 344], [252, 364], [296, 344], [332, 328]], sew: 8, lip: 10 },
      forms: [[70, 330, 40, 26, 12], [346, 330, 40, 26, 12]], creases: [[6, 5, [120, 226], [160, 236], [204, 228], [250, 238], [300, 226]], [5, 4, [150, 206], [204, 214], [262, 206]], ...neck], lines: [[5, .85, [128, 222], [166, 232], [204, 226]], [5, .85, [214, 230], [256, 236], [292, 224]]],
      hat: { x: 214, y: 88, turn: 11, sx: .9, sy: .82, feather: -4 }, collar: { y: 375, seed: 9 },
      bits: [[16, 170, 206, 44, 7.5, 22, 1], [14, 96, 240, 46, 7.5, -20, 1], [388, 128, -52, 48, 7.5, 22, 1], [408, 226, 8, 36, 7.5, -22, 1], [22, 384, 158, 40, 7.5, 24, 1], [390, 386, 24, 42, 7.5, -24, 1]],
    };

    const worried = {
      all: { x: 32, y: 22, sx: .928, sy: .928 }, head: BARE, pale: .6, nose: [236, 262, 3, .95, 1], patch: { x: 98, y: 290, turn: -10, sx: .84, sy: .84 }, ...seam,
      hair: [[196, 66, 236, 300, 6, 74, 11, 5, { bend: 46, point: .8, spread: 14 }], [92, 184, 200, 140, 5, 66, 11, 21, { bend: 26 }], [320, 184, -16, 44, 4, 60, 11, 33, { bend: 26 }]],
      big: { x: 158, y: 214, r: 54, big: true, look: [15, 1], turn: 4, top: .2, slant: -15 }, small: { x: 294, y: 212, r: 36, look: [9, 1], turn: -4, top: .22, slant: 16 },
      brows: [{ at: [[216, 138], [168, 140], [98, 184]], n: 4, w: 22, seed: 5 }, { at: [[256, 140], [298, 140], [350, 176]], n: 4, w: 20, seed: 9 }],
      mouth: { up: [[122, 340], [160, 316], [206, 322], [254, 310], [304, 330]], down: [[122, 340], [162, 348], [208, 354], [258, 342], [304, 330]], sew: 6, lip: 9 },
      forms: [[104, 330, 34, 30, 8], [206, 366, 60, 20, 7]], creases: [[8, 7, [86, 246], [104, 282], [96, 320]], [8, 6, [334, 240], [318, 276], [326, 310]], [6, 4, [196, 78], [216, 98]], ...neck], lines: [[5, .85, [112, 306], [106, 326], [112, 348]], [5, .85, [318, 300], [324, 320], [316, 342]], [4, .6, [196, 140], [214, 132], [230, 142]]],
      collar: { y: 373, straw: .72 }, bits: [[26, 226, 100, 54, 7.5, -20, 1], [392, 262, 74, 52, 7.5, 22, 1]],
    };

    const furious = {
      ...sly, all: { x: 28, y: -10, sx: .955, sy: .955, turn: 3 }, flush: .62, nose: [238, 264, 0, 1.18, .94], patch: { x: 88, y: 280, turn: -8, sx: .84, sy: .84 },
      hair: [[96, 180, 232, 112, 17, 104, 11.5, 41, { spread: 6, point: 1, bend: 6 }], [322, 180, -52, 66, 15, 90, 11.5, 53, { spread: 6, point: 1, bend: 6 }]],
      big: { x: 158, y: 222, r: 54, big: true, look: [9, 9], turn: 12, top: .4, slant: 21, low: .1 }, small: { x: 294, y: 220, r: 36, look: [2, 5], turn: -18, top: .42, slant: -23, low: .1 },
      brows: [{ at: [[232, 214], [168, 168], [82, 118]], w: 31, seed: 13 }, { at: [[248, 212], [296, 168], [362, 104]], w: 29, seed: 18 }],
      mouth: { up: [[86, 338], [124, 302], [172, 312], [214, 306], [262, 310], [304, 294], [338, 316]], down: [[86, 338], [118, 368], [172, 362], [216, 368], [262, 360], [308, 358], [338, 316]], sew: 9, lip: 11 },
      forms: [[74, 300, 32, 34, 12], [340, 292, 24, 32, 12], [160, 176, 60, 22, 9], [292, 180, 44, 20, 8]],
      creases: [[7, 7, [86, 286], [100, 300], [92, 318]], [7, 7, [340, 270], [326, 286], [336, 304]], [6, 7, [232, 176], [236, 204], [232, 226]], [6, 6, [250, 180], [246, 204], [250, 224]]], lines: [[5, .9, [234, 184], [238, 206], [234, 226]], [5, .9, [70, 300], [82, 288], [96, 296]], [5, .9, [350, 280], [338, 270], [326, 278]]],
      hat: { x: 206, y: 124, turn: -3, sx: .97, sy: .84, feather: 4 },
    };

    const spent = {
      all: { x: 439, y: -34, sx: -1.03, sy: 1.03 }, head: [[92, 214], [100, 170], [138, 142], [184, 146], [226, 122], [284, 88], [348, 92], [386, 132], [372, 158], [336, 158], [318, 196], [320, 250], [336, 306], [334, 352], [286, 384], [206, 394], [124, 386], [72, 354], [66, 306], [84, 258]], puffy: .52, pale: 1, nose: [226, 276, 12, .9, .96],
      hair: [[366, 126, 20, 70, 3, 58, 10.5, 5, { bend: 50, point: 1 }], [150, 156, 250, 290, 2, 62, 10.5, 9, { bend: 60, point: 1, spread: 30 }], [80, 262, 178, 140, 2, 52, 10.5, 21, { bend: 40 }]],
      big: { x: 92, y: 346, r: 50, big: true, look: [2, 3], turn: 26, seat: [152, 224, 40], cord: [[152, 226], [164, 262], [122, 280], [104, 316]] }, small: { x: 284, y: 236, r: 34, look: [-1, 6], turn: 8, top: .52, slant: 17, low: .12, sag: .22 },
      brows: [{ at: [[204, 178], [160, 176], [106, 212]], n: 3, w: 16, seed: 5 }, { at: [[256, 190], [292, 184], [334, 210]], n: 3, w: 15, seed: 9 }],
      mouth: { up: [[168, 334], [204, 320], [246, 322], [290, 344]], down: [[168, 334], [198, 356], [244, 366], [290, 344]], sew: 5, lip: 9, loose: .36, slack: 7 },
      forms: [[152, 226, 30, 26, -10], [110, 350, 44, 34, 10], [306, 350, 40, 30, 10], [330, 116, 40, 24, 6]],
      creases: [[8, 9, [330, 160], [286, 150], [232, 166], [180, 158]], [7, 7, [318, 200], [282, 192], [240, 204]], [8, 8, [106, 190], [122, 230], [104, 280], [112, 312]], [7, 7, [326, 262], [306, 292], [318, 330]], [6, 5, [270, 100], [300, 122], [352, 122]], [6, 5, [184, 150], [196, 190], [188, 226]], ...neck],
      lines: [[5, .85, [334, 162], [290, 152], [240, 164]], [4.5, .75, [110, 196], [122, 228], [112, 256]], [4.5, .75, [324, 268], [310, 292], [316, 320]], [4, .6, [280, 100], [306, 118], [344, 120]]],
      collar: { y: 375, straw: .4 },
    };

    const wild = {
      all: { x: 32, y: 6, sx: .905, sy: .905 }, nose: [236, 226, -10, 1.05, .9],
      head: [[68, 170], [44, 128], [6, 96], [-14, 62], [32, 58], [84, 50], [132, 66], [190, 62], [262, 66], [316, 104], [344, 164], [354, 236], [342, 312], [300, 372], [248, 402], [206, 408], [156, 400], [104, 364], [74, 300], [66, 232]],
      hair: [[60, 104, 212, 160, 6, 62, 11, 5, { bend: 24, point: 1 }], [82, 222, 206, 164, 7, 84, 11, 21, { bend: 20, point: 1 }]],
      big: { x: 122, y: 150, r: 60, big: true, look: [6, -4], turn: -16, seat: [172, 214, 38], cord: [[174, 218], [164, 198], [140, 172]] }, small: { x: 296, y: 164, r: 44, look: [2, -4], turn: 8 },
      brows: [{ at: [[190, 70], [142, 42], [74, 62]], n: 4, w: 21, seed: 5 }, { at: [[262, 92], [304, 66], [352, 88]], n: 4, w: 20, seed: 9 }],
      mouth: { up: [[84, 262], [142, 266], [214, 262], [286, 246], [340, 208]], down: [[84, 262], [104, 350], [206, 392], [310, 342], [340, 208]], sew: 6, lip: 11, loose: .22 },
      forms: [[84, 240, 34, 26, 10], [340, 194, 22, 24, 10]], creases: [[7, 7, [30, 84], [84, 96], [140, 90]], [6, 6, [58, 130], [104, 122], [146, 104]], [6, 5, [196, 84], [216, 120], [220, 160]]], lines: [[5, .85, [30, 82], [76, 92], [120, 88]], [4.5, .7, [60, 128], [92, 122], [120, 112]]],
      collar: { x: 206, y: 385, straw: .5, kite: true, wind: 10 }, bits: [[24, 246, 186, 50, 7.5, 22, 1], [414, 90, 196, 52, 7.5, 22, 1], [408, 236, 188, 40, 7.5, -18, 1]],
    };

    // The same four, for when the hat is gone; and the end of it.
    const still = { ...gloat, all: { x: 26, y: 60, sx: .87, sy: .87, turn: -8 }, pale: .6, ...seam, head: BARE.map(([x, y, c]) => y > 340 ? [x + (x > 206 ? 8 : -8), y + 20, c] : [x, y - 12, c]), hat: null, hair: [[196, 52, 226, 300, 6, 66, 11, 5, { bend: 40, point: .8, spread: 14 }], [84, 166, 206, 140, 5, 66, 11, 21, { bend: 26 }], [332, 160, -22, 44, 4, 60, 11, 33, { bend: 26 }]], brows: gloat.brows.map((b, i) => ({ ...b, n: 4, w: i ? 20 : 22 })), collar: { y: 385, straw: .72 },
      over: () => within({ y: -30 }, seam.over) };
    const again = { ...struck, pale: .8, hat: null, head: [[58, 212], [34, 176], [78, 184], [140, 170], [206, 178], [272, 166], [338, 176], [384, 164], [358, 214], [380, 262], [376, 320], [324, 368], [250, 388], [206, 392], [160, 388], [88, 368], [36, 320], [32, 262]],
      all: { x: 34, y: 18, sx: .9, sy: .9 }, hair: [[206, 184, 206, 334, 11, 122, 11, 14, { spread: 16, point: .8, bend: 22 }], [54, 276, 206, 140, 4, 60, 11, 21, { spread: 10 }], [360, 276, -26, 40, 4, 60, 11, 33, { spread: 10 }]], brows: [{ at: [[186, 178], [150, 146], [104, 150]], n: 4, w: 21, seed: 3 }, { at: [[250, 172], [282, 140], [328, 146]], n: 4, w: 20, seed: 8 }], collar: { y: 375, straw: .6, seed: 9 },
      bits: [...struck.bits, [70, 70, 226, 60, 7.5, 22, 1], [336, 66, -50, 60, 7.5, -22, 1], [206, 40, -84, 40, 7.5, 22, 1]] };
    const nod = { ...shut(worried), brows: worried.brows.map(b => ({ ...b, at: b.at.map(([x, y]) => [x, y + 7]) })) };
    const over = {
      ...spent, all: { x: 420, y: 2, sx: -.93, sy: .93, turn: -5 }, nose: [218, 284, 16, .9, .96],
      hair: [[366, 126, 20, 70, 2, 54, 10.5, 5, { bend: 50, point: 1 }], [80, 262, 178, 140, 1, 48, 10.5, 21, { bend: 40 }]],
      big: { gone: true, seat: [148, 232, 46, 58] }, small: { gone: true, seat: [280, 238, 36, 45] },
      brows: [{ at: [[200, 170], [156, 172], [100, 208]], n: 3, w: 16, seed: 5 }, { at: [[254, 188], [290, 182], [330, 206]], n: 2, w: 12, seed: 9 }],
      mouth: { up: [[150, 352], [190, 330], [234, 334], [276, 362]], down: [[150, 352], [186, 364], [232, 372], [276, 362]], sew: 5, lip: 9, loose: .3, slack: 6 },
      collar: { y: 375, straw: .3 }, over: () => crow({ x: 176, y: 140, turn: -5 }),
    };
    return [sly, blink, gloat, struck, worried, furious, spent, wild, still, again, nod, over].map(k => k.all.sx < 0 ? k : about(k));
  })();

  /** One cel: he is drawn, given his outline and a little tooth, and brought down to size. */
  function cel(k) {
    const layer = surface(CELL * FINE, CELL * FINE); c = layer; c.setTransform(FINE, 0, 0, FINE, 0, 0); within(k.all ?? {}, () => hank(k));
    const line = surface(CELL * FINE, CELL * FINE), w = 3 * FINE; for (let i = 0; i < 40; i++) line.drawImage(layer.canvas, Math.cos(i * TAU / 40) * w, Math.sin(i * TAU / 40) * w + 1); line.globalCompositeOperation = 'source-in'; line.fillStyle = INK; line.fillRect(0, 0, 9999, 9999); line.globalCompositeOperation = 'source-over'; line.drawImage(layer.canvas, 0, 0);
    const out = surface(CELL, CELL); out.imageSmoothingQuality = 'high'; out.drawImage(line.canvas, 0, 0, CELL, CELL); const image = out.getImageData(0, 0, CELL, CELL), d = image.data;
    for (let i = 0; i < d.length; i += 4) { const p = i / 4, g = (hash(p % CELL, Math.floor(p / CELL)) - .5) * 9; for (let q = 0; q < 3; q++) d[i + q] = clamp(d[i + q] + g, 0, 255); if (d[i + 3] < 4) d[i] = d[i + 1] = d[i + 2] = d[i + 3] = 0; }
    out.putImageData(image, 0, 0); return out;
  }
  const rows = Math.ceil(CELS.length / COLS), sheet = surface(CELL * COLS, CELL * rows), margins = [];
  CELS.forEach((k, i) => {
    if (only && !only.includes(i)) return; const one = cel(k), d = one.getImageData(0, 0, CELL, CELL).data; const m = [CELL, CELL, CELL, CELL];
    for (let y = 0; y < CELL; y++) for (let x = 0; x < CELL; x++) if (d[(y * CELL + x) * 4 + 3]) [x, y, CELL - 1 - x, CELL - 1 - y].forEach((v, q) => { m[q] = Math.min(m[q], v); });
    margins[i] = m; sheet.drawImage(one.canvas, i % COLS * CELL, Math.floor(i / COLS) * CELL);
  });
  return { url: sheet.canvas.toDataURL('image/png'), margins };
}

/** The same picture in 256 colours, which is what the other sheets come in and a third of the weight. */
function indexed({ width, height, data }) {
  // (by how much of it is seen, so that the clear pixels are one colour and the rim keeps its own)
  const at = i => { const a = data[i + 3]; return [data[i] * a / 255, data[i + 1] * a / 255, data[i + 2] * a / 255, a]; }, seen = new Map();
  for (let i = 0; i < data.length; i += 4) if (data[i + 3]) { const v = at(i), key = (v[0] >> 3) << 18 | (v[1] >> 3) << 12 | (v[2] >> 3) << 6 | v[3] >> 4, had = seen.get(key); if (had) { had.n++; for (let q = 0; q < 4; q++) had.v[q] += v[q]; } else seen.set(key, { n: 1, v }); }
  const all = [...seen.values()].map(({ n, v }) => ({ n: Math.sqrt(n), v: v.map(c => c / n) })), boxes = [all], wide = box => { let best = 0, axis = 0; for (let q = 0; q < 4; q++) { let lo = 1e9, hi = -1e9; for (const { v } of box) { lo = Math.min(lo, v[q]); hi = Math.max(hi, v[q]); } if (hi - lo > best) { best = hi - lo; axis = q; } } return { axis, worth: best * Math.sqrt(box.reduce((sum, b) => sum + b.n, 0)) }; };
  const worth = [wide(all)];
  while (boxes.length < 255) { let k = 0; worth.forEach((w, i) => { if (w.worth > worth[k].worth && boxes[i].length > 1) k = i; }); const { axis } = worth[k], box = boxes[k].sort((a, b) => a.v[axis] - b.v[axis]), half = box.reduce((sum, b) => sum + b.n, 0) / 2; let sum = 0, cut = 0; while (cut < box.length - 2 && (sum += box[cut].n) < half) cut++; const two = box.splice(cut + 1); boxes.push(two); worth[k] = wide(box); worth.push(wide(two)); }
  let palette = boxes.map(box => box[0].v); const nearest = v => { let best = 1e9, k = 0; for (let i = 0; i < palette.length; i++) { const p = palette[i], d = (p[0] - v[0]) ** 2 + 1.6 * (p[1] - v[1]) ** 2 + (p[2] - v[2]) ** 2 + 2 * (p[3] - v[3]) ** 2; if (d < best) { best = d; k = i; } } return k; };
  for (let pass = 0; pass < 7; pass++) { const sums = palette.map(() => [0, 0, 0, 0, 0]); for (const { n, v } of all) { const s = sums[nearest(v)]; for (let q = 0; q < 4; q++) s[q] += v[q] * n; s[4] += n; } palette = palette.map((p, i) => sums[i][4] ? sums[i].slice(0, 4).map(c => c / sums[i][4]) : p); }
  const raw = Buffer.alloc((width + 1) * height), known = new Map(); let row = new Float32Array((width + 2) * 4), next = new Float32Array((width + 2) * 4);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4; if (!data[i + 3]) continue; const v = at(i).map((c, q) => c + (data[i + 3] === 255 && q < 3 ? row[(x + 1) * 4 + q] * .7 : 0)), key = v.reduce((k, c) => k * 128 + Math.max(0, Math.min(127, c >> 1)), 0); let k = known.get(key); if (k === undefined) known.set(key, k = nearest(v)); raw[y * (width + 1) + 1 + x] = k + 1;
      for (let q = 0; q < 3; q++) { const e = v[q] - palette[k][q]; row[(x + 2) * 4 + q] += e * .4375; next[x * 4 + q] += e * .1875; next[(x + 1) * 4 + q] += e * .3125; next[(x + 2) * 4 + q] += e * .0625; }
    }
    [row, next] = [next, row]; next.fill(0);
  }
  const crc = buffer => { let c = -1; for (const b of buffer) { c ^= b; for (let k = 0; k < 8; k++) c = c & 1 ? c >>> 1 ^ 0xedb88320 : c >>> 1; } return ~c >>> 0; };
  const chunk = (name, body) => { const b = Buffer.concat([Buffer.from(name), body]), l = Buffer.alloc(4), e = Buffer.alloc(4); l.writeUInt32BE(body.length); e.writeUInt32BE(crc(b)); return Buffer.concat([l, b, e]); };
  const head = Buffer.alloc(13); head.writeUInt32BE(width); head.writeUInt32BE(height, 4); head[8] = 8; head[9] = 3;
  const colours = [[0, 0, 0, 0], ...palette].map(([r, g, b, a]) => a ? [...[r, g, b].map(c => Math.round(Math.min(255, c * 255 / a))), Math.round(a)] : [0, 0, 0, 0]);
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', head), chunk('PLTE', Buffer.from(colours.flatMap(c => c.slice(0, 3)))), chunk('tRNS', Buffer.from(colours.map(c => c[3]))), chunk('IDAT', deflateSync(raw, { level: 9 })), chunk('IEND', Buffer.alloc(0))]);
}

const [, , out = fileURLToPath(new URL('../../public/boss-hud/hank.png', import.meta.url)), only] = process.argv;
const browser = await createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright').chromium.launch({ executablePath: process.env.CHROMIUM_PATH });
try {
  const page = await browser.newPage(); page.on('pageerror', e => { throw e; });
  const { url, margins } = await page.evaluate(paint, only?.split(',').map(Number));
  const sheet = indexed(PNG.sync.read(Buffer.from(url.slice(url.indexOf(',') + 1), 'base64'))); await writeFile(out, sheet); console.log(`${out}: ${Math.round(sheet.length / 1024)} KB`); margins.forEach((m, i) => m && console.log(`cel ${i}: clear of the edge by ${m.join(', ')} (left, top, right, foot)`));
  if (margins.some(m => m && Math.min(...m) < 5)) throw new Error('a cel runs into the next one');
} finally { await browser.close(); }
