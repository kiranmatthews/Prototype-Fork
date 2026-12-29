import { curve, type Point } from '../../../parkKit/curves';
import type { Zone } from '../../../parkKit/plan';
import { ball, beam, block, cutout, moved, space, type Move } from '../../../parkKit/shapes';
import { merge, surface, tube, turned, type Surface } from '../../../parkKit/surfaces';
import { FELT, SEEN, type Prop } from './props';

// DEADWATER'S RIDES, IN PIECES: cars, tubs and beasts that came off them, whole and wrecked, and the iron they ran on.
//
// The beasts are sculpted from rows of corners: `body` lays hoops along a spine, `sewn` joins any rows. A prop is first a list of parts, so that one that fell can be the
// same one, turned over. Lines within a shape (teeth, belly plates, the staves of a tub) are not drawn: neighbours go by two names in turn, and the ink runs between them.
// The whole set is kept under 210,000 characters: `thrifty`, `near`, `snug` and `only` are there for that.

type V = readonly [number, number, number];
type XY = readonly [number, number];
/** A piece of a prop before it is put down: its name, its paint, what it is, and from how sharp an edge on its light breaks there: 130 degrees (what grew is soft), or `EDGED` (what was built is not). */
type Part = readonly [name: string, paint: string, s: Surface, hard?: number];
const RAD = Math.PI / 180, EDGED = 70, NONE: V = [0, 0, 0], BOTH = [-1, 1] as const;

const vec = (f: (k: number) => number): V => [f(0), f(1), f(2)], minus = (a: V, b: V): V => vec(k => a[k] - b[k]), dot = (a: V, b: V): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const long = (a: V): number => Math.hypot(...a);
const cross = (a: V, b: V): V => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const power = (v: number, n: number): number => Math.sign(v) * Math.abs(v) ** n, one = (v: number) => (): number => v, count = (n: number): number[] => Array.from({ length: n }, (_, i) => i);
const add = (...all: readonly Surface[]): Surface => all.reduce((into, s) => merge(into, s), surface());
/** To the next five centimetres: what is large and soft needs no more, and a level keeps such a number in fewer characters. `snug`: to a round tenth where that is hardly more than a centimetre away. */
const near = (v: number): number => Math.round(v * 20) / 20, snug = (v: number): number => { const t = Math.round(v * 10) / 10; return Math.abs(v - t) < .0151 ? t : v; };

// ---- putting parts down ------------------------------------------------------------------------------------------

const corner = ({ positions: P }: Surface, i: number): V => [P[i * 3], P[i * 3 + 1], P[i * 3 + 2]], faces = (s: Surface): number[] => count(s.indices.length / 3);
/** A face of a skin: its three corners, and the way it looks (not one metre long). */
const faceOf = (s: Surface, t: number): { at: V[]; way: V } => { const at = [0, 1, 2].map(k => corner(s, s.indices[t * 3 + k])); return { at, way: cross(minus(at[1], at[0]), minus(at[2], at[0])) }; };
/** Only those faces of a skin that are asked for, by their middle and the way they look. */
const only = (s: Surface, wanted: (middle: V, way: V) => boolean): Surface => ({ ...s, indices: faces(s).flatMap(t => {
  const { at: [a, b, c], way } = faceOf(s, t), l = long(way) || 1; return wanted(vec(k => (a[k] + b[k] + c[k]) / 3), vec(k => way[k] / l)) ? s.indices.slice(t * 3, t * 3 + 3) : [];
}) });
/** A skin with no more corners than its light needs: faces that meet at less than `hard` degrees share one. (A corner costs the level as much as a face and a half.) */
function thrifty(s: Surface, hard = 130): Surface {
  const out = surface(), here = new Map<string, { id: number; way: V }[]>(), limit = Math.cos(hard * RAD);
  for (const t of faces(s)) {
    const { at, way } = faceOf(s, t), l = long(way); if (l < 1e-5) continue;
    out.indices.push(...at.map(p => {
      const key = p.map(v => Math.round(v * 100)).join(), all = here.get(key) ?? []; here.set(key, all); let own = all.find(q => dot(q.way, way) > limit * l * long(q.way));
      if (!own) { all.push(own = { id: out.positions.length / 3, way: NONE }); out.positions.push(...p); out.normals.push(0, 1, 0); out.uvs.push(p[0], p[2]); }
      const was = own.way; own.way = vec(k => was[k] + way[k] / l); return own.id;
    }));
  }
  return hubless(out);
}
/** A round flat face needs no corner in its middle: where all the faces round one lie in one plane, they are laid again from one of its neighbours to the others. */
function hubless(s: Surface): Surface {
  let I = s.indices; const n = s.positions.length / 3, gone = new Set<number>(), unit = (t: number): V => { const { way } = faceOf({ ...s, indices: I }, t), l = long(way) || 1; return vec(k => way[k] / l); };
  for (const hub of count(n)) {
    const own: number[] = [], next = new Map<number, number>(); // (its faces, and which neighbour follows which)
    for (let i = I.indexOf(hub); i >= 0; i = I.indexOf(hub, i + 1)) { const t = Math.floor(i / 3), k = i % 3; own.push(t); next.set(I[t * 3 + (k + 1) % 3], I[t * 3 + (k + 2) % 3]); }
    const m = own.length; if (m < 3) continue;
    const up = unit(own[0]); if (own.some(t => dot(unit(t), up) < .9998)) continue;
    const ring = [I.slice(own[0] * 3, own[0] * 3 + 3).find(i => i !== hub)!]; while (ring.length < m && next.has(ring[ring.length - 1])) ring.push(next.get(ring[ring.length - 1])!);
    if (ring.length < m || next.get(ring[m - 1]) !== ring[0]) continue;
    const fill = (from: number): number[] => count(m - 2).flatMap(i => [0, i + 1, i + 2].map(k => ring[(from + k) % m]));
    const from = count(m).find(k => { const f = { ...s, indices: fill(k) }; return faces(f).every(t => dot(faceOf(f, t).way, up) > 1e-4); });
    if (from !== undefined) { const left = new Set(own); I = [...I.filter((_, i) => !left.has(Math.floor(i / 3))), ...fill(from)]; gone.add(hub); }
  }
  if (!gone.size) return s;
  const kept = count(n).filter(i => !gone.has(i)), to = new Map(kept.map((i, k) => [i, k])), out = surface();
  for (const i of kept) { out.positions.push(...corner(s, i)); out.normals.push(0, 1, 0); out.uvs.push(s.uvs[i * 2], s.uvs[i * 2 + 1]); }
  out.indices = I.map(i => to.get(i)!); return out;
}
/** What lies close on something else keeps its own place, and so does what is small, or fine somewhere; the rest is laid to the next five centimetres. */
const FINE: ReadonlySet<string> = new Set(['Dark', 'White 0', 'White 1', 'Lids', 'Scales', 'Glints', 'Glass', 'Shine', 'Hole', 'Shards', 'Pole 0', 'Pole 1', 'Coil', 'Arm', 'Rail', 'Inside']);
const coarse = (s: Surface): boolean => [0, 1, 2].some(k => { const own = s.positions.filter((_, i) => i % 3 === k); return Math.max(...own) - Math.min(...own) > 1.2; }) &&
  faces(s).every(t => { const { at } = faceOf(s, t); return at.every((p, i) => { const l = long(minus(p, at[(i + 1) % 3])); return l < .001 || l > .1; }); });
/** Puts down the parts of the prop called `of`. (Its own name goes before each of theirs: what shares a name and a paint has no line where one passes before the other.) */
function put(z: Zone, of: string, parts: readonly Part[], move?: Move): void {
  const skins = new Map<string, Part>();
  for (const [name, paint, own, hard] of parts) {
    const s = move ? moved(own, move) : own, laid = FINE.has(name) ? s : { ...s, positions: s.positions.map(coarse(s) ? near : snug) }, key = `${name}|${paint}|${hard}`, skin = skins.get(key);
    if (skin) merge(skin[2], laid); else skins.set(key, [name, paint, add(laid), hard]);
  }
  for (const [name, paint, s, hard] of skins.values()) z.put(`${of} ${name.toLowerCase()}`, paint, thrifty(s, hard), SEEN);
}
const turnedBy = (parts: readonly Part[], move: Move): Part[] => parts.map(([name, paint, s, hard]) => [name, paint, moved(s, move), hard]);
/** What fell and lies: nothing of it is lower than the ground, it is crushed there. What looks straight down close over the ground is left out: nobody sees it. */
const crushed = (parts: readonly Part[], move: Move, ground = .03): Part[] => turnedBy(parts, move).map(([name, paint, s, hard]) =>
  [name, paint, only({ ...s, positions: s.positions.map((v, i) => i % 3 === 1 ? Math.max(v, ground) : v) }, ([, y], [, up]) => y > ground + .005 && !(up < -.95 && y < .6)), hard]);

/** What of a prop is felt: a plain unseen block over these corners of the ground ([x, z]), its top so many times as wide as its foot. */
function feltBlock(z: Zone, of: string, paint: string, foot: readonly XY[], high: number, top = 1, move: Move = {}): void {
  const s = surface(), n = foot.length; for (const [y, k] of [[0, 1], [high, top]]) for (const [x, q] of foot) { s.positions.push(x * k, y, q * k); s.normals.push(0, 1, 0); s.uvs.push(0, 0); }
  for (const i of count(n)) { const j = (i + 1) % n; s.indices.push(i, i + n, j + n, i, j + n, j); if (i && j) s.indices.push(n, n + j, n + i); }
  z.put(`${of}, felt`, paint, moved(s, move), FELT);
}
/** The same as a box: its width, its height, its depth. */
const felt = (z: Zone, of: string, paint: string, [w, h, d]: V, { at, top, yaw = 0 }: { at?: V; top?: number; yaw?: number } = {}): void =>
  feltBlock(z, of, paint, [[-w / 2, -d / 2], [w / 2, -d / 2], [w / 2, d / 2], [-w / 2, d / 2]], h, top, { turn: [0, yaw, 0], at });

// ---- shapes ------------------------------------------------------------------------------------------------------

interface Sewn {
  /** The last corner of each row is joined to its first. */
  closed?: boolean;
  /** Where it faces away from: the middles of its rows, unless it says (one place, or one for each row). With `inside` it faces towards that. */
  core?: V; cores?: readonly V[]; inside?: boolean;
}
/** Rows of corners sewn into one skin: each has as many as the next. */
function sewn(rows: readonly (readonly V[])[], { closed = false, inside = false, core, cores = core ? rows.map(() => core) : undefined }: Sewn = {}): Surface {
  const s = surface(), n = rows[0].length, all = rows.flat(), mid = cores ?? rows.map(r => vec(k => r.reduce((v, p) => v + p[k], 0) / n)), far = (a: number, b: number): number => long(minus(all[a], all[b]));
  for (const p of all) { s.positions.push(...p); s.normals.push(0, 1, 0); s.uvs.push(p[0], p[2]); }
  for (let j = 0; j + 1 < rows.length; j++) for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = j * n + i, b = j * n + (i + 1) % n, c = a + n, d = b + n, from = vec(k => (mid[j][k] + mid[j + 1][k]) / 2);
    for (const [p, q, r] of far(a, d) <= far(b, c) ? [[a, b, d], [a, d, c]] : [[a, b, c], [b, d, c]]) {
      const [A, B, C] = [all[p], all[q], all[r]], way = cross(minus(B, A), minus(C, A)); if (long(way) < 1e-5) continue;
      if (dot(way, vec(k => (A[k] + B[k] + C[k]) / 3 - from[k])) >= 0 === inside) s.indices.push(p, r, q); else s.indices.push(p, q, r);
    }
  }
  return s;
}
/** A flat piece with these corners that looks away from a place behind it; and one that comes up (or goes in) to a `hub`. */
const flat = (row: readonly V[], behind: V): Surface => sewn([row.slice(0, Math.ceil(row.length / 2)), row.slice(Math.floor(row.length / 2)).reverse()], { core: behind });
const fan = (row: readonly V[], hub: V, behind: V, closed = true): Surface => sewn([row, row.map(() => hub)], { closed, core: behind });
/** So many corners round an upright axis; `off` turns them by a part of a step. */
const loop = (r: number, y: number, n: number, off = 0): V[] => count(n).map(i => { const a = (i + off) / n * 2 * Math.PI; return [near(Math.cos(a) * r), y, near(Math.sin(a) * r)]; });
/** A profile ([along (Z), up]) drawn out across, `half` to either side, looking away from a place under or behind it: a bench, a desk. */
const drawn = (profile: readonly XY[], half: number, [z, y]: XY): Surface => sewn(profile.map(([q, h]) => [[-half, h, q], [half, h, q]]), { core: [0, y, z] });
/** A round plate on y 0, open below: a wheel, a table. (Turned [0, 0, -90] it looks east, turned [90, 0, 0] south.) */
const plate = (r: number, high: number, sides: number): Surface => turned(0, 0, [[r, 0], [r, high], [0, high]], { sides });
const bar = (points: readonly Point[], radius: Parameters<typeof tube>[1], sides = 4, caps = false): Surface => tube(curve(points), radius, sides, caps);

