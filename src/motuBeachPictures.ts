import type { ToonPicture } from './toonScenery';

// WHAT IS PAINTED AT MOTU BEACH: on walls, on the ground, on boards and signs.
//
// Everything here is cut from flat shapes, as if with a knife: letters and pictures alike. The festival's figures are
// FIRE, TURTLE and WAVE, and the row of shark's teeth that runs under its copings: a tooth is also the gap in every
// letter. What is cut out has an ink edge and throws a shade to the lower right, as the letters do; what is painted on
// the ground is flat, and worn.
//
// A picture is drawn in metres from its upper left (y down). Those metres are its share of the one sheet they are all
// painted into: it may be laid at any size of the same shape. How they lie:
// * signs and boards: upright, on a board of their own size (a finger's breadth of it stays bare round the paint);
// * murals: upright on a plain wall, or on a floor with their upper edge away from the rider. 'mural-wave' and 'mural-arm'
//   stand on their lower edge, 'mural-lava' hangs from its upper one; the splashes have no way up;
// * strips, 'mark-start', 'mark-edge' and 'mark-flow' go on end to end;
// * marks: on the ground, their upper edge the way ahead, and laid up to twice as long as they are drawn (they are seen
//   from low down). 'mark-corner' is a ring's upper left corner: turn it for the others.

type C2D = CanvasRenderingContext2D;
type P = readonly [number, number];
/** A point of an outline; with a 1 behind it, a corner. */
type Knot = readonly [number, number, 1?];
type Line = readonly P[];
type Box = readonly [x: number, y: number, wide: number, tall: number];

const INK = '#1b3b4d', NAVY = '#1d4f66', BLUE = '#2a86b0', SEA = '#4db6c9', TEAL = '#2fa9a3', MINT = '#bce4cf', CREAM = '#f2e4c9', WHITE = '#faf1df';
const YELLOW = '#efbc52', EMBER = '#ec8f45', CORAL = '#e8795b', LAVA = '#d4512f', WINE = '#8d3a37', LIME = '#b6d884', LEAF = '#5aa565', FERN = '#2f6650';
const WOOD = '#a06e47', BARK = '#5f3d29', DARK = '#3d3947', SHELL = '#3f8a62', HEWN = '#dccdb2';
/** The judges' own colours. */
const MOSS = '#71a891', SOL = '#e8b55b', VOSS = '#bc5d48';

// ---- cutting shapes ------------------------------------------------------------------------------------------------
/** The same throw of the dice every time: 0 to 1 for a number. */
const dice = (n: number): number => { const v = Math.sin(n * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
function trace(c: C2D, shapes: readonly Line[], closed = true): void {
  c.beginPath();
  for (const s of shapes) { s.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); if (closed) c.closePath(); }
}
/** Shapes in one colour (where two of them overlap there is a hole). */
const fill = (c: C2D, colour: string, ...shapes: readonly Line[]): void => { c.fillStyle = colour; trace(c, shapes); c.fill('evenodd'); };
function line(c: C2D, colour: string, wide: number, points: Line, closed = false): void {
  c.strokeStyle = colour; c.lineWidth = wide; c.lineJoin = c.lineCap = 'round'; trace(c, [points], closed); c.stroke();
}
/** A shape with an edge round it. */
const inked = (c: C2D, colour: string, shape: Line, wide = .07, edge = INK): void => { line(c, edge, wide * 2, shape, true); fill(c, colour, shape); };
/** Painted only inside a shape. */
const within = (c: C2D, shape: Line, paint: () => void): void => { c.save(); trace(c, [shape]); c.clip(); paint(); c.restore(); };
/** Painted in a frame of its own: moved, turned (degrees), sized, or seen in a mirror. */
function put(c: C2D, x: number, y: number, turn: number, size: number, paint: () => void, mirror = false): void {
  c.save(); c.translate(x, y); c.rotate(turn * Math.PI / 180); c.scale(mirror ? -size : size, size); paint(); c.restore();
}
/** Painted twice: as it is, and in a mirror that stands at x = 0. */
const both = (c: C2D, paint: () => void): void => { paint(); put(c, 0, 0, 0, 1, paint, true); };

/** A flowing line through its knots, straight into its corners. */
function soft(knots: readonly Knot[], closed = true, n = 9): P[] {
  const out: P[] = [], k = knots.length, at = (i: number): Knot => knots[closed ? (i + k) % k : Math.min(k - 1, Math.max(0, i))];
  for (let i = 0; i < (closed ? k : k - 1); i++) {
    const a = at(i), b = at(i + 1);
    const way = (p: Knot, o: Knot, q: Knot, s: number): P => p[2] ? [p[0] + (b[0] - a[0]) / 3 * s, p[1] + (b[1] - a[1]) / 3 * s] : [p[0] + (q[0] - o[0]) / 6 * s, p[1] + (q[1] - o[1]) / 6 * s];
    const u = way(a, at(i - 1), b, 1), v = way(b, a, at(i + 2), -1);
    for (let j = 0; j < n; j++) {
      const t = j / n, s = 1 - t, q = [s * s * s, 3 * s * s * t, 3 * s * t * t, t * t * t];
      out.push([q[0] * a[0] + q[1] * u[0] + q[2] * v[0] + q[3] * b[0], q[0] * a[1] + q[1] * u[1] + q[2] * v[1] + q[3] * b[1]]);
    }
  }
  if (!closed) out.push([at(k - 1)[0], at(k - 1)[1]]);
  return out;
}
/** A shape of so many equal sides, a point up, or a circle. */
const round = (x: number, y: number, r: number, sides = 40, turn = 0, squash = 1): P[] => Array.from({ length: sides }, (_, i) => {
  const a = (i / sides * 360 + turn) * Math.PI / 180; return [x + Math.sin(a) * r, y - Math.cos(a) * r * squash];
});
const box = (x: number, y: number, w: number, h: number): P[] => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
const mirror = (shape: Line): P[] => shape.map(([x, y]) => [-x, y]);
/** A shape drawn in, every corner by so much toward its middle. */
function shrink(shape: Line, by: number): P[] {
  const x = shape.reduce((s, p) => s + p[0], 0) / shape.length, y = shape.reduce((s, p) => s + p[1], 0) / shape.length;
  return shape.map(p => { const k = Math.max(0, 1 - by / Math.hypot(p[0] - x, p[1] - y)); return [x + (p[0] - x) * k, y + (p[1] - y) * k]; });
}
/** How long a line is, and where one is after so many metres of it: the point and the way it runs. */
function walk(points: Line, closed = false): { long: number; at: (s: number) => [number, number, number, number] } {
  const list = closed ? [...points, points[0]] : points, sums = [0];
  for (let i = 1; i < list.length; i++) sums.push(sums[i - 1] + Math.hypot(list[i][0] - list[i - 1][0], list[i][1] - list[i - 1][1]));
  return { long: sums[sums.length - 1], at: s => {
    let i = 1; while (i < list.length - 1 && sums[i] < s) i++;
    const a = list[i - 1], b = list[i], l = sums[i] - sums[i - 1] || 1, t = (s - sums[i - 1]) / l;
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / l, (b[1] - a[1]) / l];
  } };
}
/** A band along a line, as wide at each part of its length (0 to 1) as `wide` says. */
function band(points: Line, wide: (t: number) => number): P[] {
  const w = walk(points), n = points.length * 2, left: P[] = [], right: P[] = [];
  for (let i = 0; i <= n; i++) { const [x, y, dx, dy] = w.at(w.long * i / n), r = wide(i / n) / 2; left.push([x + dy * r, y - dx * r]); right.push([x - dy * r, y + dx * r]); }
  return [...left, ...right.reverse()];
}
/** A row of shark's teeth on a line, to the left of the way it runs (`tall` below nothing: to its right). */
function teeth(c: C2D, colour: string, points: Line, count: number, tall: number, closed = false): void {
  const w = walk(points, closed), wide = w.long / count;
  c.fillStyle = colour;
  for (let i = 0; i < count; i++) {
    const a = w.at(wide * i), b = w.at(wide * (i + 1)), m = w.at(wide * (i + .5));
    trace(c, [[[a[0], a[1]], [m[0] + m[3] * tall, m[1] - m[2] * tall], [b[0], b[1]]]]); c.fill();
  }
}
/** The shade a cut-out throws: every side of its shapes drawn out to the lower right. */
function cast(c: C2D, [dx, dy]: P, shapes: readonly Line[], colour = NAVY, edge = .07): void {
  c.fillStyle = c.strokeStyle = colour; c.lineWidth = edge * 2; c.lineJoin = 'round'; c.beginPath();
  for (const s of shapes) s.forEach((p, i) => {
    const q = s[(i + 1) % s.length], [a, b] = (q[0] - p[0]) * dy > (q[1] - p[1]) * dx ? [p, q] : [q, p];
    c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(b[0] + dx, b[1] + dy); c.lineTo(a[0] + dx, a[1] + dy); c.closePath();
  });
  c.fill(); c.stroke();
}
/** A picture drawn at its own size and given another share of the sheet. */
const shared = (wide: number, tall: number, size: number, draw: (c: C2D) => void): ToonPicture => ({ wide: wide * size, tall: tall * size, draw: c => put(c, 0, 0, 0, size, () => draw(c)) });

// ---- letters -------------------------------------------------------------------------------------------------------
/** Each letter 100 tall: its outline and its holes, then the lines carved along the middle of its strokes. Straight cuts
 * only, no two of them quite square, and every opening a tooth. ('@' is an O that swims.) */
