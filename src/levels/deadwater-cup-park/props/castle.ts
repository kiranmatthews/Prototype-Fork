import { curve, type Point } from '../../../parkKit/curves';
import { fill } from '../../../parkKit/fill';
import type { PutOptions, Stand, Zone } from '../../../parkKit/plan';
import { moved, type Move } from '../../../parkKit/shapes';
import { merge, surface, type Surface } from '../../../parkKit/surfaces';
import { FELT, FLAT, HOME, SEEN, type Prop, type Props } from './props';

// THE CASTLE OF FEAR: what stands on it, in it and round it.
//
// The pier's ghost castle was built to frighten children and never quite managed it: everything in it leans, sulks, squints or has lost a tooth. Purple outside,
// blue inside, every door another colour. Whatever is dead there is polite about it. Nothing glows but ghost green.
//
// The level keeps the corners of these props as whole numbers: a prop is built fifty times its size, to the nearest two centimetres, and stood at a fiftieth of it.
// ("-28" is half as long as "-0.56": that saves a seventh of what the castle costs.) And what a prop has several of (its teeth, its bars, its candles) it has once, with copies.
// A `z.wreck` wants its things in plain metres and all of one piece: give it `wreckable(ANY_OF_THEM)`.
//
// Two ways to make a shape, and most props use both. What is carved, sewn or grown is a SKIN: its corners are shared, so the light runs round it. What is cut out of
// a sheet or squared from stone is a PLATE: an outline as one looks at it from the south, with an edge.

type XY = readonly [across: number, up: number];
type V = readonly [number, number, number];
type Outline = readonly XY[];
const RAD = Math.PI / 180, { cos, sin, hypot, max, min, abs } = Math;
const add = (a: V, b: V, k = 1): V => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a: V, b: V): V => add(a, b, -1), mix = (a: V, b: V, t: number): V => add(a, sub(b, a), t);
const dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], unit = (a: V): V => { const l = hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const mid = (list: readonly V[]): V => list.reduce((s, p) => add(s, p, 1 / list.length), [0, 0, 0] as V), count = <T>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i));

// ---- shapes --------------------------------------------------------------------------------------------------------------------------------------------------

const solid = (at: readonly V[], indices: number[]): Surface => ({ positions: at.flat(), normals: at.flatMap(() => [0, 1, 0]), uvs: at.flatMap(() => [0, 0]), indices });
const all = (...list: readonly Surface[]): Surface => list.reduce((s, one) => merge(s, one), surface());
/** The same on either side: `make` is given 1 for the east and -1 for the west. */
const both = (make: (s: 1 | -1) => Surface): Surface => all(make(-1), make(1));
/** Every face takes the light by itself. */
const cut = (s: Surface): Surface => solid(s.indices.map(i => [s.positions[i * 3], s.positions[i * 3 + 1], s.positions[i * 3 + 2]] as V), s.indices.map((_, i) => i));

interface SkinOptions {
  /** Its rings are open lines, and it is a sheet that faces this way. */
  sheet?: V;
  /** Its last ring is closed over. */
  lid?: boolean;
  /** It faces in: the inside of something. */
  hollow?: boolean;
  /** Its last ring joins its first. */
  loop?: boolean;
}
/** A skin over rings of corners, all listed the same way round; a ring of one corner is a point it closes in. It faces out. */
function skin(rings: readonly (readonly V[])[], { sheet, lid = false, hollow = false, loop = false }: SkinOptions = {}): Surface {
  const tri: number[] = [], at = rings.flat(); let a = 0, way = 0;
  const side = (p: number, q: number, r: number, from: V): void => { tri.push(p, q, r); way += dot(cross(sub(at[q], at[p]), sub(at[r], at[p])), sheet ?? sub(mid([at[p], at[q], at[r]]), from)); };
  for (let k = 0; k + (loop ? 0 : 1) < rings.length; k++) {
    const next = rings[(k + 1) % rings.length], n = rings[k].length, m = next.length, b = k + 1 < rings.length ? a + n : 0, wide = max(n, m), from = mid([mid(rings[k]), mid(next)]);
    for (let i = 0; i < (sheet ? wide - 1 : wide); i++) {
      const j = (i + 1) % wide;
      if (n === 1) side(a, b + j, b + i, from);
      else if (m === 1) side(a + i, a + j, b, from);
      else if (hypot(...sub(at[a + i], at[b + j])) <= hypot(...sub(at[a + j], at[b + i]))) { side(a + i, a + j, b + j, from); side(a + i, b + j, b + i, from); }
      else { side(a + i, a + j, b + i, from); side(a + j, b + j, b + i, from); }
    }
    a = b;
    if (lid && k + 2 === rings.length) for (let i = 1; i + 1 < m; i++) side(a, a + i, a + i + 1, from);
  }
  if (way < 0 !== hollow) for (let t = 0; t < tri.length; t += 3) [tri[t + 1], tri[t + 2]] = [tri[t + 2], tri[t + 1]];
  return solid(at, tri);
}
/** A flat piece inside a ring of corners, facing that way. */
const pane = (ring: readonly V[], way: V): Surface => {
  const [a, b, c] = ring, turned = dot(cross(sub(b, a), sub(c, a)), way) < 0; return solid(ring, count(ring.length - 2, i => turned ? [0, i + 2, i + 1] : [0, i + 1, i + 2]).flat());
};
type Round = number | ((a: number) => number);
/** A round of corners about the Y axis, from the east round by the south: how far out and how high, all the way or by the angle. */
const round = (n: number, r: Round, y: Round, turn = 0): V[] => count(n, i => { const a = (i / n * 360 + turn) * RAD, q = typeof r === 'number' ? r : r(a); return [cos(a) * q, typeof y === 'number' ? y : y(a), sin(a) * q]; });
/** Turned on a wheel: [radius, height] from its foot to its top. */
const wheel = (outline: Outline, sides = 8, turn = 0): Surface => skin(outline.map(([r, y]) => r < .001 ? [[0, y, 0] as V] : round(sides, r, y, turn)));
/** An egg about a place: its radii east, up and south. */
const egg = (at: V, r: V, sides = 5, turn?: V): Surface => moved(wheel(sides > 6 ? [[0, -1], [.72, -.7], [1, 0], [.72, .7], [0, 1]] : [[0, -1], [.88, -.5], [.88, .5], [0, 1]], sides), { size: r, turn, at });
/** Squared stone, one ring of four corners over the other: [height, half its width] each, closed over the last. */
const hewn = (...rings: readonly (readonly [y: number, half: number])[]): Surface => skin(rings.map(([y, h]): V[] => [[-h, y, -h], [h, y, -h], [h, y, h], [-h, y, h]]), { lid: true });

