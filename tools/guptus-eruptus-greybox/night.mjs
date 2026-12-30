// What stands behind the course and under it: the sky, one mountain, and the lava. Nothing here is ever touched, and nothing here competes
// with what he stands on: the far things are dark and flat, and lava is the only thing that shines.
import { COLOUR, GR, r, rgb, sheet } from './parts.mjs';

export const SKY = { top: '#0a0d33', middle: '#17174a', low: '#2b1f5c', glow: '#5a2a5e', ground: '#1b1a44' };
export const ATMOSPHERE = {
  backdrop: 'fog', fogEnabled: true, fogNear: 62, fogFar: 215, fogColor: '#1b1a44', ambientSky: '#c3c6ee', ambientGround: '#c9785a', ambientIntensity: 1.7,
  sunDirection: [.45, .8, .4], sunColor: '#e6e9ff', sunIntensity: 1.7, fillColor: '#ff9a6a', fillIntensity: .4, shadowStrength: .55, drawDistance: 2000,
  fallbackRidges: false, fallbackTop: SKY.top, fallbackBottom: SKY.low, fallbackFog: '#1b1a44', fallbackStars: true, fallbackSunColor: null,
};
const rng = seed => { let s = seed | 0; return () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; };
/** Something that shines in its own flat colour, whatever the light. */
export const shine = hex => ({ color: '#000000', emissive: hex });
/** Triangles [[p, p, p, colour hex?], ...] as one mesh, each with one flat colour of its own light. */
export function facets(tris, extra = {}) {
  const at = tris[0][0].map(Math.round), vertices = [], colors = []; let painted = false;
  for (const [a, b, c, hex] of tris) for (const q of [a, b, c]) { vertices.push(...q.map((v, i) => r(v - at[i]))); if (hex) { painted = true; colors.push(...rgb(hex)); } }
  return { t: 'mesh', p: at, vertices, ...(painted ? { colors } : {}), tex: 'solid', solid: false, castShadow: false, ...extra };
}

/**
 * The lava under the climb, in terraces: each from x0 to x1 at height y, brightest under him, and dark crust further back; in front
 * of each the dark rock it lies in is cut open towards the viewer. `faded`: it sinks into the night with distance.
 */
export function terraces(list, { z = 0, front = 3.4, back = 46, under = 26, faded = false } = {}) {
  const lit = faded ? {} : { fog: false };
  // (a surface that shines has one colour to a mesh: so the lava is laid in strips, brightest under him)
  const out = [], F = r(z + front), strips = [[0, 10, COLOUR.lava], [10, 15, '#c73d14'], [15, 23, '#7c2418'], [23, 34, '#43172a'], [34, back, '#241338']];
  list.forEach(({ x0, x1, y }, i) => {
    for (const [a, b, hex] of strips) out.push({ ...sheet([[x0, y, F - a], [x1, y, F - a], [x1, y, F - b], [x0, y, F - b]]), ...shine(hex), ...lit, nm: `Lava, terrace ${i + 1}`, grp: GR.lava });
    // its bright lip towards the viewer, and the cut rock under that
    out.push({ ...sheet([[x0, y - .22, F + .02], [x1, y - .22, F + .02], [x1, y, F + .02], [x0, y, F + .02]]), ...shine('#c73d14'), nm: `Lava, terrace ${i + 1}: its lip`, grp: GR.lava });
    const rock = [], rand = rng(7 + i); for (let x = x0; x < x1 - .01;) { const w = Math.min(x1 - x, 1.7 + rand() * 1.6), h = .5 + rand() * .7, tone = ['#262a54', '#2b2f5c', '#232650', '#2f3363'][Math.floor(rand() * 4)]; rock.push([[x, y - under, F], [x + w, y - under, F], [x + w, y - h, F], tone], [[x, y - under, F], [x + w, y - h, F], [x, y - h, F], tone]); x += w; }
    for (let k = 0; k < rock.length; k += 1200) out.push({ ...facets(rock.slice(k, k + 1200), { nm: `The rock it lies in, terrace ${i + 1}`, grp: GR.lava }) });
  });
  return out;
}