const CUT: Readonly<Record<string, string>> = {
  A: '0,100 24,1 61,-1 87,100 56,101 43,75 30,100|43,27 52,56 34,56;19,88 42,14 67,88',
  B: '0,0 52,1 71,14 70,35 60,48 75,61 76,84 57,101 1,100|30,21 50,32 30,42|31,59 53,70 31,81;15,12 15,88',
  C: '22,0 61,1 77,17 75,39 52,36 39,29 30,50 39,72 52,66 77,62 78,84 60,101 21,100 0,79 1,21;64,24 52,14 25,14 14,28 14,72 25,87 54,87 65,76',
  D: '0,1 50,0 78,23 80,73 53,100 1,101|31,24 50,39 50,63 31,77;15,88 15,13 45,13 65,30 66,68 47,87 15,88',
  E: '0,0 68,-1 66,25 32,33 62,41 61,58 32,67 67,75 68,100 1,101;57,12 15,12 15,88 57,88',
  F: '0,0 68,-1 66,26 32,35 61,43 60,62 33,69 34,100 0,101;57,12 15,12 15,88',
  G: '22,0 61,1 77,17 75,36 53,34 39,28 30,50 39,73 51,73 51,67 43,64 44,47 79,46 80,84 62,101 21,100 0,79 1,21;64,23 52,13 25,13 14,28 14,72 25,87 56,87 66,76 66,60',
  H: '0,1 32,0 37,36 47,36 52,1 84,-1 83,100 52,101 47,63 37,63 32,100 1,99;16,12 17,88|68,12 67,88',
  I: '0,1 35,-1 32,48 35,100 -1,101 3,52;17,12 17,88',
  J: '28,0 61,-1 62,79 45,101 17,100 0,83 1,60 22,59 25,73 30,66;45,12 45,76 38,87 22,87 14,78',
  K: '0,0 32,1 32,35 50,-1 86,0 60,47 88,101 53,100 32,64 32,101 1,100;16,12 16,88|68,11 41,50 70,89',
  L: '0,0 33,-1 33,72 67,69 66,101 1,100;16,12 16,87 56,87',
  M: '1,100 2,0 36,-1 54,38 73,0 106,1 108,99 76,101 75,56 55,86 34,55 32,100;17,88 18,14 54,62 90,14 92,88',
  N: '0,100 1,0 34,-1 56,43 55,1 86,0 87,100 54,101 31,57 32,99;15,88 15,12 71,88 71,12',
  O: '24,0 63,-1 86,22 88,76 64,101 23,100 0,78 1,23|44,22 58,36 58,64 43,78 30,63 30,37;27,14 61,13 73,27 74,72 60,87 27,87 14,74 14,28 27,14',
  P: '0,0 55,-1 75,15 76,46 57,67 33,67 34,100 1,101|31,21 51,33 32,46;15,88 15,12 51,12 62,22 62,42 52,54 34,54',
  Q: '24,0 63,-1 86,22 87,70 79,81 94,101 62,108 54,100 23,100 0,78 1,23|44,22 58,36 57,62 43,78 30,63 30,37;27,14 61,13 73,27 74,72 60,87 27,87 14,74 14,28 27,14',
  R: '0,0 55,-1 75,14 75,42 62,56 84,100 49,101 34,70 34,100 1,101|31,21 50,31 32,43;15,88 15,12 50,12 61,22 61,38 48,54 66,90',
  S: '20,0 59,-1 75,14 74,30 49,29 37,26 30,33 63,46 76,60 77,84 58,101 17,100 0,85 1,70 27,71 39,74 46,67 13,54 1,41 0,16;62,16 50,13 24,13 14,26 22,41 56,58 63,73 52,87 22,87 12,80',
  T: '0,0 81,-1 79,30 57,26 58,100 24,101 25,27 1,30;10,13 70,13|41,20 41,88',
  U: '0,0 32,-1 33,58 42,74 51,58 51,1 83,0 84,77 63,101 22,100 1,78;16,12 17,74 29,87 55,87 68,74 67,12',
  V: '0,1 34,0 44,60 55,-1 88,0 62,100 26,101;19,12 44,86 70,12',
  W: '0,0 33,1 39,54 49,16 68,15 80,54 86,0 118,1 101,100 70,101 59,62 49,100 17,101;18,12 34,86 58,28 85,86 102,12',
  X: '0,1 36,0 44,25 53,-1 88,1 64,49 90,100 54,101 44,74 34,100 -2,99 22,50;18,12 72,88|70,12 17,88',
  Y: '0,0 34,1 44,34 54,0 88,-1 61,60 61,100 28,101 28,60;18,12 44,52 70,12|44,52 44,88',
  Z: '2,0 74,-1 76,27 40,73 77,70 76,100 0,101 -1,74 35,28 1,30;12,13 58,13 15,87 64,87',
  0: '22,0 57,-1 78,21 79,78 58,101 21,100 0,79 1,22|40,24 51,38 51,62 39,77 29,62 29,38;25,13 54,13 65,27 65,73 54,87 25,87 14,74 14,27 25,13',
  1: '0,25 23,0 51,-1 52,100 20,101 19,38 2,45;12,28 36,12 36,88',
  2: '0,36 1,15 19,0 56,-1 75,15 74,43 45,72 77,70 76,100 0,101 -1,73 41,37 30,31;13,24 24,13 50,13 60,24 58,38 14,84 64,86',
  3: '1,0 72,-1 73,21 57,42 75,57 76,84 57,101 17,100 0,86 1,68 27,70 36,75 43,66 27,57 25,45 39,28 2,30;12,13 58,13 40,48 60,64 60,77 50,87 22,87 12,80',
  4: '44,0 73,-1 73,57 84,58 83,83 73,83 74,100 41,101 41,83 0,84 -1,60|42,31 42,58 24,59;57,88 57,14 14,70 72,70',
  5: '4,0 71,-1 69,28 34,29 33,37 57,36 76,53 75,84 56,101 17,100 0,86 1,67 27,69 37,73 44,65 37,58 3,60;60,14 18,14 18,47 50,47 60,58 60,76 50,87 22,87 12,80',
  6: '24,0 65,-1 70,26 43,28 36,37 58,37 77,54 76,83 57,101 21,100 0,79 1,24|33,57 47,69 33,80;60,13 28,13 14,28 14,72 26,88 52,88 62,76 62,58 52,48',
  7: '0,0 73,-1 74,27 43,101 6,100 38,29 1,31;12,14 60,14 26,88',
  8: '20,0 57,-1 74,14 73,36 63,47 77,60 77,84 58,101 19,100 0,85 1,60 14,47 2,36 4,13|38,20 49,30 38,40 28,30|39,58 51,70 38,82 27,70;24,12 52,12 61,24 54,42 24,54 14,68 24,88 54,88 63,76 52,54 24,42 16,24 24,12',
  9: '53,101 12,100 7,74 34,72 41,63 19,63 0,46 1,17 20,0 56,-1 77,21 76,76|44,43 30,31 44,20;17,87 49,87 63,72 63,28 51,12 25,12 15,24 15,42 25,52',
  '!': '0,0 35,-1 28,64 8,65|2,76 32,75 33,100 3,101;17,12 17,52', '?': '0,34 1,14 18,0 54,-1 73,15 72,40 54,54 52,66 23,67 22,48 42,34 30,30|22,76 53,75 54,100 23,101;13,24 23,13 50,13 59,24 57,36 38,48 38,58',
  '/': '26,-4 50,-5 24,104 0,105;', '-': '0,40 36,38 35,63 1,62;8,51 28,51', '+': '20,24 44,23 44,42 63,42 62,65 44,65 43,83 20,84 20,65 1,64 0,42 20,42;', '.': '0,75 29,73 30,100 1,101;', ':': '0,28 29,26 30,53 1,54|0,75 29,73 30,100 1,101;',
  ',': '2,75 31,73 28,98 10,116 6,101;', '*': '16,34 32,50 16,68 0,50;', "'": '0,0 28,-1 20,34 7,35;',
  '@': '24,0 32,0 30,-15 43,-23 57,-15 55,0 63,-1 67,3 88,-6 98,10 84,14 86,22 88,76 85,79 97,92 84,107 72,93 64,101 50,101 43,111 37,101 23,100 15,92 3,107 -9,92 3,81 0,78 1,23 3,14 -10,10 0,-6 20,3|44,22 58,36 58,64 43,78 30,63 30,37;27,14 61,13 73,27 74,72 60,87 27,87 14,74 14,28 27,14',
};
interface Cut { shapes: P[][]; bones: P[][]; /** Its edges at a dozen heights. */ left: number[]; right: number[]; wide: number }
const made = new Map<string, Cut>();
function cut(letter: string): Cut {
  let g = made.get(letter); if (g) return g;
  const points = (s: string): P[] => s.split(' ').map(q => q.split(',').map(Number) as unknown as P);
  const [shapes, bones] = (CUT[letter] ?? CUT['*']).split(';').map(half => half ? half.split('|').map(points) : []);
  const xs = shapes.flat().map(p => p[0]), lo = Math.min(...xs), wide = Math.max(...xs), left: number[] = [], right: number[] = [];
  for (let y = 4; y < 100; y += 8) {
    let a = lo + 22, b = wide - 22; // (where it has nothing at this height it still keeps its neighbour off)
    for (const s of shapes) s.forEach((p, i) => {
      const q = s[(i + 1) % s.length]; if ((p[1] - y) * (q[1] - y) > 0 || p[1] === q[1]) return;
      const x = p[0] + (q[0] - p[0]) * (y - p[1]) / (q[1] - p[1]); a = Math.min(a, x); b = Math.max(b, x);
    });
    left.push(a); right.push(b);
  }
  made.set(letter, g = { shapes, bones, left, right, wide }); return g;
}
/** How far a letter stands from the start of the one before it: moved out until the room between their edges comes to the
 * same for every pair (so an A slips under a T, and two straight stems keep apart). */
function step(before: string, after: string, room: number): number {
  const a = cut(before).right, b = cut(after).left, most = 26 + room, want = 12.5 + room;
  let x = 6.5 + room - Math.min(...a.map((r, i) => b[i] - r));
  while (a.reduce((sum, r, i) => sum + Math.min(most, x + b[i] - r), 0) / a.length < want) x += .5;
  return x;
}

export interface LetterStyle {
  face: string;
  /** The side they show, as if they stood up from the board; the line carved along them; the edge round them. */
  shade?: string; line?: string; edge?: string;
  /** Of the letters' height: how far the shade falls (right, down), how thick the line and the edge are. */
  drop?: P; lineWide?: number; edgeWide?: number;
  /** How much they jump (1 a little, 0 not at all), and by which throw of the dice. */
  bounce?: number; seed?: number;
  /** More room between them (hundredths of their height). */
  room?: number;
  side?: 'left' | 'middle' | 'right';
  /** The colour of an O that swims ('@'). */
  honu?: string;
  /** Painted inside the letters, in the picture's own metres. */
  inside?: (c: C2D) => void;
}
/** A line of letters in a box: as tall as the box, closed up to its width if they must be, and smaller only after that.
 * There are capitals, figures and ! ? / - + . , : ' in it, and '@' is an O that swims: a turtle. */
export function letters(c: C2D, text: string, [x, y, w, h]: Box, style: LetterStyle): void {
  const { face, shade, line: carved, edge, drop = [.055, .085], lineWide = .042, edgeWide = .06, bounce = 1, seed = 1, room = 0, side = 'middle', honu = face, inside } = style;
  const at: [string, number][] = []; let pen = 0, last = '';
  for (const k of text.toUpperCase()) {
    if (k === ' ') { pen += (last ? cut(last).wide : 0) + 32 + room; last = ''; continue; }
    if (last) pen += step(last, k, room);
    at.push([k, pen]); last = k;
  }
  const long = pen + (last ? cut(last).wide : 0), fit = Math.min(1, w / (long * h / 100)), Y = h / 100 * Math.min(1, fit / .8), X = Y * Math.max(.8, fit), tall = 100 * Y;
  const left = x + (side === 'left' ? 0 : (w - long * X) * (side === 'right' ? 1 : .5)), top = y + (h - tall) / 2;
  // (each turned a little and moved up or down a little, about its own middle)
  const set = at.map(([k, start], i) => {
    const g = cut(k), mid = g.wide / 2, turn = (dice(seed * 17 + i * 3) - .5) * .05 * bounce, jump = (dice(seed * 29 + i * 7 + 1) - .5) * 5 * bounce, cos = Math.cos(turn), sin = Math.sin(turn);
    const place = ([px, py]: P): P => { const u = px - mid, v = py - 50; return [left + (start + mid + u * cos - v * sin) * X, top + (50 + u * sin + v * cos + jump) * Y]; };
    return { k, shapes: g.shapes.map(s => s.map(place)), bones: g.bones.map(s => s.map(place)) };
  });
  c.save(); c.lineJoin = 'miter'; c.miterLimit = 2.6; c.lineCap = 'butt';
  if (shade) {
    c.fillStyle = c.strokeStyle = shade; c.lineWidth = edgeWide * 2 * tall;
    const steps = Math.ceil(Math.hypot(...drop) * tall * 100) + 1; // (a copy for every centimetre it falls)
    for (const l of set) for (let k = steps; k; k--) {
      c.save(); c.translate(drop[0] * tall * k / steps, drop[1] * tall * k / steps); trace(c, l.shapes); c.fill('evenodd'); if (edge) c.stroke(); c.restore();
    }
  }
  if (edge) { // (it closes the holes in them, too)
    c.fillStyle = c.strokeStyle = edge; c.lineWidth = edgeWide * 2 * tall;
    for (const l of set) for (const s of l.shapes) { trace(c, [s]); c.fill(); c.stroke(); }
  }
  for (const l of set) {
    c.fillStyle = l.k === '@' ? honu : face; trace(c, l.shapes); c.fill('evenodd');
    if (inside) { c.save(); c.clip('evenodd'); inside(c); c.restore(); }
    if (carved) { c.strokeStyle = carved; c.lineWidth = lineWide * tall; trace(c, l.bones, false); c.stroke(); }
  }
  c.restore();
}