/** A hoop of a body: where on its spine it is (along Z, and up), its half width and its half height. */
type Hoop = readonly [z: number, y: number, wide: number, high: number];
interface Skin { sides?: number; /** A part of the way round, in degrees: 0 is its left side, 90 its back, 270 its belly. */ from?: number; to?: number; /** How square its hoops are (2 is round). */ fat?: number }
/** The rows of a body by its hoops, from tail to nose, each square to the spine. */
function hooped(hoops: readonly Hoop[], { sides = 8, from = 0, to = 360, fat = 2 }: Skin): { rows: V[][]; cores: V[]; closed: boolean } {
  const n = hoops.length, closed = to - from >= 360, apart = (a: number, b: number): number => Math.hypot(hoops[a][0] - hoops[b][0], hoops[a][1] - hoops[b][1]);
  return { closed, cores: hoops.map(([z, y]) => [0, y, z]), rows: hoops.map(([z, y, w, h], i) => {
    let a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); while (apart(a, b) < 1e-4) { if (a) a--; if (b < n - 1) b++; }
    const l = apart(a, b), dz = (hoops[b][0] - hoops[a][0]) / l, dy = (hoops[b][1] - hoops[a][1]) / l;
    return count(closed ? sides : sides + 1).map((k): V => {
      const t = (from + (to - from) * k / sides) * RAD, u = power(Math.cos(t), 2 / fat) * w, v = power(Math.sin(t), 2 / fat) * h; return [near(u), near(y + v * dz), near(z - v * dy)];
    });
  }) };
}
const body = (hoops: readonly Hoop[], skin: Skin = {}): Surface => { const { rows, ...how } = hooped(hoops, skin); return sewn(rows, how); };
/** The same in rings of two names (and paints), each so many hoops long, with a line between one and the next: a belly's plates, a lobster's tail, the stripes of a shell. */
const plated = (name: string, paints: readonly [string, string], hoops: readonly Hoop[], skin: Skin, each = 1): Part[] => {
  const { rows, cores, closed } = hooped(hoops, skin);
  return count(Math.ceil((rows.length - 1) / each)).map(i => {
    const cut = [i * each, (i + 1) * each + 1] as const; return [`${name} ${i % 2}`, paints[i % 2], sewn(rows.slice(...cut), { closed, cores: cores.slice(...cut) })];
  });
};

/** A place on an arm: the ways across it, up and along, and how thick it is there. */
interface Joint { p: V; across: V; up: V; along: V; r: number }
/** An arm through places in space. Its `up` looks `out` at its foot and goes along without a twist; it is so thick by how far along one is (0 its foot, 1 its tip). */
function framed(points: readonly V[], thick: (t: number) => number, out: V = [0, 1, 0]): Joint[] {
  let up = out;
  return points.map((p, i) => {
    const way = minus(points[Math.min(points.length - 1, i + 1)], points[Math.max(0, i - 1)]), l = long(way) || 1, along = vec(k => way[k] / l), w = dot(up, along), was = up, v = vec(k => was[k] - along[k] * w);
    const m = long(v) || 1;
    up = vec(k => v[k] / m); return { p, up, along, across: cross(up, along), r: thick(i / (points.length - 1)) };
  });
}
/** A place about a joint, `round` it by so many degrees (90 is up) and `out` from its middle (1 is its skin); from there `aside` and `on` along the arm. */
function about({ p, across, up, along, r }: Joint, round: number, out = 1, aside = 0, on = 0): V {
  const c = Math.cos(round * RAD), s = Math.sin(round * RAD); return vec(k => p[k] + ((across[k] * c + up[k] * s) * out + (up[k] * c - across[k] * s) * aside + along[k] * on) * r);
}
/** The skin of an arm, or of a part of the way round it. */
function limb(arm: readonly Joint[], { sides = 6, from = 0, to = 360 }: Skin = {}): Surface {
  const closed = to - from >= 360, laid = (p: V): V => vec(k => near(p[k]));
  return sewn(arm.map(q => count(closed ? sides : sides + 1).map(k => laid(about(q, from + (to - from) * k / sides)))), { closed, cores: arm.map(q => q.p) });
}

/** A fin along the middle of a beast, its skin stretched from its foot between spines: `tips` are their ends, `dip` how far the skin comes in between two. It is `thick` at its `hub` and
 * sharp all round; the ink draws each spine. */
function sail(name: string, paint: string, foot: readonly [XY, XY], tips: readonly XY[], hub: XY, thick = .3, dip = .16): Part[] {
  const to = [foot[0], ...tips, foot[1]], n = to.length - 1, low = (a: XY, b: XY, k: 0 | 1): number => { const m = (a[k] + b[k]) / 2; return m + (hub[k] - m) * dip; };
  return count(n).map(i => {
    const [a, b] = [to[i], to[i + 1]], row = (i && i < n - 1 ? [a, [low(a, b, 0), low(a, b, 1)] as const, b] : [a, b]).map(([z, y]): V => [0, y, z]);
    return [`${name} ${i % 2}`, paint, add(...BOTH.map(w => fan(row, [w * thick / 2, hub[1], hub[0]], [-w, hub[1], hub[0]], false))), 180];
  });
}

interface Look {
  /** Turned to its own side by so much, and up. */
  yaw?: number; pitch?: number;
  /** How far its lid is down (0 open, 1 shut), and how much it slants down to the outside. */
  shut?: number; slant?: number;
  /** Where its pupil looks: aside, and up. */
  aside?: number; up?: number;
  /** It stands free, on a stalk, and is made all round. */
  free?: boolean;
  /** One sees it from behind too: it has a back. */
  back?: boolean;
  /** Its white is sunk in the head up to so far under its middle (in its own radius): that much of it is left out. */
  sunk?: number;
}
/** An eye that looks along +Z (`w`: -1 the right one, 1 the left), its lid in the beast's own paint. Its white and its pupil end at the lid. */
function eye(w: number, at: V, r: number, paint: string, { yaw = 0, pitch = 0, shut = .5, slant = 8, aside = 0, up = -10, free = false, back = false, sunk = 2 }: Look = {}): Part[] {
  const over: Move = { turn: [(shut - .5) * 90 - pitch, w * yaw, w * -slant] }, lid = corner(moved(turned(0, 0, [[0, 0], [0, 1]], { sides: 3 }), over), 1), high = (p: V): number => dot(lid, p);
  const round = ball(r, { sides: free ? 7 : 8, rings: 2, from: free ? -.9 : 0 }), behind = flat(count(8).map((i): V => [Math.cos(i * 45 * RAD) * r, 0, Math.sin(i * 45 * RAD) * r]), [0, 1, 0]);
  const white = moved(back ? add(round, behind) : round, { turn: [90 - pitch, w * yaw, 0] });
  const pupil = moved(ball(r * 1.06, { sides: 7, rings: 1, from: .87 }), { turn: [90 - pitch - up, w * (yaw - aside), 0] });
  pupil.positions = count(pupil.positions.length / 3).flatMap(i => { const p = corner(pupil, i), h = Math.max(0, high(p) + r * .02); return vec(k => p[k] - lid[k] * h); });
  return [
    ['White 0', 'white-trim', moved(only(white, m => high(m) < r * .3 && m[1] > -r * sunk), { at })], ['Dark', 'night', moved(pupil, { at })],
    ['Lids', paint, moved(ball(r * 1.17, { sides: 7, rings: 2, from: 0 }), { ...over, at })],
  ];
}
/** Teeth between two rows of corners, one to a space, from one corner to another; one of them is gone. */
const teeth = (low: readonly V[], high: readonly V[], from: number, to: number, gone: number, core: V): Part[] => count(to - from).map(k => {
  const i = from + k, tooth = sewn([low.slice(i, i + 2), high.slice(i, i + 2)], { core }); return i === gone ? ['Dark', 'night', tooth] : [`White ${i % 2}`, 'white-trim', tooth];
});
/** A grin by how far round a face it is (`t` from 0 at the nose to 1 where it ends): the lower lip climbs by `rise`, the gape of `open` closes. */
const grin = (floor: number, rise: number, open: number, n = 2, ends = 4) => ({ low: (t: number): number => floor + rise * t ** n, high: (t: number): number => floor + rise * t ** n + open * Math.max(0, 1 - t ** ends) });

// ---- THE SEA SERPENT, a train for two and two --------------------------------------------------------------------
// (On a track they stand 3.7 m apart, the head before the others. A prop turns but never tips, so they want a stretch that is nearly level.)

/** What every car of the train has: four wheels in a sled of iron. */
const SLED: readonly Part[] = [
  ['Sled', 'rust-dark', moved(block([1.06, .36, 3], { closed: true }), { at: [0, .13, -.1] })], // (so deep that nobody sees between the wheels: they have no inner side)
  ...[-1.15, .95].flatMap(q => BOTH.map((w): Part => ['Wheels', 'iron', only(moved(plate(.31, .17, 7), { turn: [0, 0, -90 * w], at: [w * .52, .31, q] }), ([, y], [x]) => y < .5 || Math.abs(x) > .9)])),
];
/** The tub two of them sit in, from its stern to its bow: a rib is [along, half its width, its shoulder, the ridge over it (none where it is open)]. The belly under it is in plates. */
type Rib = readonly [z: number, wide: number, shoulder: number, ridge?: number];
function tub(ribs: readonly Rib[], { bow = true, stern = true } = {}): Part[] {
  const side = ([z, w, y]: Rib, s: number): V[] => [[s * near(w * .74), .45, z], [s * w, .8, z], [s * near(w * .97), y, z]];
  const rim = ([z, w, y]: Rib, s: number): V[] => [[s * near(w * .97), y, z], [s * near(w * .78), y + .05, z], [s * near(w * .7), .6, z]];
  const top = ([z, w, y, ridge = y]: Rib): V[] => { const h = near(y + (ridge - y) * .8), far = near(w * .97), mid = near(w * .56); return [[-far, y, z], [-mid, h, z], [0, ridge, z], [mid, h, z], [far, y, z]]; };
  const shut = (name: string, paint: string, row: readonly V[], way: number): Part => { const z = row[0][2]; return [name, paint, fan(row, [0, (row[0][1] + row[2][1]) / 2, z], [0, 1, z - way]), EDGED]; };
  const wall = (r: Rib, way: number): Part => shut('Inside', 'dark', [[-r[1] * .7, .6, r[0]], ...top(r), [r[1] * .7, .6, r[0]]], way);
  const parts = ribs.slice(1).flatMap((b, i): Part[] => {
    const a = ribs[i], cores: V[] = [[0, .8, a[0]], [0, .8, b[0]]];
    const skin = (of: (r: Rib, s: number) => V[], s: number, from: number, to: number, inside = false): Surface => sewn([of(a, s).slice(from, to), of(b, s).slice(from, to)], { cores, inside });
    return [
      ...BOTH.flatMap((s): Part[] => [[`Belly ${i % 2}`, 'plaster', skin(side, s, 0, 2)], ['Tub', 'green-trim', skin(side, s, 1, 3), EDGED]]),
      // (over it its back; or, where it is open, its padded rim and the dark in it, and a wall where that ends)
      ...(a[3] !== undefined && b[3] !== undefined ? [['Tub', 'green-trim', sewn([top(a), top(b)], { cores }), EDGED] as const]
        : BOTH.flatMap((s): Part[] => [['White 0', 'white-trim', skin(rim, s, 0, 2)], ['Inside', 'dark', skin(rim, s, 1, 3, true)]])),
      ...(a[3] !== undefined && b[3] === undefined ? [wall(a, 1)] : []), ...(a[3] === undefined && b[3] !== undefined ? [wall(b, -1)] : []),
    ];
  });
  const end = (r: Rib, way: number): Part[] => { const p = side(r, -1), q = side(r, 1); return [shut('Tub', 'green-trim', [p[1], ...top(r), q[1]], way), shut('Belly 0', 'plaster', [p[0], p[1], q[1], q[0]], way)]; };
  const back = moved(only(block([1.34, .8, .18], { taper: [.8, 1] }), (_, [, , q]) => q > -.5), { turn: [-8, 0, 0], at: [0, 1.04, -.9] });
  return [
    ...parts, ...(stern ? end(ribs[0], -1) : []), ...(bow ? end(ribs[ribs.length - 1], 1) : []),
    ['Seat', 'red', add(drawn([[-.36, .6], [-.4, 1.06], [-.9, 1.06]], .66, [-1.2, .8]), back), EDGED], ['Inside', 'dark', drawn([[.6, .6], [-.4, .6]], .68, [0, 0])],
  ];
}
/** The marks of its scales on the sides of a tub: each like a U, each at a place of its side ([along, up]). */
const SCALE = ([[-1, .4], [-.6, -.7], [.6, -.7], [1, .4], [.62, .4], [.34, -.24], [-.34, -.24], [-.62, .4]] as const).map(([u, v]): XY => [u * .33, v * .33]);
const scales = (ribs: readonly Rib[], ...places: readonly XY[]): Part => ['Scales', 'glass', add(...places.flatMap(([q, y]) => BOTH.map(w => {
  const s = moved(cutout(SCALE, .02).front, { turn: [0, 90 * w, 0], at: [0, y, q] }); // (on the flank itself, wherever that narrows)
  for (const i of count(s.positions.length / 3)) {
    const [, h, z] = corner(s, i), k = Math.max(1, ribs.findIndex(r => r[0] > z)), [a, b] = [ribs[k - 1], ribs[k]], t = (z - a[0]) / (b[0] - a[0]), mid = (f: (r: Rib) => number): number => f(a) + (f(b) - f(a)) * t;
    s.positions[i * 3] = w * (mid(r => r[1]) + (mid(r => near(r[1] * .97)) - mid(r => r[1])) * (h - .8) / (mid(r => r[2]) - .8) + .025);
  }
  return s;
})))];
/** A spike of its crest: where it stands (along, up), how thick and how high it is, how far it leans back. */
const spike = (k: 0 | 1, [q, y]: XY, r: number, h: number, lean: number): Part =>
  [`Fin ${k}`, 'mustard', moved(turned(0, 0, [[r, 0], [r * .68, h * .5], [0, h]], { sides: 5 }), { size: [.74, 1, 1.15], turn: [-lean, 0, 0], at: [0, y, q] })];

