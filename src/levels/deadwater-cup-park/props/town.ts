import type { PutOptions, Stand, Zone } from '../../../parkKit/plan';
import { beam, cutout, moved, type Move } from '../../../parkKit/shapes';
import { surface, turned, type Surface } from '../../../parkKit/surfaces';
import { SHORE, sand } from '../lines';
import { HOME, type Prop } from './props';

// THE TOWN BEHIND THE PIER: what stands there more than once, and a few things that stand there once.
//
// A beach town in California, built for holidaymakers between 1905 and 1958, and peeling since. It is a stage set: it is seen from the pier, from 30 to 270 metres
// away, against the evening sky. So everything has a bold outline, detail only on its front, and no back at all.
//
// Every one is a prop (props.ts): it stands on y 0 and looks SOUTH here, x to the right of whoever looks at it. In the town it looks NORTH, over the road to the sea.
// The sun is low in the west-south-west then: a front lies in cool shade, the wall to its RIGHT is lit, and so is whatever slopes up from its front at less than 33
// degrees. So roofs, awnings and porches are laid flatter than that, corners are rounded, towers have eight sides: that is where the evening catches. What is to be read
// from afar (a doughnut, a motel's sign, a hoarding) is turned to its right, into the sun: SUNWARD. What lies back is dark paint; only small things throw shadows. Nothing
// here is solid but one plain unseen block for each front.

type V = readonly [number, number, number];
type XY = readonly [number, number];
type Span = readonly [from: number, to: number];
const SEEN: PutOptions = { solid: false }, FAR: PutOptions = { solid: false, shadow: false }, FELT: PutOptions = { solid: true, visible: false, shadow: false }, RAD = Math.PI / 180;
/** A steady scatter from 0 to 1. */
export const chance = (n: number): number => { const v = Math.sin(n * 127.1 + 74.7) * 43758.5453; return v - Math.floor(v); };
const series = (n: number, from: number, to: number): number[] => Array.from({ length: n }, (_, i) => n === 1 ? (from + to) / 2 : from + (to - from) * i / (n - 1));
/** Corners along part of a circle, against the clock from the right (degrees). */
const round = (n: number, r: number, from: number, to: number, x = 0, y = 0): XY[] => series(n, from, to).map(a => [x + Math.cos(a * RAD) * r, y + Math.sin(a * RAD) * r]);

/** Letters in as few flat bars as they can be read by, in a cell one wide and one high. */
const STROKES: Readonly<Record<string, readonly (readonly [number, number, number, number])[]>> = {
  D: [[0, 0, 0, 1], [0, 1, .7, 1], [.7, 1, 1, .7], [1, .7, 1, .3], [1, .3, .7, 0], [.7, 0, 0, 0]], E: [[0, 0, 0, 1], [0, 1, 1, 1], [0, .5, .8, .5], [0, 0, 1, 0]], H: [[0, 0, 0, 1], [1, 0, 1, 1], [0, .5, 1, .5]],
  L: [[0, 1, 0, 0], [0, 0, 1, 0]], N: [[0, 0, 0, 1], [0, 1, 1, 0], [1, 0, 1, 1]], O: [[0, 0, 0, 1], [0, 1, 1, 1], [1, 1, 1, 0], [1, 0, 0, 0]],
  S: [[1, 1, 0, 1], [0, 1, 0, .5], [0, .5, 1, .5], [1, .5, 1, 0], [1, 0, 0, 0]], T: [[.5, 0, .5, 1], [0, 1, 1, 1]], U: [[0, 1, 0, 0], [0, 0, 1, 0], [1, 0, 1, 1]],
};