// ---- the festival's figures ------------------------------------------------------------------------------------------
/** A flame of three tongues, its foot at (0, 1) and its tip at (0, -1). */
const FLAME: Line = [[.06, -1.08], [.3, -.56], [.46, -.78], [.74, -.12], [.66, .46], [.34, .9], [-.22, .94], [-.62, .56], [-.74, .02], [-.56, -.42], [-.36, -.12], [-.24, -.66]];
function flame(c: C2D, outer = CORAL, inner = YELLOW, heart = WHITE): void {
  fill(c, outer, FLAME); fill(c, inner, [[.02, -.42], [.2, -.06], [.34, -.2], [.46, .22], [.38, .6], [.18, .84], [-.14, .86], [-.4, .58], [-.44, .24], [-.28, .02], [-.16, .2]]);
  fill(c, heart, [[0, .12], [.17, .42], [.14, .68], [0, .8], [-.17, .68], [-.18, .44]]);
}
/** A wave that breaks to the right, two wide and a little less tall. */
const CURL = soft([[-1.08, .74, 1], [-.72, .28], [-.42, -.34], [.08, -.78], [.62, -.72], [.98, -.32], [1, .12, 1], [.74, -.14], [.44, -.2], [.2, -.02], [.18, .3], [.44, .52], [.78, .54], [1.1, .42, 1], [1.02, .84, 1], [-.98, .86, 1]]);
function curl(c: C2D, water = SEA, back = BLUE, foam = WHITE): void {
  fill(c, water, CURL);
  fill(c, back, soft([[-.86, .7, 1], [-.5, .2], [-.24, -.24], [.12, -.52], [.46, -.5, 1], [.16, -.3], [-.06, 0], [-.04, .36], [.16, .64, 1], [-.3, .74]]));
  fill(c, foam, soft([[-.2, -.6, 1], [.08, -.84], [.64, -.8], [1.02, -.38], [1.02, .14, 1], [.9, -.04, 1], [.82, .06, 1], [.74, -.22, 1], [.62, -.12, 1], [.52, -.4, 1], [.36, -.36, 1], [.3, -.58, 1], [.1, -.5, 1]]));
}
/** A scute of the turtle's shell: six sides, a ring in it. */
function scute(c: C2D, x: number, y: number, r: number, colour: string, ring?: string): void {
  fill(c, colour, round(x, y, r, 6)); if (ring) fill(c, ring, round(x, y, r * .74, 6), round(x, y, r * .54, 6));
}
/** One lozenge in another. */
function lozenge(c: C2D, x: number, y: number, w: number, h: number, outer: string, inner?: string): void {
  const at = (k: number): P[] => [[x, y - h * k], [x + w * k, y], [x, y + h * k], [x - w * k, y]];
  fill(c, outer, at(1)); if (inner) fill(c, inner, at(.5));
}
/** Water: its level swells and sinks by `by`, in so many steps from one side to the other, and all under it down to `foot` is of its colour. */
function swell(y: number, by: number, from: number, to: number, count: number, foot: number): P[] {
  const level = Array.from({ length: count + 1 }, (_, i): Knot => [from + (to - from) * i / count, y + (i % 2 ? -by : by), ...(i % count ? [] : [1])] as unknown as Knot);
  return soft([...level, [to, foot, 1], [from, foot, 1]]);
}
/** Rays from a point, for the ground behind something (degrees from straight up). */
function rays(c: C2D, colour: string, x: number, y: number, r: number, count: number, from = -90, to = 90): void {
  const at = (k: number): P => { const a = (from + (to - from) * k / count) * Math.PI / 180; return [x + Math.sin(a) * r, y - Math.cos(a) * r]; };
  for (let i = 0; i < count; i++) fill(c, colour, [[x, y], at(i + .25), at(i + .75)]);
}
/** One long point of two tones, as a compass or a sun has: its tip `long` away, `wide` to each side at `foot`, its root at `root`. */
const point = (c: C2D, turn: number, long: number, wide: number, foot: number, root: number, light: string, dark: string): void => put(c, 0, 0, turn, 1, () => {
  fill(c, light, [[0, -long], [-wide, -foot], [0, -root], [wide, -foot]]); fill(c, dark, [[0, -long], [wide, -foot], [0, -root]]);
});
/** The turtle from above, swimming up the picture; its middle at (0, 0), some 6.6 across. */
function turtle(c: C2D): void {
  const rim: P[] = [[0, -2.02], [.62, -1.92], [1.16, -1.58], [1.5, -1.02], [1.62, -.36], [1.56, .34], [1.34, .98], [.96, 1.52], [.46, 1.92], [0, 2.16]], shell = [...rim, ...mirror(rim).slice(1, -1).reverse()];
  const arm = soft([[.86, -1.72, 1], [1.62, -2.24], [2.5, -2.3], [3.08, -1.75], [3.26, -.72, 1], [2.72, -1.2], [2.12, -1.34], [1.42, -.98, 1]]), leg = soft([[.98, 1.36, 1], [1.5, 1.86], [1.84, 2.5], [1.74, 3.08, 1], [1.2, 2.72], [.76, 2.3], [.5, 1.8, 1]]);
  const head = soft([[-.4, -1.9, 1], [-.46, -2.46], [-.3, -2.94], [0, -3.1], [.3, -2.94], [.46, -2.46], [.4, -1.9, 1]]), tail: P[] = [[-.2, 2], [0, 2.66], [.2, 2]], all = [arm, mirror(arm), leg, mirror(leg), head, tail, shell];
  cast(c, [.14, .18], all); for (const s of all) inked(c, LIME, s, .08);
  both(c, () => {
    within(c, arm, () => { teeth(c, LEAF, soft([[1.2, -2.0], [1.72, -2.3], [2.5, -2.36], [3.14, -1.8], [3.34, -.7]], false), 8, -.34); fill(c, LEAF, [[1.7, -1.5], [2, -1.75], [2.12, -1.46], [1.86, -1.32]]); });
    within(c, leg, () => teeth(c, LEAF, soft([[1.2, 1.4], [1.6, 1.86], [1.92, 2.5], [1.8, 3.2]], false), 5, -.26));
    fill(c, INK, round(.27, -2.62, .085, 8));
  });
  lozenge(c, 0, -2.42, .17, .26, LEAF);
  // the shell: a rim of small scutes, four broad ones down each side, five down its back
  inked(c, INK, shell, .08);
  const b = rim.map(([x, y]): P => [x * .82, y * .82]), n: P[] = [b[1], [.3, -.98], [.54, -.62], [.3, -.24], [.56, .14], [.28, .52], [.46, .86], [.22, 1.18], b[8]], low: P = [.96, 1.04];
  const tile = (shape: P[], colour: string, ring: string, heart?: string): void => { fill(c, colour, shrink(shape, .055)); fill(c, ring, shrink(shape, .19)); if (heart) fill(c, heart, shrink(shape, .33)); };
  both(c, () => {
    for (let i = 0; i < 9; i++) fill(c, i % 2 ? LEAF : SHELL, shrink([rim[i], rim[i + 1], b[i + 1], b[i]], .05));
    for (const s of [[n[0], b[2], b[3], n[2], n[1]], [n[2], b[3], b[4], b[5], n[4], n[3]], [n[4], b[5], b[6], low, n[6], n[5]], [n[6], low, b[7], n[8], n[7]]]) tile(s, SHELL, LEAF);
  });
  const back = (...right: P[]): P[] => [...right, ...mirror(right).reverse()];
  tile([b[0], ...back(n[0], n[1])], YELLOW, EMBER); for (const i of [1, 3, 5]) tile(back(n[i], n[i + 1], n[i + 2]), YELLOW, EMBER, YELLOW);
  tile([n[7], n[8], b[9], ...mirror([n[7], n[8]]).reverse()], YELLOW, EMBER);
}
/** Paint thrown at a floor, seen from above: arms with round ends, drops flung out past them; its middle at (0, 0), some 3.6 across. */
function splash(c: C2D, seed: number, outer: string, middle: string, heart: string): void {
  const arms = 11, k: Knot[] = [], drops: P[][] = [];
  for (let i = 0; i < arms; i++) {
    const a = (i + (dice(seed + i) - .5) * .5) / arms * Math.PI * 2, r = 1 + dice(seed * 3 + i) * .62, w = .13 + dice(seed * 7 + i) * .08, next = (i + .5 + (dice(seed + i + 1) + dice(seed + i) - 1) * .25) / arms * Math.PI * 2;
    const on = (far: number, side: number): Knot => [Math.sin(a) * far + Math.cos(a) * side, -Math.cos(a) * far + Math.sin(a) * side];
    k.push(on(.95, -w * .7), on(r - w, -w), on(r, 0), on(r - w, w), on(.95, w * .7), [Math.sin(next) * .76, -Math.cos(next) * .76]);
    if (r < 1.42) { const [x, y] = on(r + .26, 0); drops.push(round(x, y, .07 + dice(seed * 5 + i) * .07, 12)); }
  }
  const shape = soft(k, true, 6), nearer = (f: number): P[] => shape.map(([x, y]) => { const r = Math.hypot(x, y), q = Math.min(r, .8 + (r - .8) * .7) * f; return [x / r * q, y / r * q]; });
  cast(c, [.08, .1], [shape, ...drops], NAVY, .06); inked(c, outer, shape, .065); for (const d of drops) inked(c, middle, d, .05);
  fill(c, middle, nearer(.8)); fill(c, heart, nearer(.5));
}

// ---- signs -----------------------------------------------------------------------------------------------------------
/** The painted face of a hand-built board: its corners sawn off, its edges not quite straight, the joints of its planks showing
 * through, and a strip of the bare board left round it. Returns its outline. */
function board(c: C2D, w: number, h: number, colour: string, joint: string, seed = 1, planks = 3): P[] {
  const m = .055, o = (k: number): number => (dice(seed * 31 + k) - .5) * .05, [a, b, d, e] = [0, 1, 2, 3].map(k => .09 + dice(seed * 13 + k) * .09);
  const face: P[] = [[m + a, m + o(1)], [w * .36, m + o(2)], [w * .7, m + o(3)], [w - m - b, m + o(4)], [w - m + o(5), m + b], [w - m + o(6), h * .55], [w - m + o(7), h - m - d],
    [w - m - d, h - m + o(8)], [w * .6, h - m + o(9)], [w * .28, h - m + o(10)], [m + e, h - m + o(11)], [m + o(12), h - m - e], [m + o(13), h * .45], [m + o(14), m + a]];
  fill(c, colour, face);
  within(c, face, () => { for (let k = 1; k < planks; k++) line(c, joint, .025, [[0, h * k / planks + o(20 + k)], [w * .5, h * k / planks + o(30 + k)], [w, h * k / planks + o(40 + k)]]); });
  return face;
}
/** A strip of cloth with its ends cut to a swallow's tail. */
const ribbon = (x: number, y: number, w: number, h: number, tail = .28): P[] => [[x, y + .02], [x + w * .5, y - .02], [x + w, y + .03], [x + w - tail, y + h * .52], [x + w + .02, y + h], [x + w * .5, y + h + .03], [x - .02, y + h - .02], [x + tail, y + h * .5]];
/** A name on a painted board, and nothing else: for any place, stall or arm of a finger post. */
export const plate = (name: string, wide: number, tall: number, field: string, face: string, shade: string, seed = 1, joint = field): ToonPicture => ({ wide, tall, draw(c) {
  board(c, wide, tall, field, joint, seed, 2); letters(c, name, [tall / 3, tall * .21, wide - tall * .71, tall * .55], { face, shade, honu: YELLOW, seed });
} });