/** The places round a face, from its right cheek (-1) round its nose to its left; and a line there, half as wide as `half`, from its cheeks to its `nose` along Z, at a height by how far round one is. */
const ROUND = [-1, -.77, -.53, -.31, -.1, .1, .31, .53, .77, 1] as const, CHEEKS = .15;
const round = (half: number, nose: number, y: (t: number, z: number) => number, waist: (z: number) => number = one(1)): V[] => ROUND.map(t => {
  const a = t * 90 * RAD, z = CHEEKS + (nose - CHEEKS) * power(Math.max(0, Math.cos(a)), .74); return [near(power(Math.sin(a), .74) * half * waist(z)), near(y(t, z)), near(z)];
});

/** SERPENT_HEAD: the front car of the wooden coaster, a tub for two behind the grin of a sleepy sea serpent with one tooth gone: 2 wide, 4.1 long, 3 high, on its wheels (their gauge is 1.2). It stops a board. */
export const SERPENT_HEAD: Prop = z => {
  const { low, high } = grin(1.02, .5, .37, 2.4, 5), lip = (t: number): number => low(Math.abs(t)), over = (t: number): number => high(Math.abs(t)), core: V = [0, 1.2, .8];
  // (its brow rises to the lids behind its eyes: nobody looks in there from behind)
  const waist = (q: number): number => 1 - .13 * Math.exp(-(((q - 1.2) / .32) ** 2)), brow = (q: number): number => 1.86 + .46 * Math.max(0, Math.min(1, (1.35 - q) / .8)) ** 1.7, crown = round(.3, 1.8, (_, q) => brow(q));
  const bite = [round(.84, 1.93, lip, waist), round(.84, 1.95, over, waist)];
  const jaw = [round(.65, 1.62, one(.45)), round(.9, 1.98, one(.78), waist), round(.9, 1.98, lip, waist)];
  const head = [round(.96, 2.1, over, waist), round(1, 2.16, t => over(t) + .24, waist), round(.76, 1.98, (_, q) => brow(q) - .08, waist), crown], end = (k: number): V[] => [...jaw, ...head].map(r => r[k]);
  const ribs: readonly Rib[] = [[-1.95, .7, 1, 1.1], [-1.7, .9, 1.4, 1.8], [-1, .95, 1.4, 2], [-.45, .95, 1.3], [.2, .87, 1.45]];
  put(z, 'Serpent', [
    ...SLED, ...tub(ribs, { bow: false }), scales(ribs, [-1.26, 1.18], [-.46, 1.06]),
    ['Jaw', 'plaster', sewn(jaw.slice(0, 2), { core })], ['Tub', 'green-trim', sewn(jaw.slice(1), { core })], ...teeth(bite[0], bite[1], 0, 9, 3, core), // (its chin is green: between two greens one sees it grin)
    ['Tub', 'green-trim', sewn([jaw[2], bite[0]], { core: [0, -9, 0] })], ['Head', 'green-trim', sewn([bite[1], head[0]], { core: [0, 9, 0] })], // (its lips are thick, up to its teeth)
    ['Head', 'green-trim', sewn([...head, crown.map(([, y, q]): V => [0, y + .02, q])], { core })], ['Head, back', 'glass', fan([...end(0), ...end(9).reverse()], [0, 1.3, CHEEKS], [0, 1.3, 1])],
    spike(0, [1.02, 1.88], .28, .9, 6), spike(1, [.5, 2], .34, 1.08, 24), spike(0, [0, 1.88], .3, .9, 44),
    ...BOTH.flatMap((w): Part[] => [
      ...eye(w, [w * .46, 2.16, .86], .43, 'green-trim', { yaw: 9, shut: w < 0 ? .6 : .48, aside: 8, up: -14, sunk: .6 }),
      ['Head', 'green-trim', moved(ball([.21, .26, .24], { sides: 6, rings: 2, from: 0 }), { at: [w * .36, 1.76, 1.76] })],
      ['Dark', 'night', moved(ball([.12, .05, .08], { sides: 5, rings: 1, from: 0 }), { turn: [62, w * 14, 0], at: [w * .38, 1.92, 1.945] })], // (its nostrils)
    ]),
  ]);
  felt(z, 'Serpent', 'green-trim', [1.8, 1.7, 4]);
};
/** SERPENT_CAR: one that follows it, two humps of the serpent's back with a tub for two between them, and spikes of its crest on both: 2 wide, 3.7 long, 3 high, on its wheels. It stops a board. */
export const SERPENT_CAR: Prop = z => {
  const ribs: readonly Rib[] = [[-1.8, .7, .95, 1], [-1.55, .9, 1.3, 1.7], [-1, .95, 1.4, 2], [-.4, .95, 1.2], [.4, .95, 1.3, 1.7], [1.1, .9, 1.2, 1.55], [1.6, .65, .9, 1]];
  put(z, 'Serpent car', [
    ...SLED, ...tub(ribs), scales(ribs, [-1.1, 1.12], [.66, 1.06]),
    spike(0, [-1.04, 1.86], .32, 1.1, 14), spike(1, [-1.46, 1.62], .28, .92, 40), spike(1, [.56, 1.6], .26, .74, 10), spike(0, [1, 1.46], .22, .6, 30),
  ]);
  felt(z, 'Serpent car', 'green-trim', [1.8, 1.4, 3.4]);
};
/** SERPENT_TAIL: the last one: behind its tub the serpent runs out into a tail that rears up, with a fluke like a whale's: 2 wide, 4.5 long, 3.5 high, on its wheels. It stops a board. */
export const SERPENT_TAIL: Prop = z => {
  const tail: readonly Hoop[] = [[-2.16, 2.8, .13, .13], [-2.44, 2.44, .22, .2], [-2.62, 1.94, .34, .3], [-2.42, 1.42, .5, .44], [-1.76, 1.14, .76, .6], [-.95, 1.2, .95, .76]];
  const ribs: readonly Rib[] = [[-1, .95, 1.4, 1.95], [-.4, .95, 1.2], [.4, .95, 1.3, 1.7], [1.1, .9, 1.2, 1.55], [1.6, .65, .9, 1]];
  put(z, 'Serpent end', [
    ...SLED, ...tub(ribs), scales(ribs, [-.5, 1.04], [.66, 1.06]),
    ['Tail', 'green-trim', body(tail, { sides: 6, from: -34, to: 214, fat: 2.4 })], ...plated('Belly', ['plaster', 'plaster'], tail, { sides: 2, from: 214, to: 326, fat: 2.4 }),
    ...turnedBy(sail('Fin', 'mustard', [[-.16, -.08], [.16, -.08]], [[-.84, .5], [.84, .42]], [0, .06], .3, .5), { turn: [16, 58, 0], at: [0, 2.8, -2.12] }), // (turned, so that one sees it from behind and from the side)
    spike(1, [-1.3, 1.66], .26, .72, 26), spike(0, [-1.84, 1.56], .22, .56, 50),
  ]);
  felt(z, 'Serpent end', 'green-trim', [1.8, 1.4, 4.3], { at: [0, 0, -.5] });
};

// ---- THE OCEAN SKYWAY --------------------------------------------------------------------------------------------

/** A bubble's radius, and how wide its panes are: eight of them stand round it, and the first two (45 to 135 degrees; 90 is its front) are always open. */
const BUBBLE = 1.5, PANE = 45;
const spot = (out: number, round: number, up: number): V => { const r = BUBBLE + out, c = r * Math.cos(up * RAD); return [c * Math.cos(round * RAD), r * Math.sin(up * RAD), c * Math.sin(round * RAD)]; };
/** One about its own middle, its crown up: the bowl below, the belt with its waves, a bench inside, and those of its panes and ribs that are left (`bars`: ribs that stand free, and are seen from both sides). */
function bubble(panes: readonly number[], ribs: readonly number[], bars: readonly number[]): Part[] {
  const belt = [count(16).map(i => spot(.015, (i + .5) * 22.5, i % 2 ? -15 : -6)), loop(BUBBLE + .08, .08, 16, .5), loop(BUBBLE - .1, .1, 16, .5)];
  const back = moved(only(block([1.92, .86, .16], { taper: [.84, 1] }), (_, [, , q]) => q > -.5), { turn: [-8, 0, 0], at: [0, -.46, -.56] });
  const pane = (k: number, out: number, rows: readonly number[]): V[][] => rows.map(u => [0, 1].map(w => spot(out, (k + 1 + w) * PANE, u)));
  const rib = (k: number, across: readonly XY[]): V[][] => [2, 30, 58, 84].map(u => across.map(([out, w]) => spot(out, (k + 1) * PANE + w * 3 / Math.cos(u * RAD), u)));
  const hoop = (up: number, step = 1): V[] => count(16).map(i => spot(0, (i - i % step + step / 2) * 22.5, up)); // (its belly in sixteen, further down in eight)
  return [
    ['Bowl', 'wheel-green', sewn([hoop(-5.7), hoop(-34), hoop(-63, 2), count(16).map(() => [0, -BUBBLE, 0])], { closed: true, core: NONE })], ['White 0', 'white-trim', sewn(belt, { closed: true, core: NONE })],
    ['White 0', 'white-trim', turned(0, 0, [[.52, 1.4], [.2, 1.66], [0, 1.66]], { sides: 8 })],
    // (its dark lies on the panes' own corners: nobody looks past it)
    ['Inside', 'dark', add(fan(count(8).map(k => spot(.01, k * PANE, 2)), [0, -1, 0], [0, -9, 0]), ...panes.map(k => sewn(pane(k, 0, [2, 44, 86]), { core: NONE, inside: true })))],
    ['Bench', 'red', add(drawn([[-.08, -.8], [-.06, -.44], [-.5, -.44]], .96, [-.5, -.7]), back), EDGED],
    ...ribs.map((k): Part => ['White 1', 'white-trim', sewn(rib(k, [[.025, -1], [.025, 1]]), { core: NONE })]),
    ...bars.map((k): Part => ['White 1', 'white-trim', sewn(rib(k, [[-.06, 0], [.05, -1], [.05, 1]]), { closed: true })]),
    ...panes.map((k): Part => ['Glass', 'glass-dark', sewn(pane(k, 0, [2, 30, 58, 86]), { core: NONE })]),
  ];
}
/** Two slanting strokes of light on a pane. */
function glint(k: number): Part {
  const at = (round: number, up: number): V => spot(.02, (k + 1) * PANE + round, up);
  const stroke = (round: number, up: number, l: number): Surface => sewn([[at(round, up), at(round + 6, up)], [at(round + 8, up + l), at(round + 13, up + l)]], { core: NONE });
  return ['Glints', 'sky', add(stroke(12, 22, 40), stroke(25, 30, 16))];
}
/** What holds it to its cable: a plate with two sheaves (the cable runs along Z through [0, 0]). */
const CARRIAGE: readonly Part[] = [
  ['Carriage', 'rust', moved(block([.12, .3, 1.1], { taper: [1, .6], closed: true }), { at: [.2, .06, 0] }), EDGED],
  ...[-.36, .36].map((q): Part => ['Sheaves', 'iron', moved(turned(0, 0, [[0, 0], [.24, 0], [.24, .2], [0, .2]], { sides: 6 }), { turn: [0, 0, 90], at: [.12, .25, q] })]),
];

