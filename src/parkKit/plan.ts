import type { CustomComponent, CustomGroup } from '../level';
import type { PartCopy } from './copies';
import { curve, distances, path, sideways, type Along, type Curve, type Point, type Side } from './curves';
import type { FillOptions } from './fill';
import { face, ground, loft, merge, standing, surface, tube, turned, wall, type LoftOptions, type Rib, type Surface, type Wall, type WallOptions } from './surfaces';
import type { WreckRule } from './wreck';

// PARK KIT: the plan.
//
// A park is written zone by zone. Everything put down has a NAME and a PAINT. What shares a name is one body to the
// board (a bowl's wall, its painted band and its floor are measured as one transition, however many colours it
// wears); what shares a name and a paint is one shape to the eye, with one ink line round it. The plan ends as
// ordinary level components, so the level editor, the validators and the exporter read a sculpted park
// like any other course.

export interface PutOptions {
  /** It stops and carries a body (true), or is only seen. */
  solid?: boolean;
  /** It is drawn (true), or is only felt. */
  visible?: boolean;
  /** False for what must throw no shadow. */
  shadow?: boolean;
  /** It is a transition: the board may leave it straight up, hang over it and come back into it, however low it is. */
  vert?: boolean;
  /** It is rock: ground and wall as it lies, and never a transition, however it bends. (Whatever climbs in a hollow curve is
   * measured as one otherwise, and offers its edges to stop on and to hang from, also to a board on what covers them.) */
  rock?: boolean;
  /** Out of bounds: it is seen like any ground, and whoever touches it is taken back to where he last stood safely. It has no edges to grind on. */
  ward?: boolean;
}
interface Piece { zone: number; name: string; paint: string; solid: boolean; visible: boolean; shadow: boolean; vert: boolean; rock: boolean; ward: boolean; surface: Surface; alone?: boolean }

/** A mesh component holds at most this many corners and this many triangles. (The level format allows 4,096 of each. Small
 * parts have short numbers, and more of them can be left undrawn where nobody looks.) */
const CORNERS = 500, FACES = 4000;
/** (and stands in at most this many other places: see `validCopies`) */
const COPIES = 1000;
/** (A corner that is not a number is a slip in the plan: without this it would show only as a piece that is missing.) */
function whole(name: string, s: Surface): void { for (const v of s.positions) if (!Number.isFinite(v)) throw new Error(`Park kit: '${name}' has a corner that is not a number`); }
function sound(c: CustomComponent): void { if (![...c.p, ...(c.pts ?? []).flat()].every(Number.isFinite)) throw new Error(`Park kit: '${c.nm ?? c.t}' has a corner that is not a number`); }
const mm = (v: number): number => Math.round(v * 1e3) / 1e3, cm = (v: number): number => Math.round(v * 100) / 100, dm = (v: number): number => Math.round(v * 10) / 10;

export interface WallPaint { paint: string; /** From the lip down: [metres of wall, paint]. */ bands?: readonly (readonly [number, string])[] }
export interface CopingOptions { paint?: string; radius?: number; /** The grind line only: nothing is drawn. */ bare?: boolean; name?: string }
export interface RailOptions {
  paint?: string; radius?: number;
  /** Its posts: this far apart, down to this height below it (or to a height the function gives). */
  posts?: number | false; height?: Along;
  /** A line that is ground on and not drawn: the edge of a ledge. */
  bare?: boolean;
  name?: string;
}

/** Where a thing stands: x, y, z, the bearing it faces (0 north, 90 east; south if left out), and how many times its size it is there. */
export type Stand = readonly [x: number, y: number, z: number, faces?: number, size?: number];

export class ParkPlan {
  readonly groups: CustomGroup[] = [];
  private readonly pieces: Piece[] = [];
  private readonly lines: CustomComponent[] = [];
  private readonly others: CustomComponent[] = [];
  private readonly repeated: { zone: number; places: readonly Stand[]; own: ParkPlan; home?: Stand }[] = [];
  private readonly wrecks: { zone: number; of: string; rule: WreckRule; own: ParkPlan }[] = [];

