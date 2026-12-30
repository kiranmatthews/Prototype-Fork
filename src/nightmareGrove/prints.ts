import * as THREE from 'three';
import type { ChargeCover } from '../buriedCharges';
import { CORD_CRATES, FIELDS, LANE, ROW_ORDER, TILE, type GroveField, type Landmark } from '../levels/nightmare-grove/fields';
import { Dice, INK, Kit, clamp, fbm, join, lerp, noise3, smooth, sweep, type GroveModel, type SweepRing } from './model';

// THE CLUES. A clue is one kind of object and nothing else in the course looks like it: a torn sheet of pale paper, hung from
// a bamboo frame on the bank to his left, a man's height and more over the ground, with a lamp of its own. On it somebody
// has drawn with a brush, in two inks, what he needs to know about the field in front of him.
//
//   bare paper        most of it. No sheet has a coloured field, a texture of earth, wood or stone, a shadow, a frame line
//                     round the drawing or anything else that could be taken for the ground itself
//   black boots       here
//   a red cross       not here (always slanting, of two uneven strokes)
//   red sticks        TNT; red rays: it goes off
//   sticks in a star  Nitro: it shines
//   disc, ribs, star of leaves   the three covers: round lid, iron, banana leaves
//
// What a sheet shows comes from the table its field is made of (levels/nightmare-grove/fields.ts), so the two cannot
// disagree. The bottom of a sheet is where he stands, the top is where he is going. Everything he must know is drawn at
// least .55 m high: twenty lines of the picture when the sheet is two hundred wide, which is how it looks from the first log.

export interface SheetSpec {
  /** 1..10, or 0: a notice that belongs to no field. */
  field: number;
  /** The metres of the field that it shows. It begins where he is when it is lit (HANGS in fields.ts, clueAt in kit.ts): the foot
   * of a sheet is where he stands. */
  part: readonly [number, number];
  /** Metres wide and high. */
  size: readonly [number, number];
  kind: 'weave' | 'plan' | 'belt' | 'key' | 'way' | 'rafts' | 'run' | 'list' | 'cords' | 'notice' | 'back';
}
const long = (field: number): number => FIELDS[field - 1].to - FIELDS[field - 1].from;
export const SHEETS: readonly SheetSpec[] = [
  { field: 1, kind: 'weave', part: [0, 26], size: [5.2, 3.6] },
  { field: 2, kind: 'plan', part: [0, 28], size: [5.6, 4] },
  { field: 2, kind: 'plan', part: [5.6, 28], size: [5.6, 4] },
  { field: 3, kind: 'belt', part: [0, long(3)], size: [5.6, 3.6] },
  { field: 4, kind: 'key', part: [0, long(4)], size: [5.4, 3.8] },
  { field: 4, kind: 'key', part: [0, long(4)], size: [5.4, 3.8] },
  { field: 5, kind: 'way', part: [0, 18], size: [5, 5] },
  { field: 5, kind: 'way', part: [6, 26], size: [5, 5] },
  { field: 6, kind: 'rafts', part: [0, 48], size: [5, 4] },
  { field: 7, kind: 'run', part: [0, long(7)], size: [5.2, 3.6] },
  { field: 8, kind: 'list', part: [0, 28], size: [4.6, 5] },
  { field: 8, kind: 'list', part: [5.6, 28], size: [4.6, 4.4] },
  { field: 9, kind: 'cords', part: [0, long(9)], size: [5.6, 3.8] },
  { field: 10, kind: 'run', part: [0, long(10)], size: [5.2, 3.6] },
  { field: 0, kind: 'notice', part: [0, 0], size: [5.2, 3.6] },
  { field: 5, kind: 'way', part: [18, 36], size: [5, 5] },
  { field: 0, kind: 'back', part: [0, 0], size: [5.6, 3.6] },
{ field: 11, kind: 'notice', part: [0, 47], size: [5.2, 5.4] },
  { field: 11, kind: 'notice', part: [18, 47.5], size: [5.2, 4] },
  { field: 12, kind: 'notice', part: [0, 18], size: [5, 5] },
  { field: 12, kind: 'notice', part: [14, 33.5], size: [5, 5] },
  { field: 13, kind: 'notice', part: [0, 22], size: [5.6, 5] },
  { field: 13, kind: 'notice', part: [22, 39.6], size: [5.6, 4.2] },
  { field: 14, kind: 'notice', part: [0, 36], size: [5.4, 3.8] },
  { field: 15, kind: 'notice', part: [0, 18], size: [5, 5] },
  { field: 15, kind: 'notice', part: [13, 31], size: [5, 5] },
  { field: 16, kind: 'notice', part: [0, 44], size: [5, 5] },
  { field: 16, kind: 'notice', part: [38, 82], size: [5, 5] },
  { field: 17, kind: 'notice', part: [0, 41], size: [5.6, 3.8] },
  { field: 18, kind: 'notice', part: [0, 120], size: [5.4, 3.6] },
  { field: 18, kind: 'notice', part: [0, 0], size: [10.2, 2.2] },
  { field: 18, kind: 'notice', part: [1, 1], size: [10.2, 2.2] },
  { field: 18, kind: 'notice', part: [2, 2], size: [10.2, 2.2] },
  { field: 19, kind: 'notice', part: [0, 65], size: [5.6, 3.8] },
  { field: 0, kind: 'notice', part: [0, 0], size: [5.6, 3.6] },
];
/** What the drawing is multiplied by when its lamp is on: paper at about 135 of 255 on the screen, ink under 35. The lamp's
 * own light, brighter under the hood than at the foot, is in the drawing already: the sheet wants an unlit material. */
export const PAPER = '#bcb097';
/** How it hangs: turned to the lane and leaning back to the lens (degrees), its lower edge so far over the lane (metres). */
export const SHEET_TURN = 26, SHEET_LEAN = 14, SHEET_LOW = 3;
/** The light it throws about it when it is lit. */
export const SHEET_LIGHT = { colour: '#ffcf8a', power: 5.5, reach: 13 } as const;
/** So far its paper comes forward at most, but for the curled corners: a firefly on it sits a little before that. */
export const SHEET_BULGE = .07;

const DOTS = 190; // to the metre
export function sheetPixels(index: number): [number, number] { const { size: [w, h] } = SHEETS[index]; return [Math.round(w * DOTS), Math.round(h * DOTS)]; }

// ------------------------------------------------------------------------------------------------------- the brush
// All drawing is in metres of the sheet, from its upper left corner.
type Pen = CanvasRenderingContext2D;
type P = readonly [number, number];
const BLACK = '#17120f', RED = '#c92a1b', SLAB = 'rgba(23,18,15,.24)';

/** Points close together along a line: straight from corner to corner, or bending through them. */
function thread(points: readonly P[], bend: boolean): P[] {
  const out: P[] = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const a = points[Math.max(0, i - 2)], b = points[i - 1], c = points[i], d = points[Math.min(points.length - 1, i + 1)], n = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / .035));
    for (let j = 1; j <= n; j++) {
      const t = j / n, at = (k: 0 | 1): number => bend ? .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t) : lerp(b[k], c[k], t);
      out.push([at(0), at(1)]);
    }
  }
  return out;
}
interface Stroke {
  /** 0 a wet brush, 1 nearly dry: its hairs part toward the end. */
  dry?: number;
  /** How broad it sets down and lifts off, of its width. */
  foot?: number; tip?: number;
  /** Straight between its points. */
  straight?: boolean;
  /** Pressed in the middle, like a leaf, with a bare rib. */
  leaf?: boolean;
  seed?: number;
}
/** One stroke of the brush: a bundle of hairs, each of which leaves the paper in its own time. */
function brush(c: Pen, points: readonly P[], wide: number, ink = BLACK, { dry = .35, foot = .8, tip = .55, straight = false, leaf = false, seed = 1 }: Stroke = {}): void {
  const line = thread(points, !straight), n = line.length, place = Math.round(points[0][0] * 131 + points[0][1] * 577 + seed * 7919), dice = new Dice(place * 2654435 + 97), hairs = clamp(Math.round(wide * 130), 3, 22);
  const run = [0]; for (let i = 1; i < n; i++) run.push(run[i - 1] + Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]));
  const all = run[n - 1] || 1, side = line.map((_, i): P => { const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], d = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [-(b[1] - a[1]) / d, (b[0] - a[0]) / d]; });
  const press = run.map(r => { const t = r / all; return leaf ? Math.sin(Math.PI * Math.min(1, .05 + .95 * t) ** .8) ** .75 : (foot + (1 - foot) * smooth(r / Math.min(all * .3, wide * 1.6))) * (tip + (1 - tip) * smooth((all - r) / Math.min(all * .45, wide * 3))) * (1 + .2 * noise3(r * 2.3 + place, seed * 3.7)); });
  c.strokeStyle = ink; c.lineCap = c.lineJoin = 'round';
  for (let i = 0; i < hairs; i++) {
    const off = hairs > 1 ? i / (hairs - 1) * 2 - 1 : 0, end = all * (1 - dry * .22 * dice.next() ** 2), begin = wide * .14 * dice.next(), thin = dice.range(.75, 1.15);
    if (leaf && Math.abs(off) < .13) continue;
    // (some of them carry less ink: that is what makes a brush of it, from near)
    c.globalAlpha = dry > 0 && dice.next() < .4 ? .5 : 1; c.lineWidth = wide / hairs * 1.9 * thin; c.beginPath(); let down = false;
    for (let j = 0; j < n; j++) {
      const t = run[j] / all, held = run[j] >= begin && run[j] <= end && (dry <= 0 || noise3(run[j] * 5.5, i * 2.3 + place, seed) < 1.02 - dry * smooth((t - .45) / .55) * .85);
      const x = line[j][0] + side[j][0] * off * wide * .46 * press[j], y = line[j][1] + side[j][1] * off * wide * .46 * press[j];
      if (held && down) c.lineTo(x, y); else if (held) c.moveTo(x, y);
      down = held;
    }
    c.stroke();
  }
  c.globalAlpha = 1;
}
/** A flat shape of ink; more than one outline leaves holes. */
function blot(c: Pen, outlines: readonly (readonly P[])[], ink = BLACK): void {
  c.fillStyle = ink; c.beginPath(); for (const points of outlines) { points.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); } c.fill('evenodd');
}
const round = (x: number, y: number, rx: number, ry: number, n = 20): P[] => Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * Math.PI * 2) * rx, y + Math.sin(i / n * Math.PI * 2) * ry]);

