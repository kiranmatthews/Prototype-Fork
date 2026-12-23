import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import type { Stand, Zone } from '../../parkKit/plan';
import { painted, shore } from '../../parkKit/shore';
import { surface, type Rib } from '../../parkKit/surfaces';
import { crest, net } from '../../parkKit/wave';
import type { Channels } from './channels';
import { turtle } from './turtle';
import { TURTLE, HULL, FORUM_SHORE, MOUTHS, BATHS, SEA, bank, bed, pro, xz, type XZ } from './lines';
import { slipway } from './pier';
import { rock } from './props/beach';
import { lounger, parasol } from './props/street';
import { box, framed, type Place } from './props/town';
import type { Site } from './site';

// THE BATHS: the tidal pools the town drained for the week, one basin that winds through the whole park: its outer bank from end to
// end, its bed, the shores of the three islands in it (the turtle, the forum, the long boat), and the breakwater, the wave its northern
// bank stands up into. Its walls are the town's pale concrete, tiled in one blue line under their coping; its floor is pool green, and a
// deeper green where it lies deeper.

export function baths(site: Site, { channel }: Channels): void {
  const { plan } = site;
  const z = plan.zone('Baths'), depth = (p: Point): number => p[1] - bed(p[0], p[2]), to = (_: number, p: Point): number => bed(p[0], p[2]);
  // (the coping of its first and of its last stretch goes on up the storm channel: one coping from the west landing to the breakwater)
  const outer = shore(z, 'Baths', BATHS, { down: 'right', to, lid: ([x, , q]) => x < -70 && q > -84 && q < -48 ? slipway(x, q) : null, foot: (_, p) => Math.max(.6, depth(p) * .9), steepest: 78, divide: null, mouths: Object.values(MOUTHS), mouthPaint: 'pool-floor', gaps: [{ at: xz(pro(89.4)), width: 11 }, { at: [-75.7, -73], width: 13 }],
    lead: C.part(channel.left, C.lengthOf(channel.left) * .07, 1e3), tail: C.reverse(C.part(channel.right, C.lengthOf(channel.right) * .06, 1e3)),
    paint: () => ['tile', 'poured'] });
  // THE TURTLE lies in it: its whole outline is one coping, laid back at the nose, the tail and the hind flippers
  const t = turtle(plan.zone('Turtle'), 'The Turtle', { at: TURTLE.at, way: TURTLE.way, y: 0, size: TURTLE.size });
  const rim = shore(z, 'Turtle shore', t.lip, { down: 'out', to, foot: (_, p) => Math.max(.5, depth(p) * .84), divide: null, mouths: t.mouths.map(m => ({ ...m, at: [m.at[0], m.at[1]] as XZ })), least: 1.6, mouthPaint: 'pool-wall', paint: () => ['tile', 'pool-wall'] });
  // THE FORUM's shore: stone, with point bars let into its low western side where one rides up on it
  const isle = shore(z, 'Forum shore', FORUM_SHORE, { down: 'out', to, foot: (_, p) => Math.max(.8, depth(p) * .9), steepest: 78, divide: null, gaps: [{ at: xz(pro(111)), width: 9 }], mouthPaint: 'concrete-mid', mouths: [
    { at: [-5.6, -30.6], width: 10, ease: 5, steepest: 30, foot: 5, crown: 3.4 }, { at: [-22, -50], width: 11, ease: 5, steepest: 28, foot: 5, crown: 3.4 }, { at: [-37.6, -66.4], width: 6, ease: 4, steepest: 30, foot: 5, crown: 3.4 },
    { at: [37.3, -68.9], width: 11, ease: 5, steepest: 33, foot: 7, crown: 1.4 },
  ], paint: () => ['tile', 'bath-stone'] });
  // THE LONG BOAT: a boat-shaped spine of timber whose two gunwales are its copings
  const canoe = shore(z, 'Long Boat hull', HULL, { down: 'out', to, foot: (_, p) => depth(p) * .85, band: .5, divide: null, paint: () => ['deck-pale', 'timber'] });
  z.ground('Long Boat', 'deck', HULL, [], { spacing: 2 });
  // its bed: the shallow and the deep part meet along two drawn lines
  const cut = (a: XZ, b: XZ, bow: number) => {
    const p = C.corner(isle.foot, a), e = C.corner(outer.foot, b), long = Math.hypot(e[0] - p[0], e[2] - p[2]), u = (e[0] - p[0]) / long, v = (e[2] - p[2]) / long, off = (m: number): number => bow * Math.sin(C.clamp(m / long, 0, 1) * 2 * Math.PI);
    const line = C.curve(Array.from({ length: 17 }, (_, i): Point => { const m = long * i / 16, x = p[0] + u * m - v * off(m), q = p[2] + v * m + u * off(m); return [x, bed(x, q), q]; }));
    return { line, over: (x: number, q: number): number => u * (q - p[2]) - v * (x - p[0]) - off(u * (x - p[0]) + v * (q - p[2])) };
  }, west = cut([-34, -76], [-58, -90], 3.4), east = cut([48, -34], [46.4, -9], -2.6);
  painted(z, 'Baths', { closed: true, points: outer.foot.points }, [rim.foot, isle.foot, canoe.foot], { spacing: (x, q) => q < -70 ? x > -44 ? 8 : 3.6 : x > 3 && x < 46 && q > -36 ? 2 : 3, finest: 2, lines: [west.line, east.line], relief: (x, q) => bed(x, q) },
    (x, q) => q < -70 && west.over(x, q) > 0 || x > 44 && east.over(x, q) < 0 || x > 44 && q < -60 ? 'pool-deep' : 'pool-floor');
  // and a drain at each of its lowest places: a grate in its ring, flat under the wheels
  z.repeat([[-66, 22], [-62, 40], [-44, 36], [-3, 24], [-43, -50], [-30, -38], [57, -40], [57, -5]].map(([x, q]) => [x, bed(x, q), q]), (d, [x, y, q]) => {
    d.turned('Drain', 'concrete-dark', [x, q], [[.7, 0], [.66, .035], [.48, .035]], { y, sides: 14, solid: false, shadow: false }); d.turned('Drain grate', 'dark', [x, q], [[.48, .03], [0, .031]], { y, sides: 14, solid: false, shadow: false });
  });

  // THE BREAKWATER: what stands behind the lip of the northern bank, a long white shell of concrete that leans in over the walk, and is thrown right over the lip where it ends at the arena
  const lip = bank([-75, -78], [71.9, -59.5]), along = (x: number, q: number): number => C.reach(lip, x, q).s, long = C.lengthOf(lip), sea = plan.zone('Breakwater');
  const foot = crest(sea, 'Breakwater', lip, { to: bed(0, -90), sea: SEA, crest: (_, p) => 1.1 + Math.max(0, p[1] - 2) * .34, curl: { from: along(54, -96), to: along(71, -64.5), radius: 5, turn: 195, ease: 8 },
    back: (t, p) => C.lerp(1.7, 3 + (p[1] - SEA) * 1.05, C.smooth((t * long - 128) / 14)), paint: { back: 'white' } });
  sunSteps(sea, lip);
  bathing(plan.zone('Bathing'), lip);
  // (its eastern end, where no sun comes, is held by armour stones)
  armour(sea, C.part(foot, C.lengthOf(foot) - 62, C.lengthOf(foot) - 8));
}