/** GONDOLA: a bubble of the Ocean Skyway, 3 across, hung on a bent arm. Its cable is at y 0 and runs the way it looks (along Z); the bubble hangs from 1.9 to 4.9 below it.
 * Nothing of it is felt: it hangs over people's heads. */
export const GONDOLA: Prop = z => {
  put(z, 'Gondola', [...bubble([2, 3, 4, 5, 6, 7], [3, 4, 5, 6, 7], [0, 2]), glint(7), glint(2)], { at: [0, -3.42, 0] });
  put(z, 'Gondola', [['White 1', 'white-trim', bar([[0, -1.85, 0], [.05, -1.58, 0], [.42, -1.32, 0], [.62, -.9, 0], [.58, -.3, 0], [.2, .22, 0]], .1)], ...CARRIAGE]);
};
/** GONDOLA_WRECK: one that fell: on its side, its belly stove in, half its glass gone, its arm run out over the ground: 7.5 wide, 3.1 deep, 2.8 high.
 * The ball stops a board; the skaters painted the arm yellow, and grind down it from 2 m to the ground, over 4 m, to the east. */
export const GONDOLA_WRECK: Prop = z => {
  const hole = ([[64, -13], [74, -24], [64, -35], [84, -41], [93, -53], [103, -40], [121, -40], [112, -27], [124, -14], [98, -17]] as const).map(([round, up]) => spot(.05, round - 14, up));
  const shard = (from: number, to: number, round: number, up: number): Surface => {
    const tip = spot(-.02, round, up), rows = [[spot(-.02, from, 4), spot(-.02, to, 4)], [tip, tip]]; return add(...[false, true].map(inside => sewn(rows, { inside, core: NONE })));
  };
  const arm: readonly V[] = [[-.26, 1.84, .56], [.1, 2.02, .66], [.7, 1.86, .84], [1.5, 1.4, 1.06], [2.4, .78, 1.2], [3.2, .32, 1.22], [3.9, .16, 1.16]];
  const fallen: Part[] = [ // (it lies as it hung, tipped over to the arm's side, and the arm comes out of its crown)
    ...bubble([3, 4, 5, 6], [4, 5, 6], [2, 3, 7]), glint(3), ['Shards', 'glass-dark', add(shard(138, 156, 143, 46), shard(158, 177, 172, 30), shard(8, 24, 20, 34))],
    ['Hole', 'night', fan(hole, spot(.06, 80, -30), NONE)], ['Inside', 'dark', flat(loop(.5, 1.41, 6), [0, 9, 0])], // (what one sees of its crown from inside)
  ];
  put(z, 'Bubble', crushed(fallen, { turn: [20, 0, -66], at: [-1.6, 1.22, 0] }));
  put(z, 'Bubble', [['Arm', 'rail', bar(arm, .1, 5, true)], ...turnedBy(CARRIAGE, { turn: [-12, 0, -90], at: [3.88, .29, 1.1] })]);
  z.rail(curve(arm.slice(1).map(([x, y, q]): Point => [x, y + .1, q])), { bare: true, name: 'Gondola arm' }); felt(z, 'Bubble', 'wheel-green', [2.4, 2.2, 2.4], { at: [-1.6, 0, 0], top: .8 });
};

// ---- THE BIG WHEEL -----------------------------------------------------------------------------------------------

/** Loops laid over one another about an upright axis, cut into staves of two names (and paints) in turn. */
function staves(name: string, paints: readonly [string, string], rows: readonly (readonly V[])[]): Part[] {
  const n = rows[0].length, cores = rows.map((r): V => [0, r[0][1], 0]); return count(n).map(i => [`${name} ${i % 2}`, paints[i % 2], sewn(rows.map(r => [r[i], r[(i + 1) % n]]), { cores })]);
}
/** A round tub by the radius and the height of its foot, its waist and its rim. `hung`: it is seen from below too. `open`: one looks right into it. */
function bowl(paint: string, foot: XY, waist: XY, rim: XY, { hung = false, open = false } = {}): Part[] {
  const at = ([r, y]: XY, dr = 0, dy = 0): V[] => loop(r + dr, y + dy, 10), lip = at(rim, -.12, .17), floor = at(foot, .1, .3);
  return [
    ...staves('Tub', [paint, paint], [at(foot), at(waist), at(rim)]), ...(hung ? [['Tub 0', paint, flat(at(foot), [0, foot[1] + 1, 0]), EDGED] as const] : []),
    ['White 0', 'white-trim', sewn([...(hung ? [at(rim, 0, -.02)] : []), at(rim, .13), at(rim, .1, .17), lip], { closed: true, core: [0, rim[1] - .1, 0] })],
    ['Inside', 'dark', open ? add(sewn([lip, floor], { closed: true, inside: true }), fan(floor, [0, foot[1] + .3, 0], [0, foot[1] - 1, 0])) : fan(lip, [0, foot[1] + .15, 0], [0, foot[1] - 9, 0])],
  ];
}
/** A tub of the wheel, hung from y 0 (its rim is 3.2 lower); and the canopy over it, its dark running down into every scallop. */
const wheelTub = (open: boolean): Part[] => [
  ...bowl('wheel-green', [1, -4.5], [1.3, -4.1], [1.45, -3.4], { hung: true, open }), ['White 0', 'white-trim', moved(plate(.42, .1, 7), { at: [0, -3.34, 0] })],
  ...(open ? [['Bench', 'red', sewn([loop(1.26, -3.7, 10), loop(.74, -3.7, 10)], { closed: true, core: [0, -9, 0] })] as const] : []),
];
const EAVES = loop(1.62, -1.3, 10);
const scallops = (y: number, k: number): [V, V] => { const a = EAVES[k], b = EAVES[(k + 1) % 10], at = (t: number): V => [a[0] + (b[0] - a[0]) * t, y, a[2] + (b[2] - a[2]) * t]; return [at(.24), at(.76)]; };
const CANOPY: readonly Part[] = [
  ...staves('Canopy', ['wheel-red', 'wheel'], [EAVES, loop(.9, -.85, 10), loop(0, -.55, 10)]),
  ...count(10).map((i): Part => [`Canopy ${i % 2}`, i % 2 ? 'wheel' : 'wheel-red', sewn([[EAVES[i], EAVES[(i + 1) % 10]], scallops(-1.7, i)], { core: [0, -1.5, 0] })]),
  ['Inside', 'dark', fan(loop(1.6, -1.32, 10).flatMap((a, i) => [a, ...scallops(-1.68, i)]), [0, -.7, 0], [0, 9, 0])], ['Finial', 'mustard', moved(ball(.2, { sides: 6, rings: 3 }), { at: [0, -.4, 0] })],
];
/** WHEEL_TUB: a tub of the big wheel for six, under a striped canopy with scallops, 3.2 across. It hangs on its bar (along X) from y 0 down to 4.5 below. Nothing of it is felt. */
export const WHEEL_TUB: Prop = z => put(z, 'Tub', [...wheelTub(false), ...CANOPY, ['Pole', 'iron', add(bar([[0, .02, 0], [0, -4.2, 0]], .085, 5), bar([[-.8, 0, 0], [.8, 0, 0]], .1, 5, true))]]);
/** WHEEL_TUB_WRECK: one that came off: the tub on its side, on its rim and its foot, so that one looks into it, its pole bent over, the canopy crushed where it struck: 5.2 wide, 4 deep, 2.9 high.
 * It stops a board, all along: one does not get through under the pole. */
export const WHEEL_TUB_WRECK: Prop = z => {
  const pole: Part = ['Pole', 'iron', bar([[-1.9, 1.06, 0], [-.3, 1.78, 0], [.6, 2, 0], [1.3, 1.8, .05], [2, 1.28, .1]], .085)];
  put(z, 'Tub 2', [...crushed(wheelTub(true), { turn: [0, 18, -66], at: [2.1, 2.84, 0] }), ...crushed(CANOPY, { turn: [10, 0, -52], at: [2.75, 1.86, .1] }), pole], { turn: [0, -24, 0] });
  felt(z, 'Tub 2', 'wheel-green', [5, 2, 2.6], { top: .85, yaw: -24 });
};

// ---- MRS SQUID: the octopus ride ---------------------------------------------------------------------------------

/** A scallop shell set up on its edge at `foot`, `r` high, folded into so many pleats of two names in turn, with a plain back; `lean` tips its rim back. */
function scallop(paint: string, [x, y, z]: V, r: number, pleats: number, lean = .18): Part[] {
  const at = (i: number, k: number, back = 0): V => { // (along its rim, and out from its foot; every second fold stands .16 before the others)
    const a = (8 + 164 * i / pleats) * RAD, j = Math.min(pleats - 1, Math.floor(i)), up = Math.sin(a) * r * k, fold = j % 2 ? .16 * (1 - i + j) : .16 * (i - j);
    return [x + Math.cos(a) * r * k, y + up, z - up * lean + (back ? -back : fold)];
  };
  const rim = [...count(pleats).flatMap(i => [at(i, .88), at(i + .28, 1), at(i + .72, 1)]), at(pleats, .88)]; // (its back is hung from the same rim: there is no slot to look into)
  return [
    ...count(pleats).map((i): Part => [`Shell ${i % 2}`, paint, sewn([[at(i, .02), at(i, .88), at(i + .28, 1)], [at(i + 1, .02), at(i + 1, .88), at(i + .72, 1)]], { core: [x, y + 1, z - 9] }), 20]),
    ['Shell 0', paint, fan(rim, at(0, 0, .04), [x, y + 1, z + 9], false)],
  ];
}
/** KRAKEN_TUB: a tub of the octopus ride, a round one with a scallop shell for its back, and the end of one of the kraken's plaster arms, broken off and hollow, that has gone once round it
 * and rears up over its side: 4.8 wide, 4.8 deep, 3 high. It stops a board. */