  zone(name: string): Zone {
    this.groups.push({ id: this.groups.length + 1, nm: name, editorOnly: true });
    return new Zone(this, this.groups.length);
  }
  put(zone: number, name: string, paint: string, s: Surface, options: PutOptions = {}): void {
    const { solid = true, visible = true, shadow = true, vert = false, rock = false, ward = false } = options;
    if (!s.indices.length) return;
    whole(name, s);
    const same = this.pieces.find(p => !p.alone && p.zone === zone && p.name === name && p.paint === paint && p.solid === solid && p.visible === visible && p.shadow === shadow && p.vert === vert && p.rock === rock && p.ward === ward);
    if (same) merge(same.surface, s);
    else this.pieces.push({ zone, name, paint, solid, visible, shadow, vert, rock, ward, surface: merge(surface(), s) });
  }
  /** A piece that stays a part of its own whatever else shares its name and paint (a cloth). */
  alone(zone: number, name: string, paint: string, s: Surface, options: PutOptions = {}): void {
    const { solid = true, visible = true, shadow = true, vert = false, rock = false, ward = false } = options;
    whole(name, s);
    this.pieces.push({ zone, name, paint, solid, visible, shadow, vert, rock, ward, surface: s, alone: true });
  }
  /** A thing that stands in many places (`Zone.repeat`): it is built once, on a plan of its own. */
  repeat(zone: number, places: readonly Stand[], make: (z: Zone, place: Stand) => void, home?: Stand): void {
    const own = new ParkPlan(); make(own.zone('Thing'), home ?? places[0]); this.repeated.push({ zone, places, own, home });
  }
  /** A thing that gives way, moves or hurts (`Zone.wreck`): it is built on a plan of its own too. */
  wreck(zone: number, of: string, rule: WreckRule, make: (z: Zone) => void): void {
    if (this.wrecks.some(w => w.zone === zone && w.of === of)) throw new Error(`Park kit: there are two things called '${of}' in one zone`);
    const own = new ParkPlan(); make(own.zone('Thing')); this.wrecks.push({ zone, of, rule, own });
  }
  line(zone: number, component: CustomComponent): void { sound(component); this.lines.push({ ...component, grp: zone }); }
  add(zone: number, component: CustomComponent): void { sound(component); this.others.push({ ...component, grp: zone }); }

  /** The plan as level components: its surfaces, its grind lines, then everything else. `laid` says which paints are laid out
   * by a surface's own coordinates (all, unless it is given): the others go by the map, and theirs are left out. */
  /** (`alike`: whatever is felt of it is kept to the millimetre. A thing that moves is asked whether he is in it or in a hole of it: its faces have to meet) */
  components(laid: (paint: string) => Laid = () => true, alike = false): CustomComponent[] {
    const body = (piece: Piece): string => `${piece.zone}|${piece.name}`, walls = new Set(this.pieces.filter(piece => piece.vert).map(body));
    return [...this.pieces.flatMap(piece => cut(piece, laid(piece.paint), piece.ward ? dm : alike && piece.solid || walls.has(body(piece)) || even(piece.surface) ? mm : cm)), ...this.wrecks.flatMap(({ zone, of, rule, own }) => wrecked(own.components(laid, true), of, rule).map(c => ({ ...c, grp: zone }))),
      ...this.repeated.flatMap(({ zone, places, own, home }) => stood(own.components(laid), places, home).map(c => ({ ...c, grp: zone }))), ...this.lines, ...this.others];
  }
  /** (for checks) How much there is of it. */
  get size(): { pieces: number; triangles: number; lines: number } {
    const own = [...this.wrecks.map(w => w.own.size), ...this.repeated.map(({ own: { size }, places }) => ({ ...size, triangles: size.triangles * places.length, lines: size.lines * places.length }))], all = (key: 'pieces' | 'triangles' | 'lines'): number => own.reduce((n, s) => n + s[key], 0);
    return { pieces: this.pieces.length + all('pieces'), triangles: this.pieces.reduce((n, p) => n + p.surface.indices.length / 3, 0) + all('triangles'), lines: this.lines.length + all('lines') };
  }
}

/** The parts of a thing that gives way or moves: each says whose it is, and the first that is drawn carries the rule. What the rule tells of places (its pivot, the
 * zone that sets it off, the hub it goes round) is given in the level's metres, and kept from that part's own place: so it goes wherever the part goes. */