/** THE SUN STEPS: where the breakwater looks out to sea the town lies in the sun. A walk goes round from the landing at the pier's foot,
 * and from it long level terraces come down to the water, .76 from one to the next; under the highest part of the wave three more go up.
 * Each begins and ends in nothing against the wall, as the lines of a map run together at a cliff. [its height, the metres along the lip
 * it begins and ends at, how wide it is], from the wall outwards. */
const WALK = .06, STEP = .76, TIERS = ([[3, 90, 122, 2.2], [2, 84, 126, 2.2], [1, 78.5, 126, 2.2], [0, -20, 130, 3.2], [-1, 18, 130, 2.3], [-2, 22, 130, 2.3], [-3, 26, 130, 2.3], [-4, 30, 134, 2.3], [-5, 34, 134, 3.2]] as const).map(([k, from, till, wide]) => ({ y: WALK + k * STEP, from, till, wide }));
function sunSteps(z: Zone, lip: Curve): void {
  // (every terrace begins and ends at one of these, or the wall over it would stand open at its foot)
  const at = C.distances(lip), stations = [1.9, 8, 14, 18, 22, 26, 30, 34, 39, 44, 50, 55.5, 61, 67, 73, 78.5, 84, 90, 95.5, 101.5, 107, 113, 118, 122, 126, 130, 134];
  const normal = (s: number): XZ => { const a = C.pointAt(lip, s - 3, at), b = C.pointAt(lip, s + 3, at), l = Math.hypot(b[0] - a[0], b[2] - a[2]); return [(b[2] - a[2]) / l, (a[0] - b[0]) / l]; };
  const spot = (s: number, q: number, y: number): Point => { const p = C.pointAt(lip, s, at), n = normal(s); return [p[0] + n[0] * q, y, p[2] + n[1] * q]; };
  const wide = (i: number, s: number): number => TIERS[i].wide * C.smooth((s - TIERS[i].from) / 15) * C.smooth((TIERS[i].till - s) / 15);
  const edge = (i: number, s: number): number => { let q = .3 + 2.1 * C.smooth(s / 9); for (let k = 0; k <= i; k++) q += wide(k, s); return q; };
  const stand = (s: number, q: number, y: number): Place => { const p = spot(s, q, y), n = normal(s); return [...p, Math.atan2(n[0], -n[1]) * 180 / Math.PI]; };
  TIERS.forEach(({ y, from, till }, i) => {
    const run = stations.filter(s => s >= from && s <= till), last = (s: number): boolean => TIERS.every((_, k) => k <= i || wide(k, s) < .02);
    z.put(`Sun terrace ${i % 2}`, 'concrete', net(run.map(s => [spot(s, edge(i, s), y), spot(s, edge(i - 1, s) - .15, y)]), -1, (c, r) => [run[c], r * 2.4]));
    z.put('Sun terrace', 'stone-pale', net(run.map(s => [spot(s, edge(i, s), last(s) ? SEA - 1.2 : y - STEP - .25), spot(s, edge(i, s), y)]), -1, (c, r) => [run[c], r]));
  });
  // (one walks down between them by smaller steps, with a rail beside, and into the sea by a ladder: at equal distances)
  const FLIGHTS = [44, 67, 90, 113], SEAT = TIERS.length - 1, water = TIERS[SEAT].y;
  z.repeat(FLIGHTS.flatMap(s => TIERS.slice(0, -1).flatMap((_, i) => wide(i, s) > 1.3 || i > 2 ? [stand(s, edge(i, s), TIERS[i + 1].y)] : [])), (q, p) => {
    const at = framed(p as Place), top = surface(), side = surface(); for (const [u, o] of [[STEP * 2 / 3, .5], [STEP / 3, 1]] as const) { box(top, at, [-1.1, 1.1], [0, u], [o - .5, o], [4]); box(side, at, [-1.1, 1.1], [0, u], [o - .5, o], [1, 2, 3]); }
    q.put('Flight', 'concrete', top); q.put('Flight', 'stone-pale', side);
  });
  z.repeat(FLIGHTS.map(s => stand(s, edge(3, s), WALK)), (q, p) => {
    const at = framed(p as Place), high = (o: number): number => 1.5 - .392 * C.clamp(o, 0, 9.7), pipe = (...own: [number, number][]): void => q.tube('Flight rail', 'rail-white', C.curve(own.map(([u, o]) => at([1.3, u, o]))), .06, { sides: 3, solid: false });
    pipe([1.5, -1], [1.5, 0], [high(9.7), 9.7], [high(9.7), 10.6]); for (const [o, foot] of [[-.9, 0], [2.6, -1], [6.4, -3], [10.5, -5]]) pipe([high(o), o], [foot * STEP, o]);
  });
  const DECKS = [55.5, 101.5].map(s => stand(s, edge(SEAT, s), water));
  z.repeat(DECKS, (q, p) => {
    const at = framed(p as Place), top = surface(), wood = surface(); box(top, at, [-6.6, 6.6], [0, .14], [-2.6, 4.6], [4]); box(wood, at, [-6.6, 6.6], [-.3, .14], [-2.6, 4.6], [0, 1, 2, 3, 5]); for (const r of [-6, -2, 2, 6]) box(wood, at, [r - .16, r + .16], [-2.6, -.3], [4, 4.3], [0, 1, 2, 3]);
    q.put('Bathing deck', 'deck', top); q.put('Bathing deck', 'timber', wood);
  });
  const upon = (rs: readonly number[], o: number): Stand[] => DECKS.flatMap(p => rs.map((r): Stand => [...framed(p as Place)([r, .14, o]), p[3]]));
  z.repeat(upon([-4.9, -2.7, 2.1, 4.3], .6), (q, p) => lounger(q, 'Lounger', p as Place, { one: true })); z.repeat(upon([-3.8, 3.2], -.15), (q, p) => parasol(q, 'Parasol', p as Place, { base: false }));
  z.repeat([...[44, 67, 78.5, 90, 113].map(s => stand(s, edge(SEAT, s), water)), ...DECKS.map((p): Place => [...framed(p)([0, .14, 4.6]), p[3]])], (q, p) => ladder(q, 'Sea ladder', p as Place));
  sluice(z, stand(15.6, edge(3, 15.6), WALK));
}
/** A bather's ladder of steel: its place is the edge, and it faces the water. Its two rails are bent over the edge into a round grip; its foot
 * hangs `down` under the edge and stands `out` from it (more before a wall that comes forward at its foot). */
