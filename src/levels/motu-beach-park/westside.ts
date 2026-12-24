import * as C from '../../parkKit/curves';
import type { Point } from '../../parkKit/curves';
import { letters } from '../../parkKit/letters';
import type { PutOptions, Stand, Zone } from '../../parkKit/plan';
import { surface, type Surface } from '../../parkKit/surfaces';
import { BEACH_WALL, HEAD, SAND_LINE, STREET, TOWN, beside, ground } from './coast';
import { SEA } from './lines';
import { crowdFence, gate, peakTent } from './props/contest';
import { scattered } from './props/green';
import { parking } from './props/harbour';
import { hotel } from './props/houses';
import { beachSteps } from './props/street';
import { body, box, framed, type Place } from './props/town';
import type { Site } from './site';

// THE WEST TOWN. What one sees across the bay from the whole park: a beach under a sea wall, a promenade with its row of pines, the town's front of flats with the hotel in its middle, houses and gardens
// behind, the lighthouse on the cape. Nobody comes here: nothing is solid, and since it is seen from sixty metres and more, what is built only for it has few corners and no backs.

const SEEN: PutOptions = { solid: false, shadow: false }, WALK = TOWN.street + .02, ROAD = TOWN.street - .1;
type Spot = [number, number, number, number];
/** (to ten centimetres: nobody is near enough to see more, and the level stays shorter) */
const short = (p: readonly number[], by = 10): Spot => p.map(v => Math.round(v * by) / by) as Spot;
/** So many metres along the sea wall and so many behind it: it looks out to sea. */
const at = (along: number, behind: number, turn = 0, over = 0): Spot => short(beside(BEACH_WALL, along, behind, 'left', turn, over));
/** So many metres along the wall and so many before it, on the sand: it looks out to sea. */
const sand = (along: number, before: number, turn = 0): Spot => at(along, -before, turn, TOWN.sand - TOWN.street - before * .015);
const lifted = (p: Spot, y: number): Spot => [short(p)[0], y, short(p)[2], short(p)[3]];

type Frame = ReturnType<typeof framed>;
/** Which faces of a box are made: all but its underside; its four walls; those one sees from the sea. */
const OPEN = [0, 1, 2, 3, 4], WALLS = [0, 1, 2, 3];
/** A small thing of a few plain bodies, each in its paint, in its own frame: to its right, up, and out of its face. */
function made(z: Zone, name: string, place: Stand, ...parts: readonly (readonly [part: string, paint: string, draw: (s: Surface, on: Frame) => unknown])[]): void {
  const on = framed(place as unknown as Place); for (const [part, paint, draw] of parts) { const s = surface(); draw(s, on); z.put(part ? `${name} ${part}` : name, paint, s, SEEN); }
}

export function westside(site: Site): void {
  const { plan } = site;
  promenade(plan.zone('Beach promenade'), site); head(plan.zone('Promenade head')); beach(plan.zone('Town beach')); town(plan.zone('West town'), site); cape(plan.zone('West cape'), site);
}

