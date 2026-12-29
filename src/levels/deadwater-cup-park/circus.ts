import { board, looseBoards } from '../../parkKit/boards';
import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import type { Stand, Zone } from '../../parkKit/plan';
import { ball, beam, flipped, moved } from '../../parkKit/shapes';
import { face, faced, pane, section, surface, tube, type Rib, type Surface } from '../../parkKit/surfaces';
import { net } from '../../parkKit/wave';
import { BEAK, MISS_DEADWATER, SEA_LION, THE_DIVER, bones, dolphin, greatDiver, guests, lastGuest, letterWide, plane, sawn, shark } from './circus-cast';
import { CIRCUS, DOOR, DOORSILL, FINALS, FINALS_TOP, LIP, SERPENT, TRACK, bed, deckY, polar } from './lines';
import { FELT, HOME, SEEN } from './props/props';
import { RIDE_FALLEN, RIDE_FISH, RIDE_SEAHORSE, RIDE_SNAIL } from './props/rides';
import { BOOMBOX, DECKS, DRUM, DRUM_RED, GULL, GULL_CROSS, SOFA, SPEAKERS, TABLE, bulbs, guardChair, sheet } from './props/ruin';
import type { Site } from './site';
import { RAD, dice, timber, underside, type XZ } from './works';

// THE SEA CIRCUS: where the finals are ridden. Two dolphins of plaster lean over the tank they once jumped in and hold a hoop between them; one of them still smiles. Round the tank, like a horseshoe, lie the stands:
// from the platform at the crown of the Serpent's first hump one drops straight in, or goes off to the left down to their gallery and round over all of it, to the judges. And next door the carousel, which still turns.

// ---- THE HORSESHOE: everything round the tank follows its lip. A place is `r` metres from the tank's middle line and `u` along: 0 is due south, 90 due west of its south end, then a metre for each up its
// west side, 110 due west of its north end, 200 due north. The lip lies at r 15.
const CX = CIRCUS.at[0], SOUTH: XZ = [CX, CIRCUS.at[1] + CIRCUS.long], NORTH: XZ = [CX, CIRCUS.at[1] - CIRCUS.long];
const shoe = (r: number, u: number): XZ => u <= 90 ? polar(SOUTH, r, 90 + u) : u <= 110 ? [CX - r, SOUTH[1] - (u - 90)] : polar(NORTH, r, 70 + u),
  outward = (u: number): number => u <= 90 ? 180 + u : u <= 110 ? 270 : 160 + u;
const stops = (from: number, to: number, step = 6): number[] => { const marks = [from, ...[90, 110].filter(m => m > from + .01 && m < to - .01), to];
  return marks.flatMap((a, i) => { const b = marks[i + 1]; if (b === undefined) return [a]; const n = a >= 90 && b <= 110 ? 1 : Math.max(1, Math.round((b - a) / step));
  return Array.from({ length: n }, (_, k) => a + (b - a) * k / n); }); };
const at = (r: number, u: number, y: number): Point => { const [x, q] = shoe(r, u); return [x, y, q]; };
const round = (r: number, from: number, to: number, y: number | ((u: number) => number), step = 6): Curve => ({ closed: false, points: stops(from, to, step).map(u => at(r, u, typeof y === 'number' ? y : y(u))) });
/** The same for what is carried along it: with a short first and last piece, so that its two ends stand square to the round. */
const square = (r: number, from: number, to: number, step = 6): Curve => ({ closed: false, points: [from, from + .2, ...stops(from, to, step).slice(1, -1), to - .2, to].map(u => at(r, u, 0)) });
/** A thing that is made at the tank's middle, looking out to the south: where it stands at `u`. */
const spot = (u: number, y = 0): Stand => [CX, y, u <= 90 ? SOUTH[1] : u <= 110 ? SOUTH[1] - (u - 90) : NORTH[1], outward(u)];

/** A slope between two lines that have as many corners: level where it begins below, round over its brink, in between as steep as it must be. Its columns, from its foot up. */
function sloped(foot: readonly Point[], brink: readonly Point[], low: number, crown: number, steps = [0, .35, .7, 1, 4 / 3, 5 / 3, 2]): Point[][] {
  return foot.map((a, i) => {
    const b = brink[i], run = Math.hypot(b[0] - a[0], b[2] - a[2]), high = b[1] - a[1]; let from = 1, to = 89;
    for (let k = 0; k < 30; k++) { const mid = (from + to) / 2; if (section(high, low, crown, mid).run > run) from = mid; else to = mid; }
    const s = section(high, low, crown, to), [la, lb] = s.stops; // (three parts: the curve at its foot, the straight, the round-over)
    return steps.map(t => { const q = s.at(t <= 1 ? la * t : t < 1.0001 ? lb : lb + (s.length - lb) * (t - 1)), k = q.x / s.run; return [a[0] + (b[0] - a[0]) * k, a[1] + q.y, a[2] + (b[2] - a[2]) * k] as Point; });
  });
}
/** (laid out by its own metres: so ply keeps its sheets) */
const metres = (columns: readonly (readonly Point[])[]) => {
  const run = columns.map(c => { const l = [0]; for (let r = 1; r < c.length; r++) l.push(l[r - 1] + Math.hypot(...[0, 1, 2].map(k => c[r][k] - c[r - 1][k]))); return l; }),
  mid = Math.floor(columns[0].length / 2), across = [0]; for (let c = 1; c < columns.length; c++) across.push(across[c - 1] + Math.hypot(...[0, 1, 2].map(k => columns[c][mid][k] - columns[c - 1][mid][k])));
  return (c: number, r: number): [number, number] => [across[c], run[c][r]]; };
/** A slope of ply, and what is seen of it from under it. (It is `rock`, never a transition: so whoever comes up out of the tank at its angle rides on up it, and does not hang there as over a lip.) */
const ply = (z: Zone, name: string, columns: readonly (readonly Point[])[], out: 1 | -1, under = false): void => { const s = net(columns, out, metres(columns)); z.put(name, 'ply', s, { rock: true });
  if (under) z.put(`${name}, under`, 'new', flipped(s, .4), { ...SEEN, shadow: false }); };
