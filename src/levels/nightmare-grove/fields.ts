import type { ChargeCover, ChargeData } from '../../buriedCharges';
import type { MinefieldData } from '../../minefields';
import { CROSSINGS, crossingAfter } from './crossings';

// NIGHTMARE GROVE, the ground plan. Each field is one table, and everything about it is made from that table: what is
// buried (minefield data), what lies over it, and the paper that hangs beside it (nightmareGrove/prints.ts). So a clue
// cannot say one thing and the ground another. They are never alike, though: the ground is things, and only paper is drawn on.
//
// s: metres down the course from where he starts; the course runs toward -Z, so z = -s. x: metres to his right, from the middle of the
// road. The road winds: where its middle lies at s is bendAt(s), and everything is written down as if it ran straight. The lens looks
// down -Z wherever the road goes, so he runs to the left and to the right through the picture; but every field is straight.
// Every field is the same hall: a stretch of plain road (APRON), round logs across the lane, the mined ground, round logs
// again (STRIP), and a bank two metres up to the next camp.

export const LANE = 10.5, APRON = 7, STRIP = 1, BANK = 3.5, BANK_RISE = 2;
/** A checkpoint stands this far before the hall: out of reach of every charge, and in full view of the clue. */
export const CHECK_BEFORE = 6;

/** A piece of ground with a cover on it: three across, touching. */
export const BED: readonly [number, number] = [3.5, 4];
/** Rows this deep where there are only five of them: two double jumps, with a rest on the good row between, do not clear them. */
const DEEP = 5.6;
const BED_X = [-3.5, 0, 3.5] as const;
/** The middle and the width of what lies in one column. At the side of the hall it runs on under the foot of the bank: there
 * is no strip beside the beds that one could walk along. */
const FOOT_OF_BANK = 6;
function broad(x: number, w: number): [number, number] {
  const left = x - w / 2 < .15 - LANE / 2 ? -FOOT_OF_BANK : x - w / 2, right = x + w / 2 > LANE / 2 - .15 ? FOOT_OF_BANK : x + w / 2;
  return [(left + right) / 2, round(right - left)];
}

export type Glyph = 'weave' | 'rows' | 'light' | 'covers' | 'map' | 'rafts' | 'run' | 'list' | 'cord' | 'dash'
  // the second half
  | 'rails' | 'stones' | 'torn' | 'red' | 'dark' | 'line' | 'lids' | 'doors' | 'leap';
export interface GroveField {
  id: number; name: string; glyph: Glyph;
  /** Where the hall begins, where the mined ground begins and ends, where its bank ends; and the height of its floor. */
  hall: number; from: number; to: number; top: number; floor: number;
  data: MinefieldData;
  /** What the clue shows, in the field's own metres: across -LANE/2..LANE/2, along 0..(to - from). */
  plan: Plan;
  /** The road runs on through it: no logs across, no bank after it. */
  open?: true;
}
export interface Plan {
  beds?: { x: number; v: number; right: boolean; cover: ChargeCover; show?: number }[];
  route?: [number, number][];
  charges?: { x: number; v: number; nitro: boolean }[];
  marks?: { x: number; v: number; kind: Landmark }[];
  /** The safe ground of a field whose way is not marked: boxes from their near left corner. */
  way?: { x: number; v: number; w: number; h: number }[];
  rafts?: { x: number; from: number; to: number }[];
  crates?: { x: number; v: number; right: boolean }[];
  /** Pipes on posts: straight ones beside each other, or lines that wind with the road, `side` metres from its middle. */
  rails?: { x: number; from: number; to: number; right: boolean }[];
  lines?: { side: number; from: number; to: number }[];
  /** What falls across the green and carries him over the rest of it: from its tip to its foot. */
  trunk?: { side: number; from: number; to: number };
  /** Tree stumps in the green: `r` the radius of what one can stand on. */
  stones?: { x: number; v: number; r: number; right: boolean }[];
  /** Walls right across the road, each with a door to every lane: `right` is the lane whose door may be ridden through. */
  walls?: { v: number; right: number }[];
}
export type Landmark = 'jar' | 'roller' | 'tree' | 'lamp';

const round = (v: number): number => Math.round(v * 1000) / 1000;
/** Touching wrong beds are wired together: what a click lights is the whole of the wrong ground he is on, no more. */
function patches(rows: number, columns: number, right: (row: number, column: number) => boolean): number[][] {
  const id = Array.from({ length: rows }, () => new Array<number>(columns).fill(0)); let next = 0;
  const flood = (r: number, c: number): void => {
    if (r < 0 || r >= rows || c < 0 || c >= columns || id[r][c] || right(r, c)) return;
    id[r][c] = next; flood(r + 1, c); flood(r - 1, c); flood(r, c + 1); flood(r, c - 1);
  };
  for (let r = 0; r < rows; r++) for (let c = 0; c < columns; c++) if (!id[r][c] && !right(r, c)) { next++; flood(r, c); }
  return id;
}