interface LimbOptions {
  /** How far it is pressed flat, across `seed` (a way its section looks at its first end). */
  flat?: number; seed?: V;
  /** How its sides lie: turned by so many degrees. */
  turn?: number;
  /** Its ends are closed over, their middles pushed out by so many times its thickness (nothing: they are left open). */
  dome?: number;
  /** Its first end is left open: it stands in something. */
  open?: boolean;
}
/** A limb along a line of places, so thick everywhere or at each of them (nothing: it runs out in a point there). */
function limb(line: readonly V[], thick: number | readonly number[], sides = 5, { flat = 1, seed, turn = 0, dome = .45, open = false }: LimbOptions = {}): Surface {
  const last = line.length - 1, r = (i: number): number => typeof thick === 'number' ? thick : thick[i], way = (i: number): V => unit(sub(line[min(last, i + 1)], line[max(0, i - 1)]));
  let up: V = seed ?? (abs(way(0)[1]) > .9 ? [0, 0, 1] : [0, 1, 0]);
  const rings = line.map((p, i): V[] => {
    const w = way(i), own = up = unit(sub(up, [w[0] * dot(up, w), w[1] * dot(up, w), w[2] * dot(up, w)])), side = cross(w, up), q = r(i); if (q < .001) return [p];
    return count(sides, k => { const a = (k / sides * 360 + turn) * RAD; return add(add(p, side, cos(a) * q), own, sin(a) * q * flat); });
  });
  if (dome && !open && r(0) > .001) rings.unshift([add(line[0], way(0), -r(0) * dome)]);
  if (dome && r(last) > .001) rings.push([add(line[last], way(last), r(last) * dome)]);
  return skin(rings);
}
/** A bar bent round into a ring along a line: a link of a chain. */
function hoop(line: readonly V[], r: number, sides: number): Surface {
  const n = line.length, c = mid(line), axis = unit(cross(sub(line[0], c), sub(line[1], c)));
  return skin(line.map((p, i) => { const out = cross(unit(sub(line[(i + 1) % n], line[(i + n - 1) % n])), axis); return count(sides, k => { const a = (k / sides * 360 + 45) * RAD; return add(add(p, out, cos(a) * r), axis, sin(a) * r); }); }), { loop: true });
}

/** A round about a place, as one looks at it from the south. */
const disc = (x: number, y: number, r: number, n = 6, high = r, turn = 0): XY[] => count(n, i => { const a = (i / n * 360 + turn) * RAD; return [x + cos(a) * r, y + sin(a) * high]; });
/** An outline where it lies: so far out (Z), everywhere or by the place. */
const laidOut = (outline: Outline, out: number | ((x: number, y: number) => number)): V[] => outline.map(([x, y]) => [x, y, typeof out === 'number' ? out : out(x, y)]);
/** The face of an outline as one looks at it from the south, so far out at every place; its holes are cut. `apart`: with corners inside it too, for a face that bulges. `back`: seen from the north. */
function face(outline: Outline, out: number | ((x: number, y: number) => number), { holes = [], apart = 1e3, back = false }: { holes?: readonly Outline[]; apart?: number; back?: boolean } = {}): Surface {
  // (it is filled as a floor is, on a plan whose south is its down)
  const flat = (list: Outline) => curve(list.map(([x, y]): Point => [x, 0, -y]), true), { points, triangles: t } = fill(flat(outline), holes.map(flat), { spacing: apart }), at = laidOut(points.map(([x, , y]): XY => [x, -y]), out);
  for (let k = 0; k < t.length; k += 3) { const [a, b, c] = [at[t[k]], at[t[k + 1]], at[t[k + 2]]]; if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 0 === back) [t[k + 1], t[k + 2]] = [t[k + 2], t[k + 1]]; }
  return solid(at, t);
}
/** An outline, smaller by so much all round. */
function inset(outline: Outline, by: number): XY[] {
  const n = outline.length, way = Math.sign(outline.reduce((s, [x, y], i) => { const [u, v] = outline[(i + 1) % n]; return s + x * v - u * y; }, 0));
  return outline.map((p, i) => {
    const a = outline[(i + n - 1) % n], b = outline[(i + 1) % n], u = unit([p[0] - a[0], p[1] - a[1], 0]), v = unit([b[0] - p[0], b[1] - p[1], 0]), m = unit([-(u[1] + v[1]), u[0] + v[0], 0]), k = by * way / max(.5, m[0] * -u[1] + m[1] * u[0]);
    return [p[0] + m[0] * k, p[1] + m[1] * k];
  });
}
/** A board cut to an outline: its front at `z1`, its edge run back to `z0`. `less` makes its front smaller all round, `worn` runs the light over its corners as over an old stone, `back` closes it behind, `without` leaves out one of its edges: nobody sees it. */
function plate(outline: Outline, z0: number, z1: number, { less = 0, worn = false, back = false, without = -1 }: { less?: number; worn?: boolean; back?: boolean; without?: number } = {}): Surface {
  const small = less ? inset(outline, less) : outline, edge = skin([laidOut(outline, z0), laidOut(small, z1)]), front = face(small, z1), rear = back ? [face(outline, z0, { back: true })] : [];
  if (without >= 0) edge.indices.splice(without * 6, 6); if (!worn) return all(front, cut(edge), ...rear);
  // (the front's corners are the edge's own)
  const n = outline.length, own = small.map(([x, y]) => `${x.toFixed(3)} ${y.toFixed(3)}`), at = front.positions;
  return all({ ...edge, indices: [...edge.indices, ...front.indices.map(i => n + own.indexOf(`${at[i * 3].toFixed(3)} ${at[i * 3 + 1].toFixed(3)}`))] }, ...rear);
}

// ---- how a prop is put down ----------------------------------------------------------------------------------------------------------------------------------