/** The end of a slope, closed down to the ground (or to some height under it), on the side that `way` hints at. */
const cheek = (z: Zone, name: string, c: readonly Point[], way: XZ, base: (p: Point) => number): void => { const a = c[0], b = c[c.length - 1], n: XZ = [b[2] - a[2], a[0] - b[0]],
  s = n[0] * way[0] + n[1] * way[1] < 0 ? -1 : 1; z.put(name, 'ply', pane([...c, ...[...c].reverse().map((p): Point => [p[0], base(p), p[2]])], [n[0] * s, n[1] * s])); };
/** The upright side under a line that runs round the tank, seen from the tank; `line` goes on as `u` does. */
const skirt = (z: Zone, name: string, line: readonly Point[], base: (p: Point, i: number) => number): void => { const c = line.map((p, i): Point[] => [[p[0], base(p, i), p[2]], p]);
  z.put(name, 'ply', net(c, 1, metres(c)), SEEN); };
/** A square brass bar to grind on. */
const brass = (z: Zone, name: string, line: Curve): void => { z.rail(line, { bare: true, name }); z.put(name, 'rail', tube(line, .085, 4), SEEN); };
/** A beam whose ends nobody sees. */
const pole = (z: Zone, name: string, paint: string, from: Point, to: Point, wide: number, high = wide): void => z.put(name, paint, beam(from, to, wide, high, false), SEEN);

const TOP = FINALS_TOP, WALK = 5.5, ROW = 1.1, TREAD = 1.17, ROWS = 4;
/** Where things begin along the horseshoe: the skaters' double drop, the stands, the bone dolphin's place in them, what the fire left of the gallery, the judges. */
const U = { drop: 30, stands: 54, niche: 101, burnt: 105, sound: 149.4, judges: 155, end: 238 } as const;
const R = { front: 16.7, kerb: 21.4, walk: 21.7, slide: 22.5, back: 24.9, out: 25.2 } as const;
/** The finalists' stairs, beside the run-up. */
const STAIR = { x: -68.51, wide: 1.98 } as const;