function wrecked(parts: readonly CustomComponent[], of: string, rule: WreckRule): CustomComponent[] {
  const carrier = parts.findIndex(c => c.t === 'mesh' && !c.invisible); if (carrier < 0) throw new Error(`Park kit: nothing of '${of}' is drawn`);
  for (const c of parts) if (c.t !== 'mesh' && c.t !== 'rail' || c.coping || c.vert || c.outOfBounds) throw new Error(`Park kit: '${of}' can only be made of decks, slopes, boxes and rails: '${c.nm ?? c.t}' is none`);
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity]; for (const { p, vertices: v = [] } of parts) for (let i = 0; i < v.length; i++) { const at = p[i % 3] + v[i]; low[i % 3] = Math.min(low[i % 3], at); high[i % 3] = Math.max(high[i % 3], at); }
  const from = parts[carrier].p, pivot: readonly number[] = rule.pivot ?? [0, 1, 2].map(k => (low[k] + high[k]) / 2), own = pivot.map((v, k) => mm(v - from[k])) as [number, number, number];
  // (which way a turn goes is easily got wrong: whatever comes down comes from above)
  if (rule.does === 'topples' || rule.does === 'slams') {
    const { turn = 0, axis = [1, 0, 0], move = [0, 0, 0] } = rule.from, a = turn * Math.PI / 180, l = Math.hypot(...axis), [kx, ky, kz] = axis.map(v => v / l), [vx, vy, vz] = [0, 1, 2].map(k => (low[k] + high[k]) / 2 - pivot[k]);
    const y = vy * Math.cos(a) + (kz * vx - kx * vz) * Math.sin(a) + ky * (kx * vx + ky * vy + kz * vz) * (1 - Math.cos(a)) + move[1];
    if (y < vy + .3) throw new Error(`Park kit: '${of}' stands ${(vy - y).toFixed(1)} m lower than it comes to lie: turn it the other way (about +X what lies north of the pivot goes up, about +Z what lies east of it)`);
  }
  const kept: WreckRule = { ...rule, pivot: own, ...(rule.does === 'topples' ? { zone: (rule.zone as readonly number[]).map((v, k) => k < 3 ? mm(v - pivot[k]) : v) as unknown as typeof rule.zone } : {}), ...(rule.does === 'circles' ? { hub: rule.hub.map((v, k) => mm(v - pivot[k])) as [number, number, number] } : {}) } as WreckRule;
  return parts.map((c, i) => ({ ...c, wreck: { of, ...(i === carrier ? { rule: kept } : {}) } }));
}

/** The parts of a thing that was built at the first of these places (or at its `home`, which is none of them), wherever it stands: its surfaces once with
 * their copies, its lines and all else again at each. */
function stood(parts: readonly CustomComponent[], places: readonly Stand[], home: Stand = places[0]): CustomComponent[] {
  const times = new Map<string, number>(); for (const c of parts) if (c.wreck && c.t === 'mesh') times.set(c.wreck.of, (c.copies?.length ?? 0) + 1); // (how often each thing that moves stands in one of them)
  const [x0, y0, z0, faces0 = 180] = home;
  // (a bearing goes round with the clock, a part's `yaw` against it; a tenth of a degree is as finely as a copy keeps it, so its parts are set by that too)
  const ways = places.map(([x, y, z, faces = 180, size = 1]) => { const turn = Math.round((faces0 - faces) * 10) / 10, a = turn * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a); return { turn, size, move: (p: readonly number[], from: readonly number[] = [x0, y0, z0], to: readonly number[] = [x, y, z]): [number, number, number] => {
    const [dx, dy, dz] = [0, 1, 2].map(k => (p[k] - from[k]) * size); return [mm(to[0] + dx * cos + dz * sin), mm(to[1] + dy), mm(to[2] - dx * sin + dz * cos)];
  } }; });
  const tenth = (turn: number): number => Math.round((turn - 360 * Math.round(turn / 360)) * 10) / 10;
  return parts.flatMap(c => {
    if (c.t === 'mesh') {
      // (what is repeated within the thing stands so often in each of its places)
      const [first, ...rest] = ways.flatMap(({ turn, size, move }) => [[0, 0, 0, 0] as PartCopy, ...c.copies ?? []].map(([x, y, z, more, times = 1]) => ({ p: move([c.p[0] + x, c.p[1] + y, c.p[2] + z]), turn: turn + more, size: size * times })));
      if (rest.length > COPIES) throw new Error(`Park kit: '${c.nm}' would stand in ${rest.length + 1} places; ${COPIES + 1} is the most`);
      const copies = rest.map(({ p, turn, size }): PartCopy => { const by = Math.round(size / first.size * 1e3) / 1e3, to: PartCopy = [mm(p[0] - first.p[0]), mm(p[1] - first.p[1]), mm(p[2] - first.p[2]), tenth(turn - first.turn)]; if (by !== 1) to.push(by); return to; });
      return [{ ...c, p: first.p, ...(tenth(first.turn) ? { yaw: tenth((c.yaw ?? 0) + first.turn) } : {}), ...(first.size === 1 ? {} : { s: [0, 1, 2].map(k => (c.s?.[k] ?? 1) * first.size) as [number, number, number] }), ...(copies.length ? { copies } : {}) }]; // (the first may stand in another size than it was built in)
    }
    return ways.map(({ turn, size, move }, i): CustomComponent => ({ ...c, p: move(c.p), ...(c.nm && i ? { nm: `${c.nm} ${i + 1}` } : {}), ...(c.wreck && i ? { wreck: { ...c.wreck, copy: (c.wreck.copy ?? 0) + i * (times.get(c.wreck.of) ?? 1) } } : {}), ...(c.yaw === undefined ? {} : { yaw: c.yaw + turn }),
      ...(c.pts ? { pts: c.pts.map(([x, z, bevel, y = 0]) => { const q = move([x, y, z], [0, 0, 0], [0, 0, 0]); return [q[0], q[2], bevel, q[1]] as [number, number, number, number]; }) } : {}), ...(c.rise === undefined ? {} : { rise: c.rise * size }), ...(c.w === undefined ? {} : { w: c.w * size }) }));
  });
}