// -------------------------------------------------------------------------------------------------------- the marks
/** One boot sole, toe up, `s` long. */
const SOLE: P[] = [[-.13, -.5], [.02, -.54], [.14, -.46], [.2, -.3], [.19, -.1], [.12, .02], [.11, .13], [-.12, .13], [-.14, 0], [-.21, -.14], [-.23, -.32], [-.2, -.44]], HEEL: P[] = [[-.13, .2], [.11, .2], [.11, .36], [.06, .48], [-.02, .5], [-.1, .46], [-.14, .34]];
function sole(c: Pen, x: number, y: number, s: number, turn: number, right: boolean): void {
  const cos = Math.cos(turn), sin = Math.sin(turn), at = ([px, py]: P): P => { const a = px * (right ? s : -s) * 1.12, b = py * s; return [x + a * cos - b * sin, y + a * sin + b * cos]; };
  blot(c, [SOLE.map(at)]); blot(c, [HEEL.map(at)]);
}
/** A pair of them, `s` high. */
function boots(c: Pen, x: number, y: number, s: number, turn = 0): void {
  const l = s * .9, dx = Math.cos(turn) * l * .29, dy = Math.sin(turn) * l * .29, fx = Math.sin(turn) * l * .06, fy = -Math.cos(turn) * l * .06;
  sole(c, x - dx + fx, y - dy + fy, l, turn - .07, false); sole(c, x + dx - fx, y + dy - fy, l, turn + .07, true);
}
/** Boot after boot along a line. */
function trail(c: Pen, points: readonly P[], s: number, gap: number, start = gap * .5): void {
  const line = thread(points, false); let left = start, foot = 0;
  for (let i = 1; i < line.length; i++) {
    const [ax, ay] = line[i - 1], [bx, by] = line[i], far = Math.hypot(bx - ax, by - ay), turn = Math.atan2(bx - ax, -(by - ay));
    if (left <= far) { const k = left / far, off = (foot % 2 ? 1 : -1) * s * .27; sole(c, ax + (bx - ax) * k + Math.cos(turn) * off, ay + (by - ay) * k + Math.sin(turn) * off, s, turn, foot % 2 > 0); foot++; left += gap; }
    left -= far;
  }
}
/** `s` high. Slanting, one stroke longer than the other. */
function cross(c: Pen, x: number, y: number, s: number, seed = 1): void {
  const lean = .06 * noise3(x * 3.1, y * 2.7, seed) * s, w = clamp(s * .24, .06, .34);
  brush(c, [[x - s * .5 + lean, y - s * .42], [x - s * .02, y + s * .02], [x + s * .52, y + s * .5]], w, RED, { foot: 1, tip: .6, dry: .4, seed });
  brush(c, [[x + s * .47, y - s * .5 + lean], [x + s * .04, y - s * .04], [x - s * .46, y + s * .44]], w * .92, RED, { foot: 1, tip: .5, dry: .5, seed: seed + 5 });
}
/** Three sticks and a fuse, `s` high with it. */
function bundle(c: Pen, x: number, y: number, s: number): void {
  const w = s * .2, top = y - s * .22, foot = y + s * .5;
  for (const i of [-1, 0, 1]) brush(c, [[x + i * s * .24, top - (i ? 0 : s * .05)], [x + i * s * .235, foot + (i ? 0 : s * .03)]], w, RED, { foot: .95, tip: .9, dry: .12, seed: i + 3 });
  brush(c, [[x, top + s * .06], [x + s * .01, top - s * .13], [x + s * .14, top - s * .17], [x + s * .26, top - s * .3]], Math.max(.036, s * .09), BLACK, { dry: 0, foot: 1, tip: .9 });
}
/** The same with a tie round it, and it shines: `s` across the rays. */
function nitro(c: Pen, x: number, y: number, s: number): void {
  const w = s * .125, h = s * .21, rays = 9;
  for (const i of [-1, 0, 1]) brush(c, [[x + i * s * .145, y - h], [x + i * s * .14, y + h]], w, BLACK, { foot: .95, tip: .95, dry: 0, seed: i + 9 });
  for (let i = 0; i < rays; i++) { const a = (i + .25) / rays * Math.PI * 2 - Math.PI / 2, out = s * (i % 2 ? .5 : .57); brush(c, [[x + Math.cos(a) * s * .345, y + Math.sin(a) * s * .345], [x + Math.cos(a) * out, y + Math.sin(a) * out]], s * .085, BLACK, { foot: 1, tip: .45, dry: 0, seed: i }); }
}
/** It goes off: a jagged star, and rays in it. Between two angles: half of one, that stands on the ground. */
function burst(c: Pen, x: number, y: number, r: number, seed = 1, from = 0, to = Math.PI * 2): void {
  const part = (to - from) / (Math.PI * 2), n = Math.max(3, Math.round(9 * part)), dice = new Dice(seed * 337 + 5), line: P[] = [], at = (a: number, q: number): P => [x + Math.cos(a) * q, y + Math.sin(a) * q], w = clamp(r * .15, .05, .12);
  for (let i = 0; i <= n * 2; i++) { const a = from + i / (n * 2) * (to - from) + (part < 1 && (i === 0 || i === n * 2) ? 0 : dice.range(-.05, .05)); line.push(at(a, r * (i % 2 ? dice.range(.94, 1.12) : dice.range(.5, .58)))); }
  if (part >= 1) line[n * 2] = line[0];
  brush(c, line, w, RED, { straight: true, dry: .12, foot: 1, tip: .9, seed });
  for (let i = 0; i < n; i++) { const a = from + (i + .5) / n * (to - from) + .06; brush(c, [at(a, r * .14), at(a, r * .52)], w * .95, RED, { straight: true, dry: .1, foot: .8, tip: .5, seed: i }); }
}
/** A cord on paper: a thick one, one of dashes, and a double one, so that the eye does not change over where they cross. */
function lead(c: Pen, line: readonly P[], look: number): void {
  if (look === 0) { brush(c, line, .1, BLACK, { straight: true, dry: 0, foot: 1, tip: 1 }); return; }
  if (look === 1) { for (let i = 0; i + 3 < line.length; i += 6) brush(c, line.slice(i, i + 4), .085, BLACK, { straight: true, dry: 0, foot: 1, tip: 1, seed: i }); return; }
  for (const s of [-1, 1]) brush(c, line.map((p, i): P => { const a = line[Math.max(0, i - 1)], b = line[Math.min(line.length - 1, i + 1)], r = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [p[0] - (b[1] - a[1]) / r * .06 * s, p[1] + (b[0] - a[0]) / r * .06 * s]; }), .045, BLACK, { straight: true, dry: 0, foot: 1, tip: 1, seed: s });
}
/** An arrow of one stroke, and two for its head. */
function arrow(c: Pen, points: readonly P[], wide: number, ink = BLACK, head = wide * 3.1, seed = 1): void {
  const line = thread(points, true), tip = line[line.length - 1], back = line[Math.max(0, line.length - 1 - Math.max(2, Math.round(head * .9 / .035)))], a = Math.atan2(tip[1] - back[1], tip[0] - back[0]);
  brush(c, points, wide, ink, { dry: .2, foot: .7, tip: .9, seed });
  for (const [s, k] of [[1, 1], [-1, .92]] as const) { const q = a + Math.PI - s * .62; brush(c, [[tip[0] + Math.cos(q) * head * k, tip[1] + Math.sin(q) * head * k], [tip[0] + Math.cos(a) * wide * .35, tip[1] + Math.sin(a) * wide * .35]], wide * .95, ink, { foot: .6, tip: .9, dry: 0, seed: seed + s }); }
}
/** Thin slanting lines over ground that is no good, short of its edges; `free` keeps them off the drawings in it. */
function hatch(c: Pen, inside: (x: number, y: number) => boolean, box: readonly [number, number, number, number], gap: number, seed: number, free: readonly (readonly [number, number, number])[] = []): void {
  const [x0, y0, x1, y1] = box, dice = new Dice(seed * 911 + 7), good = (x: number, y: number): boolean => x > x0 && x < x1 && y > y0 && y < y1 && inside(x, y) && !free.some(([a, b, r]) => (x - a) ** 2 + (y - b) ** 2 < r * r);
  const span = y1 - y0 + x1 - x0;
  for (let o = gap * .5; o < span; o += gap * dice.range(.85, 1.15)) {
    let from: P | null = null, last: P | null = null; const lean = dice.range(-.06, .06);
    const lay = (): void => { if (from && last && last[0] - from[0] > .09) { const a = dice.range(.01, .05), b = dice.range(.01, .06); brush(c, [[from[0] + a, from[1] - a], [last[0] - b, last[1] + b]], .022, 'rgba(23,18,15,.62)', { dry: .3, tip: .4, straight: true, seed: Math.round(o * 50) }); } from = null; };
    for (let k = 0; k <= span; k += .03) { const x = x0 + k, y = y0 + o - k * (1 + lean); if (good(x, y)) { from ??= [x, y]; last = [x, y]; } else if (from) lay(); }
    lay();
  }
}