// ---- THE PLATFORM, and the two ways down from it ---------------------------------------------------------------------------------------------------------------
function finals(site: Site, z: Zone): void {
  // THE RUN-UP: straight on into the tank's mouth, no steeper than one can ride up out of it again
  const drop = section(TOP, 0, 5, 34), lip = C.part(LIP, C.reach(LIP, -67.5, 27.95).s, C.reach(LIP, -56.5, 27.9).s), rows = [0, drop.stops[1], ...[1, 2, 3, 4].map(k => C.lerp(drop.stops[1], drop.length, k / 4))],
    SKIRT = 3.4;
  const run = lip.points.map(p => rows.map(l => { const q = drop.at(l); return [p[0], q.y, p[2] + q.x] as Point; })), brink = run.map(c => c[c.length - 1]); ply(z, 'Run-up', run, -1, true);
  for (const [k, way] of [[0, -1], [run.length - 1, 1]] as const) {
    const c = run[k], t = SKIRT / c[1][1], knee: Point = [c[0][0], SKIRT, c[0][2] + (c[1][2] - c[0][2]) * t];
    cheek(z, 'Run-up sides', [c[0], knee].map((p): Point => [p[0] - way * .05, Math.max(0, p[1] - .06), p[2]]), [way, 0], () => 0); cheek(z, 'Run-up edges', c, [way, 0], p => p[1] - .4);
    brass(z, `Run-up rail ${way < 0 ? 'west' : 'east'}`, C.raise(C.curve(c.map((p): Point => [p[0] - way * .1, p[1], p[2]])), .14));
    if (k) { const q = run[0][0][2] + (run[0][1][2] - run[0][0][2]) * t;
      z.put('Run-up sides', 'ply', pane([[run[0][0][0], 0, q], ...run.map(([a, b]): Point => [a[0], C.lerp(a[1], b[1], (q - a[2]) / (b[2] - a[2])) - .3, q]), [c[0][0], 0, q]], [0, 1]));
      } // (nobody gets in under it where it is low)
  }
  // THE PLATFORM, from the very edge of the Serpent's track
  const edge = C.lift(C.offset(C.part(SERPENT, DOOR[0] - 4, DOOR[0]), TRACK / 2, 'right'), TOP), sill = [...DOORSILL.points].reverse(), [w, e] = [STAIR.x - STAIR.wide / 2, STAIR.x + STAIR.wide / 2], HEAD = 43.1;
  const top: Curve = C.plot({ closed: false, points: sill }, { closed: false, points: [...edge.points].reverse().slice(1) }, [-66, TOP, 57.5], [-55, TOP, 57.5], [-55, TOP, brink[brink.length - 1][2]],
    { closed: false, points: [...brink].reverse() }, [e, TOP, HEAD], [w, TOP, HEAD]);
  z.block('Platform', { top: 'ply', side: 'new' }, top, TOP - .5, { spacing: 8 }); underside(z, 'Platform, under', 'new', top, [], .5);
  // THE DOUBLE DROP: whoever comes off the hump at speed goes straight on: down to the gallery, over it, and down into the tank
  const n = 5, up = C.curve([sill[0], [w, TOP, HEAD]]), high = Array.from({ length: n + 1 }, (_, i) => C.pointAt(up, C.lengthOf(up) * i / n)),
    low = high.map((_, i) => i === n ? [w, WALK, 36.95] as Point : at(R.back, C.lerp(U.stands, U.drop, i / (n - 1)), WALK)), bank = sloped(low, high, 5, 4); ply(z, 'Bank', bank, -1, true);
  cheek(z, 'Bank sides', bank[0], [-1, -.2], () => 0); cheek(z, 'Bank sides', bank[0].map((p): Point => [p[0] + .1, p[1] - .06, p[2] + .02]), [1, .2], () => 0); // (from under it one sees the inside of it)
  const steps = { tread: 'new-pale', riser: 'new', side: 'new' };
  P.stairs(z, 'Stairs', { at: [STAIR.x, HEAD - .02], top: TOP, way: 0, width: STAIR.wide, steps: 14, rise: (TOP - WALK) / 14, run: .47, base: 0, paint: steps });
  P.stairs(z, 'Stairs below', { at: [STAIR.x, 33.4], top: WALK, way: 0, width: STAIR.wide, steps: 11, rise: .5, run: .46, base: 0, paint: steps });
  const hand = C.curve([[w + .14, TOP + .85, HEAD + 1.2], [w + .14, TOP + .85, HEAD], [w + .14, WALK + .85, 36.95], [w + .14, WALK + .85, 33.3], [w + .14, .85, 28.8], [w + .14, .85, 27.6]]);
  brass(z, "The finalists' rail", hand); for (const [i, y] of [[0, TOP], [1, TOP], [2, WALK], [3, WALK], [5, 0]] as const) { const p = hand.points[i];
    pole(z, 'Stairs, posts', 'new', [p[0], p[1] - .05, p[2]], [p[0], y, p[2]], .09); }
  // the gallery's south end, of ply; and from it down over the edge of the tank
  const mouth = C.curve([...round(R.slide, U.stands, 36, WALK, 6).points, [w, WALK, 33.4]]), feet = C.resample(C.part(LIP, C.reach(LIP, ...shoe(15, U.stands)).s, C.reach(LIP, w, 26.9).s), 1.5),
    slide = sloped(feet.points, feet.points.map((_, i) => C.pointAt(mouth, C.lengthOf(mouth) * i / (feet.points.length - 1))), 2.4, 2); ply(z, 'Slide', slide, -1);
  z.block('Landing', { top: 'ply', side: 'ply' }, C.plot({ closed: false, points: low }, [e, WALK, 36.95], [e, WALK, 33.4], { closed: false, points: slide.map(c => c[c.length - 1]).reverse() },
    at(R.walk, U.stands, WALK)), 0, { spacing: 9 });
  cheek(z, 'Slide sides', slide[0], [-.6, -.8], () => 0);
  // what it all stands on: whatever there was. (None of it where one rides through under it: the warm-up is there)
  const post = (x: number, q: number, y: number, lean = 0): void => pole(z, 'Scaffold', dice(x * 3 + q) > .7 ? 'timber-white' : 'new', [x, y - .4, q], [x + lean, 0, q + lean * .4], .36);
  for (const [x, q] of [[-55.4, 45.8], [-55.4, 57], [-67.4, 56.6], [-74.6, 45.6], [-71.2, 50.6]] as const) post(x, q, TOP - .1, (dice(x + q) - .5) * .5);
  for (const [q, y] of [[37.6, 5.5], [42.4, 8.8]] as const) { for (const x of [-67.1, -62, -56.9]) post(x, q, y, (dice(x + q) - .5) * .4);
    for (const s of [-1, 1]) pole(z, 'Scaffold', 'new', [CX + s * 5.1, y * .4, q + .1], [CX + s * 1.4, y - .7, q + .1], .2); }
  for (const [a, b] of [[[-55.2, .4, 45.8], [-55.2, 9.6, 57]], [[-55.2, .4, 57], [-55.2, 9.6, 45.8]], [[-55.4, 9.4, 57.2], [-67.4, 4.6, 56.8]], [[-62, 9.6, 57.2], [-55.4, 4.8, 57.2]]] as const) pole(z, 'Scaffold',
    'new', a, b, .2);
  // a low wall of boards along its open sides; the gate of the finals over the brink
  for (const [a, b] of [[[-55.14, 46], [-55.14, 57.36]], [[-55.14, 57.36], [-65.8, 57.36]]] as const) { const l = C.straight([a[0], TOP + .02, a[1]], [b[0], TOP + .02, b[1]], 1e3);
    z.loft('Platform, boards', ['new', 'rail', 'new', 'new'], l, [[.13, -.02], [.13, .7], [-.13, .7], [-.13, -.02]], { capPaint: 'new' }); z.rail(C.raise(l, .7), { bare: true }); }
  for (const x of [-68.42, -55.7]) timber(z, 'Gate', 'new', [x, TOP, 46.9], [x + (x > CX ? .3 : -.2), 20, 46.9], .24); timber(z, 'Gate', 'new', [-69.2, 19.7, 46.9], [-54.8, 19.9, 46.9], .2);
  site.props.stand(sheet([-66.4, 19.55, 47.04], [-57.8, 19.75, 47.04], 2.3, 'FINALS'), HOME); site.props.stand(SPEAKERS, [-56.9, TOP, 49.6, 325]); site.props.stand(SOFA, [-59, TOP, 55.9, 352]);
  site.props.stand(BOOMBOX, [-62.4, TOP, 56, 12]); site.props.stand(TABLE, [-65.4, TOP, 55.6, 20]); site.props.stand(DRUM_RED, [-56.2, TOP, 54.4, 40]);
  site.props.stand(bulbs([-68.5, 18.4, 46.8], [-80, 8, 4.6], 3), HOME); site.props.stand(bulbs([-55.6, 18.4, 46.8], [-45.6, 6.4, -1.4], 3.4), HOME);
}

/** UNDER THE PLATFORM, where they wait for their turn: a small ramp to warm up in. And before it, where one comes in from the town, the great diver. */
function backstage(site: Site, z: Zone): void {
  for (const [name, x, down] of [['Warm-up west', -67.2, 'left'], ['Warm-up east', -56.6, 'right']] as const) P.ramp(z, name, 'ply', C.straight([x, 2.4, 47], [x, 2.4, 55.4], 3),
    { down, to: 0, foot: 2.2, deck: 1.3, deckPaint: 'ply', side: 'new', coping: { paint: 'coping' } });
  site.props.stand(bulbs([-71, 7.4, 45.9], [-55.4, 6.8, 46], 1.6), HOME); site.props.stand(bulbs([-67.2, 6.6, 56.7], [-55.4, 7.2, 57], 1.4), HOME); site.props.stand(DECKS, [-69.6, 0, 58.8, 30]);
  site.props.stand(DRUM, [-54.2, 0, 47.4, 10], [-53.9, 0, 48.8, 80]);
  greatDiver(z, [-53, 0, 60.6], 17, [-50.2, 0, 58.9], [[-55.3, 10.4, 57.3], [-47.4, 0, 62], [-57.4, 0, 62.3]]);
}