// ---- THE BEND.
/** [metres along, metres to the right]: the line runs through its knots, level at each of them. Two of the same height: straight. */
export type Knot = readonly [at: number, x: number];
export function through(knots: readonly Knot[], at: number): number {
  if (at <= knots[0][0]) return knots[0][1];
  for (let i = 1; i < knots.length; i++) if (at < knots[i][0]) { const [a, b] = [knots[i - 1], knots[i]], k = (at - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * k * k * (3 - 2 * k); }
  return knots[knots.length - 1][1];
}
/** How far to the right of where he started the middle of each hall lies. (Steeper than two metres to the side on three along the lens,
 * eight metres behind him, would leave the road and stand in the leaves.) */
const MIDDLE = [12, -2, -15, -29, -15, -2, 11, 0, 0, 0, 12, -1.5, -15, -1.5, 12, -1.5, 11, -2, -5] as const;
/** A field that is only run through may wind as well: [metres from its first mine, metres aside of where it began]. */
const WIND: Readonly<Record<number, readonly Knot[]>> = { 7: [[0, 0], [18, -4.5], [44, 4], [63, 0]], 16: [[0, 0], [2, 0], [18, 5], [39, -4.5], [49, -4.5], [58, -1]],
  18: [[6, 0], [30, -4.5], [44, -4.5], [70, 0], [84, 0], [108, -3]] };
export const windOf = (id: number): readonly Knot[] => WIND[id] ?? [[0, 0]];
const ends = (id: number): number => { const knots = WIND[id]; return knots ? knots[knots.length - 1][1] : 0; };
/** From a hall to the next one the road turns as soon as he is off the bank, and lies straight again a few steps before the checkpoint. */
const STRAIGHT_BEFORE = 6, STRAIGHT_AFTER = 1;

export const FIELDS: GroveField[] = [];
/** `camp`: metres from the top of the last bank to the hall. (27 at least, or the lifted views reach into one another; and ten more
 * where the road has fourteen metres to turn aside on the way.) */
interface Lie {
  /** Approach included when matching a death to this field. */
  approach?: number;
  open?: true;
}
function field(name: string, glyph: Glyph, camp: number, long: number, floor: number,
  make: (at: (x: number, v: number) => [number, number, number]) => { charges: ChargeData[]; rules?: Omit<MinefieldData, 'id' | 'p' | 's' | 'charges'>; plan: Plan }, { approach, open }: Lie = {}): GroveField {
  const id = FIELDS.length + 1, last = FIELDS[id - 2]?.top ?? 0;
  const crossing = crossingAfter(id - 1), hall = round(last + camp + (crossing?.length ?? 0));
  const from = hall + (open ? 0 : APRON), to = from + long, top = to + (open ? 0 : STRIP + BANK), middle = MIDDLE[id - 1], wind = WIND[id] ?? [[0, 0]];
  const { charges, rules, plan } = make((x, v) => [round(x + middle + through(wind, v)), floor, round(-(from + v))]);
  // A miss over a washout mustn't reveal any of the next puzzle's answers.
  // Keep the original retry area where the whole camp belongs to its field.
  const lead = approach ?? (crossing ? CHECK_BEFORE : undefined);
  const begin = id === 1 ? -24 : lead === undefined ? last : hall - lead;
  const startX = id === 1 ? 0 : lead === undefined ? MIDDLE[id - 2] + ends(id - 1) : middle;
  const across = [startX, ...wind.map(([, x]) => middle + x)], left = Math.min(...across), right = Math.max(...across);
  const one: GroveField = { id, name, glyph, hall, from, to, top, floor, plan, ...(open ? { open } : {}),
    data: { id, p: [round((left + right) / 2), floor, round(-(begin + top) / 2)], s: [round(24 + right - left), round(top - begin)], charges, ...rules } };
  FIELDS.push(one);
  return one;
}
/** A grid of touching beds: `right[row]` lists the columns that are safe. */
function bedField(at: (x: number, v: number) => [number, number, number], right: readonly (readonly number[])[], look: (row: number, column: number, safe: boolean) => { cover: ChargeCover; show?: number }, deep: number = BED[1]): { charges: ChargeData[]; plan: Plan } {
  const wired = patches(right.length, 3, (r, c) => right[r].includes(c)), charges: ChargeData[] = [], beds: NonNullable<Plan['beds']> = [], route: [number, number][] = [];
  right.forEach((safe, row) => BED_X.forEach((x, column) => {
    const v = (row + .5) * deep, good = safe.includes(column), { cover, show } = look(row, column, good);
    beds.push({ x, v, right: good, cover, show });
    const [mid, wide] = broad(x, BED[0] - .16);
    // (the cover is as large as its neighbours, though the ground it answers for runs on under the bank; black mud all round it)
    charges.push({ p: at(mid, v), plate: [wide, deep - .16], cover, lid: [round(x - mid), BED[0] - .4, round(deep - .4)], ...(good ? { kind: 'dud' as const } : { patch: wired[row][column], ...(show ? { show } : {}) }) });
  }));
  // The line through the right beds: along the row it changes column in.
  let column = right[0][0];
  right.forEach((safe, row) => {
    const v = (row + .5) * deep, onward = right[row + 1];
    if (!safe.includes(column)) column = safe[0];
    route.push([BED_X[column], v]);
    if (onward && !onward.includes(column)) { const next = safe.find(c => onward.includes(c)); if (next !== undefined) { column = next; route.push([BED_X[column], v]); } }
  });
  return { charges, plan: { beds, route: [[route[0][0], -1.5], ...route, [route[route.length - 1][0], right.length * deep + 1.5]] } };
}

// Wrong ground forgives a slip and nothing more: he has time to turn round and get off it, but it does not let him run on
// over it, nor leap on over it, and it does not stand a jump. (Every straight line over a clue field has more of it in one piece
// than a double jump goes, 10.4 m with the button held: whoever hops across without the clue comes down on it. A slide, a held
// jump, a second one and a spin go 15 m; whoever has that in his fingers may skip what he likes.)
const BEDS = { fuse: 1.8, stride: 7, land: .12, blast: 1.5, shove: 0, ripple: .1 } as const;
const CLIMB = BANK_RISE;

// ---- 1. WATCH YOUR STEP: everything is in sight, and the clue shows just that. Half out, then less and less: but none of it is
// ever hidden here, for it is what tells him to look for the rest.
field('Watch your step', 'weave', 66, 26, 0, at => {
  const rows: [number, number[], number][] = [[3, [-3.4, .6, 4.4], .5], [8.2, [-1.4, 2.7], .5], [13.2, [-4.2, -.4, 4.1], .24], [18.2, [-2.4, 1.6], .2], [22.8, [-4.4, .2, 3.6], .16]];
  const charges = rows.flatMap(([v, xs, show]) => xs.map(x => ({ x, v, show })));
  const greens = [{ x: 4.6, v: 8.6 }, { x: 4.7, v: 18 }];
  return {
    charges: [...charges.map(({ x, v, show }) => ({ p: at(x, v), ...(show ? { show } : {}) })), ...greens.map(({ x, v }) => ({ p: at(x, v), kind: 'nitro' as const, show: .5 }))],
    rules: { fuse: 1.2, land: .12, shove: 1.4 },
    plan: { charges: [...charges.map(c => ({ x: c.x, v: c.v, nitro: false })), ...greens.map(c => ({ ...c, nitro: true }))],
      route: [[-1.4, -1.5], [-1.4, 3.4], [.7, 7.8], [1.9, 12.8], [-.4, 17.6], [-2.1, 22.6], [-2.1, 27.5]] },
  };
});
// ---- 2. LEFT, LEFT, ACROSS: plank hatches, all alike. In the first two rows the wrong ones are broken, and one sees what is
// under them; then nothing. (Every way that is not on the clue meets two wrong rows running: down any line, and down the seams.)
field('Row by row', 'rows', 39, 5 * DEEP, CLIMB, at => {
  const made = bedField(at, [[0], [0], [0, 1, 2], [2], [2]], (row, _column, safe) => ({ cover: 'hatch', ...(!safe && row < 2 ? { show: row ? .16 : .24 } : {}) }), DEEP);
  return { ...made, rules: BEDS };
});
// ---- 3. LIGHT IT AND RUN: green from bank to bank, too deep to jump. One red box stands before it.
// The rows stand over the gaps of one another, and each bundle answers for all the ground about it: there is no way through,
// not even at a crawl.
const BELT = { rows: 6, across: 1.95, along: 2.1 } as const;
export const BELT_TNT = 2.2, BELT_FROM = 5.3;
function belt(at: (x: number, v: number) => [number, number, number], from: number): ChargeData[] {
  return Array.from({ length: BELT.rows }, (_, row) => Array.from({ length: row % 2 ? 6 : 5 }, (_, i): ChargeData =>
    ({ p: at((i - (row % 2 ? 2.5 : 2)) * BELT.across, from + row * BELT.along), kind: 'nitro', plate: [2, BELT.along], bare: true, show: [.5, .34, .5, .22][(i * 7 + row) % 4] }))).flat();
}
field('Light it and run', 'light', 37, 18.5, 2 * CLIMB, at => ({ charges: belt(at, BELT_FROM), rules: { ripple: .05, blast: 2, shove: 0 }, plan: { crates: [{ x: 0, v: BELT_TNT, right: true }] } }));
// ---- 4. THE RIGHT COVER: a tray is right, wherever it lies. (Three rows straight at either end: the edge between two columns is
// no line through it either.)
field('The right cover', 'covers', 39, 32, 3 * CLIMB, at => {
  const other: ChargeCover[] = ['leaves', 'iron'];
  const made = bedField(at, [[2], [2], [2], [1, 2], [0, 1], [0], [0], [0]], (row, column, safe) => ({ cover: safe ? 'tray' : other[(row * 2 + column) % 2] }));
  return { ...made, rules: BEDS };
});
// ---- 5. TRUST THE MAP: a yard of cast slabs, one like the other, and four things standing on it. The clue has the way through.
export const TILE: readonly [number, number] = [2.1, 2];
/** The way, by row of tiles: the first and the last of the columns (of five) that are safe. It turns on rows that are safe
 * right across. The two long legs are longer than a double jump, or the next turn could be reached over them, and there is a
 * wrong column between the one side and the other, or their edge would be a line all the way through. */
const WAY: readonly (readonly [number, number])[] = ([[6, 3, 4], [2, 0, 4], [6, 0, 1], [2, 0, 4], [2, 3, 4]] as const).flatMap(([rows, a, b]) => Array.from({ length: rows }, () => [a, b] as const));
field('Trust the map', 'map', 44, WAY.length * TILE[1], 4 * CLIMB, at => {
  const right = (row: number, column: number): boolean => column >= WAY[row][0] && column <= WAY[row][1], wired = patches(WAY.length, 5, right), charges: ChargeData[] = [];
  WAY.forEach((_, row) => { for (let column = 0; column < 5; column++) { const [mid, wide] = broad((column - 2) * TILE[0], TILE[0]); charges.push({ p: at(mid, (row + .5) * TILE[1]), plate: [wide, TILE[1]], cover: 'slab', lid: [round((column - 2) * TILE[0] - mid), TILE[0] - .16, TILE[1] - .16], ...(right(row, column) ? { kind: 'dud' as const } : { patch: wired[row][column] }) }); } });
  return { charges, rules: { ...BEDS, fuse: 1.5, blast: 1.4 }, plan: {
    route: [[3.15, -1.5], [3.15, 14], [-3.15, 14], [-3.15, 30], [3.15, 30], [3.15, WAY.length * TILE[1] + 1.5]],
    way: WAY.map(([a, b], row) => ({ x: (a - 2.5) * TILE[0], v: row * TILE[1], w: (b - a + 1) * TILE[0], h: TILE[1] })),
    // (one just before each corner, on the inside of it: past the jar and left, past the bare tree and right)
    marks: [{ x: .2, v: 9.4, kind: 'jar' }, { x: -4.2, v: 5.2, kind: 'roller' }, { x: 3.9, v: 21, kind: 'lamp' }, { x: -.3, v: 24.6, kind: 'tree' }] } };
});
// ---- 6. THE RAFTS: three of them aground on flooded land, and a dry way over it all from the one to the next.
export const RAFT = { half: 1.3, high: .62 } as const;
const RAFTS = [{ x: -2.2, from: -.6, to: 19 }, { x: 2.2, from: 13, to: 34 }, { x: -2.2, from: 28, to: 48.6 }];
field('The rafts', 'rafts', 37, 48, 5 * CLIMB, at => {
  const charges: ChargeData[] = [];
  // Mined from kerb to kerb, but for what lies under a raft, and wired in two halves. A hop that falls short is no reason to
  // die here: he has the whole of the fuse to get back up. (Whoever hops on over it all comes down on the same half again.)
  for (let row = 0; row < 24; row++) for (let column = 0; column < 5; column++) {
    const x = (column - 2) * TILE[0], v = (row + .5) * 2;
    if (RAFTS.some(raft => Math.abs(x - raft.x) < RAFT.half + .3 && v > raft.from - .4 && v < raft.to + .4)) continue;
    // (each piece ends at the side of a raft: what lights up red beside him stops where the wood begins)
    const [mid, wide] = broad(x, TILE[0]); let left = mid - wide / 2, right = mid + wide / 2;
    for (const raft of RAFTS) if (Math.abs(x - raft.x) >= RAFT.half + .3 && v > raft.from - 1.4 && v < raft.to + 1.4) { if (x < raft.x) right = Math.min(right, raft.x - RAFT.half - .3); else left = Math.max(left, raft.x + RAFT.half + .3); }
    charges.push({ p: at((left + right) / 2, v), plate: [round(right - left), 2], bare: true, patch: row < 12 ? 1 : 2 });
  }
  // (a blast that does not reach over the line from the one half into the other)
  return { charges, rules: { fuse: BEDS.fuse, stride: BEDS.stride, ripple: BEDS.ripple, blast: 1.3, shove: 0 }, plan: { rafts: RAFTS, route: [[-2.2, 0], [-2.2, 16], [2.2, 16], [2.2, 31], [-2.2, 31], [-2.2, 48]] } };
});
// ---- 7. DO NOT STOP: every step is on it, row against row. What goes off is behind him, for as long as he runs. (Half a
// second of doubt before the green is forgiven; a whole one is not.)
const RUN = { rows: 3.5, columns: [-4.2, -2.1, 0, 2.1, 4.2], wide: 2.1, long: 3.38 } as const;
function run(at: (x: number, v: number) => [number, number, number], long: number, greens: readonly [number, number][]): { charges: ChargeData[]; plan: Plan } {
  const charges: ChargeData[] = [];
  for (let v = 1.75; v < long; v += RUN.rows) for (const x of RUN.columns) if (!greens.some(([gx, gv]) => Math.abs(gv - v) < 1.9 && Math.abs(gx - x) < 1.5)) { const [mid, wide] = broad(x, RUN.wide); charges.push({ p: at(mid, v), plate: [wide, RUN.long], bare: true, show: [.2, .14, .24, .17][(charges.length * 5 + Math.round(v)) % 4] }); }
  charges.push(...greens.map(([x, v]) => ({ p: at(x, v), kind: 'nitro' as const, show: .55 })));
  return { charges, plan: { charges: greens.map(([x, v]) => ({ x, v, nitro: true })) } };
}
/** Nitro from one bank to the middle and a little over it, too close together to slip between: the way past is on the other side,
 * and nobody runs straight through. */
const posts = (side: -1 | 1, v: number, from = 0): [number, number][] => { const line: [number, number][] = []; for (let x = from; x < LANE / 2; x += 1.5) line.push([side * x, v]); return line; };
const RUNNING = { fuse: 1.25, ripple: .05, blast: 2, shove: 0 } as const;
field('Do not stop', 'run', 48, 63, 6 * CLIMB, at => ({ ...run(at, 63, [...posts(-1, 22.75), ...posts(1, 36.75), ...posts(-1, 50.75)]), rules: RUNNING }));
// ---- 8. THE LONG FIELD: read each row; find the right box; run.
/** The cover that is right in each row, from the first to the last. */
export const ROW_ORDER: readonly ChargeCover[] = ['leaves', 'iron', 'tray', 'leaves', 'iron'];
field('Read each row', 'list', 36, 5 * DEEP, 7 * CLIMB, at => {
  const lay: ChargeCover[][] = [['iron', 'tray', 'leaves'], ['leaves', 'tray', 'iron'], ['tray', 'tray', 'tray'], ['leaves', 'iron', 'tray'], ['iron', 'tray', 'leaves']];
  const made = bedField(at, lay.map((row, r) => row.flatMap((cover, c) => cover === ROW_ORDER[r] ? [c] : [])), (row, column) => ({ cover: lay[row][column] }), DEEP);
  return { ...made, rules: { ...BEDS, fuse: 1.5 } }; // (here he knows the rule: a little less time to turn round)
});
export const CORD_CRATES: { x: number; v: number; right: boolean }[] = [{ x: -3.6, v: 2, right: false }, { x: 0, v: 2, right: false }, { x: 3.6, v: 2, right: true }];
/** Where the cords of the boxes run to: the belt, or the boxes at the far corner. (The third only fizzes.) They run overhead, from
 * pole to pole; what carries the fire in the rule is a deep charge at either end. */
export const CORD_LINK = { belt: { x: 3.4, v: 4.6 }, boxes: { x: 4.9, v: 19.4 } } as const;
field('Which cord', 'cord', 5, 19, 8 * CLIMB, at => ({
  charges: [...belt(at, BELT_FROM + .4), { p: at(CORD_LINK.belt.x, CORD_LINK.belt.v), deep: true },
    { p: at(CORD_CRATES[0].x, CORD_CRATES[0].v), deep: true, patch: 1 }, { p: at(CORD_LINK.boxes.x, CORD_LINK.boxes.v), deep: true, patch: 1 }],
  rules: { ripple: .05, blast: 2, shove: 0 }, plan: { crates: CORD_CRATES } }));
field('Last dash', 'dash', 5, 31.5, 9 * CLIMB, at => ({ ...run(at, 31.5, [...posts(1, 12, 0), ...posts(-1, 22.5, 0)]), rules: RUNNING }));

// ---- THE BRIDGE and THE WAY DOWN: from up there the earth is firm, and the road is his to ride.
export const SUMMIT = FIELDS[9].top, SUMMIT_FLOOR = 10 * CLIMB, DESCENT = SUMMIT + 26, FOOT = DESCENT + 104;
/** At its foot the road runs straight through the yard of the works: there two pipes lie over nothing at all, to try it on. */
export const YARD = 30;

// ============================================================================================ THE SECOND HALF
// The course as it was first built had ten puzzles, and most of what they asked for was good: a choice of rails, spots to hop to,
// a line that winds, a page with its half torn off, a red box where one ought to stand, one lane of four at speed, one great jump.
// What was wrong with them was that the ground looked all alike, that the clue was out of the picture when it was wanted, and
// that a guess killed. Here they are again without that. Up to here he stepped where the paper told him to; from here on he does
// it with a verb: grind, hop, work it out, bounce, remember, ride, look, race, fly.
//
// And the green comes out of the ground. In the later fields it lies open, from bank to bank, and is what is under him when he
// falls: it needs no clue, and there is no second try over it. What he can be wrong about still clicks first, or stands in front
// of him for as long as he likes to look.

const APPROACH = 16;
// ---- 11. THE RIGHT RAIL: ten pipes on posts, in four banks, over red earth that is full of TNT. Six are wired. From one bank to the next
// they lie side by side for six metres: two thirds of a second, enough to try the hop twice.
export const PIPE = { high: .9, foot: 4 } as const;
const PIPES: readonly { from: number; to: number; xs: readonly number[]; right: number }[] = [{ from: -1.5, to: 14, xs: [-3.4, 0, 3.4], right: 0 }, { from: 8, to: 25, xs: [-1.7, 1.7], right: -1.7 }, { from: 19, to: 36, xs: [-3.4, 0, 3.4], right: 0 }, { from: 30, to: 47.5, xs: [-1.7, 1.7], right: 1.7 }];
field('The right rail', 'rails', 26 + 104 + YARD + 32, 46, 0, at => {
  const rails = PIPES.flatMap(({ from, to, xs, right }) => xs.map(x => ({ x, from, to, right: x === right }))), { charges } = run(at, 46, []);
  // (what a wired pipe lights is what lies beside it, all along it. It gives him a good half second to hop to the next one. And whoever comes
  // off a pipe falls, he does not jump about: he has a second to be up on one again)
  return { charges, rules: { ...BEDS, blast: 1.4, land: 1, stride: 8.5 }, plan: { rails, route: PIPES.flatMap(({ from, to, right }): [number, number][] => [[right, Math.max(0, from + 1.6)], [right, Math.min(46, to - 2.6)]]) } };
}, { approach: 0 });

/** The beds underneath the green. Each is straight, so on a bend it must reach the bank at both ends of the row. */
function greenBeds(at: (x: number, v: number) => [number, number, number], from: number, to: number, half = FOOT_OF_BANK): ChargeData[] {
  const charges: ChargeData[] = [], rows = Math.round((to - from) / 3), deep = (to - from) / rows;
  for (let row = 0; row < rows; row++) {
    const v = from + (row + .5) * deep, x = at(0, v)[0];
    const span = half + Math.max(Math.abs(at(0, v - deep / 2)[0] - x), Math.abs(at(0, v + deep / 2)[0] - x));
    const count = Math.ceil(span * 2 / 14), width = span * 2 / count;
    for (let i = 0; i < count; i++) charges.push({ p: at((i - (count - 1) / 2) * width, v), kind: 'nitro', plate: [round(width), round(deep)], bare: true, drawn: false });
  }
  return charges;
}

/** Bundles above the beds, thick enough to be read as a sea of green, with room round whatever stands in it. */
function bog(at: (x: number, v: number) => [number, number, number], from: number, to: number, free: (x: number, v: number) => boolean, half = FOOT_OF_BANK, bedHalf = half): ChargeData[] {
  const charges = greenBeds(at, from, to, bedHalf);
  // (a hash of the place, so that a bundle stays where it is when another one is taken away)
  const jog = (a: number, b: number): number => { let n = Math.imul(Math.round(a * 97), 374761393) ^ Math.imul(Math.round(b * 89), 668265263); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296 - .5; };
  for (let v = from + 1, row = 0; v < to - .5; v += 2.2, row++) for (let x = -half + .9 + (row % 2) * 1.25; x < half - .3; x += 2.5) {
    const px = x + jog(x, v), pv = v + jog(v, x) * .9; if (free(px, pv)) charges.push({ p: at(px, pv), kind: 'nitro', show: [.5, .34, .58, .42][Math.floor((jog(x, v + 7) + .5) * 4)] });
  }
  return charges;
}
const GREEN = { ripple: .05, blast: 1.2, shove: 0 } as const;
// ---- 12. STEPPING STONES: stumps of great trees in the green. From each of them he can reach two, and one of the two is rotten.
// A tap on Jump from a stand, the stick held where he wants to go, carries him 5.1 metres, and he always stands a little ahead of the middle:
// so far apart they are, 5.35, the good ones and the bad. He has to know where, and need not measure how far.
export const STUMP = { high: .7, wide: 1.5 } as const;
type Spot = readonly [x: number, v: number, r?: number];
function stones(at: (x: number, v: number) => [number, number, number], long: number, sound: readonly Spot[], rotten: readonly Spot[]): { charges: ChargeData[]; plan: Plan } {
  const all = [...sound.map(([x, v, r = STUMP.wide]) => ({ x, v, r, right: true })), ...rotten.map(([x, v, r = STUMP.wide]) => ({ x, v, r, right: false }))].sort((a, b) => a.v - b.v), top = ([x, y, z]: [number, number, number]): [number, number, number] => [x, round(y + STUMP.high), z];
  return {
    charges: [...bog(at, .9, long - .9, (x, v) => all.every(s => Math.hypot(s.x - x, s.v - v) > s.r + .4)), ...all.map((s): ChargeData => ({ p: top(at(s.x, s.v)), kind: s.right ? 'dud' : 'rotten', plate: [s.r * 2, s.r * 2], cover: 'stump' }))],
    plan: { stones: all, route: [[sound[0][0] * .5, -1], ...sound.map(([x, v]): [number, number] => [x, v]), [sound[sound.length - 1][0] * .7, long + 1]] },
  };
}
field('Stepping stones', 'stones', 38, 41.4, CLIMB, at => ({ rules: GREEN, ...stones(at, 41.4,
  [[-1.8, 4.7], [1.4, 9], [3.6, 13.9], [.8, 18.4, 2], [-2.6, 22.5], [-3.4, 27.8], [-.2, 32.1], [2.6, 36.7]],
  [[2.6, 4.6], [-4.2, 9.5], [-1.4, 13.6], [4.9, 19.1], [2.6, 23.4], [.4, 27], [-4.3, 33.1], [-2, 37.1]]) }), { approach: APPROACH });

// ---- 13. THE TORN PAGE: planks again, and a third of the paper is gone. What is missing can be worked out: in every row one is right.
export const TORN_DEEP = 4.4;
field('The torn page', 'torn', 38, 9 * TORN_DEEP, 2 * CLIMB, at => ({ ...bedField(at, [[1], [1, 2], [2], [2], [2], [0, 1, 2], [0], [0], [0]], () => ({ cover: 'hatch' }), TORN_DEEP), rules: { ...BEDS, fuse: 1.5, stride: 6 } }), { approach: APPROACH });

// ---- 14. RED IS RIGHT: pallets in the green, three to a row, and on one of the three stands a red box. Under the other two it glows.
/** (`high`: whoever stands on one, and be it on its edge, has his feet over everything that lies on the ground beside it.) */
export const PALLET = { high: .4, wide: 2.9, across: 3.3 } as const;
const RED = [1, 2, 2, 1, 0, 0, 1, 2] as const;
/** Metres into the field, row by row: from a red box to the next one it is as far as a box throws him when he holds the stick, 5.7 m,
 * whether straight on or aside. */
const RED_ROWS = [4.6, 9.3, 15, 19.7, 24.4, 30.1, 34.8, 39.5] as const, RED_LONG = 43.4;
field('Red is right', 'red', 38, RED_LONG, 3 * CLIMB, at => {
  // Only the raised wood bears him. The green continues under the pallets, including the seams down either side of each one.
  const beds: NonNullable<Plan['beds']> = [], crates: NonNullable<Plan['crates']> = [], charges = greenBeds(at, .8, RED_LONG - .8);
  RED.forEach((right, row) => { const v = RED_ROWS[row]; for (const column of [0, 1, 2]) {
    const x = (column - 1) * PALLET.across, good = column === right, plate: [number, number] = [PALLET.wide, PALLET.wide];
    beds.push({ x, v, right: good, cover: 'pallet' }); if (good) crates.push({ x, v, right: true });
    // (a plate for the good one as well: it knocks under his foot. It lies in the wood that bears him)
    const [a, y, z] = at(x, v), p: [number, number, number] = [a, round(y + PALLET.high - .3), z];
    charges.push(good ? { p, kind: 'dud', plate, cover: 'pallet' } : { p, kind: 'nitro', plate, cover: 'pallet', show: .3 });
  } });
  // Between the rows and beside the pallets there is no foot's breadth without it. (What is drawn there answers only for its own middle, the
  // rest is the bed's: a bundle of its own feels a foot three hands off, and he who stands on the edge of good wood is on good wood.)
  const half = PALLET.wide / 2;
  for (let row = 0; row <= RED.length; row++) { const from = row ? RED_ROWS[row - 1] + half : .8, to = row < RED.length ? RED_ROWS[row] - half : RED_LONG - .8, mid = (from + to) / 2, two = to - from > 2.1 ? [-.45, .45] : [-.12, .12]; for (let i = 0; i < 5; i++) charges.push({ p: at((i - 2) * 2.3 + (row % 2 ? .6 : -.5), mid + two[i % 2]), kind: 'nitro', plate: [1.2, 1.2], bare: true, show: [.5, .36, .56, .42][(i * 3 + row) % 4] }); }
  for (const [row, v] of RED_ROWS.entries()) for (const x of [-5.35, 5.35]) charges.push({ p: at(x, v), kind: 'nitro', plate: [1.3, PALLET.wide], bare: true, show: row % 2 ? .5 : .36 });
  return { charges, rules: GREEN, plan: { beds, crates, route: [[0, -1.5], ...crates.map((c): [number, number] => [c.x, c.v]), [1.6, RED_LONG + 1.4]] } };
}, { approach: APPROACH });

// ---- 15. BY LIGHTNING: stumps again, three to a row, and one of the three is sound. The paper is whole. Its lamp is broken.
field('By lightning', 'dark', 38, 37, 4 * CLIMB, at => ({ rules: GREEN, ...stones(at, 37,
  [[3.3, 4.6], [.2, 9.1], [-3.2, 13.6], [-3.4, 18.4], [-.2, 23], [3.3, 27.5], [.1, 32.1]],
  [[-.2, 4.8], [-3.5, 4.5], [3.6, 9.4], [-3.3, 8.9], [.3, 14], [3.5, 13.8], [.2, 18.2], [3.6, 18.6], [3.4, 23.2], [-3.6, 22.8], [0, 27.7], [-3.5, 27.6], [3.5, 32.2], [-3.4, 32]]) }), { approach: APPROACH });

// ---- 16. THE LONG LINE: the road ends, and two pipes go on over the green, side by side, winding between the trees. Where the one is
// broken the other is whole, and on the only straight piece a green box stands on the line. Then that breaks off as well. But as he
// set out the lightning went into a dead giant at the far end: it has cleared the last of the green, and lies across it.
export const LINE = { high: .9, half: 9, over: 44, foot: 80.4, tall: 20, wake: 54, bare: [58, 60.6] } as const;
const LINES = [{ side: -1.7, from: -2, to: 25 }, { side: 1.7, from: 13, to: 60 }];
field('The long line', 'line', 40, 79, 5 * CLIMB, at => {
  const bank = LINE.half + .6; // The road reaches .2 m past the bundles and the outer .4 m of a bed is inert.
  const clear = (x: number, v: number): boolean => LINES.every(l => v < l.from || v > l.to || Math.abs(x - l.side) > .55);
  const charges = bog(at, .9, LINE.bare[0], clear, LINE.half, bank);
  // What the stroke takes with it hangs together, and one bundle of it feels him coming from afar: that is the stroke.
  const last = bog(at, LINE.bare[1], 78.4, (x, v) => Math.abs(x - LINES[1].side) > 1.3 && Math.round(x * 3 + v) % 2 === 0, LINE.half, bank).map(c => ({ ...c, patch: 1 }));
  // (its blast reaches the cord beside it, and that hangs on all the others)
  charges.push(...last, { p: at(4.4, LINE.bare[1] + 1.2), kind: 'nitro', show: .6, wake: LINE.wake }, { p: at(4.4, LINE.bare[1] + 2.2), deep: true, patch: 1 });
  return { charges, rules: { ...GREEN, fuse: .25 }, plan: { lines: LINES, trunk: { side: LINES[1].side, from: LINE.foot - LINE.tall, to: LINE.foot } } };
}, { approach: 0 });

// ---- 17. PUT OUT THE LIGHT: wooden lids, all alike, in broad lamplight, and no plan of them: none is needed. He comes past the lamp and
// it goes out, and in the dark there is green round the edge of every one that is wrong.
export const LIDS = { deep: 3.2, logs: 3, lamps: [[-1.3, -1.6], [2.2, 20.7]] } as const;
/** The columns that are free, row by row; an empty row is green right across, and he hops it. Between the two halves lie round logs. */
const FREE: readonly (readonly number[] | 'logs')[] = [[1], [1, 2], [2], [], [2, 3], [3], 'logs', [2], [1, 2], [0, 1], [], [0], [0, 1]];
field('Put out the light', 'lids', 38, 12 * LIDS.deep + LIDS.logs, 6 * CLIMB, at => {
  const charges: ChargeData[] = [], beds: NonNullable<Plan['beds']> = []; let v = 0;
  for (const free of FREE) {
    if (free === 'logs') { v += LIDS.logs; continue; }
    for (const column of [0, 1, 2, 3]) {
      const x = [-3.94, -1.31, 1.31, 3.94][column], right = free.includes(column), [mid, wide] = broad(x, 2.56), mine = v + LIDS.deep / 2;
      beds.push({ x, v: mine, right, cover: 'hatch' });
      charges.push({ p: at(mid, mine), plate: [wide, LIDS.deep - .1], cover: 'hatch', lid: [round(x - mid), 2.36, LIDS.deep - .3], ...(right ? { kind: 'dud' as const } : { kind: 'nitro' as const, veil: v < 6 * LIDS.deep ? 1 : 2 }) });
    }
    v += LIDS.deep;
  }
  return { charges, rules: { ...GREEN, blast: 1.6, lamps: LIDS.lamps.map(([x, w]) => at(x, w)) }, plan: { beds } };
}, { approach: APPROACH });

// ---- 18. THE DOORS: on the board, downhill in bends, and the road goes up behind him. Three times a wall stands right across with a door to
// each of its four lanes, all shut with planks, and over them the paper says which: read at a ride. Behind the others it is green.
export const DOORS = { lanes: [-4.5, -1.5, 1.5, 4.5], wide: 3, half: 6.3, runUp: 36, pier: .42, deep: 1.2, high: 3.6 } as const;
const WALLS = [{ v: 40, right: 1 }, { v: 80, right: 3 }, { v: 118, right: 2 }];
field('The doors', 'doors', 72, 124, 7 * CLIMB, at => ({
  // Two bundles high against the planks. An ordinary ollie cleared a single bundle and let him ignore the paper.
  charges: WALLS.flatMap(({ v, right }) => DOORS.lanes.flatMap((x, lane): ChargeData[] => {
    if (lane === right) return [];
    // A plate spares the outer .4 m at each edge. Cover the full lane, including a rider against the outside wall.
    const p = at(x, v + 1.5), foot: ChargeData = { p, kind: 'nitro', plate: [DOORS.wide + .8, 2.4], bare: true, show: .95 };
    return [foot, { ...foot, p: [p[0], round(p[1] + 1.05), p[2]], show: 1 }];
  })),
  rules: { ...GREEN, blast: 1.6 }, plan: { walls: WALLS } }), { approach: 0, open: true });

// ---- 19. THE JUMP: the road breaks off. Its last slab is tilted up, and behind it there is a hole full of green, twenty-one metres
// across: out of reach on foot, whatever he tries. The way here has given him the speed.
export const LEAP = { flat: 30, slab: 14, high: 2.5, hole: 21, deep: 4 } as const;
field('The jump', 'leap', 0, LEAP.flat + LEAP.slab + LEAP.hole, 7 * CLIMB, at => {
  const down = (x: number, v: number): [number, number, number] => { const [a, y, z] = at(x, v); return [a, round(y - LEAP.deep), z]; };
  // (its beds run on under both walls: the edge of one forgives a foot, and here there is nothing beside it that he could be forgiven for)
  return { charges: bog(down, LEAP.flat + LEAP.slab - .6, LEAP.flat + LEAP.slab + LEAP.hole + .6, (_x, v) => v > LEAP.flat + LEAP.slab + .7 && v < LEAP.flat + LEAP.slab + LEAP.hole - .7), rules: GREEN, plan: {} };
}, { approach: 0, open: true });

/** Behind it the road goes round the foot of the mountain, a little downhill, and into it. The way out is some steps inside. */
export const LAST = FIELDS[FIELDS.length - 1].to, MOUTH = LAST + 84, GATE = MOUTH + 20, END = GATE + 4, FALLS = 2;

/** Where the clues of each field hang: which sheet (nightmareGrove/prints.ts), and how many metres past the first log. A sheet is
 * whole in the picture until he is a step or two from it, so it stands where the ground it explains ends for him; the next one
 * takes over there. */
export const HANGS: readonly (readonly (readonly [sheet: number, v: number])[])[] = [[[0, 5.5]], [[1, 7], [2, 20]], [[3, 4.5]], [[4, 7], [5, 20]], [[6, 7], [7, 19.5], [15, 31.5]], [[8, 5]], [[9, 5.5]], [[10, 7], [11, 20]], [[12, 3.5]], [[13, 5.5]],
  // (a sheet hands over to the next as he passes it, and that one begins where he then is: it never shows him ground that he has not come to yet
  // instead of the ground he is on. Two of them hang there twice.)
  [[17, 13.4], [18, 31.2]], [[19, 12.2], [20, 21.6], [35, 35.3]], [[21, 8], [21, 19], [22, 31]], [[23, 7]], [[24, 12.3], [25, 21.6], [36, 30.7]], [[26, 9], [26, 26], [27, 47]], [[28, 6]], [[29, -26], [30, 40], [31, 80], [32, 118]], [[33, 24]]];

// Insert each crossing after the old camp has finished turning. Keep the
// approach to the doors, including the whole acceleration lane, on solid ground.
export const PATHS = CROSSINGS.map(c => {
  const next = FIELDS[c.after], end = round(next.hall - (next.open ? DOORS.runUp + 3 : STRAIGHT_BEFORE));
  return { ...c, start: round(end - c.length), end };
});

/** The whole of the road's middle, from where he starts to the gate. */
const ROAD: readonly Knot[] = [[4, 0], [40, MIDDLE[0]],
  // (the way down swings out twice; before the lanes it is straight for as long as he needs to get up speed; and at the end it goes
  // round the mountain's foot to the left)
  ...FIELDS.flatMap((f, i): Knot[] => {
    if (f.glyph === 'leap') return [];
    const knots: Knot[] = [], path = PATHS.find(p => p.after === i);
    if (f.id === 11) knots.push([DESCENT, 0], [DESCENT + 34, 8], [DESCENT + 74, -8], [FOOT + 2, 0], [FOOT + YARD, 0]);
    if (path) knots.push([path.start, MIDDLE[i]]);
    knots.push([f.hall - (f.open ? DOORS.runUp + 3 : STRAIGHT_BEFORE), MIDDLE[i]]);
    for (const [v, x] of WIND[f.id] ?? []) knots.push([f.from + v, MIDDLE[i] + x]);
    if (!f.open) knots.push([f.top + STRAIGHT_AFTER, MIDDLE[i] + ends(f.id)]);
    return knots;
  }), [LAST + 14, MIDDLE[18]], [LAST + 66, MIDDLE[18] - 16]];
/** Where the middle of the road lies, `s` metres down the course: metres to the right of where he started. */
export const bendAt = (s: number): number => through(ROAD, s);
/** How far the road is turned there: degrees about Y, as a piece that lies along it wants them (to the right is less than nothing). */
export const turnAt = (s: number): number => -Math.atan((bendAt(s + .5) - bendAt(s - .5))) * 180 / Math.PI;

