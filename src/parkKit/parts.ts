import { along, areaOf, curve, distances, folded, lengthOf, nearest, offset, part, ramp as blend, straight, turning, type Along, type Curve, type Point, type Side } from './curves';
import type { FillOptions } from './fill';
import type { CopingOptions, PutOptions, RailOptions, WallPaint, Zone } from './plan';
import { face, ground, lattice, pane, surface, type Rib, type Surface, type WallOptions } from './surfaces';

// PARK KIT: the parts a park is made of, each a closed body: whatever a rider can see of it is there.

type XZ = readonly [number, number];
const RAD = Math.PI / 180;
/** The way a compass bearing points on the plan: 0 north (-Z), 90 east (+X), 180 south, 270 west. */
export const bearing = (degrees: number): [number, number] => [Math.sin(degrees * RAD), -Math.cos(degrees * RAD)];
const other = (side: Side): Side => side === 'left' ? 'right' : side === 'right' ? 'left' : side === 'in' ? 'out' : 'in';
/** What stands on a floor that runs on under it starts this much over it: two paints in one plane flicker. (A board does not feel it.) */
const TOE = .015, toed = (to: Along): Along => (t, p, i) => along(to, t, p, i) + TOE;
const PAINT = (paint: string | WallPaint): string => typeof paint === 'string' ? paint : paint.paint;

/** Where a wall lies back into a bank one can roll down or out by: the lip has no coping there. */
export interface Mouth {
  /** The place on the lip its middle is nearest to, how wide it is, and over how many metres the wall stands up again beside it. */
  at: XZ; width: number; ease?: number;
  steepest?: number; foot?: number; crown?: number;
}
/** A wall's options with mouths let into it, and the stretches of its lip that keep a coping. */
function mouthed(lip: Curve, o: Omit<WallOptions, 'down'>, mouths: readonly Mouth[]): { wall: Omit<WallOptions, 'down'>; copings: Curve[] } {
  if (!mouths.length) return { wall: o, copings: [lip] };
  const at = distances(lip), total = at[at.length - 1], n = lip.points.length, open = mouths.map(m => ({ ease: 7, steepest: 34, foot: 6, crown: 0, ...m, s: at[nearest(lip, ...m.at)] }));
  const away = (i: number, m: typeof open[number]): number => { const d = Math.abs(at[i] - m.s); return lip.closed ? Math.min(d, total - d) : d; };
  const mixed = (own: Along, key: 'steepest' | 'foot' | 'crown'): Along => (t, p, i) => open.reduce((v, m) => { const k = blend(away(i, m), m.width / 2 + m.ease, m.width / 2); return v + (m[key] - v) * k; }, along(own, t, p, i));
  // (a coping ends where the wall has begun to lie back)
  const bare = lip.points.map((_, i) => open.some(m => away(i, m) < m.width / 2 + m.ease * .8)), copings: Curve[] = [], first = lip.closed ? bare.indexOf(true) : 0;
  let run: Point[] = [];
  for (let k = 0; k < n + (lip.closed ? 1 : 0); k++) { const i = (first + k) % n; if (bare[i]) { if (run.length > 2) copings.push({ points: run, closed: false }); run = []; } else run.push(lip.points[i]); }
  if (run.length > 2) copings.push({ points: run, closed: false });
  return { wall: { ...o, steepest: mixed(o.steepest ?? 90, 'steepest'), foot: mixed(o.foot, 'foot'), crown: mixed(o.crown ?? 0, 'crown') }, copings };
}