// ---- the promenade -------------------------------------------------------------------------------------------------
/** The row of the pines, a step from the kerb; one every 17 m from its `FIRST`. The flights of steps to the sand lie 60 m apart, the third of them before the hotel's door. */
const ROW = C.offset(BEACH_WALL, 7.9, 'left'), FIRST = 62, EACH = 17, LONG = C.lengthOf(BEACH_WALL), STEPS = [35, 95, 155, 215, 275, 335], PANEL = 54.8 / 9;
/** How far along the wall the middle of a gap between two pines lies (the row is longer than the wall); in two of the gaps stands a kiosk, in one the bus stops. */
const gap = (i: number): number => { const p = C.pointAt(ROW, FIRST + (i + .5) * EACH); return C.reach(BEACH_WALL, p[0], p[2]).s; }, KIOSKS = [1, 16], BUS = gap(4);
/** One panel of the railing on the sea wall: a post at each end of it and in its middle, a handrail and two rails. */
const panel = (z: Zone, p: Stand, long: number): void => made(z, 'Promenade railing', p, ['', 'rail-white', (s, on) => { for (const r of [-long / 2 + .04, 0]) box(s, on, [r - .04, r + .04], [0, 1.6], [-.05, .05], WALLS); box(s, on, [-long / 2, long / 2], [1.56, 1.67], [-.07, .07], [0, 2, 4, 5]); for (const u of [.5, 1.02]) box(s, on, [-long / 2, long / 2], [u, u + .06], [-.03, .03], [0, 2]); }]);
function promenade(z: Zone, { town }: Site): void {
  const n = Math.floor((C.lengthOf(ROW) - 72) / EACH), row = (i: number, off = 0): Spot => lifted(beside(ROW, FIRST + i * EACH, off, 'left'), WALK);
  for (let i = 0; i <= n; i++) {
    const [x, y, q] = row(i); z.pine([x, y, q], [34, 30, 37, 32][i % 4], i * 77);
    if (i < n && !KIOSKS.includes(i)) { const [u, v, w] = row(i + .5, -5.2); z.palm([u, v, w], [15, 17, 14][i % 3], i * 61); }
  }
  z.repeat(STEPS.concat(LONG + 17).flatMap((to, k): Stand[] => Array.from({ length: k ? k < STEPS.length ? 9 : 3 : 5 }, (_, i) => { const from = k ? STEPS[k - 1] + 2.6 : to - 2.6 - 5 * PANEL; const [x, , y, a] = short(beside(BEACH_WALL, from + (i + .5) * PANEL, 0, 'left'), 100); return [x, TOWN.street + .06, y, a]; })), (q, p) => panel(q, p, PANEL));
  z.repeat(STEPS.map(s => lifted(at(s, -.25), TOWN.street + .06)), (q, p) => beachSteps(q, 'Beach steps', p as unknown as Place, { rail: false }));
  // lamps on the town's side of the street, and the cars along that kerb; both leave the hotel's door free
  const street = (s: number, off: number): Spot => lifted(beside(STREET, s, off, 'right'), TOWN.street + .04), kerb = C.lift(C.offset(STREET, 4.2, 'right'), ROAD);
  for (let s = 14; s < 312; s += 25.5) if (Math.abs(s - 161) > 12) town.stand('lamp', street(s, 5));
  town.park(...parking(C.part(kerb, 22, 142), 'left', { full: .72, seed: 5 }), ...parking(C.part(kerb, 184, 312), 'left', { full: .72, seed: 9 }));
  for (const i of [0, 1, 2, 3, 4, 5, 6]) town.stand('seat', row(i + .25, -5.9), row(i + .75, -5.9));
  // a bus at its stop, and two kiosks, each in a gap of the pines
  made(z, 'Bus stop', lifted(at(BUS, 7.4, 180), WALK), ['', 'white', (s, on) => box(s, on, [-3.4, 3.4], [3.9, 4.1], [-1.3, 1.4])], ['wall', 'stone-pale', (s, on) => { box(s, on, [-3.2, -2.9], [0, 3.9], [-1, .8], WALLS); box(s, on, [-2.9, 3], [0, 1.4], [-1, -.8], OPEN); box(s, on, [2.8, 3], [1.4, 3.9], [-1, -.8], WALLS); }]);
  made(z, 'Bus', lifted(at(BUS - 2, 11.7, -90), ROAD), ['', 'hull-sea', (s, on) => box(s, on, [-2, 2], [.5, 2.1], [-9.5, 9.5], WALLS)], ['glass', 'glass-dark', (s, on) => box(s, on, [-1.88, 1.88], [2.1, 4], [-9.4, 9.3], WALLS)], ['roof', 'hull', (s, on) => { box(s, on, [-1.98, 1.98], [4, 4.8], [-9.46, 9.4], OPEN); for (const q of [-9.4, -6.3, -3.1, .1, 3.3, 6.5, 9.24]) for (const k of [-1, 1]) box(s, on, k < 0 ? [-2, -1.88] : [1.88, 2], [2.1, 4], [q - .1, q + .1], k < 0 ? [3] : [1]); }], ['wheels', 'rubber', (s, on) => { for (const q of [-6, 6]) box(s, on, [-1.85, 1.85], [0, 1.1], [q - .55, q + .55], WALLS); }]);
  z.repeat(KIOSKS.map(i => lifted(at(gap(i), 6.7), WALK)), (q, p) => made(q, 'Kiosk', p, ['', 'white', (s, on) => { box(s, on, [-3.4, 3.4], [0, 3.9], [-2.3, .8], [0, 1, 3]); box(s, on, [-3.4, 3.4], [0, 1.5], [.7, .8], [2]); }], ['inside', 'glass-dark', (s, on) => box(s, on, [-3.4, 3.4], [1.5, 3.9], [.6, .75], [2])], ['counter', 'timber', (s, on) => box(s, on, [-3.5, 3.5], [1.4, 1.58], [.5, 1.4], [1, 2, 3, 4, 5])], ['roof', 'white', (s, on) => box(s, on, [-4.8, 4.8], [3.9, 4.15], [-2.5, 3.2])]));
}