/** A thing while it is put up. What shares a word and a paint is one shape to the ink, and one part of the level: few words make a cheap prop. */
class Works {
  private parts = new Map<string, readonly [name: string, paint: string, s: Surface]>();
  private many: (readonly [prop: Prop, places: Stand[]])[] = [];
  private readonly place: (p: V) => V;
  /** `bend`: how crooked it has grown: where each corner has gone (planes stay planes: it may lean and sag to one side, not twist). `mirror`: built left for right. `small`: every corner of it is kept
   * to the centimetre. */
  constructor(private readonly name: string, bend: (p: V) => V = p => p, private mirror = false, private readonly small = false) { this.place = mirror ? ([x, y, z]) => bend([-x, y, z]) : bend; }
  /** The same thing as it is built from another of its sides: what is its front there looks `turn` degrees further to the right (90: its right wall), from (x, z) on. */
  side(turn: number, x: number, z: number): Works {
    const c = Math.cos(turn * RAD), s = Math.sin(turn * RAD), v = new Works(this.name, ([u, y, o]) => this.place([x + u * c + o * s, y, z - u * s + o * c]));
    v.parts = this.parts; v.many = this.many; v.turn = this.turn + turn; v.mirror = this.mirror; return v;
  }
  private turn = 0; private casts = false;
  /** It throws a shadow. */
  shady(): this { this.casts = true; return this; }
  /** The same thing, hung crooked: what is built of it there is swung `turn` degrees about (x, y), against the clock. */
  hung(turn: number, x: number, y: number): Works {
    const c = Math.cos(turn * RAD), s = Math.sin(turn * RAD), v = new Works(this.name, ([u, w, z]) => this.place([x + (u - x) * c - (w - y) * s, y + (u - x) * s + (w - y) * c, z]));
    v.parts = this.parts; v.many = this.many; v.turn = this.turn; v.mirror = this.mirror; return v;
  }
  private lay(word: string, paint: string, corners: readonly V[], fine: boolean, deep = false): this {
    const key = `${word}|${paint}`; let part = this.parts.get(key); if (!part) this.parts.set(key, part = [word ? `${this.name} ${word}` : this.name, paint, surface()]);
    // (a decimetre is fine enough for what is seen from a hundred metres, and shorter to write down; how far a flat piece stands out of its wall is kept)
    const s = part[2], q = (this.mirror ? [...corners].reverse() : corners).map(p => this.place(p)), first = s.positions.length / 3, near = (v: number): number => fine || this.small ? v : Math.round(v * 10) / 10;
    for (const p of q) { s.positions.push(near(p[0]), near(p[1]), deep ? near(p[2]) : p[2]); s.normals.push(0, 0, 1); s.uvs.push(p[0], p[1]); }
    for (let i = 1; i + 1 < q.length; i++) s.indices.push(first, first + i, first + i + 1);
    return this;
  }
  /** A flat piece of three corners or more, listed against the clock as one looks at its face. */
  face(word: string, paint: string, ...corners: readonly V[]): this { return this.lay(word, paint, corners, false); }
  /** A box, or some of its sides: its Front, Back, Right, Left, Top, Underside. */
  box(word: string, paint: string, [x0, x1]: Span, [y0, y1]: Span, [z0, z1]: Span, sides = 'FRLT'): this {
    for (const side of sides) this.face(word, paint, ...({
      F: [[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], B: [[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], R: [[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]],
      L: [[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], T: [[x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]], U: [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]],
    } as Record<string, readonly V[]>)[side]);
    return this;
  }
  /** Something flat that lies on a wall: seen from the front only. */
  pane(word: string, paint: string, [x0, x1]: Span, [y0, y1]: Span, z: number): this { return this.face(word, paint, [x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]); }
  /** The same with an outline of its own, against the clock, bulging outwards all round. */
  shape(word: string, paint: string, outline: readonly XY[], z: number): this { return this.face(word, paint, ...outline.map(([x, y]): V => [x, y, z])); }
  /** A strip between two lines of as many corners, `low` and `high`, each from left to right as one looks at its face. */
  strip(word: string, paint: string, low: readonly V[], high: readonly V[]): this { for (let i = 0; i + 1 < low.length; i++) this.lay(word, paint, [low[i], low[i + 1], high[i + 1], high[i]], false, true); return this; }
  /** Any surface of the kit (`fine`: a small one, kept to the centimetre). */
  add(word: string, paint: string, made: Surface, fine = false, move?: Move): this {
    const from = move ? moved(made, move) : made, at = (i: number): V => from.positions.slice(i * 3, i * 3 + 3) as unknown as V;
    for (let t = 0; t < from.indices.length; t += 3) this.lay(word, paint, from.indices.slice(t, t + 3).map(at), fine, true); return this;
  }
  /** A flat bar from one place to another, seen from the front, `wide` across: a board, a brace, a wire. */
  bar(word: string, paint: string, [x0, y0]: XY, [x1, y1]: XY, z: number, wide: number, z1 = z): this {
    const l = Math.hypot(x1 - x0, y1 - y0) || 1, u = (y1 - y0) / l * wide / 2, v = (x1 - x0) / l * wide / 2;
    return this.lay(word, paint, [[x0 + u, y0 - v, z], [x1 + u, y1 - v, z1], [x1 - u, y1 + v, z1], [x0 - u, y0 + v, z]], true);
  }
  /** A post of three sides, as wide at its foot and at its head as said. */
  post(word: string, paint: string, x: number, z: number, [y0, y1]: Span, w0: number, w1 = w0, top = false): this {
    const [a, b] = [w0 / 2, w1 / 2], low: V[] = [[x - a, y0, z - a], [x - a, y0, z + a], [x + a, y0, z + a], [x + a, y0, z - a]],
      high: V[] = [[x - b, y1, z - b], [x - b, y1, z + b], [x + b, y1, z + b], [x + b, y1, z - b]];
    for (let i = 0; i < 3; i++) this.lay(word, paint, [low[i], low[i + 1], high[i + 1], high[i]], w0 < .5); return top ? this.face(word, paint, high[1], high[2], high[3], high[0]) : this;
  }
  /** A word in flat bars, from its lower left; `tilt` says of each letter how far it has swung round (degrees) and dropped. */
  letters(word: string, paint: string, text: string, [x, y]: XY, z: number, high: number, wide: number, bold: number, apart: number, tilt: (i: number) => XY = () => [0, 0]): this {
    [...text].forEach((c, i) => {
      const [turn, drop] = tilt(i), a = turn * RAD, x0 = x + i * (wide + apart),
        at = (u: number, v: number): XY => [x0 + u * wide * Math.cos(a) - (v - 1) * high * Math.sin(a), y + high - drop + u * wide * Math.sin(a) + (v - 1) * high * Math.cos(a)];
      for (const [u0, v0, u1, v1] of STROKES[c] ?? []) {
        const p = at(u0, v0), q = at(u1, v1), e = bold * .5 / Math.hypot(q[0] - p[0], q[1] - p[1]), d = [(q[0] - p[0]) * e, (q[1] - p[1]) * e];
        this.bar(word, paint, [p[0] - d[0], p[1] - d[1]], [q[0] + d[0], q[1] + d[1]], z, bold);
      }
    });
    return this;
  }
  /** A sash window in the wall at `z`: its frame, dark glass with a bar across, a sill that takes the light. (A frame stands nine centimetres out of its wall, what lies on it seventeen: any closer,
   * and they flicker from across the bay.) */
  window(x: number, y: number, w: number, h: number, z = 0, trim = 'white-trim'): this {
    this.pane('trim', trim, [x - w / 2 - .2, x + w / 2 + .2], [y - .1, y + h + .2], z + .09).pane('glass', 'glass-dark', [x - w / 2, x + w / 2], [y, y + h * .47], z + .17)
      .pane('glass', 'glass-dark', [x - w / 2, x + w / 2], [y + h * .53, y + h], z + .17);
    return this.box('trim', trim, [x - w / 2 - .3, x + w / 2 + .3], [y - .3, y - .1], [z, z + .35], 'FT');
  }
  /** Boards nailed crooked over an opening, `n` of them. */
  boarded(x: number, y: number, w: number, h: number, z = 0, n = 3, seed = 1): this {
    for (let i = 0; i < n; i++) {
      const c = (k: number): number => chance(seed * 17.3 + i * 5.1 + k) - .5, at = y + h * (i + .5) / n;
      this.bar('boards', i % 2 ? 'loose-dark' : 'loose', [x - w / 2 - .3 - .3 * c(1), at + c(2) * .5], [x + w / 2 + .3 + .3 * c(3), at + c(4) * .5], z + .23 + .04 * (i % 2), h / n * (.72 + .3 * c(5)));
    }
    return this;
  }
  /** A roof with its ridge from front to back (z1 to z0) over eaves to either side: sagging in the middle, its front edge boarded, the wall under it `over` metres back. */
  gable(paint: string, [xl, yl]: XY, [xm, ym]: XY, [xr, yr]: XY, [z0, z1]: Span, { trim = 'white-trim', sag = .4, thick = .32, over = 1 } = {}): this {
    const zm = (z0 + z1) / 2, low = ([x, y]: XY, deep: number, z: number): V => [x, y - deep, z];
    for (const [a, b, s0, s1] of [[zm, z1, sag, 0], [z0, zm, 0, sag]])
      this.face('roof', paint, [xr, yr - s1 * .6, b], [xr, yr - s0 * .6, a], [xm, ym - s0, a], [xm, ym - s1, b]).face('roof', paint, [xl, yl - s0 * .6, a], [xl, yl - s1 * .6, b], [xm, ym - s1, b], [xm, ym - s0, a]);
    this.face('trim', trim, low([xl, yl], thick, z1), low([xm, ym], thick * 1.3, z1), [xm, ym, z1], [xl, yl, z1])
      .face('trim', trim, low([xm, ym], thick * 1.3, z1), low([xr, yr], thick, z1), [xr, yr, z1], [xm, ym, z1]);
    for (const [p, q, f, g] of [[[xl, yl], [xm, ym], 1, 1.3], [[xm, ym], [xr, yr], 1.3, 1]] as const)
      this.face('eaves', 'timber-dark', low(p, thick * f, z1 - over), low(q, thick * g, z1 - over), low(q, thick * g, z1), low(p, thick * f, z1));
    return this;
  }
  /** Something small of its own that it has many of (each more of them costs thirty characters for each of its paints): columns, arches, the windows of a hotel. A place is [x, y, z]. */
  each(prop: Prop, places: readonly V[]): this {
    const at = places.map((p): Stand => { const [x, y, z] = this.place(p); return [x, y, z, 180 - this.turn]; }), same = this.many.find(m => m[0] === prop);
    if (same) same[1].push(...at); else this.many.push([prop, at]);
    return this;
  }
  /** Puts it down. What is felt of it, if anything, is one plain unseen block. Only what is `shady` throws a shadow: houses would put out the evening on one another. */
  put(z: Zone, felt?: readonly [x: Span, y: Span, z: Span]): void {
    for (const [name, paint, s] of this.parts.values()) z.put(name, paint, s, this.casts ? SEEN : FAR);
    for (const [prop, places] of this.many) z.repeat(places, prop, HOME);
    if (felt) { const w = new Works(this.name); w.box('felt', 'dark', ...felt, 'FRLTB'); for (const [name, paint, s] of w.parts.values()) z.put(name, paint, s, FELT); }
  }
}
/** How a house leans: so far to its right for each metre of its height, and its right end so far up for each metre of its width. */
const crooked = (lean: number, slant = 0) => ([x, y, z]: V): V => [x + y * lean, y + x * slant * Math.min(1, Math.max(0, y) / 5), z];
/** So far to its right a thing is turned that looks north and is to stand in the evening sun (degrees). */
export const SUNWARD = 42;

// ---- houses --------------------------------------------------------------------------------------------------------

/** A BEACH BUNGALOW of 1915, 10 wide, 11 deep, 7.7 high: its gable over a porch on stout pillars. */
const bungalow = (name: string, wall: string, dark: string, gable: string, door: string, mirror = false): Prop => z => {
  const b = new Works(name, crooked(.028, .014), mirror), F = .7, W = 4.7;
  b.box('stone', 'stone', [-W - .3, W + .3], [0, F], [-11, 0]).box('steps', 'concrete', [1.5, 4.1], [0, .35], [-.2, .9], 'FRLT');
  b.pane('wall', dark, [-W, W], [F, 4.8], -2.9).box('side', wall, [-W, W], [F, 4.8], [-11, -2.9], 'RL').pane('trim', 'white-trim', [2, 4], [F, 4.3], -2.81).pane('door', door, [2.3, 3.7], [F, 4], -2.73);
  b.window(-1.9, F + 1.1, 3.4, 2, -2.9).boarded(-1.9, F + 1.1, 3.4, 2, -2.9, 2, 3).box('side', wall, [-4.4, 1.1], [F, 1.8], [-.75, -.4], 'FT');
  for (const [x, w] of [[-4.2, 1], [1.2, .9], [4.3, 1.05]]) b.post('stone', 'stone', x, -.55, [F, 2.3], w, w * .82, true).post('trim', 'white-trim', x, -.55, [2.3, 4.4], w * .56, w * .44);
  b.box('trim', 'white-trim', [-5.1, 5.1], [4.3, 4.7], [-.85, -.3], 'FUR').face('gable', gable, [-5.4, 4.7, -.5], [5.4, 4.7, -.5], [0, 7.6, -.5]).pane('eaves', 'timber-dark', [-.9, .9], [5.2, 6.2], -.4);
  b.gable('house-roof', [-6.3, 4.25], [0, 7.75], [6.3, 4.25], [-11.4, .5]).face('eaves', 'timber-dark', [-6.3, 4, -11], [-W, 4.6, -11], [-W, 4.6, -.5], [-6.3, 4, -.5])
    .post('stone', 'stone', 5.2, -6.4, [0, 8.8], 1.5, 1, true);
  b.put(z, [[-5, 5], [0, 5], [-10, 0]]);
};
export const BUNGALOW = bungalow('Bungalow', 'green', 'green-dark', 'house-pale', 'rust'), BUNGALOW_ROSE = bungalow('Rose bungalow', 'house-rose', 'rust-dark', 'cream', 'shutter', true);

/** A COTTAGE, 11.6 wide, 7.6 high: its roof comes down over the whole width of a porch that has given way at one end, and a dormer looks out of it. */
export const COTTAGE: Prop = z => {
  const b = new Works('Cottage', crooked(-.024, -.008)), F = .6, W = 5.4;
  b.box('base', 'concrete-dark', [-W - .2, W + .2], [0, F], [-10, 0]).box('boards', 'loose-dark', [-1, 1.4], [0, .3], [-.2, .8], 'FRLT').pane('wall', 'shutter', [-W, W], [F, 4.9], -2.7)
    .box('side', 'cream', [-W, W], [F, 4.4], [-10, -2.7], 'RL');
  b.face('side', 'cream', [W, 4.4, -.4], [W, 4.4, -11], [W, 7.5, -5.7]).face('side', 'cream', [-W, 4.4, -11], [-W, 4.4, -.4], [-W, 7.5, -5.7]);
  b.pane('trim', 'white-trim', [-.9, 1.3], [F, 4.3], -2.61).pane('door', 'mustard', [-.6, 1], [F, 4], -2.53).window(-3.3, F + 1.1, 2, 2, -2.7).window(3.5, F + 1.1, 2, 2, -2.7)
    .bar('shutters', 'green-trim', [2.1, F + 1], [2.1, F + 3.2], -2.45, .8).bar('shutters', 'green-trim', [5.2, F + .4], [4.75, F + 2.6], -2.42, .8);
  for (const [x, x1, y1] of [[-5.2, -5.2, 3.75], [-1.7, -1.75, 3.7], [1.9, 1.9, 3.55], [5.5, 5.1, 3.2]]) b.bar('trim', 'white-trim', [x, F], [x1, y1], -.2, .34);
  b.bar('trim', 'white-trim', [-5.2, 1.8], [-1.7, 1.75], -.15, .2).bar('trim', 'white-trim', [2, 1.8], [5.4, 1.1], -.15, .2);
  for (const x of [-4.4, -3.5, -2.6]) b.bar('trim', 'white-trim', [x, F], [x, 1.75], -.18, .16);
  b.face('roof', 'house-roof', [-6.2, 3.95, .5], [0, 3.85, .5], [0, 7.45, -5.7], [-6.1, 7.6, -5.7]).face('roof', 'house-roof', [0, 3.85, .5], [6.3, 3.3, .5], [6.1, 7.6, -5.7], [0, 7.45, -5.7]);
  b.strip('trim', 'white-trim', [[-6.2, 3.65, .5], [0, 3.55, .5], [6.3, 3, .5], [6.2, 7.3, -5.7]], [[-6.2, 3.95, .5], [0, 3.85, .5], [6.3, 3.3, .5], [6.2, 7.6, -5.7]])
    .face('eaves', 'timber-dark', [-6.2, 3.64, -2.7], [6.3, 3.4, -2.7], [6.3, 3, .5], [-6.2, 3.65, .5]);
  b.box('side', 'cream', [-3.6, -.4], [4.9, 6.9], [-4.6, -1.4], 'FRL').window(-2, 5.3, 1.9, 1.3, -1.4).gable('house-roof', [-4.1, 6.7], [-2, 7.75], [.1, 6.7], [-6, -1], { sag: 0, thick: .24, over: .4 })
    .post('chimney', 'house-rose', 3.3, -5, [5.6, 9.4], 1.3, 1.1, true);
  b.put(z, [[-5.6, 5.6], [0, 5], [-9, 0]]);
};

/** A BOARDING HOUSE of 1905, 12.6 wide, 19 high to the tip of its tower: two storeys and a gable, a veranda, and an eight-sided tower on its right corner with a roof like a witch's hat, bent by the wind. */
export const BOARDING_HOUSE: Prop = z => {
  const b = new Works('Boarding house', crooked(.022, .005)), F = .7, [tx, tz, r] = [4.1, -2.2, 2.75];
  b.box('stone', 'stone', [-6.3, 5], [0, F], [-12, 0]).pane('wall', 'plaster-green', [-6, 2.4], [F, 5.4], -2.4).pane('front', 'house-pale', [-6, 2.4], [5.2, 10.2], -1.4)
    .box('side', 'house-pale', [-6, 5.6], [F, 10.2], [-12, -1.4], 'RL');
  b.face('front', 'house-pale', [-6, 10.2, -1.4], [1.4, 10.2, -1.4], [-2.3, 13.6, -1.4]).shape('trim', 'white-trim', round(8, 1.05, 0, 315, -2.3, 11.3), -1.31)
    .shape('glass', 'glass-dark', round(8, .75, 0, 315, -2.3, 11.3), -1.23).gable('house-roof', [-7, 9.7], [-2.3, 14], [3, 9.6], [-12, -.7], { over: .7 })
    .face('eaves', 'timber-dark', [-7, 9.4, -12], [-6, 10.2, -12], [-6, 10.2, -1.4], [-7, 9.4, -1.4]);
  b.window(-4.2, 6.6, 1.7, 2.5, -1.4).window(-.7, 6.6, 1.7, 2.5, -1.4).boarded(-.7, 6.6, 1.7, 2.5, -1.4, 3, 2).pane('trim', 'white-trim', [-1.3, .8], [F, 4.2], -2.31).pane('door', 'plum', [-1, .5], [F, 3.9], -2.23)
    .window(-4, F + 1.1, 2.1, 2.2, -2.4);
  for (const x of [-6, -2.5, 1.2]) b.post('trim', 'white-trim', x, -.3, [F, 4.3], .34, .26);
  b.box('trim', 'white-trim', [-6.3, 1.5], [4.2, 4.6], [-.5, -.1], 'FUL').face('roof', 'house-roof', [-6.6, 4.6, .2], [1.8, 4.6, .2], [1.8, 5.5, -1.4], [-6.6, 5.5, -1.4]);
  b.bar('trim', 'white-trim', [-6, 1.85], [-2.5, 1.85], -.2, .2); for (const x of [-5.3, -4.6, -3.9, -3.2]) b.bar('trim', 'white-trim', [x, F], [x, 1.8], -.22, .16);
  // (of the tower's eight sides two are nobody's business)
  const hat = (y: number): number => Math.max(0, y - 13) ** 2 * .035, tower = (word: string, paint: string, outline: readonly XY[], bent = false): void => {
    const at = (n: number, [w, y]: XY): V => { const a = (n * 45 + 22.5) * RAD; return [tx + (bent ? hat(y) : 0) + Math.sin(a) * w, y, tz + Math.cos(a) * w]; };
    for (let k = 0; k + 1 < outline.length; k++) for (let i = -3; i < 3; i++) b.face(word, paint, at(i, outline[k]), at(i + 1, outline[k]), at(i + 1, outline[k + 1]), at(i, outline[k + 1]));
  };
  tower('tower', 'house-pale', [[r, F], [r, 12.6]]); tower('stone', 'stone', [[r + .15, 0], [r + .15, F + .4]]); tower('trim', 'white-trim', [[r + .16, 5.2], [r + .16, 5.8]]);
  tower('trim', 'white-trim', [[r + .2, 11.7], [r + .5, 12.6]]); tower('hat', 'green-dark', [[r + .95, 12.4], [1.5, 15], [.55, 18], [.02, 20]], true);
  for (const turn of [-45, 0, 45]) {
    const v = b.side(turn, tx, tz), d = r * Math.cos(22.5 * RAD);
    for (const y of [F + 1.2, 6.9]) v.pane('trim', 'white-trim', [-.84, .84], [y - .2, y + 2.8], d + .09).pane('glass', 'glass-dark', [-.6, .6], [y, y + 2.6], d + .17);
  }
  b.put(z, [[-6.3, 6.8], [0, 6], [-10, 0]]);
};

// ---- what the holidaymakers came for -------------------------------------------------------------------------------

/** A sash window of the same size wherever it is, its foot at y 0; one that ends in a round. */
const SASH: Prop = z => new Works('Window').window(0, 0, 1.8, 2.7).put(z);
const ARCHED: Prop = z => {
  const b = new Works('Arched window'), head = (r: number): XY[] => [[-r, r - 1.1], [r, r - 1.1], [r, 2.1], ...round(4, r, 36, 144, 0, 2.1), [-r, 2.1]];
  b.shape('', 'white-trim', head(1.1), .09).shape('glass', 'glass-dark', head(.8), .17).box('', 'white-trim', [-1.25, 1.25], [-.4, -.1], [0, .35], 'FT').put(z);
};

/** A HOTEL of three storeys in brick, 24 wide, 13 deep, 16 high, its name on the roof up to 21.5: its fire escape has come off the wall and hangs, bent. */
export const HOTEL: Prop = z => {
  const b = new Works('Hotel', crooked(.01, -.004)), W = 11.5, H = 15.6;
  b.pane('front', 'house-rose', [-W - .1, W + .1], [5, H], 0).box('side', 'rust', [-W, W], [0, H], [-13, 0], 'RL').box('roof', 'timber-dark', [-W, W], [0, H], [-13, 0], 'T');
  // (the ground floor: plaster piers, two shops boarded up, the way in under a canopy)
  b.pane('shops', 'night', [-W, W], [0, 5], .02).box('plaster', 'plaster', [-W - .1, W + .1], [4.3, 5.5], [0, .5], 'FTUR');
  for (const x of [-11, -6.4, -2, 2, 6.5, 11]) b.box('plaster', 'plaster', [x - .5, x + .5], [0, 4.4], [0, .42], 'FRL');
  for (const x of [-8.7, -4.2, 4.25, 8.75]) b.box('green', 'green-trim', [x - 1.7, x + 1.7], [0, 1], [0, .3], 'FT');
  b.boarded(-8.7, 1.1, 3, 3.1, .1, 4, 1).boarded(8.75, 1.1, 3, 3.1, .1, 4, 5).pane('glass', 'glass', [-5.7, -2.7], [1.2, 4.1], .17).pane('glass', 'glass', [2.7, 5.8], [1.2, 4.1], .17);
  b.pane('green', 'green-trim', [-1.4, -.1], [0, 3.6], .17).pane('green', 'green-trim', [.1, 1.4], [0, 3.6], .17).face('canopy', 'cream', [-1.9, 4.3, 2.9], [2.1, 3.9, 2.9], [2.1, 4.75, .4], [-1.9, 4.9, .4])
    .strip('canopy', 'red', [[-1.9, 4.4, .4], [-1.9, 3.8, 2.9], [2.1, 3.4, 2.9], [2.1, 4.2, .4]], [[-1.9, 4.9, .4], [-1.9, 4.3, 2.9], [2.1, 3.9, 2.9], [2.1, 4.75, .4]]);
  // (two floors of six windows)
  const xs = [-9.3, -5.7, -2.1, 1.7, 5.8, 9.3], ys = [6.7, 11.2]; b.each(SASH, ys.flatMap(y => xs.map((x): V => [x, y, 0])));
  ys.forEach((y, j) => xs.forEach((x, i) => {
    if ([1, 5, 9].includes(i + j * 6)) b.boarded(x, y, 1.8, 2.7, 0, 3, i + j); else if ([3, 6, 10].includes(i + j * 6)) b.pane('blinds', 'plaster', [x - .9, x + .9], [y + 1 + .5 * j, y + 2.7], .24);
  }));
  b.box('plaster', 'plaster', [-W, W], [10, 10.3], [0, .22], 'FT');
  for (const [x, y] of [[-10.9, 9.2], [-3.8, 14.4], [-7.6, 6.2], [3.8, 9.4], [.1, 13], [7.6, 14.3], [-10.9, 13.6]])
    b.pane('bricks', 'rust', [x - .5, x], [y, y + .2], .09).pane('bricks', 'rust', [x - .2, x + .4], [y - .3, y - .1], .09);
  // (the cornice, and where a length of it has come down)
  for (const [x0, x1] of [[-W - .6, 7.9], [9.9, W + .6]])
    b.face('plaster', 'plaster', [x0, H - .9, .1], [x1 - .4, H - .9, .1], [x1, H - .1, .9], [x0, H - .1, .9]).box('plaster', 'plaster', [x0, x1], [H - .1, H + .5], [-.6, .9], 'FTRL');
  // (the fire escape: two landings, the stairs between them, and the lowest flight torn off)
  for (const [y, drop] of [[6.2, .5], [10.7, 0]]) {
    b.face('escape', 'iron', [4.2, y, 1.7], [11, y - drop, 1.7], [11, y - drop, .1], [4.2, y, .1]).face('escape', 'iron', [4.2, y - .3, 1.7], [11, y - drop - .3, 1.7], [11, y - drop, 1.7], [4.2, y, 1.7])
      .face('escape', 'iron', [11, y - drop - .3, .1], [4.2, y - .3, .1], [4.2, y - .3, 1.7], [11, y - drop - .3, 1.7]);
    for (const h of [.8, 1.6]) b.bar('escape', 'iron', [4.2, y + h], [11, y - drop + h], 1.7, .14);
    for (const x of [4.27, 6.5, 8.75, 10.93]) { const f = y - drop * (x - 4.2) / 6.8; b.bar('escape', 'iron', [x, f], [x, f + 1.6], 1.68, .14); }
  }
  for (const o of [0, .8]) b.bar('escape', 'iron', [5 + o, 6.3], [8.6 + o, 10.7], 1.2, .16);
  for (let i = 1; i < 8; i++) { const t = i / 8; b.bar('escape', 'iron', [5 + 3.6 * t, 6.3 + 4.4 * t], [5.8 + 3.6 * t, 6.3 + 4.4 * t], 1.22, .12); }
  for (const o of [0, .85]) b.bar('escape', 'iron', [9.6 + o, 5.7], [8.1 + o, 3.2], 1.75, .16).bar('escape', 'iron', [8.1 + o, 3.25], [8.6 + o, 1.1], 1.75, .16, 2.6);
  for (const [x, y, q] of [[9.3, 5.2, 1.75], [8.7, 4.2, 1.75], [8.15, 3.1, 1.8], [8.35, 2.2, 2.2], [8.55, 1.35, 2.5]]) b.bar('escape', 'iron', [x, y], [x + .85, y], q, .12);
  // (its name, one letter of it down on its luck)
  for (const x of [-7.4, -4, -.6, 2.8, 6.2]) b.bar('escape', 'iron', [x, H], [x, 21.2], -2.8, .2).bar('escape', 'iron', [x, H + .1], [x + 1.6, 18.2], -2.9, .14);
  for (const y of [18, 21.1]) b.bar('escape', 'iron', [-7.8, y], [6.8, y], -2.75, .2);
  b.letters('canopy', 'red', 'HOTEL', [-7.2, 18.1], -2.68, 2.9, 1.9, .56, 1, i => i === 2 ? [-26, 1.1] : [0, 0]).put(z, [[-W, W], [0, 8], [-10, 0]]);
};

/** A TANK on legs, as they stand on roofs here: 3.4 wide, 8 high. */
export const TANK: Prop = z => {
  const b = new Works('Tank', crooked(.05)), staves = (r0: number, y0: number, r1: number, y1: number): Surface => turned(0, 0, [[r0, y0], [r1, y1]], { sides: 6, from: -10, to: 190 });
  b.add('', 'timber-pale', staves(1.75, 3.6, 1.6, 6.6)).add('iron', 'rust', turned(0, 0, [[1.95, 6.5], [0, 8]], { sides: 8 })).add('iron', 'rust', staves(1.79, 4.3, 1.78, 4.5))
    .add('iron', 'rust', staves(1.72, 5.7, 1.71, 5.9)).box('legs', 'timber', [-1.7, 1.7], [3.3, 3.6], [-1.5, 1.5], 'FRU');
  for (const [x, q] of [[-1.35, 1.2], [1.35, 1.2], [-1.35, -1.2], [1.35, -1.2]]) b.post('legs', 'timber', x, q, [0, 3.4], .34, .26);
  b.bar('legs', 'timber', [-1.3, .3], [1.3, 3.1], 1.34, .18).bar('legs', 'timber', [1.3, .3], [-1.3, 3.1], 1.36, .18).put(z);
};

const COLUMN: Prop = z => new Works('Column').add('', 'concrete-pale', turned(0, 0, [[.62, 0], [.5, .5], [.42, 3.1]], { sides: 5, from: -20, to: 200 }), true)
  .add('head', 'green-trim', turned(0, 0, [[.42, 3], [.85, 3.7]], { sides: 5, from: -20, to: 200 }), true).box('head', 'green-trim', [-.85, .85], [3.7, 4], [-.85, .85], 'FRL').put(z);
/** An arch 5 wide in a wall 1.1 deep, round from 4 up, the wall over it up to 6.6. */
const ARCH: Prop = z => {
  const b = new Works('Arch'), bow = round(7, 1.9, 180, 0, 0, 4), low: XY[] = [[-2.5, 4], ...bow, [2.5, 4]];
  b.strip('', 'rose', low.map(([x, y]): V => [x, y, 0]), low.map(([x]): V => [x, 6.6, 0])).strip('within', 'timber-dark', bow.map(([x, y]): V => [x, y, -1.1]), bow.map(([x, y]): V => [x, y, 0])).put(z);
};
const POINT: Prop = z => new Works('Point').shape('', 'cream', [[-.6, 0], [.6, 0], [.6, .7], [0, 1.8], [-.6, .7]], 0).put(z);
/** THE COLONNADE, a corner house of 1905, when the town wanted to be Venice: 25 wide, 15 deep, 17 high and 25 to the top of its dome. Shops behind five arches, and three more round the corner to its
 * RIGHT, where the evening falls in. */
export const COLONNADE: Prop = z => {
  const b = new Works('Colonnade'), W = 12.5, H = 16, D = 15, right = b.side(90, W, -D / 2);
  b.box('floor', 'concrete', [-W, W], [0, .2], [-D, 0], 'FRT').pane('shops', 'night', [-W, W - 3.4], [0, 6], -3.6).face('shops', 'night', [-W, 5.9, -3.6], [W, 5.9, -3.6], [W, 5.9, 0], [-W, 5.9, 0])
    .face('shops', 'night', [.1 - W, .2, 0], [.1 - W, .2, -3.6], [.1 - W, 5.9, -3.6], [.1 - W, 5.9, 0]);
  b.side(90, W - 3.4, -D / 2).pane('shops side', 'glass-dark', [3.6 - D / 2, D / 2], [0, 6], 0);
  b.each(ARCH, [-10, -5, 0, 5, 10].map((x): V => [x, 0, 0])).each(COLUMN, [-12, -7.5, -2.5, 2.5, 7.5, 12].map((x): V => [x, 0, -.55]));
  right.each(ARCH, [-5, 0, 5].map((x): V => [x, 0, 0])).each(COLUMN, [-2.5, 2.5, 7].map((x): V => [x, 0, -.55]));
  for (const [i, x] of [-10, -5, 0, 5].entries()) b.pane(i % 2 ? 'door' : 'doors', i % 2 ? 'mustard' : 'shutter', [x - 1.7, x - .3], [.2, 3.7], -3.45).boarded(x + 1, 1, 1.9, 2.7, -3.55, 3, i + 2);
  // (the floors over it: arched windows, a balcony, bands that run round; Venetian points along its top, some of them gone)
  b.pane('wall', 'house-pale', [-W, W], [6.6, H], 0).box('roof', 'timber-dark', [-W, W], [0, H - .1], [-D, 0], 'T').box('bands', 'cream', [-W - .1, W + .3], [6.4, 7], [-D, .35], 'FRTU')
    .box('bands', 'cream', [-W - .3, W + .5], [H - 1.1, H - .3], [-D, .5], 'FRTU').box('left', 'house-rose', [-W, W], [0, H], [-D, 0], 'L');
  right.pane('right', 'house-pale', [-D / 2, D / 2], [6.6, H], 0);
  b.each(ARCHED, [7.6, 11.7].flatMap(y => [-10, -5, 0, 5].map((x): V => [x, y, 0]))); right.each(ARCHED, [7.6, 11.7].flatMap(y => [-1.6, 3.6].map((x): V => [x, y, 0])));
  b.boarded(-5, 11.7, 1.7, 2.7, 0, 3, 7).boarded(0, 7.6, 1.7, 2.7, .05, 3, 4);
  b.box('bands', 'cream', [-6.6, -3.4], [7, 7.4], [0, 1.5], 'FRLTU').bar('rail', 'iron', [-6.5, 8.7], [-3.4, 8.5], 1.5, .16);
  for (const x of [-6.4, -5.6, -4.8, -4, -3.5]) b.bar('rail', 'iron', [x, 7.4], [x, 8.65], 1.48, .13); b.each(POINT, [0, 1, 2, 3, 6, 7, 8, 9, 11, 12].map((i): V => [-W + .8 + i * 1.62, H - .3, .3]));
  // (and the round corner with its dome)
  const [cx, cz, r] = [W - 1.6, -1.6, 2.6], drum = (word: string, paint: string, outline: readonly XY[]): void => { b.add(word, paint, turned(cx, cz, outline, { sides: 7, from: -60, to: 200 })); };
  drum('drum', 'house-pale', [[1.2, 5.2], [r, 6.8], [r, 17.4]]); drum('bands', 'cream', [[r + .1, H - .9], [r + .5, H - .3], [r + .5, H], [r, H]]); drum('bands', 'cream', [[r, 17.2], [r + .5, 17.8], [0, 17.9]]);
  drum('dome', 'green-dark', [[2.6, 17.8], [2.95, 19], [2.5, 20.6], [1.2, 22.2], [.25, 23.2], [.2, 24.6], [0, 24.8]]);
  for (const turn of [-30, 15, 60]) {
    const v = b.side(turn, cx, cz); for (const y of [7.9, 12]) v.pane('trim', 'white-trim', [-.7, .7], [y - .2, y + 2.9], r + .08).pane('glass', 'glass-dark', [-.5, .5], [y, y + 2.7], r + .16);
  }
  b.put(z, [[-W, W], [0, 8], [-10, 0]]);
};

/** THE CINEMA of 1936, 27 wide, 14 deep, 11 high and 29 to the ball on its stepped tower: rounded ends, portholes, and a marquee that still says what was on last. */
export const CINEMA: Prop = z => {
  const b = new Works('Cinema', crooked(-.006)), W = 13.5, H = 10.6, R = 3.4, T = 4;
  const belt = (word: string, paint: string, [y0, y1]: Span, out: number): void => {
    b.pane(word, paint, [-W + R, W - R], [y0, y1], out); for (const [x, from] of [[W - R, 0], [-W + R, 90]]) b.add(word, paint, turned(x, -R, [[R + out, y0], [R + out, y1]], { sides: 3, from, to: from + 90 }), true);
  };
  belt('wall', 'plaster', [0, H], 0); belt('green', 'green-trim', [7.3, 7.7], .1); belt('green', 'green-trim', [8.3, 8.7], .1); belt('marquee', 'cream', [H - .6, H + .3], .3);
  b.box('wall', 'plaster', [-W, W], [0, H + .3], [-14, -R], 'RL')
    .face('roof', 'timber-dark', [-W, H + .3, -R], [-W + 1, H + .3, -1], [-W + R, H + .3, .3], [W - R, H + .3, .3], [W - 1, H + .3, -1], [W + .3, H + .3, -R], [W + .3, H + .3, -14], [-W, H + .3, -14]);
  for (const x of [-10.2, -7, -3.8]) b.shape('trim', 'white-trim', round(8, 1.25, 22.5, 337.5, x, 5.1), .09).shape('glass', 'glass-dark', round(8, .92, 22.5, 337.5, x, 5.1), .17);
  b.boarded(-7, 4.3, 1.9, 1.6, .04, 2, 3); for (const x of [-8.6, -5.2]) b.pane('red', 'red', [x - 1.1, x + 1.1], [1.2, 3.4], .09).pane('posters', x < -6 ? 'plaster-green' : 'sheet', [x - .8, x + .8], [1.5, 3.1], .17);
  // (the tower: four steps with their flutes, the fin that carried the name, a ball with a ring)
  for (const [w, y0, y1, front, back, k] of [[4.3, 0, 14, 1, -7, 3], [3.3, 14, 18.4, .5, -6.2, 3], [2.3, 18.4, 22.2, 0, -5.4, 2], [1.2, 22.2, 25.4, -.6, -4.4, 1]] as const) {
    b.pane('tower', 'cream', [T - w, T + w], [y0, y1], front).box('tower side', 'cream', [T - w, T + w], [y0, y1], [back, front], 'RL')
      .box('steps', 'plaster-green', [T - w - .2, T + w + .2], [y1 - .5, y1 + .1], [back, front + .15], 'FRLT');
    for (const x of k > 1 ? series(k + 1, T - w + 1, T + w - 1) : [T]) if (Math.abs(x - T) > .5 || k === 1) b.pane('green', 'green-trim', [x - .2, x + .2], [Math.max(y0 + .4, 8.6), y1 - .9], front + .09);
  }
  b.box('red', 'red', [T - .3, T + .3], [8.2, 22.8], [0, 3.1], 'FRL').face('red', 'red', [T - .3, 22.8, 3.1], [T + .3, 22.8, 3.1], [T + .3, 24, .8], [T - .3, 24, .8])
    .add('iron', 'iron', turned(T, -2.4, [[.28, 25.4], [.16, 27]], { sides: 4 }));
  const halo: Move = { turn: [38, 0, 18], at: [T, 28.1, -2.4] }; b.add('ball', 'mustard', turned(T, -2.4, [[0, 26.6], [1.3, 27.4], [1.3, 28.8], [0, 29.6]], { sides: 7 }))
    .add('iron', 'iron', turned(0, 0, [[1.8, -.05], [2.5, -.05]], { sides: 11 }), true, halo).add('iron', 'iron', turned(0, 0, [[2.5, .05], [1.8, .05]], { sides: 11 }), true, halo)
    .add('iron', 'iron', beam([-2, 0, 0], [2, 0, 0], .16), true, halo);
  // (the marquee, and under it the doors, dark behind their boards)
  const [m0, m1] = [T - 6.6, T + 6.6],
    plan = (e: number): XY[] => [[m0 - e, 0], [m0 - e, 2.6], [m0 + .6 - e * .7, 4 + e * .7], [m0 + 2, 4.6 + e], [m1 - 2, 4.6 + e], [m1 - .6 + e * .7, 4 + e * .7], [m1 + e, 2.6], [m1 + e, 0]],
    round2 = (word: string, paint: string, y: Span, e: number): void => { const p = plan(e), at = (h: number): V[] => p.map(([x, q]) => [x, h, q]); b.strip(word, paint, at(y[0]), at(y[1])); };
  round2('marquee', 'cream', [5.1, 7.5], 0); round2('red', 'red', [4.8, 5.3], .2); round2('red', 'red', [7.3, 7.8], .2);
  b.face('red', 'red', ...plan(.2).map(([x, q]): V => [x, 7.8, q])).face('dark', 'night', ...plan(.1).reverse().map(([x, q]): V => [x, 4.85, q]));
  b.letters('programme', 'dark', 'THE', [T - 4.15, 5.65], 4.7, 1.35, .84, .27, .36).letters('programme', 'dark', 'END', [T + .7, 5.65], 4.7, 1.35, .84, .27, .36, i => i === 2 ? [-15, .22] : [0, 0])
    .pane('dark', 'night', [T - 5.6, T + 5.6], [0, 4.9], 1.08);
  for (const x of [-4.2, -1.9, 1.9, 4.2]) b.pane('red', 'red', [T + x - .9, T + x + .9], [0, 3.7], 1.17).shape('glass', 'glass-dark', round(6, .5, 0, 300, T + x, 2.5), 1.26); b.boarded(T - 3, .5, 4.6, 3, 1.15, 3, 2);
  for (const [word, paint, outline] of [['green', 'green-trim', [[1.1, 0], [1.1, 1.5]]], ['glass', 'glass-dark', [[1, 1.5], [1, 3]]], ['green', 'green-trim', [[1.3, 2.95], [1.2, 3.4], [0, 3.6]]]] as const)
    b.add(word, paint, turned(T, 2.1, outline, { sides: 5, from: 0, to: 180 }), true);
  b.put(z, [[-W, W], [0, 8], [-10, 1]]);
};

/** What a shop in a row looks like: how wide and high, its wall, its door, the board its name was on, the two paints of its awning (none: it has none), how its front ends at the top, and how many
 * floors it has over it. */
interface Shop { w: number; h: number; wall: string; door: string; board: string; awning?: readonly [string, string]; top: 'cornice' | 'round' | 'steps'; floors: number; shut: number }
/** One of them, its left end at `x`. `k` scatters its boards and says which stripes of its awning have gone. */
function shop(b: Works, x: number, { w, h, wall, door, board, awning, top, floors, shut }: Shop, k: number): void {
  const m = x + w / 2, e = x + w;
  b.pane('wall', wall, [x - .05, e + .05], [0, h], 0).box('side', 'house-rose', [x, e], [0, h], [-11, 0], 'RL').box('roof', 'timber-dark', [x, e], [0, h - .1], [-11, 0], 'T');
  if (top === 'cornice') b.face('trim', 'plaster', [x - .2, h - .8, .1], [e + .2, h - .8, .1], [e + .3, h - .1, .8], [x - .3, h - .1, .8]).box('trim', 'plaster', [x - .3, e + .3], [h - .1, h + .5], [-.5, .8], 'FTRL');
  if (top === 'round')
    b.shape('trim', 'plaster', round(8, w * .36, 0, 180, m, h - .2), .09).shape('wall', wall, round(8, w * .36 - .4, 0, 180, m, h - .2), .17)
      .box('trim', 'plaster', [x - .1, e + .1], [h - .3, h + .2], [-.3, .2], 'FTRL');
  if (top === 'steps')
    for (const [i, f] of [1, .68, .36].entries())
      b.box('wall', wall, [m - w * f / 2, m + w * f / 2], [h, h + .7 * i], [-.4, .06], i ? 'FRL' : 'RL')
        .box('trim', 'plaster', [m - w * f / 2 - .15, m + w * f / 2 + .15], [h + .7 * i, h + .7 * i + .3], [-.5, .2], 'FTRL');
  // (the shop: a dark front between its door and its boards, and where its name was)
  b.pane('shop', 'night', [x + .5, e - .5], [.6, 4], .09).pane('door', door, [e - 2.3, e - .8], [0, 3.6], .17).box('sill', board, [x + .5, e - 2.5], [0, .8], [0, .3], 'FT')
    .box('sill', board, [x + .4, e - .4], [4.1, 5.2], [0, .25], 'FT').boarded(m - 1, .9, w - 4, 3, .1, shut, k);
  if (awning) {
    const n = 6, at = (i: number): number => x + .4 + (w - .8) * i / n, ragged = (i: number): number => .5 * chance(k * 3.7 + i);
    for (let i = 0; i < n; i++)
      if ((k + i * 5) % 11 > 1) {
        const [a, c, paint] = [at(i), at(i + 1), awning[i % 2]];
        b.face('awning', paint, [a, 3.5 - .1 * (i % 3), 2.5], [c, 3.5 - .1 * ((i + 1) % 3), 2.5], [c, 4.6, .3], [a, 4.6, .3])
          .face('awning', paint, [a, 3 - ragged(i), 2.5], [c, 3 - ragged(i + .5), 2.5], [c, 3.5 - .1 * ((i + 1) % 3), 2.5], [a, 3.5 - .1 * (i % 3), 2.5]);
      }
  }
  for (let f = 0; f < floors; f++)
    for (const u of w > 7.5 ? [-2.4, 0, 2.4] : [-1.6, 1.6]) { const y = 6.2 + f * 4.2; b.window(m + u, y, 1.5, 2.3); if (chance(k * 7.1 + u + f * 3) > .6) b.boarded(m + u, y, 1.5, 2.3, 0, 3, k + f); }
}
/** SHOPS, three in a row and no two alike, 22 wide, 11 deep, up to 12 high: boarded up, their awnings in rags. */
export const SHOPS: Prop = z => {
  const b = new Works('Shops', crooked(.014, .003));
  shop(b, -11, { w: 7.2, h: 7.6, wall: 'plaster', door: 'red', board: 'shutter', awning: ['red', 'cream'], top: 'round', floors: 0, shut: 4 }, 2);
  shop(b, -3.8, { w: 8, h: 11.6, wall: 'house', door: 'red', board: 'mustard', top: 'cornice', floors: 1, shut: 4 }, 5);
  shop(b, 4.2, { w: 6.8, h: 6.8, wall: 'green', door: 'plum', board: 'shutter', awning: ['mustard', 'cream'], top: 'steps', floors: 0, shut: 3 }, 9); b.put(z, [[-11, 11], [0, 7], [-10, 0]]);
};
export const MORE_SHOPS: Prop = z => {
  const b = new Works('More shops', crooked(-.012, -.003));
  shop(b, -11.4, { w: 7.8, h: 12, wall: 'cream', door: 'plum', board: 'navy', awning: ['green-trim', 'cream'], top: 'cornice', floors: 1, shut: 3 }, 4);
  shop(b, -3.6, { w: 6.6, h: 6.4, wall: 'house', door: 'mustard', board: 'navy', top: 'steps', floors: 0, shut: 4 }, 7);
  shop(b, 3, { w: 8.4, h: 9.8, wall: 'plaster-green', door: 'plum', board: 'rose', awning: ['red', 'cream'], top: 'round', floors: 1, shut: 4 }, 3); b.put(z, [[-11.4, 11.4], [0, 7], [-10, 0]]);
};

/** A MOTEL of 1958, 34 wide, 13 deep, 9.4 high: two floors of doors, each another colour, along a gallery; its office to the right under a roof folded like paper. */
export const MOTEL: Prop = z => {
  const b = new Works('Motel', crooked(-.004)), Z = -6.5, L = -17, R = 9;
  b.pane('wall', 'plaster', [L, R], [0, 9], Z).box('side', 'plaster', [L, R], [0, 9], [-13, Z], 'LR').box('slabs', 'cream', [L - .5, R + .5], [9, 9.5], [-13, -4.2], 'FRLTU')
    .box('slabs', 'cream', [L, R], [4.4, 4.9], [Z, -4.7], 'FTU');
  for (const y of [0, 4.9]) series(6, L + 1.6, R - 3).forEach((x, i) => {
    b.pane('door', ['rose', 'mustard', 'sky'][(i + (y ? 1 : 0)) % 3], [x - .8, x + .8], [y, y + 3.3], Z + .09).pane('glass', 'glass-dark', [x + 1.2, x + 3], [y + 1, y + 3.2], Z + .09);
    if ((i * 3 + y) % 7 < 2) b.boarded(x + 2.1, y + 1, 1.8, 2.2, Z, 2, i);
  });
  for (const x of series(6, L + .3, R - .3)) b.bar('posts', 'white-trim', [x, 0], [x, 9], -4.62, .3); b.bar('posts', 'white-trim', [L, 6.6], [R, 6.6], -4.6, .24);
  series(5, L + 2.8, R - 2.8).forEach((x, i) => { if (i !== 3) b.pane('panels', i % 2 ? 'sky' : 'rose', [x - 2, x + 2], [5, 6.3], -4.65); });
  // (the office, all glass, and its roof: every second fold of it is in the sun)
  b.pane('glass', 'glass-dark', [10, 17], [.5, 5], -1.5).box('base', 'stone', [9.8, 17.2], [0, .6], [-12, -1.4], 'FR').box('side', 'plaster', [10, 17], [0, 5], [-12, -1.5], 'RL');
  for (const x of [10, 12.3, 14.6, 17]) b.bar('posts', 'white-trim', [x, .5], [x, 5.4], -1.42, .26);
  const fold = Array.from({ length: 9 }, (_, i): XY => [7 + i * 1.5, i % 2 ? 7 + .3 * (i % 3) : 5.2]), at = (z0: number, up: number): V[] => fold.map(([x, y]) => [x, y + up, z0]);
  b.strip('fold', 'rose', at(1.6, .4), at(-12, .4)).strip('slabs', 'cream', at(1.6, 0), at(1.6, .4)).strip('fold under', 'timber-dark', at(-1.5, 0), at(1.6, 0));
  for (const [x, u] of [[7.6, 9], [7.6, 6.4]]) b.bar('posts', 'white-trim', [x, 0], [u + .6, 5.6], 1.2, .3); b.put(z, [[L, 17], [0, 7], [-13, -4.5]]);
};
/** ITS SIGN, 19 high and 10 wide: five boards on two poles under a star, and an arrow set with dead bulbs that swings down to the way in, on its left. */
export const DUNES: Prop = z => {
  const b = new Works('Dunes', crooked(.035)), N = 7, [mx, my] = [1.8, 10.6];
  const bow = (r: number): V[] => series(N, 100, -44).map(a => [mx + Math.cos(a * RAD) * r, my + Math.sin(a * RAD) * r * 1.14, .3]), outer = bow(5.9), inner = bow(4.2);
  for (const x of [-1.2, 1.2]) b.post('poles', 'rust', x, -.6, [0, 16], .55, .4);
  [...'DUNES'].forEach((c, i) => {
    const y = 13.6 - i * 2.4, x = [-.1, .2, -.2, .15, -.1][i], v = b.hung([-4, 5, -3, 6, -7][i], x, y);
    v.box('boards', ['red', 'mustard', 'sky', 'rose', 'red'][i], [x - 1.4, x + 1.4], [y - 1.1, y + 1.1], [-.3, .3], 'FRLT').letters('letters', 'sheet', c, [x - .6, y - .7], .42, 1.4, 1.2, .36, 0);
  });
  b.strip('arrow', 'mustard', inner, outer).strip('arrow edge', 'rust', outer, outer.map(([x, y]): V => [x, y, -.4]));
  const [p, q] = [inner[N - 1], outer[N - 1]], [u, v] = [(q[0] - p[0]) * .75, (q[1] - p[1]) * .75]; // (its head, across the end of its bow)
  b.face('arrow', 'mustard', [p[0] - u, p[1] - v, .34], [(p[0] + q[0]) / 2 + v * 2.2, (p[1] + q[1]) / 2 - u * 2.2, .34], [q[0] + u, q[1] + v, .34]);
  for (let i = 0; i + 1 < N; i++) {
    const [x, y] = [0, 1].map(k => (inner[i][k] + inner[i + 1][k] + outer[i][k] + outer[i + 1][k]) / 4); b.shape('bulbs', i === 2 ? 'bulb' : 'bulb-dead', round(5, .36, 0, 288, x, y), .46);
  }
  for (const [r, a, o] of [[2.1, 90, .1], [2.1, 30, .2], [1.7, 60, .3]]) b.shape('star', 'cream', round(3, r, a, a + 240, 0, 17.4), o); b.shape('star eye', 'red', round(6, .6, 0, 300, 0, 17.4), .42).put(z);
};

// ---- who is still there ----------------------------------------------------------------------------------------------

/** A surfboard that leans on a wall: its foot at x, `long` metres of it. */
function surfboard(b: Works, x: number, long: number, paint: string, stripe: string, lean = 0): void {
  const v = b.hung(lean, x, 0), at = ([u, y]: XY): V => [x + u, y * long, 1.25 - y * long * .22];
  const side = [[.26, 0], [.5, .24], [.56, .5], [.42, .8], [0, 1]] as const, left = side.slice(0, 4).map(([u, y]): XY => [-u, y]).reverse();
  v.face('boards out', paint, ...side.map(at), ...left.map(at)).strip('side', 'timber-pale', side.map(at), side.map(p => { const [u, y, o] = at(p); return [u, y, o - .22]; }))
    .face('stripes', stripe, ...([[-.07, .06], [.07, .06], [.05, .9], [-.05, .9]] as const).map(p => { const [u, y, o] = at(p); return [u, y, o + .04] as V; }));
}
/** THE SURF SHED, 13 wide, 9 deep, 10 high with the wave somebody sawed out of plywood for its roof. Six boards lean on it, and there is a light on. */
export const SURF_SHED: Prop = z => {
  const b = new Works('Surf shed', crooked(-.035, .01)), W = 6.2,
    wave: XY[] = [[-6.4, 0], [6.4, 0], [6.4, .5], [4.6, .9], [3, 1.7], [2.1, 2.9], [2.3, 3.7], [3.1, 3.8], [3.5, 3.2], [4.2, 3.6], [3.9, 4.6], [2.6, 5.1], [.8, 4.7], [-1, 3.2], [-3, 1.6], [-6.4, .8]],
    { front, edge } = cutout(wave, .3);
  b.pane('wall', 'deck-green', [-W - .1, W + .1], [0, 5.4], 0).box('side', 'timber-pale', [-W, W], [0, 5], [-9, 0], 'RL').box('roof', 'rust', [-W - .4, W + .4], [4.9, 5.2], [-9, .5], 'TFUL');
  b.pane('door', 'night', [-1.7, 2.3], [0, 4], .09).pane('boards out', 'red', [2.4, 5.2], [.1, 4.1], .3).box('trim', 'white-trim', [-2.1, 5.4], [4, 4.4], [0, .45], 'FT')
    .bar('trim', 'white-trim', [2.5, .4], [5.1, 3.9], .36, .3).window(-4.2, 1.7, 2, 1.8).pane('light', 'glass-warm', [-5.2, -3.2], [1.7, 3.5], .25).bar('trim', 'white-trim', [-4.2, 1.7], [-4.2, 3.5], .3, .16);
  b.add('wave', 'sky', front, false, { at: [0, 5.1, .4] }).add('wave edge', 'ply-dark', edge, false, { at: [0, 5.1, .4] })
    .strip('foam', 'sheet', [[.6, 9.2, .46], [2.5, 9.6, .46], [3.6, 9.1, .46], [3.75, 8.6, .46]], [[.8, 9.8, .46], [2.6, 10.2, .46], [3.9, 9.7, .46], [4.2, 8.7, .46]]);
  for (const [x, long, paint, lean] of [[-6.4, 4.6, 'mustard', 6], [-5.5, 5.1, 'sheet', 2], [-2.6, 5.3, 'red', -3], [3.1, 4.7, 'sky', 4], [4.2, 5.2, 'rose', 1], [5.6, 4.9, 'mustard', -5]] as const)
    surfboard(b, x, long, paint, paint === 'sheet' ? 'navy' : 'sheet', lean);
  b.put(z, [[-W, W], [0, 6], [-9, .5]]);
};

const TYRE: Prop = z => new Works('Tyre').add('', 'night', turned(0, 0, [[.62, 0], [.62, .38], [.3, .4]], { sides: 7, from: -30, to: 210 }), true).put(z);
/** A GARAGE of 1940, 22 wide, 8 high: two bays, one of its doors stuck half way, an office with a round corner, and a roof out over two pumps to its right; the sign has gone from its pole. */
export const GARAGE: Prop = z => {
  const b = new Works('Garage', crooked(.012)), H = 5.6, R = 2;
  b.pane('wall', 'cream', [-11, 9], [0, H], 0).box('side', 'cream', [-11, 11], [0, H], [-10, -R], 'R').box('side', 'cream', [-11, 11], [0, H], [-10, 0], 'L')
    .add('wall', 'cream', turned(9, -R, [[R, 0], [R, H]], { sides: 3, from: 0, to: 90 })).box('roof', 'timber-dark', [-11, 10.6], [0, H - .1], [-10, -.4], 'T');
  for (const y of [4.4, 5]) b.pane('red', 'red', [-11, 9], [y, y + .3], .08).add('red', 'red', turned(9, -R, [[R + .08, y], [R + .08, y + .3]], { sides: 3, from: 0, to: 90 }));
  b.box('trim', 'white-trim', [-11.2, 9], [H - .2, H + .4], [-.3, .3], 'FTL');
  for (const x of [-8, -3]) b.pane('dark', 'night', [x - 2.1, x + 2.1], [0, 4], .09); b.pane('shutter', 'plaster-green', [-10, -6], [0, 3.9], .17).pane('shutter', 'plaster-green', [-5, -1], [2.2, 3.9], .17);
  for (const y of [1, 2, 3]) b.bar('lines', 'shutter', [-10, y], [-6, y], .25, .14); b.bar('lines', 'shutter', [-5, 2.2], [-1, 2.5], .26, .3);
  b.pane('glass', 'glass-dark', [2.2, 8.6], [1, 3.9], .09).pane('red', 'red', [.2, 1.7], [0, 3.6], .1).boarded(5.6, 1.1, 5.8, 2.6, .06, 3, 4);
  // (the roof over the pumps)
  b.strip('red', 'red', [[1.6, 5.2, 0], [1.6, 5.2, 6], [2.6, 5.2, 7.4], [11.4, 5, 7.4], [12.4, 4.9, 6], [12.4, 5, 0]], [[1.6, 6, 0], [1.6, 6, 6], [2.6, 6, 7.4], [11.4, 5.8, 7.4], [12.4, 5.7, 6], [12.4, 5.9, 0]]);
  b.face('side', 'cream', [1.6, 6, 0], [1.6, 6, 6], [2.6, 6, 7.4], [11.4, 5.8, 7.4], [12.4, 5.7, 6], [12.4, 5.9, 0])
    .face('roof', 'timber-dark', [12.4, 5, 0], [12.4, 4.9, 6], [11.4, 5, 7.4], [2.6, 5.2, 7.4], [1.6, 5.2, 6], [1.6, 5.2, 0]);
  for (const x of [3.6, 10.6]) b.post('trim', 'white-trim', x, 6.2, [0, 5.2], .4); b.box('kerb', 'concrete', [4.4, 9.8], [0, .3], [5.4, 7], 'FRLT');
  for (const [x, w] of [[5.8, 1], [8.4, .9]])
    b.box('red', 'red', [x - w / 2, x + w / 2], [.3, 2.3], [5.8, 6.6], 'FRLT').pane('trim', 'white-trim', [x - .32, x + .32], [1.4, 2], 6.66)
      .add('globes', 'sheet', turned(x, 6.2, [[.2, 2.3], [.46, 2.75], [0, 3.2]], { sides: 6 }), true);
  // (the pole, its ring empty; tyres)
  const v = b.hung(-7, -10.4, 0), hoop = (r: number): V[] => round(11, r, 0, 360, -10.4, 11).map(([x, y]): V => [x, y - (y - 11) * .25, 5]);
  v.post('pole', 'rust', -10.4, 5, [0, 9.6], .45, .35).strip('pole', 'rust', hoop(2.1).reverse(), hoop(2.6).reverse());
  b.each(TYRE, [[-.2, 0], [-.1, .42], [-.25, .84], [-1.5, 0], [-1.4, .42]].map(([x, y]): V => [x, y, 1.4]));
  b.put(z, [[-11, 11], [0, 6], [-10, 0]]);
};

const STOOL: Prop = z => new Works('Stool').add('', 'red', turned(0, 0, [[.17, 0], [.17, 1], [.5, 1.05], [.46, 1.3], [0, 1.32]], { sides: 5 }), true).put(z);
/** THE DOUGHNUT STAND, 11 wide, 8 deep, and 15 high with what stands on its roof. Somebody has had a bite. */
export const DOUGHNUTS: Prop = z => {
  const b = new Works('Doughnuts', crooked(.01)), W = 4.4;
  b.pane('wall', 'cream', [-W, W], [0, 1.6], 0).pane('window', 'glass-dark', [-W, W], [1.6, 4], -.5).box('side', 'cream', [-W, W], [0, 4], [-8, 0], 'RL')
    .box('roof', 'rose', [-W - .4, W + .4], [1.4, 1.7], [-.5, .7], 'FTU').boarded(2, 1.8, 3.6, 2, -.45, 3, 8).pane('shutter', 'plaster-green', [-3.6, -.4], [2.1, 4], -.4);
  for (const x of [-4.2, -.1, 4.2]) b.bar('trim', 'white-trim', [x, 1.6], [x, 4.1], -.36, .3);
  b.box('roof', 'rose', [-5.6, 5.6], [4, 4.8], [-8, 2.2], 'FRLTU').box('trim', 'white-trim', [-5.8, 5.8], [4.7, 5], [-8, 2.4], 'FRLT');
  const roof = b.side(SUNWARD, 0, -2.6); for (const x of [-2.6, 2.6]) roof.post('legs', 'rust', x, 0, [5, 7.4], .5, .4);
  b.each(STOOL, [-3, -1, 1].map((x): V => [x, 0, 1.7]));
  // (the doughnut: its dough, the icing over its front with a ragged rim, sugar; a ring that is not whole)
  const v = roof.hung(-5, 0, 9.4), n = 13, [R, r] = [2.9, 1.6],
    at = (i: number, tube: number, out: number): V => {
      const a = (74 + 312 * i / n) * RAD, c = tube * RAD, q = R + (r + out) * Math.cos(c); return [Math.cos(a) * q, 9.4 + Math.sin(a) * q, (r + out) * Math.sin(c)];
    },
    row = (tube: number | ((i: number) => number), out: number): V[] => Array.from({ length: n + 1 }, (_, i) => at(i, typeof tube === 'number' ? tube : tube(i), out));
  for (const [out, back] of [[-60, -10], [-10, 40], [140, 190], [190, 240]]) v.strip('dough', 'ply-dark', row(out, 0), row(back, 0));
  const drip = (i: number): number => [18, 6, 30, 12, 24][i % 5], drop = (i: number): number => 180 - [20, 34, 12, 26][i % 4];
  v.strip('icing', 'door-pink', row(drip, .14), row(62, .14)).strip('icing', 'door-pink', row(62, .14), row(118, .14)).strip('icing', 'door-pink', row(118, .14), row(drop, .14));
  for (const i of [0, n]) { const cap = [-60, -10, 40, 90, 140, 190, 240].map(t => at(i, t, 0)); v.face('crumb', 'loose-pale', ...(i ? cap : cap.reverse())); }
  for (let i = 0; i < 11; i++) {
    const a = (88 + 290 * i / 11) * RAD, q = R + .7 * (chance(i * 3.3) - .5), [x, y, t] = [Math.cos(a) * q, 9.4 + Math.sin(a) * q, chance(i * 5.7) * 180 * RAD];
    v.bar('sugar', ['sheet', 'door-yellow', 'door-teal'][i % 3], [x - Math.cos(t) * .32, y - Math.sin(t) * .32], [x + Math.cos(t) * .32, y + Math.sin(t) * .32], 1.82, .24);
  }
  b.put(z, [[-W, W], [0, 5], [-8, 0]]);
};

/** FLATS ON STILTS, 17 wide, 12 deep, 13.6 high: two floors in a plain box of plaster over a row of parking places, with a star on it for want of anything else. */
const flats = (name: string, wall: string, side: string, star: string): Prop => z => {
  const b = new Works(name, crooked(.008, -.004)), W = 8.4, F = 4.3, H = 13.4;
  b.pane('dark', 'night', [-W, W], [0, F], -5).face('dark', 'night', [-W, F, -5], [W, F, -5], [W, F, 0], [-W, F, 0]).box('side', side, [-W, W], [0, F], [-12, -5], 'RL').pane('wall', wall, [-W - .1, W + .1], [F, H], 0)
    .box('side', side, [-W, W], [F, H], [-12, 0], 'RL').box('slab', 'white-trim', [-W - .5, W + .5], [H, H + .4], [-12, .9], 'FRLTU').box('slab', 'white-trim', [-W - .1, W + .1], [F - .1, F + .3], [0, .15], 'FU');
  for (const x of [-8, -4, 0, 4, 8]) b.bar('slab', 'white-trim', [x, 0], [x, F], -.2, .3);
  for (const [x, y] of [[-6.2, 5.6], [-1.6, 5.6], [-6.2, 9.8], [-1.6, 9.8], [6, 9.8]])
    b.pane('glass', 'glass-dark', [x - 1.5, x + 1.5], [y, y + 1.7], .1).box('slab', 'white-trim', [x - 1.6, x + 1.6], [y - .3, y], [0, .3], 'FT');
  b.boarded(-1.6, 5.6, 3, 1.7, 0, 2, 4);
  b.box('slab', 'white-trim', [-7, -5.6], [4.7, 5.4], [0, .8], 'FRT');
  for (const a of [0, 30, 60, 90, 120, 150]) { const l = a % 60 ? 1.1 : 2, [c, q] = [Math.cos(a * RAD) * l, Math.sin(a * RAD) * l]; b.bar('star', star, [4.3 - c, 7.4 - q], [4.3 + c, 7.4 + q], .1 + a * .0004, .2); }
  b.put(z, [[-W, W], [0, 8], [-10, -.1]]);
};
export const FLATS = flats('Flats', 'sky', 'plaster', 'mustard'), CREAM_FLATS = flats('Cream flats', 'cream', 'house-rose', 'red');

// ---- along the road --------------------------------------------------------------------------------------------------

/** How far it is from one telegraph pole to the next. */
export const SPAN = 34;
/** A TELEGRAPH POLE, 13.4 high; and the wires from it to the next one on its right. */
export const POLE: Prop = z => {
  const b = new Works('Pole', crooked(.02)); b.post('', 'timber', 0, 0, [0, 13.4], .56, .38, true);
  for (const [y, w] of [[12.4, 2.3], [11.2, 1.8]]) {
    b.box('', 'timber', [-w, w], [y, y + .35], [.2, .5], 'FTU'); for (const x of [-w + .2, -w * .45, w * .45, w - .2]) b.pane('cups', 'glass', [x - .13, x + .13], [y + .35, y + .8], .36);
  }
  b.add('can', 'concrete-dark', turned(.75, .3, [[.5, 8.2], [.5, 9.8], [0, 10]], { sides: 6, from: -30, to: 210 }), true).shady().put(z);
};
export const WIRES: Prop = z => {
  const b = new Works('Wires'), n = 6;
  for (const [x0, y, sag] of [[-2.1, 13.1, 1.7], [1, 13, 2], [-1.6, 11.9, 2.5]]) {
    const at = (i: number): XY => { const t = i / n; return [x0 + SPAN * t, y - sag * 4 * t * (1 - t)]; }; for (let i = 0; i < n; i++) b.bar('', 'timber-dark', at(i), at(i + 1), .36, .12);
  }
  b.put(z);
};
/** A FAN PALM, 17 high, as they stand in rows here: a trunk as thin as a mast, its dead leaves hanging down under a small round crown. */
export const PALM: Prop = z => {
  const b = new Works('Fan palm'), sway = (y: number): number => .9 * (y / 16) ** 2, ring = (y: number, w: number): V[] => [[-w, 0], [0, w], [w, 0], [0, -w]].map(([x, q]) => [sway(y) + x, y, q]);
  for (const [y0, y1, w0, w1] of [[0, 1, .5, .3], [1, 9, .3, .24], [9, 15.4, .24, .2]]) { const [p, q] = [ring(y0, w0), ring(y1, w1)]; b.strip('', 'trunk', p.slice(0, 3), q.slice(0, 3)); }
  const [x, y] = [sway(16), 15.6]; b.add('skirt', 'trunk', turned(x, 0, [[.6, 12.6], [1.15, 14.6], [.5, 16]], { sides: 5, from: -10, to: 190 }));
  // (its leaves: blades from one point, a bright one before every dark one, all of them on the side one sees)
  for (let i = 0; i < 17; i++) {
    const near = i % 2, a = (-38 + 256 * i / 16) * RAD, r = near ? 2.5 + .3 * chance(i) : 3 + .5 * chance(i * 3), o = near ? .5 : .1, [c, s] = [Math.cos(a), Math.sin(a)];
    b.face(near ? 'leaves' : 'leaves behind', near ? 'frond' : 'frond-dark', [x, y, o], [x + c * r * .6 + s * .42, y + s * r * .6 - c * .42, o + .3], [x + c * r, y + s * r - .3, o + .1],
      [x + c * r * .6 - s * .42, y + s * r * .6 + c * .42, o + .3]);
  }
  b.put(z);
};

/** A dash of the road's worn middle line, 3.4 long, laid east and west. */
export const DASH: Prop = z => new Works('Dash').face('', 'mustard', [-1.7, 0, .14], [1.7, 0, .14], [1.7, 0, -.14], [-1.7, 0, -.14]).put(z);

/** A CAR seen from its side, its nose to the left, 7 long: a line along its side ([x, y] from the nose over the roof to the tail), where its glass is, what it is painted. */
function car(name: string, paint: string, top: readonly XY[], glass: readonly (readonly XY[])[], o: { wheels?: readonly number[]; deep?: number; more?: (b: Works) => void; lean?: number } = {}): Prop {
  return z => {
    const { wheels = [-2.2, 2.2], deep = 2.7, more, lean = 0 } = o, b = new Works(name, ([x, y, q]) => [x, y + (x + 3.5) * lean, q]), [first, last] = [top[0], top[top.length - 1]];
    for (let i = 0; i + 1 < top.length; i++) {
      const [p, q] = [top[i], top[i + 1]];
      b.face('', paint, [p[0], .55, 0], [q[0], .55, 0], [q[0], q[1], 0], [p[0], p[1], 0]).face('top', paint, [p[0], p[1], 0], [q[0], q[1], 0], [q[0], q[1], -deep], [p[0], p[1], -deep]);
    }
    b.face('', paint, [last[0], .55, 0], [last[0], .55, -deep], [last[0], last[1], -deep], [last[0], last[1], 0])
      .face('', paint, [first[0], .55, -deep], [first[0], .55, 0], [first[0], first[1], 0], [first[0], first[1], -deep]);
    for (const g of glass) b.shape('glass', 'glass-dark', g, .09); b.pane('chrome', 'white-trim', [first[0] - .1, last[0] + .1], [.62, .85], .1);
    for (const x of wheels) b.shape('wheels', 'night', round(8, .68, 0, 315, x, .66), .15).shape('hubs', 'concrete-pale', round(5, .3, 0, 288, x, .66), .22); more?.(b); b.shady().put(z);
  };
}
export const SALOON = car('Saloon', 'sky', [[-3.6, 1.35], [-3.3, 1.5], [-1.4, 1.6], [-.6, 2.4], [1, 2.4], [1.9, 1.65], [3, 1.6], [3.7, 1.95]],
  [[[-1.2, 1.6], [.1, 1.6], [.1, 2.25], [-.55, 2.25]], [[.3, 1.6], [1.6, 1.65], [.95, 2.25], [.3, 2.25]]]);
export const RED_CAR = car('Red car', 'red', [[-3.5, 1.2], [-3.1, 1.6], [-1.6, 1.75], [-.9, 2.5], [.9, 2.5], [2, 1.75], [3.2, 1.5], [3.4, 1.1]],
  [[[-1.4, 1.7], [0, 1.7], [0, 2.35], [-.8, 2.35]], [[.2, 1.7], [1.7, 1.75], [.85, 2.35], [.2, 2.35]]]);
/** (a van with two boards on its roof; a wreck without its front wheels, up on bricks, its bonnet open) */
const vanLoad = (b: Works): void => {
  b.pane('band', 'cream', [-2.95, 3.15], [1.3, 1.8], .04);
  for (const [x, y, paint, o] of [[-.2, 3.3, 'sheet', -.5], [.4, 3.55, 'red', -1.4]] as const)
    b.shape(`board ${paint}`, paint, [[x - 2.6, y + .2], [x - 1.6, y], [x + 1.8, y], [x + 2.5, y + .12], [x + 1.8, y + .24], [x - 1.6, y + .24]], o)
      .face(`board ${paint}`, paint, [x - 2.6, y + .2, o], [x + 1.8, y + .24, o], [x + 1.8, y + .24, o - .8], [x - 2.2, y + .24, o - .6]);
};
export const VAN = car('Van', 'mustard', [[-3, 1.3], [-2.9, 2], [-2.4, 2.9], [-1.9, 3.15], [2.7, 3.15], [3.1, 2.8], [3.2, 1.3]],
  [[[-2.5, 1.95], [-1.2, 1.95], [-1.2, 2.75], [-2.15, 2.75]], [[-1, 1.95], [.6, 1.95], [.6, 2.75], [-1, 2.75]], [[.8, 1.95], [2.6, 1.95], [2.6, 2.75], [.8, 2.75]]], { wheels: [-1.9, 2], more: vanLoad });
const bonnetUp = (b: Works): void => {
  const lid: readonly V[] = [[-1.6, 1.5, -2.6], [-1.6, 1.5, 0], [-2.9, 3, 0], [-2.9, 3, -2.6]]; b.face('bonnet', 'rust-dark', ...lid).face('bonnet', 'rust-dark', lid[1], lid[0], lid[3], lid[2]);
  b.box('bricks', 'stone', [-2.7, -1.8], [-.1, .6], [-.6, .1], 'FRLT');
};
export const WRECK = car('Wreck', 'rust', [[-3.5, 1.3], [-3.3, 1.5], [-1.5, 1.6], [-.8, 2.4], [1.1, 2.35], [2, 1.65], [3.1, 1.6], [3.5, 1.3]],
  [[[-1.3, 1.6], [.1, 1.6], [.1, 2.2], [-.7, 2.2]], [[.3, 1.6], [1.7, 1.65], [1.05, 2.2], [.3, 2.2]]], { wheels: [2.2], lean: .045, more: bonnetUp });

/** A LAMP of the promenade, 8.6 high: one round globe on a post, long dead. */
export const LAMP: Prop = z => {
  const b = new Works('Lamp', crooked(-.03));
  b.add('', 'iron', turned(0, 0, [[.42, 0], [.3, .9], [.16, 1.2], [.11, 7.2], [.34, 7.4]], { sides: 5 }), true)
    .add('globe', 'bulb-dead', turned(0, 0, [[.3, 7.4], [.62, 7.75], [.62, 8.2], [.3, 8.6], [0, 8.65]], { sides: 6 }), true).shady().put(z);
};
/** A PIER of the parapet, 1.1 wide, 1.5 high: where a stretch of it begins or ends. */
export const PIER: Prop = z => new Works('Pier', undefined, false, true).box('', 'concrete-pale', [-.5, .5], [-.5, 1.3], [-.5, .5], 'FBRL').box('', 'concrete-pale', [-.62, .62], [1.3, 1.52], [-.62, .62], 'FBRLT')
  .put(z);
/** A BARRIER across the promenade, 5.4 wide, 2.2 high: a trestle in old warning stripes. It says where the park ends. */
export const BARRIER: Prop = z => {
  const b = new Works('Barrier', crooked(.02, .02));
  for (const x of [-2, 2]) b.box('legs', 'timber-pale', [x - .12, x + .12], [0, 2.1], [-.35, -.05], 'FBRL').box('legs', 'timber-pale', [x - .12, x + .12], [0, .3], [-1, .8], 'FBRLT');
  for (const [y, k] of [[1.5, 0], [.8, 1]])
    for (let i = 0; i < 4; i++) b.box((i + k) % 2 ? 'stripes' : 'boards', (i + k) % 2 ? 'red' : 'cream', [-2.7 + 1.35 * i, -1.35 + 1.35 * i], [y, y + .4], [-.1, .1], i === 3 ? 'FBTR' : i ? 'FBT' : 'FBTL');
  b.shady().put(z);
};
/** A HOARDING on legs, 16 wide, 14 high: three posters deep, and every one of them coming off. */
export const HOARDING: Prop = z => {
  const b = new Works('Hoarding', crooked(-.02, .012)), Y = 7, up = (list: readonly XY[]): XY[] => list.map(([x, y]) => [x, y + Y + .4]);
  for (const x of [-7, -2.4, 2.4, 7]) b.post('legs', 'timber', x, -.4, [0, Y + .6], .5, .4).bar('legs', 'timber', [x + .2, .2], [x + 1.8, Y], -.9, .3);
  b.box('frame', 'timber-pale', [-8.2, 8.2], [Y, Y + 6.8], [-.4, 0], 'FRLTU');
  b.pane('sheet', 'plaster-green', [-7.8, 7.8], [Y + .4, Y + 6.4], .1).shape('sun', 'mustard', up(round(8, 3.2, 0, 180, 2.6, 0)), .2)
    .shape('strip', 'rose', up([[-7.8, 0], [-3.6, 0], [-4.4, 2.6], [-3.4, 4.2], [-4.6, 6], [-7.8, 6]]), .3).shape('torn', 'sheet', up([[4.2, 6], [5, 4.6], [4.4, 3], [5.6, 1.8], [7.8, 1.4], [7.8, 6]]), .4);
  b.face('torn', 'sheet', [-4.6, Y + 6.4, .2], [-3.4, Y + 4.6, .2], [-2.6, Y + 5.2, 1], [-3, Y + 6.6, .8]).box('frame', 'timber-pale', [-8, 8], [Y - .4, Y - .1], [-.2, .9], 'FTU').put(z);
};

/** WASHING on a line from wall to wall, 10 wide, its line 9 high: two towels in the wind, a pair of long johns, one sock. */
export const WASHING: Prop = z => {
  const b = new Works('Washing'), at = (x: number): number => 8.1 + x * x * .032; b.strip('', 'night', series(7, -5, 5).map((x): V => [x, at(x) - .06, 0]), series(7, -5, 5).map((x): V => [x, at(x) + .06, 0]));
  b.shape('long johns', 'sheet', [[-.55, 6], [.5, 6.05], [.62, 7.95], [-.6, 8]], .05).shape('long johns', 'sheet', [[-.8, 4], [-.3, 4], [0, 6.1], [-.55, 6.1]], .05)
    .shape('long johns', 'sheet', [[.35, 4.2], [.85, 4.1], [.5, 6.1], [-.05, 6.1]], .05).shape('long johns', 'sheet', [[-1.7, 6.7], [-1.3, 6.4], [-.55, 7.3], [-.6, 8]], .05)
    .shape('long johns', 'sheet', [[1.4, 6.3], [1.8, 6.6], [.62, 7.95], [.5, 7.2]], .05).shape('sock', 'red', [[2.05, 7.2], [2.6, 6.9], [2.7, 7.15], [2.35, 7.4], [2.35, 8.3], [2.05, 8.3]], .05);
  b.put(z);
  for (const [i, x0, x1, paint] of [[0, -4.5, -2, 'cloth-green'], [1, 2.8, 4.6, 'cloth-mustard']] as const)
    z.quad(`Washing ${i}`, paint, [[x0, at(x0) - 2.9, 0], [x1, at(x1) - 2.8, 0], [x1, at(x1), 0], [x0, at(x0), 0]], { shadow: false });
};
/** A CAT, as large as cats here are, 1.2 high: it sits on a wall, its tail hanging down, and looks at you. */
export const CAT: Prop = z => {
  const b = new Works('Cat', undefined, false, true), fur = 'mustard';
  b.add('', fur, turned(0, 0, [[.38, 0], [.4, .22], [.22, .66]], { sides: 6 })).add('head', fur, turned(.04, .12, [[.12, .58], [.29, .72], [.27, .94], [0, 1.05]], { sides: 6 }));
  for (const [x, w] of [[-.17, -.04], [.25, .04]]) b.face('head', fur, [x - .1, .9, .2], [x + .1, .9, .2], [x + w, 1.24, .12]); for (const x of [-.08, .16]) b.shape('eyes', 'night', round(5, .055, 0, 288, x, .84), .4);
  for (const y of [.2, .38]) b.bar('stripes', 'rust', [.12, y], [.38, y + .05], .4, .07);
  b.strip('tail', fur, [[.3, .02, .3], [.56, -.24, .42], [.5, -.72, .42], [.3, -.86, .42]], [[.34, .16, .3], [.7, -.2, .42], [.64, -.8, .42], [.28, -.98, .42]]).put(z);
};

// ---- on the beach ----------------------------------------------------------------------------------------------------

/** A LIFEGUARDS' HUT on legs, 6 wide, 8.4 high, its foot in the sand, its shutter down for years; a plank leads up to it on its right. */
export const HUT: Prop = z => {
  const b = new Works('Hut', crooked(.06)), P = 2.6; for (const [x, q] of [[-2.4, 2.2], [2.4, 2.2], [-2.4, -2.2], [2.4, -2.2]]) b.box('legs', 'timber-pale', [x - .2, x + .2], [-1.6, P], [q - .2, q + .2], 'FRLB');
  b.bar('legs', 'timber-pale', [-2.4, -.2], [2.4, P - .3], 2.44, .28).bar('legs', 'timber-pale', [2.4, -.2], [-2.4, P - .3], 2.5, .28);
  b.box('deck', 'white-trim', [-3, 3], [P, P + .35], [-2.8, 3], 'FRLTUB').pane('wall', 'sky', [-2.3, 2.3], [P + .3, 6.4], 1.2).box('side', 'sky', [-2.3, 2.3], [P + .3, 7.2], [-2.6, 1.2], 'RLB')
    .pane('shutter', 'white-trim', [-1.7, .9], [P + 1.3, 5.6], 1.3).pane('door', 'red', [1.2, 2.1], [P + .35, 5.4], 1.3);
  for (const y of [4.5, 5.1]) b.bar('lines', 'shutter', [-1.6, y], [.8, y], 1.4, .12);
  b.face('roof', 'red', [-3, 6.3, 2.6], [3, 6.3, 2.6], [2.8, 7.6, -2.8], [-2.8, 7.6, -2.8])
    .strip('deck', 'white-trim', [[-2.8, 7.2, -2.8], [-3, 6, 2.6], [3, 6, 2.6], [2.8, 7.2, -2.8], [-2.8, 7.2, -2.8]], [[-2.8, 7.6, -2.8], [-3, 6.3, 2.6], [3, 6.3, 2.6], [2.8, 7.6, -2.8], [-2.8, 7.6, -2.8]])
    .face('under', 'timber-dark', [-2.8, 7.2, -2.8], [2.8, 7.2, -2.8], [3, 6, 2.6], [-3, 6, 2.6]);
  b.face('deck', 'white-trim', [3, P, 2.6], [8.4, -.6, 2.6], [8.4, -.3, 2.6], [3, P + .3, 2.6]).face('deck', 'white-trim', [3, P + .3, 2.6], [8.4, -.3, 2.6], [8.4, -.3, 1.2], [3, P + .3, 1.2]);
  for (const [x, y] of [[-2.8, P + .3], [-.9, P + .3], [1, P + .3], [2.8, P + .3]]) b.bar('deck', 'white-trim', [x, y], [x, y + 1.4], 2.92, .16);
  b.bar('deck', 'white-trim', [-2.9, P + 1.7], [2.9, P + 1.5], 2.95, .18).shady().put(z);
};
const PILE: Prop = z => new Works('Pile', undefined, false, true).box('', 'pile', [-.35, .35], [-4, 0], [-.35, .35], 'FBRLT').shady().put(z);
/** A GROYNE of piles and planks, from the sea wall 84 down into the sea. It stands on y 0 where the sand meets the wall, and goes down with the sand. */
export const GROYNE: Prop = z => {
  const b = new Works('Groyne'), n = 10, bed = (q: number): number => sand(0, SHORE.wall - q) - sand(0, SHORE.wall), at = (i: number): number => 2 + 9 * i;
  const lean = (i: number): number => Math.round((chance(i * 3.1) - .5) * 6) / 10; // (to the decimetre: then no board lies flush with a pile)
  b.each(PILE, Array.from({ length: n }, (_, i): V => [lean(i), bed(at(i)) + 1.9 + chance(i * 7.7), at(i)]));
  // (two boards to a bay, seen from both sides; some have gone)
  for (let i = 0; i + 1 < n; i++) for (const [k, up] of [[0, -.2], [1, .65]]) if ((i * 2 + k) % 9 !== 5) for (const s of [1, -1]) {
    const [q0, q1, x] = [at(i) - .4, at(i + 1) + .4, lean(i) * .5 + s * .12], y0 = bed(at(i)) + up, y1 = bed(at(i + 1)) + up + .4 * (chance(i + k * 9) - .5),
      board: V[] = [[x, y0, q0], [x, y1, q1], [x, y1 + .7, q1], [x, y0 + .7, q0]];
    b.face(k ? 'boards' : 'low boards', k ? 'timber-pale' : 'timber', ...(s > 0 ? board.reverse() : board));
  }
  b.shady().put(z);
};
/** A FISHING BOAT, 13 long, that came in one winter and stayed: over on its side in the sand, a hole in it. */
export const BOAT: Prop = z => {
  const b = new Works('Boat'), v = b.hung(5, 0, 0), a = 24 * RAD, heel = ([x, y, o]: V): V => [x, y * Math.cos(a) - o * Math.sin(a) + .2, y * Math.sin(a) + o * Math.cos(a)];
  const ribs = [[-6.8, .1, 3.5], [-5, 1.1, 3], [-2.6, 1.8, 2.5], [0, 2, 2.3], [2.8, 1.9, 2.3], [5, 1.6, 2.5], [6, 1.3, 2.6]].map(([x, w, h]) =>
    ([[x * .94 + .3, -.5, 0], [x, h * .35, w * .86], [x, h * .72, w], [x, h, w * 1.02]] as const).map(heel)), row = (k: number): V[] => ribs.map(r => r[k]);
  v.strip('bottom', 'red', row(0), row(1)).strip('hull', 'white-trim', row(1), row(2)).strip('rail', 'green-trim', row(2), row(3));
  const far = ribs.map(r => { const [x, y, o] = r[3]; return [x, y + .9, o - Math.abs(ribs[3][3][2] - .4) * 1.6 * (x > 5 ? .8 : 1)] as V; });
  v.strip('deck', 'deck-grey', row(3), far).strip('hull', 'white-trim', [...row(0)].reverse(), [...far].reverse());
  // (a place on her planks: so far along her, so far up them, so far out)
  const planks = (x: number, t: number, o: number): V => {
    let i = 1; while (i < ribs.length - 1 && ribs[i][1][0] < x) i++;
    const u = (x - ribs[i - 1][1][0]) / (ribs[i][1][0] - ribs[i - 1][1][0]), at = (r: number, k: number): number => ribs[i - 1][r][k] + (ribs[i][r][k] - ribs[i - 1][r][k]) * u;
    return [x, at(1, 1) + (at(2, 1) - at(1, 1)) * t, at(1, 2) + (at(2, 2) - at(1, 2)) * t + o];
  };
  v.face('hull', 'white-trim', ribs[6][0], [6, 3, -1.4], ribs[6][3]).face('hole', 'night', ...([[-3.4, .3], [-1.6, -.1], [.4, .2], [.9, .7], [-.6, 1], [-2.6, .9]] as const).map(([x, t]) => planks(x, t, .08)));
  for (const x of [-2.6, -1.4, -.2]) v.face('ribs', 'timber-dark', planks(x - .14, 0, .14), planks(x + .14, 0, .14), planks(x + .2, .95, .14), planks(x - .08, .95, .14));
  v.box('cabin', 'sky', [1.4, 4.2], [2.2, 5], [-1.6, .5], 'FRLB').box('cabin roof', 'white-trim', [1.1, 4.5], [4.9, 5.2], [-1.9, .8], 'FRLTUB').pane('glass', 'glass-dark', [1.8, 2.7], [3.6, 4.6], .6)
    .pane('glass', 'glass-dark', [3, 3.9], [3.6, 4.6], .6).bar('mast', 'timber', [-1.6, 2.4], [-3.4, 8.6], .3, .3).bar('mast', 'timber', [-3, 7.4], [1.2, 5.2], .2, .14).shady().put(z);
};

// ---- behind the first row: what is only seen over its roofs ------------------------------------------------------------

/** HOUSES FURTHER BACK, in the colours of the haze: flats with a tank, 16 wide and 22 high; a works with a saw-toothed roof and a chimney, 26 wide, 24 high; an old mission's tower among gables, 24 wide, 22 high. */
export const BACK_FLATS: Prop = z => {
  const b = new Works('Back flats'), F = 'far-near'; b.box('', F, [-8, 8], [0, 14], [-10, 0]).box('upper', F, [-2, 8], [14, 18], [-10, -2]).box('upper', F, [-6, -3], [14, 16.4], [-8, -4]);
  for (const [x, y] of [[-6, 10], [-2.6, 10], [.8, 10], [4.4, 10], [-6, 6], [-2.6, 6], [4.4, 6], [.8, 15], [4.4, 15]]) b.pane('windows', 'far-blue', [x, x + 1.7], [y, y + 2], y > 14 ? -1.7 : .3);
  b.shape('tank', F, [[1.4, 18.8], [4.6, 18.8], [4.6, 21], [3, 22.2], [1.4, 21]], -4).bar('tank', F, [1.8, 17.9], [1.8, 19], -4, .3).bar('tank', F, [4.2, 17.9], [4.2, 19], -4, .3)
    .bar('tank', F, [-6.4, 14], [-6.4, 19], -3, .2).bar('tank', F, [-7.4, 18.4], [-5.4, 18.7], -3, .2).bar('tank', F, [-7.1, 17.6], [-5.7, 17.8], -3, .2).put(z);
};
export const WORKS: Prop = z => {
  const b = new Works('Works'), F = 'far-near'; b.box('', F, [-13, 12], [0, 7], [-12, 0], 'FRL');
  for (let i = 0; i < 5; i++) {
    const x = -13 + i * 5;
    b.face('', F, [x, 6.9, 0], [x + 5, 6.9, 0], [x, 10.6, 0]).face('roofs', F, [x + 5, 7, 0], [x + 5, 7, -12], [x, 10.6, -12], [x, 10.6, 0]).face('roofs', F, [x, 7, -12], [x, 7, 0], [x, 10.6, 0], [x, 10.6, -12]);
  }
  for (const x of [-11, -6, -1, 4]) b.pane('windows', 'far-blue', [x, x + 3], [3.4, 5.6], .3); b.post('chimney', F, 9, -5, [6, 24], 2.6, 1.7, true).post('chimney top', F, 9, -5, [22.6, 23.4], 2.2, 2.2, true).put(z);
};
export const MISSION: Prop = z => {
  const b = new Works('Mission'), F = 'far-near', roof = (x0: number, x1: number, y: number, up: number, q: number): void => {
    const m = (x0 + x1) / 2; b.box('', F, [x0, x1], [0, y], [q - 12, q], 'FRL').face('', F, [x0, y - .1, q], [x1, y - .1, q], [m, y + up, q]);
    b.face('roofs', F, [x1 + .5, y - .3, q], [x1 + .5, y - .3, q - 12], [m, y + up, q - 12], [m, y + up, q]).face('roofs', F, [x0 - .5, y - .3, q - 12], [x0 - .5, y - .3, q], [m, y + up, q], [m, y + up, q - 12]);
  };
  roof(-12, -3, 8.4, 3.4, 0); roof(4, 12, 7, 3, -1.5);
  b.box('tower', F, [-2.6, 2.6], [0, 15], [-7, -1.8], 'FRL').box('tower head', F, [-3, 3], [15, 15.6], [-7.4, -1.4], 'FRLTU').box('tower', F, [-2.1, 2.1], [15.6, 18.2], [-6.5, -2.3], 'FRL');
  b.face('hat', F, [-2.5, 18.2, -1.9], [2.5, 18.2, -1.9], [0, 22, -4.4]).face('hat', F, [2.5, 18.2, -1.9], [2.5, 18.2, -6.9], [0, 22, -4.4]).face('hat', F, [-2.5, 18.2, -6.9], [-2.5, 18.2, -1.9], [0, 22, -4.4])
    .shape('windows', 'far-blue', [[-.8, 15.8], [.8, 15.8], [.8, 17], [0, 17.7], [-.8, 17]], -2);
  for (const x of [-10, -6.4, 5.6, 8.8]) b.pane('windows', 'far-blue', [x, x + 1.6], [4, 6], x > 0 ? -1.2 : .3); b.put(z);
};
/** A stretch of roofs against the hills, 64 wide and up to 24 high: one flat, sawn to shape. */
const roofs = (name: string, line: readonly XY[]): Prop => z => { const { front, edge } = cutout([[-32, 0], [32, 0], ...line], 6); new Works(name).add('', 'far-blue', front).add('edges', 'far-blue', edge).put(z); };
export const ROOFS = roofs('Roofs', [[32, 11], [24, 11], [24, 17], [22, 17], [22, 19], [18, 19], [18, 17], [12, 17], [12, 9], [6, 13], [0, 9], [0, 14], [-9, 14], [-9, 22], [-10.4, 24], [-12, 22], [-12, 14], [-18, 14],
  [-18, 10], [-32, 10]]);
export const MORE_ROOFS = roofs('More roofs', [[32, 9], [27, 13], [22, 9], [22, 15], [14, 15], [14, 20], [4, 20], [4, 16], [1, 16], [1, 12], [-7, 12], [-12, 16], [-17, 12], [-17, 18], [-26, 18], [-26, 12], [-32, 12]]);

/** AN OIL DERRICK, 9 wide and 36 high: four legs, braced crosswise, and a hut at its foot. Nothing has been pumped here for years. */
export const DERRICK: Prop = z => {
  const b = new Works('Derrick', crooked(.02)), P = 'far-near', wide = (y: number): number => 4.6 - y * .1, ys = [0, 8, 15, 21, 26, 30, 33.5];
  // (its front, and its back seen through that)
  for (const [word, foot, w] of [['', 0, .5], ['back', -6, .4]] as const) {
    const at = (y: number, s: number): XY => [s * wide(y), y], q = (y: number): number => word ? -2 * wide(y) : -(4.6 - wide(y)); for (const s of [-1, 1]) b.bar(word, P, at(0, s), at(33.5, s), foot, w, q(33.5));
    for (let i = 0; i + 1 < ys.length; i++) {
      const [y0, y1] = [ys[i], ys[i + 1]];
      b.bar(word, P, at(y1, -1), at(y1, 1), q(y1) + .05, .34).bar(word, P, at(y0, -1), at(y1, 1), q(y0) + .04, .28, q(y1) + .04).bar(word, P, at(y0, 1), at(y1, -1), q(y0) + .04, .28, q(y1) + .04);
    }
  }
  b.box('head', P, [-1.9, 1.9], [33.5, 34.4], [-5, -2], 'FRLU').box('head', P, [-1, 1], [34.4, 36.4], [-4.4, -2.6], 'FRLT').box('hut', P, [4, 10], [0, 4.6], [-6, 0], 'FRLT').put(z);
};
/** A GAS HOLDER, 36 across and 34 high: a drum of rusty plates inside its frame of columns. */
export const GAS_HOLDER: Prop = z => {
  const b = new Works('Gas holder'), N = 10, at = (i: number, r: number, y: number): V => { const a = (200 - 220 * i / N) * RAD; return [Math.cos(a) * r, y, Math.sin(a) * r]; },
    row = (r: number, y: number): V[] => Array.from({ length: N + 1 }, (_, i) => at(i, r, y));
  b.strip('', 'far-near', row(16, 0), row(16, 21)).strip('dome', 'far-near', row(16, 21), row(7, 24.4)).strip('dome', 'far-near', row(7, 24.4), row(.1, 25));
  for (const y of [10, 20.4]) b.strip('bands', 'far-blue', row(16.3, y), row(16.3, y + .7)); for (const y of [16.5, 27, 33]) b.strip('frame', 'far-blue', row(18, y), row(18, y + .7));
  for (let i = 0; i <= N; i += 1) { const [x, , q] = at(i, 18, 0); b.bar('frame', 'far-blue', [x, 0], [x, 34], q + .1, .8); } b.put(z);
};

/** A small house on a slope, 9 wide, 6 high; a light in a window far off; an aerial for a roof. */
export const HILL_HOUSE: Prop = z => {
  const b = new Works('Hill house');
  b.box('', 'house-pale', [-4, 4], [-3, 3.6], [-6, 0], 'FRL').face('', 'house-pale', [-4, 3.5, 0], [4, 3.5, 0], [0, 6, 0]).face('roof', 'rust', [4.6, 3.3, .4], [4.6, 3.3, -6], [0, 6.1, -6], [0, 6.1, .4])
    .face('roof', 'rust', [-4.6, 3.3, -6], [-4.6, 3.3, .4], [0, 6.1, .4], [0, 6.1, -6]).put(z);
};
/** SCRUB on a dry hill, 8 wide, 3 high. */
export const SCRUB: Prop = z => new Works('Scrub').add('', 'weed-dark', turned(0, 0, [[3, 0], [2.4, 1.8], [0, 3]], { sides: 4, from: -30, to: 210 }))
  .add('', 'weed-dark', turned(3.4, .6, [[2, 0], [0, 2]], { sides: 4, from: -30, to: 210 })).put(z);
export const LIGHT: Prop = z => new Works('Light').pane('', 'far-window', [-.9, .9], [0, 1.7], 0).put(z);
export const WARM: Prop = z => new Works('Warm window', undefined, false, true).pane('', 'glass-warm', [-.9, .9], [0, 2.7], .27).bar('', 'timber-dark', [-.9, 1.36], [.9, 1.36], .33, .16).put(z);
export const AERIAL: Prop = z => new Works('Aerial', crooked(.06)).bar('', 'iron', [0, -.4], [0, 4.4], 0, .14).bar('', 'iron', [-1.3, 4.2], [1.3, 4], .02, .12).bar('', 'iron', [-1, 3.5], [1, 3.3], .02, .12)
  .bar('', 'iron', [-.7, 2.8], [.7, 2.6], .02, .12).put(z);

// ---- far out at sea --------------------------------------------------------------------------------------------------

/** A LIGHTHOUSE long dead, 42 high, in the colours of the haze. */
export const LIGHTHOUSE: Prop = z => {
  const b = new Works('Lighthouse', crooked(.03)), F = 'far-near', drum = (outline: readonly XY[], word = ''): void => { b.add(word, F, turned(0, 0, outline, { sides: 6, from: -10, to: 190 })); };
  drum([[5.2, 0], [3.4, 31]]); drum([[4.6, 31], [4.8, 32.4], [0, 32.5]], 'gallery'); drum([[2.6, 32.4], [2.6, 37]], 'lantern'); drum([[3.3, 36.8], [0, 41.6]], 'cap');
  b.box('house', F, [5, 19], [-2, 6], [-8, 0], 'FRL').face('house', F, [5, 6, 0], [19, 6, 0], [16, 9.6, -4], [8, 9.6, -4]).put(z);
};
/** THE WRECK of a small steamer, 58 long, that broke her back on the bank: her bow (to the right) high and dry, her stern gone down beside it, her funnel on its last legs. She looks south, into the sun. */
export const SHIP: Prop = z => {
  // (each half of her lies in a way of its own: pitched by `turn` about x, rolled back by `roll`, `dy` lower or higher)
  const b = new Works('Ship'), pose = (turn: number, x: number, dy: number, roll: number) => {
    const c = Math.cos(roll * RAD), s = Math.sin(roll * RAD); return { v: b.hung(turn, x, 0), at: ([u, w, o]: V): V => [u, w * c - o * s + dy, w * s * -1 + o * c] };
  };
  const hull = (turn: number, x: number, dy: number, roll: number, ribs: readonly (readonly [x: number, wide: number, sheer: number, rake: number])[]): { v: Works; at: (p: V) => V } => {
    const { v, at } = pose(turn, x, dy, roll), row = (h: number, flare: number): V[] => ribs.map(([u, w, sheer, rake]) => at([u + rake * h, h < 1 ? -4 + h * (sheer + 4) : sheer, w * flare]));
    v.strip('bottom', 'red', row(0, .5), row(.42, .92)).strip('hull', 'rust', row(.42, .92), row(.8, 1)).strip('sides', 'navy', row(.8, 1), row(1, 1.03))
      .strip('deck', 'deck-grey', row(1, 1), ribs.map(([u, w, sheer, rake]) => at([u + rake, sheer, -w])));
    return { v, at };
  };
  const fore = hull(7, 6, -.6, 12, [[-7, 4.8, 5.2, 0], [0, 5.2, 5.2, 0], [9, 5.1, 5.6, 0], [17, 4, 6.6, .4], [23, 2.2, 7.9, 1.6], [26.4, .1, 9, 3.4]]),
    aft = hull(-6, -16, -3.4, 22, [[-28, 1.4, 6.6, -1.4], [-25.6, 3.8, 6.2, -.8], [-20, 4.9, 5.6, 0], [-14, 5.1, 5.3, 0], [-10, 5, 5.2, 0]]);
  // (where she broke: her frames stand open)
  for (const [i, x] of [-8.4, -6.6, -4.8].entries())
    fore.v.strip('frames', 'rust-dark', [[x - .22, -3, 4.2], [x - .22, 1, 5.3], [x - .22, 5.4 - i * .8, 5.5]].map(p => fore.at(p as unknown as V)).reverse(),
      [[x + .22, -3, 4.2], [x + .22, 1, 5.3], [x + .22, 5.4 - i * .8, 5.5]].map(p => fore.at(p as unknown as V)).reverse());
  // (what stands on her: the bridge, the funnel, two masts and what hangs between them)
  const house = ({ v, at }: typeof fore, paint: string, [x0, x1]: Span, [y0, y1]: Span, [o0, o1]: Span): void => {
    const c = (x: number, y: number, o: number): V => at([x, y, o]); v.face(`house ${paint}`, paint, c(x0, y0, o1), c(x1, y0, o1), c(x1, y1, o1), c(x0, y1, o1))
      .face(`house ${paint}`, paint, c(x1, y0, o1), c(x1, y0, o0), c(x1, y1, o0), c(x1, y1, o1)).face(`house ${paint} top`, paint, c(x0, y1, o1), c(x1, y1, o1), c(x1, y1, o0), c(x0, y1, o0));
  };
  house(fore, 'white', [-1, 10], [5.2, 8.4], [-4, 3.6]); house(fore, 'white', [2, 8.6], [8.4, 11.2], [-3, 2.6]); house(fore, 'timber-dark', [1.4, 9.2], [11.2, 11.7], [-3.6, 3.4]);
  house(aft, 'white', [-24, -14], [5.2, 8], [-3, 2.8]);
  for (const x of [.4, 2.6, 4.8, 7, 9.2]) fore.v.face('ports', 'glass-dark', ...round(6, .6, 0, 300, x, 6.9).map(([u, w]) => fore.at([u, w, 3.75])));
  for (const x of [2.9, 5.3, 7.7]) fore.v.face('ports', 'glass-dark', ...([[x - .9, 9.3], [x + .8, 9.3], [x + .8, 10.7], [x - .9, 10.7]] as const).map(([u, w]) => fore.at([u, w, 2.75])));
  for (const x of [13.5, 16.5, 19.5]) fore.v.face('ports', 'night', ...round(6, .5, 0, 300, x, 4.6).map(([u, w]) => fore.at([u, w, x > 18 ? 3.6 : 4.9])));
  for (const [paint, y0, y1] of [['mustard', 4, 12.4], ['night', 12.4, 14.2]] as const)
    b.add('funnel', paint, turned(0, 0, [[2.1, y0], [2, y1]], { sides: 6, from: -20, to: 200 }), false, { turn: [-8, 0, 19], at: [-9, -2.4, -2] });
  for (const [x, y, x1, y1] of [[15, 5.5, 12.4, 27], [-19, 1, -24.6, 21]]) b.bar('masts', 'timber-dark', [x, y], [x1, y1], .2, .6);
  b.bar('masts', 'timber-dark', [13.8, 15], [22, 21.5], .3, .4).bar('masts', 'timber-dark', [11.4, 23.4], [14.2, 23.8], .3, .5);
  for (const [p, q] of [[[12.4, 27], [28, 13.6]], [[12.4, 27], [-1, 9]], [[-24.6, 21], [-12, 2.6]], [[-24.6, 21], [-29, 4]]] as const) b.bar('masts', 'timber-dark', p, q, 0, .22);
  b.box('lamp', 'red', [11.1, 13.3], [24.4, 26.4], [-.8, .9], 'FRT').put(z);
};