const signs: Record<string, ToonPicture> = {
  'sign-invitational': { wide: 8, tall: 2.4, draw(c) {
    const face = board(c, 8, 2.4, NAVY, '#184556', 3);
    within(c, face, () => rays(c, '#26627b', 4, 2.75, 5, 13));
    letters(c, 'M@TU BEACH', [.4, .36, 7.1, 1.06], { face: WHITE, shade: CORAL, honu: LIME, drop: [.06, .09], seed: 4 });
    fill(c, WINE, ribbon(1.62, 1.74, 4.9, .5)); fill(c, CORAL, ribbon(1.56, 1.67, 4.9, .5));
    letters(c, 'INVITATIONAL', [1.95, 1.745, 4.1, .36], { face: WHITE, seed: 2, room: 3 });
    put(c, .88, 1.95, -4, .33, () => flame(c)); put(c, 7.14, 1.9, 0, .4, () => curl(c));
  } },
  'sign-surf-club': { wide: 6, tall: 1.5, draw(c) {
    board(c, 6, 1.5, TEAL, '#26938e', 5);
    letters(c, 'M@TU SURF CLUB', [.3, .24, 5.35, .68], { face: WHITE, shade: NAVY, honu: YELLOW, seed: 6 });
    const deck = soft([[.5, 1.2], [.62, 1.03], [2, .985], [4.4, .99], [5.2, 1.06], [5.62, 1.22, 1], [5.2, 1.36], [4.4, 1.41], [2, 1.415], [.62, 1.38]]);
    fill(c, YELLOW, deck); within(c, deck, () => fill(c, CORAL, box(.84, .9, .1, .6), box(5.02, .9, .1, .6)));
    letters(c, 'BOARDS / WAX / COLD DRINKS', [1.06, 1.09, 3.86, .22], { face: NAVY, room: 5, bounce: .6 });
  } },
  'sign-shack': plate('THE SHACK', 3.6, .9, YELLOW, NAVY, CORAL, 7, '#d9a43c'),
  'judges-sign': { wide: 4.8, tall: 1.2, draw(c) {
    const face = board(c, 4.8, 1.2, NAVY, '#184556', 9, 2);
    within(c, face, () => [MOSS, SOL, VOSS].forEach((colour, i) => { const x = i * 1.6; fill(c, colour, box(x, 1.02, 1.6, .2)); teeth(c, colour, [[x, 1.03], [x + 1.6, 1.03]], 8, .11); }));
    letters(c, 'JUDGES', [.45, .15, 3.8, .66], { face: WHITE, shade: CORAL, seed: 5 });
  } },
  'score-board': { wide: 4.8, tall: 2.4, draw(c) {
    board(c, 4.8, 2.4, NAVY, '#184556', 11);
    fill(c, CORAL, [[.16, .17], [4.63, .15], [4.62, .56], [2.4, .59], [.17, .57]]);
    letters(c, 'SCORES', [.34, .23, 1.6, .27], { face: WHITE, side: 'left', room: 3 });
    ['1', '2', '3'].forEach((k, i) => letters(c, k, [2.18 + i * .83, .23, .62, .27], { face: WHITE, seed: i }));
    ([['MOSS', MOSS], ['SOL', SOL], ['VOSS', VOSS]] as const).forEach(([name, colour], i) => {
      const y = .74 + i * .52;
      fill(c, colour, [[.18, y + .21], [.32, y], [1.98, y + .01], [2, y + .4], [.33, y + .42]]); letters(c, name, [.46, y + .07, 1.4, .27], { face: WHITE, shade: INK, side: 'left', room: 2, seed: i + 3 });
      // (each window two flaps with nothing on them)
      for (let k = 0; k < 3; k++) { const x = 2.18 + k * .83; fill(c, '#123040', [[x, y], [x + .7, y + .01], [x + .71, y + .4], [x - .01, y + .41]]); fill(c, '#2b6780', box(x + .06, y + .195, .58, .025)); }
    });
  } },
  'sign-the-break': { wide: 6, tall: 1.5, draw(c) {
    const face = board(c, 6, 1.5, BLUE, '#24769c', 13);
    within(c, face, () => { fill(c, NAVY, swell(1.1, .07, -.1, 6.1, 7, 1.6)); put(c, 5.12, .84, 0, .62, () => curl(c, SEA, NAVY)); fill(c, SEA, swell(1.25, .06, -.1, 6.1, 8, 1.6)); });
    letters(c, 'THE BREAK', [.32, .22, 4.1, .84], { face: WHITE, shade: NAVY, seed: 2 });
  } },
  'sign-marae': { wide: 6, tall: 1.5, draw(c) {
    const face = board(c, 6, 1.5, DARK, '#2f2c3a', 17);
    within(c, face, () => { for (const x of [.42, 5.58]) for (const y of [.31, .75, 1.19]) lozenge(c, x, y, .24, .21, EMBER, DARK); });
    letters(c, 'MARAE', [.86, .22, 4.28, .98], { face: WHITE, shade: LAVA, line: '#d0a36c', lineWide: .036, seed: 3 });
  } },
  'sign-honu': { wide: 6, tall: 1.5, draw(c) {
    const face = board(c, 6, 1.5, FERN, '#275643', 19);
    within(c, face, () => { for (const [x, y] of [[.06, .1], [.8, .1], [.43, .74], [.06, 1.38], [.8, 1.38]]) for (const at of [x, 6 - x]) scute(c, at, y, .395, '#3b7d5c', LEAF); });
    letters(c, 'H@NU', [1.1, .27, 3.8, .94], { face: LIME, shade: INK, honu: YELLOW, seed: 8 });
  } },
  'sign-pier': { wide: 6, tall: 1.5, draw(c) {
    const face = board(c, 6, 1.5, CREAM, '#d8c5a2', 23);
    within(c, face, () => {
      for (const [x, y] of [[.2, .22], [.55, .5], [5.24, .5], [5.59, .22]]) { // (its piles, with a rope round each)
        fill(c, WOOD, [[x, y + .1], [x + .1, y], [x + .22, y + .1], [x + .22, 1.5], [x, 1.5]]); fill(c, CORAL, box(x - .03, y + .26, .28, .08), box(x - .03, y + .4, .28, .08));
      }
      fill(c, TEAL, swell(1.2, .06, -.1, 6.1, 10, 1.6));
    });
    letters(c, 'THE PIER', [.92, .22, 4.12, .8], { face: NAVY, shade: CORAL, seed: 5 });
  } },
  'sign-start': { wide: 6, tall: 1.5, draw(c) {
    const face = board(c, 6, 1.5, LAVA, '#b84427', 29);
    within(c, face, () => { teeth(c, YELLOW, [[-.1, 1.5], [6.1, 1.5]], 21, .3); teeth(c, YELLOW, [[6.1, 0], [-.1, 0]], 21, .24); });
    for (const x of [.74, 5.26]) put(c, x, .76, 0, .44, () => flame(c, EMBER));
    letters(c, 'START', [1.3, .3, 3.4, .9], { face: WHITE, shade: WINE, seed: 6, room: 4 });
  } },
  // ---- names of places, for the arms of a finger post (they point no way themselves)
  'way-break': plate('THE BREAK', 2.4, .6, BLUE, WHITE, NAVY, 3), 'way-marae': plate('MARAE', 2.4, .6, DARK, WHITE, LAVA, 5), 'way-honu': plate('H@NU', 2.4, .6, FERN, LIME, INK, 8),
  'way-pier': plate('THE PIER', 2.4, .6, CREAM, NAVY, CORAL, 4), 'way-club': plate('SURF CLUB', 2.4, .6, TEAL, WHITE, NAVY, 6),
  // ---- the boards round the course: this game's own names, and what a beach sells
  'board-1': { wide: 3.6, tall: .9, draw(c) {
    const face = board(c, 3.6, .9, CORAL, '#d0654a', 31, 2);
    within(c, face, () => { // (a mast, and what it sends out)
      for (const r of [.5, .36, .22]) fill(c, YELLOW, round(.54, .5, r), round(.54, .5, r - .07));
      fill(c, CORAL, [[.54, .5], [.06, 1.1], [1.04, 1.1]]); fill(c, INK, [[.5, .46], [.58, .46], [.7, .95], [.38, .95]]); fill(c, INK, round(.54, .48, .09, 6));
    });
    letters(c, 'REEF RADIO', [1.14, .24, 2.28, .41], { face: WHITE, shade: WINE, seed: 3 });
  } },
  'board-2': { wide: 3.6, tall: .9, draw(c) {
    board(c, 3.6, .9, YELLOW, '#d9a43c', 37, 2);
    letters(c, "PISUPO PETE'S", [.2, .24, 2.5, .4], { face: LAVA, shade: INK, seed: 5 });
    fill(c, INK, round(3.1, .69, .3, 24, 0, .32)); fill(c, INK, box(2.8, .27, .6, .42)); fill(c, LAVA, box(2.84, .27, .52, .42)); fill(c, CREAM, box(2.84, .41, .52, .17)); // (a tin)
    fill(c, INK, round(3.1, .27, .3, 24, 0, .32)); fill(c, '#c9d2cd', round(3.1, .26, .25, 24, 0, .3));
  } },
  'board-3': { wide: 3.6, tall: .9, draw(c) {
    const face = board(c, 3.6, .9, SEA, '#40a2b5', 41, 2);
    within(c, face, () => { for (let k = 0; k < 4; k++) { const x = 2.36 + k * .16; fill(c, k % 2 ? WHITE : NAVY, [[x, 1], [x + .5, -.1], [x + .66, -.1], [x + .16, 1]]); } });
    letters(c, 'WAX', [.26, .15, 2.1, .56], { face: WHITE, shade: NAVY, seed: 9 });
  } },
  'board-4': { wide: 3.6, tall: .9, draw(c) {
    const face = board(c, 3.6, .9, '#8fd0de', '#7cbccb', 43, 2);
    within(c, face, () => { for (let k = 0; k < 13; k++) fill(c, WHITE, [[k * .3 - .1, -.1], [k * .3 + .2, -.1], [k * .3 + .06, .16 + dice(k + 3) * .16]]); });
    letters(c, 'ICE COLD', [.3, .24, 3, .46], { face: NAVY, shade: WHITE, drop: [.05, .07], seed: 4 });
  } },
  'board-5': { wide: 3.6, tall: .9, draw(c) {
    board(c, 3.6, .9, BARK, '#4f3222', 47, 2);
    fill(c, WOOD, round(.5, .45, .33, 9, 10)); fill(c, WHITE, round(.5, .45, .26, 9, 4)); fill(c, '#cfe3dc', round(.51, .47, .15, 7, 4));
    letters(c, 'COCONUT RALLY', [.94, .26, 2.5, .38], { face: YELLOW, shade: LAVA, seed: 2 });
  } },
  'board-6': { wide: 3.6, tall: .9, draw(c) {
    board(c, 3.6, .9, EMBER, '#d67c33', 53, 2);
    letters(c, 'UGA BEACH', [.2, .22, 2.4, .43], { face: WHITE, shade: WINE, seed: 7 });
    put(c, 3.05, .5, 0, .33, () => { // (a crab)
      both(c, () => {
        line(c, WINE, .14, [[.5, .2], [.86, .02], [.8, -.4]]); for (const k of [0, 1, 2]) line(c, WINE, .1, [[.4, .4], [.86 - k * .1, .42 + k * .16], [.92 - k * .16, .6 + k * .16]]);
        fill(c, WINE, [[.62, -.38], [.52, -.86], [.82, -.62], [.94, -.96], [1.12, -.6], [.96, -.3]]);
      });
      fill(c, WINE, round(0, .32, .62, 10, 18, .62)); fill(c, WHITE, box(-.24, -.24, .14, .2), box(.1, -.24, .14, .2)); fill(c, INK, box(-.2, -.22, .07, .1), box(.13, -.22, .07, .1));
    });
  } },
};

// ---- murals ----------------------------------------------------------------------------------------------------------
const drops = (c: C2D, colour: string, list: readonly (readonly [x: number, y: number, r: number])[], edge = .05): void => { for (const [x, y, r] of list) inked(c, colour, round(x, y, r, 6, x * 40), edge); };
/** A fish, two metres long: its body, and its fins and its marks in another colour (teeth, stripes or lozenges). */
function fish(c: C2D, body: string, mark: string, kind: 'teeth' | 'stripes' | 'lozenges'): void {
  const skin = soft([[1.02, .04, 1], [.62, -.38], [.02, -.52], [-.5, -.24], [-.78, -.08, 1], [-.78, .1, 1], [-.5, .26], [.02, .5], [.62, .4]]);
  const fins: P[][] = [[[-.66, 0], [-1.16, -.48], [-.98, .02], [-1.14, .5]], [[.2, -.44], [-.34, -.74], [-.34, -.34]], [[.06, .44], [-.38, .7], [-.32, .34]]];
  cast(c, [.05, .08], [skin, ...fins], NAVY, .055); for (const s of fins) inked(c, mark, s, .055); inked(c, body, skin, .055);
  within(c, skin, () => {
    if (kind === 'teeth') { teeth(c, mark, [[.4, -.62], [-.9, -.62]], 5, .36); teeth(c, mark, [[-.9, .62], [.4, .62]], 5, .36); }
    if (kind === 'stripes') for (const x of [.3, .02, -.26, -.54]) fill(c, mark, [[x, -.7], [x + .14, -.7], [x + .24, 0], [x + .14, .7], [x, .7], [x + .1, 0]]);
    if (kind === 'lozenges') for (const [x, y] of [[.18, 0], [-.12, -.2], [-.12, .2], [-.42, 0]]) lozenge(c, x, y, .15, .17, mark);
    fill(c, mark, [[.5, -.6], [.6, -.6], [.5, 0], [.6, .6], [.5, .6], [.4, 0]]);
  });
  fill(c, WHITE, round(.72, -.08, .115, 8)); fill(c, INK, round(.74, -.08, .06, 6));
}