// The three covers, `r` from the middle to the edge.
function cover(c: Pen, kind: ChargeCover, x: number, y: number, r: number): void {
  if (kind === 'tray') {
    // A round basket: its rim in one go of the brush, and the plait across it.
    brush(c, Array.from({ length: 34 }, (_, i): P => { const a = -1.9 + i / 33 * 6.5, q = r * (.9 + .02 * Math.sin(a * 2)); return [x + Math.cos(a) * q, y + Math.sin(a) * q]; }), r * .27, BLACK, { dry: .3, foot: .8, tip: .5, seed: 3 });
    for (const s of [-1, 1]) for (const k of [-.36, 0, .36]) { const half = Math.sqrt(.68 * .68 - k * k) * .96, q = (t: number): P => [x + r * (t * half + s * k) * .7071, y + r * (s * t * half - k) * .7071]; brush(c, [q(-1), q(1)], r * .1, BLACK, { dry: .1, foot: .8, tip: .7, straight: true, seed: k * 10 + s }); }
  } else if (kind === 'iron') {
    // Ribs, and one corner bent.
    const n = 5, w = r * .82;
    for (let i = 0; i < n; i++) { const px = x + (i / (n - 1) * 2 - 1) * w, bent = i === n - 1; brush(c, bent ? [[px, y - r * .84], [px, y + r * .3], [px + r * .2, y + r * .74]] : [[px, y - r * .86], [px + r * .01, y + r * .88]], r * .235, BLACK, { dry: .12, foot: 1, tip: .95, straight: true, seed: i }); }
    for (const s of [-1, 1]) brush(c, Array.from({ length: 11 }, (_, i): P => [x + (i / 10 * 2.16 - 1.08) * w, y + s * r * .84 + (i % 2 ? -1 : 1) * r * .055 - (s > 0 && i > 8 ? r * .1 * (i - 8) : 0)]), r * .11, BLACK, { dry: 0, foot: 1, tip: 1, seed: s });
  } else {
    // Banana leaves round a middle: one press of the brush for each.
    for (let i = 0; i < 8; i++) { const a = (i + .5) / 8 * Math.PI * 2 + .12 * noise3(i * 3.3, 1.7), q = r * (i % 2 ? 1 : 1.12), bend = (i % 2 ? 1 : -1) * .1; brush(c, [[x + Math.cos(a) * r * .09, y + Math.sin(a) * r * .09], [x + Math.cos(a + bend) * q * .55, y + Math.sin(a + bend) * q * .55], [x + Math.cos(a) * q, y + Math.sin(a) * q]], r * .4, BLACK, { leaf: true, dry: 0, seed: i }); }
  }
}
/** A box: planks and a slat. `red` sticks in it: TNT. */
function box(c: Pen, x: number, y: number, s: number, tnt: boolean): void {
  const q = s / 2, w = s * .11, ink = tnt ? RED : BLACK, o: Stroke = { straight: true, dry: .15, foot: 1, tip: .85 };
  brush(c, [[x - q * 1.05, y - q], [x + q, y - q * 1.02]], w, ink, o); brush(c, [[x - q, y + q], [x + q * 1.06, y + q * .97]], w, ink, o);
  brush(c, [[x - q, y - q * 1.04], [x - q * .98, y + q]], w, ink, o); brush(c, [[x + q, y - q], [x + q * .98, y + q * 1.05]], w, ink, o);
  if (tnt) for (const i of [-1, 0, 1]) brush(c, [[x + i * s * .2, y - s * .24], [x + i * s * .2, y + s * .28]], s * .15, RED, { straight: true, dry: .1, foot: 1, tip: .95, seed: i });
  else brush(c, [[x - q * .8, y + q * .8], [x + q * .8, y - q * .8]], w, ink, o);
}
/** The four things that stand on the slabs: `s` high, `y` their middle. */
function landmark(c: Pen, kind: Landmark, x: number, y: number, s: number): void {
  const at = (px: number, py: number): P => [x + px * s, y + py * s], w = s * .085, line = (points: P[], k = 1, o: Stroke = {}): void => brush(c, points.map(([a, b]) => at(a, b)), w * k, BLACK, { dry: .1, foot: .9, tip: .8, ...o });
  if (kind === 'jar') { // a round belly, a mouth, a lid
    for (const m of [-1, 1]) line([[m * .17, -.33], [m * .4, -.12], [m * .4, .16], [m * .2, .47]], 1.25);
    line([[-.21, .48], [.22, .47]], 1.2, { straight: true }); line([[-.25, -.35], [.25, -.36]], 1.5, { straight: true }); line([[-.07, -.47], [.08, -.47]], 1.2, { straight: true });
  } else if (kind === 'roller') { // a drum of stone on its side, and a handle to pull it by
    line(Array.from({ length: 16 }, (_, i): P => [-.22 + Math.cos(i / 15 * 6.6) * .3, .16 + Math.sin(i / 15 * 6.6) * .3]), 1.3); blot(c, [round(...at(-.22, .16), s * .07, s * .07)]);
    line([[-.22, .16], [.2, -.14], [.56, -.42]], 1.1); line([[.42, -.5], [.66, -.3]], 1.3, { straight: true });
  } else if (kind === 'tree') { // forked and forked again, bare
    line([[.02, .52], [-.02, .2], [0, -.02]], 2.1, { foot: 1 });
    line([[0, 0], [-.2, -.16], [-.27, -.34]], 1.5); line([[0, .02], [.2, -.12], [.29, -.3]], 1.5);
    for (const [a, b, d, e] of [[-.26, -.3, -.46, -.42], [-.26, -.3, -.2, -.54], [.28, -.28, .12, -.5], [.28, -.28, .5, -.44]]) line([[a, b], [(a + d) / 2 + .01, (b + e) / 2 + .03], [d, e]], 1.1, { tip: .7 });
  } else { // a post with an arm, a lantern on it, and its light
    line([[-.3, .52], [-.28, 0], [-.3, -.46]], 1.5, { foot: 1 }); line([[-.36, -.42], [-.02, -.5], [.14, -.4]], 1.2); line([[.14, -.42], [.14, -.28]], .8, { straight: true });
    for (const m of [-1, 1]) line([[.14 + m * .13, -.22], [.14 + m * .16, .14]], 1.1, { straight: true }); line([[-.04, -.25], [.32, -.25]], 1.3, { straight: true }); line([[-.06, .17], [.34, .17]], 1.5, { straight: true }); line([[.14, -.06], [.14, .08]], 1.2, { straight: true });
    for (const [a, r0, r1] of [[-.5, .27, .44], [.25, .27, .44], [1, .32, .48], [2.1, .32, .48]] as const) line([[.14 + Math.cos(a) * r0, -.04 + Math.sin(a) * r0], [.14 + Math.cos(a) * r1, -.04 + Math.sin(a) * r1]], .85, { straight: true });
  }
}