/** What a level keeps of a surface's own coordinates: nothing (it is painted by where it lies), all, or all of them only `roughly`, to the decimetre: that is enough for joints far apart. */
type Laid = boolean | 'roughly';
const kept = (laid: Laid, uvs: readonly number[], i: number): [number, number] => { const fine = laid === 'roughly' ? dm : cm; return [fine(uvs[i * 2]), fine(uvs[i * 2 + 1])]; };

/** Which corner of a surface stands for each: the first at its place (as finely as the level keeps it) with the same
 * coordinates whose faces look the same way. Panels laid side by side then share their corners, and a crease stays one. */
function shared({ positions, uvs, indices }: Surface, laid: Laid, fine: (v: number) => number): Int32Array {
  const facing = new Float64Array(positions.length), same = new Int32Array(positions.length / 3), at = new Map<string, number[]>();
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t] * 3, b = indices[t + 1] * 3, c = indices[t + 2] * 3, ux = positions[b] - positions[a], uy = positions[b + 1] - positions[a + 1], uz = positions[b + 2] - positions[a + 2], vx = positions[c] - positions[a], vy = positions[c + 1] - positions[a + 1], vz = positions[c + 2] - positions[a + 2];
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const i of [a, b, c]) { facing[i] += x; facing[i + 1] += y; facing[i + 2] += z; }
  }
  for (let i = 0; i < same.length; i++) {
    const k = i * 3, x = facing[k], y = facing[k + 1], z = facing[k + 2], l = Math.sqrt(x * x + y * y + z * z), place = `${fine(positions[k])},${fine(positions[k + 1])},${fine(positions[k + 2])}`, key = laid ? `${place},${kept(laid, uvs, i)}` : place, list = at.get(key) ?? [];
    const twin = list.find(j => { const [a, b, c] = [facing[j * 3], facing[j * 3 + 1], facing[j * 3 + 2]]; return a * x + b * y + c * z > .99 * l * Math.sqrt(a * a + b * b + c * c); });
    same[i] = twin ?? i; if (twin === undefined) { list.push(i); at.set(key, list); }
  }
  return same;
}
/** One piece as mesh components. A wall that is ridden and level ground are kept to the millimetre, what lies out of bounds to the decimetre, everything else to the centimetre. */
function cut(piece: Piece, laid: Laid, fine: (v: number) => number): CustomComponent[] {
  const { positions, uvs, indices } = piece.surface, out: CustomComponent[] = [], same = shared(piece.surface, laid, fine);
  let ids = new Map<number, number>(), tris: number[] = [], order: number[] = [];
  const close = (): void => {
    if (!tris.length) return;
    let x = 0, y = Infinity, z = 0;
    for (const i of order) { x += positions[i * 3]; y = Math.min(y, positions[i * 3 + 1]); z += positions[i * 3 + 2]; }
    const p: [number, number, number] = [Math.round(x / order.length), Math.round(y), Math.round(z / order.length)];
    out.push({
      t: 'mesh', p, nm: piece.name, grp: piece.zone, paint: piece.paint,
      vertices: order.flatMap(i => [fine(positions[i * 3] - p[0]), fine(positions[i * 3 + 1] - p[1]), fine(positions[i * 3 + 2] - p[2])]),
      // (its light is worked out from its faces, and ground is painted by where it lies: neither is kept in the level)
      ...(!laid || order.every(i => Math.abs(uvs[i * 2] - positions[i * 3]) < .02 && Math.abs(uvs[i * 2 + 1] - positions[i * 3 + 2]) < .02) ? {}
        : { uvs: order.flatMap(i => kept(laid, uvs, i)) }),
      indices: tris,
      ...(piece.solid ? {} : { solid: false }), ...(piece.visible ? {} : { invisible: true }), ...(piece.shadow ? {} : { castShadow: false }), ...(piece.vert ? { vert: true } : piece.rock ? { vert: false } : {}), ...(piece.ward ? { outOfBounds: true, edgeGrinding: false } : {}),
    });
    ids = new Map(); tris = []; order = [];
  };
  for (let t = 0; t < indices.length; t += 3) {
    const [a, b, c] = [same[indices[t]], same[indices[t + 1]], same[indices[t + 2]]];
    if (a === b || b === c || c === a) continue; // (thinner than the level tells)
    if (order.length > CORNERS - 3 || tris.length / 3 >= FACES) close();
    for (const i of [a, b, c]) {
      let id = ids.get(i);
      if (id === undefined) { ids.set(i, id = order.length); order.push(i); }
      tris.push(id);
    }
  }
  close();
  return out;
}