function ladder(z: Zone, name: string, place: Place, down = 2.6, out = 0): void {
  const at = framed(place), rungs = surface(), lean = (u: number): number => .22 - out * Math.min(0, u) / down;
  for (let u = -.4; u > .2 - down; u -= .56) box(rungs, at, [-.42, .42], [u - .07, u], [lean(u) - .12, lean(u) + .14], [2, 4]);
  for (const r of [-.42, .42]) z.tube(name, 'coping', C.curve(([[-down, lean(-down)], ...(out ? [[-.05, .22]] : []), [1.25, .22], [1.6, -.02], [1.6, -.46], [1.25, -.7], [0, -.7]] as [number, number][]).map(([u, o]) => at([r, u, o]))), .06, { sides: 4, solid: false });
  z.put(`${name} rungs`, 'coping', rungs, { solid: false });
}
/** WHAT ONE BATHES WITH: this is a swimming place eleven months a year. It stands in the corners where nobody rides. */
function bathing(z: Zone, lip: Curve): void {
  // ladders down the walls: in the south-west corner, under the breakwater, before the Forum's western trees and its palms, in the inner corner
  z.repeat([[-68.05, .36, -41.75, 63], [-57.4, 1.99, -94.6, 157], [-27.1, 0, -55.1, 224], [9.4, 1.58, -31.26, 176], [.87, 1.46, -11.9, 263]], (q, p) => ladder(q, 'Bath ladder', p as Place, 2.75, 1.7));
  // slots through which the full bath runs over, in a row under its line of tile
  const under = (d: number, off: number): Rib => [d * .2126 + off, -d];
  for (const first of [529.6, 118]) for (let i = 0; i < 4; i++) z.loft('Overflow', 'glass-dark', C.part(BATHS, first + i * 2.7 - .96, first + i * 2.7 + .96), [under(.76, .04), under(1.06, .04)], { closed: false, faces: 'right', solid: false, shadow: false });
  // the lifeguard's chair on the ledge of the breakwater: the whole basin lies before it
  const c = C.reach(lip, -51.6, -96.4), up = framed([...C.pointAt(C.offset(lip, .72, 'left'), c.s), 169]), wood = surface();
  for (const r of [-1, 1]) { for (const o of [-1, 1]) z.tube('Lifeguard chair', 'white', C.curve([up([r * .86, 0, o * .56]), up([r * .52, 3.3, o * .4])]), .085, { sides: 4, solid: false }); box(wood, up, [r * .56 - .06, r * .56 + .06], [3.8, 3.92], [-.5, .5], [1, 2, 3, 4, 5]); }
  box(wood, up, [-.62, .62], [3.3, 3.42], [-.52, .52]); box(wood, up, [-.62, .62], [3.42, 4.6], [-.58, -.48], [0, 1, 2, 3, 4]); box(wood, up, [-.62, .62], [2.3, 2.4], [.5, .98]); for (const u of [.6, 1.5]) box(wood, up, [-.76, .76], [u, u + .1], [.5, .6], [0, 2, 4, 5]);
  z.put('Lifeguard chair', 'white', wood, { solid: false }); z.put('Lifeguard chair body', 'white', box(surface(), up, [-.9, .9], [0, 4.4], [-.62, .62], [0, 1, 2, 3, 4]), { visible: false, shadow: false });
  // life rings on their posts, by the ladders and on the walk behind the breakwater
  const by = (s: number, q: number, faces: number): Stand => { const p = C.pointAt(C.offset(lip, q, 'left'), s); return [p[0], WALK, p[2], faces]; };
  z.repeat([[10.7, 1.9, -32.2, 0], by(36, 3.3, 347), by(79, 3.3, 352)], (q, p) => {
    const at = framed(p as Place), post = surface(), board = surface(); box(post, at, [-.08, .08], [0, 2.9], [-.12, .04], [0, 1, 2, 3, 4]); box(board, at, [-.55, .55], [1.75, 2.85], [.04, .1]);
    q.put('Life ring post', 'dark', post); q.put('Life ring board', 'navy', board, { solid: false }); q.tube('Life ring', 'white', { closed: true, points: Array.from({ length: 8 }, (_, i) => at([Math.sin((i + .5) * Math.PI / 4) * .38, 2.3 + Math.cos((i + .5) * Math.PI / 4) * .38, .19])) }, .11, { sides: 3, solid: false });
  });
}
/** THE SLUICE in the sea wall opposite the pier: the tide comes in here, low down. A leaf of steel between two guides, and over it on the
 * walk the frame it hangs in, with its spindle and its hand wheel. Its place is the edge of the walk, and it faces the sea. */
