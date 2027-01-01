import type { CustomComponent } from '../../level';
import { GROVE_EARTH, UNDERFOOT } from '../../nightmareGrove/ground';
import { BANK, BANK_RISE, bendAt, DESCENT, DOORS, FALLS, FIELDS, FOOT, HANGS, LANE, LAST, LEAP, LINE, MOUTH, PATHS, STRIP, SUMMIT, SUMMIT_FLOOR } from './fields';

// THE LIE OF THE LAND. An old road to a town that everybody has left: through the last houses, the jungle that has closed over it,
// a plantation, the yard of a big house, flooded fields, along a dyke, up a street and the ramp of the bridge, over the river, and down
// the far embankment. There begins what lies before the mountain, a quarry and its light railway, as dead as the town: the yard of the
// works, a mire that was a pit once, the loading floor, a pond, a burnt wood, a wood that stands in water, the yard of the store where the
// explosives were kept, the road the rock was blasted away for, a ravine; and the tunnel. s is metres down the course from where he starts, x metres to his right.

const r2 = (v: number): number => Math.round(v * 100) / 100, r3 = (v: number): number => Math.round(v * 1000) / 1000;
export const smooth = (t: number): number => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
const hash = (x: number, y: number): number => { let n = Math.imul(x, 374761393) ^ Math.imul(y, 668265263); n = Math.imul(n ^ n >>> 13, 1274126177); return ((n ^ n >>> 16) >>> 0) / 4294967296; };
export function noise(x: number, y: number): number {
  const a = Math.floor(x), b = Math.floor(y), u = x - a, v = y - b, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v), mix = (p: number, q: number, k: number): number => p + (q - p) * k;
  return mix(mix(hash(a, b), hash(a + 1, b), s), mix(hash(a, b + 1), hash(a + 1, b + 1), s), t) * 2 - 1;
}
const remembered = <T>(work: (s: number) => T): (s: number) => T => { const known = new Map<number, T>(); return s => { let v = known.get(s); if (v === undefined) known.set(s, v = work(s)); return v; }; };

export const LAND_END = MOUTH + 40, LAND_START = -34;
/** A place in the camp behind field `id`: metres from the top of its bank. */
export const after = (id: number, d: number): number => r2(FIELDS[id - 1].top + d);
/** The washouts have their own planting. Continue a scatter run on the far bank. */
export function skipCrossing(s: number): number {
  const path = PATHS.find(p => s >= p.start && s < p.end);
  return path ? s + path.length : s;
}

/** Where one kind of country goes over into the next. */
const past = (id: number, d: number): number => r2(FIELDS[id - 1].top + d), short = (id: number, d: number): number => r2(FIELDS[id - 1].hall - d);
const ENDS = { houses: 44, jungle: past(2, 20), plantation: past(4, 2.5), hall: short(5, 1), yard: past(5, 3.5), flood: past(6, 4.5), drop: short(7, 2), dyke: short(8, 23), street: short(9, 1.5), ramp: SUMMIT, bridge: DESCENT, bank: FOOT,
  works: past(11, 3), mire: past(12, 5), store: past(13, 5), pond: past(14, 6), burnt: past(15, 6), wood: past(16, 6), magazine: past(17, 8), cut: FIELDS[17].to, brink: MOUTH, inside: LAND_END } as const;
export type Place = keyof typeof ENDS;
/** Where each kind of country begins and ends: they follow one another. */
export const PLACE = Object.fromEntries(Object.entries(ENDS).map(([name, to], i, all) => [name, [i ? all[i - 1][1] : LAND_START, to]])) as unknown as Readonly<Record<Place, readonly [number, number]>>;
export const placeAt = (s: number): Place => { for (const [name, [a, b]] of Object.entries(PLACE)) if (s >= a && s < b) return name as Place; return s < 0 ? 'houses' : 'inside'; };
/** 1 inside a stretch, 0 outside, eased over `soft` metres at either end. */
const inside = (s: number, [a, b]: readonly [number, number] | readonly number[], soft = 6): number => smooth((s - a) / soft + .5) * smooth((b - s) / soft + .5);