// ---- the head of the promenade -------------------------------------------------------------------------------------
/** THE VISITORS' ENTRANCE: along the street's side of the walk the contest's tents in one row, then two short lines of barriers to the gate, bicycles along the railing; and on the sand below, a groyne with the town's name. */
function head(z: Zone): void {
  const mid = -102.4, door = 67;
  gate(z, 'Gate', [mid, WALK, door, 180], { tent: false });
  // (one line of barriers, laid five times: two lead to the gate, three close the town's beach to the park. Those stand just behind the
  // line where whoever rides on is taken back: from the wall behind the lifeguard tower, across the sand, and on along its edge.)
  const shut = SAND_LINE + 1.3;
  z.repeat([[mid - 3, WALK, door + 5.6, 90], [mid + 3, WALK, door + 5.6, 90], [-103.5, -2.9, shut, 0], [-113.5, -2.97, shut, 0], [-122.97, -3, shut + 2.24, -26.6]], (q, p) => { const on = framed(p as unknown as Place); crowdFence(q, 'Entrance barrier', C.straight(on([-5, 0, 0]), on([5, 0, 0]), 40), { solid: false }); });
  z.repeat([0, 1, 2, 3, 4].map(i => lifted(at(36.4 + i * 5.3, 6.3), WALK)), (q, p) => peakTent(q, 'Entrance tent', p as unknown as Place, { closed: ['back'], solid: false }));
  z.repeat([0, 1, 2, 3, 4, 6, 7, 8, 9, 11, 12, 13].map(i => lifted(at(15.6 + i * 1.15, 2, i % 3 === 1 ? 3 : 0), WALK)), (q, p) => bicycle(q, p));
  z.repeat([[-101.3, TOWN.street + .06, HEAD.north, 0], [-106.3, TOWN.street + .06, HEAD.north, 0]], (q, p) => panel(q, p, 5));
  // a low groyne runs out from the sand into the bay, and on it stands the town's name for the whole park to read
  const root: Spot = [-127, TOWN.sand - .12, 66, 60]; made(z, 'Groyne', root, ['', 'concrete-mid', (s, on) => box(s, on, [-3, 58], [-4.5, 0], [-1.4, 2.3], OPEN)]);
  letters(z, 'Letters', 'MOTU BEACH', [root[0] - 8.5, root[1] - .02, root[2] - 14.72], 60, { high: 4.3, deep: .9, gap: .15, paint: 'navy', from: 'left', flush: true, shadow: false });
}

/** A bicycle for the eye of someone thirty metres off, 2.8 long: two flat rings, five bars, a saddle and a handlebar. */
function bicycle(z: Zone, p: Stand): void {
  const wheel = (s: Surface, on: Frame, o: number): void => { const n = 9, ring = (r: number): Point[] => Array.from({ length: n }, (_, k) => { const a = k / n * 2 * Math.PI; return on([0, .54 + Math.sin(a) * r, o + Math.cos(a) * r]); }), [a, b] = [ring(.56), ring(.4)]; for (let k = 0; k < n; k++) { const j = (k + 1) % n; flat(s, [a[k], a[j], b[j], b[k]]); flat(s, [b[k], b[j], a[j], a[k]]); } };
  const rod = (s: Surface, on: Frame, a: readonly [number, number], b: readonly [number, number]): void => { const w = .045, q = ([u, o]: readonly [number, number], r: number, d: number): Point => on([r, u + d, o]); flat(s, [q(a, 0, w), q(b, 0, w), q(b, w, -w), q(a, w, -w)]); flat(s, [q(a, -w, -w), q(b, -w, -w), q(b, 0, w), q(a, 0, w)]); };
  made(z, 'Bicycle', p, ['wheels', 'rubber', (s, on) => { wheel(s, on, -.82); wheel(s, on, .86); box(s, on, [-.11, .11], [1.46, 1.54], [-.64, -.2], [0, 1, 3, 4]); box(s, on, [-.42, .42], [1.6, 1.66], [.4, .46], [0, 2, 4]); }],
    ['', 'teal', (s, on) => { for (const [a, b] of [[[.46, -.1], [1.5, -.4]], [[1.26, -.36], [1.34, .52]], [[.46, -.1], [1.12, .6]], [[.54, -.82], [1.26, -.36]], [[.54, .86], [1.62, .46]]] as const) rod(s, on, a, b); }]);
}