export const KRAKEN_TUB: Prop = z => {
  const lies = space([[-.5, .42, -2.3], [-1.5, .4, -1.7], [-2.05, .4, -.5], [-1.6, .4, 1.1], [-.3, .36, 1.86], [1.1, .42, 1.62], [2.02, .8, .7], [2.24, 1.6, -.1]], 1.05);
  const rears = space([[2.24, 1.6, -.1], [2, 2.44, -.36], [1.38, 2.86, -.3], [.86, 2.5, -.16], [1, 2.06, -.04], [1.4, 2.06, .02], [1.46, 2.36, .05]], .5);
  const arm = framed([...lies.points, ...rears.points.slice(1)], t => .4 - .32 * t, [-.7, .4, -.6]);
  const sucker = (q: Joint): Surface => flat(count(5).map(k => about(q, 340, 1.02, Math.cos(k * 72 * RAD) * .62, Math.sin(k * 72 * RAD) * .62)), q.p);
  put(z, 'Squid', [
    ...bowl('mustard', [.8, 0], [1.25, .4], [1.4, 1.05]), ['Bench', 'red', drawn([[-.2, .4], [-.22, .98], [-1, .98]], .86, [-.8, .5]), 40], ...scallop('green-trim', [0, .9, -1.2], 1.75, 7),
    ['Tentacle', 'kraken', limb(arm, { sides: 4, from: 45, to: 275 })], ['Tentacle, under', 'kraken-pale', limb(arm, { sides: 2, from: 275, to: 405 })],
    ['Suckers', 'sucker-ring', add(...arm.filter((_, i) => i > 2 && i !== 4 && i !== 6 && i < 13 && i < arm.length - 3).map(sucker))],
    ['Dark', 'night', flat([45, 102.5, 160, 217.5, 275, 340].map((k): V => { const at = about(arm[0], k); return vec(i => near(at[i])); }), arm[1].p)], // (it is hollow)
  ]);
  felt(z, 'Squid', 'mustard', [4.4, .75, 4.2], { at: [0, 0, -.15] }); felt(z, 'Squid', 'mustard', [2.8, 1.25, 2.8]);
};

// ---- THE CAROUSEL: beasts of the sea on twisted poles ------------------------------------------------------------

/** The pole of twisted brass that goes through every beast, 4.6 from the floor to the roof; what of it is inside the beast, between two heights, is left out. The ink runs up its edges. */
function pole(low: number, high: number): Part[] {
  const at = (y: number, k: number): V => { const t = (y * 86 + k * 90) * RAD; return [Math.cos(t) * .11, y, Math.sin(t) * .11]; };
  return ([[0, low], [high, 4.6]] as const).flatMap(([a, b]) => {
    const n = Math.ceil((b - a) * 1.35 - .3), ys = count(n + 1).map(i => a + (b - a) * i / n), cores = ys.map((y): V => [0, y, 0]);
    return count(4).map((k): Part => [`Pole ${k % 2}`, 'brass', sewn(ys.map(y => [at(y, k), at(y, k + 1)]), { cores })]);
  });
}
/** A saddle for one: `at` is the middle of its seat on the beast's back, `wide` how wide the back is to either side, `drop` how far its cloth hangs down there, `lean` tips it (up in front). */
function saddle(at: V, wide: number, drop: number, lean = 0, paint = 'red'): Part[] {
  const cloth = [-.44, .4].map((z): V[] => [[-wide * 1.05, -drop, z * .8], [-wide * .96, -drop * .4, z], [-wide * .6, .03, z], [wide * .6, .03, z], [wide * .96, -drop * .4, z], [wide * 1.05, -drop, z * .8]]);
  const { front, edge, back } = cutout([[-.38, .02], [-.44, .36], [-.28, .42], [-.12, .15], [.14, .15], [.26, .34], [.36, .02]], .42);
  return turnedBy([['Cloth', 'navy', add(sewn(cloth, { core: [0, -drop, 0] }), flat(cloth[0], NONE))], // (closed behind: it stands off a round back)
     ['Saddle', paint, moved(add(front, edge, back), { turn: [0, -90, 0], at: [-.21, 0, 0] })]], { turn: [-lean, 0, 0], at });
}

/** RIDE_SEAHORSE: a seahorse of the carousel on its pole, dozing: 1 wide, 2.7 long, from .4 to 4 over the floor (the pole is 4.6). It stops a board. */
export const RIDE_SEAHORSE: Prop = z => {
  const own: readonly Hoop[] = [ // (from the tip of its tail, up its back to its snout)
    [.4, .98, .06, .06], [.42, 1.2, .11, .11], [.72, 1.22, .13, .13], [.8, .82, .17, .17], [.4, .6, .21, .21], [0, .76, .25, .25], [-.14, 1.14, .33, .34], [-.02, 1.58, .44, .48], [.06, 2, .5, .57],
    [-.06, 2.42, .4, .43], [-.2, 2.76, .3, .32], [-.04, 3.12, .34, .37], [.3, 3.26, .37, .36], [.72, 3.02, .2, .2], [1.05, 2.8, .16, .16], [1.2, 2.72, .22, .22], [1.25, 2.7, 0, 0],
  ];
  put(z, 'Horse', [
    ...pole(.66, 3.5), ['Seahorse', 'mustard', body(own, { sides: 4, from: -30, to: 210 })], ...plated('Belly', ['white', 'white'], own.slice(1), { sides: 2, from: 210, to: 330 }), ...saddle([0, 2.3, -.52], .4, .5, 24),
    ...sail('Fin', 'red', [[-.4, 1.86], [-.28, 1.06]], [[-1.12, 2.06], [-1.36, 1.5], [-1.02, .94]], [-.3, 1.46], .14, .1),
    ...sail('Fin', 'red', [[.44, 3.46], [-.16, 3.34]], [[.54, 3.86], [.1, 4.02], [-.36, 3.78]], [.12, 3.4], .3, .24),
    ...BOTH.flatMap(w => eye(w, [w * .24, 3.28, .3], .22, 'mustard', { yaw: 58, slant: 6, aside: 16 })),
  ]);
  felt(z, 'Horse', 'mustard', [.6, 3.4, 1.1], { at: [0, 0, .1] });
};

/** The fish, about the place where the pole goes through it: a fat one with a grin and fat lips. */
const fish = (lying = false): readonly Part[] => {
  // (it is laid in level rows: round it by so many degrees from its nose, each so far out of the middle as `k` says)
  const ROUNDS = [-180, -142, -106, -78, -54, -32, -11, 11, 32, 54, 78, 106, 142, 180], { low, high } = grin(-.36, .5, .35), smile = (a: number): number => Math.min(1, Math.abs(a) / 88);
  const lip = (a: number): number => .1 * Math.max(0, 1 - smile(a) ** 6), under = (a: number): number => low(smile(a)), over = (a: number): number => high(smile(a));
  const row = (y: (a: number) => number, k: (a: number) => number): V[] => ROUNDS.map(a => {
    const c = Math.cos(a * RAD), r = k(a); return [.66 * r * Math.sin(a * RAD) * (c < 0 ? 1 + c * .22 : 1), y(a), (c > 0 ? 1.06 : 1) * r * c];
  });
  const face = (rows: readonly V[][]): V[][] => rows.map(r => r.slice(2, 12));
  const fat = (a: number): number => .985 + lip(a) * 1.3, below = face([row(a => under(a) - lip(a), one(.98)), row(a => under(a) - lip(a) * .5, fat), row(under, one(.95))]);
  const above = face([...(lying ? [row(over, one(.95))] : []), row(a => over(a) + lip(a) * .3, fat), row(a => over(a) + lip(a), one(1))]); // (from below one sees its upper lip only where it lies)
  return [
    ['Belly', 'white', sewn([row(one(-.84), one(0)), row(one(-.74), one(.48)), row(one(-.46), one(.86)), row(a => under(a) - lip(a), one(.985))], { core: NONE })],
    ['Fish', 'sky', sewn([row(a => over(a) + lip(a), one(1)), row(one(.44), one(.92)), row(one(.74), one(.58)), row(one(.87), one(0))], { core: NONE })],
    ['Fish', 'sky', body([[-1.32, .12, .06, .14], [-1.02, .08, .2, .3], [-.7, .04, .42, .5]], { sides: 6 })],
    ['Lips', 'red', add(sewn(below, { core: [0, -.3, 0] }), sewn(above, { core: NONE }))], ...teeth(row(under, one(.95)), row(over, one(.95)), 3, 10, 7, NONE),
    ...BOTH.flatMap(w => eye(w, [w * .37, .62, .56], .3, 'sky', { yaw: 24, pitch: 6, slant: 10, shut: w < 0 ? .56 : .42, aside: 14, up: -12 })),
    ...sail('Fin', 'mustard', [[-1.2, .22], [-1.2, .02]], [[-1.72, .92], [-1.98, .5], [-1.66, .14], [-1.96, -.24], [-1.66, -.64]], [-1.22, .12], .2, .2),
    ...BOTH.flatMap(w => turnedBy(sail('Fin', 'mustard', [[.1, .02], [-.06, -.26]], [[-.4, .2], [-.6, -.08], [-.46, -.36]], [0, -.1], .12), { turn: [0, w * -38, 0], at: [w * .62, 0, .1] })),
  ];
};
/** RIDE_FISH: the fat fish of the carousel on its pole, all lips and teeth: 2 wide, 3.2 long, from .9 to 2.7 over the floor (the pole is 4.6). It stops a board. */
export const RIDE_FISH: Prop = z => { put(z, 'Perch', pole(.92, 2.6)); put(z, 'Perch', [...fish(), ...saddle([0, .8, -.4], .44, .4, 8)], { at: [0, 1.75, 0] }); felt(z, 'Perch', 'sky', [1.1, 2.6, 1.9]); };
/** RIDE_FALLEN: the same fish, come off its pole and lying on its side with the grin still on: 2.4 wide, 3.2 long, 1.2 high (a fin at 1.6). One can sit on it, and it stops a board. */
export const RIDE_FALLEN: Prop = z => {
  put(z, 'Perch 2', [...crushed(fish(true), { turn: [-4, 0, 82], at: [0, .58, 0] }), ['Stump', 'brass', bar([[.72, .7, .02], [1.12, .74, .05], [1.3, .62, .1]], .1, 4, true)]]);
  felt(z, 'Perch 2', 'sky', [1.5, 1.15, 2], { top: .9 });
};