/** Himself: a skull with a crown of spikes and a few bones, `s` high. Points from the hip, down and to his front, of his height. */
interface Pose { half?: boolean; lean: number; hands: readonly [P, P]; elbows: readonly [P, P]; knees: readonly [P, P]; feet: readonly [P, P] }
const RUNS: Pose = { lean: .1, hands: [[.33, -.17], [-.17, -.05]], elbows: [[.22, -.07], [-.08, -.17]], knees: [[.2, .02], [-.03, .19]], feet: [[.24, .26], [-.27, .16]] };
const STAMPS: Pose = { lean: 0, hands: [[.3, -.42], [-.3, -.42]], elbows: [[.22, -.23], [-.22, -.23]], knees: [[.14, .11], [-.14, .11]], feet: [[.06, .27], [-.06, .27]] };
const HIDES: Pose = { lean: .1, hands: [[.23, -.5], [-.13, -.5]], elbows: [[.29, -.27], [-.18, -.25]], knees: [[.2, -.04], [.1, -.02]], feet: [[.14, .16], [-.06, .16]] };
function hero(c: Pen, x: number, y: number, s: number, pose: Pose, face: 1 | -1 = 1): void {
  const at = ([a, b]: P): P => [x + a * s * face, y + b * s], neck: P = [pose.lean, -.3], w = s * .072;
  for (const i of [1, 0] as const) {
    if (!pose.half) brush(c, [[0, 0] as P, pose.knees[i], pose.feet[i]].map(at), w, BLACK, { straight: true, dry: 0, foot: 1, tip: 1, seed: i });
    const f = pose.feet[i]; if (!pose.half) brush(c, [[f[0] - .02, f[1]] as P, [f[0] + (pose === STAMPS && i ? -.1 : .1), f[1] + .01] as P].map(at), w * 1.3, BLACK, { straight: true, dry: 0, foot: 1, tip: .8, seed: i });
    brush(c, [[neck[0], neck[1] + .03] as P, pose.elbows[i], pose.hands[i]].map(at), w * .82, BLACK, { straight: true, dry: 0, foot: 1, tip: 1, seed: i + 4 }); blot(c, [round(...at(pose.hands[i]), s * .045, s * .045, 10)]);
  }
  brush(c, [[0, .01] as P, neck].map(at), w * 1.05, BLACK, { straight: true, dry: 0, foot: 1, tip: 1 });
  for (const k of pose.half ? [.72] : [.42, .72]) { const [a, b] = [neck[0] * k, neck[1] * k]; brush(c, [[a - .11, b + .02] as P, [a, b - .015] as P, [a + .12, b + .02] as P].map(at), w * .62, BLACK, { dry: 0, foot: 1, tip: .8 }); }
  // The skull: a round crown with spikes, a jaw, and two holes to see out of.
  const hx = neck[0] + .035, hy = neck[1] - .19, crown: P[] = [[-.17, .06], [-.2, -.02], [-.3, -.16], [-.17, -.1], [-.15, -.27], [-.05, -.16], [.04, -.31], [.09, -.16], [.22, -.25], [.18, -.08], [.31, -.12], [.21, .02], [.19, .08], [.12, .12], [.11, .19], [-.05, .19], [-.07, .13]];
  blot(c, [crown.map(([a, b]) => at([hx + a, hy + b])), ...[-.045, .095].map(d => round(...at([hx + d, hy + .02]), s * .045, s * .056, 12))]);
}
/** Sandbags, seen from the side: `w` across. */
function sandbag(c: Pen, x: number, y: number, w: number, h: number): void {
  brush(c, Array.from({ length: 15 }, (_, k): P => { const a = -2.4 + k / 14 * 6.35; return [x + Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** .6 * w / 2, y + Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** .7 * h / 2]; }), .055, BLACK, { dry: .1, foot: 1, tip: .9, seed: Math.round(y * 30) });
}

// ------------------------------------------------------------------------------------------------------- the paper
const TIES = [.075, .5, .925] as const;
/** Its edge, in metres, a finger inside the sheet: cut above and on one side, torn on the others, one corner gone, one rip from below. */
function torn(w: number, h: number, seed: number): P[] {
  const out: P[] = [], step = .022, corner = seed % 4, rip = .22 + .56 * ((seed * .618) % 1), missing = .24 + .1 * ((seed * .37) % 1);
  const walk = (ax: number, ay: number, bx: number, by: number, nx: number, ny: number, top: boolean): void => {
    const far = Math.hypot(bx - ax, by - ay), n = Math.round(far / step);
    for (let i = 0; i < n; i++) {
      const k = i / n, x = ax + (bx - ax) * k, y = ay + (by - ay) * k; const rough = ny < 0 ? 1 : nx * (seed % 2 ? 1 : -1) > 0 ? .75 : .22; let into = .05 + rough * (.05 * fbm(x * 1.5 + seed, y * 1.5) + .028 * noise3(x * 8 + seed * 3, y * 8)) + .009 * noise3(x * 27, y * 27 + seed);
      for (const [q, [cx, cy]] of [[w, h], [0, h], [w, 0], [0, 0]].entries()) if (q === corner && (cy > 0 || seed % 3 === 0)) { const d = Math.hypot(x - cx, y - cy); into += Math.max(0, missing - d) * .8; }
      if (!top && ny < 0) into += .3 * Math.max(0, 1 - Math.abs(x - rip * w - .05 * noise3(into * 40, seed)) / .055);
      out.push([x + nx * Math.max(.012, into), y + ny * Math.max(.012, into)]);
    }
  };
  walk(0, 0, w, 0, 0, 1, true); walk(w, 0, w, h, -1, 0, false); walk(w, h, 0, h, 0, -1, false); walk(0, h, 0, 0, 1, 0, false);
  return out;
}
function paper(c: Pen, w: number, h: number, seed: number): void {
  const dice = new Dice(seed * 7919 + 3), edge = torn(w, h, seed), path = (): void => { c.beginPath(); edge.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.closePath(); };
  path(); c.fillStyle = '#f2ecdc'; c.fill();
  c.save(); path(); c.clip();
  // Damp has been in it: broad pale and dull places, and the rims where a wet patch dried.
  for (let i = 0; i < 12; i++) { const x = dice.next() * w, y = dice.next() * h, r = dice.range(.5, 1.5), g = c.createRadialGradient(x, y, 0, x, y, r), tone = i % 3 ? '206,196,168' : '253,249,238'; g.addColorStop(0, `rgba(${tone},.34)`); g.addColorStop(1, `rgba(${tone},0)`); c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); }
  c.lineWidth = .012; for (let i = 0; i < 2; i++) { const x = (i ? .86 : .1) * w + dice.range(-.2, .2), y = (i ? .12 : .9) * h, r = dice.range(.3, .55); c.strokeStyle = 'rgba(140,126,96,.24)'; c.beginPath(); for (let k = 0; k <= 40; k++) { const a = k / 40 * Math.PI * 2, q = r * (1 + .16 * noise3(Math.cos(a) * 1.6 + seed, Math.sin(a) * 1.6)); c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.stroke(); }
  // Fibres.
  c.lineWidth = .005; for (let i = 0; i < 240; i++) { const x = dice.next() * w, y = dice.next() * h, a = dice.next() * 6.3, l = dice.range(.03, .1); c.strokeStyle = i % 2 ? 'rgba(255,250,236,.5)' : 'rgba(140,120,84,.22)'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + Math.cos(a) * l * .6, y + Math.sin(a) * l * .6 + .01, x + Math.cos(a + .4) * l, y + Math.sin(a + .4) * l); c.stroke(); }
  // It was folded small in somebody's pocket: a sharp line, light on the one side of it and dull on the other.
  const fold = (x: number, y: number, dx: number, dy: number, far: number, up: number): void => { const n: P = [-dy * up, dx * up], g = c.createLinearGradient(x, y, x + n[0] * .3, y + n[1] * .3); g.addColorStop(0, 'rgba(96,78,48,.26)'); g.addColorStop(.25, 'rgba(96,78,48,.09)'); g.addColorStop(1, 'rgba(96,78,48,0)'); c.save(); c.fillStyle = g; c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx * far, y + dy * far); c.lineTo(x + dx * far + n[0] * .3, y + dy * far + n[1] * .3); c.lineTo(x + n[0] * .3, y + n[1] * .3); c.fill(); c.strokeStyle = 'rgba(255,252,240,.7)'; c.lineWidth = .012; c.beginPath(); c.moveTo(x - n[0] * .008, y - n[1] * .008); c.lineTo(x + dx * far - n[0] * .008, y + dy * far - n[1] * .008); c.stroke(); c.restore(); };
  fold(w * .5 + dice.range(-.03, .03), 0, 0, 1, h, 1); fold(0, h * .335, 1, .004, w, 1); fold(0, h * .67, 1, -.005, w, -1);
  // The edge: grey with handling, and white where it tore.
  c.lineJoin = 'round'; for (const [wide, a] of [[.24, .045], [.12, .06], [.05, .1]] as const) { path(); c.lineWidth = wide; c.strokeStyle = `rgba(96,84,62,${a})`; c.stroke(); } path(); c.lineWidth = .026; c.strokeStyle = 'rgba(255,251,240,.75)'; c.stroke();
  // Holes for the ties.
  c.restore(); c.fillStyle = BLACK; for (const t of TIES) { c.beginPath(); c.arc(t * w, .17, .028, 0, 7); c.fill(); }
}
/** The lamp over it: brightest under the hood. */
function lamplit(c: Pen, w: number, h: number): void {
  const g = c.createRadialGradient(w / 2, -.1, .3, w / 2, -.1, Math.hypot(w / 2, h) * 1.02); g.addColorStop(0, 'rgba(20,12,4,0)'); g.addColorStop(.35, 'rgba(20,12,4,.05)'); g.addColorStop(1, 'rgba(20,12,4,.33)');
  c.save(); c.globalCompositeOperation = 'source-atop'; c.fillStyle = g; c.fillRect(0, 0, w, h); c.restore();
}