function sluice(z: Zone, place: Place): void {
  const at = framed(place), steel = surface(), leaf = surface();
  for (const r of [-1.35, 1.35]) box(steel, at, [r - .14, r + .14], [-5.2, 2.7], [-.12, .16], [0, 1, 2, 3]); box(steel, at, [-1.6, 1.6], [2.7, 3], [-.2, .24]);
  box(leaf, at, [-1.21, 1.21], [-3.6, .7], [.02, .1], [0, 2, 4, 5]);
  z.put('Sluice frame', 'dark', steel); z.put('Sluice gate', 'steel', leaf); z.tube('Sluice spindle', 'coping', C.curve([at([0, .7, .06]), at([0, 3.7, .06])]), .06, { sides: 3, solid: false });
  z.tube('Sluice wheel', 'dark', { closed: true, points: Array.from({ length: 8 }, (_, i) => at([Math.sin(i * Math.PI / 4) * .55, 3.35, .06 + Math.cos(i * Math.PI / 4) * .55])) }, .055, { sides: 3, solid: false }); z.tube('Sluice wheel', 'dark', C.curve([at([-.55, 3.35, .06]), at([.55, 3.35, .06])]), .045, { sides: 3, solid: false });
}
/** Armour stones along the foot of a sea wall, in two rows. */
function armour(z: Zone, foot: Curve): void {
  const rows = [[1.2, SEA - 1.3], [4.6, SEA - .3]].flatMap(([d, y], k) => { const line = C.offset(foot, d, 'right'), at = C.distances(line), n = Math.floor(at[at.length - 1] / 3.7); return Array.from({ length: n }, (_, i): Stand => { const p = C.pointAt(line, (i + .3 + k * .5) * 3.7, at); return [p[0], y, p[2], (i * 137 + k * 71) % 360, .82 + (i * 7 + k * 3) % 5 * .09]; }); });
  for (const k of [0, 1]) z.repeat(rows.filter((_, i) => i % 2 === k), (q, p) => rock(q, `Armour ${k}`, p as Place, { size: 4.6, seed: 3 + k * 8, paint: 'rock', top: 'rock' }));
}