/** What puts the pieces of a prop down. `again` makes one of them once for several places. */
interface Maker { put(name: string, paint: string, s: Surface, options?: PutOptions): void; again(places: readonly Stand[], make: (z: Maker) => void): void }
/** The same, with all that is put down in it moved to a place first. */
const placed = (own: Maker, [x, y, q, faces = 180, size = 1]: Stand): Maker => ({
  put: (name, paint, s, options) => own.put(name, paint, moved(s, { size, turn: [0, 180 - faces, 0], at: [x, y, q] }), options),
  again: (places, make) => places.forEach(one => make(placed(placed(own, [x, y, q, faces, size]), one))),
});
/** `fine`: how many times its size it is built (1: in metres, as it is, and with nothing in it that is only a copy: a thing that moves is all of one piece). `over`: upside down. */
const maker = (z: Zone, fine: number, over = false): Maker => {
  const own: Maker = {
    put(name, paint, s, options = SEEN) { const turned = over ? moved(s, { size: [1, -1, 1] }) : s; z.put(name, paint, fine === 1 ? turned : { ...turned, positions: turned.positions.map(v => Math.round(v * fine)) }, options); },
    again: (places, make) => fine === 1 ? places.forEach(one => make(placed(own, one))) : z.repeat(places.map(([x, y, q, faces = 180, size = 1]) => [x * fine, (over ? -y : y) * fine, q * fine, faces, size]), big => make(maker(big, fine, over)), HOME),
  };
  return own;
};
const FINE = 50, makers = new Map<Prop, (z: Zone, fine: number, over: boolean) => void>(), changed = new Map<string, Map<Prop, Prop>>();
/** A prop: its surfaces, and what of it is none (a line that is ground on). */
function prop(make: (z: Maker) => void, rest?: (z: Zone) => void): Prop {
  const put = (z: Zone, fine: number, over: boolean): void => { if (fine === 1) make(maker(z, 1, over)); else z.repeat([[0, 0, 0, 180, 1 / fine]], big => make(maker(big, fine, over)), HOME); if (!over) rest?.(z); };
  const own: Prop = z => put(z, FINE, false); makers.set(own, put); return own;
}
/** (asked for again it is the same prop again, so that the level keeps it once) */
function other(how: string, own: Prop, fine: number, over: boolean): Prop {
  const make = makers.get(own), known = changed.get(how) ?? new Map<Prop, Prop>(); if (!make) return own;
  changed.set(how, known); let to = known.get(own); if (!to) known.set(own, to = z => make(z, fine, over)); return to;
}
/** The same prop in plain metres and without copies, to be put into a `z.wreck`: its pivot goes by the size its parts are kept in, and each copy would be a thing of its own. */
export const wreckable = (own: Prop): Prop => other('wreckable', own, 1, false);
/** The same prop upside down, hanging from y 0: a row of teeth for the upper side of a mouth. (Without its grind lines.) */
export const upsideDown = (own: Prop): Prop => other('upside down', own, FINE, true);

/** Puts down the pieces of one thing, named after it, all of them moved alike. */
const pieces = (z: Maker, of: string, m?: Move) => (part: string, paint: string, ...s: readonly Surface[]): void => z.put(part ? `${of} ${part}` : of, paint, m ? moved(all(...s), m) : all(...s));
/** What a rider runs into: a block, open below. (Nothing of it is seen, so its corners are shared.) */
const felt = (z: Maker, name: string, [w, h, d]: V, m: Move = {}): void => z.put(`${name}, felt`, 'dark', moved(skin([0, h].map((y): V[] => [[-w / 2, y, -d / 2], [w / 2, y, -d / 2], [w / 2, y, d / 2], [-w / 2, y, d / 2]]), { lid: true }), m), FELT);

// ---- doors and windows ---------------------------------------------------------------------------------------------------------------------------------------

/** Stones laid round an opening: each between two joints of its inner and its outer edge. Neighbours have a line between them. */
function stones(z: Maker, name: string, inner: Outline, outer: Outline, front: number, paint = 'castle-trim', m?: Move): void {
  const put = pieces(z, name, m), last = inner.length - 2, loop = inner[0].join() === inner[last + 1].join(); // (unless they go all the way round, the first and the last stand on something)
  for (let i = 0; i <= last; i++) put(i % 2 ? 'b' : 'a', paint, plate([inner[i], inner[i + 1], outer[i + 1], outer[i]], 0, front + .05 * (i % 3), { less: .05, worn: true, without: loop ? -1 : i === 0 ? 3 : i === last ? 1 : -1 }));
}

const DOOR_IN: Outline = [[-1.02, 0], [-1.12, 1.7], [-.9, 2.75], [.1, 3.66], [1.08, 2.4], [1, 0]], DOOR_OUT: Outline = [[-1.62, 0], [-1.6, 1.8], [-1.4, 3.1], [.18, 4.3], [1.62, 2.7], [1.64, 0]];
export type DoorColour = 'red' | 'orange' | 'yellow' | 'green' | 'teal' | 'pink' | 'white';

/** The iron on a door, and its knocker: a fish that has bitten into a ring, and regrets it. (`x`: where its hinges are; the straps end in a fish's tail. `dark`: what else of it is dark) */
function ironwork(z: Maker, x: number, m: Move, dark: readonly Surface[] = []): void {
  const put = pieces(z, 'Door', m), u = x + 1.4, v = 1.8, about = (list: Outline): XY[] => list.map(([a, b]) => [u + a, v + b]);
  const strap = (x1: number, y0: number, y1: number): Surface => face([[x, y0 - .13], [x1 - .35, y1 - .07], [x1, y1 - .22], [x1 - .12, y1], [x1, y1 + .22], [x1 - .35, y1 + .07], [x, y0 + .13]], .17);
  put('iron', 'iron', strap(x + 1.64, 1, .92), strap(x + 1.76, 2.4, 2.48), skin([laidOut(disc(u, v, .33, 8, .33, 22.5), .13), [[u, v, .34]]]), both(s => face(about([[.3 * s, .1], [.56 * s, .24], [.5 * s, 0], [.56 * s, -.24], [.3 * s, -.12]]), .16)));
  put('bone', 'bone', ...[-.17, .19].map((w, i) => skin([laidOut(disc(u + w, v + .13, .15 - .02 * i), .2), [[u + w, v + .13, .36]]])), face(disc(u, v - .32, .24), .33, { holes: [disc(u, v - .32, .14)] }));
  put('dark', 'night', ...dark, face(about([[-.2, .07], [-.1, .07], [-.1, .18], [-.2, .18]]), .37), face(about([[.16, .08], [.24, .08], [.24, .17], [.16, .17]]), .37));
}
const planks = (z: Maker, colour: DoorColour, m: Move, list: readonly Outline[]): void => list.forEach((p, i) => z.put(`Plank ${i % 2 ? 'b' : 'a'}`, `door-${colour}`, moved(face(p, .12), m)));

const doors = new Map<string, Prop>();
const kept = (key: string, make: (z: Maker) => void): Prop => { let known = doors.get(key); if (!known) doors.set(key, known = prop(make)); return known; };
/** A pointed plank door in a crooked frame of stones: 3.3 wide, .4 deep, 4.3 high (the door itself 3.6). It stands against a wall, and that is what stops a rider. */
export const door = (colour: DoorColour): Prop => kept(colour, z => {
  const back: Move = { at: [0, 0, -.06] }; // (well back in its frame)
  stones(z, 'Door', DOOR_IN, DOOR_OUT, .3);
  // (its planks end just behind the stones, and well over the floor)
  planks(z, colour, back, [[[-1.06, .1], [-.55, .06], [-.55, 3.12], [-.94, 2.78], [-1.16, 1.7]], [[-.55, .14], [-.28, .04], [-.12, .24], [-.02, .1], [-.02, 3.6], [-.55, 3.12]],
    [[-.02, .06], [.54, .1], [.54, 3.32], [.1, 3.72], [-.02, 3.6]], [[.54, .18], [1.04, .08], [1.12, 1.1], [1.08, 2.32], [.66, 3.24], [.54, 3.32]]]);
  ironwork(z, -1.12, back, [face([[-1.2, 0], [1.2, 0], [1.2, .4], [-1.2, .4]], .08)]);
});