// ------------------------------------------------------------------------------------------------ where things are on it
/** Bare paper round every drawing. */
const EDGE = .4;
interface Chart { X(x: number): number; Y(v: number): number; /** Metres of the sheet to a metre across and along. */ across: number; along: number }
/** A field laid onto a sheet: the lane's middle in the middle, the near end at the bottom. */
function chart({ size: [w, h], part: [from, to], kind }: SheetSpec): Chart {
  const wide = kind === 'rafts' ? w * .72 : w - EDGE * 2 + (kind === 'way' ? .16 : 0), high = h - EDGE * 2 + (kind === 'plan' ? .24 : kind === 'way' || kind === 'weave' ? .14 : 0), across = wide / LANE, along = high / (to - from);
  return { X: x => w / 2 + x * across, Y: v => (h + high) / 2 - (v - from) * along, across, along };
}
const MAPS: readonly SheetSpec['kind'][] = ['weave', 'plan', 'way', 'rafts'];
const BED_DEEP = 5.6;
/** The rows of the list that a sheet shows, and where each stands on it. */
function listRows({ size: [w, h], part: [from, to] }: SheetSpec): { rows: number[]; y: (row: number) => number; pitch: number; at: { here: number; sign: number; boots: number; arrow: number } } {
  const first = Math.round(from / BED_DEEP), last = Math.min(ROW_ORDER.length, Math.round(to / BED_DEEP)), pitch = (h - EDGE * 1.4) / (last - first);
  return { rows: Array.from({ length: last - first }, (_, i) => first + i), y: row => h - EDGE * .7 - (row - first + .5) * pitch, pitch, at: { here: w * .13, sign: w * .355, boots: w * .605, arrow: w * .835 } };
}
/** Where on the sheet (0..1 from its left, 0..1 from its top) the place `x` to the right of the lane's middle and `v` into the
 * field is drawn: a firefly sits there. Before the ground that is on the sheet it waits at its foot: the lowest row is his next.
 * Null where the sheet is no plan, or does not show the place. */
export function sheetPlace(index: number, x: number, v: number): [number, number] | null {
  const sheet = SHEETS[index], { size: [w, h], part: [from, to], kind } = sheet, near = from > .01 ? 9 : 30;
  if (v < from - near || v > to + 1.5) return null;
  if (kind === 'list') { const { rows, y, at } = listRows(sheet), row = Math.floor(v / BED_DEEP); return [at.here / w, (v < from ? h - .16 : y(clamp(row, rows[0], rows[rows.length - 1]))) / h]; }
  if (!MAPS.includes(kind)) return null;
  const { X, Y } = chart(sheet);
  return [clamp(X(x) / w, .03, .97), clamp(Y(v) / h, .03, 1 - .17 / h)];
}

/** The beds of a field by rows, and in each row the right ones in the order he crosses them. */
function rightBeds(f: GroveField, from: number, to: number): { x: number; v: number }[] {
  const beds = (f.plan.beds ?? []).filter(b => b.right && b.v > from && b.v < to), rows = [...new Set(beds.map(b => b.v))].sort((a, b) => a - b), out: { x: number; v: number }[] = []; let x = beds.find(b => b.v === rows[0])?.x ?? 0;
  for (const v of rows) { const row = beds.filter(b => b.v === v).sort((a, b) => Math.abs(a.x - x) - Math.abs(b.x - x)); for (const { x: at } of row) out.push({ x: at, v }); x = row[row.length - 1].x; }
  return out;
}
/** The part of a line (x, v) that lies between two depths. */
function within(route: readonly P[], from: number, to: number): P[] {
  const out: P[] = [];
  for (let i = 1; i < route.length; i++) {
    const [ax, av] = route[i - 1], [bx, bv] = route[i], lo = Math.min(av, bv), hi = Math.max(av, bv); if (hi < from || lo > to) continue;
    const at = (v: number): P => bv === av ? [bx, v] : [ax + (bx - ax) * (v - av) / (bv - av), v], a: P = av < from ? at(from) : av > to ? at(to) : [ax, av], b: P = bv > to ? at(to) : bv < from ? at(from) : [bx, bv];
    if (!out.length || Math.hypot(out[out.length - 1][0] - a[0], out[out.length - 1][1] - a[1]) > .01) out.push(a); out.push(b);
  }
  return out;
}
/** A line with its corners cut round. */
function bent(points: readonly P[], r: number): P[] {
  const out: P[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const [p, q, s] = [points[i - 1], points[i], points[i + 1]], a = Math.hypot(p[0] - q[0], p[1] - q[1]), b = Math.hypot(s[0] - q[0], s[1] - q[1]), k = Math.min(r, a * .48, b * .48);
    if (a < 1e-6 || b < 1e-6) continue; const e: P = [q[0] + (p[0] - q[0]) / a * k, q[1] + (p[1] - q[1]) / a * k], g: P = [q[0] + (s[0] - q[0]) / b * k, q[1] + (s[1] - q[1]) / b * k];
    for (let j = 0; j <= 6; j++) { const t = j / 6, u = 1 - t; out.push([u * u * e[0] + 2 * u * t * q[0] + t * t * g[0], u * u * e[1] + 2 * u * t * q[1] + t * t * g[1]]); }
  }
  out.push(points[points.length - 1]);
  return out;
}
/** The three cords: from the box to where each ends. Of a crossing the lower one is broken, so that a finger can follow them. */
function cords(w: number, h: number, X: (x: number) => number): { lines: P[][]; ends: readonly [P, P, P]; foot: number } {
  const foot = h - .72, top = foot - .45, [a, b, d] = CORD_CRATES.map(q => X(q.x)), ends = [[w - .86, .8], [.5, 1.56], [w * .435, .76]] as const satisfies readonly [P, P, P];
  return { foot, ends, lines: [
    [[a, top], [a + .1, top - .3], [a + .8, top - .4], [b + .1, top - .42], [w - 1.45, top - .66], [w - .84, ends[0][1] + .5]],
    [[b, top], [b + .05, top - .3], [b + .5, top - .76], [b, top - 1.03], [a + .8, top - .95], [ends[1][0] + .16, ends[1][1] + .02]],
    [[d, top], [d - .04, top - .32], [d - .5, top - .94], [b + .4, top - 1.27], [a + 1.32, top - 1.2], [a + 1.03, top - .8], [a + .62, top - .63], [a + .27, top - .9], [a + .24, top - 1.44], [ends[2][0] - .54, ends[2][1] + .02]],
  ] };
}

/** The right marks in the order he comes to them, as in sheetPlace: after two deaths they light up one after another. */
export function sheetHelp(index: number): readonly (readonly [number, number])[] {
  const sheet = SHEETS[index], { field, kind, part: [from, to], size: [w, h] } = sheet; if (!field) return [];
  const f = FIELDS[field - 1], { X, Y } = chart(sheet), on = (points: readonly P[]): [number, number][] => points.map(([x, y]) => [x / w, y / h]);
  /** Every so many metres of the sheet along a line of the field. */
  const along = (line: readonly P[], n: number): [number, number][] => { const all = thread(line.map(([x, v]): P => [X(x), Y(v)]), false); return on(Array.from({ length: n }, (_, i) => all[Math.round((i + .5) / n * (all.length - 1))])); };
  switch (kind) {
    case 'weave': return along(within(f.plan.route!, from, to), 9);
    case 'plan': return on(rightBeds(f, from, to).map(b => [X(b.x), Y(b.v)]));
    case 'way': return along(within(f.plan.route!, from, to), 10);
    case 'rafts': { const [a, b, d] = f.plan.rafts!; return on([[a.x, 9], [0, 16.5], [b.x, 23.5], [0, 31], [d.x, 40]].map(([x, v]) => [X(x), Y(v)])); }
    case 'run': return on([.7, 1.5, 2.3, 3.1, 3.8].map(x => [x, h - 1.1]));
    case 'list': { const { rows, y, at } = listRows(sheet); return on(rows.map(row => [at.sign, y(row)])); }
    case 'belt': return on(PICTURES.map(k => [w * k, h * .5]));
    case 'key': return on([[KEY.tray[0] * w, KEY.tray[1] * h]]);
    default: { const { lines, ends, foot } = cords(w, h, X), line = thread(lines[2], true); return on([[X(CORD_CRATES[2].x), foot], ...Array.from({ length: 8 }, (_, i): P => line[Math.round((i + .5) / 8 * (line.length - 1))]), ends[2]]); }
  }
}
const PICTURES = [.185, .5, .815] as const, KEY = { tray: [.235, .36], iron: [.575, .33], leaves: [.835, .33] } as const;

