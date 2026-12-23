import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import type { Zone } from '../../parkKit/plan';
import { BRIDGE, FACE, FORUM_SHORE, PARADE, Y, facade, pro, xz, type XZ } from './lines';
import { planter } from './props/beach';
import { pavilion } from './props/buildings';
import { section, wall } from '../../parkKit/surfaces';
import { STEPS, STEPS_DARK, type Site } from './site';

// THE FORUM: the town's square between the two arms of the baths, and THE CIVIC STEPS over it, two tiers of cut stone on two axes.
// The Parade comes over the bridge and ends under the judges' balcony; the evening axis runs square to the front of the steps: a
// double flight from the upper terrace over the high court down to the low one, which lies at the water's height in the west.

/** The front, metres along it: a wing of bank, the lower flight between its hubbas, seats, the west wall, which lies back and has become the second wing at JOIN. */
const WING = 13.55, FLIGHT = 17.15, SEATS = 20.75, WALL = 28, STEP = 33.2, LOW = 35.8, JOIN = 42, CREST = 4.8, THICK = .8, BRINK = -1, HALF = 2.5, HUBBA = 3.05;
/** The upper tier's west front stands this far behind it; its south front is square to the Parade. */
const BACK = 13.8, SOUTH = 126, NORTH = 139, EAST = 2.5, TURN = -10;

const f = (a: number, o = 0, y: number = Y.bank): Point => facade(a, o, y);
const inFacade = (x: number, z: number): XZ => { const dx = x - FACE.at[0], dz = z - FACE.at[1]; return [FACE.along[0] * dx + FACE.along[1] * dz, FACE.out[0] * dx + FACE.out[1] * dz]; };
/** A bank's section: from one level to the next, eased in over a quarter of it and out over three tenths. */
const slope = (t: number): number => { const k = 1 / (1 - .125 - .15), u = C.clamp(t, 0, 1); return 1 - (u < .25 ? k * u * u * 2 : u < .7 ? k * (u - .125) : 1 - k * (1 - u) * (1 - u) / .6); };
const TRIM = 'trim';
/** A row of flush pale stones along the crest of a bank, on the floor's side of it. */
const crest = (z: Zone, line: Curve, floor: C.Side): void => z.loft('Crest', TRIM, C.raise(C.offset(line, .24, floor), .035), [[.2, 0], [-.2, 0]], { solid: false });
/** A cap of pale stone along an upright edge: it stands a hand over the wall and lies flush with the floor behind it. */
function cap(z: Zone, line: Curve, side: C.Side, o: { deep?: number; thick?: number; grind?: boolean } = {}): void {
  const { deep = .55, thick = .32, grind = true } = o, s = side === 'left' ? -1 : 1;
  z.loft('Cap', TRIM, C.raise(line, .02), s > 0 ? [[.08, -thick], [.08, 0], [-deep, 0], [-deep, -thick]] : [[deep, -thick], [deep, 0], [-.08, 0], [-.08, -thick]], { solid: false });
  if (grind) z.rail(line, { bare: true });
}
/** A seat of stone: a plinth, and a pale slab that stands a little over it all round and is ground on along its edges. Past its
 *  grind lines it can come down to the floor in a nose, so that nobody runs into a blunt end, and its right side can lie back. */