/** The mountain: one flat dark shape, and a glow that lies in its mouth. (A stream of lava down its side was tried: through the long lens it hung over the course like something to dodge.) `at` is the middle of the mouth, `size` 1 a cone 200 m high from the mouth to where its flank leaves the picture of the flight. */
export function mountain({ at: [cx, cy, cz], size = 1, foot = -400, profile = CONE, light = SHELLS, nm = 'The mountain' }) {
  const top = profile.map(([x, y]) => [cx + x * size, cy + y * size]), tris = []; for (let i = 0; i + 1 < top.length; i++) { const [x0, y0] = top[i], [x1, y1] = top[i + 1]; tris.push([[x0, foot, cz], [x1, foot, cz], [x1, y1, cz]], [[x0, foot, cz], [x1, y1, cz], [x0, y0, cz]]); }
  return [...glow({ at: [cx, cy - 14 * size, cz - 60 * size], size, shells: light, step: 6 * size, nm: `${nm}: the glow over its mouth` }), { ...facets(tris, { ...shine('#1b1a44'), fog: false, doubleSided: true, nm, grp: GR.far }) }];
}
/** Its outline from left to right, from the middle of the mouth: a cone whose feet stand 600 m to either side, so that there is night beside it. */
const CONE = [[-640, -470], [-520, -330], [-400, -212], [-290, -124], [-190, -56], [-92, 2], [-70, 10], [-54, -4], [-20, -9], [22, -6], [50, -10], [66, 6], [92, 16], [118, 4], [220, -62], [330, -146], [450, -248], [570, -366], [690, -500]];
/** Light over a mouth of fire: half discs one before the other, each a little smaller and brighter than the one behind it: [colour, half its width, its height]. */
const SHELLS = [['#2a1c59', 330, 206], ['#331f5a', 286, 178], ['#3e225b', 244, 151], ['#4b2659', 204, 126], ['#5b2b55', 166, 102], ['#6f324f', 130, 80], ['#873a44', 97, 58], ['#a64637', 66, 38]];
export const glow = ({ at: [x, y, z], size = 1, shells = SHELLS, step = 6, nm = 'Glow', ...extra }) => shells.map(([hex, w, h], k) => { const n = 40, d = z + k * step, q = i => { const a = i / n * Math.PI; return [x + Math.cos(a) * w * size, y + Math.sin(a) * h * size, d]; }; return facets(Array.from({ length: n }, (_, i) => [[x, y, d], q(i), q(i + 1)]), { ...shine(hex), fog: false, nm, grp: GR.far, ...extra }); });

/**
 * What rises behind the climb: three rows of standing rock, one behind the other, each almost the colour of the night, so that he sees himself
 * climb past them and never takes them for something of his. Their heads follow `height(x)`, the floor of the course, from far below it.
 */
export function pillars({ x0, x1, height, z = 0 }) {
  const out = []; [[-64, 21, 9, '#17163c', 5], [-112, 30, 16, '#1f1e4b', 11], [-190, 44, 30, '#191842', 23]].forEach(([deep, wide, over, hex, seed]) => {
    const rand = rng(seed), tris = []; for (let x = x0 - 60; x < x1 + 120;) { const w = wide * (.55 + rand() * .9), top = height(Math.max(x0, Math.min(x1, x + w / 2))) - 14 + over * (rand() * 1.3 - .25), Z = z + deep, low = top - 130;
      // (a crag: up to its peak on one side, down over a shoulder on the other)
      const line = [[x, top - over * (.35 + rand() * .5)], [x + w * (.2 + rand() * .25), top], [x + w * (.55 + rand() * .25), top - over * rand() * .35], [x + w, top - over * (.5 + rand() * .6)]];
      if (rand() < .78) for (let i = 0; i < 3; i++) { const [a, y0] = line[i], [b, y1] = line[i + 1]; tris.push([[a, low, Z], [b, low, Z], [b, y1, Z]], [[a, low, Z], [b, y1, Z], [a, y0, Z]]); } x += w * .8 + wide * rand() * .4; }
    for (let k = 0; k < tris.length; k += 1200) out.push({ ...facets(tris.slice(k, k + 1200), { ...shine(hex), fog: false, nm: 'Standing rock behind the climb', grp: GR.far }) });
  });
  return out;
}