/** RIDE_SNAIL: the snail of the carousel, its shell wound in two colours like a sweet, one eye still up: 1.5 wide, 3.3 long, from .8 to 3.5 over the floor (the pole is 4.6). It stops a board. */
export const RIDE_SNAIL: Prop = z => {
  const [q, y] = [-.36, 2.02], wound = count(14).map((i): Hoop => { const t = i * 40, a = (t - 50) * RAD, r = .8 * .5 ** (t / 360); return [q + Math.cos(a) * r, y + Math.sin(a) * r, .5 - .012 * i, r * .42]; });
  // (three stripes to a turn: so every turn lies against the other colour)
  // (half of its smile: it lies one to three centimetres before its face)
  const half: readonly (readonly [V, V])[] = [[[.35, 2.35, 1.43], [.33, 2.31, 1.42]], [[.27, 2.29, 1.56], [.24, 2.22, 1.53]], [[.09, 2.25, 1.6], [.07, 2.17, 1.54]]];
  const smile = [...half, ...half.map(r => r.map(([x, h, d]): V => [-x, h, d])).reverse()];
  const slug: readonly Hoop[] = [
    [-1.4, .92, .03, .03], [-1, 1, .28, .13], [-.35, 1.06, .42, .2], [.6, 1.08, .42, .24], [.98, 1.4, .33, .34], [1.02, 1.96, .33, .35], [1.22, 2.36, .37, .34], [1.54, 2.36, .28, .26], [1.64, 2.33, 0, 0],
  ], coil: Skin = { sides: 5, from: 110, to: 430, fat: 2.4 };
  put(z, 'Snail', [
    ...pole(.86, 2.7), ...plated('Shell', ['red', 'white'], wound, coil, 3), ...saddle([0, 2.86, -.44], .54, .46, -4),
    ['Shell 0', 'red', flat(hooped(wound.slice(0, 2), coil).rows[0], [0, wound[1][1], wound[1][0]])], // (its mouth is shut, and there is a boss on its middle)
    ['Shell 0', 'red', add(...BOTH.map(w => fan(loop(.4, 0, 6).map(([a, , b]): V => [w * .3, y + a, q + b]), [w * .46, y, q], [0, y, q])))],
    ['Snail', 'green-trim', body(slug, { sides: 6, fat: 2.6 })],
    ['Snail', 'green-trim', add(bar([[-.2, 2.5, 1.2], [-.3, 2.86, 1.24], [-.34, 3.14, 1.3]], .09, 3), bar([[.2, 2.5, 1.2], [.4, 2.8, 1.28], [.6, 2.78, 1.5]], .09, 3))],
    ['Dark', 'night', sewn(smile, { core: [0, 2.2, 1.2] })],
    ...eye(-1, [-.34, 3.24, 1.34], .22, 'green-trim', { yaw: 10, free: true }), ...eye(1, [.64, 2.7, 1.6], .22, 'green-trim', { yaw: 20, pitch: -24, slant: 14, shut: .7, free: true }),
  ]);
  felt(z, 'Snail', 'green-trim', [.9, 2.8, 2.2], { at: [0, 0, -.1] });
};
/** RIDE_LOBSTER: the lobster of the carousel, its claws up as if to box: 2.6 wide, 3.3 long, from .2 to 3.4 over the floor (the pole is 4.6). It stops a board. */
export const RIDE_LOBSTER: Prop = z => {
  const tail: readonly Hoop[] = [[-1.3, .86, .24, .14], [-1.42, 1.18, .31, .23], [-1.22, 1.58, .39, .3], [-.8, 1.82, .46, .36], [-.3, 1.88, .5, .4]];
  const palm: readonly Hoop[] = [[.1, -.1, .1, .1], [-.02, .24, .22, .28], [-.12, .64, .24, .34], [-.08, 1.06, .16, .2], [.26, 1.36, 0, 0]];
  const thumb: readonly Hoop[] = [[.14, .3, .1, .09], [.42, .5, .13, .13], [.52, .82, .1, .11], [.36, 1.12, 0, 0]];
  const claw = add(body(palm, { sides: 4 }), body(thumb, { sides: 4 }));
  put(z, 'Lobster', [
    ...pole(1.46, 2.3), ...plated('Tail', ['red', 'red'], tail, { sides: 4, from: -20, to: 200 }),
    ...turnedBy(sail('Tail', 'red', [[.14, .16], [-.14, .16]], [[.74, .02], [.5, -.46], [0, -.66], [-.5, -.46], [-.74, .02]], [0, .02], .26, .12), { turn: [22, 90, 0], at: [0, .86, -1.3] }),
    ['Lobster', 'red', body([[-.4, 1.86, .47, .39], [0, 1.9, .55, .47], [.44, 1.92, .51, .45], [.86, 1.98, .34, .32], [1.14, 2.1, .03, .03]], { sides: 6, from: -20, to: 200 })],
    ['Belly', 'white', body([[-1.28, .86, .22, .12], [-1.38, 1.18, .28, .2], [-1.18, 1.56, .36, .27], [-.4, 1.84, .46, .37], [.5, 1.9, .5, .43], [1.1, 2.09, .03, .03]], { sides: 2, from: 185, to: 355 })],
    ...saddle([0, 2.27, -.44], .5, .46, 9, 'mustard'),
    ...BOTH.flatMap((w): Part[] => [
      ['Lobster', 'red', bar([[w * .36, 1.86, .6], [w * .86, 1.68, .9], [w * .96, 1.98, 1.16]], .14)],
      ['Claws', 'red', moved(claw, { size: w < 0 ? .94 : 1.08, turn: [w < 0 ? -6 : 8, w * -42, 0], at: [w * .98, 1.94, 1.06] })],
      ...eye(w, [w * .26, 2.48, .84], .21, 'red', { yaw: 16, slant: 10, shut: w < 0 ? .5 : .4, aside: 10, up: -6, back: true }),
      ['Claws', 'red', bar([[w * .2, 2.4, .6], [w * .34, 3.1, .74], [w * .56, 3.42, .1], [w * .7, 3.2, -.8]], .05, 3)], // (its feelers, up behind its eyes)
      ['Tail 0', 'red', add(...[-.2, .3].map(q => bar([[w * .42, 1.72, q], [w * .9, 1.5, q - .06], [w * .82, 1, q - .14]], t => .08 - .045 * t, 3)))], // (its legs)
    ]),
  ]);
  felt(z, 'Lobster', 'red', [1, 2.4, 2.4], { at: [0, 0, -.1] });
};

// ---- THE DODGEMS -------------------------------------------------------------------------------------------------

/** A car about its middle: a round fish in a fat ring of rubber, two eyes for lamps, a grin all across, a tub for one behind them. */
const CAR: readonly Part[] = (() => {
  const ROUNDS = [-180, -135, -90, -60, -36, -12, 12, 36, 60, 90, 135, 180];
  const row = (l: number, w: number, y: (a: number) => number, back = 0): V[] => ROUNDS.map(a => [power(Math.sin(a * RAD), .8) * w, y(a), power(Math.cos(a * RAD), .8) * l + back]), core: V = [0, .7, 0];
  const { low, high } = grin(.66, .22, .32), smile = (a: number): number => Math.min(1, Math.abs(a) / 90), under = (a: number): number => low(smile(a)), over = (a: number): number => high(smile(a));
  const rim = (a: number): number => 1.14 + .28 * Math.max(0, -Math.cos(a * RAD));
  const tyre = ([[1.15, .84, .05], [1.38, 1, .2], [1.38, 1, .46], [1.09, .77, .62]] as const).map(([l, w, y]) => row(l, w, one(y))), hole = row(.62, .56, rim, -.22);
  const back = moved(block([.96, .62, .16], { taper: [.8, 1] }), { turn: [-10, 0, 0], at: [0, .84, -.6] });
  return [
    ['Tyre', 'dark', sewn(tyre, { core: [0, .35, 0] })], ['Jaw', 'mustard', sewn([row(1.1, .78, one(.55)), row(1.17, .84, under)], { core })], ...teeth(row(1.14, .81, under), row(1.14, .81, over), 2, 9, 6, core),
    ['Body', 'red', sewn([row(1.17, .84, over), row(.98, .7, a => rim(a) - .02), hole], { core: [0, .5, 0] })], ['Inside', 'dark', sewn([hole, row(.5, .48, one(.5), -.22)], { core, inside: true })],
    ['Seat', 'navy', add(drawn([[-.2, .5], [-.22, .88], [-.6, .88]], .44, [-.6, .6]), back), EDGED],
    ...BOTH.flatMap(w => eye(w, [w * .4, 1.24, .68], .29, 'red', { yaw: 12, shut: w < 0 ? .3 : .55, aside: 6, sunk: .5, back: true })),
    ['Steering', 'white-trim', moved(sewn([loop(.25, 0, 7), loop(.15, .03, 7)], { closed: true, core: [0, -1, 0] }), { turn: [-58, 0, 0], at: [0, 1.2, .24] })],
    ...sail('Fin', 'mustard', [[-.9, 1.42], [-1.16, .8]], [[-1.14, 1.86], [-1.52, 1.62], [-1.62, 1.12]], [-1.06, 1.16], .2),
  ];
})();
/** DODGEM: a bumper car like a round fish with one eye open, in its fat rubber ring: 2 wide, 3 long with its tail, its pole up to the net with a spark plate at 3.8. It stops a board. */
export const DODGEM: Prop = z => {
  const spark = BOTH.map(w => drawn([[-1.6, 3.665], [-1.28, 3.785], [-.96, 3.785], [-.66, 3.625]].map(([q, y]): XY => [q, y + w * .015]), .17, [-1.1, w > 0 ? 0 : 9]));
  put(z, 'Dodgem', [...CAR, ['Mast', 'iron', bar([[0, 1.1, -.92], [.02, 2.5, -1], [-.04, 3.7, -1.12]], .06)], ['Plate', 'rust', add(...spark)]]); felt(z, 'Dodgem', 'red', [1.8, 1.15, 2.5]);
};
/** DODGEM_FLIPPED: one that was turned over: it lies on one eye and the back of its seat, three fat wheels in the air, and leans on its own bent pole: 3.4 wide, 2.9 long, 1.9 high. It stops a board. */
export const DODGEM_FLIPPED: Prop = z => {
  const floor = [-180, -135, -90, -60, -36, -12, 12, 36, 60, 90, 135].map((a): V => [power(Math.sin(a * RAD), .8) * .84, .05, power(Math.cos(a * RAD), .8) * 1.15]); // (on the very corners of the ring round it)
  const wheel = turned(0, 0, [[0, -.12], [.29, -.12], [.29, .12], [0, .12]], { sides: 7 });
  const wheels = add(...([[-.5, -.62, 10], [.5, -.62, -6], [.02, .72, 34]] as const).map(([x, q, yaw]) => moved(wheel, { turn: [0, yaw, 90], at: [x, -.02, q] })));
  const lid = [-180, -135, -90, -45, 0, 45, 90, 135].map((a): V => [power(Math.sin(a * RAD), .8) * .57, 1.15 + .27 * Math.max(0, -Math.cos(a * RAD)), power(Math.cos(a * RAD), .8) * .63 - .22]); // (as high as its rim)
  const upset: Part[] = [...CAR.filter(([name]) => !['Seat', 'Steering', 'Inside'].includes(name)), ['Inside', 'dark', flat(lid, [0, .5, -.2])], ['Under', 'rust', flat(floor, [0, 1, 0])], ['Wheels', 'iron', wheels]];
  put(z, 'Upset', [...crushed(upset, { turn: [6, 0, -140], at: [-.1, 1.26, 0] }), ['Wheels', 'iron', bar([[.68, .3, -.8], [1.3, .1, -1.1], [2, .1, -.9], [2.6, .34, -.6]], .07, 4, true)]]);
  felt(z, 'Upset', 'red', [1.8, 1.4, 2.5], { top: .9 });
};

// ---- OTHER RIDES -------------------------------------------------------------------------------------------------

/** DIVING_BELL: the bell in which people were let down into the sea: riveted, a great round window like an eye and one on either side, one of its three legs gone from under it, its cable
 * parted: 3.7 wide, 3.6 deep, 5 high. It stops a board. */
export const DIVING_BELL: Prop = z => {
  const wall: readonly XY[] = [[1.62, .5], [1.47, 2.4], [1.24, 3.2], [.42, 3.88]], face = (y: number): number => 1.5 - .079 * (y - .5);
  const rivet = (turn: number): Surface => {
    const c = Math.cos(turn), s = Math.sin(turn), at = (b: number, h: number, r: number): V => [c * r - s * b, 2.39 + h, s * r + c * b];
    return fan([at(.12, 0, 1.51), at(0, .11, 1.51), at(-.12, 0, 1.51), at(0, -.11, 1.51)], at(0, 0, 1.61), [0, 2.39, 0]);
  };
  const out = (y: number, turn: number): Move => ({ turn: [90, turn, 0], at: [Math.sin(turn * RAD) * face(y), y, Math.cos(turn * RAD) * face(y)] });
  const leg = moved(turned(0, 0, [[.2, -.2], [.26, .36]], { sides: 4 }), { at: [0, 0, 1.35] });
  const port = (r: number, y: number, turn: number, sides: number): Part[] =>
    turnedBy([['Bands', 'rust', turned(0, 0, [[r + .17, -.32], [r + .13, .24], [r, .16]], { sides })], ['Glass', 'glass', flat(loop(r + .04, .17, sides), NONE)]], out(y, turn));
  put(z, 'Diver', [
    ['Bell', 'mustard', turned(0, 0, wall, { sides: 11 })], ['Bands', 'rust', turned(0, 0, [[1.57, 2.26], [1.57, 2.52], [1.38, 2.62]], { sides: 11 })],
    ['Skirt', 'rust-dark', turned(0, 0, [[1.74, .3], [1.78, .62], [1.58, .72]], { sides: 11 })],
    ['Skirt', 'rust-dark', add(...count(7).map(i => rivet((i + .75) / 7 * 2 * Math.PI)), ...[60, 180].map(a => moved(leg, { turn: [0, a, 0] })))], // (its rivets, and the legs that are left)
    ...port(.64, 1.42, 0, 10), ...port(.42, 1.5, 80, 7), ...port(.42, 1.5, -80, 7),
    ['Shine', 'sky', moved(add(flat([[-.44, .19, .12], [-.3, .19, .26], [.16, .19, -.32], [.02, .19, -.46]], NONE), flat([[-.14, .19, .34], [-.06, .19, .42], [.3, .19, -.04], [.22, .19, -.12]], NONE)), out(1.42, 0))],
    ['Bands', 'rust', add(turned(0, 0, [[.5, 3.72], [.46, 4], [0, 4.04]], { sides: 7 }), bar([[-.26, 3.95, 0], [-.22, 4.3, 0], [.22, 4.3, 0], [.26, 3.95, 0]], .09))],
    ['Cable', 'iron', add(bar([[0, 4.18, .02], [.02, 4.66, 0], [.36, 4.9, .05], [.66, 4.7, .1]], .08), bar([[.64, 4.74, .1], [.92, 4.62, .2]], .04, 3), bar([[.64, 4.74, .1], [.84, 4.42, .02]], .04, 3))],
  ], { turn: [5, 0, 8] });
  felt(z, 'Diver', 'mustard', [2.8, 3.9, 2.8], { top: .7 });
};