// ---- THE STANDS ------------------------------------------------------------------------------------------------------------------------------------------------
const HOUSE_A = guests('House A', [{ x: -2.1, y: 1.9, coat: 'plum', hat: 'bowler' }, { x: -.75, y: 1.7, coat: 'mustard', hat: 'hair', hatPaint: 'red', mouth: 'oh' },
  { x: .7, y: 2, coat: 'sky', arms: 'up', hat: 'sailor', hatPaint: 'white' }, { x: 2.2, y: 1.75, coat: 'rose', hat: 'bow', hatPaint: 'navy' }]);
const HOUSE_B = guests('House B', [{ x: -1.45, y: 1.7, coat: 'red', arms: 'wave', hat: 'hair', hatPaint: 'mustard' }, { x: 0, y: 2.05, coat: 'navy', hat: 'fez', hatPaint: 'red' },
  { x: 1.4, y: 1.6, coat: 'green-trim', mouth: 'oh', hat: 'hair', hatPaint: 'dark' }]);
function stands(z: Zone): void {
  const rows = square(R.front, U.stands, U.niche), walk = square(R.kerb, U.stands, U.burnt), long = C.distances(walk);
  // four rows for the house, and behind them the gallery: a kerb to grind along in front, a guard along its back
  z.loft('Stands', [...Array.from({ length: ROWS }, (_, k) => [k % 2 ? 'white' : 'green-trim', 'deck-pale-uv']).flat(), 'timber', 'timber-dark'], rows,
    [[0, -.1], ...Array.from({ length: ROWS }, (_, k): Rib[] => [[-k * TREAD, (k + 1) * ROW], [-(k + 1) * TREAD, (k + 1) * ROW]]).flat(), [-ROWS * TREAD, -.6]], { crease: 12, capPaint: 'timber' });
  const KERB = 66, lift = walk.points.map((_, i) => C.clamp(long[i] / 3, 0, 1)), marks = [U.stands, U.stands + .2, ...stops(U.stands, U.burnt).slice(1, -1), U.burnt - .2, U.burnt];
  z.loft('Gallery', ['green-trim', 'rail', 'white', 'deck-uv', 'white', 'white', 'cream', 'timber-dark'], walk,
    (_t, _p, i): Rib[] => { const up = marks[i] < KERB - .01 ? 0 : 1;
    return [[0, -.6], [0, WALK + .02 + .58 * up], [-.3, WALK + .02 + .58 * up], [-.3, WALK], [R.kerb - R.back, WALK], [R.kerb - R.back, WALK + .02 + .68 * lift[i]], [R.kerb - R.out, WALK + .02 + .68 * lift[i]],
    [R.kerb - R.out, -1.4]]; }, { crease: 12, capPaint: 'timber' });
  z.rail(round(R.kerb + .15, KERB + 2, U.burnt, WALK + .6), { bare: true, name: 'Gallery kerb' });
  // steps up through the rows for whoever has fallen
  for (let k = 0; k <= ROWS; k++) { const r = R.front + k * TREAD, [x, q] = shoe(r - (k ? .29 : .3), 99.4);
    z.box('Steps', { top: 'deck-pale', side: 'timber-white' }, [x, q], [.6, 1.6], k * ROW + (k < ROWS ? ROW / 2 : .55), k * ROW - .1);
    } z.box('Steps', { top: 'deck-pale', side: 'timber-white' }, [CX - R.kerb + .16, 4.6], [.34, 1.6], WALK, ROWS * ROW);
  // THE AISLE: a sheet of ply down over the seats and the edge of the tank; and along the kerb a bank, up onto it and over it
  const AISLE = [77.2, 81, 84.8] as const, noses = (r: number): number => (r - 15.53) * ROW / TREAD + .03,
    plank = AISLE.map(u => [[15.02, .02], [15.7, .1], [16.4, noses(16.4) + .06], [20.3, noses(20.3)], [21.36, WALK + .62], [21.72, WALK + .62]].map(([r, y]) => at(r, u, y)));
  ply(z, 'Aisle', plank, 1); for (const [k, way] of [[0, [.3, 1]], [2, [-.1, -1]]] as const) cheek(z, 'Aisle sides', plank[k].slice(0, 5), way, p => p[1] - .5);
  const wedge = ([[U.stands + .4, 0], [60, .32], [KERB - .4, .64], [KERB + 2.4, .64], [KERB + 2.5, .64], [AISLE[0], .64], [AISLE[1], .64], [AISLE[2], .64],
    [89.6, 0]] as const).map(([u, h]) => [at(23.4, u, WALK + .02), at(21.72, u, WALK + .02 + h), at(u < KERB + 2.45 ? R.kerb : 21.72, u, WALK + .02 + h)]); ply(z, 'Gallery bank', wedge, -1);
  skirt(z, 'Gallery bank, side', wedge.slice(0, 3).map(q => q[2]), () => WALK + .02);
  // THE ROOF, a tent of boards on ribs. South of the Hoop it is whole
  const rib: readonly (readonly [number, number])[] = [[25.05, WALK - .4], [25.1, 11.4], [24.5, 12.9], [22.8, 14], [20, 14.6], [17.6, 14.5], [16, 13.9]],
    line = (keep: number, droop = 0): Curve => C.curve(rib.slice(0, keep).map(([r, y], i): Point => [0, y - droop * Math.max(0, i - 2) ** 1.5, r])), whole = [54, 63, 72, 81, 90, 95, 100, 105];
  z.repeat(whole.map(u => spot(u)), w => w.tube('Roof ribs', 'timber-white', line(7), .24, { sides: 4, ...SEEN }), HOME);
  for (const [u, keep, droop] of [[111, 6, .12], [120, 5, .5], [131, 3, 0], [143, 4, .3]] as const) z.repeat([spot(u + (dice(u) - .5) * 2, -.4)],
    w => w.put('Burnt ribs', 'timber', tube({ closed: false, points: [[0, -12, 25.3], ...line(keep, droop).points.map((p, i): Point => [i * (dice(u + 3) - .5) * .9, p[1], p[2] + .1])] }, t => .27 - .17 * t ** 4,
      4), SEEN), HOME); // (they stand on the sand, and go on standing when what they carried has fallen)
  whole.slice(1).forEach((b, i) => {
    const a = whole[i], paint = i % 2 ? 'white' : 'green-trim', skin = (up: number, out: 1 | -1): Surface => net([a, b].map(u => rib.slice(1).map(([r, y], k) => at(r + (k ? 0 : up), u, y + up))), out, (c, r) => [c, r]);
    if (i === 5) { for (let k = 0; k < 8; k++) if (k !== 3 && k !== 6) { const t = (k + .5) / 8 * 5, j = Math.floor(t), f = t - j, [r, y] = [0, 1].map(m => C.lerp(rib[j + 1][m], rib[j + 2][m], f)),
      n = j < 1 ? [.9, .4] : [0, 1], q = dice(k + 70) - .5; board(z, 'Roof, last boards', { top: paint, side: 'timber' }, at(r, a - .3, y + .32), at(r + q * .5, b + .4 - (k % 3) * 1.7, y + .32 + q * .5), .82, .07,
      { up: [-n[0], n[1], 0], closed: true }); } return; }
    if (i === 6) { for (const [r, y, l, d] of [[24.6, 12.7, 3.4, .3], [21.4, 14.3, 2.2, -.9]] as const) board(z, 'Roof, last boards', { top: paint, side: 'timber' }, at(r, a - .2, y + .3),
      at(r - .3, a + l, y + .3 + d), .8, .07, { closed: true }); return; }
    z.put('Roof', paint, skin(.3, -1), SEEN); z.put('Roof, under', paint, skin(.2, 1), { ...SEEN, shadow: false });
    // (its brow hangs down in scallops)
    const brow = surface(), N = 3; for (let k = 0; k < N; k++) { const p = (t: number, y: number): Point => at(16, C.lerp(a, b, (k + t) / N), 14.18 - y),
      ring = [p(0, 0), p(1, 0), p(1, .5), p(.78, .95), p(.5, 1.1), p(.22, .95), p(0, .5)], [ox, oz] = [ring[0], ring[1]].reduce((v, q, m) => m ? [q[0] - v[0], q[2] - v[1]] : [q[0], q[2]], [0, 0]);
      for (const s of [1, -1]) { const f = brow.positions.length / 3;
      for (const q of ring) { brow.positions.push(...q); brow.normals.push(-oz * s, 0, ox * s); brow.uvs.push(0, 0); } for (let m = 1; m + 1 < ring.length;
      m++) brow.indices.push(f, ...(s > 0 ? [f + m, f + m + 1] : [f + m + 1, f + m])); } }
    z.put('Roof, brow', i % 2 ? 'rose' : 'mustard', brow, SEEN);
  });
  // THE HOUSE: always full, for it was painted. One can go through it
  const seat = (u: number, k: number): Stand => { const [x, q] = shoe(R.front + (k + .66) * TREAD, u); return [x, (k + 1) * ROW, q, outward(u) - 180]; };
  for (const [name, make, places] of [['House A', HOUSE_A, [seat(62.4, 0), seat(68, 2), seat(69, 3), seat(92.4, 1), seat(93.4, 3)]],
    ['House B', HOUSE_B, [seat(60, 1), seat(71.6, 1), seat(60.4, 3), seat(91, 0), seat(91.4, 2), [CX - 23.4, WALK, 5.4, 180, .74]]]] as const) z.repeat(places as readonly Stand[],
    t => t.wreck(name, { does: 'smashes', speed: 5, back: 18 }, make), HOME);
  // WHAT THE FIRE LEFT OF THE GALLERY: three spans of loose boards, and a rail on each
  const y = (u: number): number => C.lerp(WALK, FINALS, (Math.min(u, 110) - U.burnt + Math.max(0, u - 110) * .4067) / 21.02), spans = [U.burnt, 115, 132.2, U.sound];
  for (let k = 0; k < 3; k++) z.wreck(`Gallery, rotten ${k + 1}`, { does: 'gives', hold: .55, back: 16 }, w => {
    looseBoards(w, `Gallery, rotten boards ${k + 1}`, round((R.walk + R.back) / 2, spans[k] + .04, spans[k + 1], y, 4), R.back - R.walk, { seed: 7 + k, beams: false, wide: .84, crooked: k > 1 ? .4 : 1 });
    // (what is left of its kerb and of its guard: planks on edge, one after the other; what is felt of either is one line, for a joint between two planks would be a wall)
    const planks = (r: number, to: number, each: (part: Curve, tip: number) => void): void => {
      for (let i = 0; i < 4; i++) { const [a, b] = [i, i + 1].map(m => C.lerp(spans[k], to, m / 4)); each({ closed: false, points: [at(r, a + .12, y(a)), at(r, b - .12, y(b))] }, (dice(k * 4 + i) - .5) * .1); } },
      line = (r: number, to: number): Curve => round(r, spans[k], to, y, 4.5), end = spans[k + 1], head = k ? 131 : end;
    planks(R.back, end, (part, tip) => w.loft(`Gallery, rotten guard ${k + 1}`, 'loose', part, [[0, -.12], [-tip, .5 - Math.abs(tip)], [-tip - .1, .5 - Math.abs(tip)], [-.1, -.12]], SEEN));
    w.loft(`Gallery, rotten guard ${k + 1}, felt`, 'loose', line(R.back, end), [[0, -.12], [0, .46], [-.12, .46], [-.12, -.12]], FELT);
    if (k < 2) { planks(R.kerb, head, (part, tip) => w.loft(`Gallery, rotten kerb ${k + 1}`, ['loose-pale', 'rail', 'loose-pale', 'loose-dark'], part,
      [[0, -.16], [tip * .58, .58], [tip * .58 - .3, .58], [-.3, -.16]], { capPaint: 'loose-dark', ...SEEN }));
      w.loft(`Gallery, rotten kerb ${k + 1}, felt`, 'loose', line(R.kerb, head), [[0, -.16], [0, .58], [-.3, .58], [-.3, -.16]], FELT);
      w.rail(round(R.kerb + .15, spans[k], head, u => y(u) + .6, 4), { bare: true, name: `Gallery, rotten kerb ${k + 1}` }); }
    // (the third has none: there a wedge of ply leads up onto it from the judges' side, over its head, and down from it again. A blunt end would stop a board)
    if (k) { const c = (k > 1 ? [[spans[2] + .05, .61], [140.6, .3], [U.sound - .3, 0]] as const : [[125, 0], [128.6, .3], [130, .61], [spans[2] - .05, .61]] as const).map(([u, h]) => [at(23.3, u, y(u) + .06),
      at(21.74, u, y(u) + .06 + h), at(u < 129 ? 21.74 : R.kerb, u, y(u) + .06 + h)]); w.put('Gallery, rotten wedge', 'ply', net(c, -1, metres(c)), { rock: true });
      if (k > 1) skirt(w, 'Gallery, rotten wedge, side', c.map(q => q[2]), (_p, i) => c[i][0][1] - .2); }
  });
  // its legs, down to the sand; and the ones that are left where it burnt
  const legs: Stand[] = [], black: Stand[] = []; for (const u of [82, 90, 96, 102]) for (const r of [24.4, 19.6]) legs.push([...at(r, u, r > 20 ? -1.3 : -.4), 180]);
  for (const u of [106.5, 115.5, 126, 137.4, 149]) { const [x, q] = shoe(25.25, u); black.push([x, y(u) + dice(u) * .9 - .3, q, 0]); }
  z.repeat(legs, w => timber(w, 'Stands, legs', 'timber-white', [0, 0, 0], [0, -11.4, 0], .42), HOME);
  z.repeat(black, w => w.tube('Burnt legs', 'timber', { closed: false, points: [[0, 0, 0], [.1, -6, .06], [-.06, -18, 0]] }, .26, { sides: 5, ...SEEN }), HOME);
  // THE CATCH: under it the skaters have laid a bank. Whoever falls lands on it, and it takes him down into the tank. (It goes on over the corner where the pier's own deck hangs down to its edge)
  const us = [...stops(U.burnt, 140, 5), 145, U.sound, U.judges],
    catcher = us.map(u => { const [x, q] = shoe(16.4, u), low = deckY(x, q) - .12, k = C.ramp(u, 118, U.sound - 1), mid = C.lerp(2, FINALS, k);
    return [[x, low, q] as Point, at(18.4, u, C.lerp(low, mid, .34)), at(R.kerb, u, mid), at(24.8, u, C.lerp(3.5, FINALS - .4, k))]; }), high = catcher.map(c => c[3]);
  ply(z, 'Catch', catcher, 1); cheek(z, 'Catch sides', catcher[0], [0, 1], () => -.8); z.put('Catch, back', 'new', face({ closed: false, points: high }, (_t, p) => p[1] - .5, 'left'));
  z.put('Catch, under', 'new', flipped(net(catcher, 1, metres(catcher)), .5), { ...SEEN, shadow: false });
  z.box('Niche', { top: 'deck', side: 'timber-dark' }, [CX - 19.7, 1.05], [3.4, 4.1], 0, -.9);
}

