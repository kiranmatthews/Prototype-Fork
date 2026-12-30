// How the volcano looks: paint, light, sky and the drawing of lava. Runs in Node and in the page.
//
// One rule carries the whole course: WARM LIGHT KILLS, COOL LIGHT HELPS. Lava, vents and cracks glow orange. Edges,
// checkpoints, hoops and the way on glow ice blue. Nothing safe glows warm. Everything here was photographed in the game
// before it was used: the level is bright light on dark paint, so that crates, fruit and the rider keep their own colours.
import { clamp, range } from '../ripcord-river-greybox/kit.mjs';

const r3 = v => { const r = Math.round(v * 1000) / 1000; return r === 0 ? 0 : r; };
const lin = v => v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4;
/** Vertex colours are linear light; the hex is what a paint is called. */
export const rgb = hex => { const n = parseInt(hex.slice(1), 16); return [n >> 16 & 255, n >> 8 & 255, n & 255].map(v => r3(lin(v / 255))); };
export const blend = (a, b, t) => a.map((v, i) => r3(v + (b[i] - v) * t));

/** One job to a colour. */
export const PAINT = {
  floor: '#c9c3d0', step: '#ffecbe', step2: '#eed7a4',                         // road; rock to climb
  rock: '#434672', rockLow: '#2c2e4e', rockHigh: '#666c9c', shelf: '#2b2a48',  // rock that only stops him; the mountain from its foot up
  glow: '#8a3f3a', rim: '#b4583c', throat: '#d8571c',                          // rock near fire: no place to land
  lava: '#e8430c', hot: '#ff981c', crust: '#2e1018',
  edge: '#9be6ff', mark: '#7df9ff', stripe: '#eaf6ff', safe: '#8fd8ff',        // light that helps
  moving: '#12a6b4', crumble: '#80606c', spring: '#4fdc6c', hurt: '#e8389c', door: '#6f5bff',
  dark: '#15142c', horizon: '#4a1f3c',
};
/** What `Site` in kit.mjs calls its colours. */
export const SITE_COLOURS = { floor: PAINT.floor, rock: PAINT.rock, mountain: PAINT.rockLow, lava: PAINT.lava, cue: PAINT.mark, grind: PAINT.edge, moving: PAINT.moving, hurt: PAINT.hurt, safe: PAINT.safe };

export const ATMOSPHERE = {
  backdrop: 'fog', fogEnabled: true, fogNear: 90, fogFar: 1100, fogColor: PAINT.horizon, ambientSky: '#bcc0ea', ambientGround: '#d8744a', ambientIntensity: 1.7,
  sunDirection: [.45, .8, .4], sunColor: '#dde2ff', sunIntensity: 1.7, fillColor: '#ff9a6a', fillIntensity: .4, shadowStrength: .6, drawDistance: 2000,
  fallbackRidges: false, fallbackTop: '#070a29', fallbackBottom: '#472450', fallbackFog: PAINT.horizon, fallbackStars: true, fallbackSunColor: null,
};
/** How much of each channel a paint that faces up keeps in that light. */
const topLight = A => { const s = Math.hypot(...A.sunDirection), k = Math.max(0, A.sunDirection[1] / s), f = 25 / Math.hypot(30, 25, 20), [sky, sun, fill] = [A.ambientSky, A.sunColor, A.fillColor].map(rgb);
  return [0, 1, 2].map(i => (sky[i] * A.ambientIntensity + sun[i] * A.sunIntensity * k + fill[i] * A.fillIntensity * f) / Math.PI); };

/** Something that shines: the colour named is the colour seen. Nobody stands on it or is stopped by it. */
export const shine = hex => ({ color: '#000000', emissive: hex, solid: false, castShadow: false });
/** Lava that kills whoever touches it from above. (Upright it does nothing: a fall needs a `pit` box in it.) */
export const deadly = hex => ({ color: '#000000', emissive: hex, lethal: true, edgeGrinding: false, castShadow: false });