const murals: Record<string, ToonPicture> = {
  // ---- square: for floors, bowl bottoms and ends of walls
  'mural-honu': shared(7, 7, .7714, c => {
    put(c, 3.45, 3.6, 0, 1, () => both(c, () => { // (the water it leaves behind it)
      for (const [way, wide] of [[[[2.2, -.5], [2.55, .5], [2.35, 1.5]], .2], [[[2.72, .2], [3, .95], [2.86, 1.75]], .16], [[[.9, -2.72], [1.6, -3.02], [2.4, -2.96]], .16]] as [Knot[], number][]) fill(c, WHITE, band(soft(way, false), t => wide * Math.sin(Math.PI * t)));
    }));
    put(c, 3.43, 3.55, 0, 1, () => turtle(c));
  }),
  'mural-sun': shared(6, 6, .9, c => put(c, 3, 3, 0, 1, () => {
    const long = (i: number): number => i % 2 ? 2.36 : 2.86, wide = (i: number): number => i % 2 ? .3 : .33;
    for (let i = 0; i < 16; i++) put(c, 0, 0, i * 22.5, 1, () => line(c, INK, .11, [[0, -long(i)], [wide(i), -1.6], [-wide(i), -1.6]], true));
    for (let i = 0; i < 16; i++) point(c, i * 22.5, long(i), wide(i), 1.7, 1.7, i % 2 ? CORAL : YELLOW, i % 2 ? LAVA : EMBER);
    fill(c, INK, round(0, 0, 1.72)); fill(c, WHITE, round(0, 0, 1.63)); teeth(c, INK, round(0, 0, 1.66, 56).reverse(), 28, .23, true); fill(c, INK, round(0, 0, 1.36));
    const disc = round(0, 0, 1.29); fill(c, YELLOW, disc);
    within(c, disc, () => { for (const [y, colour] of [[.02, CORAL], [.14, YELLOW], [.3, CORAL], [.47, YELLOW], [.62, CORAL], [.84, YELLOW], [.98, CORAL]] as const) fill(c, colour, swell(y, .055, -1.4, 1.4, 4, 1.4)); });
  })),
  'mural-star': shared(7, 7, .7714, c => put(c, 3.5, 3.5, 0, 1, () => {
    // the navigators' star: eight quarters of the sky over a swell from each corner of the sea
    fill(c, INK, round(0, 0, 3.44, 48)); fill(c, CREAM, round(0, 0, 3.35, 48)); teeth(c, CORAL, round(0, 0, 3.38, 64).reverse(), 32, .33, true); fill(c, INK, round(0, 0, 2.98, 48));
    const sea = round(0, 0, 2.9, 48); fill(c, NAVY, sea);
    within(c, sea, () => { for (const a of [45, 135, 225, 315]) for (const [r, colour] of [[1.5, BLUE], [1.22, NAVY], [.94, SEA], [.66, NAVY], [.38, BLUE]] as const) put(c, 0, 0, a, 1, () => fill(c, colour, round(0, -2.98, r, 28))); });
    for (let i = 0; i < 8; i++) point(c, i * 45 + 22.5, 2, .2, .62, 0, YELLOW, EMBER);
    for (let i = 0; i < 4; i++) point(c, i * 90 + 45, 2.2, .42, .62, 0, CORAL, WINE);
    for (let i = 0; i < 4; i++) point(c, i * 90, 2.76, .5, .6, 0, WHITE, '#d3bd93');
    scute(c, 0, 0, .52, INK); scute(c, 0, 0, .44, LEAF, LIME); scute(c, 0, 0, .15, YELLOW);
  })),
  'mural-face': shared(4, 5, 1.08, c => {
    // a face that is all pattern: the sun over its brow, two scutes for eyes, a swell on each cheek, a mouth of teeth
    const skin: P[] = [[.62, .3], [2, .14], [3.38, .3], [3.8, 1.3], [3.72, 3.2], [3.1, 4.38], [2, 4.78], [.9, 4.38], [.28, 3.2], [.2, 1.3]];
    cast(c, [.1, .13], [skin]); inked(c, WOOD, skin, .09);
    within(c, skin, () => {
      fill(c, LAVA, box(0, 0, 4, 1.62)); rays(c, YELLOW, 2, 1.66, 2.6, 9);
      for (const [r, colour] of [[.74, INK], [.64, YELLOW], [.4, CORAL]] as const) fill(c, colour, round(2, 1.66, r, 24));
      fill(c, WOOD, box(0, 1.62, 4, 3.4));
      put(c, 2, 0, 0, 1, () => both(c, () => {
        for (const [r, colour] of [[1.02, INK], [.94, SEA], [.72, NAVY], [.52, SEA], [.32, NAVY]] as const) fill(c, colour, round(1.86, 3.36, r, 26));
        inked(c, WHITE, soft([[.1, 1.98, 1], [.5, 1.44], [1.2, 1.24], [1.8, 1.5], [1.9, 2.1, 1], [1.56, 1.8], [1.1, 1.64], [.62, 1.84], [.34, 2.34, 1]]), .06); // (its brow is a wave)
        for (const [r, colour] of [[.56, INK], [.48, WHITE], [.34, TEAL], [.19, INK]] as const) fill(c, colour, round(.98, 2.26, r, 6));
      }));
      const mouth: P[] = [[.84, 3.46], [2, 3.36], [3.16, 3.46], [3, 4], [2, 4.16], [1, 4]];
      inked(c, EMBER, [[2, 1.5], [2.26, 2.5], [2.52, 3.02], [2, 3.24], [1.48, 3.02], [1.74, 2.5]], .06); fill(c, YELLOW, [[2, 1.5], [2, 3.24], [1.48, 3.02], [1.74, 2.5]]);
      inked(c, INK, mouth, .06); within(c, mouth, () => { teeth(c, WHITE, [[.84, 3.47], [2, 3.37], [3.16, 3.47]], 7, -.4); teeth(c, WHITE, [[.9, 4], [2, 4.15], [3.1, 4]], 8, .34); });
      for (const [x, y] of [[2, 4.46], [1.6, 4.36], [2.4, 4.36]]) lozenge(c, x, y, .13, .14, YELLOW);
    });
    line(c, INK, .1, skin, true);
  }),
  'mural-hibiscus': shared(4, 4, .9, c => {
    const blade = soft([[0, 0, 1], [.4, -.5], [.46, -1.2], [0, -2.06, 1], [-.46, -1.2], [-.4, -.5]]);
    const leaf = (turn: number, colour: string, mark: string): void => put(c, 1.92, 2.02, turn, 1, () => {
      cast(c, [.07, .09], [blade], NAVY, .065); inked(c, colour, blade, .065); fill(c, mark, [[0, -.1], [.08, -.3], [0, -1.86], [-.08, -.3]]);
      both(c, () => { for (const y of [.9, 1.2, 1.5]) fill(c, mark, [[0, -y], [.5 - y * .16, -y - .24], [0, -y - .12]]); });
    });
    leaf(118, FERN, LEAF); leaf(146, LEAF, FERN); leaf(-122, FERN, LEAF); leaf(-46, LEAF, FERN); leaf(38, FERN, LEAF);
    const petal = soft([[-.1, .1, 1], [-.52, -.44], [-.8, -1.0], [-.66, -1.5], [-.3, -1.52], [0, -1.68], [.36, -1.5], [.72, -1.42], [.8, -.96], [.5, -.42], [.1, .1, 1]]);
    put(c, 1.96, 2, 0, 1, () => {
      const petals = (paint: () => void): void => { for (let i = 0; i < 5; i++) put(c, 0, 0, i * 72 + 6, 1, paint); };
      petals(() => cast(c, [.05, .07], [petal]));
      petals(() => { inked(c, CORAL, petal, .07); within(c, petal, () => {
        fill(c, LAVA, [[-.9, .2], [-.9, -1.7], [-.5, -1.62], [-.24, -.7], [0, .2]]); for (const x of [-.12, .16, .44]) fill(c, '#f3a084', [[x * .3, -.5], [x + .03, -1.34], [x * .3 + .09, -.5]]);
        fill(c, WINE, [[-.4, .1], [-.26, -.6], [-.1, -.42], [.02, -.72], [.12, -.42], [.28, -.6], [.4, .1]]);
      }); });
      inked(c, YELLOW, band(soft([[0, .05], [.3, -.44], [.76, -.74], [1.24, -.8]], false), t => .24 - .06 * t), .06);
      drops(c, YELLOW, [[.86, -1.02, .1], [1.12, -1.1, .1], [1.4, -1.02, .1], [1.5, -.76, .1], [1.32, -.54, .1], [1.02, -.5, .1]]);
    });
  }),
  'mural-frangipani': shared(3, 3, 1.01, c => put(c, 1.47, 1.5, 0, 1, () => {
    const petal = soft([[0, .06, 1], [-.34, -.3], [-.52, -.8], [-.36, -1.24], [.04, -1.38, 1], [.42, -1.06], [.5, -.58], [.3, -.14]]);
    const one = (i: number): void => put(c, 0, 0, i * 72 - 8, 1, () => { inked(c, WHITE, petal, .065); within(c, petal, () => {
      fill(c, '#f6cf7c', soft([[0, .1, 1], [-.4, -.4], [-.22, -.86], [.02, -1.04, 1], [.2, -.6], [.2, -.1]])); fill(c, EMBER, soft([[0, .1, 1], [-.24, -.24], [-.06, -.66, 1], [.12, -.3]]));
      fill(c, MINT, soft([[.3, -.1, 1], [.4, -.6], [.3, -1.06], [.04, -1.38, 1], [.6, -1.2], [.7, -.4]]));
    }); });
    for (let i = 0; i < 5; i++) put(c, 0, 0, i * 72 - 8, 1, () => cast(c, [.06, .08], [petal]));
    for (let i = 0; i < 5; i++) one(i);
    within(c, [[0, 0], [-1.3, -.42], [-.9, -1.6], [0, -1.6]], () => one(4)); // (the first petal lies under the last, as they are folded)
  })),
  // ---- long and low: for walls under a coping, or over a door
  'mural-wave': shared(12, 3.2, .9375, c => {
    const stripe = (colour: string, wide: number, knots: Knot[]): void => fill(c, colour, band(soft(knots, false), t => wide * Math.sin(Math.PI * Math.min(1, .06 + t * .97)) ** .7));
    // the sun it breaks in front of, and the swell behind it
    const sun = round(10.1, 1.5, 1.02, 48); fill(c, INK, round(10.1, 1.5, 1.1, 48)); fill(c, YELLOW, sun);
    within(c, sun, () => { for (let k = 0; k < 5; k++) fill(c, k % 2 ? EMBER : CORAL, box(8.8, 1.34 + k * .27, 2.6, .07 + k * .035)); });
    inked(c, NAVY, soft([[.1, 3.1, 1], [.7, 2.62], [1.5, 2.16], [2.3, 2], [3.3, 2.16], [4.6, 1.8], [6, 1.1], [9, 1.8], [10.4, 2.24], [11.1, 2.3], [11.6, 2.72], [11.9, 3.1, 1]]), .07);
    fill(c, BLUE, soft([[.3, 3.06, 1], [1, 2.66], [2.2, 2.3], [3.2, 2.42], [4.4, 2.2], [5.4, 3.06, 1]]));
    fill(c, NAVY, soft([[7.9, 1.8], [8.3, 1.1], [9, .95], [9.62, 1.3], [9.92, 2], [9.9, 2.5], [8.4, 2.5]])); stripe(BLUE, .16, [[8.3, 2.3], [8.36, 1.8], [8.7, 1.5], [9.1, 1.56], [9.4, 1.9]]); // (the hollow of it)
    const body = soft([[2.4, 3.1, 1], [4.1, 2.68], [5.3, 1.9], [6.3, .92], [7.3, .3], [8.4, .14], [9.36, .5], [9.86, 1.2], [9.8, 1.96, 1], [9.4, 1.42], [8.86, 1.16], [8.3, 1.26], [7.96, 1.7], [8.06, 2.26], [8.6, 2.6], [9.5, 2.68], [10.6, 2.6], [11.3, 2.76], [11.9, 3.1, 1]]);
    inked(c, SEA, body, .08);
    within(c, body, () => {
      stripe(BLUE, .5, [[3.4, 3.2], [4.9, 2.74], [6, 1.9], [6.9, 1.12], [7.9, .74], [8.9, .86], [9.7, 1.6]]); stripe(NAVY, .42, [[5.2, 3.3], [6.4, 2.72], [7.05, 2], [7.5, 1.3], [8.2, .98], [8.9, 1.06]]);
      stripe(MINT, .16, [[4.7, 3.1], [5.8, 2.5], [6.6, 1.7], [7.3, 1.02], [8.1, .78]]); stripe(BLUE, .3, [[6.6, 3.3], [7.5, 2.86], [8.3, 2.86], [9.4, 2.94], [11.9, 2.92]]); stripe(MINT, .12, [[8.2, 2.72], [9.2, 2.8], [10.6, 2.72], [11.8, 2.82]]);
    });
    // its foam has teeth
    inked(c, WHITE, soft([[6.02, 1.14, 1], [6.6, .6], [7.4, .2], [8.5, .11], [9.5, .44], [10.04, 1.2], [9.9, 2.16, 1], [9.7, 1.72, 1], [9.5, 1.98, 1], [9.36, 1.36, 1], [9.08, 1.62, 1], [8.96, 1.02, 1], [8.6, 1.24, 1],
      [8.42, .76, 1], [8.02, .98, 1], [7.86, .62, 1], [7.4, .92, 1], [7.22, .66, 1], [6.7, 1.06, 1], [6.62, .84, 1]]), .06);
    drops(c, WHITE, [[10.42, .6, .13], [10.72, 1.02, .09], [10.02, .24, .1], [10.4, 1.5, .1], [6.1, .5, .11], [5.7, .84, .08], [6.72, .16, .08]], .045);
  }),
  'mural-shoal': shared(12, 3.2, .9375, c => {
    // one stream of them, and one that swims the other way
    ([[1.24, 2, .84, -9, TEAL, WHITE, 'teeth'], [1.05, .74, .5, -12, CORAL, YELLOW, 'stripes'], [2.72, .86, .76, -6, YELLOW, CORAL, 'stripes'], [2.96, 2.46, .64, -8, SEA, NAVY, 'lozenges'],
      [4.6, 1.72, 1.1, -4, CORAL, WHITE, 'teeth'], [4.62, .46, .42, 2, MINT, TEAL, 'lozenges'], [5.3, 2.86, .4, -5, YELLOW, EMBER, 'stripes'], [6.62, .72, .78, 3, TEAL, YELLOW, 'stripes'],
      [6.9, 2.32, .86, 0, SEA, WHITE, 'teeth'], [8.72, 1.5, 1.06, 3, YELLOW, NAVY, 'lozenges'], [8.5, 2.86, .4, 3, TEAL, WHITE, 'teeth'], [10.14, .56, .6, 7, CORAL, YELLOW, 'stripes'],
      [10.46, 2.42, .8, 6, MINT, TEAL, 'stripes'], [11.3, 1.34, .54, 10, CORAL, WHITE, 'lozenges']] as const).forEach(([x, y, size, turn, body, mark, kind], i) => put(c, x, y, turn, size, () => fish(c, body, mark, kind), i === 9));
  }),
  'mural-lava': shared(12, 3.2, .9375, c => {
    // it runs over the lip of a wall and down it: long drops and short ones, a hotter sheet on each; it thins out at both ends
    const runs = [[.62, .4, .84], [1.42, .74, 2.4], [2.36, .5, 1.16], [3.34, .86, 2.96], [4.3, .52, 1.5], [5.12, .6, 2.1], [6.2, .92, 2.7], [7.2, .5, 1.3], [8, .66, 2.3], [9, .8, 3], [9.92, .5, 1.36], [10.62, .6, 1.9], [11.36, .4, .8]] as const;
    const sheet = (foot: number, thin: number, short: number): P[] => {
      const lies = (x: number): number => foot * Math.min(1, .3 + Math.min(x, 12 - x) * .5), k: Knot[] = [[.1, .02, 1]];
      runs.forEach(([x, wide, down], i) => {
        const w = wide * thin, f = lies(x), y = f + (down - .74) * short, neck = f + (y - f) * .3, belly = y - w * .6;
        if (belly > neck + .3) k.push([x - w * .5, neck], [x - w * .54, belly], [x, y], [x + w * .54, belly], [x + w * .5, neck]); else k.push([x - w * .47, y - w * .52], [x, y], [x + w * .47, y - w * .52]);
        if (i < runs.length - 1) { const m = (x + runs[i + 1][0]) / 2; k.push([m, lies(m) - .1]); }
      });
      return soft([...k, [11.8, .02, 1]], true, 6);
    };
    const hot = sheet(.74, 1, 1); cast(c, [.1, .12], [hot]); inked(c, LAVA, hot, .08); fill(c, EMBER, sheet(.52, .62, .8)); fill(c, YELLOW, sheet(.3, .32, .56)); fill(c, INK, box(.1, 0, 11.7, .07));
    for (const [x, w, y] of runs) if (y > 1.4) fill(c, WHITE, round(x - w * .22, y - w * .52, w * .13, 7, 20, 1.4));
    for (const [x, y, r] of [[2.4, 1.76, .15], [4.34, 2.16, .17], [7.24, 1.94, .16], [9.98, 2.1, .16], [11.2, 1.5, .13], [.8, 1.5, .12]]) { const drop = soft([[x, y - r * 1.9, 1], [x + r, y], [x, y + r], [x - r, y]]); cast(c, [.05, .07], [drop], NAVY, .05); inked(c, EMBER, drop, .05); }
  }),
  'mural-palms': shared(12, 3.2, .9375, c => {
    // the last of the day, on a patch of paint with torn ends
    const patch: P[] = [[.5, .5], [1.5, .34], [2.1, .12], [4.4, .2], [6.6, .06], [9.2, .18], [10.4, .08], [11.2, .36], [11.9, .3], [11.6, .9], [11.92, 1.4], [11.5, 1.9], [11.86, 2.5], [11.62, 2.8], [11.8, 3.1],
      [9.6, 3.14], [7, 3.06], [4.6, 3.16], [2, 3.06], [.6, 3.14], [.16, 2.92], [.4, 2.56], [.1, 2.1], [.44, 1.5], [.14, 1]];
    fill(c, INK, patch);
    within(c, patch, () => {
      fill(c, YELLOW, box(0, 0, 12, 3.2));
      for (const [y, by, colour] of [[.72, .1, '#f0a94c'], [1.16, -.1, EMBER], [1.62, .1, CORAL], [2.12, -.08, LAVA]] as const) fill(c, colour, swell(y, by, -.2, 12.2, 6, 4));
      const sun = round(6.2, 1.94, 1.34, 48); fill(c, WHITE, sun); within(c, sun, () => { for (let k = 0; k < 4; k++) fill(c, CORAL, box(4.6, 1.5 + k * .28, 3.2, .05 + k * .035)); });
      fill(c, NAVY, swell(2.56, .02, -.2, 12.2, 6, 4)); for (const [x, y, w] of [[6.2, 2.7, .95], [6.4, 2.86, .65], [6, 3.02, .45]]) lozenge(c, x, y, w, .035, YELLOW);
      fill(c, INK, soft([[-.2, 2.7, 1], [1, 2.42], [2.6, 2.4], [4, 2.7], [4.9, 3.1, 1], [4.4, 4, 1], [-.2, 4, 1]])); fill(c, INK, soft([[12.2, 2.76, 1], [11, 2.5], [9.8, 2.6], [8.7, 2.9], [8, 3.2, 1], [8.6, 4, 1], [12.2, 4, 1]]));
    });
    const palm = (x: number, y: number, tall: number, lean: number, seed: number): void => {
      const top: P = [x + lean, y - tall], reach = .62 + tall * .36; fill(c, INK, band(soft([[x, y], [x + lean * .24, y - tall * .5], top], false), t => .32 - .18 * t));
      for (const [k, [out, up, fall]] of ([[-1, .06, .5], [-.86, .54, .62], [-.42, .84, .62], [.44, .84, .66], [.88, .5, .6], [1, 0, .5], [.6, -.2, .5], [-.62, -.2, .5]] as const).entries()) {
        // (each leaf leaves the crown one way and falls over; its blades hang from its under side)
        const r = reach * (.92 + dice(seed + k) * .18), at = (t: number): P => [top[0] + out * r * t, top[1] - up * r * t + r * fall * t * t], side = out < 0 ? 1 : -1, under: P[] = [];
        for (let q = 0; q < 4; q++) {
          const t = (q + .9) / 4, [px, py] = at(t), [ax, ay] = at(t - .05), l = Math.hypot(px - ax, py - ay), w = r * .37 * Math.sin(Math.PI * (.16 + .84 * t)) ** .7;
          under.push([at(q / 4)[0], at(q / 4)[1] + .04], [px - (py - ay) / l * w * side * .7, py + Math.abs(px - ax) / l * w * .7 + w * .35]);
        }
        fill(c, INK, [...Array.from({ length: 11 }, (_, q) => at(q / 10)), ...under.reverse()]);
      }
    };
    palm(1.5, 2.74, 1.74, .4, 3); palm(3.06, 2.6, 1, -.04, 8); palm(4.06, 2.94, 1.56, .6, 5); palm(10.6, 2.72, 1.72, -.5, 11); palm(8.72, 2.96, 1.16, .1, 14); palm(10.96, 2.72, .86, .1, 17);
  }),
  'mural-arm': shared(8.9, 4.6, .739, c => {
    // what lives under the pier: one arm of it
    const way = soft([[.9, 4.7], [1.7, 3.5], [2.8, 2.3], [4.1, 1.2], [5.7, .78], [7.2, 1.2], [7.98, 2.34], [7.5, 3.44], [6.3, 3.72], [5.42, 3], [5.6, 2.1], [6.4, 1.8], [7, 2.3], [6.76, 2.86], [6.3, 2.8]], false, 10);
    const thick = (t: number): number => .03 + 1.56 * (1 - t) ** 1.1, arm = band(way, thick), w = walk(way);
    const beside = (k: number): P[] => Array.from({ length: 80 }, (_, i) => { const t = i / 79, [x, y, dx, dy] = w.at(w.long * t), r = thick(t) * k; return [x + dy * r, y - dx * r] as P; });
    within(c, box(0, 0, 9, 4.4), () => {
      cast(c, [.13, .17], [arm]); inked(c, CORAL, arm, .085);
      // (its back is darker and toothed; its suckers run along the inside of the curl)
      within(c, arm, () => { fill(c, LAVA, [...beside(.62), ...beside(.24).reverse()]); teeth(c, LAVA, beside(.25).reverse(), 30, .17); });
      for (let s = .5; s < w.long * .955;) {
        const r = thick(s / w.long), [x, y, dx, dy] = w.at(s), u = x - dy * r * .27, v = y + dx * r * .27, big = r * .155;
        fill(c, INK, round(u, v, big + .045, 14)); fill(c, WHITE, round(u, v, big, 14)); fill(c, CORAL, round(u, v, big * .46, 10)); s += big * 2 + .13;
      }
    });
    const water: P[] = [[.1, 4.5], [.3, 3.86], [.62, 4.02], [.7, 3.4], [1.12, 3.8], [1.5, 3.24], [1.84, 3.78], [2.3, 3.36], [2.56, 3.84], [3.1, 3.5], [3.2, 4], [3.66, 3.84], [3.86, 4.5]];
    cast(c, [.08, .06], [water]); inked(c, WHITE, water, .08); fill(c, SEA, [[.24, 4.5], [.46, 4.16], [.8, 4.24], [1.1, 3.94], [1.54, 4.2], [1.86, 3.96], [2.3, 4.18], [2.8, 3.98], [3.2, 4.22], [3.56, 4.12], [3.74, 4.5]]);
    drops(c, WHITE, [[.5, 2.9, .13], [1.02, 2.62, .09], [3.7, 3.2, .12], [4.2, 3.74, .1], [.22, 3.36, .08]]);
  }),
  'mural-bird': shared(8, 4, .85, c => put(c, 3.94, 1.84, -5, .95, () => {
    // a frigate bird: all wing and fork
    const wing = soft([[.1, -.3, 1], [.7, -.72], [1.36, -1.42], [1.8, -1.6, 1], [2.7, -1.02], [3.78, .5, 1], [3, -.24, 1], [3.04, .1, 1], [2.52, -.5, 1], [2.5, -.16, 1], [2.02, -.72, 1], [1.56, -.6], [1, .02], [.3, .46, 1]]);
    const body = soft([[-.2, -.5, 1], [.2, -.5, 1], [.34, .06], [.24, .8], [.42, 1.3], [.78, 2, 1], [.22, 1.62], [0, 1.16, 1], [-.22, 1.62], [-.78, 2, 1], [-.42, 1.3], [-.24, .8], [-.34, .06]]);
    cast(c, [.11, .14], [wing, mirror(wing), body]);
    both(c, () => { inked(c, INK, wing, .07); within(c, wing, () => {
      fill(c, BLUE, band(soft([[.1, -.18], [.76, -.58], [1.42, -1.24], [1.82, -1.36], [2.6, -.84], [3.6, .4]], false), t => .24 * (1 - t) + .03));
      teeth(c, WHITE, soft([[2.5, -.62], [1.96, -.9], [1.5, -.76], [.9, -.1], [.42, .3]], false), 8, .22);
    }); });
    inked(c, INK, body, .07); fill(c, WHITE, soft([[0, -.3, 1], [.24, .06], [.16, .5], [0, .86, 1], [-.16, .5], [-.24, .06]]));
    for (const y of [.06, .32]) lozenge(c, 0, y, .1, .12, CORAL); both(c, () => fill(c, BLUE, [[.3, 1.24], [.66, 1.84], [.24, 1.5]]));
    // its head turned aside, its bill hooked, the red sack at its throat
    inked(c, LAVA, soft([[-.14, -.62, 1], [.3, -.74, 1], [.44, -.5], [.28, -.2], [-.02, -.2], [-.2, -.4]]), .06);
    inked(c, INK, soft([[-.2, -.46, 1], [-.28, -.86], [-.06, -1.14], [.24, -1.06], [.36, -.9, 1], [.98, -.84], [1.3, -.6, 1], [1.24, -.46, 1], [1.08, -.66, 1], [.36, -.7, 1], [.06, -.58, 1]]), .06);
    fill(c, WHITE, soft([[.4, -.88, 1], [.96, -.82], [1.26, -.58, 1], [1.08, -.7, 1], [.4, -.74, 1]])); fill(c, WHITE, round(.08, -.88, .085, 8)); fill(c, INK, round(.1, -.88, .042, 6));
  })),
  // what the first who lived here cut into the dark stone (lay it on a bank): a sun, a canoe, a turtle, a wave
  'mural-rock': shared(13, 4.6, .72, c => {
    const groove = (wide: number, points: Line, closed = false): void => line(c, HEWN, wide, points, closed), turns = (r: number, count: number): P[] => Array.from({ length: 80 }, (_, i) => { const a = i / 79 * 2 * Math.PI * count, l = r * (.1 + .9 * i / 79); return [Math.cos(a) * l, Math.sin(a) * l]; });
    put(c, 1.75, 1.9, 0, 1, () => { groove(.17, turns(.78, 2.6)); for (let k = 0; k < 11; k++) { const a = (k + .4) / 11 * Math.PI * 2, far = k % 2 ? 1.62 : 1.4; groove(.17, [[Math.cos(a) * 1.08, Math.sin(a) * 1.08], [Math.cos(a) * far, Math.sin(a) * far]]); } });
    put(c, 5.05, 2.2, -4, .88, () => {
      fill(c, HEWN, soft([[-1.72, .16, 1], [-1.2, .62], [0, .82], [1.2, .6], [1.78, 0, 1], [1.5, .84], [0, 1.24], [-1.46, .92]]));
      groove(.15, soft([[.06, .7], [-.22, -.5], [-1, -1.86]], false)); groove(.15, soft([[.06, .7], [.78, -.4], [.94, -1.96]], false)); groove(.13, soft([[-1, -1.86], [0, -1.24], [.94, -1.96]], false));
      for (const [k, x] of [[.3, -.02], [.55, 0], [.8, .02]]) groove(.09, soft([[x - .92 * k, .5 - 2.2 * k], [x, .62 - 1.86 * k], [x + .94 * k, .44 - 2.1 * k]], false));
      for (const y of [1.5, 1.8]) groove(.12, soft([[-1.9, y + .1], [-1.2, y - .08], [-.5, y + .1], [.2, y - .08], [.9, y + .1], [1.6, y - .08]], false));
    });
    put(c, 8.6, 2.15, 22, .8, () => {
      const shell = round(0, 0, 1.02, 6, 0, 1.16); groove(.17, shell, true); groove(.12, round(0, 0, .5, 6, 0, 1.16), true); for (let k = 0; k < 6; k++) groove(.12, [round(0, 0, .5, 6, 0, 1.16)[k], shell[k]]);
      fill(c, HEWN, soft([[-.24, -1.3], [-.3, -1.72], [0, -2, 1], [.3, -1.72], [.24, -1.3]])); groove(.12, [[0, 1.2], [0, 1.52]]);
      both(c, () => { fill(c, HEWN, soft([[.74, -.84, 1], [1.3, -1.36], [1.82, -1.1], [2, -.42, 1], [1.5, -.72], [1, -.42, 1]])); fill(c, HEWN, soft([[.78, .72, 1], [1.3, .98], [1.42, 1.5, 1], [.92, 1.36], [.5, 1.04, 1]])); });
    });
    put(c, 11.5, 2.2, 0, .92, () => {
      groove(.19, soft([[-1.5, 1.5], [-1.02, .7], [-.64, -.42], [.08, -1.2], [.98, -1.06], [1.3, -.26], [.84, .4], [.2, .24], [.12, -.3], [.52, -.46]], false));
      groove(.13, soft([[-1.02, 1.6], [-.56, .9], [-.22, .06], [-.1, -.34]], false)); groove(.13, soft([[-.5, 1.62], [.1, 1.1], [.9, .98], [1.46, 1.2]], false)); for (const [x, y] of [[-.62, -1.34], [-1, -.86], [.3, -1.76]]) fill(c, HEWN, round(x, y, .13, 7));
    });
    teeth(c, HEWN, [[.3, 4.5], [12.7, 4.5]], 26, .32); worn(c, [0, 0, 13, 4.6], 60, 17, .13);
  }),
  'mural-deck': { wide: 6, tall: 2.1, draw(c) {
    // a board from below: its sun is worn by nobody yet
    const nose = (m: number): P[] => Array.from({ length: 15 }, (_, i) => { const a = (i / 14 - .5) * Math.PI; return [2.96 + m * (1.94 + Math.cos(a) ** .8 * .84), 1.02 + m * Math.sin(a) * .6] as P; }), deck = [...nose(1), ...nose(-1)];
    const wheels = [1.4, 4.52].flatMap(x => [.12, 1.5].map((y): P[] => [[x - .26, y + .06], [x - .18, y], [x + .18, y], [x + .26, y + .06], [x + .26, y + .32], [x - .26, y + .32]]));
    cast(c, [.09, .12], [deck, ...wheels]); for (const w of wheels) { inked(c, WHITE, w, .06); fill(c, CORAL, box(w[5][0], w[5][1] - .19, .52, .09)); }
    inked(c, TEAL, deck, .07);
    within(c, deck, () => {
      rays(c, YELLOW, 2.96, 1.7, 4, 11); fill(c, INK, round(2.96, 1.68, .76, 30)); fill(c, CORAL, round(2.96, 1.68, .68, 30));
      fill(c, NAVY, swell(1.34, .06, -.1, 6, 6, 2)); teeth(c, WHITE, [[6, .42], [0, .42]], 24, .15);
    });
    for (const x of [1.4, 4.52]) {
      inked(c, '#b9c4c0', box(x - .1, .46, .2, 1.12), .045); inked(c, '#8fa19f', box(x - .24, .78, .48, .48), .045);
      for (const [u, v] of [[-.15, .87], [.15, .87], [-.15, 1.17], [.15, 1.17]]) fill(c, INK, round(x + u, v, .04, 6));
    }
  } },
  // ---- thrown at a wall or a floor
  'splash-lava': shared(4, 4, .86, c => put(c, 1.95, 1.94, 0, 1, () => splash(c, 5, LAVA, EMBER, YELLOW))),
  'splash-sea': shared(4, 4, .85, c => put(c, 1.95, 1.94, 0, 1, () => splash(c, 12, BLUE, SEA, WHITE))),
};