/** The last slab of the road, tilted up, and the hole behind it: metres over the road, `w` metres from where that field begins. */
const leapAt = (w: number): number => w < LEAP.flat || w >= LEAP.flat + LEAP.slab + LEAP.hole ? 0 : w < LEAP.flat + LEAP.slab ? LEAP.high * ((w - LEAP.flat) / LEAP.slab) ** 1.5 : -LEAP.deep;
/** The floor he runs on. */
export function floorAt(s: number): number {
  for (const f of FIELDS) {
    if (f.id === 11 && s < FOOT) return downAt(s);
    if (f.open) { if (s < f.to) return f.floor + (f.glyph === 'leap' ? leapAt(s - f.from) : 0); continue; }
    if (s < f.to + STRIP) return f.floor;
    if (s < f.top) return f.floor + BANK_RISE * (s - f.to - STRIP) / BANK;
  }
  // Round the foot of the mountain it falls a little, so that nobody comes to a stop there.
  return FIELDS[FIELDS.length - 1].floor - FALLS * smooth((s - LAST - 16) / 50);
}
function downAt(s: number): number {
  // From the bridge it goes down in three long slopes with a landing between them, all the way he has climbed.
  const t = (s - DESCENT) / (FOOT - DESCENT);
  if (t <= 0) return SUMMIT_FLOOR;
  if (t >= 1) return 0;
  const legs = [[0, .28], [.36, .64], [.72, 1]]; let down = 0;
  for (const [a, b] of legs) down += smooth((t - a) / (b - a)) * .35 + Math.max(0, Math.min(1, (t - a) / (b - a))) * .65;
  return SUMMIT_FLOOR * (1 - down / 3);
}
/** Half the width of the floor. The fields are halls of one width up to the top of the bank; between them the camps open
 * out, each by so much. */
const HALL = LANE / 2 + .35, WIDE = [8.4, 8.4, 8, 8, 9, 8, 9.4, 8, 0, 0, 0, 8.8, 8.6, 9, 8.6, 9, 8.6, 8.6, 0];
const CAMPS: readonly (readonly [number, number, number])[] = [[-24, 50, 8.4], [51, 62, 8],
  ...FIELDS.slice(1).flatMap((f, i) => WIDE[i + 1] ? [[FIELDS[i].top + .1, f.hall - 1.6 - (f.open ? DOORS.runUp : 0), WIDE[i + 1]] as const] : []), [SUMMIT + .1, DESCENT + 5, 8.6], [DESCENT + 4, FOOT + 3, 5.7], [FOOT - 2, FIELDS[10].hall - 1.6, 9.6],
  // (the long line winds over a bog as wide as a pond)
  [FIELDS[15].hall - 2, FIELDS[15].top, LINE.half + .2],
  // (and where he rides through the rock the road is wider, for he needs all of it)
  [FIELDS[17].from - DOORS.runUp - 6, FIELDS[17].to + 10, DOORS.half]];
export const halfAt = remembered(s => {
  let half = HALL;
  for (const [a, b, wide] of CAMPS) if (s > a && s < b) half = Math.max(half, HALL + (wide - HALL) * smooth((s - a) / 6) * smooth((b - s) / 6));
  return half - .9 * smooth((s - MOUTH + 6) / 5); // (the tunnel is not as wide as the road)
});
/** A straight railway spur through the bank opposite the old hall.
 * Convert from road coordinates before cutting the slope or clearing brush. */