// ---- THE SHOW: the dolphins, the Hoop, the leap and what waits under it ----------------------------------------------------------------------------------------------
/** The two ramps that look at each other over the shark: where their lips are, and the Hoop half way. */
const LEAP = { south: 7.5, north: -2.5, hoop: 2.5, long: 6.5, high: 1.9 } as const;
function show(site: Site, z: Zone): void {
  const SIZE = 1.135, west: Point = [-81, 0, 1], east: Point = [-44.2, 0, -5.4], way = (p: Point): number => Math.atan2(CX - p[0], -(LEAP.hoop - p[2])) / RAD;
  bones(z, west, way(west), SIZE); dolphin(z, east, way(east), SIZE); site.props.stand(GULL, [...plane(east, way(east), SIZE)(9.6, 15.92), 150]);
  site.props.stand(GULL_CROSS, [...plane(west, way(west), SIZE)(11, 15.5), 200]);
  // the trapeze in their beaks, and on it THE HOOP. There were flames on it once; now it is cold iron, and it swings
  const [a, b] = [west, east].map(p => { const d = P.bearing(way(p)); return [p[0] + d[0] * BEAK[0] * SIZE, BEAK[1] * SIZE, p[2] + d[1] * BEAK[0] * SIZE] as Point; }), pin: Point = [CX, b[1], LEAP.hoop],
    LOW = b[1] - .6, R0 = 4.5;
  z.put('Trapeze', 'iron', tube(C.curve([[a[0] - .5, a[1], LEAP.hoop], [b[0] + .5, b[1], LEAP.hoop]]), .13, 6), SEEN);
  z.wreck('Hoop', { does: 'swings', angle: 10, every: 4.2, axis: [0, 0, 1], pivot: pin, knocks: true }, w => {
    const arc = (from: number, to: number, n: number, out = R0): Point[] => Array.from({ length: n + 1 },
      (_, i) => { const d = (from + (to - from) * i / n) * RAD; return [pin[0] + Math.cos(d) * out, pin[1] - LOW + Math.sin(d) * out, pin[2]] as Point; });
    for (let i = 0; i < 12; i++) w.put('Hoop', i % 2 ? 'spray-white' : 'spray-red', tube(C.curve(arc(i * 30, i * 30 + 30, 2)), .34, 6, false), SEEN);
    w.put('Hoop, felt', 'white', tube({ closed: true, points: arc(0, 360, 14).slice(0, 14) }, .34, 4), FELT);
    for (const e of [-1, 1]) w.put('Hoop chains', 'iron', tube(C.curve([[pin[0] + e * 2.6, pin[1] - LOW + 3.67, pin[2]], [pin[0] + e * 1.5, pin[1], pin[2]]]), .08, 4, false), SEEN);
  });
  // THE LEAP: each ramp is a kicker to the one and a landing to the other; one rides over their flanks
  for (const [name, lip, way] of [['Kicker', LEAP.south, -1], ['Landing', LEAP.north, 1]] as const) {
    const { long: L, high: H } = LEAP, r = (L * L + H * H) / (2 * H), foot = lip - way * L, floor = bed(CX, foot), marks = [0, 1.3, 2.6, 3.8, 4.8, 5.7, 6.2, L];
    z.loft(name, ['ply', 'ply', 'ply', 'new'], { closed: false, points: marks.map(d => [CX, floor, foot + way * d] as Point) },
      (_t, _p, i): Rib[] => { const h = Math.max(.012, r - Math.sqrt(r * r - marks[i] ** 2)), out = 3.6 + .05 + h * 2 * C.clamp((L - marks[i]) / 2.2, 0, 1); return [[out, 0], [3.6, h], [-3.6, h], [-out, 0]]; },
      { crease: 20, caps: false, rock: true });
    // (its upright end is felt only low down: at speed, the back of a board that reached up to the lip would now and then have stopped him in the very moment he takes off)
    const front = (h: number, dz = 0): Surface => pane([[CX - 3.65, floor, lip + way * dz], [CX - 3.6, floor + h, lip + way * dz], [CX + 3.6, floor + h, lip + way * dz], [CX + 3.65, floor, lip + way * dz]],
      [0, way]); z.put(`${name}, front`, 'new', front(H), SEEN); z.put(`${name}, front, felt`, 'new', front(1.2), FELT);
  }
  shark(z, [CX, bed(CX, 4), 4.2], 180);
}