// ---- tags: a word thrown at a wall -------------------------------------------------------------------------------------
/** A broad stroke of the brush, its ends torn. */
function swipe(x: number, y: number, w: number, h: number, rise: number, seed: number): P[] {
  const o = (k: number): number => (dice(seed * 11 + k) - .5) * h * .16;
  const outline: Line = [[.03, .1], [.3, -.02], [.62, .04], [.96, -.06], [.93, .12], [1, .2], [.95, .38], [.99, .56], [.93, .7], [.97, .94], [.66, 1], [.36, .95], [.05, 1.03], [.08, .84], [0, .72], [.05, .5], [.01, .3]];
  return outline.map(([u, v], i) => [x + u * w + o(i + 1), y + v * h - rise * u + o(i + 51)]);
}
/** Letters with a dark edge and a pale one round that, so that they read on any wall. */
function word(c: C2D, text: string, at: Box, style: LetterStyle): void {
  letters(c, text, at, { ...style, face: WHITE, honu: WHITE, inside: undefined, line: undefined, edge: WHITE, edgeWide: .13, shade: WHITE });
  letters(c, text, at, { edge: INK, edgeWide: .055, shade: INK, ...style });
}
const tags: Record<string, ToonPicture> = {
  'tag-motu': { wide: 6, tall: 2.8, draw(c) {
    const back = swipe(.12, .72, 5.7, 1.7, .3, 3); cast(c, [.07, .09], [back], NAVY, .01); fill(c, TEAL, back);
    within(c, back, () => { for (const y of [.86, 1.2, 1.72]) fill(c, '#268d89', [[.3, y + .3], [3, y + .16], [5.6, y], [5.7, y + .06], [3, y + .26], [.4, y + .4]]); });
    word(c, 'M@TU', [.62, .59, 4.62, 1.46], { face: YELLOW, honu: LIME, bounce: 1.8, seed: 11, drop: [.07, .1], inside: d => {
      fill(d, CORAL, box(0, 1.51, 6, 1.2)); teeth(d, CORAL, [[0, 1.52], [6, 1.52]], 20, .2);
    } });
    drops(c, YELLOW, [[.36, .5, .12], [5.62, 2.3, .11], [5.5, .24, .09], [.34, 2.46, .08]]);
  } },
  'tag-honu': { wide: 6, tall: 2.8, draw(c) {
    const at: P[] = []; // (a patch of shell behind it)
    for (let row = 0; row < 4; row++) for (let k = 0; k < 8; k++) {
      const x = .72 + k * .72 + row % 2 * .36, y = .49 + row * .59; if (Math.hypot((x - 2.94) / 3, (y - 1.4) / 1.36) < 1 && x < 5.7) at.push([x, y]);
    }
    for (const [x, y] of at) fill(c, INK, round(x + .05, y + .06, .47, 6));
    for (const [x, y] of at) { scute(c, x, y, .4, (x * 7 + y * 5 | 0) % 2 ? FERN : SHELL); scute(c, x, y, .2, '#357556'); }
    word(c, 'H@NU', [.62, .64, 4.62, 1.42], { face: LIME, honu: YELLOW, bounce: 1.8, seed: 5, drop: [.07, .1], inside: d => {
      fill(d, LEAF, box(0, 1.56, 6, 1.2)); teeth(d, LEAF, [[0, 1.57], [6, 1.57]], 20, .2);
    } });
  } },
  'tag-fire': { wide: 5.4, tall: 2.84, draw(c) {
    const tongues = (tall: number, shift: number): P[] => [[.3, 2.3], ...[[.62, 1.2, .3], [1.24, .5, .36], [1.98, .92, .32], [2.66, .12, .4], [3.4, .74, .34], [4.08, .3, .36], [4.76, 1.1, .3]].flatMap(([x, y, w]): P[] => {
      const up = (k: number): number => 2.3 - (2.3 - y) * tall * k;
      return [[x - w, up(.34)], [x - w * .56, up(.5)], [x - w * .5 + shift, up(.8)], [x + .06 + shift, up(1)], [x + w * .34, up(.62)], [x + w * .5, up(.74)], [x + w, up(.3)]];
    }), [5.1, 2.3]];
    cast(c, [.07, .09], [tongues(1, 0)]); inked(c, LAVA, tongues(1, 0), .07); fill(c, EMBER, tongues(.74, .02));
    word(c, 'FIRE', [.52, .94, 4.3, 1.42], { face: YELLOW, bounce: 2, seed: 9, drop: [.07, .1], inside: d => {
      fill(d, WHITE, [[0, 2.7], [0, 2.1], [.7, 1.9], [1.2, 2.2], [1.9, 1.84], [2.6, 2.2], [3.3, 1.8], [4, 2.2], [4.6, 1.94], [5.4, 2.2], [5.4, 2.7]]);
      fill(d, CORAL, [[0, .9], [5.4, .9], [5.4, 1.34], [4.9, 1.2], [4.5, 1.52], [4, 1.22], [3.4, 1.56], [2.9, 1.24], [2.2, 1.54], [1.7, 1.2], [1.1, 1.5], [.6, 1.22], [0, 1.4]]);
    } });
  } },
  'tag-wave': { wide: 6.2, tall: 2.8, draw(c) {
    const back = soft([[.1, 2.3, 1], [.7, 1.94], [1.4, 1.2], [2.4, .72], [3.6, .74], [4.4, .34], [5.2, .1], [5.86, .5], [6.02, 1.3, 1], [5.66, .9], [5.3, .86], [5.06, 1.2], [5.2, 1.74], [5.66, 1.9], [6.02, 1.86, 1], [5.84, 2.5, 1],
      [4, 2.6], [2, 2.5], [.5, 2.62, 1]]);
    cast(c, [.07, .09], [back]); inked(c, BLUE, back, .07);
    fill(c, WHITE, soft([[4.2, .48, 1], [5.2, .13], [5.84, .52], [5.98, 1.24, 1], [5.76, 1.02, 1], [5.62, 1.14, 1], [5.5, .76, 1], [5.22, .84, 1], [5.06, .56, 1], [4.7, .7, 1]]));
    word(c, 'WAVE', [.5, .66, 4.72, 1.46], { face: WHITE, bounce: 2.2, seed: 14, drop: [.07, .1], inside: d => { fill(d, SEA, swell(1.42, .1, -.1, 5.4, 9, 2.8)); fill(d, TEAL, swell(1.78, .09, -.1, 5.4, 9, 2.8)); } });
    drops(c, WHITE, [[3.86, .32, .1], [6, .2, .08], [.2, 1.5, .1], [.3, .44, .08]]);
  } },
  'tag-go': { wide: 4, tall: 2.8, draw(c) {
    const burst = (k: number): P[] => Array.from({ length: 24 }, (_, i) => {
      const a = i / 24 * Math.PI * 2 + .12, r = (i % 2 ? .9 + dice(i) * .12 : .66 - dice(i + 4) * .06) * k; return [1.94 + Math.sin(a) * 1.92 * r, 1.34 - Math.cos(a) * 1.22 * r];
    });
    cast(c, [.08, .1], [burst(1)]); inked(c, CORAL, burst(1), .07); fill(c, YELLOW, burst(.8));
    word(c, 'GO!', [.76, .74, 2.36, 1.16], { face: WHITE, bounce: 2.2, seed: 21, drop: [.08, .11], shade: NAVY });
  } },
};