/** SWAN: a pedal boat for two in the shape of a pelican with a sailor's cap: 1.8 wide, 4.1 long, 2.9 high. It lies on the sand on its flat belly, or floats .35 deep. It stops a board. */
export const SWAN: Prop = z => {
  const ribs: readonly V[] = [[-1.75, .3, 1.06], [-1.3, .7, .97], [-.2, .86, .88], [.8, .66, 1.04], [1.12, .3, 1.2]], cores = ribs.map(([q]): V => [0, .5, q]); // (along, half its width, its rim)
  const side = (w: number): V[][] => ribs.map(([q, x, y]) => [[w * x * .55, .02, q * .9], [w * x * .96, .4, q], [w * x, y, q]]);
  const rim = (w: number): V[][] => ribs.map(([q, x, y]) => [[w * x, y, q], [w * x * .82, y + .05, q * .96], [w * x * .74, .42, q * .92]]);
  const end = (k: number): Surface => flat([...side(1)[k], ...side(-1)[k].reverse()], [0, .7, 0]), shut = (k: number): Surface => flat([...rim(-1)[k].slice(1).reverse(), ...rim(1)[k].slice(1)], [0, .7, k ? 9 : -9]);
  const back = moved(block([1.24, .64, .14], { taper: [.86, 1] }), { turn: [-10, 0, 0], at: [0, .7, -.98] });
  const feathers = ([[.74, .2], [.3, .42], [-.5, .4], [-1.5, .54], [-1.2, .2], [-1.34, 0], [-.96, -.06], [-.9, -.26], [.3, -.14]] as const).map(([q, y]): V => [0, y, q]);
  const wing = add(fan(feathers, [.14, .12, -.1], [-9, 0, 0]), fan(feathers, [-.02, .12, -.1], [9, 0, 0])); // (it stands out from the boat's side at the back, so it has two sides itself)
  put(z, 'Pelican', [
    ...BOTH.flatMap((w): Part[] => [
      ['Pelican', 'white-trim', sewn(side(w), { cores }), 40], ['Pelican', 'white-trim', sewn(rim(w).map(r => r.slice(0, 2)), { core: [0, -9, 0] })],
      ['Inside', 'dark', sewn(rim(w).map(r => r.slice(1)), { cores, inside: true })],
      ['Wings', 'sky', moved(wing, { size: [w, 1, 1], turn: [0, w * 5, 0], at: [w * .87, .6, 0] })], ...eye(w, [w * .24, 2.72, 1.38], .18, 'white-trim', { yaw: 48, aside: 10 }),
    ]),
    ['Pelican', 'white-trim', add(end(4), end(0)), EDGED], ['Inside', 'dark', add(flat([...rim(1).map(r => r[2]), ...rim(-1).map(r => r[2]).reverse()], NONE), shut(0), shut(4))],
    ['Bench', 'red', add(drawn([[-.5, .42], [-.5, .78], [-1, .78]], .62, [-1, .5]), back), EDGED], ...sail('Tail', 'white-trim', [[-1.5, 1], [-1.74, .72]], [[-1.94, 1.5], [-2.2, 1.24], [-2.16, .9]], [-1.62, .86], .4),
    ['Neck', 'white-trim', body([[.78, .82, .4, .3], [1.16, 1.22, .3, .3], [1.12, 1.86, .22, .23], [1.02, 2.4, .31, .32], [1.36, 2.64, .35, .33], [1.66, 2.54, .06, .06]], { sides: 6 })],
    ['Bill', 'mustard', body([[1.42, 2.62, .2, .12], [1.88, 2.38, .2, .09], [2.28, 1.92, .12, .08], [2.3, 1.72, 0, 0]], { sides: 4 })],
    ['Pouch', 'red', body([[1.42, 2.44, .16, .14], [1.64, 2.14, .27, .3], [1.96, 1.98, .2, .22], [2.24, 1.9, .04, .04]], { sides: 5 })],
    ...turnedBy([['Cap', 'navy', turned(0, 0, [[.33, 0], [.35, .16]], { sides: 7 })], ['Cap, top', 'white-trim', turned(0, 0, [[.36, .14], [.47, .24], [0, .36]], { sides: 7 }), EDGED]],
      { turn: [-12, 0, -11], at: [.03, 2.8, 1.17] }),
  ], { size: .9 });
  felt(z, 'Pelican', 'white-trim', [1.4, .9, 2.8], { at: [0, 0, -.2] }); felt(z, 'Pelican', 'white-trim', [.6, 2.6, .8], { at: [0, 0, 1.1] });
};

// ---- WHAT DROVE THEM ---------------------------------------------------------------------------------------------

/** CONTROLS: the desk a ride was run from, crooked on a narrow foot: one great lever thrown right over, a gauge as large as a face that stands at far too much, two fat knobs and the hole of a third:
 * 1.9 wide, 1.4 deep, the desk 1.4 high, the gauge 2.4, the lever 2.7. It stops a board. */
export const CONTROLS: Prop = z => {
  const ring = (w: number, [front, low]: XY, [back, high]: XY): V[] => [[-w, low, front], [w, low, front], [w, high, back], [-w, high, back]], RISE = 30.3; // (its panel rises so steeply)
  const slab = [ring(.93, [.56, .8], [-.4, 1.36]), ring(.93, [.61, .89], [-.35, 1.45])];
  // (on the panel: so far to the left, and so far up it)
  const on = (name: string, paint: string, s: Surface, x: number, up: number): Part => [name, paint, moved(s, { turn: [RISE, 0, 0], at: [x, 1.17 + up * .505, .13 - up * .863] }), EDGED];
  const knob = turned(0, 0, [[.17, 0], [.12, .17], [0, .17]], { sides: 6 }), arc: readonly XY[] = [[.5, -.2], [.48, .14], [.2, .5], [-.16, .58], [-.32, .27]];
  // (a place on the gauge: so far from its middle, so many degrees round it with the clock, so far off its face)
  const at = (r: number, round: number, off: number): V => [Math.sin(round * RAD) * r, off, -Math.cos(round * RAD) * r], face = (points: readonly V[]): Surface => flat(points, NONE);
  put(z, 'Desk', [
    ['Desk', 'green-trim', sewn([ring(.6, [.26, 0], [-.36, 0]), ring(.84, [.46, .92], [-.32, 1.38])], { closed: true }), EDGED],
    ['Panel', 'white-trim', add(sewn(slab, { closed: true }), flat(slab[1], NONE), flat(slab[0], [0, 9, 0])), EDGED],
    on('Knobs', 'red', knob, -.62, -.28), on('Knobs', 'navy', knob, .16, -.28), on('Hole', 'night', face(loop(.13, .02, 6)), -.23, -.28),
    ...turnedBy([
      ['Gauge', 'mustard', turned(0, 0, [[0, -.24], [.52, -.1], [.54, .1], [.44, .12]], { sides: 9 }), EDGED], ['Dial', 'white-trim', face(loop(.45, .1, 9))],
      ['Knobs', 'red', face([at(.2, 30, .125), at(.4, 30, .125), at(.42, 62, .125), at(.4, 94, .125), at(.2, 94, .125)])], ['Hole', 'night', face([at(.06, -30, .15), at(.06, 150, .15), at(.36, 66, .15)])],
    ], { turn: [80, 8, 0], at: [-.36, 1.9, -.3] }),
    ['Knobs', 'mustard', moved(add(drawn(arc, .07, [0, 0]), ...BOTH.map(w => flat(arc.map(([q, y]): V => [w * .07, y, q]), NONE))), { at: [.52, 1.16, .06] }), EDGED],
    ['Lever', 'iron', bar([[.66, 1.2, .02], [.84, 2.36, .62]], .075)], ['Grip', 'door-red', moved(ball(.2, { sides: 7, rings: 3 }), { at: [.85, 2.44, .66] })],
  ], { turn: [0, 0, 3] });
  felt(z, 'Desk', 'green-trim', [1.8, 1.4, .9]);
};

/** A cog wheel lying flat: how many teeth, how far they reach, the root between them, how thick it is. One tooth is broken off. */
function cog(paint: string, teeth: number, reach: number, root: number, high: number, holes: readonly (readonly XY[])[] = []): Part[] {
  const step = 360 / teeth, at = (r: number, a: number): XY => [Math.cos(a * RAD) * r, Math.sin(a * RAD) * r];
  const whole = (a: number): XY[] => [at(root, a - step * .32), at(reach, a - step * .2), at(reach, a + step * .2), at(root, a + step * .32)];
  const stump = (a: number): XY[] => [at(root, a - step * .3), at(root + (reach - root) * .4, a - step * .06), at(root, a + step * .3)];
  const { front, edge } = cutout(count(teeth).flatMap(i => i === 1 ? stump(step) : whole(i * step)), high, holes), up: Move = { turn: [-90, 0, 0], at: [0, high, 0] };
  return [['Cog', paint, moved(front, up)], ['Edge', 'rust', only(moved(edge, up), ([x, , q]) => Math.hypot(x, q) > root * .9)]]; // (nobody sees how deep its holes are: there is a dark plate in them)
}
/** GEAR_SMALL: a cog wheel of 1.7 across that leans on its edge and on its hub, one tooth gone: .7 high at its back, .4 in front. It stops a board. */
export const GEAR_SMALL: Prop = z => {
  put(z, 'Cog', [
    ...cog('mustard', 7, .86, .6, .4), ['Edge', 'rust', turned(0, 0, [[.36, .4], [.3, .54], [0, .54]], { sides: 6 }), EDGED], ['Dark', 'night', add(flat(loop(.14, .56, 4), NONE), flat(loop(.62, .02, 7), [0, 1, 0]))],
  ], { turn: [10, 0, -4], at: [0, .12, 0] });
  felt(z, 'Cog', 'rust', [1.4, .5, 1.3]);
};
/** GEAR_BIG: the main wheel of a drive, 4.6 across and .4 high, lying flat with its painted side up, four holes in it. A pad to hop onto from the north, the south and the west; along its east rim the skaters
 * bolted a yellow bar, bent like the rim, to grind on. (One that one does not see would be a trap: whoever comes down within .7 of a line without grinding it falls.) */
export const GEAR_BIG: Prop = z => {
  const at = (r: number, a: number): XY => [Math.cos(a * RAD) * r, Math.sin(a * RAD) * r], holes = [0, 90, 180, 270].map(b => [at(.92, b - 30), at(1.46, b - 30), at(1.56, b), at(1.46, b + 30), at(.92, b + 30)]);
  const bent = [-60, -36, -12, 12, 36, 60].map((a): Point => { const [x, q] = at(1.9, a); return [x, Math.abs(a) > 50 ? .64 : .74, q]; });
  put(z, 'Gear', [
    ...cog('wheel-green', 11, 2.3, 1.86, .4, holes), ['Edge', 'rust', turned(0, 0, [[.66, .4], [.56, .62], [0, .62]], { sides: 8 }), EDGED], ['Dark', 'night', flat(loop(1.86, .36, 11), NONE)],
    ['Rail', 'rail', add(bar(bent, .075, 4, true), ...[-44, 0, 44].map(a => { const [x, q] = at(1.88, a); return bar([[x, .38, q], [x, .72, q]], .06, 3); }))],
  ]);
  feltBlock(z, 'Gear', 'wheel-green', loop(2, 0, 10).map(([x, , q]) => [x, q]), .4); z.rail(curve(bent.map(([x, y, q]): Point => [x, y + .07, q])), { bare: true, name: 'Big gear rim' });
};

