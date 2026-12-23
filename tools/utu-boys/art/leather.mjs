// THE GANG'S LEATHER WORK, drawn: what is laced, woven, studded and worn on their cuts and trousers, on the sheets of
// src/boss/utuInk.ts. Everything here is plain outlines, so it stays sharp and costs a few kilobytes.
//
// The trunk's sheet goes once round him: its middle is the middle of his back, a quarter and three quarters of the way
// along are his sides under the arms (his left, his right), and its two edges meet down his front, where the cut is open.
import { clamp, lerp, smooth } from '../sdf.mjs';

export const GANG = '#84d20f', GANG_DARK = '#336d10', BLACK = '#0d0b0e', STEEL = '#c9ced8', SHINE = '#f4f6fa', SHADE = '#5a5f6b', WORN = '#6b5a55', SEAM = '#4a4044';
const n1 = v => Math.round(v * 10) / 10;
const hash = (a, b = 0) => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
export const line = (pts, stroke, width, more = {}) => ({ d: 'M' + pts.map(p => `${n1(p[0])} ${n1(p[1])}`).join('L'), stroke, width: n1(width), ...more });
export const shape = (pts, fill, more = {}) => ({ d: 'M' + pts.map(p => `${n1(p[0])} ${n1(p[1])}`).join('L') + 'Z', fill, ...more });
export const disc = (x, y, r, fill, more = {}) => ({ d: `M${n1(x - r)} ${n1(y)}a${n1(r)} ${n1(r)} 0 1 0 ${n1(r * 2)} 0a${n1(r)} ${n1(r)} 0 1 0 ${n1(-r * 2)} 0Z`, fill, ...more });
/** Many small things of one colour are one outline. */
export const joined = (layers) => { const out = []; for (const l of layers) { const last = out.at(-1); if (last && last.fill === l.fill && last.stroke === l.stroke && last.width === l.width && last.group === l.group) last.d += l.d; else out.push({ ...l }); } return out; };

/** A stud: a small chrome pyramid. */
const stud = (x, y, r) => [disc(x + r * .14, y + r * .3, r * 1.12, BLACK), disc(x, y, r, SHADE), disc(x - r * .1, y - r * .12, r * .8, STEEL), disc(x - r * .3, y - r * .36, r * .3, SHINE)];
/** An eyelet. */
const eyelet = (x, y, r) => [disc(x, y, r, STEEL), disc(x, y, r * .5, BLACK)];
/** A thong laced to and fro across a slit from (x, y0) to (x, y1), `half` to either side of it. */
function laced(x, y0, y1, half, rungs, slit, thick) {
  const out = [shape([[x - half * .55, y0], [x + half * .55, y0], [x + half * .55, y1], [x - half * .55, y1]], slit)], at = i => lerp(y0, y1, (i + .5) / rungs), low = [], top = [], holes = [];
  for (let i = 0; i < rungs; i++) { for (const s of [-1, 1]) holes.push(...eyelet(x + s * half, at(i), thick * .62)); if (i + 1 < rungs) for (const s of [-1, 1]) { const a = [x + s * half, at(i)], b = [x - s * half, at(i + 1)]; low.push(line([a, b], GANG_DARK, thick * 1.5)); top.push(line([a, b], GANG, thick)); } }
  return [...out, ...low, ...top, ...holes.filter(l => l.fill === STEEL), ...holes.filter(l => l.fill === BLACK)];
}
/** A zip: its tape in the gang's colour, its teeth, and the slider. */
function zip(a, b, w) {
  const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), u = [dx / l, dy / l], v = [-u[1], u[0]], at = (s, t) => [a[0] + u[0] * s + v[0] * t, a[1] + u[1] * s + v[1] * t], teeth = [];
  for (let s = w; s < l - w; s += w * .62) teeth.push(line([at(s, -w * .42), at(s, w * .42)], STEEL, w * .26, { cap: 'butt' }));
  return [shape([at(-w * .4, -w * 1.25), at(l + w * .4, -w * 1.25), at(l + w * .4, w * 1.25), at(-w * .4, w * 1.25)], BLACK), shape([at(0, -w * .92), at(l, -w * .92), at(l, w * .92), at(0, w * .92)], GANG_DARK), ...joined(teeth), shape([at(l - w * 1.6, -w * .75), at(l - w * .1, -w * .5), at(l - w * .1, w * .5), at(l - w * 1.6, w * .75)], STEEL), line([at(l - w * .8, 0), at(l + w * 1.6, w * .9)], STEEL, w * .5)];
}
/** Leather that has been over the road more than once: pale scuffs, thickest where it bends. */
function scuffs(n, W, H, seed, where) { const out = []; for (let i = 0; i < n; i++) { const x = hash(i, seed) * W, y = hash(i, seed + 1) * H; if (!where(x / W, y / H)) continue; const l = (.004 + .012 * hash(i, seed + 2)) * W, a = (hash(i, seed + 3) - .5) * 1.4; out.push(line([[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l * .7]], WORN, 1 + 2 * hash(i, seed + 4))); } return out; }