/** A faceted mesh from triangles [[p, p, p, colour?], …]: each face keeps one flat colour. */
export function facets(tris, extra = {}, at = tris[0][0].map(Math.round)) {
  const vertices = [], colors = []; let painted = false;
  for (const [a, b, c, col] of tris) for (const q of [a, b, c]) { vertices.push(...q.map((v, i) => r3(v - at[i]))); if (col) { painted = true; colors.push(...col); } }
  return { t: 'mesh', p: at, vertices, ...(painted ? { colors } : {}), tex: 'solid', ...extra };
}
/** The same as several components where it is more than one may hold. */
export const facetsIn = (nm, tris, extra, at) => Array.from({ length: Math.ceil(tris.length / 1300) }, (_, i) => ({ nm: `${nm}${i ? ` ${i + 1}` : ''}`, ...facets(tris.slice(i * 1300, (i + 1) * 1300), extra, at) }));
/** A strip between two polylines of the same length, facing up when `right` is on the right of the way along them. */
export function strip(left, right, extra = {}, colours) {
  const at = left[0].map(Math.round), vertices = [], indices = [], colors = [];
  left.forEach((l, i) => { for (const q of [l, right[i]]) { vertices.push(...q.map((v, k) => r3(v - at[k]))); if (colours) colors.push(...colours[i]); } if (i) { const n = 2 * i; indices.push(n - 2, n - 1, n, n - 1, n + 1, n); } });
  return { t: 'mesh', p: at, vertices, indices, ...(colours ? { colors } : {}), tex: 'solid', ...extra };
}
export const rng = seed => { let s = seed | 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };

// --- blocks that keep their paint while they move ---------------------------------------------------------------------
/**
 * The body of a plain block with its own colours: a mover is drawn as blue riveted metal unless it brings its geometry. `top` its upper
 * face, `lip` a line `line` metres wide round the edge of it, `marks` flat pieces [hex, [x, z], [x, z], …] lying on it.
 */
export function painted([w, h, d], { side = PAINT.moving, top = side, lip, line = .22, marks = [] } = {}) {
  const X = w / 2, Y = h / 2, Z = d / 2, V = [], C = [], I = [], face = (q, hex) => { const n = V.length / 3, c = rgb(hex); q.forEach(v => { V.push(...v.map(r3)); C.push(...c); }); I.push(n, n + 1, n + 2, n, n + 2, n + 3); };
  face([[-X, Y, Z], [X, Y, Z], [X, Y, -Z], [-X, Y, -Z]], top);
  face([[-X, -Y, Z], [X, -Y, Z], [X, Y, Z], [-X, Y, Z]], side); face([[X, -Y, Z], [X, -Y, -Z], [X, Y, -Z], [X, Y, Z]], side);
  face([[X, -Y, -Z], [-X, -Y, -Z], [-X, Y, -Z], [X, Y, -Z]], side); face([[-X, -Y, -Z], [-X, -Y, Z], [-X, Y, Z], [-X, Y, -Z]], side); face([[-X, -Y, -Z], [X, -Y, -Z], [X, -Y, Z], [-X, -Y, Z]], side);
  const y = Y + .02, edges = lip ? [[lip, [-X, Z], [X, Z], [X, Z - line], [-X, Z - line]], [lip, [-X, -Z + line], [X, -Z + line], [X, -Z], [-X, -Z]], [lip, [-X, Z - line], [-X + line, Z - line], [-X + line, -Z + line], [-X, -Z + line]], [lip, [X - line, Z - line], [X, Z - line], [X, -Z + line], [X - line, -Z + line]]] : [];
  for (const [hex, ...pts] of [...edges, ...marks]) {
    const n = V.length / 3, c = rgb(hex); for (const [x, z] of pts) { V.push(r3(x), r3(y), r3(z)); C.push(...c); }
    const area = pts.reduce((s, [x, z], i) => { const [u, v] = pts[(i + 1) % pts.length]; return s + x * v - u * z; }, 0);
    for (let i = 1; i + 1 < pts.length; i++) I.push(n, ...(area < 0 ? [n + i, n + i + 1] : [n + i + 1, n + i]));
  }
  return { s: [w, h, d], vertices: V, colors: C, indices: I, grindTopTriangles: 2, tex: 'solid', color: '#ffffff' };
}
/** Glowing cracks over a slab that will not hold, w wide and d deep. */
export const cracks = (w, d, hex = PAINT.hot) => { const L = (a, b, t = .07) => { const n = Math.hypot(b[0] - a[0], b[1] - a[1]), x = -(b[1] - a[1]) / n * t, z = (b[0] - a[0]) / n * t; return [hex, [a[0] - x, a[1] - z], [b[0] - x, b[1] - z], [b[0] + x, b[1] + z], [a[0] + x, a[1] + z]]; }, W = w / 2, D = d / 2;
  return [L([-W, -D * .35], [-W * .25, -D * .1]), L([-W * .25, -D * .1], [W * .2, -D * .55]), L([W * .2, -D * .55], [W, -D * .3]), L([-W * .25, -D * .1], [-W * .05, D * .45]), L([-W * .05, D * .45], [-W * .5, D]), L([-W * .05, D * .45], [W * .55, D * .3]), L([W * .55, D * .3], [W, D * .7])]; };
