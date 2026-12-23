import * as THREE from 'three';
import type { CustomComponent, DecorKind } from '../level';
import { bayPalm } from './banana-bay-theme';

// SHORE THING, the tools its scenery is made with. Nothing here is ever touched: what the rider stands on is in the course.
export type P = [number, number, number];
export const ART = 80;
const r = (v: number): number => Math.round(v * 1000) / 1000;
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const clamp = (v: number): number => Math.min(1, Math.max(0, v));
export const smooth = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
/** Read a line of [where, value] knots at `at`. */
export function along(knots: readonly (readonly [number, number])[], at: number): number {
  for (let i = 1; i < knots.length; i++) if (at <= knots[i][0]) { const [a, va] = knots[i - 1], [b, vb] = knots[i]; return mix(va, vb, clamp((at - a) / (b - a || 1))); }
  return knots[knots.length - 1][1];
}
/** The same number every time for the same place, 0..1. */
export const speck = (i: number, seed = 0): number => { const v = Math.sin(i * 127.1 + seed * 311.7) * 43758.5453; return v - Math.floor(v); };

/** Drawn, streamed and instanced, and never touched. */
export function prop(dkind: DecorKind, p: P, s: P, yaw = 0, more: Partial<CustomComponent> = {}): CustomComponent {
  return { t: 'decor', dkind, p: p.map(r) as P, s: s.map(r) as P, yaw: r(yaw), solid: false, scenerySolid: false, nm: dkind, grp: ART, ...more };
}
/** A leaning ringed palm, its crown toward (cos yaw, -sin yaw). */
export const palm = (x: number, y: number, z: number, k: number, yaw: number): CustomComponent[] => bayPalm([r(x), r(y), r(z)], k, yaw, ART);

/** A geometry of our own as a component. */
export function shape(g: THREE.BufferGeometry, p: P, tex: string, color: string, more: Partial<CustomComponent> = {}): CustomComponent {
  const list = (n: string): number[] => Array.from(g.getAttribute(n)?.array ?? [], v => Math.round(v * 1e4) / 1e4);
  const c: CustomComponent = { t: 'mesh', p: p.map(r) as P, vertices: list('position'), normals: list('normal'), uvs: list('uv'), ...(g.index ? { indices: [...g.index.array] } : {}),
    tex, color, solid: false, edgeGrinding: false, grp: ART, ...more };
  g.dispose(); return c;
}

/** A surface over a grid of any two running numbers: `at(i, j)` is a point, `uv` in metres over `tile`. Faces the way its rows and columns turn. */
export function sheet(rows: number, cols: number, at: (i: number, j: number) => P, tile: number, tex: string, color: string, nm: string, more: Partial<CustomComponent> & { tint?: (p: P, i: number, j: number) => P; /** the picture laid on from above instead */ flat?: boolean } = {}): CustomComponent {
  const { tint, flat, ...rest } = more, v: number[] = [], uv: number[] = [], ix: number[] = [], col: number[] = [];
  const p: P[] = []; for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) p.push(at(i, j));
  const id = (i: number, j: number): number => i * (cols + 1) + j, run = new Array<number>(p.length).fill(0), up = new Array<number>(p.length).fill(0), far = (a: P, b: P): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
  // Metres along the surface itself, so that the picture on a steep part is not stretched.
  for (let i = 0; i <= rows; i++) for (let j = 1; j <= cols; j++) run[id(i, j)] = run[id(i, j - 1)] + far(p[id(i, j)], p[id(i, j - 1)]);
  for (let j = 0; j <= cols; j++) for (let i = 1; i <= rows; i++) up[id(i, j)] = up[id(i - 1, j)] + far(p[id(i, j)], p[id(i - 1, j)]);
  for (let i = 0; i <= rows; i++) for (let j = 0; j <= cols; j++) {
    const k = id(i, j), q = p[k]; v.push(r(q[0]), r(q[1]), r(q[2])); uv.push(...(flat ? [q[0] / tile, q[2] / tile] : [run[k] / tile, up[k] / tile]).map(r)); if (tint) col.push(...tint(q, i, j).map(c => r(Math.min(1, c))));
    if (i && j) { const a = id(i - 1, j - 1), b = id(i, j - 1); ix.push(a, a + 1, b, a + 1, b + 1, b); }
  }
  return { t: 'mesh', p: [0, 0, 0], vertices: v, indices: ix, uvs: uv, ...(tint ? { colors: col } : {}), tex, color, solid: false, edgeGrinding: false, nm, grp: ART, ...rest };
}
/** The lowest (or highest) that `f` gets within `w` metres of x: rock worn back in front, rock standing on behind. */
export function near(f: (x: number) => number, x: number, w: number, pick: (...v: number[]) => number): number {
  let v = f(x); for (let k = 1; k <= 8; k++) v = pick(v, f(x + w * k / 8), f(x - w * k / 8)); return v;
}
/** Metres `x` between two stations a and b where a thing begins and ends softly, `ease` metres long: 0 outside, 1 inside. */
export const within = (x: number, a: number, b: number, ease = 4): number => smooth(a - ease, a, x) * (1 - smooth(b, b + ease, x));