// ------------------------------------------------------------------------------------------------------ the drawings
/** Draws sheet `index`, with its paper, onto a canvas of sheetPixels(index). Where the paper is torn away nothing is drawn. */
export function paintSheet(c: CanvasRenderingContext2D, index: number): void {
  const sheet = SHEETS[index], { size: [w, h], field, part: [from, to], kind } = sheet, f = field ? FIELDS[field - 1] : null, { X, Y, across, along } = chart(sheet), [wide, high] = sheetPixels(index);
  c.save(); c.clearRect(0, 0, wide, high); c.scale(wide / w, high / h); c.globalAlpha = 1;
  paper(c, w, h, index + 1);
  switch (kind) {
    case 'weave': {
      for (const q of f!.plan.charges!) if (q.nitro) nitro(c, X(q.x) + .1, Y(q.v), .6); else bundle(c, X(q.x), Y(q.v), .5);
      trail(c, within(f!.plan.route!, from - 1, to + 1).map(([x, v]): P => [X(x), Y(v)]), .33, .27);
      break;
    }
    case 'plan': {
      const beds = f!.plan.beds!.filter(b => b.v > from && b.v < to), pitch = along * BED_DEEP, bw = across * 3.5 - .17, bh = pitch - .11;
      for (const { x, v, right } of beds) {
        const px = X(x), py = Y(v), q: P[] = [[px - bw / 2, py - bh / 2], [px + bw / 2, py - bh / 2], [px + bw / 2, py + bh / 2], [px - bw / 2, py + bh / 2]];
        if (!right) hatch(c, () => true, [q[0][0] + .03, q[0][1] + .03, q[2][0] - .03, q[2][1] - .03], .125, v * 10 + x, [[px, py, bh * .4]]);
        for (let i = 0; i < 4; i++) { const a = q[i], b = q[(i + 1) % 4]; brush(c, [[a[0], a[1] + .012 * noise3(i, v, x)], [b[0] + .01, b[1]]], .03, 'rgba(23,18,15,.85)', { straight: true, dry: .2, foot: .9, tip: .6, seed: i }); }
        if (right) boots(c, px, py, Math.min(bh * 1.12, .92)); else cross(c, px, py, bh * .82, Math.round(v + x));
      }
      break;
    }
    case 'belt': {
      const [a, b, d] = PICTURES.map(k => k * w), foot = h - .52, big = 1.42;
      // On it: down, both feet.
      box(c, a - .22, foot - .36, .72, true); hero(c, a - .22, foot - .74 - big * .29, big, STAMPS); arrow(c, [[a + .5, foot - 2.2], [a + .5, foot - 1.12]], .12);
      // It goes, and he sits behind the bags.
      burst(c, b - .74, foot - .5, .5, 4); hero(c, b + .44, foot - .22, 1.16, HIDES);
      for (const [i, y] of [.12, .35, .58].entries()) sandbag(c, b - .1 + (i % 2 ? .04 : -.02), foot - y, .46, .2);
      // And over it, when it has burnt: ash and smoke, and he runs.
      hero(c, d + .06, foot - .22 - big * .29, big, RUNS); arrow(c, [[d - .62, foot - 2.2], [d + .62, foot - 2.2]], .12);
      for (const [x, k] of [[-.62, 1], [.06, .55], [.62, .8]] as const) { brush(c, [[d + x - .19, foot - .01], [d + x, foot - .04], [d + x + .19, foot]], .1, BLACK, { dry: .5, foot: .5, tip: .3, seed: x * 9 }); if (k > .6) brush(c, [[d + x, foot - .1], [d + x - .06, foot - .1 - .17 * k], [d + x + .05, foot - .1 - .34 * k], [d + x - .02, foot - .1 - .5 * k]], .036, BLACK, { dry: .4, tip: .3 }); }
      break;
    }
    case 'key': {
      for (const cover_ of ['tray', 'iron', 'leaves'] as const) {
        const right = f!.plan.beds!.some(b => b.right && b.cover === cover_), [x, y] = [KEY[cover_][0] * w, KEY[cover_][1] * h];
        cover(c, cover_, x, y, right ? .88 : .6); if (right) boots(c, x, h - .84, .92); else cross(c, x, h - .98, .8, Math.round(x * 9));
      }
      break;
    }
    case 'way': {
      const boxes = f!.plan.way!, left: P[] = [], right: P[] = [];
      for (const q of boxes) { if (q.v + q.h <= from + .01 || q.v >= to - .01) continue; const a = Math.max(from, q.v), b = Math.min(to, q.v + q.h); for (const [line, x] of [[left, q.x], [right, q.x + q.w]] as const) { const last = line[line.length - 1]; if (last && Math.abs(last[0] - X(x)) < .01) line[line.length - 1] = [X(x), Y(b)]; else line.push([X(x), Y(a)], [X(x), Y(b)]); } }
      const marks = f!.plan.marks!.filter(m => m.v > from && m.v < to).map(m => ({ kind: m.kind, x: clamp(X(m.x), .62, w - .62), y: Y(m.v), s: .82 })), open = (x: number, y: number): boolean => { const v = from + (Y(from) - y) / (Y(from) - Y(to)) * (to - from), at = (x - w / 2) / across; return boxes.some(q => at > q.x - .22 && at < q.x + q.w + .22 && v > q.v - .3 && v < q.v + q.h + .3); };
      for (const m of marks) for (let k = 0; k < 4; k++) m.x += (open(m.x - .44, m.y) ? .06 : 0) - (open(m.x + .44, m.y) ? .06 : 0);
      // (the slabs, very thin: he can count them)
      for (let i = -2.5; i <= 2.5; i++) brush(c, [[X(i * TILE[0]), Y(from)], [X(i * TILE[0]), Y(to)]], .026, SLAB, { straight: true, dry: .1, foot: 1, tip: 1, seed: i });
      for (let v = Math.ceil(from / TILE[1]) * TILE[1]; v <= to + .01; v += TILE[1]) brush(c, [[X(-LANE / 2), Y(v)], [X(LANE / 2), Y(v)]], .026, SLAB, { straight: true, dry: .1, foot: 1, tip: 1, seed: v });
      hatch(c, (x, y) => !open(x, y), [X(-LANE / 2), Y(to), X(LANE / 2), Y(from)], .2, index, marks.map(m => [m.x, m.y, m.s * .62] as const));
      // (one cross on it, where there is most room)
      let best: readonly [number, number, number] = [0, 0, 0];
      for (let x = .6; x < w - .6; x += .1) for (let y = .7; y < h - .6; y += .1) { let room = Math.min(.9, ...marks.map(m => Math.hypot(m.x - x, m.y - y) - .4)); for (let k = 0; k < 12 && room > best[2]; k++) for (const q of [.3, .5, .7]) if (open(x + Math.cos(k / 12 * 6.283) * q, y + Math.sin(k / 12 * 6.283) * q)) room = Math.min(room, q - .02); if (room > best[2] + .02) best = [x, y, room]; }
      for (const line of [left, right]) brush(c, bent(line, .26), .085, BLACK, { dry: .3, foot: .8, tip: .5, seed: line === left ? 1 : 2 });
      for (const m of marks) landmark(c, m.kind, m.x, m.y, m.s); if (best[2] > .3) cross(c, best[0], best[1], .52, index);
      trail(c, bent(within(f!.plan.route!, from, to).map(([x, v]): P => [X(x), Y(v)]), .2), .5, .52, .3);
      break;
    }
    case 'rafts': {
      const rafts = f!.plan.rafts!, half = 1.3 * across, BOOTS = [5.6, 24.4, 42];
      for (const [i, raft] of rafts.entries()) {
        const x = X(raft.x), y0 = Y(Math.max(from, raft.from)), y1 = Y(Math.min(to, raft.to)), o = (seed: number): Stroke => ({ straight: true, dry: .15, foot: .9, tip: .85, seed });
        for (const s of [-1, 1]) brush(c, [[x + s * half, y0], [x + s * half * .98, y1]], .075, BLACK, o(i + s));
        for (const y of [y0, y1]) brush(c, [[x - half * 1.04, y], [x + half * 1.04, y - .01]], .075, BLACK, o(i + 7));
        const mid = Y(BOOTS[i]); for (const k of [-.62, -.21, .21, .62]) for (const [p, q] of [[y0 - .05, mid + .34], [mid - .33, y1 + .06]]) if (p - q > .06) brush(c, [[x + k * half, p], [x + k * half, q]], .03, BLACK, o(i + k * 10));
      }
      const [a, b, d] = rafts, hop = (p: number, q: number, v: number): void => { const s = Math.sign(q - p); arrow(c, [[X(p) + s * half * .1, Y(v)], [X((p + q) / 2) - s * .1, Y(v + 5.4)], [X(q) - s * half * .1, Y(v + 3)]], .12, BLACK, .36); };
      hop(a.x, b.x, 14); hop(b.x, d.x, 29);
      for (const [i, raft] of rafts.entries()) boots(c, X(raft.x), Y(BOOTS[i]), .56);
      // Water, and it is mined.
      for (const [x, v] of [[4.6, 5.5], [-5.4, 23.6], [5, 42.4]]) for (const k of [0, 1]) brush(c, Array.from({ length: 7 }, (_, i): P => [X(x) + (i - 3) * .1 + k * .1, Y(v) + k * .15 + (i % 2 ? .035 : -.035)]), .036, BLACK, { dry: .3, foot: .6, tip: .5, seed: k });
      cross(c, X(2.6), Y(6), .46, 3); cross(c, X(-2.6), Y(24), .46, 4); cross(c, X(2.8), Y(42), .46, 5);
      break;
    }
    case 'run': {
      // Never still: over the red ones, and they go up behind him. But not over the green. (Where the green lies he sees: it shines.)
      const foot = h - .86; for (const [x, r] of [[.62, .5], [1.42, .42]] as const) burst(c, x, foot + .06, r, Math.round(x * 9), Math.PI, Math.PI * 2);
      for (const x of [2.12, 2.86, 3.6]) bundle(c, x, foot - .2, .62);
      for (let i = 0; i < 5; i++) { const t = Math.PI * (1.12 + i * .19), u = Math.cos(t), v = Math.sin(t); brush(c, [[2.12 + u * .3, foot - .18 + v * .26], [2.12 + u * .5, foot - .18 + v * .46]], .07, RED, { straight: true, dry: .1, foot: .9, tip: .5, seed: i }); } // (the one he has just trodden on)
      hero(c, 2.46, foot - .98, 1.24, RUNS); arrow(c, [[.7, foot - 2.16], [3.8, foot - 2.16]], .13);
      for (const x of [2.12, 2.86, 3.6]) boots(c, x, foot + .44, .44); nitro(c, w - .74, foot - .3, .98); cross(c, w - .74, foot - .3, .96, 4); // (the cross lies on what it means)
      break;
    }
    case 'list': {
      const { rows, y, pitch, at } = listRows(sheet), r = Math.min(.44, pitch * .43);
      for (const row of rows) { cover(c, ROW_ORDER[row], at.sign, y(row), r); boots(c, at.boots, y(row), r * 1.55); }
      arrow(c, [[at.arrow + .02, h - .55], [at.arrow - .04, h * .5], [at.arrow, .5]], .15, BLACK, .46);
      break;
    }
    case 'cords': {
      const { lines, ends, foot } = cords(w, h, X), drawn = lines.map(line => thread(line, true)), gap = .15;
      // (over and under by turns: what goes under stops short on either side)
      const cuts: P[][] = [[], [], []]; let turn = 0;
      for (const [i, j] of [[0, 1], [0, 2], [1, 2]]) for (let p = 1; p < drawn[i].length; p++) for (let q = 1; q < drawn[j].length; q++) { const hit = meet(drawn[i][p - 1], drawn[i][p], drawn[j][q - 1], drawn[j][q]); if (hit && !cuts[i].concat(cuts[j]).some(k => Math.hypot(k[0] - hit[0], k[1] - hit[1]) < .05)) cuts[turn++ % 2 ? i : j].push(hit); }
      drawn.forEach((line, i) => { let part: P[] = []; const lay = (): void => { if (part.length > 2) lead(c, part, i); part = []; }; for (const p of line) if (cuts[i].some(k => Math.hypot(k[0] - p[0], k[1] - p[1]) < gap)) lay(); else part.push(p); lay(); });
      for (const { x } of CORD_CRATES) box(c, X(x), foot, .68, true);
      // One to the boxes, one is cut, one to the green: that goes up, and there he gets through.
      for (const [dx, dy] of [[-.24, .2], [.24, .2], [0, -.26]]) box(c, ends[0][0] + dx, ends[0][1] + dy, .4, false);
      cross(c, ends[0][0], ends[0][1] + .02, .74, 5); cross(c, ends[1][0], ends[1][1] - .06, .5, 2);
      burst(c, ends[2][0], ends[2][1], .66, 4); nitro(c, ends[2][0], ends[2][1], .8); boots(c, ends[2][0] + 1.12, ends[2][1] - .02, .84);
      break;
    }
    case 'back': back(c, w, h); break;
    default: notice(c, w, h);
  }
  lamplit(c, w, h);
  c.restore();
}
function meet(a: P, b: P, c: P, d: P): P | null {
  const x = b[0] - a[0], y = b[1] - a[1], u = d[0] - c[0], v = d[1] - c[1], k = x * v - y * u; if (Math.abs(k) < 1e-9) return null;
  const s = ((c[0] - a[0]) * v - (c[1] - a[1]) * u) / k, t = ((c[0] - a[0]) * y - (c[1] - a[1]) * x) / k;
  return s >= 0 && s <= 1 && t >= 0 && t <= 1 ? [a[0] + s * x, a[1] + s * y] : null;
}
/** What glows is about to go: off it, on to what does not; and whoever is still on it goes with it. */
function notice(c: Pen, w: number, h: number): void {
  const foot = h - .72, a = w * .3, b = w * .8;
  // He runs off the one that glows, and his foot is on the next, where the boots are.
  plate(c, a - .72, foot, .5); glow(c, a - .72, foot); plate(c, a + .62, foot, .5); boots(c, a + .62, foot + .39, .42);
  hero(c, a + .02, foot - .5, 1.3, RUNS); arrow(c, [[a - .62, foot - 2.02], [a + .72, foot - 2.02]], .12);
  cross(c, b, foot - 1.02, 1.7, 7); burst(c, b, foot + .08, .56, 6, 0, Math.PI); plate(c, b, foot, .62); hero(c, b, foot - .46, 1.36, STAMPS);
}
/** In a field it is otherwise: the next one is no better than this. If it glows under him he turns round, to where he came from. */
function back(c: Pen, w: number, h: number): void {
  const foot = h - .72, a = w * .255, b = w * .755;
  plate(c, a - .72, foot, .5); boots(c, a - .72, foot + .39, .42); plate(c, a + .66, foot, .52); glow(c, a + .66, foot);
  hero(c, a + .04, foot - .5, 1.3, RUNS, -1); arrow(c, bent([[a - .5, foot - 1.74], [a + 1, foot - 1.74], [a + 1, foot - 2.3], [a - .82, foot - 2.3]], .3), .11, BLACK, .4);
  cross(c, b, foot - 1.02, 1.7, 7); for (const x of [-.62, .62]) { plate(c, b + x, foot, .54); glow(c, b + x, foot); } burst(c, b + .66, foot + .06, .54, 6, 0, Math.PI);
  hero(c, b + .02, foot - .5, 1.3, RUNS); arrow(c, [[b - .74, foot - 2.08], [b + .8, foot - 2.08]], .12);
}
/** A board over a hole, seen from its side; and the red light that comes from under it. */
function plate(c: Pen, x: number, foot: number, half: number): void { brush(c, [[x - half, foot], [x + half, foot - .02]], .1, BLACK, { straight: true, dry: .1, foot: 1, tip: .9 }); brush(c, [[x - half * .94, foot + .12], [x + half * .95, foot + .11]], .05, BLACK, { straight: true, dry: .3, foot: 1, tip: .8, seed: 3 }); }
function glow(c: Pen, x: number, foot: number): void { for (let i = 0; i < 9; i++) { const t = (i / 8 * 1.24 - .12) * Math.PI, u = Math.cos(t), v = Math.sin(t); brush(c, [[x + u * .62, foot + .1 + v * .16], [x + u * (.85 + .05 * (i % 2)), foot + .1 + v * (.42 + .05 * (i % 2))]], .085, RED, { straight: true, dry: .15, foot: .9, tip: .5, seed: i }); } }