export interface BowlOptions extends Omit<WallOptions, 'down' | 'name' | 'bands'> {
  /** The paint of its floor (its wall's unless it says). */
  floor?: string;
  /** How its floor is filled (its relief, the lines it follows). */
  fill?: FillOptions;
  /** Islands left standing in it: closed lips whose walls fall outward to the same floor. */
  islands?: readonly { lip: Curve; paint?: string | WallPaint; wall?: Partial<WallOptions>; coping?: CopingOptions | false; mouths?: readonly Mouth[] }[];
  coping?: CopingOptions | false;
  mouths?: readonly Mouth[];
}
/** A bowl sunk under a closed lip: its wall, its floor, its copings, and any islands in it. Returns its foot. */
export function bowl(z: Zone, name: string, paint: string | WallPaint, lip: Curve, o: BowlOptions): Curve {
  const { floor = PAINT(paint), fill = {}, islands = [], coping = {}, mouths = [], ...rest } = o, shaped = mouthed(lip, rest, mouths);
  if (!lip.closed) throw new Error(`park kit: the lip of ${name} is not closed`);
  const foot = z.wall(name, paint, lip, { ...shaped.wall, down: 'in', vert: true });
  const feet = islands.map(island => {
    const own = mouthed(island.lip, { ...rest, ...island.wall }, island.mouths ?? []), line = z.wall(name, island.paint ?? paint, island.lip, { ...own.wall, down: 'out', vert: true });
    if (island.coping !== false) for (const c of own.copings) z.coping(c, c.closed ? 'out' : turning(island.lip) > 0 ? 'left' : 'right', island.coping ?? (coping || {}));
    return line;
  });
  z.ground(name, floor, foot, feet, { spacing: 2.4, ...fill });
  if (coping) for (const c of shaped.copings) z.coping(c, c.closed ? 'in' : turning(lip) > 0 ? 'right' : 'left', coping);
  return foot;
}

export interface TroughOptions {
  /** From its middle line to each lip (metres on the plan). */
  half: Along; right?: Along;
  /** How high its left lip and its right lip stand over its floor. */
  left: Along; rightLip?: Along;
  foot?: Along; steepest?: Along; crown?: Along;
  floor?: string; coping?: CopingOptions | false;
  /** Where it stands over other ground: the body it is cut into. Its rim is `rim` wide behind each lip, its sides go down to `base`. */
  body?: { base: Along; rim?: Along; rimPaint?: string; side?: string; open?: readonly ('first' | 'last')[] };
}
/** A gully along a line on its floor: a snake run, a half-pipe, a barrel's bed. Each lip is on the plan `half` away from the
 * line and `left` (`rightLip`) over it. Returns its lips, for what stands behind them, and its feet. */