// ---- THE JUDGES, and the name of the house over them ---------------------------------------------------------------------------------------------------------------
function judges(site: Site, z: Zone): void {
  // their deck is level with the lip of the wall, and on behind it, over whatever hole the fire made there
  const inner: Curve = { closed: false, points: [U.sound + .1, ...stops(U.judges, U.end)].map(u => at(u < U.judges ? 21.5 : 21.9, u, FINALS + .02)) },
    outer: Curve = { closed: false, points: [U.sound + .1, ...stops(U.judges, U.end)].map(u => at(C.lerp(R.back, 28.8, C.ramp(u, 156, 176)) - 1.6 * C.ramp(u, 212, 228), u, FINALS + .02)) },
    plan = C.plot(inner, { closed: false, points: [...outer.points].reverse() });
  z.block("Judges' deck", { top: 'ply', side: 'new' }, plan, (_t, p) => Math.min(FINALS - .5, Math.max(FINALS - .7, deckY(p[0], p[2]) - .2)), { spacing: 7 }); underside(z, "Judges' deck, under", 'new', plan, [], .68);
  const fence = C.offset({ closed: false, points: outer.points }, .11, 'left'); // (whoever comes too fast round the gallery's last bend, or too far over the lip, stays up here)
  z.loft("Judges' deck, boards", ['new', 'rail', 'new', 'new'], fence, (_t, _p, i) => { const h = i ? .7 : .46; return [[.13, -.52], [.13, h], [-.13, h], [-.13, -.52]]; }, { capPaint: 'new' });
  z.rail(C.raise({ closed: false, points: fence.points.slice(1) }, .7), { bare: true, name: "Judges' deck, boards" });
  // THE JURY BOX: behind the fence, for whoever comes off the gallery needs the whole of the deck; each of them sits between two of the burnt posts of the name. (All sit to the left: on the right the kraken has
  // reached up through it for its wheel, bite.ts, and nobody has asked it to leave)
  const JURY = -36.75, box = C.plot(round(28.84, 169.5, 207.4, FINALS + .02), [CX + 3.7, FINALS + .02, -38.9], [CX - 14.4, FINALS + .02, -38.9]);
  z.block('Jury box', { top: 'ply', side: 'new' }, box, FINALS - .3, { spacing: 7 }); underside(z, 'Jury box, under', 'new', box, [], .32);
  for (const x of [-14, -5, 3.3]) pole(z, 'Jury box, legs', 'new', [CX + x, FINALS - .2, -38.4], [CX + x, -12, -38.8], .34);
  ([[MISS_DEADWATER, -11.7, '1'], [SEA_LION, -5.9, '2'], [THE_DIVER, 0, '3']] as const).forEach(([who, x, n]) => { const face = 180 + Math.atan2(x, 36) / RAD;
    site.props.stand(guardChair(n), [CX + x, FINALS + .02, JURY, face]); site.props.stand(who, [CX + x, FINALS + 2.97, JURY, face]); });
  site.props.stand(DRUM, [CX - 8.8, FINALS + .02, -38, 20]); site.props.stand(SPEAKERS, [CX + 2.6, FINALS + .02, -37.4, 186]);
  // SEA CIRCUS it said. The first letter fell; somebody has nailed up two of his own. (The others are lit again. Nobody has laid a wire there)
  const Q = -35.6, BASE = 10.3, HIGH = 3, word = 'DEAD CIRCUS', gap = .2, total = [...word].reduce((v, c) => v + letterWide(c) + gap, -gap) * HIGH; let x = CX - total / 2;
  [...word].forEach((c, i) => {
    const w = letterWide(c) * HIGH, middle = x + w / 2; x += w + gap * HIGH; if (c === ' ') return;
    const { face: front, rest } = sawn(c, HIGH, .3), fresh = c === 'D', last = i === word.length - 1,
      lay = (t: Zone, move: Parameters<typeof moved>[1]): void => { t.put('Name', fresh ? 'ply-dark' : 'ghost', moved(front, move), SEEN); t.put('Name, sides', fresh ? 'new' : 'white', moved(rest, move), SEEN); };
    if (last) z.wreck('The last letter', { does: 'swings', angle: 7, every: 3.1, axis: [0, 0, 1], pivot: [middle - .7, BASE + HIGH - .3, Q] },
      t => lay(t, { turn: [0, 0, -16], at: [middle + .1, BASE - .35, Q + .2] }));
    else lay(z, { turn: [0, 0, fresh ? (i ? -7 : 5) : (dice(i + 30) - .5) * 5], at: [middle, BASE + (dice(i + 12) - .4) * .3, Q + .2] });
  });
  for (const [k, h] of [[-14.6, 14.4], [-8.8, 13.9], [-3, 14.6], [3, 13.6], [8.8, 14.2], [14.6, 12.6]] as const) { const lean = (dice(k + 50) - .5) * .7;
    pole(z, 'Name, frame', 'timber', [CX + k, -.6, Q - .3], [CX + k + lean, h, Q - .3], .42); if (k < -8 || k > 14) pole(z, 'Name, frame', 'timber', [CX + k + lean * .6, 9.4, Q - .4], [CX + k, -.4, Q - 4], .3); }
  for (const [h, dy] of [[BASE - .2, .1], [BASE + 1.9, -.2]] as const) timber(z, 'Name, frame', 'timber', [CX - 15.6, h, Q - .1], [CX + 15.4, h + dy, Q - .1], .3, .34);
}

