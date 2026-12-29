import { curve, flow, thinned, type Curve, type Point } from '../../../parkKit/curves';
import type { PutOptions, Stand, Zone } from '../../../parkKit/plan';
import { ball, beam, block, cutout, disc, moved, movedLine, ring, type Move } from '../../../parkKit/shapes';
import { surface, tube, turned, type Surface } from '../../../parkKit/surfaces';
import { FELT, HOME, SEEN, type Prop } from './props';

// WHAT THE PARK BUILT, and what still stands about on the pier: lamps, railings, benches, booths, stalls, huts, and the things people had their picture taken with.
//
// It is all of 1958 and of the sea: sea-green and white, round at its corners, a wave, a fish, a star or a shell wherever one could be had. None of it is quite upright
// any more, and most of it has lost something. A part that comes again within a prop (a globe, a scale, a stripe) is told once with its places (`again`): that costs the
// level a tenth of telling it twice. Sizes are width, depth and height. What is said to stop a rider has an upright front higher than a board climbs.

type XY = readonly [number, number];
/** Where a part comes again: metres east, up and south of where it is modelled, degrees about the upright (south goes east), times its size. */
type Again = readonly [number, number, number, number?, number?];
type Put = (name: string, paint: string, s: Surface | readonly Surface[], at?: Move, options?: PutOptions) => void;
const RAD = Math.PI / 180, many = <T>(n: number, make: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => make(i));

/** How a prop's parts are put down: each is moved to its place on the prop, then the whole of it leans the way it leans. */
const parts = (z: Zone, prop: string, lean?: Move): Put => (name, paint, s, at, options = SEEN) => {
  for (const one of Array.isArray(s) ? s : [s]) { const own = at ? moved(one, at) : one; z.put(prop + name, paint, lean ? moved(own, lean) : own, options); }
};
/** `make` puts a part down where it is modelled, and it stands at these places instead. On a prop that leans they are told as if it stood upright: there a part can only
 * be shifted, not turned. */
const again = (z: Zone, places: readonly Again[], make: (z: Zone) => void, lean?: Move): void => {
  const shifts = lean ? movedLine({ points: places.map(([x, y, q]): Point => [x, y, q]), closed: false }, { turn: lean.turn }).points : places;
  z.repeat(places.map(([, , , turn = 0, size = 1], i): Stand => [shifts[i][0], shifts[i][1], shifts[i][2], 180 - turn, size]), make, HOME);
};

// ---- lines and outlines

const line = (...points: Point[]): Curve => curve(points);
/** Part of an oval (0 degrees is to the right, 90 up). */
const arc = (x: number, y: number, rx: number, ry: number, from: number, to: number, n: number): XY[] =>
  many(n + 1, i => { const a = (from + (to - from) * i / n) * RAD; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry] as const; });
const star = (r: number, inner: number, points = 5): XY[] => many(points * 2, i => { const a = (90 + i * 180 / points) * RAD, q = i % 2 ? inner : r; return [Math.cos(a) * q, Math.sin(a) * q] as const; });
/** A fish as one draws it with one line, a metre long, its open mouth to the left. */
const FISH: readonly XY[] = [...arc(-.1, 0, .4, .29, 24, 168, 4), [-.36, .01], ...arc(-.1, 0, .4, .29, 194, 336, 4), [.5, -.27], [.42, 0], [.5, .27]];
/** A level ring of corners round a place. */
const oval = ([x, y, z]: Point, rx: number, rz: number, n = 8, turn = 0): Point[] => many(n, i => { const a = (i + turn) / n * 2 * Math.PI; return [x + Math.cos(a) * rx, y, z + Math.sin(a) * rz]; });

// ---- shapes

/** Something turned on a wheel: [radius, height] from its foot to its top. */
const round = (outline: readonly XY[], sides: number): Surface => turned(0, 0, outline, { sides });
/** A flat cut out of a sheet, in one paint, or its front in one, its edge in another and its back in a third (as its edge, unless it says; null for one that nobody sees). */
const flat = (put: Put, name: string, paint: string | readonly [front: string, edge: string, back?: string | null], outline: readonly XY[], thick: number, at?: Move): void => {
  const c = cutout(outline, thick), [front, edge, back = edge] = typeof paint === 'string' ? [paint, paint] : paint; put(name, front, c.front, at); put(name, edge, welded(c.edge), at); if (back) put(name, back, c.back, at);
};
/** A flat piece inside corners that go round against the clock as one looks at its face; `both`: seen from behind too. */
function sheet(corners: readonly Point[], both = false): Surface {
  const s = surface(), n = corners.length; for (const p of both ? [...corners, ...corners] : corners) { s.positions.push(...p); s.normals.push(0, 0, 0); s.uvs.push(0, 0); }
  for (let k = 1; k + 1 < n; k++) { s.indices.push(0, k, k + 1); if (both) s.indices.push(n, n + k + 1, n + k); }
  return s;
}
/** A surface with one corner at each place, whatever meets there: the level keeps it for half. Only for what has no broad face of its own (the cut edge of a sheet) and for what is only felt: its light goes
 * softly round its corners. */
const welded = (s: Surface): Surface => {
  const out = surface(), at = new Map<string, number>(), ids = many(s.positions.length / 3, i => {
    const p = s.positions.slice(i * 3, i * 3 + 3), key = p.map(v => Math.round(v * 100)).join(), old = at.get(key); if (old !== undefined) return old;
    at.set(key, at.size); out.positions.push(...p); out.normals.push(0, 0, 0); out.uvs.push(0, 0); return at.size - 1;
  });
  out.indices = s.indices.map(i => ids[i]); return out;
};
/** What a rider runs into. */
const felt = (z: Zone, prop: string, made: string, ...of: readonly Surface[]): void => z.put(`${prop}, felt`, made, of.map(welded), FELT);
const OPEN = (): boolean => true;
/** A soft skin over rings of corners, all listed the same way round. It faces out of itself, and its two ends are closed. With `only` it is no more than those of its panels
 * (the ring they start from, the corner they start from), and its ends are open: the rest of it is painted apart, or lies where nobody looks. */
function skin(rings: readonly (readonly Point[])[], only?: (ring: number, corner: number) => boolean): Surface {
  const s = surface(), n = rings[0].length, all = rings.flat(), mid = [0, 1, 2].map(k => all.reduce((v, p) => v + p[k], 0) / all.length), faces: number[][] = []; let inside = 0;
  const put = (p: Point): number => { s.positions.push(...p); s.normals.push(0, 0, 0); s.uvs.push(0, 0); return s.positions.length / 3 - 1; }, at = (i: number): number[] => [0, 1, 2].map(k => s.positions[i * 3 + k] - mid[k]);
  const face = (seen: boolean, ...f: [number, number, number]): void => {
    const [a, b, c] = f.map(at); if ([[a, b], [b, c], [c, a]].some(([p, q]) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) < .005)) return; // (a ring that comes to a point)
    inside += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]); if (seen) faces.push(f);
  };
  all.forEach(put);
  for (let j = 0; j + 1 < rings.length; j++) for (let k = 0; k < n; k++) { const a = j * n + k, b = j * n + (k + 1) % n, seen = !only || only(j, k); face(seen, a, b, b + n); face(seen, a, b + n, a + n); }
  if (!only) for (const end of [[...rings[0]].reverse(), rings[rings.length - 1]]) { const f = end.map(put); for (let k = 1; k + 1 < n; k++) face(true, f[0], f[k], f[k + 1]); }
  s.indices = faces.flatMap(([a, b, c]) => inside > 0 ? [a, b, c] : [a, c, b]);
  return s;
}
/** A wafer rolled into a cone, from [radius, height] up to [radius, height]: a plain cone, and every second diamond of it a little proud, in a paint of its own, so that the
 * ink draws the wafer's lines. */
function wafer(put: Put, name: string, [r0, y0]: XY, [r1, y1]: XY, sides: number, rows: number): void {
  const at = (j: number, i: number): Point => { const t = j / rows, a = (i + (j % 2) / 2) / sides * 2 * Math.PI, r = r0 + (r1 - r0) * t + .035; return [Math.cos(a) * r, y0 + (y1 - y0) * t, Math.sin(a) * r]; };
  put(name, 'loose-dark', skin([oval([0, y0, 0], r0, r0, sides * 2), oval([0, y1, 0], r1, r1, sides * 2)], OPEN));
  put(name, 'mustard', many(Math.floor(rows / 2), h => many(sides, i => { const j = h * 2 + 1; return sheet([at(j - 1, i + 1), at(j, i), at(j + 1, i + 1), at(j, i + 1)]); })).flat());
}

// ---- the lamps

/** A wing: for each place along it its upper edge and its lower, there a feather's end and the gap beside it by turns. It is a sheet, seen from both sides; it stands on edge, so that it is broad and in the
 * light from the front, and is swept, so that there is something of it from the side. */