// ------------------------------------------------------------------------------------------------- the paper, hung up
/** The sheet itself: its middle at the origin, its face toward +Z; uv over the whole of it. The upper edge sags between its
 * ties, the foot stirs, the lower corners have curled. */
export function sheetCloth(index: number): THREE.BufferGeometry {
  const { size: [w, h] } = SHEETS[index], nx = 28, ny = 18, position: number[] = [], uv: number[] = [], stir: number[] = [], tri: number[] = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, t = j / ny, k = u < TIES[0] || u > TIES[2] ? 0 : ((u - TIES[0]) / (TIES[1] - TIES[0])) % 1, sag = 4 * k * (1 - k);
    let x = (u - .5) * w, y = (.5 - t) * h - .085 * sag * (1 - t) ** 2 - (u < TIES[0] ? (TIES[0] - u) : u > TIES[2] ? u - TIES[2] : 0) * .9 * (1 - t) ** 3;
    // Folds that hang from the ties, and lose themselves further down; and it was folded once along its middle.
    let z = .045 * (sag - .45) * (1 - t) ** 1.3 + .022 * noise3(u * 3.1 + index, t * 2.3) * t + .02 * (Math.abs(u - .5) * 2 - .5) * t;
    const curl = Math.max(0, 1 - Math.hypot((Math.min(u, 1 - u) * w) / .62, (1 - t) * h / .5)) ** 1.5, side = u < .5 ? 1 : -1, much = side > 0 ? 1 : .72;
    x += side * curl * .13 * much; y += curl * .15 * much; z += curl * .3 * much;
    position.push(x, y, z); uv.push(u, 1 - t); stir.push(.034 * smooth(t) + .03 * curl);
    if (i < nx && j < ny) { const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1; tri.push(a, c, b, b, c, d); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(position, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aSway', new THREE.Float32BufferAttribute(stir, 1));
  g.setIndex(tri); g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

const V = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);
/** A bamboo pole: joints, a little bent. */
function cane(a: THREE.Vector3, b: THREE.Vector3, r: number, seed: number, sides = 7, joint = .46): THREE.BufferGeometry {
  const far = a.distanceTo(b), n = Math.max(2, Math.round(far / joint)), rings: SweepRing[] = [], pale = new THREE.Color(INK.bambooDry), dark = new THREE.Color(INK.bambooDark), old = new THREE.Color(INK.timberDark), up = Math.abs(b.y - a.y) > far * .5;
  for (let i = 0; i <= n; i++) for (const [d, k] of i === n ? [[0, 1]] : [[0, 1.16], [.035 / joint, 1], [.93, .97]]) {
    const t = Math.min(1, (i + d) / n), at = a.clone().lerp(b, t), sag = Math.sin(t * Math.PI) * far * .006; at.x += up ? sag * noise3(seed, 2.2) * 2 + .012 * noise3(t * 6, seed) : 0; at.y += up ? 0 : -sag + .012 * noise3(t * 6, seed); at.z += .012 * noise3(t * 5, seed + 9);
    rings.push({ at, radius: r * k * (1 - .14 * t) });
  }
  return sweep(rings, sides, INK.bambooDry, undefined, (p, t, _w, c) => { const j = t * n % 1; c.copy(pale).lerp(dark, .35 + .3 * noise3(p.x * 2.1, p.y * 1.7, seed)).lerp(old, j < .06 || j > .95 ? .7 : .08); });
}
const cord = (points: THREE.Vector3[], r = .016): THREE.BufferGeometry => sweep(points.map(at => ({ at, radius: r })), 5, INK.rope);

/** What it hangs in, about the same origin: two bamboo poles that reach four metres down from the sheet's lower edge into the
 * bank, one pole above and one below, ties; and over the upper edge a tin hood with a lantern under it (in the town, a bulb).
 * `lamp` is what glows: apart, because it is switched on and off. `lampAt`: where its light comes from. */
export function sheetFrame(index: number): { model: GroveModel; lamp: THREE.BufferGeometry; lampAt: readonly [number, number, number] } {
  const { size: [w, h], field } = SHEETS[index], x = w / 2 + .17, top = h / 2 + .15, low = -h / 2 - .17, parts: THREE.BufferGeometry[] = [], seed = index * 3.7 + 1, kit = new Kit(new Dice(index * 97 + 5)), bulb = field >= 7;
  for (const s of [-1, 1]) parts.push(cane(V(s * (x + .05), -h / 2 - 4, -.05), V(s * x, top + .34 + .12 * noise3(seed, s), -.05), .078, seed + s));
  parts.push(cane(V(-x - .34, top + .02, .02), V(x + .3, top - .015, .02), .06, seed + 4), cane(V(-x - .26, low - .02, .03), V(x + .32, low + .02, .03), .055, seed + 7));
  for (const s of [-1, 1]) for (const [y, r] of [[top, .092], [low, .09]]) for (const k of [-1, 1]) kit.ring(r, .02, INK.rope, { x: s * x, y, z: -.012, rz: k * .78, ry: Math.PI / 2 - k * .1 }, [4, 8]).ring(r * .98, .018, INK.sackDark, { x: s * x + .012, y: y + k * .03, z: -.012, rx: Math.PI / 2, rz: k * .16 }, [4, 8]);
  // The ties: over the pole, through the hole, a knot and two ends.
  for (const [i, t] of TIES.entries()) {
    const px = (t - .5) * w, hole = h / 2 - .17; kit.ring(.075, .018, INK.cloth, { x: px, y: top - .005, z: .02, ry: Math.PI / 2 + .15 }, [5, 10]);
    for (const s of [-1, 1]) parts.push(cord([V(px + s * .02, top - .06, .075), V(px + s * .03, (top + hole) / 2, .06), V(px, hole, .035)])); kit.ball(.034, INK.cloth, { x: px, y: top - .085, z: .075 }, [7, 5]);
    parts.push(cord([V(px, top - .085, .08), V(px + .06, top - .16, .1), V(px + .05 + .03 * i, top - .27, .09)], .012));
  }
  for (const t of [.3, .72]) parts.push(cord([V((t - .5) * w, -h / 2 + .1, .03), V((t - .5) * w + .02, -h / 2 - .04, .05), V((t - .5) * w - .01, low + .05, .06)], .014));
  // An arm forward from the upper pole, and the hood on it.
  const lampY = top + .3, out = .56, tin = new THREE.Color(INK.iron), rust = new THREE.Color(INK.rust);
  parts.push(cane(V(.03, top - .1, -.06), V(-.01, top + .64, -.02), .042, seed + 11, 6, .4), sweep([V(0, top + .56, -.03), V(0, top + .66, .2), V(0, top + .64, out - .06), V(0, top + .57, out)].map(at => ({ at, radius: .021 })), 6, INK.ironDark));
  kit.add(new THREE.LatheGeometry([[.03, .24], [.11, .23], [.15, .18], [.172, -.03], [.16, -.035], [.135, .16], [.09, .19], [.001, .2]].map(([a, b]) => new THREE.Vector2(a, b)).reverse(), 14), INK.iron, { x: 0, y: top + .43, z: out, rx: -.12 }, 0, (p, c) => c.copy(tin).lerp(rust, clamp(.35 + .6 * noise3(p.x * 9 + index, p.y * 9, p.z * 9) + (p.y < 0 ? .35 : 0), 0, 1)));
  const glow = new Kit();
  if (bulb) { kit.tube(.03, .035, .1, 8, INK.ironDark, { y: lampY + .13, z: out }); glow.turn([[.001, -.115], [.05, -.1], [.082, -.045], [.078, .005], [.045, .055], [.032, .1], [.001, .1]], 12, INK.bulb, { y: lampY - .01, z: out }); }
  else {
    // A hurricane lantern: tank, cap, two side wires.
    const y = lampY - .1; kit.turn([[.001, -.16], [.105, -.16], [.115, -.13], [.11, -.09], [.05, -.07], [.001, -.07]], 12, INK.ironDark, { y, z: out }).turn([[.001, .1], [.075, .1], [.085, .12], [.05, .17], [.055, .2], [.001, .215]], 12, INK.iron, { y, z: out });
    for (const s of [-1, 1]) parts.push(sweep([V(s * .1, y - .12, out), V(s * .13, y, out), V(s * .1, y + .15, out), V(s * .02, y + .24, out)].map(at => ({ at, radius: .0125 })), 5, INK.ironDark));
    glow.turn([[.001, -.07], [.05, -.07], [.083, -.01], [.078, .05], [.055, .1], [.001, .1]], 12, INK.bulb, { y, z: out });
  }
  parts.push(kit.build());
  return { model: { geometry: join(parts) }, lamp: glow.build(), lampAt: [0, lampY - .04, out + .1] };
}