// ---- THE CAROUSEL: it still turns. Nobody knows what turns it ------------------------------------------------------------------------------------------------------------
/** Its middle, how far out its floor goes, and how high that lies over the deck: as large as the island in the curl of the arm lets it be. */
const TURN = { at: [-35.3, 42.8] as XZ, r: 6.4, up: .18, eave: 6.7, high: 5.95 } as const;
function carousel(site: Site, z: Zone): void {
  const [x, q] = TURN.at, { r, up, eave, high } = TURN, on = (out: number, deg: number, y: number): Point => { const [a, b] = polar([x, q], out, deg); return [a, y, b]; };
  z.wreck('Carousel', { does: 'turns', speed: 24, pivot: [x, 0, q] }, w => {
    for (let i = 0; i < 12; i++) w.turned('Carousel floor', i % 2 ? 'deck-green' : 'deck-cream', [x, q], [[r, up], [1.2, up]], { sides: 3, from: i * 30, to: i * 30 + 30 });
    w.turned('Carousel floor', 'mustard', [x, q], [[r, .02], [r, up]], { sides: 36 });
    for (let i = 0; i < 10; i++) w.turned('Carousel drum', i % 2 ? 'glass' : 'white-trim', [x, q], [[1.35, up], [1.35, high]], { sides: 1, from: i * 36, to: i * 36 + 36 });
    for (const [y, h, paint] of [[up, .5, 'red'], [high - .7, .7, 'mustard']] as const) w.turned('Carousel drum, bands', paint, [x, q], [[1.42, y], [1.5, y + h / 2], [1.42, y + h]], { sides: 10, ...SEEN });
    // its tent: twelve gores (one has gone, down to the ribs), a ceiling as blue as in its first summer, a fringe with bulbs
    const tent = [[eave, high + .12], [4.5, 7.1], [2.3, 8.7], [.5, 11]] as const;
    for (let i = 0; i < 12; i++) { const a = i * 30, b = a + 30, gore = (from: number): Point[][] => [a, b].map(d => tent.slice(from).map(([t, y]) => on(t, d, y)));
      if (i === 8) { w.put('Carousel tent', 'white', net(gore(2), -1, (c, k) => [c, k]), SEEN);
        w.put('Carousel loft', 'night', net([a - 5, b + 5].map(d => tent.slice(0, 3).map(([t, y]) => on(t - .1, d, y - .3))), -1, (c, k) => [c, k]), SEEN);
        for (const d of [a, a + 15, b]) w.put('Carousel ribs', 'timber', tube(C.curve(tent.slice(0, 3).map(([t, y]) => on(t, d, y - .08))), .06, 3, false), SEEN);
        } else w.put('Carousel tent', i % 2 ? 'green-trim' : 'white', net(gore(0), -1, (c, k) => [c, k]), SEEN);
      const fringe = surface(), p = (t: number, y: number): Point => on(eave, C.lerp(a, b, t), high + .12 - y), ring = [p(0, 0), p(1, 0), p(1, .45), p(.75, .85), p(.5, .5), p(.25, .85), p(0, .45)],
        way = polar([0, 0], 1, a + 15); for (const s of [1, -1]) { const f = fringe.positions.length / 3;
        for (const c of ring) { fringe.positions.push(...c); fringe.normals.push(way[0] * s, 0, way[1] * s); fringe.uvs.push(0, 0);
        } for (const [m, n] of [[1, 2], [2, 3], [3, 4], [4, 5], [5, 6]]) fringe.indices.push(f, ...(s > 0 ? [f + n, f + m] : [f + m, f + n])); }
      w.put('Carousel fringe', i % 2 ? 'rose' : 'mustard', faced(fringe), SEEN);
      w.put('Carousel bulbs', i % 3 === 1 ? 'bulb-dead' : 'bulb', moved(ball([.13, .17, .13], { sides: 4, rings: 2 }), { at: on(eave - .1, a, high - .1) }), { ...SEEN, shadow: false }); }
    w.turned('Carousel ceiling', 'sky', [x, q], [[1.3, high], [eave - .04, high]], { sides: 12, ...SEEN, shadow: false });
    w.turned('Carousel top', 'mustard', [x, q], [[.5, 10.9], [.62, 11.3], [.5, 11.8], [0, 12]], { sides: 8, ...SEEN }); w.put('Carousel top', 'mustard', beam([x, 11.9, q], [x + .1, 13.6, q], .07), SEEN);
    w.put('Carousel flag', 'red', [1, -1].map(s => { const f = surface(); f.positions.push(x + .1, 13.6, q, x + .1, 12.7, q, x + 1.7, 13, q + .3); f.normals.push(0, 0, s, 0, 0, s, 0, 0, s);
      f.uvs.push(0, 0, 0, 0, 0, 0); f.indices.push(0, 1, 2); return faced(f); }), SEEN);
    // six poles, five beasts
    const RING = 3.3, places = (...list: number[]): Stand[] => list.map(d => [...on(RING, d, up), d]);
    for (const d of [20, 80, 140, 200, 260, 320]) w.put('Carousel poles', 'brass', tube(C.curve([on(RING, d, d === 320 ? 3.3 : up + 4.55), on(RING, d, high)]), .08, 4, d === 320), SEEN);
    w.tube('Carousel poles', 'brass', C.curve([on(RING, 320, up), on(RING, 320, 1.1), on(RING + .25, 316, 1.7), on(RING + .9, 312, 1.9)]), .08, { sides: 4, ...SEEN });
    w.repeat(places(20, 200), RIDE_SEAHORSE, HOME); w.repeat(places(80), RIDE_FISH, HOME); w.repeat(places(140, 260), RIDE_SNAIL, HOME); w.repeat(places(140), t => lastGuest(t, [0, 2.98, -.42]), HOME);
  });
  site.props.stand(RIDE_FALLEN, [-27.6, 0, 36.2, 118]); site.props.stand(GULL, [-28.1, 1.62, 36.3, 40]);
}

export function circus(site: Site): void {
  const z = site.plan.zone('Sea Circus'); finals(site, z); backstage(site, z); show(site, z); judges(site, z);
  stands(site.plan.zone('Stands'));
  carousel(site, site.plan.zone('Carousel'));
}