type Wing = readonly (readonly [upper: Point, lower: Point])[];
function plumage(wing: Wing): Surface {
  const s = surface(), n = wing.length * 2; for (const p of [...wing.flat(), ...wing.flat()]) { s.positions.push(...p); s.normals.push(0, 0, 0); s.uvs.push(0, 0); }
  for (let a = 0; a + 2 < n; a += 2) s.indices.push(a, a + 1, a + 3, a, a + 3, a + 2, a + n, a + n + 3, a + n + 1, a + n, a + n + 2, a + n + 3);
  return s;
}
/** (the eastern one, spread; the western is the same in a mirror) */
const SPREAD: Wing = [[[.14, 6.92, .1], [.14, 6.44, .2]], [[.64, 7.36, .34], [.72, 6.5, .46]], [[.98, 7.46, .4], [.96, 6.92, .48]], [[1.32, 7.34, .34], [1.36, 6.42, .44]], [[1.6, 7.08, .2], [1.54, 6.68, .28]], [[1.84, 6.72, .04], [1.88, 5.98, .12]], [[2.04, 6.3, -.1], [1.98, 6.16, -.06]]];
const mirrored = (w: Wing): Wing => w.map(([a, b]) => [[-b[0], b[1], b[2]], [-a[0], a[1], a[2]]] as const);
/** What the lamps are: a round foot and a tapered post, and a fat gull that has landed on it, its wings still spread. */
const lamp = (put: Put, wings: readonly Wing[], head: Move, beak: Move): void => {
  put(' foot', 'green-trim', round([[.74, 0], [.66, .28], [.32, 1.05]], 7)); put(' post', 'wheel-green', round([[.29, 1], [.17, 6.4]], 7)); put(' collar', 'mustard', round([[.2, 5.9], [.36, 6.1], [.2, 6.3]], 6));
  put(' gull', 'door-white', [ball([.38, .36, .74], { sides: 7, rings: 4 }), sheet([[-.1, .1, -.5], [-.36, .16, -1.3], [0, .12, -1.42], [.36, .16, -1.3], [.1, .1, -.5]], true)], { turn: [-16, 0, 0], at: [0, 6.66, 0] });
  put(' head', 'door-white', ball([.33, .32, .36], { sides: 7, rings: 4 }), head); put(' beak', 'mustard', round([[.18, 0], [0, .72]], 4), beak); put(' wings', 'door-white', wings.map(plumage));
};
const globe = (put: Put, paint: string, at: Point): void => { put(' globe', paint, ball(.48, { sides: 8, rings: 5 }), { at }); put(' cap', 'green-trim', round([[.53, .17], [.2, .52], [.06, .78]], 7), { at }); };

/** A lamp of the pier (4.9 x 2.9 x 7.5 m): a gull on a post, a globe under each wing tip. Its post stops a rider. */
export const LAMP: Prop = z => {
  lamp(parts(z, 'Lamp'), [SPREAD, mirrored(SPREAD)], { at: [-.04, 7.14, .6] }, { turn: [97, -26, 0], at: [-.14, 7.14, .82] });
  again(z, [[-1.94, 0, 0], [1.94, 0, 0]], z => globe(parts(z, 'Lamp'), 'lamp', [0, 5.6, 0]));
  felt(z, 'Lamp', 'iron', block([.6, 4, .6]));
};
/** The same, dead (3.7 x 2.6 x 7.5 m): its head and one wing hang, the globe under that is gone and the other is out. It leans to the east. Its post stops a rider. */
export const LAMP_DEAD: Prop = z => {
  const put = parts(z, 'Dead lamp', { turn: [2, 0, -5] });
  lamp(put, [[SPREAD[0], [[.62, 7.1, .28], [.52, 6.2, .4]], [[1, 6.8, .34], [.68, 6.48, .42]], [[1.22, 6.24, .32], [.66, 5.66, .42]], [[1.34, 5.62, .26], [.92, 5.84, .34]], [[1.36, 5, .18], [.88, 4.98, .26]], [[1.26, 4.44, .1], [1.2, 4.42, .1]]], mirrored(SPREAD)], { at: [.02, 6.64, .84] }, { turn: [168, 0, 0], at: [.02, 6.5, .92] });
  globe(put, 'bulb-dead', [-1.94, 5.6, 0]); felt(z, 'Dead lamp', 'iron', block([.6, 4, .6]));
};
/** What the fire left of one (3.6 x 1.4 x 6.6 m): a charred post, bent over at its neck, the ribs of two wings, a cap with nothing under it. It stops a rider. */
export const LAMP_BURNT: Prop = z => {
  const put = parts(z, 'Burnt lamp');
  put(' foot', 'char-pale', round([[.74, 0], [.66, .28], [.32, 1.05]], 7));
  put(' post', 'char', tube(line([0, 1, 0], [.06, 3, 0], [-.05, 4.6, .05], [.2, 5.7, .1], [.8, 6.2, .12]), t => .27 - .1 * t, 6));
  put(' wing', 'char-pale', [tube(line([.7, 6.2, .12], [1.3, 6.5, .1], [1.85, 6.25, .05], [2.2, 5.6, 0]), t => .14 - .06 * t, 5), tube(line([.4, 5.9, .1], [-.15, 6.5, .1], [-.7, 6.45, .05]), t => .13 - .07 * t, 4)]);
  put(' cap', 'char', round([[0, -.4], [.55, -.6], [.2, -.24], [.06, .04]], 6), { turn: [8, 0, 14], at: [2.22, 5.64, 0] });
  felt(z, 'Burnt lamp', 'char', block([.6, 4, .6]));
};

// ---- the railing: lengths of four metres, end to end

const railPost = (put: Put, at?: Move): void => { put(' foot', 'green-trim', block([.4, .14, .56], { taper: [.8, .8] }), at); put(' post', 'wheel-green', block([.24, 1.66, .34], { taper: [.7, .5] }), at); };
const PORTHOLE = ring(.61, .1, { sides: 13, round: 3 });
const railing = (n: string, ground: boolean): Prop => z => {
  const put = parts(z, n);
  put(' handrail', 'white', tube(line([-2, 1.68, 0], [2, 1.68, 0]), .095, 6)); put(' foot rail', 'white', tube(line([-1.85, .3, 0], [1.85, .3, 0]), .07, 5, false));
  put(' ring', 'white', PORTHOLE, { turn: [90, 0, 0], at: [0, .98, 0] });
  again(z, [[-1.8, 0, 0], [1.8, 0, 0]], z => railPost(parts(z, n)));
  again(z, [[-1.22, .76, 0], [1.22, .76, 0], [-1.22, 1.2, 0], [1.22, 1.2, 0]], z => z.put(`${n} bar`, 'white', tube(line([-.68, 0, 0], [.68, 0, 0]), .05, 5, false), SEEN));
  if (ground) z.rail(line([-2, 1.77, 0], [2, 1.77, 0]), { bare: true, name: `${n} edge` });
  felt(z, n, 'white', block([4, 1.72, .2]));
};
/** Four metres of the pier's railing (4 x .6 x 1.76 m): two white rails, a porthole between them. Its handrail is ground. It stops whoever comes against it. */
export const RAILING: Prop = railing('Railing', true);
/** The same with no line of its own, for a run of several: a grind ends where its line does, so whoever builds the run lays one bare rail over the whole of it, 1.77 m up. */
export const RAILING_PLAIN: Prop = railing('Plain railing', false);
/** The same after something big went through it (4 x 1.3 x 1.8 m): bent out over the edge (to the north), its ring hanging, half its bars gone. It stops a board and is not ground. */
export const RAILING_BROKEN: Prop = z => {
  const put = parts(z, 'Broken railing');
  put(' handrail', 'white', [tube(line([-2, 1.68, 0], [-1.2, 1.66, -.1], [-.3, 1.44, -.5], [.35, 1.3, -.95]), .095, 5), tube(line([2, 1.68, 0], [1.5, 1.6, -.08], [1.12, 1.2, -.3], [1, .7, -.42]), .095, 5)]);
  put(' foot rail', 'white', tube(line([-1.85, .3, 0], [-.7, .3, -.05], [-.1, .1, -.32]), .07, 4)); put(' bar', 'white', tube(line([-1.85, 1.2, 0], [-1.1, 1.16, -.06], [-.75, .95, -.3]), .05, 4));
  put(' ring', 'white', PORTHOLE, { turn: [90, 24, 16], at: [.3, .69, -.62] });
  railPost(put, { at: [-1.8, 0, 0] }); railPost(put, { turn: [-13, 0, 6], at: [1.8, 0, 0] });
  felt(z, 'Broken railing', 'white', block([3.9, 1.2, .3]));
};
/** The post a run of railing ends on (.6 x .6 x 2.2 m), with a ball; it stands where the last length ends, two metres from its middle. */
export const RAILING_POST: Prop = z => {
  const put = parts(z, 'End post');
  put('', 'wheel-green', round([[.32, 0], [.3, .14], [.18, .24], [.15, 1.62], [.26, 1.8]], 6)); put(' ball', 'mustard', ball(.27, { sides: 7, rings: 4 }), { at: [0, 1.96, 0] });
  felt(z, 'End post', 'iron', block([.4, 1.8, .4]));
};