const PANE_IN: Outline = [[-.56, .34], [-.64, 1.9], [-.42, 2.6], [.08, 3], [.46, 2.5], [.62, 1.7], [.56, .34]], PANE_OUT: Outline = [[-.9, .3], [-1, 2], [-.72, 2.95], [.1, 3.5], [.78, 2.8], [.96, 1.7], [.9, .3]];
const PANE: Outline = [[-.7, .3], [.7, .3], [.74, 1.8], [.1, 3.2], [-.76, 2.1]], SILL: Outline = [[-1.12, 0], [1.16, .04], [1.1, .34], [-1.06, .38]];
/** (a window's frame, its sill and its cross of bars) */
function opening(z: Maker): void {
  stones(z, 'Window', PANE_IN, PANE_OUT, .2);
  z.put('Window bars', 'castle-trim', all(plate(SILL, 0, .42, { less: .05, worn: true }),
    plate([[-.06, .3], [.08, .3], [.12, 3], [-.03, 3]], .06, .17, { worn: true, without: 0 }), plate([[-.7, 1.5], [.7, 1.66], [.7, 1.8], [-.7, 1.64]], .06, .15, { worn: true })));
}
function darkWindow(z: Maker): void {
  opening(z); z.put('Window glass', 'glass', face(PANE, .02));
  z.put('Window glint', 'shutter', all(face([[-.56, 1.8], [-.4, 1.84], [-.1, 2.5], [-.2, 2.66]], .05), face([[.2, 1.86], [.3, 1.88], [.5, 2.3], [.44, 2.46]], .05)));
  z.put('Window hole', 'night', face([[-.66, .34], [-.1, .34], [-.2, .62], [0, .9], [-.26, 1], [-.14, 1.44], [-.42, 1.16], [-.7, 1.32]], .05)); // (a pane that somebody broke)
}
/** A tall crooked window with a cross of bars, one of its panes broken: 2.3 wide, 3.5 high, .4 deep, its sill on y 0. It is hung on a wall. */
export const WINDOW: Prop = prop(darkWindow);
/** The same without its bars, with a light on in it that nobody lit, and against the light somebody with two long ears who is about to climb out. */
export const WINDOW_LIT: Prop = prop(z => {
  const put = pieces(z, 'Window'), on = (s: 1 | -1): Surface => all(...[.2, .34, .48].map((x, i) => face(disc(x * s, .33 - .02 * i, .065, 5, .13, 90), .44))); // (its fingers, over the sill)
  stones(z, 'Window', PANE_IN, PANE_OUT, .2); put('bars', 'castle-trim', plate(SILL, 0, .42, { less: .05, worn: true }), plate([[-.04, 3], [.1, 3], [.08, 2.66], [.02, 2.76], [-.02, 2.6]], .06, .15, { worn: true }));
  put('glass', 'ghost', face(PANE, .02), face(disc(-.17, 1.28, .12, 6, .15), .07), face(disc(.2, 1.3, .15, 6, .19), .07), face([[-.24, .98], [0, .9], [.28, .98], [.02, 1]], .07));
  put('shadow', 'night', face([[-.5, .3], [.52, .3], [.46, .6], [.24, .78], [.44, 1.02], [.48, 1.36], [.34, 1.62], [.44, 2.1], [.32, 2.52], [.14, 2.2], [.1, 1.72],
    [-.06, 1.72], [-.1, 2.1], [-.24, 2.36], [-.54, 2.3], [-.4, 2.1], [-.3, 1.64], [-.44, 1.36], [-.42, 1.02], [-.2, .78], [-.46, .6]], .045),
    face(disc(-.13, 1.26, .05, 4, .08), .09), face(disc(.16, 1.28, .06, 4, .1), .09), both(on));
});
/** The same dark window with its shutters: one still does its work, the other hangs by a hinge and knocks in the wind. 3.9 wide, 3.5 high, .5 deep. */
export const SHUTTERS: Prop = prop(z => {
  const leaf: Outline = [[0, .3], [.84, .3], [.84, 2.9], [.4, 2.7], [0, 2.1]], fish: Outline = [[.12, 1.5], [.4, 1.26], [.6, 1.42], [.74, 1.24], [.72, 1.76], [.6, 1.58], [.4, 1.74]], bar = (y: number): Outline => [[.02, y], [.82, y], [.82, y + .07], [.02, y + .07]];
  darkWindow(z);
  for (const [m, back] of [[{ size: [-1, 1, 1], at: [-.98, 0, .06] }, false], [{ turn: [0, 0, -23], at: [.2, .12, .36] }, true]] as const) { // (the second hangs clear of the wall, and has a back)
    const put = pieces(z, 'Shutter', m); put('', 'door-orange', plate(leaf, 0, .1, { less: .03, worn: true, back })); put('dark', 'night', ...[fish, bar(.8), bar(2.1)].map(one => face(one, .13)));
  }
});

// ---- the castle's walls and roofs ----------------------------------------------------------------------------------------------------------------------------

