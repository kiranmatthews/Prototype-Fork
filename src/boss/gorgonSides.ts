import * as THREE from 'three';
import { Dice, Kit, lerp } from './gorgonKit';

// THE SIDES OF THE LINE. The viaduct carried water before it carried her: what is left of the channel is a trough
// with the rails along the bottom of it, and it turns back whoever runs up the side of it. Wherever the deck stands
// the sides stand, and where she takes the one she takes the other: whole track cannot be fallen off.
//
// Here are its shape, what is stood on and what is seen. The track lays it; the encounter leans on whoever is up it.

/** Flat this far out from the middle rail: past her strike and its mark (to 4.54). The shade he hides in runs a hand's breadth up it (to 4.76). */
export const FLAT = 4.5;
/** From there a quarter of a pipe, but for its last fifteen degrees: more, and nothing leans a board back off it. */
const R = 2.2, RISE = 75 * Math.PI / 180, RUN = R * Math.sin(RISE);
/** The coping: a line to grind, along the inner edge of a shelf of it. */
const TOP = R * (1 - Math.cos(RISE)) + .09, NOSE = FLAT + RUN + .035;
export const LIP = { x: NOSE, y: TOP - .09 } as const;
/** How far it is across the stone from the middle rail to the lip. */
export const LIP_ACROSS = FLAT + R * RISE;
/** The outer edge of it all. What stands beside the line stands clear of this. */
export const OUTSIDE = 7.32;

/** The sine of the slope under a rider at x (about the middle rail): how much of his weight pulls him back in. */
export const steepness = (x: number): number => Math.min(1, Math.max(0, Math.abs(x) - FLAT) / R);
/** How high the stone is there. */
export function stoneAt(x: number): number { const out = Math.abs(x) - FLAT; return out <= 0 ? 0 : out > RUN ? TOP : R - Math.sqrt(R * R - out * out); }

/** The same bend in a shader: `u` metres across the stone from the middle rail, `lift` metres off it. */
export const BEND_GLSL = `
  vec2 bend(float u, float lift){
    float a = max(abs(u) - ${FLAT.toFixed(2)}, 0.0) / ${R.toFixed(2)}, r = ${R.toFixed(2)} - lift;
    return vec2(sign(u) * (min(abs(u), ${FLAT.toFixed(2)}) + r * sin(a)), ${R.toFixed(2)} - r * cos(a));
  }`;

type Point = readonly [number, number, number];
/** `r` out from the middle of the curve, `a` round it from its foot. */
const round = (a: number, r: number, z: number): Point => [FLAT + r * Math.sin(a), R - r * Math.cos(a), z];

/** Four-cornered faces, each turned to where its normals point. */
class Faces {
  private readonly position: number[] = []; private readonly normal: number[] = [];
  add(corners: readonly Point[], normals: readonly Point[]): this {
    const [a, b, c] = corners, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], n = normals[0];
    const out = (u[1] * v[2] - u[2] * v[1]) * n[0] + (u[2] * v[0] - u[0] * v[2]) * n[1] + (u[0] * v[1] - u[1] * v[0]) * n[2] > 0;
    for (const i of out ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]) { this.position.push(...corners[i]); this.normal.push(...(normals[i] ?? n)); }
    return this;
  }
  build(): THREE.BufferGeometry {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.position, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.normal, 3));
    return g;
  }
}
/** The way the stone faces, `a` round the curve: back in, and up. */
const inward = (a: number): Point => [-Math.sin(a), Math.cos(a), 0];