function slab(z: Zone, name: string, side: string, line: Curve, o: { width: number; base: number; edges?: 'both' | 'left' | 'right' | 'none'; root?: number; nose?: number; lean?: (p: Point) => number }): void {
  const { width, base, edges = 'both', root = .07, nose = 0, lean = () => 0 } = o, h = width / 2, D = .18, O = .07, [q, p] = line.points.slice(-2), far = nose / Math.hypot(p[0] - q[0], p[2] - q[2]);
  const whole = nose ? C.curve([...line.points, [p[0] + (p[0] - q[0]) * far, base + .03, p[2] + (p[2] - q[2]) * far]]) : line;
  z.loft(name, side, C.part(whole, root, C.lengthOf(whole) - O), (_, p) => { const b = Math.min(-D, base - p[1]); return [[h - O + lean(p), b], [h - O, -D], [O - h, -D], [O - h, b]]; });
  z.loft(name, TRIM, whole, (_, p) => { const w = lean(p); return [[h + w, w ? base - p[1] - .02 : -D], [h, 0], [-h, 0], [-h, -D]]; });
  for (const e of ['left', 'right'] as const) if (edges === 'both' || edges === e) z.rail(C.offset(line, h, e), { bare: true });
}
/** The line of a hubba down the side of a flight: the deck's own edge runs on level over the first steps and bends down with them. */
const down = (s: P.Stairs, right: number, over = .55, after = .1, dip = 0): Curve => {
  const out = s.run * over / (s.at(0, 0)[1] - s.y), a = s.at(0, right, .03), b = s.at(s.run, right), dx = (b[0] - a[0]) / s.run, dz = (b[2] - a[2]) / s.run, at = (q: number, y: number): Point => [a[0] + dx * q, y, a[2] + dz * q];
  return C.curve([at(-.5, a[1] - dip), at(out, a[1]), at(s.run + out * .06, s.y + over), at(s.run + after, s.y + over)]);
};