/** Two arrow heads along x or z for a slab that travels that way. */
export const arrows = (w, d, axis = 'x', hex = PAINT.stripe) => { const A = (axis === 'x' ? w : d) / 2, s = Math.min(w, d) * .17, f = (a, b) => axis === 'x' ? [a, b] : [b, a]; return [1, -1].map(k => [hex, f(k * (A - .35), 0), f(k * (A - .35 - s), s), f(k * (A - .35 - s), -s)]); };

// --- lava -------------------------------------------------------------------------------------------------------------
/**
 * A river of lava down a list of [x, y, z, width] points: its sheet, a hotter thread down the middle and a flickering rim on both banks.
 * `kills` makes the sheet deadly; crust and gushes come on top of it.
 */
export function river(nm, points, { kills = false, thread = .3, rim = 1.2, lift = 0, hex = PAINT.lava, hot = PAINT.hot, extra = {} } = {}) {
  const side = points.map((p, i) => { const a = points[Math.max(0, i - 1)], b = points[Math.min(points.length - 1, i + 1)], dx = b[0] - a[0], dz = b[2] - a[2], n = Math.hypot(dx, dz) || 1; return [-dz / n, dx / n]; });
  const edge = (f, up) => points.map(([x, y, z, w], i) => [x + side[i][0] * f(w), y + lift + up, z + side[i][1] * f(w)]);
  // (`side` points to the right of the way down it, x east and z south)
  const L = edge(w => -w / 2, 0), R = edge(w => w / 2, 0), foam = { tex: 'custard-foam', color: hot, opacity: 1, solid: false }, across = (a, b) => ({ uvs: points.flatMap((_, i) => [i, a, i, b]) }); // (v runs from 0 at the bank to 1 in the lava)
  return [
    { ...strip(L, R, { ...(kills ? deadly(hex) : shine(hex)), ...extra }), nm },
    { ...strip(edge(w => -w * thread / 2, .06), edge(w => w * thread / 2, .06), { ...shine(hot), ...extra }), nm: `${nm} · hot` },
    ...(rim ? [{ ...strip(edge(w => w / 2 - rim, .12), edge(w => w / 2, .12)), ...foam, ...across(1, 0), ...extra, nm: `${nm} · rim` }, { ...strip(edge(w => -w / 2, .12), edge(w => -w / 2 + rim, .12)), ...foam, ...across(0, 1), ...extra, nm: `${nm} · rim` }] : []),
  ];
}
/** A flat pool from its outline [[x, z], …] at height y, cut into a fan round its middle. */
export function pool(nm, outline, y, { kills = false, hex = PAINT.lava, extra = {} } = {}) {
  const n = outline.length, cx = outline.reduce((a, p) => a + p[0], 0) / n, cz = outline.reduce((a, p) => a + p[1], 0) / n, area = outline.reduce((a, [x, z], i) => { const [u, v] = outline[(i + 1) % n]; return a + x * v - u * z; }, 0), ring = area < 0 ? outline : [...outline].reverse();
  return { nm, ...facets(ring.map(([x, z], i) => { const [u, v] = ring[(i + 1) % n]; return [[cx, y, cz], [x, y, z], [u, y, v]]; }), { ...(kills ? deadly(hex) : shine(hex)), ...extra }) };
}
/** Dark plates of crust over a pool or a ring, on one wheel that turns about `at`: between r0 and r1 metres from it, `degrees` a second. */
export function crust(nm, at, r0, r1, { plates = 120, degrees = .8, hex = PAINT.crust, size = [1.2, 3.6], seed = 3 } = {}) {
  const rand = rng(seed), t = [];
  for (let i = 0; i < plates; i++) { const a = rand() * 6.283, q = Math.sqrt(r0 * r0 + rand() * (r1 * r1 - r0 * r0)), x = Math.sin(a) * q, z = Math.cos(a) * q, r = size[0] + rand() * (size[1] - size[0]), k = 5 + (rand() * 3 | 0), o = rand() * 6;
    for (let j = 0; j < k; j++) { const f = v => [x + Math.cos(v) * r * (1 + .25 * Math.sin(v * 3 + o)), 0, z + Math.sin(v) * r]; t.push([[x, 0, z], f(o + (j + 1) / k * 6.283), f(o + j / k * 6.283)]); } }
  return facetsIn(nm, t, { color: hex, solid: false, castShadow: false, turning: { axis: [0, 1, 0], speed: degrees } }, [0, 0, 0]).map(m => ({ ...m, p: at.map(r3) }));
}
/** Heat over a sheet: three faint copies of it, higher and fainter. Only for places he looks into from above. */
export const haze = (nm, outline, y) => [[.8, .34], [2.4, .2], [4.8, .12]].map(([up, opacity]) => pool(nm, outline, y + up, { extra: { opacity } }));
/** An additive halo. With `light` it is one of the red lamps of the level: the two nearest the camera shine. Keep it 8 m off the road. */
export function halo(nm, at, w, h, { yaw = 0, opacity = .6, light, reach = 60, extra = {} } = {}) {
  const X = w / 2, Y = h / 2; return { t: 'mesh', nm, p: at.map(r3), yaw, vertices: [-X, -Y, 0, X, -Y, 0, X, Y, 0, -X, Y, 0], indices: [0, 1, 2, 0, 2, 3], uvs: [0, 0, 1, 0, 1, 1, 0, 1], tex: 'nightworks-heat', opacity, solid: false, doubleSided: true, ...(light ? { color: '#ff6a2a', amp: light, radius: reach, to: at.map(r3) } : {}), ...extra };
}
/** The smoke over the crater. It rises from `at`; `size` 40 suits a mouth 90 m wide. The mesh itself is a splinter nobody sees; without it the red lamps stay dark. */
export const smoke = (at, size = 40) => ({ t: 'mesh', nm: 'Smoke over the crater', p: [at[0], at[1] - 30, at[2]], vertices: [0, 0, 0, .02, 0, 0, 0, .02, 0], uvs: [0, 0, .01, 0, 0, .01], tex: 'nightworks-caldera', to: at.map(r3), w: size, solid: false, castShadow: false, fog: false });