/** A round tower's roof, which is a witch's hat with its band and its buckle: 6 across, 9 high, bent over at the tip, a torn pennant standing on the bend (to 10.3). Its eave lies on y 0, for a tower 2 to 2.7 in radius: its lining dips .2 into the top of that. */
export const TURRET_ROOF: Prop = prop(z => {
  const put = pieces(z, 'Hat'), n = 10, brim = round(n, a => 2.95 + .16 * cos(a * 3), a => .14 * sin(a * 2 + 1)), buckle: Outline = [[-.6, 0], [.56, .04], [.52, .94], [-.56, .9]];
  put('', 'castle-roof', skin([brim, round(n, 2.42, .55), round(n, 2.06, 1.3)]),
    limb([[0, 1.3, 0], [0, 2.7, 0], [.08, 4.5, 0], [.5, 6.3, .05], [1.4, 7.9, .1], [2.5, 8.5, .1], [3.4, 7.5, 0]], [2.06, 1.62, 1.14, .76, .5, .32, 0], n, { dome: 0, seed: [0, 0, 1] }));
  put('lining', 'castle-dark', skin([brim, round(n, 2.64, -.14), [[0, -.2, 0]]])); // (it dips into the tower's top, so that no sky shows between the two)
  put('band', 'door-orange', skin([round(n, 2.5, .55), round(n, 2.13, 1.3)]));
  put('buckle', 'mustard', moved(all(face(buckle, .12, { holes: [[[-.36, .22], [.32, .24], [.3, .72], [-.32, .7]]] }), skin([laidOut(buckle, 0), laidOut(buckle, .12)])), { turn: [-26, 0, 0], at: [0, .46, 2.42] }));
  put('pole', 'iron', limb([[1.8, 8.3, .1], [1.86, 9.3, .1], [1.74, 10.3, .1]], [.09, .07, .05], 4, { open: true }));
  const flag: Outline = [[1.76, 10.25], [1.82, 9.4], [1.2, 9.5], [.86, 9.36], [.94, 9.62], [.1, 9.5], [.62, 9.76], [-.2, 9.98], [.8, 10.02], [1.1, 10.2]]; put('pennant', 'door-red', face(flag, .13), face(flag, .09, { back: true }));
});
/** Three metres of battlements, 1 deep and 1.9 high, to stand on a wall: each tooth has horns and a scowl, and one has lost a horn. Laid end to end they run on. They stop a board. */
export const BATTLEMENT: Prop = prop(z => {
  const put = pieces(z, 'Battlement'), old = { less: .06, worn: true, back: true };
  put('', 'castle', plate([[-1.5, 0], [1.5, 0], [1.5, .42], [-1.5, .42]], -.4, .4, { back: true }));
  // (two teeth to a length, and as much room between two lengths as between the two: no horn of one reaches into the next)
  put('tooth', 'castle', plate([[-1.14, .42], [-.26, .42], [-.16, 1.4], [-1.24, 1.36]], -.42, .42, old), plate([[.4, .42], [1.24, .42], [1.28, 1.24], [.84, 1.2], [.66, .96], [.44, 1.02]], -.42, .42, old));
  put('cap', 'castle-trim', plate([[-1.32, 1.22], [-.06, 1.28], [0, 1.88], [-.3, 1.6], [-.7, 1.52], [-1.06, 1.6], [-1.36, 1.94]], -.5, .5, old), plate([[.66, 1.06], [1.34, 1.12], [1.42, 1.8], [1.14, 1.46], [.86, 1.38]], -.5, .5, old));
  const scowls: readonly Outline[] = [[[-1.08, 1.06], [-.8, .88], [-.82, .66], [-1.04, .74]], [[-.6, .88], [-.32, 1.08], [-.36, .76], [-.58, .66]], [[.54, .8], [.72, .88], [.72, .6], [.58, .58]], [[.92, .9], [1.14, .86], [1.1, .6], [.94, .6]]];
  put('eyes', 'night', ...[false, true].flatMap(back => scowls.map(one => face(one, back ? -.44 : .44, { back })))); // (out over the land, and in on whoever walks the wall)
  felt(z, 'Battlement', [3, .42, .8]); felt(z, 'Battlement', [1, 1.2, .8], { at: [-.7, .4, 0] }); felt(z, 'Battlement', [.9, .8, .8], { at: [.86, .4, 0] });
});

/** Five huge crooked teeth in their gum, one of them gold, to be set round a mouth: 4.4 wide, .9 deep, 1.6 high; `upsideDown(JAW_TEETH)` hangs from its upper lip. They stop a board. */
export const JAW_TEETH: Prop = prop(z => {
  ([['bone', [[-1.62, .1, 0], [-1.66, .7, .05], [-1.44, 1.24, .02]], [.36, .33, .15], .9], ['bone', [[-.84, .1, .04], [-.88, .66, 0], [-.86, .98, 0]], [.36, .42, .33], .3], ['bone', [[-.02, .1, 0], [.05, .84, .08], [-.12, 1.44, 0]], [.4, .37, .14], 1.2],
    ['mustard', [[.84, .1, .05], [.9, .66, 0], [.84, 1.04, 0]], [.36, .4, .3], .3], ['bone', [[1.6, .1, 0], [1.68, .66, .04], [1.94, 1.2, 0]], [.36, .31, .12], 1]] as const)
    .forEach(([paint, line, thick, blunt], i) => z.put(`Tooth ${i % 2 ? 'b' : 'a'}`, paint, limb(line, thick, 5, { flat: .84, dome: blunt, open: true, seed: [0, 0, 1], turn: 18 })));
  z.put('Gum', 'rose', skin(([[-2.2, .12, .2], [-1.62, .4, .4], [-1.24, .26, .34], [-.86, .42, .44], [-.42, .26, .36], [.02, .42, .46], [.46, .26, .36], [.88, .42, .44], [1.24, .26, .34], [1.64, .4, .4], [2.2, .12, .2]] as const)
    .map(([x, y, q]): V[] => [[x, 0, q], [x, y, q * .7], [x, y, -q * .7], [x, 0, -q]]), { sheet: [0, 1, 0] }));
  felt(z, 'Teeth', [4.2, 1.1, .7]);
});

// ---- who used to live there ----------------------------------------------------------------------------------------------------------------------------------

/** A helmet standing on y 0, and somebody still at home in it. (`ruffled`: how far its plume is turned to the side) */
function helmet(z: Maker, m: Move, ruffled = 0): void {
  const put = pieces(z, 'Helmet', m), row = (y: number): V[] => [-.3, -.12, .12, .3].map(x => [x, y, .43 - x * x * .5]);
  put('', 'chrome', wheel([[.3, 0], [.4, .2], [.43, .5], [.33, .8], [0, .94]], 8, 22.5));
  put('dark', 'night', skin([row(.24), row(.62)], { sheet: [0, 0, 1] }), ...[-.1, .18].map(x => face(disc(x, .46, .045, 4), .49))); put('eyes', 'ghost', face(disc(-.13, .45, .1), .47), face(disc(.15, .45, .12), .47));
  // (its visor is up, and stands out like a beak)
  const under: readonly V[] = [[-.44, .5, -.02], [-.3, .62, .36], [0, .72, .78], [.3, .62, .36], [.44, .5, -.02]], over: readonly V[] = [[-.44, .72, -.02], [-.28, .84, .26], [0, .94, .5], [.28, .84, .26], [.44, .72, -.02]];
  put('visor', 'chrome', skin([under, over], { sheet: [0, .6, .5] }), pane(under, [0, -1, 0]), pane(over, [0, 1, 0]));
  put('plume', 'door-red', moved(limb([[0, .86, -.1], [-.04, 1.24, -.22], [.16, 1.42, -.42], [.42, 1.2, -.62], [.46, .86, -.7]], [.05, .13, .19, .14, 0], 4, { flat: .5, dome: 0, seed: [1, 0, 0] }), { turn: [0, ruffled, 0] }));
}
/** The rest of the suit in its parts: its trunk standing on y 0, and a leg from its hip to its toe. */
const cuirass = (): Surface => moved(wheel([[.52, 0], [.36, .42], [.62, .86], [.6, 1.14], [.24, 1.4]], 8, 22.5), { size: [1, 1, .84] }), shoulders = (y: number): Surface => both(s => egg([s * .66, y, 0], [.28, .24, .3], 5, [0, 0, -s * 20]));
const leg = (hip: V, knee: V, foot: V, toe: V): Surface => all(limb([knee, hip], [.15, .24], 5, { open: true }), egg(add(knee, [0, 0, .06]), [.19, .2, .19]),
  limb([knee, add(mid([knee, foot]), [0, .1, -.06]), foot], [.15, .19, .13], 5, { dome: 0 }), limb([foot, add(mid([foot, toe]), [0, .05, 0]), toe], [.13, .15, 0], 4, { flat: .7 }));