/** Level ground: it is laid up to walls that are kept to the millimetre, and a centimetre between the two is a light that shows. */
const even = ({ positions }: Surface): boolean => { for (let i = 4; i < positions.length; i += 3) if (Math.abs(positions[i] - positions[1]) > .004) return false; return positions.length > 0; };
const nodes = (c: Curve, p: Point): [number, number, number, number][] => c.points.map(q => [mm(q[0] - p[0]), mm(q[2] - p[2]), 0, mm(q[1] - p[1])]);

export class Zone {
  /** (each pipe is a shape of its own to the eye: there is an ink line where one passes in front of another) */
  private pipes = 0;
  constructor(readonly plan: ParkPlan, private readonly id: number) {}

  put(name: string, paint: string, s: Surface | Surface[] | null, options?: PutOptions): void {
    if (s) for (const one of Array.isArray(s) ? s : [s]) this.plan.put(this.id, name, paint, one, options);
  }
  /** Any level component of its own (a zone, a prop, a pad). */
  add(component: CustomComponent): void { this.plan.add(this.id, component); }

  /** A thing that stands in many places: `make` builds it once, at the first of them, and the level keeps only where the others are (a few
   * dozen characters each). A place is x, y, z, the bearing it faces, and how many times its size it is there. With a `home` it is built there instead, and
   * stands only at the places: a prop that is modelled about the origin, looking south, has its home at [0, 0, 0]. */
  repeat(places: readonly Stand[], make: (z: Zone, place: Stand) => void, home?: Stand): void { if (places.length) this.plan.repeat(this.id, places, make, home); }

  /** Something that gives way, moves or hurts (wreck.ts): `make` builds it like any other part of the park, at the place where it was drawn, out of decks,
   * slopes, boxes and rails; `rule` says what it does. The rule's `pivot`, `zone` and `hub` are given here where they are in the level. */
  wreck(of: string, rule: WreckRule, make: (z: Zone) => void): void { this.plan.wreck(this.id, of, rule, make); }

  /** Ground between lines (fill.ts). */
  ground(name: string, paint: string, outer: Curve, holes: readonly Curve[] = [], options: FillOptions & PutOptions = {}): void {
    this.put(name, paint, ground(outer, holes, options), options);
  }