// ---- strips: laid end to end along a wall ------------------------------------------------------------------------------
const strips: Record<string, ToonPicture> = {
  'strip-teeth': { wide: 6, tall: .9, draw(c) {
    fill(c, CREAM, box(-.1, 0, 6.2, .9)); teeth(c, NAVY, [[0, .82], [6, .82]], 12, .62); teeth(c, CORAL, [[6.25, .08], [-.25, .08]], 13, .36);
    fill(c, NAVY, box(-.1, .8, 6.2, .2), box(-.1, -.1, 6.2, .2));
  } },
  'strip-fire': { wide: 6, tall: 1.2, draw(c) {
    const row = (k: number): P[][] => Array.from({ length: 10 }, (_, i) => {
      const x = (i - .5) * .75, up = (v: number): number => 1.2 - v * k * (i % 2 ? .82 : 1), foot = k > .5 ? .4 : .28;
      return [[x - foot, 1.3], [x - foot, up(.34)], [x - .26 * k, up(.62)], [x - .16 * k, up(.46)], [x + .02, up(1.08)], [x + .2 * k, up(.54)], [x + .3 * k, up(.74)], [x + foot, up(.3)], [x + foot, 1.3]];
    });
    for (const s of row(1)) line(c, INK, .1, s, true);
    for (const [k, colour] of [[1, LAVA], [.64, EMBER], [.36, YELLOW]] as const) for (const s of row(k)) fill(c, colour, s);
    fill(c, INK, box(-.1, 1.12, 6.2, .2));
  } },
  'strip-wave': { wide: 6, tall: 1.2, draw(c) {
    const each = (paint: () => void): void => { for (let i = -1; i < 5; i++) put(c, i * 1.5, 0, 0, 1, paint); };
    each(() => {
      inked(c, SEA, soft([[-.2, 1.3, 1], [0, .94], [.34, .7], [.62, .3], [1.02, .12], [1.4, .3], [1.5, .66, 1], [1.3, .46], [1.08, .46], [.98, .68], [1.12, .9], [1.5, .94, 1], [1.8, 1.3, 1]]), .05);
      fill(c, WHITE, soft([[.54, .42, 1], [1.02, .13], [1.4, .31], [1.48, .6, 1], [1.36, .48, 1], [1.26, .54, 1], [1.18, .36, 1], [1.02, .44, 1], [.92, .3, 1]]));
    });
    each(() => fill(c, BLUE, soft([[-.2, 1.3, 1], [-.2, 1.04, 1], [.2, .96], [.56, .66], [.8, .5, 1], [.72, .8], [.92, 1], [1.32, 1.04, 1], [1.32, 1.3, 1]])));
    fill(c, INK, box(-.1, 1.12, 6.2, .2));
  } },
  'strip-honu': { wide: 6, tall: 1, draw(c) {
    fill(c, INK, box(-.1, -.1, 6.2, 1.2)); const w = 6 / 8, r = w / Math.sqrt(3);
    for (let i = -1; i < 9; i++) {
      const x = (i + .5) * w; scute(c, x, .5, r - .04, i % 2 ? LEAF : SHELL); scute(c, x, .5, r * .56, i % 2 ? LIME : LEAF);
      for (const y of [-.16, 1.16]) fill(c, FERN, round(x + w / 2, y, r - .04, 6));
    }
    fill(c, NAVY, box(-.1, -.1, 6.2, .17), box(-.1, .93, 6.2, .17));
  } },
};