/** Planks laid across a way along +X, their tops at `y(x)` and no two quite alike: one mesh. `w` is half their length; `sunk` pushes one down into the sand. */
export function planks(x0: number, x1: number, y: (x: number) => number, z: number, w: number, tex: string, color: string, nm: string, sunk: (x: number) => number = () => 0): CustomComponent {
  const v: number[] = [], nn: number[] = [], uv: number[] = [], ix: number[] = [], col: number[] = [], thick = .12;
  for (let x = x0, i = 0; x < x1 - .2; i++) {
    const wide = .4 + .1 * speck(i, 1), a = x, b = x + wide, low = sunk((a + b) / 2), t = .8 + .26 * speck(i, 2), slide = (speck(i, 3) - .5) * .34, turn = (speck(i, 4) - .5) * .05, u0 = speck(i, 5) * 3;
    x = b + .035;
    const ya = y(a) - low - .004 * speck(i, 6), yb = y(b) - low - .004 * speck(i, 7), z0 = z + w + slide, z1 = z - w + slide;
    const quad = (q: P[], n: P, st: [number, number][], k: number): void => { const o = v.length / 3; q.forEach((c, m) => { v.push(...c.map(r)); nn.push(...n); uv.push(r(st[m][0]), r(st[m][1])); const lit = Math.min(1, t * k); col.push(r(lit), r(lit), r(lit * .97)); }); ix.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    quad([[a + turn, ya, z0], [b + turn, yb, z0], [b - turn, yb, z1], [a - turn, ya, z1]], [0, 1, 0], [[u0, 0], [u0 + wide / 2.4, 0], [u0 + wide / 2.4, 2 * w / 2.4], [u0, 2 * w / 2.4]], 1);
    quad([[a + turn, ya - thick, z0], [b + turn, yb - thick, z0], [b + turn, yb, z0], [a + turn, ya, z0]], [0, 0, 1], [[u0, 0], [u0 + wide / 2.4, 0], [u0 + wide / 2.4, thick / 2.4], [u0, thick / 2.4]], .82);
    quad([[b + turn, yb - thick, z0], [b - turn, yb - thick, z1], [b - turn, yb, z1], [b + turn, yb, z0]], [1, 0, 0], [[0, 0], [1, 0], [1, .05], [0, .05]], .6);
    quad([[a - turn, ya - thick, z1], [a + turn, ya - thick, z0], [a + turn, ya, z0], [a - turn, ya, z1]], [-1, 0, 0], [[0, 0], [1, 0], [1, .05], [0, .05]], .6);
  }
  return { t: 'mesh', p: [0, 0, 0], vertices: v, normals: nn, uvs: uv, indices: ix, colors: col, tex, color, solid: false, edgeGrinding: false, nm, grp: ART };
}

/** Soft ground seen from above, x0 to x1 and z0 (near) to z1 (far), in steps of about `step`. */
export function field(x0: number, x1: number, z0: number, z1: number, y: (x: number, z: number) => number, tile: number, tex: string, color: string, nm: string, step = 4, more: Parameters<typeof sheet>[7] = {}): CustomComponent {
  const nx = Math.max(1, Math.ceil((x1 - x0) / step)), nz = Math.max(1, Math.ceil(Math.abs(z0 - z1) / step));
  return sheet(nz, nx, (i, j) => { const x = mix(x0, x1, j / nx), z = mix(z0, z1, i / nz); return [x, y(x, z), z]; }, tile, tex, color, nm, more);
}

/** A 3.2 m surfboard stood in the sand: its foot at p, facing +Z before yaw. */
export function surfboard(p: P, yaw: number, color: string, stripe = '#fff3d8', lean = 0): CustomComponent[] {
  const s = new THREE.Shape(); s.moveTo(0, 0); s.bezierCurveTo(-.42, .22, -.55, 1.95, 0, 3.15); s.bezierCurveTo(.55, 1.95, .42, .22, 0, 0);
  const board = new THREE.ExtrudeGeometry(s, { depth: .12, bevelEnabled: true, bevelSegments: 2, steps: 1, bevelSize: .045, bevelThickness: .035, curveSegments: 8 });
  const line = new THREE.PlaneGeometry(.09, 2.5).translate(0, 1.58, .158);
  for (const g of [board, line]) g.rotateX(-lean * Math.PI / 180);
  return [shape(board, p, 'solid', color, { yaw, nm: 'Surfboard' }), shape(line, p, 'solid', stripe, { yaw, nm: 'Surfboard stringer', doubleSided: true })];
}
/** A string of pennants from a to b with a dip in it: one mesh a colour. */
export function bunting(a: P, b: P, dip = .8, colors = ['#32aab6', '#f2c468', '#ee8c75', '#aaca79']): CustomComponent[] {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), n = Math.max(6, Math.round(A.distanceTo(B) / .8)), out: CustomComponent[] = [];
  const at = (t: number): THREE.Vector3 => { const q = A.clone().lerp(B, t); q.y -= Math.sin(t * Math.PI) * dip; return q; };
  const way = B.clone().sub(A).setY(0).normalize();
  out.push(shape(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({ length: 13 }, (_, i) => at(i / 12))), 24, .025, 5), [0, 0, 0], 'solid', '#8a6a45', { nm: 'Bunting cord' }));
  colors.forEach((color, k) => {
    const v: number[] = [], ix: number[] = [];
    for (let i = k; i < n; i += colors.length) { const q = at((i + .5) / n), w = .26, o = v.length / 3;
      v.push(q.x - way.x * w, q.y - .02, q.z - way.z * w, q.x + way.x * w, q.y - .02, q.z + way.z * w, q.x, q.y - .62, q.z); ix.push(o, o + 1, o + 2); }
    out.push({ t: 'mesh', p: [0, 0, 0], vertices: v.map(r), indices: ix, tex: 'solid', color, solid: false, edgeGrinding: false, doubleSided: true, nm: 'Bunting pennants', grp: ART });
  });
  return out;
}
/** Falling water, painted: a sheet of 26 x 12 cells, its foot at p, facing +Z. */
export function cascade(p: P, width: number, height: number, seed = 1): CustomComponent {
  const v: number[] = [], ix: number[] = [], uv: number[] = [], rows = 26, cols = 12;
  for (let row = 0; row <= rows; row++) {
    const t = row / rows, y = height * (1 - t), crest = Math.max(0, 1 - t * 12), toe = Math.max(0, (t - .85) / .15), k = Math.min(1, height / 13);
    for (let j = 0; j <= cols; j++) {
      const u = j / cols, side = (u - .5) * 2, spread = 1 + toe * .14;
      v.push(r(side * width * .5 * spread + .35 * k * Math.sin(row * .7 + seed) * side * side), r(y), r(k * (-crest * 5 + toe * 9 + .85 * Math.sin(u * 12 + seed) + .35 * Math.sin(row * .8 + u * 14))));
      uv.push(r(u * width / 9 + .07 * Math.sin(y * .23 + u * 7) + .025 * Math.sin(y * .68 + u * 17)), r(t * height / 13 + .5));
      if (row && j < cols) { const a = (row - 1) * (cols + 1) + j, b = row * (cols + 1) + j; ix.push(a, b, a + 1, a + 1, b, b + 1); }
    }
  }
  return { t: 'mesh', p, vertices: v, indices: ix, uvs: uv, tex: 'waterfall-cascade', color: '#dcf1de', doubleSided: true, solid: false, edgeGrinding: false, nm: 'Falling water', grp: ART };
}
/** White water in a ring, where a fall comes down. */
export function foam(p: P, rx: number, rz: number): CustomComponent {
  const v: number[] = [], ix: number[] = [], uv: number[] = [];
  for (let i = 0; i <= 36; i++) for (let j = 0; j < 3; j++) {
    const a = i / 36 * Math.PI * 2, q = 1 + j * .09 + .03 * Math.sin(a * 7);
    v.push(r(Math.cos(a) * rx * q), 0, r(Math.sin(a) * rz * q)); uv.push(r(i / 36), j / 2);
    if (i && j < 2) { const k = (i - 1) * 3 + j, b = i * 3 + j; ix.push(k, k + 1, b, k + 1, b + 1, b); }
  }
  return { t: 'mesh', p, vertices: v, indices: ix, uvs: uv, tex: 'custard-foam', color: '#e4f5d8', opacity: .72, doubleSided: true, solid: false, edgeGrinding: false, nm: 'White water', grp: ART };
}
/** Crossed logs in a ring of stones, laid for tonight. */
export function campfire([x, y, z]: P, k = 1): CustomComponent[] {
  const out: CustomComponent[] = [];
  for (const yaw of [20, 80, 140]) out.push(prop('trialsv2beam', [x, y - .02, z], [1.7 * k, .24 * k, .26 * k], yaw, { color: '#8a6748' }));
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; out.push(prop('treehousemossrock', [x + Math.cos(a) * 1.05 * k, y - .12, z + Math.sin(a) * 1.05 * k], [.62 * k, .4 * k, .5 * k], i * 77, { color: '#b9b3a1' })); }
  return out;
}
/** A paper lantern: small and warm, with no light of its own. */
export const lantern = (p: P, s = .34): CustomComponent => shape(new THREE.BoxGeometry(s, s * 1.25, s), p, 'solid', '#efb45c', { emissive: '#cc6c15', nm: 'Lantern' });