// --- signs ------------------------------------------------------------------------------------------------------------
/** A tall pale light over a place that has to be found from far off. */
export const beacon = (nm, at, h = 80, w = 5) => [0, 90].map(yaw => ({ t: 'mesh', nm, p: at.map(r3), yaw, vertices: [-w / 2, 0, 0, w / 2, 0, 0, w * .12, h, 0, -w * .12, h, 0], indices: [0, 1, 2, 0, 2, 3], tex: 'solid', ...shine(PAINT.mark), opacity: .5, fog: false, doubleSided: true }));
/**
 * A pulse dial: a dark disc, a still ring with a tick at the top and one at the bottom, and a hand that goes round once a bar on the
 * level's own clock, the one that movers, slot steps and hammers keep. The hand stands straight up on the first beat.
 * `yaw` turns its face, 0 toward +Z.
 */
export function dial(nm, at, R = 2.4, bar = 3.2, yaw = 0) {
  const n = 32, P = (a, r, z) => [Math.sin(a) * r, Math.cos(a) * r, z], disc = [], band = [], T = 2 * Math.PI, o = [0, 0, 0], w = .22;
  for (let i = 0; i < n; i++) { const a = i / n * T, b = (i + 1) / n * T; disc.push([[0, 0, 0], P(b, R, 0), P(a, R, 0)]); band.push([P(a, R, .06), P(b, R - .25, .06), P(b, R, .06)], [P(a, R, .06), P(a, R - .25, .06), P(b, R - .25, .06)]); }
  const ticks = [0, Math.PI].flatMap(a => [[P(a - .12, R - .3, .08), P(a + .12, R - .3, .08), P(a, R - 1, .08)]]), hand = [[P(-w, R - .5, .1), P(0, 0, .1), P(w, R - .5, .1)]];
  const put = (tris, extra, name) => ({ ...facets(tris, extra, o), nm: `${nm} · ${name}`, p: at.map(r3), yaw });
  return [put(disc, { color: PAINT.dark, solid: false, castShadow: false }, 'back'), put(band, shine(PAINT.safe), 'ring'), put(ticks, { ...shine(PAINT.stripe), doubleSided: true }, 'ticks'), put(hand, { ...shine(PAINT.mark), doubleSided: true, turning: { axis: [0, 0, 1], speed: r3(-360 / bar) } }, 'hand')];
}