export const SPUR = { x: 6.4, s: after(4, 16), yaw: -58 } as const;
const angle = SPUR.yaw * Math.PI / 180, sin = Math.sin(angle), cos = Math.cos(angle);
export function spurCut(x: number, s: number): number {
  const dz = SPUR.s - s;
  if (x < 0 || Math.abs(dz) > 16) return 0;
  const dx = x + bendAt(s) - SPUR.x - bendAt(SPUR.s);
  const across = dx * cos - dz * sin, depth = -dx * sin - dz * cos;
  return smooth((5 - Math.abs(across)) / 1.5) * smooth(depth + 1) * smooth((19 - depth) / 4);
}

/** THE LOST LOAD lies in a pocket of the jungle, to the right of the sixth camp. */
export const LOST = { x: 11, s: after(6, 22.5), reach: 15.6 } as const;
/** How far the floor goes to either side (x < 0: to his left). */
export function edgeAt(x: number, s: number): number {
  const half = halfAt(s);
  return x > 0 && s > LOST.s - 13 && s < LOST.s + 13 ? half + (LOST.reach - half) * smooth((s - LOST.s + 12) / 6) * smooth((LOST.s + 12 - s) / 6) : half;
}

/** Ground beside the road that was made level once: the yard under the crane, the loading floor with its shed, the ground before the store
 * (dress2.ts sets them down there). From where to where along the course, and across it in the world's own measure, metres to the right of where
 * he started, for the road turns away from these places; and how high over the road. */
const LEVEL: readonly { x: readonly [number, number]; s: readonly [number, number]; high: number }[] = [
  { x: [-20, 6], s: [FOOT + 20, FOOT + 53], high: .03 }, { x: [-7, 15], s: [after(12, 5), after(12, 34)], high: .04 }, { x: [-19, 6], s: [after(16, 8), after(16, 31)], high: .05 }];
/** Behind the pipes the road turns to the left, and the railway goes on to the right, down into the flooded pit: where its middle crosses the edge
 * of the road (`x` again in the world's own measure), and how many metres it goes to the right for each one down the course. */
export const DROWNED = { x: 18.2, s: after(11, 9.5), slant: .6 } as const;

