import type { Zone } from './plan';
import type { PutOptions } from './plan';
import type { Point } from './curves';
import { surface, type Surface } from './surfaces';

// PARK KIT: LETTERS. Block capitals and figures as solid bodies, for a name over a gate, on a wall or standing on the ground.
//
// Every one is drawn by its strokes in a cell a letter high; a stroke is a band of one width, mitred at its corners. They have a front,
// a back and sides, and no picture is drawn anywhere.

type XY = readonly [number, number];
/** A stroke: its corners from one end to the other; `true` closes it. */
type Stroke = readonly [corners: readonly XY[], closed?: true];
interface Glyph { wide: number; strokes: readonly Stroke[] }
const W = .16, H = W / 2, arc = (x: number, y: number, rx: number, ry: number, from: number, to: number, n = 6): XY[] => Array.from({ length: n + 1 }, (_, i) => { const a = (from + (to - from) * i / n) * Math.PI / 180; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry] as const; });
const O = (wide: number): Stroke => [arc(wide / 2, .5, wide / 2 - H, .5 - H, 90, 450, 18).slice(0, -1), true];
const S: XY[] = [[.6, .74], ...arc(.34, .7, .26 - H + .06, .3 - H, 25, 270, 9), ...arc(.34, .28, .28 - H + .06, .28 - H, 90, -155, 9).slice(1)];
const GLYPHS: Readonly<Record<string, Glyph>> = {
  A: { wide: .8, strokes: [[[[H * .9, 0], [.4, 1 - H * .6], [.8 - H * .9, 0]]], [[[.2, .3], [.6, .3]]]] },
  B: { wide: .68, strokes: [[[[H, 0], [H, 1]]], [[[W, 1 - H], [.34, 1 - H], ...arc(.36, .75, .22, .25 - H, 75, -75, 6), [.34, .5], [W, .5]]], [[[W, .5], [.36, .5], ...arc(.38, .27, .22, .27 - H, 75, -75, 6), [.36, H], [W, H]]]] },
  C: { wide: .74, strokes: [[arc(.4, .5, .4 - H, .5 - H, 48, 312, 13)]] },
  D: { wide: .74, strokes: [[[[H, 0], [H, 1]]], [[[W, 1 - H], [.3, 1 - H], ...arc(.3, .5, .44 - H, .5 - H, 80, -80, 9), [.3, H], [W, H]]]] },
  E: { wide: .6, strokes: [[[[.6, 1 - H], [H, 1 - H], [H, H], [.6, H]]], [[[W, .5], [.53, .5]]]] },
  F: { wide: .58, strokes: [[[[.58, 1 - H], [H, 1 - H], [H, 0]]], [[[W, .5], [.5, .5]]]] },
  G: { wide: .78, strokes: [[[...arc(.4, .5, .4 - H, .5 - H, 48, 325, 13), [.78 - H, .46], [.46, .46]]]] },
  H: { wide: .74, strokes: [[[[H, 0], [H, 1]]], [[[.74 - H, 0], [.74 - H, 1]]], [[[W, .5], [.74 - W, .5]]]] },
  I: { wide: W, strokes: [[[[H, 0], [H, 1]]]] },
  J: { wide: .5, strokes: [[[[.5 - H, 1], [.5 - H, .28], ...arc(.23, .27, .19, .27 - H, 0, -160, 6)]]] },
  K: { wide: .72, strokes: [[[[H, 0], [H, 1]]], [[[.66, 1], [.2, .46], [.68, 0]]]] },
  L: { wide: .56, strokes: [[[[H, 1], [H, H], [.56, H]]]] },
  M: { wide: .92, strokes: [[[[H, 0], [H, .93], [.46, .28], [.92 - H, .93], [.92 - H, 0]]]] },
  N: { wide: .76, strokes: [[[[H, 0], [H, .92], [.76 - H, .08], [.76 - H, 1]]]] },
  O: { wide: .84, strokes: [O(.84)] },
  P: { wide: .66, strokes: [[[[H, 0], [H, 1]]], [[[W, 1 - H], [.36, 1 - H], ...arc(.36, .71, .22, .29 - H, 75, -75, 7), [.36, .42 + H * 0], [W, .42]]]] },
  Q: { wide: .84, strokes: [O(.84), [[[.5, .26], [.82, 0]]]] },
  R: { wide: .7, strokes: [[[[H, 0], [H, 1]]], [[[W, 1 - H], [.36, 1 - H], ...arc(.36, .71, .22, .29 - H, 75, -75, 7), [.36, .42], [W, .42]]], [[[.38, .42], [.64, 0]]]] },
  S: { wide: .68, strokes: [[S]] },
  T: { wide: .68, strokes: [[[[0, 1 - H], [.68, 1 - H]]], [[[.34, 1 - W], [.34, 0]]]] },
  U: { wide: .74, strokes: [[[[H, 1], [H, .32], ...arc(.37, .32, .37 - H, .32 - H, 180, 360, 8), [.74 - H, 1]]]] },
  V: { wide: .78, strokes: [[[[H * .9, 1], [.39, H * .6], [.78 - H * .9, 1]]]] },
  W: { wide: 1.08, strokes: [[[[H * .9, 1], [.3, H], [.54, .82], [.78, H], [1.08 - H * .9, 1]]]] },
  X: { wide: .76, strokes: [[[[.06, 0], [.7, 1]]], [[[.06, 1], [.7, 0]]]] },
  Y: { wide: .74, strokes: [[[[.05, 1], [.37, .46], [.69, 1]]], [[[.37, .42], [.37, 0]]]] },
  Z: { wide: .68, strokes: [[[[.03, 1 - H], [.6, 1 - H], [.08, H], [.66, H]]]] },
  0: { wide: .66, strokes: [[arc(.33, .5, .33 - H, .5 - H, 90, 450, 16).slice(0, -1), true]] },
  1: { wide: .42, strokes: [[[[.04, .8], [.3, .97], [.3, 0]]]] },
  2: { wide: .64, strokes: [[[...arc(.32, .7, .32 - H, .3 - H, 165, -30, 8), [.1, H], [.64, H]]]] },
  3: { wide: .64, strokes: [[[...arc(.31, .73, .24, .27 - H, 155, -90, 8)]], [[...arc(.31, .27, .27, .27 - H, 90, -155, 8)]]] },
  4: { wide: .7, strokes: [[[[.5, 0], [.5, .94], [.08, .3], [.7, .3]]]] },
  5: { wide: .64, strokes: [[[[.58, 1 - H], [.14, 1 - H], [.1, .54], ...arc(.31, .31, .29 - H + .03, .31 - H, 110, -150, 9)]]] },
  6: { wide: .66, strokes: [[arc(.33, .31, .33 - H, .31 - H, 90, 450, 14).slice(0, -1), true], [[[.12, .42], [.2, .7], [.42, .96]]]] },
  7: { wide: .62, strokes: [[[[0, 1 - H], [.54, 1 - H], [.2, 0]]]] },
  8: { wide: .66, strokes: [[arc(.33, .74, .25, .26 - H, 90, 450, 12).slice(0, -1), true], [arc(.33, .28, .33 - H, .28 - H, 90, 450, 12).slice(0, -1), true]] },
  9: { wide: .66, strokes: [[arc(.33, .69, .33 - H, .31 - H, 90, 450, 14).slice(0, -1), true], [[[.54, .58], [.46, .3], [.24, .04]]]] },
  '-': { wide: .4, strokes: [[[[.02, .48], [.38, .48]]]] }, '.': { wide: W, strokes: [[[[H, 0], [H, W]]]] }, ':': { wide: W, strokes: [[[[H, .14], [H, .14 + W]]], [[[H, .6], [H, .6 + W]]]] }, "'": { wide: W, strokes: [[[[H, .72], [H, 1]]]] },
};
const GAP = .17, SPACE = .42;
/** How wide a line of letters is, for letters one metre high. */
export const lettersWide = (text: string, gap = GAP): number => [...text.toUpperCase()].reduce((w, c, i) => w + (c === ' ' ? SPACE : (GLYPHS[c]?.wide ?? SPACE) + (i ? gap : 0)), 0);