  /** The wall under a lip (surfaces.ts `wall`), painted in bands from the lip down. Returns the line it meets its floor on. */
  wall(name: string, paint: string | WallPaint, lip: Curve, options: WallOptions & PutOptions): Curve {
    return this.walls(name, paint, lip, options).foot;
  }
  /** The same, giving the lines of its two ends too. */
  walls(name: string, paint: string | WallPaint, lip: Curve, options: WallOptions & PutOptions): Wall {
    const { paint: main, bands = [] } = typeof paint === 'string' ? { paint } : paint, { steepest = 90 } = options;
    const made = wall(lip, { name, ...options, bands: bands.map(b => b[0]) });
    // (a wall that stands up is a transition from its first centimetres; a bank is ground)
    const vert = options.vert ?? (typeof steepest === 'number' ? steepest : Math.max(...lip.points.map((p, i) => steepest(i / Math.max(1, lip.points.length - 1), p, i)))) >= 60;
    made.surfaces.forEach((s, i) => this.put(name, i < bands.length ? bands[i][1] : main, options.lid ? standing(s, options.lid) : s, { ...options, vert }));
    return made;
  }

  /** A coping: the lip a board leaves its wall by, hangs from, stalls on and grinds. `down` is the side its wall is on. */
  coping(lip: Curve, down: Side, options: CopingOptions = {}): void {
    const { paint = 'coping', radius = .085, bare = false, name = `Coping ${++this.pipes}` } = options, p = lip.points[0];
    const way = sideways(lip, down)[0], a = lip.points[0], b = lip.points[1];
    // A coping is listed so that its wall lies to the RIGHT of it, which is how the park rules are told which side is which.
    const right = -(b[2] - a[2]) * way[0] + (b[0] - a[0]) * way[1] > 0, line = right ? lip : { closed: lip.closed, points: [...lip.points].reverse() };
    this.plan.line(this.id, { t: 'rail', p: [mm(p[0]), mm(p[1]), mm(p[2])], pts: nodes(line, [mm(p[0]), mm(p[1]), mm(p[2])]), ...(lip.closed ? { closed: true } : {}), coping: true, invisible: true, nm: name });
    if (!bare) this.put(name, paint, tube(lip, radius, 6), { solid: false });
  }

  /** A rail on posts, or (`bare`) the grind line of an edge something else draws. */
  rail(line: Curve, options: RailOptions = {}): void {
    const { paint = 'rail', radius = .055, posts = 3, height = .5, bare = false, name = `${bare ? 'Edge' : 'Rail'} ${++this.pipes}` } = options, p = line.points[0].map(mm) as unknown as Point;
    this.plan.line(this.id, { t: 'rail', p: [p[0], p[1], p[2]], pts: nodes(line, p), ...(line.closed ? { closed: true } : {}), invisible: true, nm: name });
    if (bare) return;
    this.put(name, paint, tube(line, radius, 6), { solid: false });
    if (posts === false) return;
    const at = distances(line), total = at[at.length - 1], count = Math.max(1, Math.round((total - .5) / posts));
    for (let i = 0; i <= count; i++) {
      const s = line.closed ? total * i / (count + 1) : .25 + (total - .5) * i / count; let k = 1; while (k < at.length - 1 && at[k] < s) k++;
      const a = line.points[k - 1], b = line.points[k % line.points.length], t = (s - at[k - 1]) / Math.max(1e-6, at[k] - at[k - 1]);
      const q: Point = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
      const down = typeof height === 'number' ? height : height(s / total, q, i);
      if (down > .05) this.put(name, paint, tube(curve([q, [q[0], q[1] - down, q[2]]]), radius * .85, 6, false), { solid: false });
    }
  }

  /** A section carried along a line (surfaces.ts `loft`), each side in its own paint (the last paint does for the rest). */
  loft(name: string, paints: string | readonly string[], line: Curve, ribs: readonly Rib[] | ((t: number, at: Point, i: number) => readonly Rib[]), options: LoftOptions & PutOptions & { capPaint?: string } = {}): void {
    const list = typeof paints === 'string' ? [paints] : paints, made = loft(line, ribs, options);
    made.sides.forEach((s, i) => this.put(name, list[Math.min(i, list.length - 1)], s, options));
    this.put(name, options.capPaint ?? list[list.length - 1], made.caps, options);
  }