/** What is on one koala's cut, belt and trousers. `m`: his body map; `shapeOf`: width over height of each sheet; `tags`:
 * the cloth badges on his front, [x, y, h, drawing] with x, y their middles on the sheet (0..1) and h their height. */
export function leather(b, m, shapeOf, tags = []) {
  const W0 = b.barrel, brute = b.name === 'Brute', lash = b.name === 'Lash', torch = b.name === 'Torch';
  const H = 1000, W = Math.round(H * shapeOf('vest')), neck = m.trunk.y, low = m.trunk.x, v = y => (neck - y) / (neck - low) * H, u = k => k * W;
  const px = H / (neck - low); // (units a metre, up and down)
  const waistY = b.waist * .28, hem = lash ? b.waist * .62 : b.waist * (brute ? .6 : .5), chest = b.waist + b.chest, top = v(neck - .12 * b.neck), foot = v(hem);
  const vest = [];
  // Seams: over the shoulders, down the back in two curves, and round the hem, each with its stitches.
  for (const s of [-1, 1]) for (const [pts, w] of [[[[.5 + s * .135, 0], [.5 + s * .142, .3], [.5 + s * .16, .62], [.5 + s * .166, 1]], 1]]) { const p = pts.map(([x, t]) => [u(x), lerp(top, foot, t)]); vest.push(line(p, BLACK, 9), line(p.map(q => [q[0] + s * 9, q[1]]), SEAM, 3.4)); }
  vest.push(line([[0, foot - 16], [W, foot - 16]], BLACK, 7), line([[0, foot - 26], [W, foot - 26]], SEAM, 3.2));
  // Laced up both sides, under the arms.
  for (const k of [.25, .75]) vest.push(...laced(u(k), v(chest - .12 * b.chest), foot - 34, .085 * W0 * px, lash ? 7 : 6, brute || torch ? '#8f898c' : '#8b97a8', .042 * W0 * px));
  // What is on the fronts: woven strips on the lanky one, a slanted zip on each side of the others.
  if (lash) {
    const cells = [], lights = []; const size = .115 * W0 * px;
    for (const [from, to] of [[.045, .212], [.788, .955]]) { const x0 = u(from), x1 = u(to), cols = Math.round((x1 - x0) / size), rows = Math.round((foot - 40 - top - 30) / size), dx = (x1 - x0) / cols, dy = (foot - 40 - top - 30) / rows;
      for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { const x = x0 + i * dx, y = top + 30 + j * dy, over = (i + j) % 2, p = 2.6; if (over) { cells.push([[x + p, y + p * .2], [x + dx - p, y + p * .2], [x + dx - p, y + dy - p * .2], [x + p, y + dy - p * .2]]); lights.push([[x + dx * .3, y + dy * .2], [x + dx * .3, y + dy * .8]]); } else { cells.push([[x - p * .2, y + p], [x + dx + p * .2, y + p], [x + dx + p * .2, y + dy - p], [x - p * .2, y + dy - p]]); lights.push([[x + dx * .2, y + dy * .3], [x + dx * .8, y + dy * .3]]); } } }
    for (const [from, to] of [[.045, .212], [.788, .955]]) vest.push(shape([[u(from), top + 24], [u(to), top + 24], [u(to), foot - 38], [u(from), foot - 38]], BLACK));
    vest.push(...joined(cells.map(c => shape(c, '#332a2f'))), ...joined(lights.map(c => line(c, '#6a5c63', 4))));
  } else for (const s of [-1, 1]) { const at = (k, y) => [u(s < 0 ? k : 1 - k), v(y)]; vest.push(...zip(at(brute ? .152 : .13, hem + .2 * W0), at(brute ? .222 : .215, hem + .36 * W0), .042 * W0 * px)); }
  vest.push(...joined(scuffs(260, W, H, 11, (x, y) => y * H > top && y * H < foot && (Math.abs(x - .5) > .15 || y * H > foot - 60 || y * H < top + 40))));
  for (const [x, y, h, d] of tags) { const k = h * px / d.view[1]; for (const l of d.layers) vest.push({ ...l, d: moved(l.d, u(x) - d.view[0] * k / 2, v(y) - d.view[1] * k / 2, k), width: l.width && n1(l.width * k) }); }
  // The belt: it hangs lower in front, and it is studded all the way round.
  const round = m.trunk.z / Math.PI, beltY = a => v(waistY - .02 + .12 * Math.cos(a) * round * .95), r = (brute ? .062 : .055) * W0 * px, count = brute ? 44 : lash ? 30 : 36, studs = [];
  for (let i = 0; i < count; i++) { const k = (i + .5) / count, a = (k - .5) * Math.PI * 2, x = u(k), y = beltY(a); if (Math.abs(k - .5) > .47) continue; if (brute) studs.push(...stud(x, y - r * 1.15, r * .82), ...stud(x + W / count / 2, y + r * 1.05, r * .82)); else studs.push(...stud(x, y, r)); }
  vest.push(...joined([BLACK, SHADE, STEEL, SHINE].flatMap(c => studs.filter(l => l.fill === c))));
  // Trousers, rolled out from the outer seam (the middle of the sheet), hip to ankle.
  const LW = Math.round(1000 * shapeOf('leg')), leg = [], lm = 1000 / (m.leg.y - m.leg.z), th = .034 * W0 * lm;
  leg.push(line([[LW * .5 - .16 * W0 * lm, 0], [LW * .5 - .13 * W0 * lm, 760]], SEAM, 4), line([[LW * .5 + .16 * W0 * lm, 0], [LW * .5 + .13 * W0 * lm, 760]], SEAM, 4));
  if (torch) for (let i = 0; i < 7; i++) { const y = 60 + i * 96, R = .075 * W0 * lm; leg.push(line([[LW * .5 - R * .2, y + R], [LW * .5 - R * .7, y + R * 2.4]], GANG, th * .8), line([[LW * .5 + R * .2, y + R], [LW * .5 + R * .7, y + R * 2.4]], GANG, th * .8), disc(LW * .5 + 2, y + 4, R * 1.1, BLACK), disc(LW * .5, y, R, SHADE), disc(LW * .5 - 1, y - 1, R * .84, STEEL), disc(LW * .5, y, R * .3, BLACK), disc(LW * .5 - R * .4, y - R * .4, R * .2, SHINE)); }
  else leg.push(...laced(LW * .5, 24, 730, .085 * W0 * lm, lash ? 13 : 8, brute ? '#8f898c' : '#8b97a8', th * 1.05));
  leg.push(...joined(scuffs(90, LW, 1000, 47, (x, y) => y < .75 && Math.abs(x - .5) > .1)));
  const out = { vest: { view: [W, H], layers: vest }, leg: { view: [LW, 1000], layers: leg } };
  if (lash) { // A singlet of net: big diamonds, knotted where they meet, bound at the neck.
    const CW = 1000, CH = Math.round(1000 / shapeOf('chest')), step = .15 * W0 * CW / (m.chest.x * 2), lines = [], knots = [];
    for (let i = -Math.ceil(CH / step / 1.5); i < CW / step + 1; i++) { lines.push(line([[i * step, 0], [i * step + CH / 1.5, CH]], '#17131a', step * .2)); lines.push(line([[CW - i * step, 0], [CW - i * step - CH / 1.5, CH]], '#17131a', step * .2)); }
    for (let j = 0; j * step * .75 < CH; j++) for (let i = 0; i < CW / step + 1; i++) knots.push(disc((i + (j % 2 ? .5 : 0)) * step, j * step * .75, step * .17, '#17131a'));
    out.chest = { view: [CW, CH], layers: [...joined(lines)] };
  }
  return out;
}