/** The river under the bridge; the level of the flooded land beside the dyke. */
export const FLOOD = .3, RIVER = 6, RIVER_FROM = SUMMIT - 12, RIVER_TO = DESCENT + 22;
const rises = remembered(s => ({ floor: floorAt(s), high: [0, 40].map(side => 2.7 + .9 * noise(s * .045 + side, 3) + .5 * noise(s * .13 + side, 9)) }));
/** So far beside the brink it is level still: there lay the railway. */
const LEDGE = 3.3;
/** 1 where the ground lies between the lens and a clue: there the bank to his left is low, or it would hide the foot of the paper. */
const CLUES_AT = FIELDS.flatMap((f, i) => HANGS[i].map(([, v]) => f.from + v)), before = remembered(s => Math.max(0, ...CLUES_AT.map(at => smooth((s - at + 21) / 5) * smooth((at + 5 - s) / 4))));
/** The land out to where the picture ends. */
export function landAt(x: number, s: number): number {
  const out = Math.abs(x) - edgeAt(x, s), { floor, high } = rises(s);
  if (out <= 0) return floor;
  // A bank at the edge of the floor, then rising ground: that is the jungle.
  const rough = noise(x * .12, s * .12) * smooth((out - 2) / 4), jungle = high[x < 0 ? 0 : 1] * smooth(out / 2.6) + (out > 2 ? .13 * (out - 2) + .9 * rough : 0);
  let up = jungle;
  if (x < 0) up += (.95 * smooth(out / 2.6) + .3 * rough - up) * before(s) * smooth((14 - out) / 5);
  const blend = (to: number, k: number): void => { up += (to - up) * k; };
  // A pavement before the houses; the flat floor of the plantation; the court of the old hall, to his left; the garden of the villa.
  blend(.02 * smooth(out / .1) + .05 * Math.max(0, out - 7) + .3 * rough * smooth((out - 7) / 4), inside(s, PLACE.houses, 8));
  blend(.75 * smooth(out / 2.2) + .25 * rough, inside(s, PLACE.plantation, 10));
  blend((x < 0 ? .3 : 1.1) * smooth(out / 1.6) + (out > 17 ? .1 * (out - 17) : 0) + (x < 0 ? 0 : .3 * rough), inside(s, PLACE.hall, 8));
  blend((x > 0 ? .45 : 1.3) * smooth(out / 1.6) + .3 * rough, inside(s, PLACE.yard, 8));
  // Water to either side, behind a low bund; along the dyke it lies lower than the road.
  blend(.42 * smooth(out / .5) * smooth((2.2 - out) / .9) - .12 * smooth((out - 1.4) / .8), inside(s, PLACE.flood, 8));
  blend(.22 * smooth(out / .4) - 1.7 * smooth((out - .7) / 3), inside(s, PLACE.dyke, 8));
  blend(.02 * smooth(out / .1), inside(s, PLACE.street, 6));
  // The yard of the works: flat, with room for what stands about in it. The loading floor, to his right.
  blend(.6 * smooth(out / 2) + .35 * rough, inside(s, PLACE.works, 10));
  blend((x > 0 ? .5 : 1.5) * smooth(out / 1.8) + .35 * rough, inside(s, PLACE.store, 8)); blend((x > 0 ? .4 : 1.3) * smooth(out / 1.8) + .35 * rough, inside(s, PLACE.magazine, 8));
  // Standing water, behind a rim of mud that he does not get over. (Where the railway goes down into it there is a gap in that.)
  const world = x + bendAt(s), gap = x > 0 ? smooth((2.5 - Math.abs(world - DROWNED.x - DROWNED.slant * (s - DROWNED.s))) / 1.1) * smooth((s - DROWNED.s + 6) / 2) * smooth((DROWNED.s + 11 - s) / 3) : 0;
  for (const wet of [PLACE.mire, PLACE.pond]) blend((.5 * smooth(out / .6) * smooth((2.6 - out) / 1.1) - .1 * smooth((out - 1.6) / .9) + .12 * rough) * (1 - gap) + gap * Math.max(-.1, .02 - .05 * Math.max(0, out - .6)), inside(s, wet, 8));
  // The burnt wood: earth in low humps. The wood in the water: hardly a rim, and here and there a hump of mud that a tree has gathered.
  blend(.55 * smooth(out / 1.8) + .6 * rough + .035 * Math.max(0, out - 4), inside(s, PLACE.burnt, 8));
  blend(.26 * smooth(out / .5) * smooth((2.1 - out) / 1) - .12 * smooth((out - 1.2) / .8) + .34 * smooth((noise(x * .17 + 5, s * .15) - .34) / .3) * smooth((out - 2.6) / 2), inside(s, PLACE.wood, 8));
  for (const { x: across, s: along, high: level } of LEVEL) blend(level, inside(world, across, 4) * inside(s, along, 5));
  // The rock stands back a few steps from the road, and straight up: that is columns, piece beside piece (dress2.ts). This here is the hill
  // behind them, and it rises where they hide it. On his right it ends before the ravine, far off sooner than near by, and the land goes down.
  const wall = 1.1 * smooth((out - .8) / 3.4) + 5.8 * smooth((out - 8.6) / 5.4) + .06 * Math.min(16, Math.max(0, out - 10)) + .8 * rough, ends = smooth((PLACE.cut[1] - 7 - .6 * Math.max(0, Math.min(16, out - 5)) - s) / 11);
  blend(x < 0 ? wall : Math.min(wall, wall * ends + .1), inside(s, PLACE.cut, 9)); blend(x < 0 ? wall : Math.max(-15, .1 - .62 * Math.max(0, out - LEDGE)) + .5 * rough, inside(s, [PLACE.brink[0], PLACE.brink[1] + 4], 6));
  let y = floor + up;
  const to = (level: number, k: number): void => { y += (level - y) * k; };
  // The houses beside the ramp stand where the street stood: the road climbs away from them between two walls.
  to(FIELDS[7].floor + .02 - .3 * smooth((out - 9) / 8), smooth((s - PLACE.ramp[0] + 2) / 6) * smooth((RIVER_FROM + 4 - s) / 8) * smooth((out - .3) / .12));
  // The river. (What is seen of it is its own water: this is its bed.)
  const over = smooth((s - RIVER_FROM) / 10) * smooth((RIVER_TO - s) / 14); to(RIVER - 2, over * smooth((out - .3) / .12));
  // The far embankment falls away in grass on both sides; at its foot the jungle closes over the road again.
  const far = smooth((s - RIVER_TO + 10) / 12) * smooth((FOOT + 3 - s) / 9); if (far > 0) to(Math.max(FLOOD, floor + .12 - .62 * Math.max(0, out - .9)), far * (1 - over));
  // Where the mountain comes down to the road the ground comes up again on his right, to the foot of the rock. Over the mouth of the tunnel and
  // behind it it is as high as that hides, and no wider: or a wall of earth would stand beside the mountain.
  if (x > 0) to(floor + .5 * rough - .1 * Math.max(0, out - 8) - 14 * smooth((out - 24) / 40), smooth((s - MOUTH + 46) / 38));
  to(floor + (9 * smooth((out - .3) / 2.4) + .5 * Math.max(0, Math.min(14, out) - 2)) * smooth((21 - out) / 8) + rough - 14 * smooth((out - 24) / 40), smooth((s - MOUTH - .4) / 2));
  to(floor, spurCut(x, s));
  return y;
}
/** 0 in a hall, 1 in a camp, and a pace and a half from the one to the other. */
export const campAt = remembered(s => { let camp = 1; for (const f of FIELDS) camp = Math.min(camp, s < f.hall - .6 ? smooth((f.hall - .6 - s) / 1.5) : s > f.top ? smooth((s - f.top) / 1.5) : 0); return camp; });
const WET: ReadonlySet<string> = new Set(['rafts', 'stones', 'red', 'line', 'dark']);
/** What lies on the ground at a place, for the shader that paints it (ground.ts): how much is grown over, and what is under it. */
function groundAt(x: number, s: number): [number, number] {
  const half = edgeAt(x, s), a = Math.abs(x), n = noise(x * .55, s * .55), m = noise(x * .16 + 7, s * .16), place = placeAt(s), much = (v: number): number => Math.max(0, Math.min(1, .5 + v)), town = place === 'street' || place === 'ramp' || place === 'bridge';
  if (spurCut(x, s) > .4) return [0, UNDERFOOT.dug];
  if (a > half + .02) {
    const out = a - half;
    if (place === 'flood' && out > 1.7 || place === 'dyke' && out > 2.4 || (place === 'mire' || place === 'pond' || place === 'wood') && out > (place === 'wood' ? 1.5 : 2.1) && landAt(x, s) < floorAt(s) + .06) return [0, UNDERFOOT.water];
    if (town || place === 'houses' && out < 6) return [much((out - 5) / 4 + .3 * n), UNDERFOOT.street];
    // (from the embankment he looks down on flooded fields)
    if (place === 'bank' && out > 3 && landAt(x, s) < FLOOD + .03) return [0, UNDERFOOT.water];
    if (place === 'bank') return [much(.3 + .25 * n), UNDERFOOT.soil];
    // Before the mountain less and less grows. The yards are trodden mud and broken stone, what has burnt is black, what was blasted out of the
    // rock is bare, and behind the first columns there is only rock.
    if (s > FOOT + 4) {
      const wild = smooth((s - FOOT) / (PLACE.magazine[0] - FOOT)), yard = place === 'works' || place === 'store' && x > 0 || place === 'magazine';
      if (yard) return [much(-.34 + .8 * m + .25 * n + .03 * (out - 6) - .3 * wild), UNDERFOOT.street + .74 + .34 * n];
      if (place === 'burnt') return [much(-.62 + .4 * m), UNDERFOOT.street + .5 + .42 * n];
      if (place === 'cut' || place === 'brink' || place === 'inside') return [much(-.64 + .3 * n + .3 * m), UNDERFOOT.street + (out > 6 || place === 'inside' ? .1 : .64) + .3 * n];
      return [much((out / 2.6 - .62 + .2 * n) * 1.5 - .95 * wild + .8 * m * wild) * (1 - .6 * smooth((out - 4) / 5)), UNDERFOOT.soil + smooth((out - 3) / 5)];
    }
    // A bank is bare at its foot, all along; green over that, and further off the floor of the jungle.
    return [much((out / 2.6 - .62 + .2 * n) * 1.5) * (1 - .6 * smooth((out - 4) / 5)), UNDERFOOT.soil + smooth((out - 3) / 5)];
  }
  const field = FIELDS.find(f => s >= f.hall - .6 && s <= f.top);
  // Between the round logs all the ground is dug: that is where the mines are. (The rafts lie in water, and between the slabs of
  // the yard there is only old mud.)
  if (field && s > field.from - .001 && s < field.to + .001) return [0, WET.has(field.glyph) || floorAt(s) < field.floor - .1 ? UNDERFOOT.water : field.glyph === 'map' ? UNDERFOOT.path : field.open ? UNDERFOOT.street : UNDERFOOT.dug];
  if (town || place === 'cut' || place === 'brink' || place === 'inside') return [0, UNDERFOOT.street];
  // (the bank after it ends in tongues, not on a line across the lane)
  const bank = field ?? FIELDS.find(f => s > f.top && s < f.top + 3);
  if (bank && s > bank.to && place !== 'dyke' && s < bank.top + 1.3 + 1.7 * noise(x * .9, bank.id * 7)) return [0, UNDERFOOT.soil];
  // The old road runs down the middle, mud over it at the sides, and the green comes in as far as it dares.
  // (after a field it begins again in shreds, not on a line)
  const since = FIELDS.reduce((least, f) => s >= f.top ? Math.min(least, s - f.top) : least, 99), road = (3.1 + .7 * m + .35 * n) * Math.min(1, smooth((since + .5 + 1.6 * n) / 6) * 1.02), green = (a - 3.1 - 2.4 - .7 * m - .35 * n) / 2.6 + .75 * m;
  return [much(green) * campAt(s) * (place === 'bank' ? 1 : .96), a < road ? UNDERFOOT.street : UNDERFOOT.path];
}