/** A suit of armour that is on guard and wishes it were not: its knees knock, and it holds on to its pike with both hands. 1.9 wide, 1.4 deep, 3.4 high (the plume 3.9, the pike 4.8). It stops a board. */
export const ARMOUR: Prop = prop(z => {
  const size = .93, put = pieces(z, 'Armour', { size });
  put('leg a', 'chrome', leg([-.26, 1.6, 0], [-.18, .98, .16], [-.56, .16, -.06], [-.3, .05, .5]), shoulders(2.56)); put('leg b', 'chrome', leg([.26, 1.6, 0], [.2, 1.02, .14], [.58, .16, -.08], [.28, .05, .46]));
  put('', 'chrome', moved(cuirass(), { at: [0, 1.46, 0] })); helmet(z, { size, turn: [6, 14, -5], at: [0, 2.72 * size, .06] });
  put('pike', 'timber', limb([[-.86, 0, .8], [-.62, 2.1, .74], [-.62, 3.5, .7], [-.36, 4.24, .66]], .06, 4, { open: true })); put('arm a', 'iron', limb([[-.6, 2.5, 0], [-.98, 2.06, .2], [-.72, 1.94, .66]], [.14, .14, .15], 5, { open: true }));
  const blade: Outline = [[-.07, -.2], [.07, -.2], [.1, .06], [.44, -.06], [.12, .26], [.1, .4], [0, 1], [-.1, .4], [-.14, .22], [-.44, .46], [-.52, .1], [-.4, -.2], [-.1, .02]];
  put('arm b', 'iron', limb([[.62, 2.5, 0], [.66, 1.98, .42], [-.46, 2.26, .74]], [.14, .14, .15], 5, { open: true }), moved(all(face(blade, .04), face(blade, -.04, { back: true })), { turn: [0, 0, -20], at: [-.38, 4.2, .66] }));
  felt(z, 'Armour', [1.4, 3.2, 1]);
});
/** The same suit after the bang: it has sat down, holds its own head in its lap, and looks out of it; one of its legs still stands guard beside it. 2.9 wide, 2.5 deep, 1.6 high. It stops a board. */
export const ARMOUR_FALLEN: Prop = prop(z => {
  const size = .93, put = pieces(z, 'Armour', { size }), sat: Move = { turn: [17, 12, 6], at: [.34, .08, -.74] }, limbs = { open: true };
  // (what stands apart from the rest is one piece with its trunk)
  put('', 'chrome', moved(all(cuirass(), shoulders(1.1)), sat), leg([-1.44, 1.6, -.3], [-1.38, .96, -.12], [-1.5, .16, -.3], [-1.3, .05, .3])); put('leg', 'chrome', leg([.6, .32, -.2], [1.04, .44, .6], [1.28, .2, 1.36], [1.32, .66, 1.58]));
  z.put('Helmet dark', 'night', moved(moved(moved(pane(round(8, .24, 1.41, 22.5), [0, 1, 0]), { size: [1, 1, .84] }), sat), { size }));
  helmet(z, { size, turn: [-10, -14, 30], at: [.42, .12, .5] }, 165);
  put('arms', 'iron', limb([[-.3, 1.14, -.62], [-.5, .66, -.1], [-.14, .5, .5]], [.15, .15, .17], 5, limbs), limb([[1.0, 1.26, -.66], [1.24, .74, -.2], [.74, .46, .42]], [.15, .15, .17], 5, limbs));
  felt(z, 'Armour', [1.5, 1.3, 2.1], { at: [.4, 0, 0] }); felt(z, 'Armour', [.4, .55, .6], { at: [1.14, 0, 1.2] }); felt(z, 'Armour', [.4, 1.5, .6], { at: [-1.32, 0, -.1] });
});

/** A bar of iron from the ground up, its head a spike: a line of [across, up] from `x`. */
const spike = (x: number, line: Outline, z = 0, thick: readonly number[] = [.045, .045, .11, 0]): Surface => limb(laidOut(line, z).map(p => add(p, [x, 0, 0])), thick, 4, { dome: 0, open: true }), bar = (r: number, ...line: readonly V[]): Surface => limb(line, r, 4, { dome: 0 });

// ---- the grounds ---------------------------------------------------------------------------------------------------------------------------------------------