export function forum({ plan }: Site): void {
  const z = plan.zone('Forum'), S0 = C.corner(FORUM_SHORE, [19, -31.2]), N0 = C.corner(FORUM_SHORE, [-18, -70]);
  // ---- THE GROUND: the low court at the water's height in the west, the high court a street over it in the east. At both ends of
  // the façade the one runs up into the other over a wing, a bank that fans out from the façade to the shore's own rising lip.
  const Ps = C.corner(FORUM_SHORE, [-.6, -29.8]), Pn = C.corner(FORUM_SHORE, [-36.9, -69.4]);
  const south = C.slice(FORUM_SHORE, [19, -31.2], [-.6, -29.8]), west = C.slice(FORUM_SHORE, [-.6, -29.8], [-36.9, -69.4]), north = C.slice(FORUM_SHORE, [-36.9, -69.4], [-18, -70]), east = C.slice(FORUM_SHORE, [-18, -70], [34.4, -31.1]), bridge = C.slice(FORUM_SHORE, [23.4, -31], [19, -31.2]), bed = (r: number): Point => pro(BRIDGE.to, r, Y.bank);
  const long = (a: number): number => C.lerp(13, 7.4, C.clamp((a - 5) / (WING - 5), 0, 1)), bank = (a: number, o: number): number => Y.bank * slope((o - BRINK) / (long(a) - BRINK));
  // (the north-west wing goes on with the section the west wall has where it has become a bank, and draws it out towards the shore)
  const TOE = .015, laid = section(Y.bank - TOE, 4, 2.6, 29), [bend, straight] = laid.stops.map(l => laid.at(l)), out = (a: number): number => C.clamp((a - JOIN) / 17.8, 0, 1);
  const lying = (d: number): number => { const x = laid.run - C.clamp(d, 0, laid.run); return x < bend.x ? 4 - Math.sqrt(16 - x * x) : x < straight.x ? C.lerp(bend.y, straight.y, (x - bend.x) / (straight.x - bend.x)) : Y.bank - 2.6 + Math.sqrt(2.6 ** 2 - (laid.run - x) ** 2); };
  const far = (a: number): number => C.lerp(laid.run, 13, out(a)), near = (a: number): number => -1.04 * C.clamp((a - JOIN) / 5.04, 0, 1);
  const wing = (x: number, q: number): number => { const [a, o] = inFacade(x, q), e = C.reach(FORUM_SHORE, x, q); return C.lerp(e.y, a < 30 ? bank(a, o) : lying((o - near(a)) / (far(a) - near(a)) * laid.run), C.ramp(e.distance, 0, 2.4)); };
  const cheek = (a: number): Curve => ({ closed: false, points: Array.from({ length: 11 }, (_, i) => { const o = C.lerp(BRINK, long(a), i / 10); return f(a, o, i ? i === 10 ? 0 : bank(a, o) : Y.bank); }) });
  const crestS = C.curve([S0, f(-2, BRINK), f(3, BRINK), f(8, BRINK), f(WING, BRINK)]), crestN = C.curve([f(JOIN), N0]);
  const footS = C.curve([Ps, f(9, long(9), 0), f(WING, long(WING), 0)]), footN = C.curve([f(JOIN, laid.run, 0), f(51, far(51), 0), Pn]);
  const fine = { spacing: 1.7, relief: wing };
  z.ground('Court', 'terrace', C.plot(south, C.part(footS, .01, 1e3), C.reverse(cheek(WING)), C.reverse(crestS)), [], fine);
  z.ground('Court', 'granite', C.plot(west, C.reverse(footN), f(JOIN, 0, 0), f(WALL, 0, 0), f(WING, 0, 0), C.reverse(footS)), [], { spacing: 4 });
  z.ground('Court', 'terrace', C.plot(east, [32.62, Y.bank, -30.9], bed(BRIDGE.half), bed(-BRIDGE.half), [24.42, 3.27, -30.96], bridge, crestS, f(WING), f(FLIGHT), f(SEATS), f(WALL), f(WALL, -.03), f(STEP, -.03), f(LOW), crestN), [], { spacing: 6 }); // (behind the west wall it ends a hand's breadth inside the stone: on its very face the floor's edge shines through in dots)
  // (where the shore's mouths meet the low court, each cut to its own points, the water shone through the joint in dots)
  const mouth = (x: number, q: number): number => C.reach(west, x, q).s;
  for (const [a, b] of [[0, 12], [mouth(-22, -50) - 8, mouth(-22, -50) + 8], [mouth(-37.6, -66.4) - 6, 1e3]]) z.loft('Court joint', 'granite', C.raise(C.thinned(C.part(west, a, b), .06), -.035), [[.5, 0], [-.08, 0]], { solid: false });
  // (what would let the light through between a hubba and the bank beside it)
  for (const [a, o, y, foot, paint] of [[WING, 0, Y.bank, 0, 'stone'], [WING, -BACK, Y.court, Y.bank, 'stone-pale']] as const) z.face('Court side', paint, C.curve([f(a - .06, o, y), f(a + .12, o, y)]), foot, 'left');
  z.face('Court side', 'stone', cheek(WING), 0, 'right');
  z.face('Court side', 'stone', C.curve([f(WING, BRINK), f(WING)]), (_, p) => p[1] - (Math.abs(inFacade(p[0], p[2])[1]) < .1 ? .16 : .001), 'left');

  crest(z, C.part(crestS, .6, 1e3), 'right'); crest(z, C.curve([f(37), f(JOIN), C.pointAt(crestN, C.lengthOf(crestN) - .6)]), 'right');

  // ---- THE LOWER TIER
  const low = P.stairs(z, 'Great steps', { at: xz(f(FLIGHT)), top: Y.bank, way: FACE.way, width: HALF * 2 + .14, steps: 13, rise: Y.bank / 13, run: .48, paint: STEPS_DARK });
  // (all hubbas come down to the floor in one slope, and stay out of the ways before them)
  for (const s of [-1, 1]) slab(z, 'Great hubba', 'stone', down(low, s * HUBBA), { width: 1.1, base: 0, root: .5, nose: .95 });
  P.handrail(z, low, 0, { paint: 'rail-coral' });
  // (three broad seats over a STAGE: whoever drops from the brink lands on it. Its pale front comes down to the floor
  // at both ends: the long seat of the court, ground and rolled both ways. Before the
  // west wall its other side lies back too: whoever drops from the great stone rolls over it)
  const STAGE = .55, FRONT = 8.3, DEEP = 1.2, foot = 2.88, beside = SEATS - .07;
  P.stairs(z, 'Seats', { at: xz(f((beside + WALL) / 2)), top: Y.bank, way: FACE.way, width: WALL - beside, steps: 3, rise: (Y.bank - STAGE) / 3, run: foot / 2, base: 0, paint: { tread: 'granite', riser: 'stone', side: 'stone' } });
  z.block('Stage', { top: 'granite', side: 'stone' }, { closed: true, points: [f(beside, foot - .1, STAGE), f(WALL, foot - .1, STAGE), f(WALL, FRONT - DEEP + .07, STAGE), f(SEATS + .8, FRONT - DEEP + .07, STAGE), f(beside, 5.5, STAGE)] }, 0);
  slab(z, 'Long seat', 'stone', C.curve([f(SEATS + .1, FRONT - DEEP / 2, .03), f(SEATS + 2.5, FRONT - DEEP / 2, STAGE), f(WALL - .01, FRONT - DEEP / 2, STAGE), f(WALL, FRONT - DEEP / 2, STAGE), f(WALL + .3, FRONT - DEEP / 2, STAGE), f(WALL + 2.7, FRONT - DEEP / 2, .03)]), { width: DEEP, base: 0, edges: 'none', root: 0, lean: p => inFacade(p[0], p[2])[0] > WALL - .005 ? 2.1 * p[1] : 0 });
  z.rail(C.curve([f(SEATS + .8, FRONT, .2), f(SEATS + 2.5, FRONT, STAGE), f(WALL + .3, FRONT, STAGE), f(WALL + 2.7, FRONT, .06)]), { bare: true });
  planter(z, 'Bed', { closed: true, points: [f(beside, foot + .06, STAGE), f(23, foot + .06, STAGE), f(23, 4.9, STAGE), f(beside, 4.9, STAGE)] }, { height: .5, rim: .34, wall: 'stone', earth: 'granite-dark', edge: false, palms: 0, scale: .9, dense: 0, flowers: false, seed: 4 });
  // (the west wall: upright in the south, it lies back towards the north-west into a bank, so that a carve runs out of it to the court's gate)
  const rest = (a: number): number => C.ramp(a, 36.4, 41.4), along = (p: Point): number => inFacade(p[0], p[2])[0], western = { down: 'left', to: 0, steepest: (_, p) => C.lerp(90, 29, rest(along(p))), foot: (_, p) => C.lerp(3, 4, rest(along(p))), crown: (_, p) => 2.6 * rest(along(p)), side: 'stone', coping: false, open: ['last'] } as const satisfies P.RampOptions;
  // (its south half is raised by one great stone, that comes down to the court in a shoulder: from below more wall, from behind a bank)
  const top = (o: number): Curve => C.curve([f(WALL, o, CREST), f(30.6, o, CREST), f(STEP, o, CREST), f(34.5, o, C.lerp(CREST, Y.bank, .5)), f(LOW, o)]);
  P.ramp(z, 'West wall', { paint: 'concrete', bands: [[.55, 'tile']] }, C.curve([...top(0).points, f(36.4), f(37), f(37.6), f(38.3)]), western);
  z.coping(C.curve([...top(0).points, f(36.7)]), 'left');
  // (from here on it is the court's own ground, and its flags run on over it)
  const { surfaces: [slope0], ends: [, end] } = wall(C.curve([38.3, 39, 39.8, 40.6, 41.4, JOIN].map(a => f(a))), { ...western, to: TOE });
  slope0.positions.forEach((v, i) => { if (i % 3 !== 1) slope0.uvs[(i - i % 3) / 3 * 2 + (i % 3 ? 1 : 0)] = v; }); z.put('Court', 'terrace', slope0);
  z.ground('Court', 'terrace', C.plot(crestN, C.reverse(north), C.reverse(footN), C.curve(end.slice(1, -1))), [], fine);
  z.ground('West stone', TRIM, C.plot(top(0), C.reverse(top(-THICK))), [], { spacing: 1e3, lines: [C.curve([f(STEP, 0, CREST), f(STEP, -THICK, CREST)])] });
  z.face('West stone', 'stone', C.curve([f(WALL, 0, CREST), f(WALL, -THICK, CREST)]), Y.bank, 'right');
  P.ramp(z, 'West stone', 'granite', C.raise(top(-THICK), .001), { down: 'right', to: Y.bank, steepest: 30, foot: 1.9, crown: 1.2, coping: false, side: 'stone', open: ['last'] });

  for (const [kind, a, o, size] of [['broadleaf', 21.5, 3.6, 1.05], ['broadleaf', 22.5, 4.3, .8], ['fern', 21.4, 4.4, .95], ['fern', 22.5, 3.5, .8], ['flowers', 22, 4.5, .8], ['flowers', 21.1, 3.9, .7]] as const) z.plant(kind, f(a, o, STAGE + .4), size, a * 170 % 360);

  // ---- THE UPPER TIER
  const T = Y.court, e = (s: number, r: number): Point => pro(s, r, T), corner = f(4.4, -BACK, T);
  const nw = f(SEATS - .07, -BACK, T), nb = f(SEATS - .07, -BACK - .7, T), axis = PARADE * Math.PI / 180, hub = pro(NORTH - .5, TURN + .5, T), LAID = [TURN + .5, -9, -8.4, -7.8, -7.2], UPRIGHT = [-7.2, -6.7, -6.2, -4.8, -2.4, 0, EAST];
  // (its north side goes down to the water's last mouth in a drop that is turned round the corner like a fan)
  const fan = [-3, -28, -53, -78, -100.4, -102.6].map(d => [hub[0] + .5 * Math.sin(axis + d * Math.PI / 180), T, hub[2] - .5 * Math.cos(axis + d * Math.PI / 180)] as Point), round = [e(NORTH, TURN + .5), ...fan], fanEnd = fan[fan.length - 1];
  const bankLip = C.curve([...[-6.6, -7.3, -8, -8.8, -10, -11].map(r => e(SOUTH, r)), corner, f(9, -BACK, T), f(WING, -BACK, T)]);
  z.ground('Upper terrace', 'terrace', { closed: true, points: [...[-6, -5.4, -4.8, -2.4, 0].map(r => e(SOUTH, r)), e(SOUTH, EAST), ...[...LAID.slice(1), ...UPRIGHT.slice(1)].reverse().map(r => e(NORTH, r)), ...round, nb, nw, ...C.reverse(bankLip).points] }, [], { spacing: 6 });
  // (its front is one wall: upright under the balcony, laid back into a bank west of it and round the corner to the upper flight. The
  // north side is the same wall again: upright where the pavilion stands behind it, laid back into the drop where the terrace is free)
  const across = (p: Point): number => .9732 * (p[0] - 3) - .2301 * (77 - p[2]), lie = (p: Point): number => p[2] < -56 ? C.ramp(across(p), -6.2, -9.5) : p[2] < -51 ? 1 : C.ramp(across(p), -4.8, -8.6), front = { down: 'left', to: Y.bank, steepest: (_, p) => C.lerp(90, 29, lie(p)), foot: (_, p) => C.lerp(3, 4, lie(p)), crown: (_, p) => 2.6 * lie(p), side: 'stone-pale', coping: false } as const satisfies P.RampOptions;
  P.ramp(z, 'Judges quarter', { paint: 'concrete', bands: [[.55, 'tile']] }, C.curve([EAST, 0, -2.4, -4.8, -5.4, -6, -6.6].map(r => e(SOUTH, r))), { ...front, open: ['last'] });
  P.ramp(z, 'Upper bank', 'granite', bankLip, { ...front, to: Y.bank + .02, vert: false, open: ['first'] } as P.RampOptions);
  z.coping(C.straight(e(SOUTH, EAST), e(SOUTH, -5.2), 3), 'left');
  const high = P.stairs(z, 'Upper steps', { at: xz(f(FLIGHT, -BACK)), top: T, way: FACE.way, width: HALF * 2 + .14, steps: 13, rise: Y.bank / 13, run: .48, paint: STEPS });
  // (the western one sinks into the terrace at its top, under the arm)
  for (const s of [-1, 1]) slab(z, 'Upper hubba', 'stone-pale', down(high, s * HUBBA, .55, .1, s < 0 ? 0 : .05), { width: 1.1, base: Y.bank, root: .5, nose: .95 });
  P.handrail(z, high, 0, { paint: 'rail-coral' });
  P.ramp(z, 'Upper drop', 'granite', C.curve([...fan.slice().reverse(), ...LAID.map(r => e(NORTH, r))]), { ...front, vert: false, open: ['first', 'last'] } as P.RampOptions);
  P.ramp(z, 'North quarter', { paint: 'concrete', bands: [[.55, 'tile']] }, C.curve(UPRIGHT.map(r => e(NORTH, r))), { ...front, open: ['first'] });
  z.coping(C.straight(e(NORTH, -6.4), e(NORTH, EAST), 3), 'left');
  const back = C.curve([nw, nb, fanEnd]), flank = C.curve([e(NORTH, EAST), e(SOUTH, EAST)]);
  z.face('Upper wall', 'stone-pale', back, Y.bank, 'left'); z.face('Upper wall', 'stone-pale', flank, Y.bank, 'left');
  cap(z, flank, 'left');
  // THE ARM: one long timber. It lies on the brink of the upper terrace's back, and past its corner it reaches down and round to the high
  // court, touches it, and ends in the air. (metres past the corner: it bends down over 1.5, falls 39 in a hundred, and is caught up from
  // 6.57 on. One grinds on it only from where the terrace lies beside it: before that one comes up the drop and must have room to turn)
  const past = (p: Point): number => nb[0] - p[0], arm = C.lift(C.join(C.curve([fanEnd, [10.8, T, -60.416]]), C.circle(11.12, -96.42, 36, { from: 91.4, to: 107.2, pieces: 14 })), (_, p) => { const u = Math.max(0, past(p) + .1); return T + .03 - .39 * (u < 1.5 ? u * u / 3 : u - .75) + .1 * Math.max(0, u - 6.57) ** 2; });
  const timber = (_: number, p: Point): (readonly [number, number])[] => { const u = past(p), w = C.ramp(u, -.8, .6), r = C.lerp(.08, .3, w), l = -C.lerp(.52, .3, w), d = -.58 + .28 * C.clamp((u - 8.45) / 1.095, 0, 1) ** 1.3; return [[r, d], [r, .02], [l, .02], [l, d]]; };
  z.loft('Arm', ['timber', 'timber', 'timber'], arm, timber, { rock: true, capPaint: 'timber' }); z.rail(C.part(arm, 3.1, 1e3), { bare: true });
  pavilion(z, 'Judges pavilion', [31, T, -52, 103.3]);
  slab(z, 'Judges bench', 'stone-pale', C.straight(pro(135.4, 3.12, Y.bank + .87), pro(127.4, 3.12, Y.bank + .87), 20), { width: 1.2, base: Y.bank, edges: 'left' });

  // ---- WHAT GROWS
  const grow = (kind: 'fern' | 'broadleaf' | 'flowers', x: number, q: number, y: number, size: number): void => z.plant(kind, [x, y, q], size, x * 97 % 360);
  for (const [x, q, h] of [[13.5, -32.6, 11.5], [16.3, -32.9, 8]] as const) z.palm([x, wing(x, q) - .1, q], h, h * 40);
  for (const [kind, x, q, size] of [['broadleaf', 14.6, -32.2, 1.5], ['fern', 12.6, -31.9, 1.2], ['fern', 15.4, -33.5, 1.1], ['flowers', 13.6, -33.6, 1], ['flowers', 16.9, -32.1, .9], ['broadleaf', 17.4, -33.2, 1.1]] as const) grow(kind, x, q, wing(x, q) - .05, size);
  for (const [kind, x, q, size] of [['fern', 10.9, -61.1, .9], ['broadleaf', 11.9, -61.2, .8], ['flowers', 12.8, -61, .7], ['fern', 8.6, -59.9, .7]] as const) grow(kind, x, q, Y.bank - .02, size);
}