export interface LetterOptions extends PutOptions {
  /** How high they are, how deep from front to back, and how far apart (parts of their height). */
  high: number; deep?: number; gap?: number;
  paint: string;
  /** Where the point given is on the line: its left end, its middle or its right end. */
  from?: 'left' | 'middle' | 'right';
  /** Only their front and sides are made: they stand on something. */
  flush?: boolean;
}
/** A line of letters: the point is at their foot, in the plane of their back; they are read by who looks at the side that faces `faces`
 * degrees round from north. Returns how wide it is. */
export function letters(z: Zone, name: string, text: string, [x, y, q]: Point, faces: number, o: LetterOptions): number {
  const { high, deep = high * .18, gap = GAP, paint, from = 'middle', flush = false, ...put } = o, a = faces * Math.PI / 180, out = [Math.sin(a), -Math.cos(a)], along = [-out[1], out[0]].map(v => -v); // (their line runs to the reader's right)
  const wide = lettersWide(text, gap) * high, s = surface(); let at = from === 'left' ? 0 : from === 'middle' ? -wide / 2 : -wide;
  const place = (u: number, v: number, w: number): Point => [x + along[0] * u + out[0] * w, y + v, q + along[1] * u + out[1] * w];
  [...text.toUpperCase()].forEach((c, i) => {
    const glyph = GLYPHS[c]; if (c === ' ' || !glyph) { at += SPACE * high; return; }
    if (i) at += gap * high;
    for (const [corners, closed] of glyph.strokes) band(s, corners, closed === true, (u, v, w) => place(at + u * high, v * high, w * deep), out, along, flush);
    at += glyph.wide * high;
  });
  z.put(name, paint, s, { solid: false, ...put });
  return wide;
}
function band(s: Surface, line: readonly XY[], closed: boolean, at: (u: number, v: number, w: number) => Point, out: readonly number[], along: readonly number[], flush: boolean): void {
  const n = line.length, way = (i: number): XY => { const p = line[(i + n) % n], q = line[(i + 1 + n) % n], l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [(q[0] - p[0]) / l, (q[1] - p[1]) / l]; };
  const edge = (k: 1 | -1): XY[] => line.map((p, i) => {
    const a = closed || i ? way(i - 1) : way(0), b = closed || i < n - 1 ? way(i) : a, m: XY = [-(a[1] + b[1]), a[0] + b[0]], l = Math.hypot(...m) || 1, cos = (m[0] * -b[1] + m[1] * b[0]) / l, r = H * k / Math.max(.45, cos);
    return [p[0] + m[0] / l * r, p[1] + m[1] / l * r];
  });
  const L = edge(1), R = edge(-1), quad = (a: Point, b: Point, c: Point, d: Point, normal: readonly number[]): void => { const f = s.positions.length / 3; for (const p of [a, b, c, d]) { s.positions.push(...p); s.normals.push(normal[0], normal[1], normal[2]); s.uvs.push(p[0], p[1]); } s.indices.push(f, f + 1, f + 2, f, f + 2, f + 3); };
  const world = (u: number, v: number): number[] => [along[0] * u, v, along[1] * u], front = [out[0], 0, out[1]], rear = front.map(v => -v);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const j = (i + 1) % n, [u, v] = way(i);
    quad(at(...R[i], 1), at(...R[j], 1), at(...L[j], 1), at(...L[i], 1), front);
    if (!flush) quad(at(...R[j], 0), at(...R[i], 0), at(...L[i], 0), at(...L[j], 0), rear);
    quad(at(...L[i], 1), at(...L[j], 1), at(...L[j], 0), at(...L[i], 0), world(-v, u)); quad(at(...R[j], 1), at(...R[i], 1), at(...R[i], 0), at(...R[j], 0), world(v, -u));
  }
  if (!closed) for (const [i, k] of [[0, -1], [n - 1, 1]] as const) { const [u, v] = way(i ? n - 2 : 0), [a, b] = k > 0 ? [R[i], L[i]] : [L[i], R[i]]; quad(at(...a, 1), at(...a, 0), at(...b, 0), at(...b, 1), world(u * k, v * k)); }
}