// ---- the beach -----------------------------------------------------------------------------------------------------
function beach(z: Zone): void {
  // three concessions, each of one colour: two rows of parasols along the wall, two loungers under each (and the kiosks' parasols)
  const places = (from: number): Stand[] => [6.6, 11.6].flatMap(d => Array.from({ length: 8 }, (_, i): Stand => sand(from + i * 4.9, d)));
  const all = [['canvas', 48], ['canvas-teal', 108], ['canvas-coral', 170]] as const;
  const shade = KIOSKS.flatMap(i => [-6.4, 6.4].map(d => lifted(at(gap(i) + d, 4.6), WALK)));
  for (const [canvas, from] of all) z.repeat(from < 50 ? places(from).concat(shade) : places(from), (q, p) => q.turned('Parasol', canvas, [p[0], p[2]], [[2.3, 3.2], [2.3, 3.5], [.06, 4.3]], { y: p[1], sides: 8, ...SEEN }));
  z.repeat(all.flatMap(([, from]) => places(from)).concat(shade), (q, p) => q.turned('Parasol pole', 'rail-white', [p[0], p[2]], [[.07, -.2], [.07, 4.27]], { y: p[1], sides: 4, ...SEEN }));
  z.repeat(all.flatMap(([, from]) => places(from)), (q, p) => {
    made(q, 'Lounger', p, ['', 'white', (s, on) => { for (const r of [-1.3, 1.3]) { box(s, on, [r - .46, r + .46], [.3, .52], [-.4, 2], OPEN); for (const o of [-.9, 1.5]) box(s, on, [r - .4, r + .4], [-.2, .31], [o, o + .14], WALLS); body(s, ([[-.46, .3, -1.35], [.46, .3, -1.35], [.46, .3, -.4], [-.46, .3, -.4], [-.46, 1.15, -1.35], [.46, 1.15, -1.35], [.46, .52, -.4], [-.46, .52, -.4]] as const).map(([a, u, o]) => on([a + r, u, o])), OPEN); } }]);
  });
  // the bathing cabins against the wall, the lifeguards' tower, boards for hire, boats drawn up
  z.repeat(Array.from({ length: 12 }, (_, i) => sand(226 + i * 3, 2.2)), (q, p) => made(q, 'Cabin', p,
    ['', 'white', (s, on) => { box(s, on, [-1.3, 1.3], [-.2, 2.9], [-1.4, 1.4], [1, 2, 3]); body(s, ([[-1.3, 2.9, 1.3], [1.3, 2.9, 1.3], [1.3, 2.9, 1.4], [-1.3, 2.9, 1.4], [0, 4.1, 1.3], [0, 4.1, 1.3], [0, 4.1, 1.4], [0, 4.1, 1.4]] as const).map(c => on(c)), [2]); }],
    ['roof', 'roof-pale', (s, on) => { for (const k of [-1, 1]) body(s, ([[0, 4.02, -1.6], [k * 1.6, 2.62, -1.6], [k * 1.6, 2.62, 1.75], [0, 4.02, 1.75], [0, 4.22, -1.6], [k * 1.6, 2.82, -1.6], [k * 1.6, 2.82, 1.75], [0, 4.22, 1.75]] as const).map(c => on(c)), [1, 2, 4]); }],
    ['door', 'canvas-teal', (s, on) => box(s, on, [-.7, .7], [.1, 2.7], [1.4, 1.54], [1, 2, 3, 4])]));
  made(z, 'Lifeguard tower', sand(212, 14), ['legs', 'timber', (s, on) => { for (const r of [-1.7, 1.7]) for (const o of [-1.7, 1.7]) box(s, on, [r - .13, r + .13], [-.3, 2.5], [o - .13, o + .13], [1, 2, 3]); box(s, on, [-2.3, 2.3], [2.45, 2.65], [-2.3, 2.3], [0, 1, 2, 3, 5]); body(s, ([[-.6, -.1, 4.4], [.6, -.1, 4.4], [.6, .1, 4.5], [-.6, .1, 4.5], [-.6, 2.5, 2.2], [.6, 2.5, 2.2], [.6, 2.65, 2.35], [-.6, 2.65, 2.35]] as const).map(c => on(c)), [1, 2, 3]); }],
    ['', 'white', (s, on) => { box(s, on, [-1.6, 1.6], [2.65, 5.2], [-1.9, .9], WALLS); box(s, on, [-2.3, 2.3], [5.2, 5.42], [-2.4, 2]); for (const r of [-2.25, 2.25]) box(s, on, [r - .05, r + .05], [3.7, 3.82], [-2.2, 2.25], [1, 3, 4]); for (const r of [-2.25, 2.25]) box(s, on, [r - .05, r + .05], [2.65, 3.7], [2.15, 2.25], [1, 2, 3]); }], ['glass', 'glass-dark', (s, on) => box(s, on, [-1.75, 1.75], [3.6, 4.8], [-1.2, 1.05], [1, 2, 3])]);
  made(z, 'Board rack', sand(163, 4.6), ['', 'timber', (s, on) => { for (const r of [-4.2, 4.2]) box(s, on, [r - .1, r + .1], [-.2, 2.3], [-.1, .1], [1, 2, 3]); box(s, on, [-4.2, 4.2], [2.1, 2.3], [-.1, .1], [2, 4]); }]);
  for (const [k, paint] of ['hull', 'hull-sea'].entries()) z.repeat([0, 1, 2, 3].map((i): Stand => { const p = sand(163, 4.6), [x, y, q] = framed(p)([-3.5 + (i * 2 + k), 0, 0]); return [x, y, q, p[3]]; }), (q, p) => made(q, 'Board', p, ['', paint, (s, on) => flat(s, ([[-.22, 0], [.22, 0], [.46, .9], [.5, 2.2], [.36, 3.3], [0, 4], [-.36, 3.3], [-.5, 2.2], [-.46, .9]] as const).map(([r, u]) => on([r, u, .75 - u * .2])))]));
  z.repeat([sand(292, 9, 24), sand(299, 10.5, 24), sand(306, 9, 24)], (q, p) => made(q, 'Skiff', p, ['', 'hull', (s, on) => hull(s, on, .75)], ['inside', 'timber-pale', (s, on) => hull(s, on, .6, true)]));
  // (wet sand in the gully between the park's beach and this one, and a little under the corner of the wall: the sea showed through)
  const wet = surface(), dry = surface(), rows: readonly (readonly Point[])[] = [[[-112.4, -3.14, 31], [-113.6, -3.55, 30.8], [-117, -4.75, 30]], [[-112.4, -3.12, 34], [-113.8, -3.55, 33.5], [-117.6, -4.75, 32]], [[-112.4, -3.06, 38.4], [-114.6, -3.55, 36.4], [-119, -4.75, 33.6]], [[-115.4, -3.05, 38.4], [-117.1, -3.55, 37], [-121, -4.75, 34.6]], [[-119, -3.5, 38], [-119.3, -3.6, 37.6], [-123.5, -4.9, 35.4]]];
  for (let i = 0; i < 4; i++) for (const [k, s] of [dry, wet].entries()) flat(s, [rows[i][k], rows[i][k + 1], rows[i + 1][k + 1], rows[i + 1][k]]);
  const corner = surface(); flat(corner, [[-104.4, -2.77, 52.6], [-109.6, -2.79, 54.4], [-109.6, -2.79, 56], [-104.4, -2.77, 54.4]]);
  // (each in the group and under the name of the sand it belongs to: so the ink takes them for one shape and draws no line between)
  for (const [group, name, paint, s] of [['West beach', 'West beach', 'wet-sand', wet], ['West beach', 'West beach', 'sand', dry], ['Coast', 'Town beach', 'sand', corner]] as const) {
    const at = z.plan.groups.find(g => g.nm === group); if (at) z.plan.put(at.id, name, paint, s, SEEN);
  }
  // (rocks where the beach runs out against the cape)
  z.repeat([[357, 6, 40, 1.1], [358.5, 11, 130, 1.5], [357, 16.5, 250, 1.25], [358.5, 22, 10, 1.7], [356, 27, 160, 1.2]].map(([s, d, turn, size]): Stand => [...sand(s, d, turn), size]), (q, p) => made(q, 'Shore rock', p, ['', 'rock', (s, on) => body(s, ([[-2.4, -2.5, -1.8], [2, -2.5, -2.1], [2.5, -2.5, 1.7], [-1.9, -2.5, 2.2], [-1.3, 1.1, -1], [1.1, 1.7, -.9], [1.2, .9, .8], [-1, .6, 1.1]] as const).map(c => on(c)), OPEN)]));
  // the bathing water: buoys of one colour in a line, and a raft before the hotel
  const line = C.offset(BEACH_WALL, 41, 'right'), m = C.distances(line), far: Stand[] = []; for (let s = 40; s < C.lengthOf(line) - 60; s += 7.5) { const p = C.pointAt(line, s, m); far.push([p[0], SEA, p[2]]); }
  z.repeat(far, (q, p) => q.turned('Buoy', 'canvas-coral', [p[0], p[2]], [[.5, -.2], [.6, .3], [.02, .9]], { y: p[1], sides: 6, ...SEEN }));
  made(z, 'Raft', lifted(at(215, -58), SEA), ['', 'deck-pale', (s, on) => box(s, on, [-3.6, 3.6], [.5, .75], [-2.8, 2.8], OPEN)], ['float', 'white', (s, on) => box(s, on, [-3.3, 3.3], [-.3, .5], [-2.5, 2.5], WALLS)]);
}
/** A flat face, its corners against the clock from where it is seen. */
function flat(s: Surface, q: readonly Point[]): void { const f = s.positions.length / 3, n = normal(q[0], q[1], q[2]); for (const p of q) { s.positions.push(...p); s.normals.push(n[0], n[1], n[2]); s.uvs.push(p[0], p[2]); } for (let i = 1; i + 1 < q.length; i++) s.indices.push(f, f + i, f + i + 1); }
const normal = (a: Point, b: Point, c: Point): number[] => { const u = [0, 1, 2].map(i => b[i] - a[i]), v = [0, 1, 2].map(i => c[i] - a[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1; return n.map(w => w / l); };
/** The hull of an open boat 7 m long on the sand, its bow out; or the floor in it. */
function hull(s: Surface, on: Frame, rim: number, floor = false): void {
  const plan: readonly (readonly [number, number])[] = [[-.95, -3.4], [.95, -3.4], [1.25, 0], [.9, 2.2], [0, 3.7], [-.9, 2.2], [-1.25, 0]], k = floor ? .86 : 1, top = plan.map(([r, o]) => on([r * k, floor ? rim : rim + Math.max(0, o) * .11, o * k])), foot = plan.map(([r, o]) => on([r * .55, -.05, o * .82]));
  if (floor) { flat(s, [...top].reverse()); return; }
  top.forEach((p, i) => { const j = (i + 1) % top.length; flat(s, [foot[i], foot[j], top[j], p]); flat(s, [p, top[j], foot[j], foot[i]]); });
}

// ---- the town ------------------------------------------------------------------------------------------------------
/** A round tree at a place behind the wall, its foot a little in the ground. */
const tree = (z: Zone, along: number, behind: number, rise: number): void => { const [x, y, q] = at(along, behind); z.round([x, y - .3, q], rise, Math.round(along * 37) % 360); };
function town(z: Zone, { plan, town: stock }: Site): void {
  // the front row: one line of fronts 25 m behind the wall, higher and higher to the hotel, then down towards the cape; trees in its gaps
  stock.stand('slab flats', at(104, 35)); stock.stand('stepped flats', at(147, 35)); hotel(plan.zone('Hotel'), 'Hotel', at(213, 46));
  stock.stand('bow flats', at(272, 36)); stock.stand('small flats', at(302, 32.8)); stock.stand('tall villa', at(350, 34));
  for (const [s, off, rise] of [[81, 34, 11], [126.5, 34, 11], [124.5, 45, 10], [170, 34, 11], [168, 45, 10], [253, 34, 10], [291, 34, 8.4], [290, 45, 9]] as const) tree(z, s, off, rise);
  // and before them all a row of round trees along the pavement, each between two of the pines
  for (let s = 87.5; s < 350; s += EACH) if (Math.abs(s - 213) > 20) tree(z, s, 21.4, 8.4);
  made(z, 'Hotel name', [...framed(at(213, 46) as unknown as Place)([-8, 0, 9.2]), at(213, 46)[3]], ['', 'letter-white', (s, on) => word(s, on, 36.6, 5)]);
  // a small park in the last gap: eight trees in two rows
  for (const s of [318, 323, 328, 333]) for (const d of [31, 38]) tree(z, s, d, 8.4);
  // villas behind it, where one sees between the fronts and over them: each in a garden of its own, with a tree before its neighbour's and one under its terrace
  const VILLAS = ['long villa', 'court villa', 'crossed villa', 'stepped villa', 'tall villa'] as const, built: Spot[] = [];
  for (const row of [[[86, 110, 2, 12], [105, 113, 3, 0], [124, 110, 1, 0], [144, 106, 4, 0], [164, 104, 0, 0]], [[246, 104, 3, 0], [266, 106, 0, 0], [290, 106, 4, 0], [312, 100, 1, 5], [334, 91, 0, 8], [357, 79, 2, 22]], [[280, 65, 1, 0], [306, 66, 3, 6], [332, 64, 2, 0]]] as const) {
    const places = row.map(([s, off, , turn]) => at(s, off, turn, .2)); built.push(...places);
    row.forEach(([, , kind], i) => {
      const p = places[i], next = places[i + 1], [x, , q] = framed(p as unknown as Place)([i % 2 ? -8.5 : 6.5, 0, 15]); stock.stand(VILLAS[kind], p); bush(z, x, q, 9.5 - i % 2); if (next) bush(z, (p[0] + next[0]) / 2, (p[2] + next[2]) / 2, 7.4 + i % 3 * .8);
    });
  }
  const band = (from: number, to: number, near: number, far: number): C.Curve => { const way = C.part(BEACH_WALL, from, to); return C.curve([...C.offset(way, near, 'left').points, ...C.offset(way, far, 'left').points.slice().reverse()], true); };
  // (gardens and thickets between the houses; over them the slope is all but overgrown, up to the woods)
  for (const { light, dark } of [scattered([band(76, 180, 88, 124), band(236, 361, 62, 122)], ground, built), scattered([band(236, 372, 124, 190)], ground, built, { every: 11, size: [1, 1.8], dense: .72 })]) { stock.stand('bushes', ...light); stock.stand('dark bushes', ...dark); }
}
/** A round tree on the slope, its foot a little in the ground. */
const bush = (z: Zone, x: number, q: number, rise: number): void => { const [a, , b] = short([x, 0, q]); z.round([a, Math.round(ground(a, b) * 10) / 10 - .3, b], rise, Math.round(a * 7) % 360); };
/** HOTEL in plain bars, for a roof three hundred metres off: only their fronts. */
function word(s: Surface, on: Frame, foot: number, high: number): void {
  const bar = (r: number, w: number, u: number, h: number): void => { box(s, on, [r, r + w], [foot + u * high, foot + (u + h) * high], [-.3, .3], [2]); }, t = high * .2, W = high * .72; let r = -2.42 * high;
  const post = (x: number): void => bar(r + x, t, 0, 1), beam = (u: number, w = W): void => bar(r, w, u, .2), next = (w = W): void => { r += w + high * .22; };
  post(0); post(W - t); beam(.4); next(); post(0); post(W - t); beam(0); beam(.8); next(); beam(.8); post(W / 2 - t / 2); next(); post(0); for (const u of [0, .4, .8]) beam(u, W * .9); next(W * .9); post(0); beam(0, W * .9);
}

// ---- the cape ------------------------------------------------------------------------------------------------------
function cape(z: Zone, { town: stock }: Site): void {
  // the lighthouse on its tip, white under a red cap, with the keeper's house
  const [x, y, q] = [-251, 14.6, -165], ring = (part: string, paint: string, outline: readonly (readonly [number, number])[], sides = 10): void => z.turned(`Lighthouse${part}`, paint, [x, q], outline, { y, sides, ...SEEN });
  ring(' foot', 'stone-pale', [[4.8, -5], [4.5, 1], [3, 1]]); ring('', 'white', [[3.3, 1], [2.2, 19]]); ring(' gallery', 'white', [[2.1, 18.4], [3.6, 19.5], [3.6, 20.5], [3.4, 20.5], [3.4, 19.9], [1.7, 19.9]]); ring(' glass', 'glass-dark', [[1.8, 19.85], [1.8, 23.2]], 8); ring(' cap', 'roof-clay', [[1.7, 23.1], [2.4, 23.1], [2.4, 23.4], [.1, 25.6]], 8);
  made(z, 'Keeper house', [-263, 17.4, -158, 78], ['', 'white', (s, on) => { box(s, on, [-6, 6], [-3, 4.4], [-4, 4], WALLS); for (const k of [-1, 1]) body(s, ([[k * 5.9, 4.4, -4], [k * 6, 4.4, -4], [k * 6, 4.4, 4], [k * 5.9, 4.4, 4], [k * 5.9, 7, 0], [k * 6, 7, 0], [k * 6, 7, 0], [k * 5.9, 7, 0]] as const).map(c => on(c)), [k > 0 ? 1 : 3]); }],
    ['roof', 'roof-clay', (s, on) => { for (const k of [-1, 1]) body(s, ([[-6.5, 4.1, k * 4.6], [6.5, 4.1, k * 4.6], [6.5, 7, 0], [-6.5, 7, 0], [-6.5, 4.35, k * 4.6], [6.5, 4.35, k * 4.6], [6.5, 7.3, 0], [-6.5, 7.3, 0]] as const).map(c => on(c)), [0, 4]); }], ['window', 'glass-dark', (s, on) => { for (const r of [-3.6, 0, 3.6]) box(s, on, [r - .7, r + .7], [1.4, 3.3], [4, 4.16], [2]); }]);
  // the street's last turn: a round place with a few cars, and a roofed deck from which one watches the waves
  z.turned('Turning place', 'road', [-299, -76], [[11.4, .8], [0, .8]], { sides: 16, ...SEEN }); z.turned('Turning place kerb', 'kerb', [-299, -76], [[11.9, -3], [11.9, .96], [11.3, .96]], { sides: 16, ...SEEN });
  stock.park(...[122, 236].map((a): Stand => [-299 + Math.sin(a * Math.PI / 180) * 7, .82, -76 - Math.cos(a * Math.PI / 180) * 7, a]));
  made(z, 'Surf lookout', [-284.5, .9, -79, 80], ['', 'deck-pale', (s, on) => box(s, on, [-5, 5], [-3, .1], [-3, 3.4], OPEN)], ['roof', 'white', (s, on) => { box(s, on, [-5.2, 5.2], [4.2, 4.45], [-3.2, 3.6]); for (const r of [-4.6, 4.6]) for (const o of [-2.6, 3]) box(s, on, [r - .1, r + .1], [.1, 4.2], [o - .1, o + .1], [1, 2]); box(s, on, [-4.9, 4.9], [1.6, 1.74], [3.2, 3.3], [0, 2, 4]); }]);
  // the way from there along the cliff up to the lighthouse, on a low wall towards the bay
  const way = C.curve([[-295.4, .8, -87.4], [-285, 1.3, -102], [-278.4, 4.3, -110.4], [-277, 12, -122], [-272, 16, -131], [-267.6, 20.3, -141], [-261.6, 20.3, -149.6], [-259.2, 19.3, -152.6], [-255, 15.8, -157.8]]), s = surface();
  const [hill, bay] = (['left', 'right'] as const).map(side => C.offset(way, 1.1, side).points), up = (p: Point, by: number): Point => [p[0], p[1] + by, p[2]];
  for (let i = 0; i + 1 < bay.length; i++) { flat(s, [up(bay[i], .1), up(bay[i + 1], .1), up(hill[i + 1], .1), up(hill[i], .1)]); flat(s, [up(bay[i], -1.6), up(bay[i + 1], -1.6), up(bay[i + 1], .1), up(bay[i], .1)]); }
  z.put('Cliff path', 'stone-pale', s, SEEN);
  // villas over the bay, and low scrub along the cliff and up its back, as the wind leaves it
  const built = [['stepped villa', -296, -110, 142], ['long villa', -326, -96, 148], ['crossed villa', -307, -139, 118]] as const;
  for (const [kind, vx, vz, faces] of built) stock.stand(kind, [vx, Math.round(ground(vx, vz)), vz, faces]);
  bush(z, -290, -127, 8); bush(z, -301, -156, 8);
  const slope = C.curve([[-290, 0, -94], [-279, 0, -97], [-271, 0, -118], [-256, 0, -140], [-246, 0, -154], [-242, 0, -176], [-262, 0, -184], [-296, 0, -178], [-304, 0, -160], [-288, 0, -146], [-288, 0, -128], [-282, 0, -114]], true), steep = (px: number, pq: number): boolean => Math.hypot(ground(px + 2, pq) - ground(px - 2, pq), ground(px, pq + 2) - ground(px, pq - 2)) > 4.2;
  const { light, dark } = scattered([slope], ground, built.map(([, vx, vz, faces]): Stand => [vx, 0, vz, faces]), { every: 6, size: [.4, .8], dense: .6, clear: (px, pq) => steep(px, pq) || C.reach(way, px, pq).distance < 4.4 || Math.hypot(px + 251, pq + 165) < 11 || Math.hypot(px + 263, pq + 158) < 10 });
  stock.stand('bushes', ...light); stock.stand('dark bushes', ...dark);
}