/** What he rides on: both sides of a tile, `long` metres of them, smooth, and the shelf at the top. */
export function standing(long: number): THREE.BufferGeometry {
  const half = long / 2, faces = new Faces(), steps = 12, up: Point[] = [[0, 1, 0]], mirror = (points: readonly Point[]): Point[] => points.map(([x, y, z]) => [-x, y, z]);
  for (const side of [1, -1]) {
    const put = (corners: readonly Point[], normals: readonly Point[]): void => { side > 0 ? faces.add(corners, normals) : faces.add(mirror(corners), mirror(normals)); };
    for (let i = 0; i < steps; i++) {
      const a = RISE * i / steps, b = RISE * (i + 1) / steps;
      put([round(a, R, half), round(b, R, half), round(b, R, -half), round(a, R, -half)], [inward(a), inward(b), inward(b), inward(a)]);
    }
    const [x, y] = round(RISE, R, 0), nose = x + .02;
    put([[x, y, half], [nose, TOP, half], [nose, TOP, -half], [x, y, -half]], [inward(RISE)]);
    put([[nose, TOP, half], [OUTSIDE, TOP, half], [OUTSIDE, TOP, -half], [nose, TOP, -half]], up);
  }
  const g = faces.build(); g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

// ------------------------------------------------------------ the masonry --

const PALE = 0x9aa3ba, STONE = 0x7f879f, DARK = 0x565d78, MORTAR = 0x3a4158;
/** One stone in seven of the inside has never dried out, and one in seven was put in after the rest. */
const DAMP = 0x697890, NEWER = 0x8d95ac;
/** The courses up the inside, by how far round the curve each begins (the last figure is where the coping lies). */
const COURSES = [0, 17, 33, 48, 62, 75].map(deg => deg * Math.PI / 180);
/** How far every other course runs on into the next tile: the joints are broken, and so is the end of it when that tile is gone. */
const TOOTH = .75;

/** A stone of the inside, cut to the curve and worn round at its edges. */
function facing(a0: number, a1: number, z0: number, z1: number): THREE.BufferGeometry {
  const faces = new Faces(), rim = .04, deep = .2, as = [a0, a0 + rim / R, a1 - rim / R, a1], zs = [z0, z0 + rim, z1 - rim, z1];
  const at = (i: number, j: number): Point => round(as[i], R + (i % 3 && j % 3 ? 0 : .03), zs[j]);
  // (its rims lean away from its face: the light runs round them)
  const lean = (i: number, j: number): Point => { const [x, y] = inward(as[i]), t = i === 0 ? -.7 : i === 3 ? .7 : 0, l = Math.hypot(1, t, j % 3 ? 0 : .7); return [(x + y * t) / l, (y - x * t) / l, (j === 0 ? -.7 : j === 3 ? .7 : 0) / l]; };
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) faces.add([at(i, j), at(i + 1, j), at(i + 1, j + 1), at(i, j + 1)], [lean(i, j), lean(i + 1, j), lean(i + 1, j + 1), lean(i, j + 1)]);
  for (const [z, n] of [[z0, -1], [z1, 1]]) faces.add([round(a0, R + .03, z), round(a1, R + .03, z), round(a1, R + deep, z), round(a0, R + deep, z)], [[0, 0, n]]);
  for (const [a, k] of [[a0, -1], [a1, 1]]) { const [x, y] = inward(a); faces.add([round(a, R + .03, z0), round(a, R + .03, z1), round(a, R + deep, z1), round(a, R + deep, z0)], [[y * k, -x * k, 0]]); }
  return faces.build();
}

/** A length of the coping: round where the trucks go, and a hand's breadth proud of the curve, so that it throws a line of shade. */
function copingStone(z0: number, z1: number): THREE.BufferGeometry {
  const faces = new Faces(), x = FLAT + RUN, line = [[x + .02, TOP - .24], [x - .075, TOP - .13], [x - .06, TOP - .045], [x + .02, TOP], [OUTSIDE - .1, TOP], [OUTSIDE, TOP - .08], [OUTSIDE, TOP - .34], [x + .3, TOP - .4]] as const;
  const nose: Point[] = [[-.75, -.66, 0], [-1, 0, 0], [-.72, .69, 0], [0, 1, 0]], mid = [x + .3, TOP - .18];
  // (drawn in a little at its ends, where it meets the next)
  const rings = [[z0, .06], [z0 + .05, 0], [z1 - .05, 0], [z1, .06]].map(([z, k]) => line.map(([px, py]): Point => [lerp(px, mid[0], k), lerp(py, mid[1], k), z]));
  for (let r = 0; r < 3; r++) for (let i = 0; i < line.length; i++) {
    const j = (i + 1) % line.length, dx = line[j][0] - line[i][0], dy = line[j][1] - line[i][1], l = Math.hypot(dx, dy), flat: Point = [-dy / l, dx / l, 0];
    faces.add([rings[r][i], rings[r][j], rings[r + 1][j], rings[r + 1][i]], i < 3 ? [nose[i], nose[j], nose[j], nose[i]] : [flat]);
  }
  for (const [ring, n] of [[rings[0], -1], [rings[3], 1]] as const) for (let i = 1; i < line.length - 2; i += 2) faces.add([ring[0], ring[i], ring[i + 1], ring[i + 2] ?? ring[0]], [[0, 0, n]]);
  return faces.build();
}