// --- the sky ----------------------------------------------------------------------------------------------------------
/**
 * Our own night: a dome with a gradient (every normal points up, so the light on it is even), stars and a moon. The dome stands still:
 * `radius` plus the farthest the camera gets from `centre` has to stay under the level's draw distance. `moon`: [degrees right of north, degrees up, radius].
 */
export function nightSky({ centre, radius = 1200, stars = 260, moon = [38, 17, 34], atmosphere = ATMOSPHERE,
  stops = [[-20, '#4a1f3c'], [-1, '#4a1f3c'], [3, '#46204a'], [9, '#30205a'], [22, '#1a1a50'], [50, '#0d1240'], [90, '#080b2e']] }) {
  const gain = topLight(atmosphere), n = 24, V = [], C = [], N = [], I = [], G = stops.map(([el, hex]) => [el * Math.PI / 180, rgb(hex).map((v, k) => clamp(r3(v / gain[k]), 0, 1))]);
  G.forEach(([el, col]) => { for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI; V.push(r3(Math.sin(a) * Math.cos(el) * radius), r3(Math.sin(el) * radius), r3(Math.cos(a) * Math.cos(el) * radius)); N.push(0, 1, 0); C.push(...col); } });
  for (let k = 0; k + 1 < G.length; k++) for (let i = 0; i < n; i++) { const a = k * (n + 1) + i, b = a + n + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const out = [{ t: 'mesh', nm: 'Night sky', p: centre, vertices: V, normals: N, colors: C, indices: I, tex: 'solid', solid: false, castShadow: false, fog: false }];
  const rand = rng(5), T = [], R = radius * .97, far = m => ({ ...m, p: m.p.map((v, i) => r3(v + centre[i])) });
  for (let i = 0; i < stars; i++) { const a = rand() * 6.283, el = .16 + rand() ** 1.3 * 1.25, s = (1 + 2.2 * rand() ** 3) * R / 560, d = [Math.sin(a) * Math.cos(el), Math.sin(el), Math.cos(a) * Math.cos(el)], u = [Math.cos(a), 0, -Math.sin(a)], v = [-Math.sin(a) * Math.sin(el), Math.cos(el), -Math.cos(a) * Math.sin(el)], q = (x, y) => d.map((e, k) => e * R + u[k] * x * s + v[k] * y * s); T.push([q(-1, 0), q(0, 1), q(1, 0)], [q(-1, 0), q(1, 0), q(0, -1)]); }
  out.push(far({ nm: 'Stars', ...facets(T, { ...shine('#c9d6ff'), fog: false, doubleSided: true }) }));
  if (moon) { const [az, el, size] = moon, a = az * Math.PI / 180, e = el * Math.PI / 180, d = [Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e)], u = [Math.cos(a), 0, Math.sin(a)], v = [-Math.sin(a) * Math.sin(e), Math.cos(e), Math.cos(a) * Math.sin(e)], M = radius * .95, q = k => { const w = k / 20 * 6.283; return d.map((x, m) => x * M + (u[m] * Math.cos(w) + v[m] * Math.sin(w)) * size); };
    out.push(far({ nm: 'Moon', ...facets(range(0, 19, 1).map(i => [d.map(x => x * M), q(i), q(i + 1)]), { ...shine('#f3f0ff'), fog: false, doubleSided: true }) })); }
  return out;
}