/** Four metres of spiked iron fence, 2.6 high, no bar of it upright any more, one bent over and one gone; its post stands at its west end, so lengths of it run on. It stops a board, and its spikes let nobody grind. */
export const FENCE: Prop = prop(z => {
  const put = pieces(z, 'Fence'), thick = [.065, .06, .05, .17, 0];
  // (one bar that leans a little: turned about and larger or smaller, no two of them stand alike)
  z.again([[-1.42, 0, 0], [-.8, 0, 0, 10, 1.05], [-.24, 0, 0, 200, .93], [1.58, 0, 0, 350, .98]], own => own.put('Fence spike', 'iron', spike(0, [[-.05, 0], [.02, 1.1], [.04, 1.94], [.05, 2.08], [.07, 2.5]], 0, thick)));
  put('', 'iron', spike(.36, [[0, 0], [.05, 1.24], [.2, 1.78], [.34, 1.84], [.74, 1.62]], .02, thick), limb([[.98, 0, 0], [1.02, .5, 0]], [.065, .04], 4, { open: true }),
    limb([[-2, 0, 0], [-1.96, 1.2, .02], [-2.02, 2.24, 0]], [.15, .11, .11], 5, { open: true, dome: 0 }), egg([-2.02, 2.4, 0], [.22, .24, .22]),
    bar(.065, [-2, .42, 0], [.3, .34, 0], [2, .42, 0]), bar(.065, [-2, 1.7, 0], [-.6, 1.62, 0], [.8, 1.5, 0], [2, 1.7, 0]));
  felt(z, 'Fence', [4, 2.1, .2]);
});
/** A gatepost with a leaping fish on it, of which only the bones are left: 1.5 square, 3.3 high, the fish 3 across and up to 4.9. It stops a board. */
export const GATEPOST: Prop = prop(z => {
  const put = pieces(z, 'Gatepost'), old = { worn: true, back: true };
  put('', 'castle', cut(hewn([.46, .56], [2.76, .5]))); put('trim', 'castle-trim', hewn([0, .76], [.36, .74], [.52, .58]), hewn([2.7, .56], [2.84, .74], [3.02, .74], [3.26, .3]));
  put('fish', 'bone', limb([[-1, 4.16, 0], [-.6, 3.62, 0], [0, 3.44, 0], [.5, 3.64, 0]], [.06, .09, .13, .12], 5, { dome: 0 }), plate([[.46, 3.42], [.98, 3.4], [1.36, 3.58], [1, 3.76], [1.48, 4.1], [1.12, 4.44], [.66, 4.46], [.36, 4.02]], -.24, .24, { ...old, less: .06 }),
    plate([[-.92, 4], [-1.5, 4.08], [-1.28, 4.34], [-1.36, 4.86], [-.92, 4.4]], -.06, .06, old)); // (its tail)
  // (its ribs: one up, and one down to either side)
  z.again([[-.56, 3.62, 0, 180, .68], [-.24, 3.5, 0, 180, .88], [.1, 3.46, 0]], own =>
    own.put('Gatepost rib', 'bone', all(skin([[[-.07, 0, 0], [.07, 0, .05], [.07, 0, -.05]], [[-.16, .6, 0]]]), both(s => limb([[0, 0, 0], [-.02, -.24, s * .3], [-.1, -.48, s * .22]], [.07, .06, 0], 3, { dome: 0 })))));
  put('eye', 'night', ...[false, true].map(back => face(disc(.86, 4.12, .14), back ? -.26 : .26, { back })));
  felt(z, 'Gatepost', [1.4, 3.2, 1.4]);
});
/** A torn cobweb of old rope, 3.4 across and 3.1 high, its foot on y 0: a flat sheet that looks south. In a corner of two walls turn it to look out of the corner: its ends reach into both. Nothing of it is felt. */
export const WEB: Prop = prop(z => {
  const hub: V = [.14, 1.7, .24], ends: readonly V[] = [[-1.7, 3.1, 0], [0, 2.5, .1], [1.7, 3, 0], [1.7, 1.8, 0], [1.7, .5, 0], [.3, .66, .1], [-1.7, .1, 0], [-1.7, 1.5, 0]], on = (i: number, t: number): V => mix(hub, ends[i % 8], t);
  const rope = (...at: readonly V[]): Surface => limb(at, .04, 3, { dome: 0 }), slack = (a: V, b: V, by: number): Surface => rope(a, mix(mid([a, b]), hub, by), b);
  z.put('Web', 'bone', all(slack(ends[0], ends[1], .1), slack(ends[1], ends[2], .1), slack(ends[5], ends[6], .1), ...count(8, i => i === 4 ? rope(hub, on(4, .6), [1, .5, .1]) : rope(hub, ends[i])), // (one of its spokes has snapped)
    ...count(8, i => rope(on(i, .32), on(i + 1, .32))), ...[0, 1, 2, 5, 6, 7].map(i => slack(on(i, .66), on(i + 1, .66), .16)), rope(ends[4], [1.4, .36, .1], [1.3, .02, .1]), rope(on(3, .7), [1.1, 1.2, .1])));
});

// ---- the halls -----------------------------------------------------------------------------------------------------------------------------------------------

/** A ship's wheel hung up as a chandelier. One of its stays has snapped, so it hangs askew; its candles burnt down long ago and their wax hangs from its rim: 5.2 across, on a chain that hangs from y 0, the wheel 3.5 under it, the longest icicle 4.6.
 * It is made to swing about its hook at y 0, so it is in plain metres already; what is felt of it is a plate as wide as its rim. */
export const CHANDELIER: Prop = own => {
  // (it hangs so much askew; a place on it by its bearing, or by which of its eight spokes)
  const z = maker(own, 1), put = pieces(z, 'Chandelier'), low = -3.5, dip = (x: number, q: number): number => .1 * x + .05 * q;
  const on = (deg: number, r: number, y = 0): V => { const x = cos(deg * RAD) * r, q = sin(deg * RAD) * r; return [x, low + y + dip(x, q), q]; }, at = (i: number, r: number, y = 0): V => on(i * 45 + 12, r, y);
  const to = (step: number, s: Surface): Surface => ({ ...s, positions: s.positions.map(v => Math.round(Math.round(v / step) * step * 100) / 100) }), rough = (s: Surface): Surface => to(.1, s); // (hewn: to the next ten centimetres)
  const stubs = [[0, .86, .06], [1, .5, -.04], [3, .7, .1], [4, 1, -.08], [5, .4, 0], [7, .6, .06]] as const, wax = (i: number, y: number, lean: number): V => add(at(i, 1.8, y), [lean, 0, 0]); // (where, how high, how it leans; two have fallen out)
  put('', 'timber', rough(skin([[2, .16], [2, -.16], [1.6, -.16], [1.6, .16]].map(([r, y]) => count(12, i => on(i * 30, r, y))), { loop: true })));
  put('spokes', 'timber-dark', rough(all(...count(4, i => limb([at(i, 2.62), at(i, 2.36), at(i, 2.06), at(i + 4, 2.06), at(i + 4, 2.36), at(i + 4, 2.62)], [0, .15, .09, .09, .15, 0], 4, { turn: 45, dome: 0 })), moved(wheel([[0, -.36], [.44, -.12], [.44, .12], [0, .3]], 6), { at: [0, low, 0] }))));
  put('wax', 'bone', to(.05, all(...stubs.map(([i, h, lean]) => limb([at(i, 1.8, .1), wax(i, h, lean)], [.28, .2], 5, { open: true, dome: -.4 })),
    ...([[20, .5], [38, .3], [70, .42], [139, .66], [154, .34], [196, .74], [214, .4], [240, .3], [318, .5], [335, .28]] as const).map(([deg, long]) => limb([on(deg, 1.96, -.1), on(deg, 1.9, -.16 - long)], [.13, 0], 3, { open: true, dome: 0 })))));
  // (the wicks, the stays, one of them loose, and three links of chain, each across the last)
  put('iron', 'iron', ...stubs.map(([i, h, lean]) => limb([wax(i, h - .1, lean), wax(i, h + .22, lean + .08)], [.055, 0], 3, { dome: 0, open: true })),
    ...[2, 4.2, 6].map(i => limb([at(i, 1.8, .1), [0, -2.46, 0]], .045, 3, { dome: 0 })), limb([[0, -2.46, 0], [.3, -2.9, .1], [.36, -3.3, .1]], .045, 3, { dome: 0 }),
    ...count(3, i => hoop(([[-.2, -.24], [-.2, .24], [0, .46], [.2, .24], [.2, -.24], [0, -.46]] as const).map(([u, v]): V => i % 2 ? [u, v - .46 - .78 * i, 0] : [0, v - .46 - .78 * i, u]), .06, 3)));
  felt(z, 'Chandelier', [3.8, .4, 3.8], { turn: [-2.9, 0, 5.7], at: [0, low - .2, 0] });
};