/** Both sides of a tile, `long` metres of them, as seen. */
export function sidesGeometry(variant: number, long: number): THREE.BufferGeometry {
  const dice = new Dice(0x51ed270b + variant * 9973), kit = new Kit(dice), half = long / 2, thick = .55;
  for (const side of [-1, 1]) {
    const place = { sx: side };
    // What it is made of, which is seen in the joints, and where it is broken off.
    const heart = new Faces();
    for (let i = 0; i < 5; i++) {
      const [a, b] = [COURSES[i], COURSES[i + 1]], inner = R + .07, outer = R + thick;
      for (const [r, k] of [[inner, 1], [outer - .1, -1]]) heart.add([round(a, r, half), round(b, r, half), round(b, r, -half), round(a, r, -half)], [a, b, b, a].map(at => inward(at).map(v => v * k) as unknown as Point));
      for (const n of [-1, 1]) heart.add([round(a, inner, n * half), round(b, inner, n * half), round(b, outer, n * half), round(a, outer, n * half)], [[0, 0, n]]);
    }
    kit.add(heart.build(), MORTAR, place);
    for (const n of [-1, 1]) for (let i = 0; i < 4; i++) {
      const a = .3 + i * .29 + dice.range(-.05, .05), [x, y] = round(a, R + .38, 0);
      kit.block(dice.range(.28, .42), dice.range(.2, .3), dice.range(.5, 1.1), .06, DARK, { x: x * side, y, z: n * half, rz: a * side, ry: dice.range(-.2, .2) }, .2);
    }
    // The inside, worn smooth by what ran down it: wet stone at the foot, bleached at the top.
    for (let i = 0; i < 5; i++) {
      const on = i % 2 ? TOOTH : 0, end = -half - on; let z = half - on;
      while (z > end + .01) {
        const left = z - end, stone = left < 3 ? left : dice.range(1.5, 2.3), next = left - stone < .9 ? end : z - stone, age = dice.next();
        kit.add(facing(COURSES[i], COURSES[i + 1], next, z), age < .14 ? DAMP : age > .86 ? NEWER : STONE, place, .075, (p, c) => { c.multiplyScalar(lerp(.84, 1.13, Math.min(1, Math.max(0, p.y) / TOP))); });
        z = next;
      }
    }
    for (let i = 0; i < 4; i++) kit.add(copingStone(half - (i + 1) * long / 4, half - i * long / 4), PALE, { sx: side, y: dice.range(-.012, .012) }, .06);
    // The outside, that nobody ever dressed: three courses, and the corbels it leans out on.
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const a = lerp(.2, RISE - .05, (i + .5) / 3), [x, y] = round(a, R + thick - .08, 0);
      kit.box(1.02, .34, long / 3 - .05, DARK, { x: x * side, y, z: (j - 1) * long / 3, rz: a * side }, .16);
    }
    for (const z of [-2, 2]) for (let i = 0; i < 3; i++) { const a = lerp(.12, RISE - .3, i / 2), [x, y] = round(a, R + thick + .2, 0); kit.block(.86, .42, .62, .08, STONE, { x: x * side, y, z, rz: a * side }, .1); }
  }
  return kit.build();
}

/** Where the water came in: a sill across the bottom of the trough, at the back end of a halt. It turns him back, and is low enough
 * for the lens behind it to see his feet. Its face is at z = 0. */
export function sillGeometry(): THREE.BufferGeometry {
  const dice = new Dice(0x2f6e2b1), kit = new Kit(dice);
  for (let i = 0; i < 5; i++) kit.block(2.33, .7, .95, .07, STONE, { x: (i - 2) * 2.35, y: .1 + dice.range(-.015, .015), z: .475 + dice.range(-.03, .03) }, .12);
  // (and the iron its gate came down on)
  for (const z of [.2, .52]) kit.box(11.4, .05, .11, 0x6d4a52, { y: .46, z }, .1);
  return kit.build();
}