// ---- to sit on, to look through, to throw things into

/** A breaking wave, and the foam on its crest: one stands behind either end of the bench and curls over whoever sits there. */
const BREAKER: readonly XY[] = [[-.58, 0], [.26, 0], [.22, .4], [.32, .74], [.15, 1], [.14, 1.3], [.3, 1.55], [.56, 1.64], [.72, 1.5], [.8, 1.24], [.92, 1.6], [.8, 1.92], [.48, 2.12], [.06, 2.1], [-.32, 1.82], [-.56, 1.36], [-.66, .8]];
const FOAM: readonly XY[] = [[.76, 1.1], [.98, 1.58], [.86, 1.96], [.5, 2.19], [.04, 2.17], [-.38, 1.88], [-.08, 1.8], [.06, 1.93], [.26, 1.78], [.44, 1.93], [.6, 1.74], [.74, 1.7]];
/** A bench for three (4.2 x 1.5 x 2.2 m) under two breaking waves, one slat of it broken through. Three sit on it side by side, 1.1 m apart, the waves behind their shoulders. The front edge of its seat is
 * ground, .82 m up; from the front it stops a board. */
export const BENCH: Prop = z => {
  const put = parts(z, 'Bench'), slat = (x0: number, x1: number, y: number, q: number, wide: number, at: Move = {}): void =>
    put(y > 1 ? ' back' : ' seat', 'red', block([x1 - x0, .12, wide], { closed: true }), { ...at, at: [(x0 + x1) / 2, y, q] });
  again(z, [[-1.48, 0, 0], [1.44, 0, -1.12, 180, .9]], z => { const put = parts(z, 'Bench'); flat(put, ' wave', 'green-trim', BREAKER, .46, { at: [0, 0, -.36] }); flat(put, ' foam', 'white-trim', FOAM, .56, { at: [0, 0, -.31] }); });
  again(z, [[-1.3, 0, 0], [1.22, 0, 0]], z => parts(z, 'Bench')(' leg', 'green-trim', block([.4, .7, .84], { taper: [.7, .94] }), { at: [0, 0, .1] }));
  slat(-1.8, 1.8, .7, .42, .3); slat(-1.76, 1.7, .69, -.24, .28); slat(-1.74, -.16, .64, .09, .28, { turn: [0, 0, -7] }); slat(.24, 1.76, .64, .09, .28, { turn: [0, -3, 6] });
  slat(-1.4, 1.36, 1.06, -.5, .28, { turn: [76, 0, 0] }); slat(-1.38, 1.34, 1.42, -.56, .28, { turn: [80, 0, 3] });
  z.rail(line([-1.8, .84, .56], [1.8, .84, .56]), { bare: true, name: 'Bench edge' });
  felt(z, 'Bench', 'timber', moved(block([3.6, .82, .92]), { at: [0, 0, .1] }), moved(block([4, 1.8, .5]), { at: [0, 0, -.58] }));
};

/** The coin telescope (1 x 2.7 x 3.2 m) on a post of cast iron: it looks the way the prop looks, a little up, and shows nothing. It stops a rider. */
export const TELESCOPE: Prop = z => {
  const put = parts(z, 'Telescope'), up: Move = { turn: [78, 0, 0], at: [0, 2.5, 0] }, tubes = (name: string, paint: string, outline: readonly XY[]): void => put(name, paint, round(outline, 7), up);
  put(' post', 'iron', round([[.52, 0], [.5, .16], [.17, .5], [.13, 1.5], [.26, 1.72]], 7));
  put(' box', 'red', block([.56, .5, .46], { taper: 1.1, closed: true }), { at: [0, 1.7, 0] }); put(' slot', 'night', sheet([[.16, 1.94, -.275], [-.16, 1.94, -.275], [-.16, 2.04, -.28], [.16, 2.04, -.28]]));
  again(z, [[-.31, 0, 0], [.31, 0, 0]], z => parts(z, 'Telescope')(' fork', 'iron', block([.1, .5, .3], { taper: [1, .7] }), { at: [0, 2.18, 0] }));
  tubes(' eyepiece', 'night', [[0, -1.2], [.22, -1.2], [.11, -1], [.11, -.7]]); tubes(' tube', 'white-trim', [[.15, -.75], [.18, -.1]]); tubes(' barrel', 'wheel-green', [[0, -.14], [.25, -.14], [.27, .92]]);
  tubes(' hood', 'mustard', [[.32, .84], [.34, 1.14], [.45, 1.24], [.45, 1.42], [.35, 1.42], [.31, 1.16]]); tubes(' glass', 'glass', [[.33, 1.18], [0, 1.24]]);
  felt(z, 'Telescope', 'iron', block([.6, 2.2, .6]));
};

/** A litter bin (2.6 x 2 x 2.7 m): a cross-eyed fish that stands on its tail, its fins on its hips, and gapes at whoever comes by. It stops a rider. */
export const BIN: Prop = z => {
  const put = parts(z, 'Fish bin'), belly = (j: number, k: number): boolean => j < 4 && k < 3, mouth: Move = { turn: [66, 0, 0], at: [0, 1.5, .52] };
  const body = [[.4, .2, .17, 0], [.72, .35, .32, .02], [1.12, .61, .56, .03], [1.55, .73, .63, .01], [1.95, .57, .52, -.06], [2.24, .2, .2, -.14]].map(([y, rx, rz, q]) => oval([0, y, q], rx, rz, 8, .5));
  put('', 'wheel-green', [skin(body, (j, k) => !belly(j, k)), turned(0, -.14, [[.21, 2.23], [0, 2.3]], { sides: 7 })]); put('', 'white-trim', skin(body, (j, k) => belly(j, k) && (j < 2 || k !== 1))); // (it is open behind the mouth)
  put(' lips', 'red', round([[.42, -.28], [.64, .06], [.5, .24], [.37, .08]], 9), mouth); put(' gullet', 'night', round([[.39, .12], [.33, .09], [0, .09]], 9), mouth);
  again(z, [[-.36, 0, 0, 22], [.36, 0, 0, -22]], z => { const put = parts(z, 'Fish bin'); put(' eye', 'door-white', ball(.27, { sides: 7, rings: 4 }), { at: [0, 2.14, .2] }); put(' pupil', 'night', ball(.13, { sides: 6, rings: 4 }), { at: [0, 2.18, .38] }); });
  flat(put, ' tail', 'green-trim', [[-.17, .7], [-.5, .46], [-1.02, .2], [-1.1, 0], [-.46, 0], [0, .28], [.46, 0], [1.1, 0], [1.02, .2], [.5, .46], [.17, .7]], .26, { at: [0, 0, .14] });
  for (const w of [-1, 1]) flat(put, ' fin', 'green-trim', ([[0, .24], [.44, .5], [.74, .42], [.57, .2], [.72, -.06], [.46, -.12], [.4, -.38], [0, -.14]] as const).map(([x, y]) => [x * w, y] as const), .12, { turn: [0, 24 * w, 9 - 4 * w], at: [.6 * w, 1.2, .1] });
  flat(put, ' back fin', 'mustard', [[0, .8], [.42, 1], [.32, 1.16], [.6, 1.4], [.42, 1.54], [.62, 1.9], [.36, 1.96], [.42, 2.4], [.12, 2.26], [-.04, 2.68], [-.32, 2.3], [-.2, 2.1]], .15, { turn: [0, 90, 0], at: [-.075, 0, -.4] });
  felt(z, 'Fish bin', 'iron', block([1.1, 2, 1.1]));
};

// ---- to be looked at

/** A fish for a sign (.3 x 2.7 x 2.6 m), nose to the south, and the bracket it hangs from. Its place is where the bracket is bolted on, to a wall or a post: y is the height of
 * the bolts, and it looks away from the wall. One of its two hangers is gone: it hangs by its tail, 1.9 m deep. Nobody runs into it, so keep the bolts over 5 m. */
export const FISH_SIGN: Prop = z => {
  const put = parts(z, 'Fish sign'), side = (name: string, paint: string, outline: readonly XY[], thick: number): void => { // (seen from both sides: whatever is on it goes through it and stands out on either)
    const c = cutout(outline, thick); put(name, paint, [c.front, welded(c.edge), c.back].map(s => moved(s, { turn: [0, -90, 0] })), { turn: [24, 0, 0], at: [-thick / 2, -1.1, 1.5] });
  };
  put(' plate', 'iron', block([.34, 1.3, .1]), { at: [0, -.85, .05] });
  put(' bracket', 'iron', [tube(line([0, .2, .05], [0, .24, 1.9], [0, .3, 2.45], [0, .52, 2.62], [0, .66, 2.42]), .065, 5), tube(line([0, -.7, .05], [0, -.55, .55], [0, .2, 1.3]), .05, 4, false), tube(line([0, .24, .75], [0, -.5, .72]), .045, 4, false)]);
  side('', 'mustard', FISH.map(([x, y]) => [-x * 2.3, y * 2.3] as const), .16); for (const x of [-.15, .32]) side(' stripe', 'red', [[x - .1, .56], [x + .16, .56], [x + .1, -.56], [x - .16, -.56]], .22);
  side(' eye', 'door-white', arc(.78, .16, .18, .18, 0, 309, 6), .26); side(' pupil', 'night', arc(.82, .14, .09, .09, 0, 288, 4), .32);
};

