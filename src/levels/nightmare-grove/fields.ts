import type { ChargeCover, ChargeData } from '../../buriedCharges';
import type { MinefieldData } from '../../minefields';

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

export type Glyph = 'weave' | 'rows' | 'light' | 'covers' | 'map' | 'rafts' | 'run' | 'list' | 'cord' | 'dash';
export interface GroveField {
  id: number; name: string; glyph: Glyph;
  /** Where the hall begins, where the mined ground begins and ends, where its bank ends; and the height of its floor. */
  hall: number; from: number; to: number; top: number; floor: number;
  data: MinefieldData;
  /** What the clue shows, in the field's own metres: across -LANE/2..LANE/2, along 0..(to - from). */
  plan: Plan;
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
const MIDDLE = [12, -2, -15, -29, -15, -2, 11, 0, 0, 0] as const;
/** A field that is only run through may wind as well: [metres from its first mine, metres aside of where it began]. */
const WIND: Readonly<Record<number, readonly Knot[]>> = {};
const ends = (id: number): number => { const knots = WIND[id]; return knots ? knots[knots.length - 1][1] : 0; };
/** From a hall to the next one the road turns as soon as he is off the bank, and lies straight again a few steps before the checkpoint. */
const STRAIGHT_BEFORE = 6, STRAIGHT_AFTER = 1;

export const FIELDS: GroveField[] = [];
/** `camp`: metres from the top of the last bank to the hall. (27 at least, or the lifted views reach into one another; and ten more
 * where the road has fourteen metres to turn aside on the way.) */
function field(name: string, glyph: Glyph, camp: number, long: number, floor: number,
  make: (at: (x: number, v: number) => [number, number, number]) => { charges: ChargeData[]; rules?: Omit<MinefieldData, 'id' | 'p' | 's' | 'charges'>; plan: Plan }): GroveField {
  const id = FIELDS.length + 1, last = FIELDS[id - 2]?.top ?? 0, hall = last + camp, from = hall + APRON, to = from + long, top = to + STRIP + BANK, middle = MIDDLE[id - 1], wind = WIND[id] ?? [[0, 0]];
  const { charges, rules, plan } = make((x, v) => [round(x + middle + through(wind, v)), floor, round(-(from + v))]);
  // The earth is too soft for wheels, in the camps as well, or he would fly over it all on his board. (After the last bank it
  // is firm, and the way down is his.)
  // (the ground a field answers for begins at the end of the one before it, and is as wide as the road wanders on the way)
  const begin = id === 1 ? -24 : last, across = [id === 1 ? 0 : MIDDLE[id - 2] + ends(id - 1), ...wind.map(([, x]) => middle + x)], left = Math.min(...across), right = Math.max(...across);
  const one: GroveField = { id, name, glyph, hall, from, to, top, floor, plan,
    data: { id, p: [round((left + right) / 2), floor, round(-(begin + top) / 2)], s: [round(24 + right - left), round(top - begin)], charges, soft: true, ...rules } };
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
  return { charges, rules: { ...BEDS, blast: 1.4 }, plan: {
    route: [[3.15, -1.5], [3.15, 14], [-3.15, 14], [-3.15, 30], [3.15, 30], [3.15, WAY.length * TILE[1] + 1.5]],
    way: WAY.map(([a, b], row) => ({ x: (a - 2.5) * TILE[0], v: row * TILE[1], w: (b - a + 1) * TILE[0], h: TILE[1] })),
    // (one just before each corner, on the inside of it: past the jar and left, past the bare tree and right)
    marks: [{ x: .2, v: 9.4, kind: 'jar' }, { x: -4.2, v: 5.2, kind: 'roller' }, { x: 3.9, v: 21, kind: 'lamp' }, { x: -.3, v: 24.6, kind: 'tree' }] } };
});
// ---- 6. THE RAFTS: three of them aground in a flooded paddy, and a dry way over it all from the one to the next.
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
  return { ...made, rules: BEDS };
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

/** Where the clues of each field hang: which sheet (nightmareGrove/prints.ts), and how many metres past the first log. A sheet is
 * whole in the picture until he is a step or two from it, so it stands where the ground it explains ends for him; the next one
 * takes over there. */
export const HANGS: readonly (readonly (readonly [sheet: number, v: number])[])[] = [[[0, 5.5]], [[1, 7], [2, 20]], [[3, 4.5]], [[4, 7], [5, 20]], [[6, 7], [7, 19.5], [15, 31.5]], [[8, 5]], [[9, 5.5]], [[10, 7], [11, 20]], [[12, 3.5]], [[13, 5.5]]];
export const SUMMIT = FIELDS[FIELDS.length - 1].top, SUMMIT_FLOOR = 10 * CLIMB;

/** The whole of the road's middle, from where he starts to the gate. */
const ROAD: readonly Knot[] = [[4, 0], [40, MIDDLE[0]],
  ...FIELDS.flatMap((f, i): Knot[] => [[f.hall - STRAIGHT_BEFORE, MIDDLE[i]], ...(WIND[f.id] ?? []).map(([v, x]): Knot => [f.from + v, MIDDLE[i] + x]), [f.top + STRAIGHT_AFTER, MIDDLE[i] + ends(f.id)]])];
/** Where the middle of the road lies, `s` metres down the course: metres to the right of where he started. */
export const bendAt = (s: number): number => through(ROAD, s);
/** How far the road is turned there: degrees about Y, as a piece that lies along it wants them (to the right is less than nothing). */
export const turnAt = (s: number): number => -Math.atan((bendAt(s + .5) - bendAt(s - .5))) * 180 / Math.PI;