/** The ground, in pieces that a level file can hold; and what keeps him on it: a wall nobody sees along either edge. (Both are laid
 * where the road is: what `add` is given here is not moved again.) */
export function layLand(add: (c: CustomComponent) => unknown, group: { earth: number; wall: number }): void {
  // Rows are a metre and a bit apart, and double where the colour or the slope of the ground turns on a line.
  const holes = PATHS.flatMap(p => p.spans.map(({ from, to }) => [r2(p.start + from), r2(p.start + to)]));
  const lips = holes.flat(), rows = [...lips];
  for (let s = LAND_START; s <= LAND_END; s += 1.25) if (!lips.some(edge => Math.abs(edge - s) < .05)) rows.push(s);
  for (const f of FIELDS) for (const edge of f.open ? [f.to] : [f.from, f.to, f.to + STRIP, f.top, f.hall]) rows.push(edge - .02, edge + .02);
  { const lip = FIELDS[FIELDS.length - 1].from + LEAP.flat + LEAP.slab; rows.push(lip - .02, lip + .02, MOUTH + .4, MOUTH + 2.4); }
  rows.sort((p, q) => p - q);
  const s = rows.filter((v, i) => i === 0 || v - rows[i - 1] > .015), inner = LANE / 2;
  // (below the embankment one looks far out over flooded fields; everywhere else the jungle ends the picture)
  const outward = (edge: number, at: number): number[] => [.9, 1.8, 2.6, 3.4, 4.2, inner - .02, inner + .02, ...[.25, .5, .75].map(k => inner + .02 + (edge - inner - .02) * k), ...[0, .06, .32, .44, .9, 1.7, 2.8, 5, 9, ...(at > DESCENT + 6 && at < FOOT - 4 || at > PLACE.brink[0] - 4 ? [20, 90] : [15, 24])].map(v => edge + v)];
  const across = (at: number): number[] => [...outward(edgeAt(-1, at), at).map(v => -v).reverse(), 0, ...outward(edgeAt(1, at), at)];
  const columns = across(0).length, most = Math.floor(4096 / (2 * (columns - 1))) + 1;
  for (let from = 0; from < s.length - 1; from += most - 1) {
    const part = s.slice(from, from + most), vertices: number[] = [], normals: number[] = [], uvs: number[] = [], indices: number[] = [], origin = part[0];
    part.forEach((at, i) => {
      // Keep complete rows for the lamplight map, but remove both the visible
      // and the rideable triangles out to the far side of the containment wall.
      const middle = i ? (at + part[i - 1]) / 2 : at;
      const cut = i && holes.some(([a, b]) => middle > a && middle < b) ? halfAt(at) + .32 : 0;
      const row = across(at);
      row.forEach((x, j) => {
        // (where the road is turned, what rises to its side rises along the course as well)
        const y = landAt(x, at), e = .3, dx = landAt(x + e, at) - landAt(x - e, at), ds = landAt(x, at + e) - landAt(x, at - e) - dx * (bendAt(at + e) - bendAt(at - e)) / (2 * e), l = Math.hypot(dx, 2 * e, ds);
        vertices.push(r2(x + bendAt(at)), r2(y), r2(origin - at)); normals.push(r2(-dx / l), r2(2 * e / l), r2(ds / l));
        uvs.push(...groundAt(x, at).map(r2));
        if (i && j && Math.abs((row[j - 1] + x) / 2) >= cut) { const k = i * columns + j; indices.push(k - columns - 1, k - columns, k - 1, k - columns, k, k - 1); }
      });
    });
    add({ t: 'mesh', p: [0, 0, r3(-origin)], vertices, normals, uvs, indices, tex: GROVE_EARTH, edgeGrinding: false, castShadow: false, grp: group.earth, nm: 'Grove earth · soil' });
  }
  for (const side of [-1, 1]) {
    // Sample every bend as before. Along a straight reach, one invisible
    // wall follows the same bank without a coastwall knot every two metres.
    const nm = `Foot of the ${side < 0 ? 'left' : 'right'} bank`;
    const pts: [number, number][] = [];
    for (let at = LAND_START; at <= LAND_END; at += 2) pts.push([r2(bendAt(at) + side * (edgeAt(side, at) + .25)), r2(-at)]);
    let from = 0;
    const bend = (to: number): void => {
      for (let i = from; i < to; i += 60) add({ t: 'coastwall', p: [0, -4, 0], pts: pts.slice(i, Math.min(to, i + 60) + 1),
        w: .5, rise: 60, grp: group.wall, nm });
    };
    for (let i = 0; i < pts.length; i++) {
      const [x, z] = pts[i];
      let end = i;
      while (pts[end + 1]?.[0] === x) end++;
      if (end - i < 3) continue;
      bend(i);
      add({ t: 'wall', p: [x, -4, (z + pts[end][1]) / 2], s: [.5, 60, z - pts[end][1]],
        invisible: true, containment: true, grp: group.wall, nm });
      from = end;
      i = end;
    }
    bend(pts.length - 1);
  }
}