/** The ground far under the flight, up to the foot of the mountain: all but the colour of the mountain, because from verse 7 on it stands behind the climb as well, and must not be seen there. */
export const deep = ({ x0, x1, z0, z1, y }) => [{ ...sheet([[x0, y, z0], [x1, y, z0], [x1, y, z1], [x0, y, z1]]), ...shine('#1b1a44'), fog: false, nm: 'The ground far below the flight', grp: GR.far }];

/** Dull seams of fire across that ground, one a second and a half under the kite: by them he sees how fast he goes, and how high. */
export const seams = ({ x, y, z0, z1, step = 29 }) => { const tris = []; for (let z = z0; z > z1; z -= step) tris.push([[x - 700, y, z], [x + 700, y, z], [x + 700, y, z - 3]], [[x - 700, y, z], [x + 700, y, z - 3], [x - 700, y, z - 3]]); return [{ ...facets(tris, { ...shine('#5a1c2a'), doubleSided: true, nm: 'Seams of fire far below the flight', grp: GR.far }) }]; };

/** How much of each channel a paint keeps that faces up in this light: with it the dome, whose normals all point up, shows the very colours named. */
const gain = (() => { const A = ATMOSPHERE, l = Math.hypot(...A.sunDirection), k = Math.max(0, A.sunDirection[1] / l), f = 25 / Math.hypot(30, 25, 20), [sky, sun, fill] = [A.ambientSky, A.sunColor, A.fillColor].map(rgb); return [0, 1, 2].map(i => (sky[i] * A.ambientIntensity + sun[i] * A.sunIntensity * k + fill[i] * A.fillIntensity * f) / Math.PI); })();
/** The night: a dome with a gradient and few stars. `centre` plus `radius` plus the farthest the camera gets from it stays under the draw distance. */
export function night({ centre, radius = 1500, stars = 260 }) {
  const n = 32, stops = [[-90, SKY.ground], [-8, SKY.ground], [-1, SKY.glow], [4, SKY.low], [16, SKY.middle], [45, SKY.top], [90, SKY.top]], v = [], c = [], N = [], I = [];
  stops.forEach(([deg, hex]) => { const e = deg * Math.PI / 180; for (let i = 0; i <= n; i++) { const a = i / n * 2 * Math.PI; v.push(r(Math.sin(a) * Math.cos(e) * radius), r(Math.sin(e) * radius), r(Math.cos(a) * Math.cos(e) * radius)); N.push(0, 1, 0); c.push(...rgb(hex).map((q, j) => r(Math.min(1, q / gain[j])))); } });
  for (let k = 0; k + 1 < stops.length; k++) for (let i = 0; i < n; i++) { const a = k * (n + 1) + i, b = a + n + 1; I.push(a, b, a + 1, a + 1, b, b + 1); }
  const out = [{ t: 'mesh', nm: 'Night sky', p: centre, vertices: v, normals: N, colors: c, indices: I, tex: 'solid', solid: false, castShadow: false, fog: false, grp: GR.far }], rand = rng(5), t = [], R = radius * .97;
  for (let i = 0; i < stars; i++) { const a = rand() * 6.283, e = .015 + rand() ** 1.6 * 1.3, s = (.9 + 1.8 * rand() ** 3) * R / 560, d = [Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)], u = [Math.cos(a), 0, -Math.sin(a)], w = [-Math.sin(a) * Math.sin(e), Math.cos(e), -Math.cos(a) * Math.sin(e)], q = (x, y) => d.map((k, j) => centre[j] + k * R + u[j] * x * s + w[j] * y * s); t.push([q(-1, 0), q(0, 1), q(1, 0)], [q(-1, 0), q(1, 0), q(0, -1)]); }
  out.push({ ...facets(t, { ...shine('#b9c4f5'), fog: false, doubleSided: true, nm: 'Stars', grp: GR.far }) });
  return out;
}