// ---- marks on the ground: flat paint with an edge, no shade, and worn; their upper edge is the way ahead ----------------
/** What feet and wheels have taken off: chips out of the paint in a box, a few big, most of them small. */
function worn(c: C2D, [x, y, w, h]: Box, count: number, seed: number, size = .16): void {
  c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = INK;
  for (let i = 0; i < count; i++) {
    const d = (k: number): number => dice(seed * 37 + i * 5.3 + k), r = size * (.3 + .7 * d(2) ** 2), corners = 4 + i % 3;
    put(c, x + w * d(3), y + h * d(1), d(4) * 180, r, () => {
      trace(c, [Array.from({ length: corners }, (_, k): P => { const a = k / corners * Math.PI * 2, q = .7 + dice(seed + i * 7 + k) * .6; return [Math.sin(a) * q * 1.3, Math.cos(a) * q * .75]; })]); c.fill();
    });
  }
  c.restore();
}
/** An arrow bent to the right, coming up from the foot of its picture. */
function bend(c: C2D): void {
  const way = soft([[.62, 2.72], [.62, 1.9], [.78, 1.26], [1.3, .92], [1.6, .9]], false), body = band(way, () => .56), head: P[] = [[1.34, .1], [2.3, .92], [1.34, 1.74], [1.52, .92]];
  for (const s of [body, head]) line(c, INK, .14, s, true);
  for (const s of [body, head]) fill(c, CORAL, s);
  fill(c, WHITE, band(way, () => .16)); worn(c, [.3, .3, 1.8, 2.3], 8, 5, .1);
}
/** One of the darts a line of flow is made of. */
const dart = (c: C2D, x: number, y: number, turn: number, colour: string): void => put(c, x, y, turn, 1, () => inked(c, colour, [[-.3, -.31], [.35, 0], [-.3, .31], [-.12, 0]], .055));
/** The badge of a round: a scute with its number, and what the round is called after. */
const badge = (number: string, field: string, rim: string, under: (c: C2D) => void): ToonPicture => ({ wide: 2.4, tall: 2.8, draw(c) {
  for (const [r, colour] of [[1.36, INK], [1.28, rim], [1.06, INK], [1, field]] as const) fill(c, colour, round(1.2, 1.4, r, 6));
  within(c, round(1.2, 1.4, 1, 6), () => under(c));
  letters(c, number, [.4, .7, 1.56, 1.32], { face: WHITE, shade: INK, edge: INK, edgeWide: .045, drop: [.07, .1], bounce: 0 });
} });
const marks: Record<string, ToonPicture> = {
  'mark-arrow': { wide: 2, tall: 2.8, draw(c) {
    const chevron = (y: number, half: number, thick: number, colour: string): void => {
      const low = y + half * .82; inked(c, colour, [[1, y], [1 + half, low], [1 + half, low + thick], [1, y + thick], [1 - half, low + thick], [1 - half, low]], .07);
    };
    inked(c, WHITE, [[1, .1], [1.88, 1.06], [1.36, .96], [1.3, 1.24], [1, .98], [.7, 1.24], [.64, .96], [.12, 1.06]], .07); chevron(1.2, .7, .38, YELLOW); chevron(1.84, .56, .32, WHITE); // (it lies on a coral carpet)
    worn(c, [.2, .4, 1.6, 2.2], 9, 3, .1);
  } },
  'mark-bend-right': { wide: 2.4, tall: 2.8, draw: bend },
  'mark-bend-left': { wide: 2.4, tall: 2.8, draw: c => put(c, 2.4, 0, 0, 1, () => bend(c), true) },
  'mark-start': { wide: 6, tall: 1.2, draw(c) {
    fill(c, INK, box(-.1, -.1, 6.2, 1.4)); fill(c, CORAL, box(-.1, .05, 6.2, .13), box(-.1, 1.02, 6.2, .13)); fill(c, WHITE, box(-.1, .23, 6.2, .74));
    teeth(c, INK, [[0, .605], [6, .605]], 12, .375); teeth(c, INK, [[-.25, .97], [6.25, .97]], 13, .375);
    worn(c, [.3, .1, 5.4, 1], 26, 4, .12);
  } },
  'mark-target': shared(4, 4, .85, c => {
    const ring = (r: number, colour: string): void => fill(c, colour, round(2, 2, r, 48));
    ring(1.97, INK); ring(1.89, WHITE); teeth(c, CORAL, round(2, 2, 1.92, 48).reverse(), 24, .37, true); ring(1.36, INK); ring(1.29, YELLOW);
    ring(.95, INK); ring(.88, WHITE); teeth(c, NAVY, round(2, 2, .92, 48).reverse(), 12, .28, true); ring(.5, INK); ring(.43, CORAL); scute(c, 2, 2, .24, YELLOW);
    worn(c, [.4, .4, 3.2, 3.2], 24, 6, .13);
  }),
  'mark-worn': shared(6, 2, .66, c => {
    for (let k = 0; k < 8; k++) {
      const x = .1 + k * .72, o = (n: number): number => (dice(k * 9 + n) - .5) * .12;
      inked(c, k % 2 ? WHITE : YELLOW, [[x + .34 + o(1), .1 + o(2) * .5], [x + .76 + o(3), .1 + o(4) * .5], [x + .5, 1.02], [x + .42 + o(5), 1.9 + o(6) * .5], [x + o(7), 1.9 + o(8) * .5], [x + .1, 1]], .05);
    }
    for (let k = 0; k < 10; k++) worn(c, [k * .58 + .1, .82 + Math.sin(k * .8) * .34, .6, .36], 5, k + 3, .22); // (where everybody walks)
    worn(c, [.1, .1, 5.8, 1.8], 22, 2, .09);
  }),
  'mark-1': badge('1', LAVA, YELLOW, c => { for (const [x, size] of [[.5, .5], [1.2, .72], [1.9, .5]]) put(c, x, 2.1, 0, size, () => flame(c, EMBER)); }),
  'mark-2': badge('2', FERN, LIME, c => { for (const [x, y] of [[.34, 1], [.34, 2], [1.2, .5], [1.2, 2.44], [2.06, 1], [2.06, 2], [-.52, 1.5], [2.92, 1.5]]) scute(c, x, y, .44, '#3b7d5c', LEAF); }),
  'mark-3': badge('3', BLUE, SEA, c => { for (const [y, colour] of [[1.3, WHITE], [1.38, SEA], [1.8, WHITE], [1.87, NAVY]] as const) fill(c, colour, swell(y, .08, .1, 2.3, 7, 2.5)); }),
  'mark-corner': shared(2.8, 2.8, .965, c => {
    // the corner of a ring: turn it for the other three, and run mark-edge between them
    fill(c, INK, [[-.1, -.1], [2.9, -.1], [2.9, .6], [.6, .6], [.6, 2.9], [-.1, 2.9]]); fill(c, WHITE, [[.07, .07], [2.9, .07], [2.9, .53], [.53, .53], [.53, 2.9], [.07, 2.9]]);
    teeth(c, CORAL, [[.8, .53], [2.8, .53]], 5, .34); teeth(c, CORAL, [[.53, 2.8], [.53, .8]], 5, .34);
    fill(c, INK, round(.62, .62, .62, 6)); scute(c, .62, .62, .54, YELLOW, EMBER); scute(c, .62, .62, .18, INK);
    worn(c, [1.3, .1, 1.3, .4], 4, 3, .09); worn(c, [.1, 1.4, .4, 1.2], 4, 7, .09);
  }),
  'mark-edge': { wide: 6, tall: .6, draw(c) {
    fill(c, INK, box(-.1, -.1, 6.2, .8)); fill(c, WHITE, box(-.1, .07, 6.2, .46)); teeth(c, CORAL, [[0, .53], [6, .53]], 15, .34); worn(c, [.3, .1, 5.4, .4], 14, 5, .09);
  } },
  'mark-flow': { wide: 8, tall: .8, draw(c) { for (let k = 0; k < 10; k++) dart(c, .4 + k * .8, .4, 0, k % 5 === 4 ? CORAL : YELLOW); } },
  'mark-flow-bend': shared(3, 3, 1.01, c => {
    for (let k = 0; k < 5; k++) { const a = (k + .5) / 5 * Math.PI / 2; dart(c, 3 - Math.cos(a) * 2.6, 3 - Math.sin(a) * 2.6, -90 + a * 180 / Math.PI, k === 2 ? CORAL : YELLOW); }
  }),
  // the festival's crest: fire over the turtle, waves under it
  'emblem': { wide: 2.4, tall: 2.4, draw: c => put(c, 1.2, 1.2, 0, 1, () => {
    fill(c, INK, round(0, 0, 1.18)); fill(c, WHITE, round(0, 0, 1.12)); teeth(c, CORAL, round(0, 0, 1.14, 48).reverse(), 24, .19, true); fill(c, INK, round(0, 0, .92));
    const sky = round(0, 0, .86); fill(c, NAVY, sky);
    within(c, sky, () => { for (const [y, colour] of [[.36, WHITE], [.42, SEA], [.6, WHITE], [.65, BLUE]] as const) fill(c, colour, swell(y, .06, -.9, .9, 6, 1)); });
    put(c, 0, -.34, 0, .48, () => flame(c, LAVA, EMBER, YELLOW)); put(c, 0, .26, 0, .185, () => turtle(c));
  }) },
};

export const MOTU_BEACH_PICTURES: Readonly<Record<string, ToonPicture>> = { ...signs, ...murals, ...tags, ...strips, ...marks };