/** An outline moved and scaled: every kind of command it can have. */
export function moved(d, dx, dy, k) {
  const size = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
  return d.replace(/([MLHVCSQTAZ])([^MLHVCSQTAZ]*)/gi, (_, c, rest) => {
    const up = c.toUpperCase(), rel = c !== up, nums = (rest.match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/gi) ?? []).map(Number), n = size[up]; if (!n) return c;
    return c + nums.map((v, i) => { const j = i % n; let o = v * k; if (up === 'A') { if (j === 2 || j === 3 || j === 4) return v; if (j < 2) return n1(o); if (!rel) o += j === 5 ? dx : dy; return n1(o); } if (!rel) o += up === 'H' ? dx : up === 'V' ? dy : j % 2 ? dy : dx; return n1(o); }).join(' ');
  });
}

/** The box a few outlines lie in, near enough: left, top, width, height. */
export function bounds(layers) {
  const lo = [1e9, 1e9], hi = [-1e9, -1e9], size = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };
  for (const l of layers) {
    let at = [0, 0], start = [0, 0]; const w = l.stroke ? (l.width ?? 1) / 2 : 0, see = p => { for (const i of [0, 1]) { lo[i] = Math.min(lo[i], p[i] - w); hi[i] = Math.max(hi[i], p[i] + w); } };
    for (const [, c, rest] of l.d.matchAll(/([MLHVCSQTAZ])([^MLHVCSQTAZ]*)/gi)) {
      const up = c.toUpperCase(), rel = c !== up, nums = (rest.match(/-?(?:\d+\.?\d*|\.\d+)(?:e-?\d+)?/gi) ?? []).map(Number), n = size[up]; if (!n) { at = [...start]; continue; }
      for (let i = 0; i + n <= nums.length; i += n) {
        const q = nums.slice(i, i + n), base = rel ? at : [0, 0];
        if (up === 'H') at = [q[0] + base[0], at[1]]; else if (up === 'V') at = [at[0], q[0] + base[1]]; else if (up === 'A') { const to = [q[5] + base[0], q[6] + base[1]], mid = [(at[0] + to[0]) / 2, (at[1] + to[1]) / 2], r = Math.hypot(to[0] - at[0], to[1] - at[1]) < q[0] * 1.98 ? 0 : q[0]; see([mid[0] - r, mid[1] - r]); see([mid[0] + r, mid[1] + r]); at = to; }
        else { for (let k = 0; k < n; k += 2) see([q[k] + base[0], q[k + 1] + base[1]]); at = [q[n - 2] + base[0], q[n - 1] + base[1]]; }
        see(at); if (up === 'M' && i === 0) start = [...at];
      }
    }
  }
  return [lo[0], lo[1], hi[0] - lo[0], hi[1] - lo[1]].map(n1);
}