const CROOKED: Move = { turn: [0, 0, -6], at: [-.1, .12, 0] };
/** The founder, in his ruff, hung crooked: 2.3 wide, 3.4 high, .2 deep, its foot on y 0. It hangs on a wall. He has one eye, and it is empty: `founder` hangs him up and gives it its pupil. */
const PORTRAIT: Prop = prop(z => {
  const m = CROOKED, put = pieces(z, 'Portrait', m), frame = (x: number, low: number, high: number): Outline => [[-x, low], [x, low], [x, high], [-x, high], [-x, low]];
  stones(z, 'Portrait', frame(.7, .3, 2.5), frame(1, 0, 2.8), .14, 'mustard', m); put('a', 'mustard', plate([[-.4, 2.74], [.4, 2.74], [.46, 3], [.24, 3.2], [0, 3.26], [-.24, 3.2], [-.46, 3]], 0, .2, { less: .06, worn: true }));
  put('canvas', 'navy', face(frame(.75, .25, 2.55).slice(1), .02)); put('coat', 'door-red', face([[-.72, .28], [.72, .28], [.64, .7], [.3, .96], [-.3, .96], [-.62, .68]], .06));
  put('white', 'door-white', face(count(16, i => { const a = i * 22.5 * RAD, r = i % 2 ? .74 : 1; return [.02 + cos(a) * .68 * r, 1 + sin(a) * .34 * r]; }), .1)); put('eye', 'ghost', face(disc(-.1, 1.92, .34, 9), .18)); // (his ruff; and his eye is a hole somebody looks through)
  put('fin', 'door-orange', face([[.36, 1.3], [.68, 1.62], [.48, 1.78], [.6, 2.16], [.3, 2.1], [.16, 2.42], [-.08, 2.1]], .12));
  put('fish', 'door-teal', face([[-.12, 1], [.32, 1.04], [.5, 1.42], [.42, 1.9], [.14, 2.2], [-.22, 2.18], [-.46, 1.92], [-.7, 1.64], [-.54, 1.5], [-.66, 1.32], [-.42, 1.08]], .14), face([[-.48, 2.02], [.27, 2.08], [.22, 2.28], [-.06, 2.36], [-.36, 2.28]], .25)); // (his lid is low: he looks down on whoever comes by)
  put('dark', 'night', face([[-.62, 1.52], [-.36, 1.54], [-.08, 1.44], [.06, 1.5], [.02, 1.62], [.14, 1.58], [.12, 1.42], [-.06, 1.34], [-.36, 1.44]], .18), face([[.24, 1.3], [.36, 1.46], [.36, 1.7], [.28, 1.46]], .18));
});

/** THE FOUNDER ON A WALL, who looks after whoever comes by. Only his pupil is a thing of its own (seven corners, one more draw for each of him), all the rest of him is the prop. */
export const founder = (props: Props, z: Zone, name: string, [x, y, q, faces = 180, size = 1]: Stand): void => {
  const to = (s: Surface): Surface => moved(moved(s, CROOKED), { size, turn: [0, 180 - faces, 0], at: [x, y, q] }), eye = to(solid([[-.1, 1.88, .2]], [])).positions as unknown as V; props.stand(PORTRAIT, [x, y, q, faces, size]);
  z.wreck(name, { does: 'watches', pivot: eye, looks: [sin(faces * RAD), 0, -cos(faces * RAD)], slide: [.17 * size, .13 * size] }, w => w.put('Pupil', 'night', to(face(disc(-.1, 1.88, .145, 7), .215)), FLAT));
};

// ---- flats of the dark ride ----------------------------------------------------------------------------------------------------------------------------------

/** A flat: an outline cut out of boards and painted on its front, bare behind, with a strut to hold it up. What is painted on it, coat by coat, lies a little proud. */
function flat(z: Maker, name: string, paint: string, outline: Outline, ...coats: readonly (readonly [paint: string, ...shapes: readonly Outline[]])[]): void {
  z.put(name, paint, face(outline, .08)); coats.forEach(([own, ...shapes], i) => z.put(`${name} ${i + 1}`, own, all(...shapes.map(one => face(one, .12 + .04 * i)))));
  z.put(`${name} boards`, 'timber-pale', all(moved(plate(outline.map(([x, y]) => [-x, y]), -.06, .06, { worn: true }), { turn: [0, 180, 0] }), limb([[.1, 2.3, -.08], [.16, .06, -1.3]], .1, 4, { turn: 45, open: true })));
  const low = outline.flatMap(([x, y]) => y < 1.3 ? [x] : []), [from, to] = [min(...low), max(...low)]; felt(z, name, [(to - from) * .9, 3, .3], { at: [(from + to) / 2, 0, 0] }); // (as wide as it is where a rider meets it)
}
/** The ghost of a captain, saying boo: 3.4 wide, 3.6 high, 1.6 deep with its strut. It stops a board. */
export const FLAT_GHOST: Prop = prop(z => flat(z, 'Ghost', 'door-white', [[-.9, 0], [-.6, .34], [-.28, 0], [.06, .36], [.42, 0], [.72, .32], [1.02, 0], [.9, 1.5], [1.5, 1.84], [1.72, 2.3], [1.38, 2.46], [.78, 2.2], [.74, 2.8], [.98, 3], [.84, 3.34], [.1, 3.56], [-.66, 3.3],
  [-.8, 2.96], [-.68, 2.78], [-.76, 2.2], [-1.3, 2.6], [-1.68, 2.5], [-1.56, 2.06], [-.92, 1.5]],
['navy', [[.98, 3], [.84, 3.34], [.1, 3.56], [-.66, 3.3], [-.8, 2.96], [.1, 3.04]]], ['night', [[-.7, 2.98], [.1, 3.08], [.86, 3.02], [.9, 2.84], [.1, 2.74], [-.78, 2.8]], disc(-.28, 2.36, .16, 6, .22), disc(.24, 2.4, .2, 6, .28), disc(0, 1.76, .3, 7, .32)],
['door-pink', [[-.16, 1.62], [.18, 1.62], [.24, 1.24], [.06, 1.1], [-.12, 1.26]]], ['mustard', disc(.12, 3.26, .13)]));