/** A big rusty anchor (4.5 x 1.1 x 4.6 m) for a monument: it leans, and an old pile under one end of its wooden stock holds it up. It stops a rider. */
export const ANCHOR: Prop = z => {
  const put = parts(z, 'Anchor', { turn: [-4, 0, -26], at: [-1.1, .2, 0] });
  put(' shank', 'rust', round([[.27, .2], [.17, 3.9], [0, 3.95]], 6)); put(' ring', 'rust-dark', ring(.42, .12, { sides: 9, round: 3 }), { turn: [90, 38, 0], at: [0, 4.22, 0] });
  flat(put, ' arms', 'rust', [...arc(0, 1.9, 1.9, 1.9, 212, 328, 8), ...arc(0, 3.1, 2.62, 2.62, 303, 237, 5)], .34, { at: [0, 0, .17] });
  for (const w of [-1, 1]) { // (its flukes: `t` along the arm, `n` in towards the shank, `q` to the front)
    const at = (t: number, n: number, q: number): Point => [w * (1.68 + .47 * t - .88 * n), 1 + .88 * t + .47 * n, q], tip = at(.55, .06, 0);
    put(' fluke', 'rust-dark', skin([[at(-.5, .5, .52), at(-.5, .5, -.52), at(-.62, -.06, -.34), at(-.62, -.06, .34)], [tip, tip, tip, tip]]));
  }
  put(' stock', 'timber-pale', [-1, 1].map(w => moved(block([.5, 1.95, .5], { taper: .56 }), { turn: [0, 0, -90 * w], at: [0, 3.2, 0] })));
  put(' band', 'rust-dark', [-.52, .72].map(x => moved(block([.52, .2, .52], { closed: true }), { turn: [0, 0, 90], at: [x, 3.2, 0] })));
  parts(z, 'Anchor')(' pile', 'pile', turned(1.93, -.2, [[.34, 0], [.28, 2.1], [0, 2.18]], { sides: 7 }));
  felt(z, 'Anchor', 'rust', moved(block([2.9, 1.7, .5]), { at: [-.5, 0, 0] }), moved(block([1.7, 3, .6]), { at: [1.4, 0, -.1] }));
};

/** One valve of the clam: ribs that fan out from its hinge to a rim of teeth, hollow on one side, bulging on the other; the two meet at the rim. Two names by turns give every
 * rib an ink line. `rows`: how finely either side bends; `rim`: how high it stands, by how far round from the front one is (0 to 1); `back`: how high its other side lies; `flip`: hollow above (1), or below (-1). */
const valve = (put: Put, rows: readonly [number, number], hollow: number, rim: (round: number) => number, back: (t: number, y: number) => number, at: Move, flip: 1 | -1): void => {
  const RIBS = 8, spot = (i: number, t: number, outer: boolean): Point => {
    const u = i / RIBS - 1, a = u * 142 * RAD, tooth = i % 2 ? .17 : -.13, y = rim(Math.abs(u)) - hollow * 4 * t * (1 - t) * (1 - .25 * t) + tooth * t * t, r = 1 + (i % 2 ? .05 : 0) * t;
    return [(2.1 * Math.sin(a) * t + .5 * u * (1 - t)) * r, (outer ? back(t, y) : y) * flip, (1.5 + 1.55 * Math.cos(a)) * t * r];
  };
  for (let k = 0; k < RIBS * 2; k++) for (const outer of [false, true]) {
    const s = surface(), n = rows[outer ? 1 : 0], from = outer && flip > 0 ? .74 : 0, way = outer === flip > 0; // (of the lower one's back only what stands over the ground)
    for (let j = 0; j <= n; j++) for (const i of [k, k + 1]) { s.positions.push(...spot(i, from + (1 - from) * j / n, outer)); s.normals.push(0, 0, 0); s.uvs.push(0, 0); }
    for (let j = 0; j < n; j++) { const a = j * 2; s.indices.push(...(way ? [a, a + 1, a + 3, a, a + 3, a + 2] : [a, a + 3, a + 1, a, a + 2, a + 3])); }
    put(`${outer ? ' back' : ' rib'} ${(k + 1 >> 1) % 2}`, outer ? 'white' : 'rose', s, at);
  }
};
/** A giant clam (4.4 x 4.1 x 3.4 m), half open, to have one's picture taken in: its lower shell is a dish one can roll into from the front, where its lip is .3 m high (at the sides it is higher, and stops a
 * board); the other stands up behind it like a wall, and stops a rider. The pearl is still there. */
export const CLAM: Prop = z => {
  const put = parts(z, 'Clam');
  valve(put, [2, 1], .26, u => .3 + .46 * Math.min(1, u * 1.7) ** 2, (t, y) => t > .99 ? y : -.02, { at: [0, 0, -1.6] }, 1); valve(put, [2, 2], .62, () => 0, (t, y) => y - .5 * 4 * t * (1 - t), { turn: [-66, 0, 0], at: [0, .56, -1.62] }, -1);
  put(' hinge', 'white', ball([.78, .3, .34], { sides: 8, rings: 3 }), { at: [0, .5, -1.66] }); put(' pearl', 'door-white', ball(.6, { sides: 9, rings: 5 }), { at: [.55, .66, -.4] });
  felt(z, 'Clam', 'concrete', block([3.4, .16, 2.6]), moved(block([3.4, 3, .5]), { at: [0, 0, -2] }), moved(block([.8, 1, .8]), { at: [.55, 0, -.4] }), ...[-1.85, 1.85].map(x => moved(block([.4, .7, 2]), { at: [x, 0, -.7] })));
};