  /** A flat piece of four corners, listed from its lower left round to its upper left as one looks at its face: a cloth, a
   * board (its uv runs 0 to 1 across and up it; lay it 2 or 3 cm off what is under it). */
  quad(name: string, paint: string, corners: readonly [Point, Point, Point, Point], options: PutOptions = {}): void {
    const s = surface(), [a, b, c, d] = corners, u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [d[0] - a[0], d[1] - a[1], d[2] - a[2]], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...n) || 1;
    for (const [p, uv] of [[a, [0, 0]], [b, [1, 0]], [c, [1, 1]], [d, [0, 1]]] as const) { s.positions.push(...p); s.normals.push(n[0] / l, n[1] / l, n[2] / l); s.uvs.push(...uv); }
    s.indices.push(0, 1, 2, 0, 2, 3);
    this.plan.alone(this.id, name, paint, s, { solid: false, ...options });
  }
  /** A palm of the look's (`rise` metres tall), or another of its plants: 'fern', 'broadleaf', 'flowers' (at `size` 1 they are 2.4, 3.5 and 1.2 m across). */
  palm(at: Point, rise = 10, yaw?: number): void { this.grow('palm', at, { rise }, yaw); }
  /** A wide shade tree, `rise` metres tall and a little wider than that; a Norfolk pine; a small round street tree. (Riders pass through every plant: an
   * unseen post stops them where a trunk stands in their way.) */
  tree(at: Point, rise = 11, yaw?: number): void { this.grow('jungletree', at, { rise }, yaw); }
  pine(at: Point, rise = 20, yaw?: number): void { this.grow('pine', at, { w: mm(rise / 17.6) }, yaw); }
  round(at: Point, rise = 7, yaw?: number): void { this.grow('tree', at, { w: mm(rise / 6.4) }, yaw); }
  plant(kind: 'fern' | 'broadleaf' | 'flowers', at: Point, size = 1, yaw?: number): void { this.grow(kind, at, { w: size }, yaw); }
  /** (One that is given no bearing takes it from its place. Left out, it would come from its number in the level, and all of them would turn whenever something is added or removed before them.) */
  private grow(dkind: CustomComponent['dkind'], at: Point, size: { rise?: number; w?: number }, yaw = Math.round(at[0] * 31 + at[2] * 17) * 137.5): void { this.add({ t: 'decor', dkind, p: [mm(at[0]), mm(at[1]), mm(at[2])], ...size, yaw: dm(yaw - 360 * Math.floor(yaw / 360)), scenerySolid: false }); }

  /** A solid with a level or following top and upright sides: `outline` gives the top, `base` where its sides end. */
  block(name: string, paints: { top: string; side: string }, outline: Curve, base: Along, options: FillOptions & PutOptions & { crease?: number } = {}): void {
    this.put(name, paints.top, ground(outline, [], { spacing: 1e3, ...options }), options);
    this.put(name, paints.side, face(outline, base, 'out', options.crease), options);
  }
  /** A box: its middle, its width (X), its depth (Z), its top and its base, turned by `yaw` degrees. */
  box(name: string, paints: { top: string; side: string }, at: readonly [number, number], size: readonly [number, number], top: number, base: Along, options: PutOptions & { yaw?: number; round?: number } = {}): Curve {
    const outline = rectangle(at, size, top, options.yaw, options.round);
    this.block(name, paints, outline, base, options);
    return outline;
  }
  /** An upright face hung from a line. */
  face(name: string, paint: string, top: Curve, bottom: Along, side: Side, options: PutOptions & { crease?: number } = {}): void {
    this.put(name, paint, face(top, bottom, side, options.crease), options);
  }
  tube(name: string, paint: string, line: Curve, radius: Along, options: PutOptions & { sides?: number } = {}): void {
    this.put(name, paint, tube(line, radius, options.sides ?? 8), options);
  }
  turned(name: string, paint: string, at: readonly [number, number], outline: readonly (readonly [number, number])[], options: PutOptions & { y?: number; sides?: number; from?: number; to?: number; crease?: number } = {}): void {
    this.put(name, paint, turned(at[0], at[1], outline, options), options);
  }
}

/** A rectangle on the plan, its corners rounded by `round` metres where asked. */
export function rectangle(at: readonly [number, number], size: readonly [number, number], y: number, yaw = 0, round = 0): Curve {
  const a = yaw * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a), [w, d] = [size[0] / 2, size[1] / 2];
  const corners = [[-w, -d], [w, -d], [w, d], [-w, d]].map(([x, z]) => [at[0] + x * cos + z * sin, at[1] - x * sin + z * cos, round] as [number, number, number]);
  return path(corners, { closed: true, y, step: .5, straight: 1e3 });
}