/** SPRING: the last scare of the dark ride: a boxing glove on a great coil that shot out of its box and never went back, a monster's four claws through its leather: 1.6 wide, 2.7 deep, 2.6 high. It stops a board. */
export const SPRING: Prop = z => {
  const coil = count(16).map((i): V => { const t = i / 15, a = (t * 2.7 + .2) * 2 * Math.PI, r = .46 - .1 * t; return [Math.cos(a) * r, .5 + t * .98, Math.sin(a) * r - .1 + .42 * t * t]; });
  const LID: Move = { turn: [-24, 4, 3], at: [0, .42, -.8] }, fist: readonly Hoop[] = [[0, .2, .34, .32], [0, .5, .54, .45], [.06, .86, .62, .54], [.16, 1.2, .5, .44], [.26, 1.4, .02, .02]];
  put(z, 'Punch', [
    ['Box', 'timber-green', add(moved(block([1.5, .5, 1.4], { taper: .92 }), { at: [0, 0, -.1] }), moved(block([1.36, 1.2, .1], { taper: [.9, 1] }), LID)), EDGED],
    ['Dark', 'night', add(flat([[-.56, .52, -.62], [.56, .52, -.62], [.56, .52, .42], [-.56, .52, .42]], NONE), moved(flat([[-.56, .14, .075], [.56, .14, .075], [.5, 1.1, .075], [-.5, 1.1, .075]], NONE), LID))],
    ['Coil', 'chrome', limb(framed(coil, one(.095)), { sides: 3 })],
  ]);
  put(z, 'Punch', [
    ['Cuff', 'white-trim', turned(0, 0, [[0, 0], [.4, .02], [.44, .32], [.3, .34]], { sides: 7 }), EDGED], ['Glove', 'door-red', body(fist, { sides: 8 })],
    ['Thumb', 'door-red', moved(ball([.22, .46, .25], { sides: 6, rings: 3 }), { turn: [-6, 0, -30], at: [.56, .74, .14] })],
    ['Claws', 'bone', add(...[-.42, -.14, .14, .42].map((x, i) => moved(turned(0, 0, [[.12, 0], [0, .5 - .06 * (i % 3)]], { sides: 4 }), { turn: [46, 0, -x * 70], at: [x, 1.12 - x * x * .8, .42 - x * x * .5] })))],
  ], { size: .88, turn: [16, -16, 7], at: [.04, 1.42, .34] });
  felt(z, 'Punch', 'timber-green', [1.3, 2.2, 1.4]);
};

/** TRACK_PILE: a stretch of the coaster's track where it came down: a ladder of ties, broken off in the air on what is left of its white lattice, that sweeps down to the ground over split and burnt timber.
 * One rail is torn loose and curls up; the other, which the skaters painted, is whole: 7.7 wide, 4.1 deep, 3.3 high. One grinds down the yellow rail, 7 m from 1.8 to the ground, to the east; the heap (1.3) and
 * the ties at its foot (.45) stop a board. */
export const TRACK_PILE: Prop = z => {
  const line = space([[-2.6, 1.66, -.5], [-1.5, 1.74, -.4], [0, 1.4, .1], [1.6, .76, .86], [3, .28, 1.36], [4.2, .1, 1.4]], 1.05), P = line.points; // (the yellow rail; the other one ran 1.1 to the north of it)
  const beside = (i: number, off: number, y: number): V => {
    const [ax, , az] = P[Math.max(0, i - 1)], [bx, , bz] = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(bx - ax, bz - az), [x, h, q] = P[i]; return [x + (bz - az) / l * off, h + y, q - (bx - ax) / l * off];
  };
  const curl = space([[-1.9, 2.1, -1.5], [-2.6, 2.5, -1.6], [-2.7, 3, -1.6], [-2.25, 3.24, -1.6], [-1.86, 3, -1.6], [-1.96, 2.7, -1.6]], .42);
  const torn = [...[6, 5, 4].map(i => beside(i, 1.1, 0)), [-.9, 1.8, -1.35], ...curl.points] as Point[];
  const timber = (from: V, to: V, wide: number, high = wide): Surface => only(beam(from, to, wide, high), (_, [, up]) => up > -.96); // (nobody sees from below what lies level)
  // (each tie a little askew; where the other rail has gone one has dropped)
  const ties = [[.2, 0, 0], [-.1, .1, 0], [.15, -.1, -.5], [0, .1, 0], [.1, -.1, 0], [-.1, .1, 0], [.1, 0, 0]].map(([a, b, drop], i) => timber(beside(i, -.45 + a, -.18), beside(i, 1.5 + b, drop - .18), .36, .16));
  put(z, 'Track', [
    ['Ties', 'timber-white', add(...ties), EDGED], ['Torn rail', 'rust', bar(torn, .1, 4, true)], ['Rail', 'rail', tube(line, .1, 4)],
    ['Lattice 0', 'timber-white', add(timber([-2.75, 0, -1.3], [-2.2, 1.52, -1], .32), timber([-.7, 0, -1], [-.3, 1.3, -.7], .32))],
    ['Lattice 1', 'timber-green', timber([-2.6, .3, -.86], [-.3, 1.16, -.46], .2, .26)], ['Lattice 0', 'timber-white', timber([-2.3, 1.36, -.66], [-.55, .12, -.2], .2, .26)],
    ['Burnt', 'char', add(timber([-3.5, .13, 1.1], [.1, .13, .5], .28), timber([-.2, .14, -2.2], [-1.7, 1.3, -1.36], .28))],
  ]);
  z.rail(curve(P.map(([x, y, q]): Point => [x, y + .1, q])), { bare: true, name: 'Broken track' });
  felt(z, 'Track', 'timber', [3.4, 1.3, 2.6], { at: [-1.2, 0, -.4], top: .7 }); felt(z, 'Track', 'timber', [1.9, .45, 1.5], { at: [1.5, 0, .35], yaw: -22 });
};

/** HORN: a loudspeaker of the park, a great flower of tin, striped inside like a sweet, on a swan's neck and a crooked post: 2.1 wide, 2.5 deep, 5.1 high. One slaloms round its post. */
export const HORN: Prop = z => {
  // (six petals: a notch and a broad round tip to each. Further in the two corners of a tip are one)
  const petals = (r: number, y: number, k: number): V[] => count(18).map(i => {
    const tip = i % 3, a = ((i - tip) / 3 + (k ? [0, .27, .73] : [0, .5, .5])[tip]) * 60 * RAD, out = r * (tip ? 1 + k * .4 : 1 - k); return [Math.cos(a) * out, y - (tip ? 0 : k * .5), Math.sin(a) * out];
  });
  const rows = [petals(.17, -1.5, 0), petals(.26, -.95, 0), petals(.5, -.56, 0), petals(1.12, 0, .09)], cores = [-1.5, -.9, -.6, -.2].map((y): V => [0, y, 0]);
  const inner = [rows[2].map(([x, y, q]): V => [x * .84, y + .06, q * .84]), rows[3]];
  put(z, 'Horn', [
    ['Horn', 'green-trim', sewn(rows, { closed: true, cores })], ['Throat', 'night', flat(inner[0].filter((_, i) => i % 3 < 2), [0, -9, 0])],
    ...count(6).map((k): Part => [`Petals ${k % 2}`, k % 2 ? 'mustard' : 'red', sewn(inner.map(r => count(4).map(i => r[(k * 3 + i) % 18])), { inside: true, cores: cores.slice(2) })]),
  ], { size: .96, turn: [100, -16, 0], at: [-.04, 3.98, .7] });
  put(z, 'Horn', [
    ['Neck', 'green-trim', bar([[.34, 4.22, -.6], [.36, 4.1, -1.12], [.16, 3.5, -1.24], [0, 2.9, -.74], [0, 2.66, -.1]], t => .15 + .05 * t)],
    ['Box', 'mustard', moved(block([.56, .64, .54], { taper: .84 }), { turn: [0, 6, 4], at: [.02, 2.26, -.08] }), EDGED],
    ['Post', 'timber-white', add(bar([[-.24, -.1, .06], [.1, 1.5, .02], [-.04, 3.4, -.1]], .17, 4, true), moved(block([1.1, .22, .9], { taper: .8 }), { turn: [0, 20, 0], at: [-.16, 0, .04] })), EDGED],
  ]);
  felt(z, 'Horn', 'timber-white', [.4, 4, .4]);
};

/** PIANO: the organ that played for the carousel, all by itself: a scallop shell over a case of green and white, a keyboard with a gap like a grin, a drum on either side; half its pipes have fallen out, and two of
 * them lie before it: 4.9 wide, 2.6 deep, 3.6 high. It stops a board. */
export const PIANO: Prop = z => {
  // (a pipe on its foot, with a dark mouth over it, of two names in turn; `half`: only its front, where it stands before the board)
  const pipe = (k: number, r: number, high: number, move: Move, half = false): Part[] => turnedBy([
    [`Pipes ${k % 2}`, 'brass', turned(0, 0, [[r * .4, 0], [r, .34], [r, high], ...(half ? [[0, high] as const] : [])], { sides: half ? 3 : 6, to: half ? 180 : 360 })],
    ['Dark', 'night', add(flat([[-r * .6, .5, r * .98], [r * .6, .5, r * .98], [r * .5, .7, r * .98], [-r * .5, .7, r * .98]], [0, .6, 0]), half ? surface() : flat(loop(r, high, 6), NONE))],
  ], move);
  // (a black key, or the gap where a white one was)
  const key = (x: number, wide: number, front: number): Surface => flat([[x - wide / 2, 1.06, .56], [x + wide / 2, 1.06, .56], [x + wide / 2, 1.06, front], [x - wide / 2, 1.06, front]], NONE);
  put(z, 'Calliope', [
    ['Case', 'green-trim', only(block([2.7, 1.2, 1.1], { taper: [.96, 1] }), (_, [, up]) => up < .5), EDGED],
    ['White 0', 'white-trim', add(block([3, .2, 1.3], { taper: .97 }), moved(block([2.9, .16, 1.24]), { at: [0, 1.16, 0] })), EDGED],
    ['Back', 'dark', moved(block([2.5, 1.2, .36]), { at: [0, 1.3, -.38] }), EDGED], ['Grille', 'red', drawn([[.58, .3], [.58, .74]], .9, [0, .7])],
    ['Keys', 'white-trim', moved(only(block([2.4, .2, .64]), (_, [, , q]) => q > -.5), { at: [0, .84, .82] }), EDGED], // (its keyboard, like a row of teeth: one of them is gone)
    ['Dark', 'night', add(...[-1, -.72, -.24, .04, .32, .86].map(x => key(x, .14, .9)), key(.59, .22, 1.14), flat([[.48, .86, 1.16], [.7, .86, 1.16], [.7, 1.04, 1.16], [.48, 1.04, 1.16]], NONE))],
    ...scallop('white-trim', [0, 1.9, -.44], 1.65, 7, 0),
    ...[-1.02, -.7, -.38, -.06].flatMap((x, i) => pipe(i, .16, .84 + i * .24, { at: [x, 1.32, -.2] }, true)),
    ['Dark', 'night', add(...[.3, .62, .94].map(x => moved(flat(loop(.14, 0, 6), [0, -1, 0]), { at: [x, 1.34, -.04] })))], // (four still stand; three left their sockets)
    ...pipe(1, .16, 1.3, { turn: [10, 0, -36], at: [.46, 1.36, .14] }), ...crushed(pipe(0, .17, 1.7, { turn: [-90, 242, 0] }), { at: [-.3, .16, 1] }),
    ...crushed(pipe(1, .17, 1.3, { turn: [-90, 68, 0] }), { at: [-.5, .16, 1.6] }),
    ...BOTH.flatMap((w): Part[] => [
      ...turnedBy([['Drums', 'red', turned(0, 0, [[0, 0], [.52, 0], [.54, .5], [.4, .52]], { sides: 8 })], ['White 0', 'white-trim', flat(loop(.42, .53, 8), NONE)]], { turn: [90, w * 14, 0], at: [w * 1.8, 1, -.22] }),
      ['Stands', 'iron', moved(block([.3, .6, .4], { taper: 1.5 }), { at: [w * 1.8, 0, 0] })],
    ]),
  ]);
  felt(z, 'Calliope', 'green-trim', [4.3, 2.5, 1.5], { at: [0, 0, .1], top: .82 });
};