/** The line down the middle of a seahorse that looks to the left, from its neck to the tip of its curled tail: [x, y, half its width there], in metres over the bottom of the curl. */
const SPINE: readonly (readonly [number, number, number])[] = [[.5, 5.35, .44], [.36, 4.6, .74], [.02, 3.7, 1.02], [.02, 2.8, .88], [.3, 1.9, .54], [.26, 1.05, .37], [-.2, .42, .3], [-.86, .3, .25], [-1.3, .78, .2], [-1.1, 1.3, .16], [-.68, 1.22, .13], [-.66, .92, .06]];
/** A place on it: so far along that line (0 to 1), and so much of its width to one side (-1 is its belly, 1 its back). */
const seahorse = (() => {
  const fine = flow(SPINE.map(([x, y]): [number, number] => [x * 10, y * 10]), { turn: 1, most: 1.4 }).points.map(p => [p[0] / 10, p[2] / 10] as const);
  const wide = (p: XY): number => { let a = 0, v = 0; for (const [x, y, w] of SPINE) { const k = 1 / (Math.hypot(p[0] - x, p[1] - y) ** 3 + 1e-6); a += k; v += k * w; } return v / a; };
  return (t: number, k: number): XY => {
    const i = Math.round(t * (fine.length - 1)), a = fine[Math.max(0, i - 1)], b = fine[Math.min(fine.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), w = wide(fine[i]) * k;
    return [fine[i][0] - (b[1] - a[1]) / l * w, fine[i][1] + (b[0] - a[0]) / l * w];
  };
})();
/** Its outline: a head drawn by hand, down its back, round the curl and up its belly. */
const SEAHORSE_SHAPE: readonly XY[] = (() => {
  const head: readonly XY[] = [[-.02, 5.5], [-.5, 5.62], [-1.25, 5.5], [-1.95, 5.18], [-2.16, 5.02], [-2.42, 5.34], [-2.36, 5.62], [-2.05, 5.7], [-1.35, 6.05], [-.82, 6.5], [-.55, 6.9], [-.2, 7.06], [-.32, 7.5], [.06, 7.28], [.22, 7.72], [.46, 7.24], [.86, 7.42], [.8, 6.95], [1.04, 6.5], [1.06, 5.9]];
  const all: Point[] = [...head, ...many(81, i => seahorse(i / 80, 1)), ...many(81, i => seahorse(1 - i / 80, -1))].map(([x, y]) => [x, 0, y]);
  return thinned({ points: all, closed: true }, .09).points.map(p => [p[0], p[2]] as const);
})();
/** The pier's gatepost (4.6 x 4.3 x 10 m): a seahorse sawn out of ply on a white post, looking to the west and not impressed, its fin on a board of its own behind it, and bare
 * timber that props it up from the back. Its post stops a rider; he may pass under the timber. */
export const SEAHORSE: Prop = z => {
  const put = parts(z, 'Seahorse'), on = parts(z, 'Seahorse', { turn: [0, 0, -2], at: [.1, 2.2, .46] });
  put(' foot', 'concrete', round([[.95, 0], [.9, .3], [.29, .86]], 8)); put(' post', 'white', round([[.3, .7], [.2, 6.4]], 7));
  flat(on, '', ['green-trim', 'timber-pale', 'timber'], SEAHORSE_SHAPE, .16);
  flat(on, ' fin', ['mustard', 'timber-pale', 'timber'], [[.8, 5], [1.5, 5.3], [1.36, 4.76], [1.98, 4.72], [1.68, 4.2], [2.24, 3.9], [1.74, 3.5], [2.06, 2.96], [1.5, 2.86], [1.5, 2.3], [.7, 2.2]], .12, { at: [0, 0, -.2] });
  // (its belly in plates: two names by turns, for the lines between them)
  const plate = (i: number, k: number): Point => { const [x, y] = seahorse(.045 + i * .07, k); return [x, y, .03]; };
  for (const k of [0, 1]) on(` plate ${k}`, 'white-trim', [0, 2, 4, 6].map(i => sheet([plate(i + k, -.86), plate(i + k + 1, -.86), plate(i + k + 1, .02), plate(i + k, .02)])));
  on(' eye', 'door-white', disc([.3, 6.3, 0], [0, 0, 1], .32, .06, 9)); on(' pupil', 'night', disc([.2, 6.24, .05], [0, 0, 1], .16, .05, 6));
  on(' lid', 'green-trim', sheet(arc(.3, 6.3, .37, .37, 10, 190, 5).map(([x, y]): Point => [x, y, .13])));
  put(' prop', 'timber-pale', [beam([-.45, 6.3, .26], [-1.4, 0, -3.2], .22, .22, false), beam([.8, 7.3, .26], [1.6, 0, -3], .22, .22, false), beam([-1.25, 2.6, -1.98], [1.4, 3.3, -1.6], .16, .22), beam([-.7, 5.9, .1], [1.05, 5.84, .1], .1, .3)]);
  felt(z, 'Seahorse', 'concrete', block([1.2, 6, .9]));
};

// ---- where things were sold and won

/** A striped awning over x from -w to w, along a line seen from the side ([south, up]: its back edge, a bend, its front edge), with a round lappet under every stripe. `hangs`: how far each stripe has
 * sunk; one that says null is not there any more. */
const awning = (z: Zone, prop: string, w: number, [back, bend, front]: readonly [XY, XY, XY], drop: number, paints: readonly [string, string], hangs: readonly (number | null)[]): void => {
  const wide = 2 * w / hangs.length, a = wide / 2 - .01, at = (x: number, [q, y]: XY, low = 0): Point => [x, y - low * drop, q];
  const stripe = [sheet([at(-a, bend), at(a, bend), at(a, back), at(-a, back)], true), sheet([at(-a, front), at(a, front), at(a, bend), at(-a, bend)], true),
    sheet([at(-a, front), at(-a, front, .4), at(-a * .62, front, .84), at(0, front, 1), at(a * .62, front, .84), at(a, front, .4), at(a, front)], true)];
  for (const k of [0, 1]) again(z, hangs.flatMap((low, i): Again[] => i % 2 !== k || low === null ? [] : [[-w + (i + .5) * wide, -low, 0]]), z => z.put(`${prop} awning ${k}`, paints[k], stripe, SEEN));
};
/** A wave a metre and a half long for the top of a stall: it climbs softly from the left and breaks to the right. */
const CREST: readonly XY[] = [[0, 0], [0, .24], [.46, .48], [.8, .86], [1.1, .95], [1.46, .82], [1.6, .58], [1.32, .64], [1.22, .38], [1.53, .24], [1.53, 0]];
/** A stall: a box whose walls lean out towards the top and to the east, a roof that sags, a counter with a row of scallops on its front, a door at the back that hangs by one hinge. */
const stall = (z: Zone, n: string, hangs: readonly (number | null)[], crests: readonly Again[], tilt: number): void => {
  const put = parts(z, n), top = 3.46, crest: Move = { turn: [0, 0, tilt], at: [0, 0, .2] };
  // (a place on its walls: across from -1 to 1, up, from the back (0) to the front (1), so far inside)
  const at = (u: number, y: number, w: number, inside = 0): Point => [u * (2.3 + .12 * y - inside) + .05 * y, y, -1.66 - .045 * y + w * (2.36 + .09 * y) + inside * (1 - w)];
  const side = (u: number, w0: number, w1: number, i0 = 0, i1 = i0): Surface => sheet([at(u, 0, w0, i0), at(u, 0, w1, i1), at(u, top, w1, i1), at(u, top, w0, i0)]), back = (from: number, i: number): Surface => sheet([at(from, 0, 0, i), at(-from, 0, 0, i), at(-from, top, 0, i), at(from, top, 0, i)]);
  put(' wall', 'green', [back(1, 0), side(-1, 0, 1), side(1, 1, 0), side(-1, 1, 1, 0, .15), side(1, 1, 1, .15, 0)]); put(' inside', 'navy', [back(-1, .15), side(-1, 1, 0, .15), side(1, 0, 1, .15)]);
  put(' roof', 'green-trim', skin([[-2.78, 3.46], [.1, 3.3], [2.98, 3.42]].map(([x, y]): Point[] => [[x, y, .5], [x, y + .18, .5], [x, y + .18, -2], [x, y, -2]])));
  put(' doorway', 'night', sheet([[-.5, .06, -1.69], [-1.62, .06, -1.69], [-1.62, 2.46, -1.8], [-.5, 2.46, -1.8]])); put(' door', 'red', sheet([[0, -2.34, 0], [-1.1, -2.34, 0], [-1.1, 0, 0], [0, 0, 0]]), { turn: [-2.6, 0, -9], at: [-.5, 2.5, -1.85] });
  put(' counter', 'red', block([4.7, 1.02, .72], { taper: [1.07, 1.12] }), { at: [0, 0, 1.2] }); put(' board', 'white-trim', block([5.3, .13, 1.05], { closed: true }), { at: [0, 1.02, 1.225] });
  again(z, many(6, i => [-1.95 + i * .78, 0, 0] as const), z => z.put(`${n} scallop`, 'white-trim', sheet(arc(0, 0, .37, .46, 0, 180, 5).map(([x, y]): Point => [x, y, 1.585 + .045 * y])), SEEN));
  again(z, [[-2.4, 0, 0], [2.34, 0, 0]], z => z.put(`${n} post`, 'white-trim', beam([0, 1.14, 1.25], [.15, 2.9, 1.13], .17, .17, false), SEEN));
  awning(z, n, 2.98, [[.53, 3.66], [1.02, 3.48], [1.39, 3]], .52, ['red', 'white-trim'], hangs); // (behind the edge of the counter, so that who grinds that keeps his head)
  again(z, crests, z => flat(parts(z, n, crest), ' crest', ['sky', 'timber-pale'], CREST, .14), crest);
  z.rail(line([-2.65, 1.17, 1.75], [2.65, 1.17, 1.75]), { bare: true, name: `${n} edge` });
  felt(z, n, 'timber', moved(block([5.3, 1.15, 1.05]), { at: [0, 0, 1.225] }), moved(block([5.1, 3.55, 2.5]), { at: [.05, 0, -.52] }));
};
/** A game stall (6 x 3.8 x 4.9 m) with most of its prizes gone. The front edge of its counter, 1.17 m up, is ground; from the front it stops a board. Its roof carries a rider. */
export const STALL: Prop = z => {
  const put = parts(z, 'Stall'); stall(z, 'Stall', [-.02, .05, .11, .15, .13, null, .03], [[-2.62, 3.5, 0, 0, 1.06], [-.86, 3.42, 0], [.84, 3.47, 0, 0, 1.14]], -.8);
  put(' shelf', 'timber-pale', [moved(block([4.5, .1, .5], { closed: true }), { at: [0, 1.38, -1.3] }), moved(block([4.5, .1, .5], { closed: true }), { turn: [0, 0, -9], at: [.1, 2.12, -1.3] })]);
  again(z, [[-1.75, 1.84, 0], [1.6, 1.84, .1, 12], [-1.2, 2.76, 0, -8]], z => flat(parts(z, 'Stall'), ' star', ['mustard', 'mustard', null], star(.44, .21), .18, { turn: [0, 0, 8], at: [0, 0, -1.15] }));
  again(z, [[-.5, 1.86, 0], [.7, 2.5, 0, -14]], z => {
    const put = parts(z, 'Stall'); flat(put, ' fish', ['rose', 'rose', null], FISH.map(([x, y]) => [x * 1.3, y * 1.3] as const), .2, { at: [0, 0, -1.1] }); put(' fish eye', 'door-white', disc([-.34, .1, -1.1], [0, 0, 1], .12, .05, 6));
  });
  flat(put, ' big star', ['mustard', 'timber-pale'], star(.82, .39), .14, { turn: [0, 0, 14], at: [-.1, 4.1, .4] });
};
/** The same, shut for good (6 x 3.8 x 4.5 m): boards nailed over its counter, a third of its awning blown away. The counter's edge is still ground; from the front it stops a board. */
export const STALL_SHUT: Prop = z => {
  const put = parts(z, 'Shut stall'); stall(z, 'Shut stall', [.02, .1, null, .24, null, null, .06], [[-2.2, 3.57, 0], [1.2, 3.3, 0, 0, 1.14]], 4);
  ([[[-2.6, 1.5, 1], [2.7, 1.62, 1], .5], [[-2.75, 2.24, .98], [2.5, 2.02, .98], .46], [[-2.55, 2.66, .96], [2.72, 2.72, .96], .44], [[-2.3, 1.36, 1.12], [2.1, 2.98, 1.08], .46]] as const)
    .forEach(([a, b, wide], i) => put(` board ${i}`, i % 2 ? 'loose' : 'timber-pale', beam(a, b, .1, wide)));
};

/** A snack kiosk (3.9 x 4.5 x 4.8 m): a paper cup of ice cream, half melted, with the cone turned over it for a roof. Its hatch stands open on the dark. A round wall to a rider. */
export const KIOSK: Prop = z => {
  const put = parts(z, 'Kiosk'), N = 14, cup = [oval([0, 0, 0], 1.3, 1.3, N, .5), oval([0, 2.5, 0], 1.72, 1.72, N, .5)];
  for (const k of [0, 1]) put(` cup ${k}`, k ? 'green-trim' : 'white-trim', skin(cup, (_, i) => i % 2 === k)); put(' rim', 'white-trim', round([[1.7, 2.34], [1.92, 2.52], [1.6, 2.72]], N));
  put(' ice', 'rose', skin([[2.6, 1.66], [3, 1.74], [3.4, 1.42], [3.7, .8]].map(([y, r]) => oval([0, y, 0], r, r, 11)), OPEN)); wafer(parts(z, 'Kiosk', { turn: [3, 0, -7], at: [.06, 3.2, 0] }), ' cone', [1.36, 0], [.06, 1.6], 8, 6);
  const drop = skin(([[3.3, 1.3, .34, .14], [2.98, 1.66, .34, .16], [2.72, 1.88, .27, .12], [2.4, 1.96, .14, .09], [2.12, 1.96, .21, .13], [1.92, 1.94, .02, .02]] as const).map(([y, q, rx, rz]) => oval([0, y, q], rx, rz, 6)), OPEN);
  again(z, [[0, 0, 0, -46], [0, .1, 0, 68], [0, 0, 0, 142], [0, .12, 0, 215]], z => z.put('Kiosk drop', 'rose', drop, SEEN));
  put(' frame', 'white-trim', block([1.9, 1.3, .5]), { at: [0, 1.12, 1.42] }); put(' hatch', 'night', sheet([[-.78, 1.26, 1.7], [.78, 1.26, 1.7], [.78, 2.28, 1.7], [-.78, 2.28, 1.7]]));
  put(' sill', 'red', [moved(block([2.1, .12, .62], { closed: true }), { at: [0, 1.12, 1.9] }), moved(block([1.8, .1, 1.05], { closed: true }), { turn: [-20, 0, 3], at: [0, 2.56, 2.14] })]);
  put(' prop', 'timber-pale', beam([.7, 1.22, 2.05], [.78, 2.66, 2.36], .09, .09, false));
  felt(z, 'Kiosk', 'timber', round([[1.6, 0], [1.75, 3], [0, 4.6]], 7), moved(block([2.1, 1.24, .9]), { at: [0, 0, 1.75] }));
};

/** A popcorn cart (4.1 x 3.6 x 4 m) that has lost the wheels of one end: it has come down on it, and one of them lies before it. It stops a rider. */
export const CART: Prop = z => {
  const lean: Move = { turn: [0, 0, -11], at: [.12, .1, 0] }, put = parts(z, 'Cart', lean);
  const wheel = (put: Put, at: Move): void => {
    put(' wheel', 'mustard', ring(.72, .1, { sides: 11, round: 3 }), at); put(' hub', 'red', round([[.17, -.1], [.14, .12], [0, .16]], 6), at);
    put(' spokes', 'white-trim', [0, 60, 120].map(a => { const x = .68 * Math.cos(a * RAD), q = .68 * Math.sin(a * RAD); return beam([-x, 0, -q], [x, 0, q], .1, .07, false); }), at);
  };
  put(' box', 'red', block([2.3, .95, 1.25], { taper: [1.06, 1.06], closed: true }), { at: [0, .75, 0] }); put(' trim', 'white-trim', block([2.6, .12, 1.5], { closed: true }), { at: [0, 1.7, 0] });
  again(z, [[-1.13, 0, .56], [1.13, 0, .56], [-1.13, 0, -.56], [1.13, 0, -.56]], z => parts(z, 'Cart', lean)(' post', 'white-trim', beam([0, 1.8, 0], [0, 2.95, 0], .11, .11, false)), lean);
  // (a heap, and some of the corn on it one by one, each with a line of its own; more of it on the ground)
  put(' corn', 'bone', skin([oval([0, 1.78, 0], 1.08, .54, 8), oval([-.1, 2.14, 0], .8, .4, 8), oval([-.25, 2.44, 0], .3, .16, 8)], OPEN));
  const popped = (name: string) => (z: Zone): void => z.put(name, 'bone', ball(.2, { sides: 5, rings: 3 }), SEEN);
  again(z, [[-.82, 1.98, .36, 0, 1.1], [-.42, 2.12, .4], [0, 1.96, .46, 0, 1.15], [.42, 2.02, .38], [.78, 1.92, .36, 0, .9], [-.18, 2.36, .22, 0, 1.1], [-.5, 2.42, .06], [.26, 2.24, .2], [.62, 2.04, -.2], [-.2, 2.3, -.26, 0, 1.1], [-.66, 2.02, -.36, 0, 1.1]], popped('Cart popcorn'), lean);
  again(z, [[.72, .12, 1.7, 0, .8], [2.5, .12, 1.1], [2.05, .1, .7, 0, .7], [1.75, .12, -.9, 0, .9]], popped('Cart popcorn 2'));
  const eave = (y: number, k: number): Point[] => ([[-1, 1], [-.33, 1], [.33, 1], [1, 1], [1, 0], [1, -1], [.33, -1], [-.33, -1], [-1, -1], [-1, 0]] as const).map(([u, v]): Point => [u * 1.42 * k, y, v * .86 * k]);
  for (const k of [0, 1]) put(` top ${k}`, k ? 'white-trim' : 'red', skin([eave(2.78, 1.02), eave(3.02, 1), eave(3.62, .12)], (_, i) => i % 2 === k)); put(' knob', 'mustard', ball(.2, { sides: 6, rings: 4 }), { at: [0, 3.68, 0] });
  put(' handle', 'iron', tube(line([-1.15, 1.45, .5], [-1.85, 1.62, .5], [-1.85, 1.62, -.5], [-1.15, 1.45, -.5]), .06, 4));
  again(z, [[0, 0, .8], [0, 0, -.8]], z => wheel(parts(z, 'Cart', lean), { turn: [90, 0, 0], at: [-.62, .74, 0] }), lean); wheel(parts(z, 'Cart lost'), { turn: [6, 20, 5], at: [1.5, .17, 1.75] });
  felt(z, 'Cart', 'timber', block([2.6, 2.9, 1.5]));
};

// ---- the big ones

/** A strength tester (3.6 x 4.1 x 8.5 m), as crooked as its game was: a striped tower with a bell on a star, the striker's pad before it, the mallet left leaning on it. It stops a rider. */
export const HIGH_STRIKER: Prop = z => {
  const put = parts(z, 'Striker'), top: Move = { turn: [0, 0, -8], at: [.32, 7.1, .12] }, mallet: Move = { turn: [-13, 0, -21], at: [-1.62, .36, .96] };
  // (the tower: how high, how far off the upright, half its width; each length in a paint of its own)
  const tower: readonly (readonly [number, number, number])[] = [[.35, 0, .72], [1.7, .1, .66], [2.9, -.02, .62], [4.1, -.2, .57], [5.2, -.2, .52], [6.2, 0, .47], [7, .28, .42]], paints = ['red', 'white-trim', 'green-trim', 'white-trim', 'red', 'white-trim'];
  const rings = tower.map(([y, x, w]) => [[-w, .16], [w, .16], [w, -.16], [-w, -.16]].map(([u, q]): Point => [x + u, y, q]));
  rings.slice(1).forEach((up, i) => { const low = rings[i]; put(` tower ${i % 2}`, paints[i], [0, 1, 2, 3].map(k => sheet([low[k], low[(k + 1) % 4], up[(k + 1) % 4], up[k]]))); });
  put(' groove', 'night', tower.slice(1).map(([y, x], i) => { const [y0, x0] = tower[i]; return sheet([[x0 - .1, y0, .19], [x0 + .1, y0, .19], [x + .1, y, .19], [x - .1, y, .19]]); }));
  put(' puck', 'iron', block([.5, .26, .2], { closed: true }), { turn: [0, 0, 9], at: [-.19, 4.3, .24] });
  flat(put, ' star', ['mustard', 'timber-pale', 'timber'], star(1.36, .76, 7), .14, top); put(' bell', 'red', round([[.7, -.5], [.52, -.3], [.4, .2], [0, .5]], 8), { ...top, at: [.32, 7.14, .36] }); put(' clapper', 'iron', ball(.18, { sides: 6, rings: 4 }), { at: [.24, 6.54, .36] });
  put(' foot', 'green-trim', round([[1.4, 0], [1.4, .3], [1.2, .4], [0, .4]], 8), { at: [0, 0, .4] }); put(' pad', 'mustard', round([[.46, .36], [.42, .66], [0, .74]], 7), { at: [.3, 0, 1.15] });
  put(' prop', 'timber-pale', beam([-.05, 4.6, -.14], [-.3, 0, -2.2], .24, .16));
  put(' handle', 'timber-pale', tube(line([0, .1, 0], [0, 2.9, 0]), .07, 5), mallet); put(' mallet', 'timber', moved(round([[0, -.55], [.33, -.5], [.36, .5], [0, .55]], 7), { turn: [90, 0, 0] }), mallet);
  felt(z, 'Striker', 'timber', moved(block([2.2, .38, 2.2]), { at: [0, 0, .4] }), block([1.4, 6, .5]));
};

/** A giant ice cream cone (2.4 x 2.1 x 4.5 m), a sign for whoever sold them, stuck in a bucket of sand and not quite upright. It stops a rider. */
export const CONE: Prop = z => {
  const put = parts(z, 'Cone'), up = parts(z, 'Cone', { turn: [4, 0, -13], at: [-.12, .55, 0] });
  put(' bucket', 'sky', round([[.66, 0], [.92, 1.1]], 9)); put(' bucket rim', 'white-trim', round([[.9, 1], [1.02, 1.08], [.9, 1.16]], 9)); put(' sand', 'sand', round([[.97, 1.15], [0, 1.4]], 9));
  wafer(up, ' wafer', [.12, 0], [.82, 2.1], 7, 6); // (its lower ball runs down over it here and there)
  up(' lower', 'rose', skin([oval([0, 0, 0], .98, .98, 10).map(([x, , q], i): Point => [x, i % 3 ? 2.02 : 1.72, q]), oval([0, 2.24, 0], 1.04, 1.04, 10), oval([0, 2.5, 0], .96, .96, 10), oval([0, 2.8, 0], .7, .7, 10)], OPEN));
  up(' upper', 'bone', ball(.82, { sides: 8, rings: 5 }), { at: [.04, 3, 0] }); up(' cherry', 'red', ball(.2, { sides: 6, rings: 4 }), { at: [.02, 3.84, 0] });
  felt(z, 'Cone', 'timber', block([1.6, 3, 1.6]));
};

/** A bathing hut: white walls that lean out a little towards the top, painted boards on them, a gable with a porthole, a door with a star in it. `ajar`: where its door is, if it does not hang in its frame. */
const hut = (z: Zone, n: string, [stripe, roof, door]: readonly [string, string, string], lean: Move, ajar?: Move): void => {
  const put = parts(z, n, lean), H = 2.9, R = 4.2, top = (u: number, side: number): number => side % 2 ? H : R - (R - H) * Math.abs(u);
  // (a place on a wall: so far across it from -1 to 1, so high, on the side 0 south, 1 east, 2 north or 3 west, and so far out of it)
  const at = (u: number, y: number, side: number, off = 0): Point => { const w = 1.14 + .1 * y / H, o = w + off, [x, q] = ([[u * w, o], [o, -u * w], [-u * w, -o], [-o, u * w]] as const)[side]; return [x, y, q]; };
  for (const side of [0, 1, 2, 3]) {
    put(' wall', 'white-trim', sheet([at(-1, .1, side), at(1, .1, side), at(1, H, side), ...(side % 2 ? [] : [at(0, R, side)]), at(-1, H, side)]));
    put(' board', stripe, [-6, -2, 2, 6].map(i => { const a = i / 7 - 1 / 7, b = i / 7 + 1 / 7; return sheet([at(a, .1, side, .03), at(b, .1, side, .03), at(b, top(b, side), side, .03), at(a, top(a, side), side, .03)]); }));
  }
  put(' sill', 'timber', block([2.6, .24, 2.6])); put(' roof', roof, [-1, 1].map(w => moved(block([2.2, .15, 3], { closed: true }), { turn: [0, 0, -46 * w], at: [.86 * w, 3.46, .05] })));
  put(' trim', 'white-trim', [moved(block([.36, .2, 3.1]), { at: [0, 4.22, .05] }), ...[-1, 1].map(w => moved(block([2.16, .3, .08], { closed: true }), { turn: [0, 0, -46 * w], at: [.84 * w, 3.32, 1.56] }))]);
  put(' porthole', 'white-trim', round([[.44, -.05], [.42, .1], [.29, .12]], 8), { turn: [90, 0, 0], at: [0, 3.1, 1.28] }); put(' glass', 'glass-dark', disc([0, 3.1, 1.28], [0, 0, 1], .34, .06, 8, false));
  put(' door', door, block([1.06, 2.36, .1], { closed: true }), ajar ?? { at: [0, .24, 1.32] });
  if (ajar) put(' dark', 'night', sheet([[-.5, .24, 1.29], [.5, .24, 1.29], [.5, 2.56, 1.31], [-.5, 2.56, 1.31]])); else put(' star', 'night', cutout(star(.24, .11), .04).front, { at: [0, 1.7, 1.4] });
  felt(z, n, 'timber', block([2.5, 2.7, 2.5]), skin([-1.5, 1.5].map((q): Point[] => [[-1.6, 2.7, q], [1.6, 2.7, q], [0, 4.3, q]])));
};
/** A bathing hut (3.6 x 3.1 x 4.5 m), shut. It stops a rider. */
export const HUT: Prop = z => hut(z, 'Hut', ['red', 'green-trim', 'mustard'], { turn: [0, 0, 1.6] });
/** Another (3.6 x 3.7 x 4.3 m) that has sunk into the deck on one corner: its door hangs open on the dark. It stops a rider. */
export const HUT_TILTED: Prop = z => hut(z, 'Tilted hut', ['navy', 'mustard', 'red'], { turn: [4, 0, -9], at: [0, -.16, 0] }, { turn: [0, -62, -7], at: [-.78, .16, 1.76] });

// ---- the ticket booth

/** An arm of the great starfish as it goes out to the south, told by its places: how far out, how high, half its width, half its thickness, how far it has turned about its own length. A ring of corners for
 * each: a ridge down its back, and flat below. */
type Reach = readonly [out: number, up: number, wide: number, thick: number, turn?: number];
const reach = (places: readonly Reach[]): Point[][] => places.map(([r, y, w, t, turn = 0], i, all) => {
  const a = all[Math.max(0, i - 1)], b = all[Math.min(all.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), c = Math.cos(turn * RAD), s = Math.sin(turn * RAD);
  return ([[-1, -.4], [-.72, .5], [0, 1], [.72, .5], [1, -.4]] as const).map(([u, h]): Point => { const up = u * w * s + h * t * c; return [u * w * c - h * t * s, y + (b[0] - a[0]) / l * up, r + (a[1] - b[1]) / l * up]; });
});
/** (up to 3.3 m out an arm fills its sixth of the round: they lie side by side there. Then one that stands comes down on its toes, and the one that waves goes up and turns its back to the south) */
const ROOT: readonly Reach[] = [[0, 6.6, 0, .75], [1.7, 6.55, .98, .95], [3.3, 6.3, 1.9, 1]];
const STANDS = reach([...ROOT, [4.6, 5.7, 1.85, .95], [5.6, 4.7, 1.6, .86], [6.4, 3.4, 1.32, .75], [7, 2.1, 1.07, .64], [7.45, 1.05, .9, .54], [7.9, .42, .74, .43], [8.35, .4, .57, .35], [8.65, .6, .35, .24], [8.77, .7, 0, 0]]);
const WAVES = reach([...ROOT, [4.6, 6.95, 1.8, 1.1, -20], [5.5, 8.05, 1.68, 1.05, -44], [6.2, 9.4, 1.57, .92, -66], [6.85, 10.9, 1.38, .76, -80], [7.55, 12.3, 1.08, .6, -88], [8.4, 13.5, .74, .44, -90], [9.05, 14.15, .42, .26, -90], [9.25, 14.3, 0, 0, -90]]);
/** (its lost tip, as it lies on the deck) */
const LOST = reach([[0, .26, 1.2, .66], [1.3, .25, 1.08, .6], [2.6, .21, .88, .51], [3.7, .17, .66, .41], [4.5, .13, .46, .31], [5.1, .25, .26, .2], [5.3, .34, 0, 0]]);
const BACK = (_: number, corner: number): boolean => corner < 4, BELLY = (_: number, corner: number): boolean => corner === 4;
/** The groove down the flat side of an arm: they make a star of their own under the star. */
function groove(arm: readonly (readonly Point[])[]): Surface {
  const s = surface(); arm.slice(0, -1).forEach(([a, , top, , b], i) => {
    for (const k of [.66, .34]) { const p = [0, 1, 2].map(n => a[n] + (b[n] - a[n]) * k), l = Math.hypot(...p.map((v, n) => v - top[n])); s.positions.push(...p.map((v, n) => v + .05 * (v - top[n]) / l)); s.normals.push(0, 0, 0); s.uvs.push(0, 0); }
    if (i) s.indices.push(i * 2 - 2, i * 2 + 1, i * 2 - 1, i * 2 - 2, i * 2, i * 2 + 1);
  });
  return s;
}
/** THE TICKET BOOTH (18 x 18 x 14.4 m), the pier's landmark: a round booth under a concrete starfish that stands on its toes, with bubbles of glass on its back, and waves its western arm at whoever comes
 * from the south. One skates in between any two of its legs (5.2 m clear, 4.6 at the height of a rider's head; the middle of the south side is such a gate, and the whole west lies open under the arm that
 * waves), round the booth on either side of it, and out again. One arm has lost its tip and stands on timber; the tip lies before it, .9 m high at its thick end, and its ridge is ground.
 * The starfish carries whoever lands on it. */
export const TICKET_BOOTH: Prop = z => {
  const put = parts(z, 'Booth'), LEGS = [-30, 90, 150, 210], BROKEN = 30, WAVING = 270, stump: Move = { turn: [0, BROKEN, 0] }, lies: Move = { turn: [0, 120, 0], at: [2.2, -.02, 9.1] };
  const on = (a: number, [x, y, q]: Point, size = 1): Again => { const c = Math.cos(a * RAD), s = Math.sin(a * RAD); return [x * c + q * s, y, q * c - x * s, a, size]; };
  const OVER = beam([0, 3.6, 6.4], [0, 6.5, 3.2], 2.9, 1.3); // (an arm over one's head: it carries whoever lands on it, and keeps the camera out)
  const arm = (a: readonly number[], rings: readonly (readonly Point[])[], more?: (z: Zone) => void): void => again(z, a.map(a => [0, 0, 0, a] as const), z => {
    z.put('Booth starfish', 'mustard', skin(rings, BACK), SEEN); z.put('Booth starfish', 'bone', skin(rings, BELLY), SEEN); z.put('Booth groove', 'mustard', groove(rings), SEEN); more?.(z);
  });
  arm(LEGS, STANDS, z => felt(z, 'Booth leg', 'concrete', moved(block([1.9, 2, 1.5]), { at: [0, 0, 7.15] }), moved(block([2.2, 1.9, 1.5]), { at: [0, 1.95, 6.5] }), moved(block([1.3, .85, 1]), { at: [0, 0, 8.15] }), OVER));
  arm([WAVING], WAVES); arm([BROKEN], STANDS.slice(0, 6));
  const knobs = (a: number, rings: readonly (readonly Point[])[], n: number): Again[] => many(n, i => on(a, rings[i + 3][2], 1 - .12 * i));
  again(z, [...LEGS.flatMap(a => knobs(a, STANDS, 5)), ...knobs(BROKEN, STANDS, 2), ...knobs(WAVING, WAVES, 5), ...[1, 2, 3].map((i): Again => { const [x, y, q] = movedLine(line(LOST[i][3]), lies).points[0]; return [x, y, q, 0, .8 - .14 * i]; })], z => z.put('Booth knob', 'white-trim', ball(.5, { sides: 7, rings: 4 }), SEEN));
  // the arm that broke: raw concrete and its rods, two props with a sill on them, its tip on the deck
  put(' break', 'concrete', skin([STANDS[5], STANDS[5].map(([x, y, q], i): Point => [x * .9, y - [.5, .2, .55, .15, .4][i], q + [.2, .1, .22, .06, .16][i]])]), stump);
  again(z, [[0, 0, 0, 27], [.1, .16, 0, 32.5]], z => z.put('Booth rod', 'rust', tube(line([-.2, 3.4, 6.4], [-.22, 2.6, 6.75], [-.5, 2.2, 7.1]), .06, 4), SEEN));
  put(' prop', 'timber-pale', [beam([.1, -.05, 4.8], [.1, 4.4, 5.55], .32, .3, false), beam([-.1, -.05, 7.2], [-.1, 4.4, 5.4], .32, .3, false), beam([-.28, 1.6, 4.85], [-.28, 2, 6.75], .12, .32), beam([-1.3, 4.24, 5.5], [1.3, 4.24, 5.5], .44, .28)], stump);
  put(' tip', 'mustard', skin(LOST, BACK), lies); put(' tip', 'concrete', sheet(LOST[0]), lies);
  const ridge = movedLine(line(...LOST.slice(0, 6).map(r => r[2])), lies); z.rail(line(...ridge.points.map(([x, y, q]): Point => [x, y + .04, q])), { bare: true, name: 'Booth tip edge' });
  // the booth
  put(' step', 'concrete', round([[1.8, 0], [1.72, .22], [1.36, .26]], 10)); put(' wall', 'green', round([[1.4, .2], [1.4, 3.05]], 10)); put(' door', 'red', block([1, 2.3, .3]), { at: [0, .22, -1.32] });
  again(z, [[0, 0, 0], [0, 1.66, 0]], z => z.put('Booth band', 'white-trim', round([[1.38, 1.12], [1.68, 1.28], [1.38, 1.42]], 10), SEEN));
  again(z, [[0, 0, 0, 0], [0, .86, 0, 118, .62], [0, .86, 0, 242, .62]], z => {
    z.put('Booth porthole', 'white-trim', moved(round([[.68, -.3], [.66, .12], [.48, .14]], 10), { turn: [90, 0, 0], at: [0, 2.12, 1.36] }), SEEN); z.put('Booth glass', 'glass-dark', disc([0, 2.12, 1.36], [0, 0, 1], .54, .06, 9, false), SEEN);
  });
  // its roof: one scale, ten times round and four times up, each row smaller about the point of the cone; and a fish's tail, as if it had dived in
  const N = 10, APEX = 5.15, scale = ([[-1, 0], [-1, .5], [-.72, .84], [0, 1.06], [.72, .84], [1, .5], [1, 0]] as const).map(([u, v]): Point => { const a = u * Math.PI / N * 1.06, r = 1.36 + v * .8; return [Math.sin(a) * r, -1.49 - v * .8, Math.cos(a) * r]; });
  put(' roof', 'navy', round([[1.4, 2.98], [1.98, 2.98], [.1, 4.9]], N));
  for (const k of [0, 1]) again(z, [k, k + 2].flatMap(row => many(N, i => [0, APEX, 0, (i + (row % 2) / 2) * 360 / N, .72 ** row] as const)), z => z.put(`Booth scale ${k}`, k ? 'white-trim' : 'sky', sheet(scale, k < 1), SEEN)); // (one sees under the eaves)
  flat(put, ' fin', 'red', [[-.16, 0], [-.2, .36], [-.76, .76], [-.56, 1.04], [0, .8], [.6, 1.1], [.74, .76], [.2, .36], [.16, 0]], .16, { turn: [0, 20, -6], at: [0, 4.62, .06] });
  // bubbles, as on something that was under water a moment ago
  const glint = ([[112, 58], [134, 42], [128, 20], [100, 24]] as const).map(([a, h]): Point => [1.43 * Math.cos(a * RAD) * Math.cos(h * RAD), 1.43 * Math.sin(h * RAD), 1.43 * Math.sin(a * RAD) * Math.cos(h * RAD)]);
  again(z, [[0, 7.5, 0], on(60, [0, 6.95, 3.3], .5), on(180, [0, 6.95, 3.1], .62)], z => {
    z.put('Booth bubble', 'glass', ball(1.4, { sides: 9, rings: 4, from: 0 }), SEEN); z.put('Booth glint', 'door-white', sheet(glint), SEEN); z.put('Booth bubble rim', 'white-trim', round([[1.62, -1], [1.74, 0], [1.38, .12]], 9), SEEN);
  });
  const low = (q: number, h: number): Point[] => [[-.6, 0, q], [-.6, h, q], [.6, h, q], [.6, 0, q]];
  felt(z, 'Booth', 'timber', round([[1.55, 0], [1.55, 3], [0, 4.6]], 7), round([[0, 5.86], [3.6, 5.86], [3.5, 7], [1.75, 7.4], [1.7, 8], [0, 8.8]], 6), beam([-4.2, 7, 0], [-8, 12.8, 0], 1.3, 2.3), moved(moved(block([.6, 4.2, 2.8]), { at: [0, 0, 6] }), stump), moved(OVER, stump), moved(skin([low(0, .9), low(4.7, .44)]), lies));
};