export function trough(z: Zone, name: string, paint: string | WallPaint, line: Curve, o: TroughOptions): { left: Curve; right: Curve; feet: [Curve, Curve] } {
  const { half, right = half, left, rightLip = left, foot = 3, steepest = 90, crown = 0, floor = PAINT(paint), coping = {}, body } = o, ways = [['left', half, left], ['right', right, rightLip]] as const;
  const lips = ways.map(([side, wide, high]) => { const plan = offset(line, wide, side), at = distances(line), total = at[at.length - 1] || 1; return { closed: line.closed, points: plan.points.map((p, i) => [p[0], line.points[i][1] + along(high, at[i] / total, line.points[i], i), p[2]] as Point) }; });
  // (a wall's own check sees its foot against its lip: where both have turned back it sees nothing)
  for (const lip of lips) { const bad = folded(line, lip); if (bad) throw new Error(`park kit: the lip of ${name} folds over itself near (${bad[0].toFixed(1)}, ${bad[2].toFixed(1)}): its bend is tighter than its half`); }
  // (its floor stands where its middle line does, station by station)
  const walls = lips.map((lip, k) => z.walls(name, paint, lip, { down: k ? 'left' : 'right', to: (_, p, i) => Math.min(p[1], line.points[i][1]), foot, steepest, crown, vert: true })), feet = walls.map(w => w.foot) as [Curve, Curve];
  feet[0].points.forEach((a, i) => { const b = feet[1].points[i], l = lips[0].points[i], r = lips[1].points[i]; if ((b[0] - a[0]) * (r[0] - l[0]) + (b[2] - a[2]) * (r[2] - l[2]) < -.02 * Math.hypot(r[0] - l[0], r[2] - l[2])) throw new Error(`park kit: the walls of ${name} meet near (${a[0].toFixed(1)}, ${a[2].toFixed(1)}): its half is less than their run`); });
  z.put(name, floor, between2(feet[0], feet[1]), { vert: true });
  if (coping) lips.forEach((lip, k) => z.coping(lip, k ? 'left' : 'right', coping));
  if (body) {
    const { base, rim = .9, rimPaint = 'trim', side = 'trim', open = [] } = body, backs = lips.map((lip, k) => offset(lip, rim, k ? 'right' : 'left')), n = line.points.length;
    lips.forEach((lip, k) => {
      const down: Along = (t, p, i) => Math.min(p[1], along(base, t, p, i));
      if (line.closed) z.ground(`${name} rim`, rimPaint, areaOf(lip) > areaOf(backs[k]) ? lip : backs[k], [areaOf(lip) > areaOf(backs[k]) ? backs[k] : lip], { spacing: 4 });
      else z.ground(`${name} rim`, rimPaint, { closed: true, points: [...lip.points, ...[...backs[k].points].reverse()] }, [], { spacing: 4 });
      z.face(`${name} body`, side, backs[k], down, line.closed ? (areaOf(backs[k]) > areaOf(lip) ? 'out' : 'in') : k ? 'right' : 'left');
    });
    if (!line.closed) for (const [end, i] of [['first', 0], ['last', n - 1]] as const) {
      if (open.includes(end)) continue;
      const p = line.points[i], q = line.points[i ? n - 2 : 1], k = i ? 1 : 0, low = (b: Point): number => Math.min(b[1], p[1], along(base, k, b, i)), a = backs[0].points[i], b = backs[1].points[i];
      z.put(`${name} body`, side, pane([[a[0], low(a), a[2]], a, ...[...walls[0].ends[k]].reverse(), ...walls[1].ends[k], b, [b[0], low(b), b[2]]], [p[0] - q[0], p[2] - q[2]]));
    }
  }
  return { left: lips[0], right: lips[1], feet };
}
/** The ground between two lines that have the same stations. */
function between2(a: Curve, b: Curve): Surface {
  const out = surface(), n = a.points.length + (a.closed ? 1 : 0), at = distances(a);
  for (let c = 0; c < n; c++) { const i = c % a.points.length, p = a.points[i], q = b.points[i], wide = Math.hypot(q[0] - p[0], q[2] - p[2]); for (const [r, w] of [[p, -wide / 2], [[(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2], 0], [q, wide / 2]] as const) { out.positions.push(r[0], r[1], r[2]); out.normals.push(0, 1, 0); out.uvs.push(at[c], w); } }
  lattice(out, n, 3);
  return out;
}

export interface RampOptions extends Omit<WallOptions, 'name' | 'bands'> {
  /** How deep the deck behind its lip is (none: its lip meets something else, and its back is left open). */
  deck?: number;
  deckPaint?: string;
  /** The paint of its back and its ends. */
  side?: string;
  /** Where its back and its ends stand (its floor unless it says). */
  base?: Along;
  coping?: CopingOptions | false;
  /** The coping stops this far short of each end. */
  inset?: number;
  /** Leave its first or its last end open (it runs into something). */
  open?: readonly ('first' | 'last')[];
}
/** A ramp that stands on its floor: a quarter, a bank or a roll-in under an open lip, with its deck, its back and its ends.
 * (A quarter has a coping unless it says. A bank has one only where it is asked for: on the sharp crest of a bank it trips a board.) */
export function ramp(z: Zone, name: string, paint: string | WallPaint, lip: Curve, o: RampOptions): { foot: Curve; back: Curve } {
  if (lip.closed) throw new Error(`park kit: ${name} is a ramp on a closed lip (use a mound or a bowl)`);
  const bank = typeof o.steepest === 'number' && o.steepest < 60 && !(typeof o.crown === 'number' && o.crown >= 1.2);
  const { deck = 0, deckPaint = 'deck', side = 'trim', base = o.to, coping = bank ? false : {}, inset = 0, open = [], ...rest } = o, made = z.walls(name, paint, lip, { ...rest, to: toed(o.to) });
  const back = deck > 0 ? offset(lip, deck, other(o.down)) : lip, n = lip.points.length;
  if (deck > 0) {
    z.put(`${name} deck`, deckPaint, ground({ closed: true, points: [...lip.points, ...[...back.points].reverse()] }, [], { spacing: 4 }));
    z.put(`${name} back`, side, face(back, base, other(o.down)));
  }
  for (const [end, i] of [['first', 0], ['last', n - 1]] as const) {
    if (open.includes(end)) continue;
    const p = lip.points[i], q = lip.points[i ? n - 2 : 1], line = made.ends[i ? 1 : 0], b = Math.min(along(base, i ? 1 : 0, p, i), line[0][1]), outline: Point[] = [...line];
    if (deck > 0) outline.push(back.points[i], [back.points[i][0], b, back.points[i][2]]); else outline.push([p[0], b, p[2]]);
    if (b < line[0][1] - 1e-4) outline.push([line[0][0], b, line[0][2]]);
    z.put(`${name} back`, side, pane(outline, [p[0] - q[0], p[2] - q[2]]));
  }
  if (coping) z.coping(inset > 0 ? part(lip, inset, lengthOf(lip) - inset) : lip, o.down, coping);
  return { foot: made.foot, back };
}

export interface SpineOptions extends Omit<WallOptions, 'down' | 'name' | 'bands'> {
  /** Its right side where that is not as its left. */
  right?: Partial<Omit<WallOptions, 'down' | 'name' | 'bands'>>;
  /** How wide it is between its two copings: at least .45 (less, and the board does not find the other side of it), at most 3.5. */
  top?: number; topPaint?: string; side?: string; coping?: CopingOptions | false;
}
/** A spine: two walls back to back along a line, a coping to each, with a narrow top between them. Returns their feet. */
export function spine(z: Zone, name: string, paint: string | WallPaint, line: Curve, o: SpineOptions): { left: Curve; right: Curve } {
  const { right: other = {}, top = .6, topPaint = 'trim', side = 'trim', coping = {}, ...rest } = o, n = line.points.length, half = top / 2;
  const lips = (['left', 'right'] as const).map(s => offset(line, half, s)), made = [z.walls(name, paint, lips[0], { ...rest, to: toed(rest.to), down: 'left' }), z.walls(name, paint, lips[1], { ...rest, ...other, to: toed(other.to ?? rest.to), down: 'right' })];
  if (line.closed) z.ground(`${name} top`, topPaint, areaOf(lips[0]) > areaOf(lips[1]) ? lips[0] : lips[1], [areaOf(lips[0]) > areaOf(lips[1]) ? lips[1] : lips[0]], { spacing: 3 });
  else {
    z.ground(`${name} top`, topPaint, { closed: true, points: [...lips[0].points, ...[...lips[1].points].reverse()] }, [], { spacing: 3 });
    for (const i of [0, n - 1]) {
      const p = line.points[i], q = line.points[i ? n - 2 : 1], k = i ? 1 : 0, a = made[0].ends[k], b = [...made[1].ends[k]].reverse(), outline: Point[] = [...a, ...b];
      // (where one side goes down further than the other, its lower corner is brought across under the higher)
      const low = Math.min(a[0][1], b[b.length - 1][1]); if (a[0][1] > low + 1e-3) outline.push([a[0][0], low, a[0][2]]); else if (b[b.length - 1][1] > low + 1e-3) outline.push([b[b.length - 1][0], low, b[b.length - 1][2]]);
      z.put(`${name} ends`, side, pane(outline, [p[0] - q[0], p[2] - q[2]]));
    }
  }
  if (coping) { z.coping(lips[0], 'left', coping); z.coping(lips[1], 'right', coping); }
  return { left: made[0].foot, right: made[1].foot };
}

/** A funbox, a pyramid or the foot of a hill: a level top with a bank all round it. Returns where it meets the floor.
 * (With `rails` its top edge is ground on: its crown must then stay 1.2 or more, or the line trips a board that rolls up to it.) */
export function mound(z: Zone, name: string, paint: { top: string; bank: string }, top: Curve, o: { to: Along; steepest?: Along; foot?: Along; crown?: Along; hole?: Curve; fill?: FillOptions; rails?: boolean }): Curve {
  const foot = z.wall(name, paint.bank, top, { down: 'out', to: toed(o.to), foot: o.foot ?? 2.4, crown: o.crown ?? 1.2, steepest: o.steepest ?? 30 });
  z.ground(name, paint.top, top, o.hole ? [o.hole] : [], { spacing: 3, ...o.fill });
  if (o.rails) z.rail(top, { bare: true });
  return foot;
}

export interface StairOptions {
  /** The middle of its top edge, and the height it starts from. */
  at: XZ; top: number;
  /** The bearing it goes down (0 north, 90 east). */
  way: number;
  width: number; steps: number;
  rise?: number; run?: number;
  /** Where its body ends below (the floor at its foot unless it says). */
  base?: number;
  paint?: { tread: string; riser: string; side: string };
}
export interface Stairs { /** The ground at its foot, its length on the plan, and the middle of its foot. */ y: number; run: number; foot: XZ; /** A point beside or above it: metres down the way, metres to its right, metres over the line through the feet of its risers (a step's height under its nosings). */ at(along: number, right: number, over?: number): Point }
/** A flight of steps. */
export function stairs(z: Zone, name: string, o: StairOptions): Stairs {
  const { at, top, way, width, steps, rise = .2, run = .42, paint = { tread: 'tread', riser: 'riser', side: 'trim' } } = o;
  const [wx, wz] = bearing(way), y = top - rise * steps, base = o.base ?? y, long = run * (steps - 1);
  // (its section is carried across it, from its right to its left, so that the way it goes down lies on the right of the line)
  const line = straight([at[0] - wz * width / 2, top, at[1] + wx * width / 2], [at[0] + wz * width / 2, top, at[1] - wx * width / 2], 1e3);
  // (its first riser stands a hair in front of the wall it leans on)
  const ribs: Rib[] = [[0, 0], [TOE, 0]], paints: string[] = [paint.tread], out = (k: number): number => k * run + TOE;
  for (let k = 0; k < steps; k++) { ribs.push([out(k), -(k + 1) * rise]); paints.push(paint.riser); if (k < steps - 1) { ribs.push([out(k + 1), -(k + 1) * rise]); paints.push(paint.tread); } }
  if (base < y - 1e-4) { ribs.push([out(steps - 1), base - top]); paints.push(paint.side); }
  ribs.push([0, base - top]); paints.push(paint.side, paint.side);
  z.loft(name, paints, line, ribs, { crease: 10, capPaint: paint.side });
  return { y, run: long, foot: [at[0] + wx * long, at[1] + wz * long],
    at: (a, right, over = 0) => [at[0] + wx * a - wz * right, top - Math.min(steps, Math.max(0, a / run + (a > 0 ? 1 : 0))) * rise + over, at[1] + wz * a + wx * right] };
}

/** A ledge or a kerb along a line of tops: both its long edges are ground on. */
export function ledge(z: Zone, name: string, paint: { top: string; side: string }, line: Curve, o: { width?: number; base: Along; edges?: 'both' | 'left' | 'right' | 'none'; overhang?: number } & PutOptions): void {
  const { width = 1.2, base, edges = 'both', overhang = 0 } = o, half = width / 2;
  z.loft(name, overhang > 0 ? [paint.side, paint.side, paint.side, paint.top, paint.side] : [paint.side, paint.top, paint.side, paint.side], line, (t, p, i) => {
    const b = along(base, t, p, i) - p[1];
    return overhang > 0 ? [[half - overhang, b], [half - overhang, -.14], [half, -.14], [half, 0], [-half, 0], [-half, -.14], [-half + overhang, -.14], [-half + overhang, b]] as Rib[]
      : [[half, b], [half, 0], [-half, 0], [-half, b]] as Rib[];
  }, { ...o, capPaint: paint.side });
  if (edges === 'both' || edges === 'left') z.rail(offset(line, half, line.closed ? 'out' : 'left'), { bare: true });
  if (edges === 'both' || edges === 'right') z.rail(offset(line, half, line.closed ? 'in' : 'right'), { bare: true });
}

/** A low box to stand, manual and grind on: its long edges (or every edge) are ground on. */
export function pad(z: Zone, name: string, paint: { top: string; side: string }, at: XZ, size: XZ, top: number, base: number, o: { yaw?: number; round?: number; edges?: 'long' | 'all' | 'none' } = {}): Curve {
  const outline = z.box(name, paint, at, size, top, base, o), edges = o.edges ?? 'long';
  if (edges === 'all') z.rail(outline, { bare: true });
  else if (edges === 'long') {
    const a = (o.yaw ?? 0) * RAD, [w, d] = [size[0] / 2, size[1] / 2], place = (x: number, q: number): Point => [at[0] + x * Math.cos(a) + q * Math.sin(a), top, at[1] - x * Math.sin(a) + q * Math.cos(a)];
    for (const s of [-1, 1]) z.rail(w >= d ? straight(place(-w, s * d), place(w, s * d), 1e3) : straight(place(s * w, -d), place(s * w, d), 1e3), { bare: true });
  }
  return outline;
}

/** A launch: a curved wedge up a bearing, `width` across and `height` at its lip. Returns the middle of its lip. */
export function kicker(z: Zone, name: string, paint: { ride: string; side: string }, o: { foot: XZ; way: number; length: number; height: number; width: number; floor: number; flat?: boolean; back?: number }): Point {
  const { foot, way, length, height, width, floor, flat = false, back = 0 } = o, [wx, wz] = bearing(way);
  const line = straight([foot[0] - wz * width / 2, floor, foot[1] + wx * width / 2], [foot[0] + wz * width / 2, floor, foot[1] - wx * width / 2], 1e3), ribs: Rib[] = [], n = flat ? 1 : 8;
  // (an arc that leaves its floor flat and is steepest at its lip)
  const radius = (length * length + height * height) / (2 * height);
  for (let k = 0; k <= n; k++) { const x = length * k / n; ribs.push([x, Math.max(TOE, flat ? height * k / n : radius - Math.sqrt(Math.max(0, radius * radius - x * x)))]); }
  const paints = Array.from({ length: n }, () => paint.ride);
  if (back > 0) { ribs.push([length + back, 0]); paints.push(paint.ride); } else { ribs.push([length, 0]); paints.push(paint.side); }
  z.loft(name, [...paints, paint.side], line, ribs, { crease: 20, capPaint: paint.side });
  return [foot[0] + wx * length, floor + height, foot[1] + wz * length];
}

/** The way a flight goes, on the plan. (One step has no run of its own.) */
const ahead = (s: Stairs, right: number): XZ => { const a = s.at(0, right), b = s.at(1, right); return [b[0] - a[0], b[2] - a[2]]; };
/** Edges for a handrail down a flight: level over its landings, sloped with its steps. */
export function handrail(z: Zone, s: Stairs, right: number, o: { over?: number; before?: number; after?: number } & RailOptions = {}): void {
  const { over = .85, before = 1.2, after = 1.2, ...rest } = o, a = s.at(0, right, over), b = s.at(s.run, right, over);
  const [dx, dz] = ahead(s, right);
  z.rail(curve([[a[0] - dx * before, a[1], a[2] - dz * before], a, [b[0], s.y + over, b[2]], [b[0] + dx * after, s.y + over, b[2] + dz * after]]), { height: over, posts: 2.6, ...rest });
}
/** A hubba: a sloped ledge down the side of a flight. */
export function hubba(z: Zone, name: string, paint: { top: string; side: string }, s: Stairs, right: number, o: { over?: number; width?: number; before?: number; after?: number; base?: number } = {}): void {
  const { over = .5, width = .9, before = 1.6, after = 1.4, base = s.y } = o, a = s.at(0, right, over), b = s.at(s.run, right, over), [dx, dz] = ahead(s, right);
  ledge(z, name, paint, curve([[a[0] - dx * before, a[1], a[2] - dz * before], a, [b[0], s.y + over, b[2]], [b[0] + dx * after, s.y + over, b[2] + dz * after]]), { width, base });
}

/** A strip of ground of one width along a line. */
export function strip(z: Zone, name: string, paint: string, line: Curve, width: number, o: PutOptions & { thick?: number; side?: string } = {}): void {
  const { thick = .3, side = paint } = o, half = width / 2;
  z.loft(name, [side, paint, side, side], line, [[half, -thick], [half, 0], [-half, 0], [-half, -thick]], { ...o, capPaint: side });
}
