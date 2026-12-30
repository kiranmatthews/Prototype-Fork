import { looseBoards, nailedBoards } from '../../parkKit/boards';
import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import { letters } from '../../parkKit/letters';
import { bearing, kicker, pad } from '../../parkKit/parts';
import type { Stand, Zone } from '../../parkKit/plan';
import { painted } from '../../parkKit/shore';
import { ball, beam, block, cutout, disc, flipped, moved, space } from '../../parkKit/shapes';
import { faced, ground, lattice, merge, mitred, section, some, surface, tube, turned, type Rib, type Surface } from '../../parkKit/surfaces';
import { ARMS, CUT, DECK, FIELD, HANDS, HOLES, LIP, OVAL, TRAPS, beach, deckY, wayOut, bed as dug } from './lines';
import { FLAT, SEEN } from './props/props';
import { BENCH } from './props/pier';
import { wreckable } from './props/castle';
import { SWAN } from './props/rides';
import { BARRIER, GUARD_CHAIR, GULL, GULL_CROSS, SPLINTERS, WEEDS } from './props/ruin';
import type { Site } from './site';
import { RAD, dice, plus, underside, type XZ } from './works';

// THE KRAKEN: one pool in the shape of the beast, its belly under the pier, and the deck round it.
//
// What the park built: a tank of plaster, tiled under its lip, for people to splash about in between the arms of a monster that looks up at them out of the corners of its eyes. (It still does: they
// follow whoever rides by.) What the fire took: two arms, and the boards round the others. What the skaters built: a bank of ply wherever one wants to get out of it.

// ---- THE BED ---------------------------------------------------------------------------------------------------------------------------------
/** Where the bed climbs along an arm: it begins `foot` soft at `from`, and at `to` it has given up so much of its depth (1: all of it). Whoever pushes keeps his speed on so gentle a slope, and a bank that is half as high
 * lets him out of the pool; up the whole of it, from 3 metres down, only those got who came at 16 metres a second and more. */
interface Climb { from: XZ; to: XZ; up: number; foot: number; crown: number }
/** THE SHALLOW END: the wheel's arm comes up out of the pool as it does where children learn to swim: one rolls out on to the deck without a wall to get over. */
const SHALLOW: Climb = { from: [-25.4, -10.8], to: [-36, -34.9], up: 1, foot: 6, crown: 3 };
const CLIMBS: readonly Climb[] = [SHALLOW,
  // (Mrs Squid's, the start's, the carousel's. The castle's stays deep: a bridge lies over it)
  { from: [22.6, -1.8], to: [32, -20.2], up: .42, foot: 5, crown: 5 }, { from: [29.9, 39], to: [28.4, 53.4], up: .42, foot: 5, crown: 4 }, { from: [-41.4, 54.6], to: [-26.6, 53.4], up: .42, foot: 5, crown: 4 }];
/** Where a place lies on a climb: metres up it, and to the right of its middle. */
const wading = ({ from: [fx, fz], to: [tx, tz] }: Climb, x: number, z: number): XZ => {
  const l = Math.hypot(tx - fx, tz - fz), [u, v] = [(tx - fx) / l, (tz - fz) / l]; return [(x - fx) * u + (z - fz) * v, (z - fz) * u - (x - fx) * v];
};
/** The pool's bed, those climbs and all. */
const bed = (x: number, z: number): number => {
  let y = dug(x, z);
  for (const c of CLIMBS) {
    const { from, to, up, foot, crown } = c, l = Math.hypot(to[0] - from[0], to[1] - from[1]), [s, off] = wading(c, x, z), m = 1 / (l - (foot + crown) / 2);
    if (s <= 0 || s > l + 8 || Math.abs(off) > (up < 1 ? 7.4 : 12.5)) continue;
    y *= 1 - up * (s < foot ? m * s * s / (2 * foot) : s < l - crown ? m * (s - foot / 2) : 1 - m * Math.max(0, l - s) ** 2 / (2 * crown));
  }
  return y;
};

// ---- THE WALL --------------------------------------------------------------------------------------------------------------------------------
/** A stretch of the pool's wall that lies back into a bank: there one rolls in and out. */
interface Bank {
  /** The place on the lip its middle is nearest to, how wide it is, and over how many metres the wall stands up again beside it. */
  at: XZ; width: number; ease?: number;
  /** How steep it gets, the radius of its foot and of the round-over at its top. (A lip steeper than 36 degrees lets nobody out: he hangs over it and comes down again.) */
  steep?: number; foot?: number; crown?: number;
  /** The way it goes down in its middle (a bearing), and how far ahead of the lip all of it aims: 1e3 is a plane, 12 draws in towards its foot. Left out, it goes down square to the lip everywhere. */
  way?: number; aim?: number;
  /** Where its upper edge lies, if that is not the lip itself: a shelf comes out from the lip to it. */
  edge?: (p: Point) => XZ;
  /** How far to either side of its middle it is ply (all of it, if left out); the rest is the pool's own plaster, laid back. */
  ply?: number;
}
const hand = (h: typeof HANDS[keyof typeof HANDS]): Bank => ({ at: wayOut(h), width: 7, ease: 5.5, foot: 3, crown: 2.4, way: h.out + 180, aim: 13 });
const BANKS: readonly Bank[] = [
  // where the first hill comes in: it goes on at the same slope, and only then bends into the bed
  { at: [0, 61.6], width: 18, ease: 15, steep: 40, foot: 12, crown: 0, way: 0, aim: 60, ply: 6.9, edge: p => [p[0], Math.min(p[2], 58.5)] },
  { at: [-62, 29], width: 12, ease: 7.5, steep: 34, foot: 5, crown: 0, way: 0, aim: 60, ply: 6.2 }, // the finals' roll-in (no steeper: whoever comes back up out of the tank rides on over it)
  { at: [-47.4, 17], width: 6, ease: 5, foot: 4, crown: 2.2, way: 264, aim: 22, ply: 4 },                                                            // out of the Circus to the east
  { at: [-14.4, 38.6], width: 7, ease: 5, foot: 3, crown: 2.4 },                                                                  // from the horses' island into the head, and out of it
  hand(HANDS.carousel), hand(HANDS.squid), hand(HANDS.castle), hand(HANDS.start),
  { at: [-39.6, -34.8], width: 26, ease: 6, steep: 30, foot: 1.6, crown: 1.6, ply: 0 },                                            // the shallow end: what little of a wall is left round it lies back
  { at: [.4, .1], width: 6, ease: 4.5, foot: 3.5 },                                                                         // THE BEAK, between the two longest arms: up on to the last island
  // the saddle: over that island from the one arm to the other. (Its western bank is the wide one: whoever only pushes straight on from the start comes over the beak and goes down here into the long arm)
  { at: [-1.8, -22.4], width: 11.5, ease: 3.6, foot: 2.6, crown: 2 }, { at: [4.5, -21], width: 7.5, ease: 3.6, foot: 2.6, crown: 2 },
];
/** Where the plaster has come off the wall the skaters have let in ply: the place on the lip above, how many of the wall's columns, from which of its rows (0 is its foot) to which. */
const PATCHES: readonly (readonly [at: XZ, columns: number, from: number, to: number])[] =
  [[[-28.4, -10.2], 2, 2, 5], [[-10.4, -26], 3, 1, 4], [[14.4, -21.6], 2, 3, 6], [[33.4, 37.4], 3, 2, 6], [[-51.8, 42], 3, 1, 5], [[14.6, 43.6], 3, 2, 5], [[31, -5.8], 2, 1, 4], [[-36.4, 13], 2, 2, 6],
    [[36, 28.2], 2, 3, 5], [[-10.8, 57.2], 1, 2, 5]];
/** The dolphins' tank held clean water: sea-green, not raspberry. */
const tank = (x: number, z: number): boolean => OVAL(x, z) < 1.2 && x < -46.4;

/** Where the arms of the wheel, of Mrs Squid and of the castle come up out of the pool, over its lip: there is no coping to grind there. */
const ROOTS = [[-43.6, -29.8, 3.4], [26.4, -24.8, 2.4], [52.3, 27.4, 2.6]] as const;
/** THE DIVING BOARD at the tip of the shuffleboard's island: where it begins, where it ends over the pool, how wide it is and how high at its end. (Over the lip it is 1 m up: lower, a slow rider would go through it, on to
 * the lip.) */
const BOARD = { x: 16.9, from: 41.6, to: 27.8, wide: 2.8, high: 1.5 };
/** THE HIGH LINE over the decks: up the Dolphins' Bridge, off a ramp, over the wheel's arm, down on the burnt boards beyond it. */
const BRIDGE = { south: [-42.9, 15.6] as XZ, north: [-37.1, -1.6] as XZ, wide: 6.4, high: 1.55 }, LEAP = { foot: [-33.6, -7.3] as XZ, way: 43, long: 4.6, high: 1.3 };
/** Does a bridge lie over this place, or the diving board? (No coping runs on there: it would go in under it.) */
const underBridge = (x: number, z: number): boolean => {
  const { south: a, north: b, wide } = BRIDGE, l = Math.hypot(b[0] - a[0], b[1] - a[1]), d = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], along = (x - a[0]) * d[0] + (z - a[1]) * d[1];
  return along > -.4 && along < l + .4 && Math.abs((x - a[0]) * d[1] - (z - a[1]) * d[0]) < wide / 2 + 1 || x > 32.4 && x < 44 && z > 15.2 && z < 30.8 ||
    Math.abs(x - BOARD.x) < 2.7 && z > BOARD.to && z < BOARD.from; // (the second is the midway's stair bridge: midway.ts)
};

/** THE WALL under the lip, one body all the way: a true quarter whose upper edge stands upright for as long as its tiles go, laid back at the banks. Gives its foot (on the bed), where it stands upright, and itself. */
export function wall(z: Zone): { foot: Curve; upright: number[]; made: Surface } {
  const FOOT = 6, CROWN = 3, R = FOOT + 1 + CROWN, at = C.distances(LIP), total = at[at.length - 1], n = LIP.points.length, ins = mitred(LIP, 'in'), side = C.turning(LIP) > 0 ? 'right' : 'left';
  const banks = BANKS.map(b => ({ ease: 4, steep: 32.5, foot: 4, crown: 2.6, aim: 1e3, ...b, s: at[C.nearest(LIP, b.at[0], b.at[1])] }));
  const away = (i: number, s: number): number => { const d = Math.abs(at[i] - s); return Math.min(d, total - d); };
  const stations = LIP.points.map((lip, i) => {
    // (two banks that come near each other run together)
    const near = banks.map(b => ({ b, w: C.ramp(away(i, b.s), b.width / 2 + b.ease, b.width / 2) })).filter(q => q.w > 0).sort((p, q) => q.w - p.w), own = near[0]?.b;
    const sum = near.reduce((v, q) => v + q.w, 0), k = 1 - near.reduce((v, q) => v * (1 - q.w), 1), mean = (key: 'steep' | 'foot' | 'crown'): number => near.reduce((v, q) => v + q.b[key] * q.w, 0) / (sum || 1);
    let [dx, dz] = ins[i], top = lip;
    for (const { b, w } of near) {
      if (b.way === undefined) continue;
      const [wx, wz] = bearing(b.way), x = b.at[0] + wx * b.aim - lip[0], q = b.at[1] + wz * b.aim - lip[2], l = Math.hypot(x, q), e = k * w / sum; dx += (x / l - dx) * e; dz += (q / l - dz) * e;
    }
    { const l = Math.hypot(dx, dz); dx /= l; dz /= l; }
    if (own?.edge) { const [x, q] = own.edge(lip); top = [C.lerp(lip[0], x, near[0].w), lip[1], C.lerp(lip[2], q, near[0].w)]; }
    let to = Math.min(top[1], bed(top[0], top[2])), s = section(0, 1, 0, 90), h = 0;
    for (let turn = 0; turn < 3; turn++) {
      h = Math.max(0, top[1] - to); s = section(h, C.lerp(Math.max(.05, h - Math.min(.75, h * .15)), mean('foot'), k), mean('crown') * k, C.lerp(90, mean('steep'), k));
      to = Math.min(top[1], bed(top[0] + dx * s.run, top[2] + dz * s.run));
    }
    return { lip, top, dx, dz, to, s, h, k, own, wide: 1 };
  });
  // (where it lies back its foot wanders with every corner of the lip: it is drawn smooth, and the wall between is as much wider or narrower)
  let feet = stations.map(({ dx, dz, s }): [number, number] => [dx * s.run, dz * s.run]);
  for (let turn = 0; turn < 5; turn++) feet = feet.map(([x, q], i) => {
    const a = feet[(i + n - 1) % n], b = feet[(i + 1) % n], w = C.ramp(Math.max(...[-2, -1, 0, 1, 2].map(o => stations[(i + n + o) % n].k)), 0, .4) / 2;
    return [x + ((a[0] + b[0]) / 2 - x) * w, q + ((a[1] + b[1]) / 2 - q) * w];
  });
  // (never steeper than it is meant to be where one rides out)
  stations.forEach((t, i) => {
    const l = Math.hypot(...feet[i]), wide = l / t.s.run; if (t.s.run < .2 || l < .1) return;
    t.dx = feet[i][0] / l; t.dz = feet[i][1] / l; t.wide = C.lerp(wide, Math.max(1, wide), C.ramp(t.k, .5, .95));
  });
  // Its rows keep to the same heights all along it, so that a bank grows out of the wall beside it without a twist: seven of them up to where the tiles begin (or a bank's round-over), three that only a round-over needs.
  const out = surface(), ply = surface(), square = (b: Bank): number => { const [x, q] = ins[C.nearest(LIP, b.at[0], b.at[1])]; return Math.atan2(-x, q) / RAD + 180; };
  for (let c = 0; c <= n; c++) {
    const { top, dx, dz, to, s, h, k, own, wide } = stations[c % n], [wx, wz] = bearing(own ? own.way ?? square(own) : 0), neck = C.lerp(h - Math.min(.75, h * .15), s.at(s.stops[1]).y, k);
    /** How far up the section a height lies. */
    const reach = (high: number): number => { let a = 0, b = s.length; for (let q = 0; q < 24; q++) { const m = (a + b) / 2; if (s.at(m).y < high) a = m; else b = m; } return b; };
    let from = 0;
    for (let r = 0; r <= R; r++) {
      const l = r > FOOT ? C.lerp(from, s.length, C.lerp(1, (r - FOOT) / (CROWN + 1), k)) : from = r ? reach(neck * (1 - Math.cos(r / FOOT * Math.PI / 2))) : 0;
      const q = s.at(l), last = l > s.length - 1e-6, x = last ? 0 : (s.run - q.x) * wide, p: Point = [top[0] + dx * x, last ? top[1] : to + q.y, top[2] + dz * x];
      for (const o of [out, ply]) { o.positions.push(...p); o.normals.push(dx * Math.sin(q.slope), Math.cos(q.slope), dz * Math.sin(q.slope)); }
      out.uvs.push(at[c], l - s.stops[0]); ply.uvs.push(p[0] * -wz + p[2] * wx, (p[0] * wx + p[2] * wz) * 1.12);
    }
  }
  lattice(out, n + 1, R + 1);
  // (a tile or two left alone between two banks would look lost: there the plaster goes up to the lip)
  const back = stations.map((a, i) => (a.k + stations[(i + 1) % n].k) / 2 > .3), first = back.indexOf(true);
  for (let c = first; c < first + n; c++) {
    let e = c; while (!back[e % n]) e++;
    if ((at[e % n] - at[c % n] + total) % total < 4) for (let k = c; k < e; k++) back[k % n] = true;
    c = e;
  }
  const patched = PATCHES.map(([q, columns, low, high]) => ({ i: C.nearest(LIP, q[0], q[1]), columns, low, high }));
  const parts = new Map<string, number[]>();
  for (let t = 0; t < out.indices.length; t += 3) {
    const tri = out.indices.slice(t, t + 3), i = Math.floor(Math.min(...tri) / (R + 1)), r = Math.min(...tri.map(v => v % (R + 1))), a = stations[i % n], b = stations[(i + 1) % n], own = a.own ?? b.own;
    const body = tank(a.lip[0], a.lip[2]) ? 'basin' : 'pool', fresh = back[i % n] && own && (away(i % n, own.s) + away((i + 1) % n, own.s)) / 2 < (own.ply ?? 99);
    const paint = fresh ? 'ply' : patched.some(p => i >= p.i && i < p.i + p.columns && r >= p.low && r < p.high) ? 'ply, let in' : back[i % n] || r !== FOOT ? `${body}-wall` : body === 'basin' ? 'basin-tile' : 'tile';
    const list = parts.get(paint); if (list) list.push(...tri); else parts.set(paint, tri);
  }
  for (const [paint, list] of parts) z.put('Kraken', paint.split(',')[0], some(paint === 'ply' ? ply : out, list), { vert: true });
  // the shelf, where a bank begins inside the lip
  const off = (i: number): boolean => { const { lip, top } = stations[(i + n) % n]; return Math.hypot(lip[0] - top[0], lip[2] - top[2]) > .03; };
  for (let i = 0; i < n; i++) if (off(i) && !off(i - 1)) {
    let e = i; while (off(e + 1)) e++; const row = Array.from({ length: e - i + 1 }, (_, k) => stations[(i + k) % n]);
    z.put('Kraken shelf', 'ply', ground(C.curve([stations[(i + n - 1) % n].lip, ...row.map(s => s.lip), stations[(e + 1) % n].lip, ...row.map(s => s.top).reverse()], true), [], { spacing: 9 }));
  }
  // its coping, wherever it stands up
  const bare = stations.map(({ k, h, lip: [x, , q] }) => k > .02 || h < 1.3 || underBridge(x, q) || ROOTS.some(([rx, rz, r]) => Math.hypot(x - rx, q - rz) < r)), begin = bare.indexOf(true); let run: Point[] = [];
  const stone = [[-.09, -.01], [-.02, .075], [.085, .045], [.01, -.09]].map(([x, y]): Rib => [x * (side === 'right' ? 1 : -1), y]);
  const end = (): void => { if (run.length > 3) { z.coping(C.curve(run), side, { bare: true }); z.loft('Coping', 'coping', C.curve(run), stone, { closed: false, faces: side, crease: 70, solid: false }); } run = []; };
  for (let c = begin; c <= begin + n; c++) if (bare[c % n]) end(); else run.push(stations[c % n].lip);
  end();
  const foot = stations.map(({ top, dx, dz, to, s, wide }): Point => [top[0] + dx * s.run * wide, to, top[2] + dz * s.run * wide]);
  return { foot: { closed: true, points: foot }, upright: stations.map(s => (1 - s.k) * C.ramp(s.h, .7, 1.3)), made: out };
}

// ---- THE FACE ---------------------------------------------------------------------------------------------------------------------------------
/** An eye: the cap of a ball 8 m in radius that stands 1.2 m out of the bed, with a soft foot all round. One rolls over it. */
const EYES: readonly XZ[] = [[-6.4, 24], [6.4, 24]], EYE = { ball: 8, high: 1.2, cap: 3.6, rim: 5.05, sides: 26 };
const bulge = (r: number): number => {
  const { ball, high, cap, rim } = EYE; if (r <= cap) return high - ball + Math.sqrt(ball * ball - r * r);
  const low = high - ball + Math.sqrt(ball * ball - cap * cap), bend = ((rim - cap) ** 2 + low * low) / (2 * low); return r < rim ? bend - Math.sqrt(bend * bend - (rim - r) ** 2) : 0;
};
/** How high the bed lies there, eyes and all. */
const skin = (x: number, z: number): number => {
  for (const [ex, ez] of EYES) { const r = Math.hypot(x - ex, z - ez); if (r < EYE.rim) return C.lerp(bed(ex, ez), bed(x, z), C.ramp(r, EYE.cap, EYE.rim)) + bulge(r); }
  return bed(x, z);
};
const rimOf = ([x, q]: XZ): Curve => ({ closed: true, points: Array.from({ length: EYE.sides }, (_, i): Point => {
  const a = i / EYE.sides * Math.PI * 2, px = x + Math.cos(a) * EYE.rim, pz = q + Math.sin(a) * EYE.rim; return [px, bed(px, pz), pz];
}) });
/** A flat shape laid on the bed, whatever it does there: its corners follow it, `over` metres above. */
const laidOn = (points: readonly XZ[], over: number, high: (x: number, z: number) => number = skin): Surface => {
  const s = ground({ closed: true, points: points.map(([x, q]): Point => [x, 0, q]) }, [], { spacing: 1e3 });
  for (let i = 0; i < s.positions.length; i += 3) s.positions[i + 1] = high(s.positions[i], s.positions[i + 2]) + over;
  s.normals = s.normals.map((_, i) => i % 3 === 1 ? 1 : 0); return s;
};
const round = (x: number, q: number, rx: number, rz = rx, n = 12, turn = 0): XZ[] => Array.from({ length: n }, (_, i): XZ => {
  const a = i / n * Math.PI * 2 + turn; return [x + Math.cos(a) * rx, q + Math.sin(a) * rz];
});
/** A brush stroke through places on the plan, so wide (to either side) at each of them: [x, z, half its width]. */
const stroke = (points: readonly (readonly [number, number, number])[]): XZ[] => {
  const line: Curve = { closed: false, points: points.map(([x, q]): Point => [x, 0, q]) }, n = mitred(line, 'left');
  return [...points.map(([x, q, w], i): XZ => [x + n[i][0] * w, q + n[i][1] * w]), ...points.map(([x, q, w], i): XZ => [x - n[i][0] * w, q - n[i][1] * w]).reverse()];
};
/** The height of a surface over a place on the plan (its highest, where there are several); `otherwise` where it has none. */
const over = (s: Surface, otherwise: (x: number, z: number) => number) => (x: number, z: number): number => {
  let best = -Infinity; const P = s.positions;
  for (let t = 0; t < s.indices.length; t += 3) {
    const [a, b, c] = [s.indices[t] * 3, s.indices[t + 1] * 3, s.indices[t + 2] * 3], d = (P[b + 2] - P[c + 2]) * (P[a] - P[c]) + (P[c] - P[b]) * (P[a + 2] - P[c + 2]); if (Math.abs(d) < 1e-9) continue;
    const u = ((P[b + 2] - P[c + 2]) * (x - P[c]) + (P[c] - P[b]) * (z - P[c + 2])) / d, v = ((P[c + 2] - P[a + 2]) * (x - P[c]) + (P[a] - P[c]) * (z - P[c + 2])) / d;
    if (u > -1e-6 && v > -1e-6 && u + v < 1 + 1e-6) best = Math.max(best, u * P[a + 1] + v * P[b + 1] + (1 - u - v) * P[c + 1]);
  }
  return best > -Infinity ? best : otherwise(x, z);
};
/** A plate that lies flat about (x, q), so wide and so long. */
const slate = (w: number, l: number, y: number, x = 0, q = 0): Surface => {
  const s = surface(); for (const [i, j] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const [u, v] = [x + i * w / 2, q + j * l / 2]; s.positions.push(u, y, v); s.normals.push(0, 1, 0); s.uvs.push(u, v); }
  s.indices.push(0, 2, 1, 0, 3, 2); return s;
};
/** The same, laid on a surface: the middle of it at a place on the plan, its length along a bearing. */
const plate = ([x, q]: XZ, way: number, w: number, l: number, up: number, on: (x: number, z: number) => number): Surface => {
  const s = slate(w, l, 0), [dx, dz] = bearing(way);
  for (let i = 0; i < 12; i += 3) { const [u, , v] = s.positions.slice(i), px = x - dz * u - dx * v, pz = q + dx * u - dz * v; s.positions.splice(i, 3, px, on(px, pz) + up, pz); }
  return faced(s);
};
/** Letters painted on a surface, whatever its shape: `place` says where a place u metres to the right of their middle and v over their foot lies, `way` where they look. */
function lettered(z: Zone, name: string, paint: string, text: string, high: number, place: (u: number, v: number) => Point, way: Point): void {
  let s = surface(); letters({ put: (_: string, __: string, made: Surface) => { s = made; } } as unknown as Zone, name, text, [0, 0, 0], 180, { high, deep: .01, paint, flush: true });
  const out = surface();
  for (let t = 0; t < s.indices.length; t += 3) {
    const tri = s.indices.slice(t, t + 3), f = out.positions.length / 3; if (tri.some(i => s.normals[i * 3 + 2] < .9)) continue; // (their faces only: what is painted has no edges)
    for (const i of tri) { const p = place(s.positions[i * 3], s.positions[i * 3 + 1]); out.positions.push(...p); out.normals.push(...way); out.uvs.push(p[0], p[2]); }
    out.indices.push(f, f + 1, f + 2);
  }
  z.put(name, paint, faced(out), FLAT);
}
/** The same, flat on the ground: `at` is the middle of their foot, `up` the bearing their tops point to; `squash`: how much shorter they are on the plan than along the slope they lie on. */
const painting = (z: Zone, name: string, paint: string, text: string, at: XZ, up: number, high: number, on: (x: number, z: number) => number, squash = 1): void => {
  const [ux, uz] = bearing(up), place = (u: number, v: number): Point => { const x = at[0] - uz * u + ux * v * squash, q = at[1] + ux * u + uz * v * squash; return [x, on(x, q) + .03, q]; };
  lettered(z, name, paint, text, high, place, [0, 1, 0]);
};

/** ITS FACE: two eyes under heavy lids. */
function face(z: Zone): void {
  for (const [side, [ex, ez]] of [[-1, EYES[0]], [1, EYES[1]]] as const) {
    // the eyeball, and the rim of skin round it
    const { sides, rim } = EYE, rings = [0, 1.3, 2.5, 3.6, 4.1, 4.6, rim];
    for (const [from, to, paint] of [[0, 4, 'white'], [4, 6, 'kraken']] as const) {
      const s = surface();
      for (let r = from; r <= to; r++) for (let i = 0; i <= sides; i++) {
        const a = i / sides * Math.PI * 2, x = ex + Math.cos(a) * rings[r], q = ez + Math.sin(a) * rings[r]; s.positions.push(x, skin(x, q), q); s.normals.push(0, 1, 0); s.uvs.push(x, q);
      }
      for (let r = 0; r < to - from; r++) for (let i = 0; i < sides; i++) { const a = r * (sides + 1) + i, b = a + sides + 1; if (r || from) s.indices.push(a, b, a + 1); s.indices.push(a + 1, b, b + 1); }
      z.put('Kraken', paint, faced(s));
    }
    // Its lid hangs half over it, lower towards the nose: it is not asleep. `u` runs outwards from the nose.
    const edge = (u: number): number => .5 - .27 * u + .25 * (1 - (u / 4.4) ** 2), lid = surface(), U = 12, V = 5, wide = 4.75, thick = (r: number): number => .09 * C.ramp(r, rim - .05, rim - .7);
    for (let i = 0; i <= U; i++) {
      const u = C.lerp(-wide, wide, i / U), back = -Math.sqrt(Math.max(0, rim * rim - u * u)), low = Math.min(edge(u), -back);
      for (let j = 0; j <= V; j++) {
        const w = C.lerp(low, back, (j / V) ** 1.1), x = ex + side * u, q = ez + w, r = Math.hypot(u, w); lid.positions.push(x, skin(x, q) + thick(r), q); lid.normals.push(0, 1, 0); lid.uvs.push(x, q);
      }
    }
    for (let i = 0; i < U; i++) for (let j = 0; j < V; j++) { const a = i * (V + 1) + j, b = a + V + 1; lid.indices.push(a, a + 1, b, a + 1, b + 1, b); }
    z.put('Lids', 'kraken', faced(lid));
    const brim = surface();
    for (let i = 0; i <= U; i++) { const [x, y, q] = lid.positions.slice(i * (V + 1) * 3); brim.positions.push(x, y, q, x, y - .11, q - .02); brim.normals.push(0, .1, 1, 0, .1, 1); brim.uvs.push(x, 0, x, 1); }
    for (let i = 0; i < U; i++) { const a = i * 2; brim.indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    z.put('Lids', 'kraken-dark', faced(brim), FLAT);
    // THE GAZE. Its clockwork still runs: the pupils follow whoever rides by. (No further than the iris stays on the white, whichever way it looks)
    const pivot: Point = [ex, bed(ex, ez) + EYE.high - EYE.ball, ez], south = 1.3, onBall = (x: number, q: number): number => pivot[1] + Math.sqrt(EYE.ball ** 2 - (x - ex) ** 2 - (q - ez) ** 2);
    z.wreck(side < 0 ? 'Left eye' : 'Right eye', { does: 'watches', pivot, looks: [0, 1, 0], turn: [9.5, 2] }, w => {
      const ring = surface(), n = 22;
      for (let i = 0; i <= n; i++) for (const k of [1, .72, .42]) {
        const a = i / n * Math.PI * 2, x = ex + Math.cos(a) * 1.75 * k, q = ez + south + Math.sin(a) * 1.9 * k; ring.positions.push(x, onBall(x, q) + .03, q); ring.normals.push(0, 1, 0); ring.uvs.push(x, q);
      }
      for (let i = 0; i < n; i++) for (const j of [0, 1]) { const a = i * 3 + j; ring.indices.push(a, a + 3, a + 1, a + 1, a + 3, a + 4); }
      w.put('Iris', 'ghost', faced(ring), FLAT); w.put('Pupil', 'night', laidOn(round(ex, ez + south, .86, 1.2, 18), .05, onBall), FLAT);
      w.put('Glint', 'spray-white', laidOn(round(ex - .42, ez + south + .55, .26, .34, 7), .07, onBall), FLAT);
    });
  }
}

/** Somebody's crocodile, to ride on the water, without its air: as flat as a mat, and with the tracks of a board across it. */
function crocodile(z: Zone, [x, q]: XZ, way: number, on: (x: number, z: number) => number): void {
  const [dx, dz] = bearing(way), put = (paint: string, shape: readonly XZ[], over: number): void => z.put('Crocodile', paint, laidOn(shape.map(([a, o]): XZ => [x + dx * a - dz * o, q + dz * a + dx * o]), over, on), FLAT);
  put('weed', [[3.3, .25], [3.2, .55], [2, .62], [1.55, 1.02], [1.05, 1], [.85, .72], [.75, .9], [.95, 1.75], [.45, 1.9], [.05, 1.05],
    [-1.1, 1], [-1.2, 1.8], [-1.75, 1.75], [-1.6, .85], [-2.4, .4], [-3.4, .5], [-4.1, 1.1], [-4, .3], [-3.2, -.3],
    [-2.2, -.5], [-1.7, -.95], [-2.1, -1.7], [-1.6, -1.9], [-1, -1.05], [.1, -1.05], [.2, -1.95], [.75, -1.85], [.8, -.9], [1, -.95], [1.5, -1], [1.95, -.62], [3.1, -.6], [3.3, -.35]], .03);
  put('weed-pale', [[.6, .55], [-1.5, .5], [-2.3, 0], [-1.5, -.5], [.6, -.55]], .05);
  for (const e of [-1, 1]) {
    put('spray-white', round(1.35, e * .62, .3, .27, 7), .05); for (const t of [-1, 1]) put('night', stroke([[1.2, e * .62 - t * .14, .04], [1.5, e * .62 + t * .14, .04]]), .07); // (its eyes: it has had enough)
    put('spray-white', [[3.1, e * .3], [2.85, e * .52], [2.6, e * .3], [2.35, e * .52], [2.1, e * .3], [1.95, e * .16], [3.15, e * .16]], .05);
    put('night', stroke([[-1.6, -2.6 + e * .22, .05], [-.4, -.7 + e * .22, .05], [.3, .9 + e * .22, .05], [.7, 2.6 + e * .22, .05]]), .07);
  }
}

// ---- THE POOL ---------------------------------------------------------------------------------------------------------------------------------
/** Where it has the tattoo; and how far down every arm its lane begins. */
const TATTOO: XZ = [21.6, 25.4], LANE = 10.5;
function pool(z: Zone, site: Site): { foot: Curve; upright: number[] } {
  const { foot, upright, made } = wall(z);
  // (up the shallow end goes a road of ply, its sheets laid as they came: out there is the wheel)
  const long = Math.hypot(SHALLOW.to[0] - SHALLOW.from[0], SHALLOW.to[1] - SHALLOW.from[1]), sheets = [[12, 11, -3.9, .9], [16.8, 15.8, -4.4, .5], [21.6, 20.6, -3.9, .05]] as const, spot = (s: number, off: number): Point => {
    const { from: [fx, fz], to: [tx, tz] } = SHALLOW, u = (tx - fx) / long, v = (tz - fz) / long, x = fx + u * s - v * off, q = fz + v * s + u * off;
    return C.inside(foot, x, q) && C.reach(foot, x, q).distance > .2 ? [x, bed(x, q), q] : spot(s, off + (off < -1.5 ? .1 : -.1));
  };
  const seam = (side: 0 | 1): Point[] => sheets.flatMap((b, i) => {
    const end = sheets[i + 1]?.[side] ?? long - .9, n = Math.ceil((end - b[side]) / 2.6); return Array.from({ length: n + 1 }, (_, k) => spot(C.lerp(b[side], end, k / n), b[2 + side]));
  });
  const paved = (x: number, q: number): boolean => { const [s, off] = wading(SHALLOW, x, q), at = (side: 0 | 1): number => [...sheets].reverse().find(b => s > b[side])?.[2 + side] ?? 0; return off > at(0) && off < at(1); };
  const spacing = (x: number, q: number): number => { const [s, off] = wading(SHALLOW, x, q); return s > -1 && Math.abs(off) < 9 ? 2.3 : 4.6; };
  const floor = ground(foot, EYES.map(rimOf), { spacing, finest: 2.3, relief: bed, lines: [C.curve([...seam(0).reverse(), ...seam(1)])] });
  const lies = over(floor, skin), on = over(made, lies), parts = new Map<string, number[]>();
  for (let t = 0; t < floor.indices.length; t += 3) {
    const tri = floor.indices.slice(t, t + 3), [x, q] = [0, 2].map(axis => tri.reduce((v, i) => v + floor.positions[i * 3 + axis], 0) / 3), paint = tank(x, q) ? 'basin' : paved(x, q) ? 'ply' : 'pool-floor';
    parts.set(paint, [...parts.get(paint) ?? [], ...tri]);
  }
  const along = { ...floor, uvs: Array.from({ length: floor.positions.length / 3 }, (_, i) => { const [s, off] = wading(SHALLOW, floor.positions[i * 3], floor.positions[i * 3 + 2]); return [off, s]; }).flat() };
  for (const [paint, list] of parts) z.put('Kraken', paint, some(paint === 'ply' ? along : floor, list));
  face(z);
  // its smirk, with one gold tooth; and what the skaters made of the ply between its arms
  const drawn = (list: readonly (readonly [number, number, number])[], step: number): [number, number, number][] => {
    const line = C.spline(list.map(([x, q]) => [x, q] as const), { step }), at = C.distances(line), knots = list.map(([x, q]) => C.reach(line, x, q).s);
    return line.points.map(([x, , q], i) => {
      let k = 1; while (k < knots.length - 1 && knots[k] < at[i]) k++; return [x, q, C.lerp(list[k - 1][2], list[k][2], C.clamp((at[i] - knots[k - 1]) / (knots[k] - knots[k - 1] || 1), 0, 1))];
    });
  };
  const lips = [[-7.7, 33.7, .08], [-6.8, 35.5, .27], [-4.9, 37.1, .42], [-2, 38.2, .52], [1.2, 38.3, .52], [4.2, 37.4, .47], [6.6, 35.7, .37], [8.2, 33.6, .25], [8.95, 31.7, .1]] as const;
  z.put('Smirk', 'tile', laidOn(stroke(drawn(lips, 1.15)), .03, lies), FLAT); z.put('Smirk', 'tile', laidOn(stroke([[7.8, 31.3, .05], [8.4, 31.2, .17], [9.1, 31.5, .2], [9.9, 32.5, .04]]), .03, lies), FLAT);
  z.put('Gold tooth', 'door-yellow', laidOn([[3.1, 37.45], [4.85, 36.8], [5.35, 37.7], [5.32, 38.4], [4.95, 38.8], [4.15, 38.98], [3.62, 38.75], [3.3, 38.2]], .05), FLAT);
  z.put('Gold tooth', 'spray-white', laidOn([[3.75, 37.75], [4.15, 37.62], [4.3, 38.2], [4, 38.3]], .07), FLAT);
  // THE CRACKS. When the pier broke in two they ran in from its two broken arms as far as the eyes; the skaters have screwed ply over them where they ride. (Each side of one is torn as it will)
  const torn = (list: readonly (readonly [number, number, number])[], seed: number): XZ[] => {
    const fine = list.flatMap((a, i) => {
      const b = list[i + 1] ?? a, long = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(long / 1.1) || 1, [nx, nz] = long ? [(b[1] - a[1]) / long, (a[0] - b[0]) / long] : [0, 0];
      return Array.from({ length: n }, (_, k) => {
        const o = k ? (dice(seed + i * 7 + k * 3) - .5) * .42 : 0; return [C.lerp(a[0], b[0], k / n) + nx * o, C.lerp(a[1], b[1], k / n) + nz * o, C.lerp(a[2], b[2], k / n)] as const;
      });
    }), side = mitred({ closed: false, points: fine.map(([x, q]): Point => [x, 0, q]) }, 'left');
    const edge = (e: number): XZ[] => fine.map(([x, q, w], i): XZ => { const d = w * e * (.35 + .95 * dice(seed * 3 + i * 5 + e)); return [x + side[i][0] * d, q + side[i][1] * d]; });
    return [...edge(1), ...edge(-1).reverse()];
  };
  for (const [i, crack] of ([
    [[-15.4, -7.6, .19], [-13.2, -5.2, .17], [-13.7, -2.6, .19], [-11, -.4, .14], [-11.6, 2.2, .17], [-9, 4, .14], [-9.4, 7, .15], [-6.6, 8.6, .11], [-6.9, 11.8, .12], [-4.4, 13.4, .09], [-4.6, 16.2, .07], [-2.6, 18, .02]],
    [[-9.4, 7, .11], [-11.4, 9.4, .08], [-11, 11.6, .06], [-12.4, 13.8, .02]], [[-6.6, 8.6, .09], [-3.8, 8.9, .06], [-2, 10.8, .02]], [[-13.2, -5.2, .12], [-15.6, -3.9, .07], [-16.4, -2, .02]],
    [[17.8, -3, .17], [15.4, -1.2, .14], [15.9, 1.4, .16], [12.8, 3.4, .12], [13.3, 6.2, .12], [10.6, 8, .07], [10.9, 10.4, .02]], [[12.8, 3.4, .09], [10.4, 2.6, .05], [9.2, 3.6, .02]],
  ] as const).entries()) z.put('Cracks', 'night', laidOn(torn(crack, i * 31 + 5), .035, lies), FLAT);
  const screwed = (x: number, q: number, way: number, w: number, l: number, up: number): void => {
    const [dx, dz] = bearing(way), corner = (i: number, k: number): XZ => { const u = i * (w / 2 - .13), v = k * (l / 2 - .13); return [x - dz * u - dx * v, q + dx * u - dz * v]; };
    z.put('Plate', 'ply', plate([x, q], way, w, l, up, lies), FLAT); z.put('Plate screws', 'rust', [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, k]) => plate(corner(i, k), way, .1, .1, up + .02, lies)), FLAT);
  };
  for (const [x, q, way] of [[-11.3, .9, 24], [-9.2, 5.6, 171], [-6.75, 10.2, 12], [13, 5, 160], [15.7, .2, 200]] as const) screwed(x, q, way, 1.3, 2.5, .06);
  // (and where the longest of them comes to its eye, a plaster)
  screwed(-4.4, 15.6, 52, .95, 3.5, .06); screwed(-4.4, 15.6, 318, .95, 3.5, .09);
  painting(z, 'No diving', 'spray-red', 'NO DIVING', [0, 57.3], 0, 1.65, on, .77); painting(z, 'Jump', 'spray-black', 'JUMP', [1.7, 4.6], 0, 1.25, on, .84);
  // (its arrow: this way to the Bite)
  const shaft = [[-.7, 5, .13], [-1.3, 4.95, .15], [-1.9, 4.8, .15], [-2.5, 4.5, .15], [-3, 4.15, .14], [-3.5, 3.7, .14], [-3.9, 3.2, .13], [-4.2, 2.6, .12]] as const;
  const barbs = [[-5, 3.4, .1], [-4.75, 2.9, .13], [-4.5, 2.4, .14], [-4.35, 1.95, .15], [-3.9, 2.15, .13], [-3.35, 2.45, .1]] as const;
  z.put('Jump', 'spray-black', [shaft, barbs].map(q => laidOn(stroke(q), .06, on)), FLAT);
  // THE PLUG. Somebody pulled it, one night, and the pedal boat went down with the water. What is left of it stands round the hole
  z.put('Puddle', 'water', laidOn(round(8.3, 43.4, 2.7, 2.3, 13).map(([x, q], i): XZ => [x + Math.sin(i * 2.3) * .35, q + Math.cos(i * 1.7) * .4]), .04), FLAT);
  z.put('Drain', 'night', laidOn(round(7.5, 42.6, .74, .74, 12), .06), FLAT);
  z.put('Drain', 'rust', [-.36, 0, .36].map(o => laidOn(stroke([[7.5 + o, 41.95 + Math.abs(o) * .5, .07], [7.5 + o, 43.25 - Math.abs(o) * .5, .07]]), .08)), FLAT);
  // (where the last of it stood for years the bed is dark to this day)
  const pond = C.spline([[9.2, 39.4], [9.7, 43], [9.6, 46.6], [7.4, 49.6], [3.6, 50.3], [-.6, 49.3], [-3.4, 47], [-3.2, 44.3], [-.4, 42.3], [2.6, 41.4], [5.6, 40]], { closed: true, step: 1.35 });
  z.put('Tide mark', 'pool-deep', laidOn(pond.points.map(([x, , q]): XZ => [x, q]), .02), FLAT);
  for (const [x, q, r] of [[-47.2, 41.6, 1.5], [30.6, 50.4, 1.2], [-9.4, -10.4, 1.1]] as const) {
    z.put('Puddle', 'water', laidOn(round(x, q, r, r * .72, 11, 1).map(([a, c], i): XZ => [a + Math.sin(i * 2.9 + x) * r * .16, c + Math.cos(i * 1.9 + q) * r * .16]), .06, lies), FLAT);
  }
  z.turned('Plug', 'dark', [9.7, 42.2], [[1.02, -.02], [.94, .19], [.3, .22], [0, .22]], { y: bed(9.7, 42.2), sides: 14 });
  // (its chain goes up the wall and over the lip to a post: he who pulled it stood on dry land)
  const chain = [[9.7, .25], [10.4, .12], [11.3, .1], [12.6, .1], [13.4, .1], [14.1, .1], [14.45, .1], [14.62, .16], [15.1, .3], [15.36, .56]];
  z.tube('Plug chain', 'brass', C.curve(chain.map(([x, h]): Point => { const q = 42.2 + (x - 9.7) * .1; return [x, h + (x < 14.6 ? on(x, q) : 0), q]; })), .06, { sides: 4, ...SEEN });
  z.turned('Plug post', 'timber', [15.42, 42.76], [[.13, 0], [.12, .75], [0, .8]], { sides: 6, ...SEEN });
  // (the pelican lies where whoever leans a little to the right comes down the hill at thirty metres a second: so it comes apart)
  z.wreck('The pelican', { does: 'smashes', speed: 7, back: 16 }, w => w.repeat([[9.1, bed(9.1, 46.6) - .06, 46.6, 214]], wreckable(SWAN), [0, 0, 0, 180]));
  site.props.stand(GULL, [9.4, bed(9.4, 42.4) + .22, 42.4, 250]);
  // its suckers, two rows down every arm, flat rounds that one only sees: they are what makes it a kraken from the air. It is a swimming bath all the same: it has eight lanes, one to an arm, and the first sucker
  // of each is a large one with the lane's number on it
  const level: Stand[] = [], fine = (v: number, k = 100): number => Math.round(v * k) / k, cup = (r: number, x: number, q: number): void => {
    const h = lies(x, q); if (round(x, q, r, r, 12).every(([a, b]) => Math.abs(lies(a, b) - h) < .006)) { level.push([fine(x), fine(h, 1000), fine(q), 180, fine(r)]); return; }
    z.put('Suckers', 'sucker', laidOn(round(x, q, r, r, 12), .045, lies), FLAT); z.put('Suckers', 'sucker-ring', laidOn(round(x, q, r * .42, r * .42, 7), .07, lies), FLAT);
  };
  const marks = [['9 FT', [-24.2, -12.4], 322], ['6 FT', [-29.4, -19.2], 330]] as const;
  for (const [i, [name, arm]] of Object.entries(ARMS).entries()) {
    const line = C.spline(arm, { step: .5 }), n = C.sideways(line, 'left'), at = C.distances(line), end = at[at.length - 1], along = (d: number): number => { let k = 0; while (at[k] < d) k++; return k; };
    const lane = along(LANE), [x0, , z0] = line.points[lane], [a, , c] = line.points[lane + 4], up = Math.atan2(a - x0, z0 - c) / RAD, [ux, uz] = bearing(up), high = 2.15;
    z.put('Suckers', 'sucker', laidOn(round(x0, z0, 1.95, 1.95, 18), .045, lies), FLAT); painting(z, 'Lanes', 'kraken-dark', String(i + 1), [x0 - ux * high / 2, z0 - uz * high / 2], up, high, (x, q) => lies(x, q) + .045);
    for (let d = LANE + 3.5; d < end - 1.5; d += 3.1) {
      // (none in the dolphins' tank, none past where an arm broke off, none on its tattoo, and none where the shallow end says how deep it is)
      const k = along(d), p = line.points[k], r = C.lerp(1.15, .72, d / end), past = name === 'circus' && p[0] < -44 || name === 'long' && p[2] < CUT.long + 1 || name === 'burst' && p[2] < CUT.burst + 1;
      if (past || Math.hypot(p[0] - TATTOO[0], p[2] - TATTOO[1]) < 3.6 || marks.some(([, [x, q]]) => Math.hypot(p[0] - x, p[2] - q) < 2.2)) continue;
      for (const e of [-r, r]) { const x = p[0] + n[k][0] * e * 1.22, q = p[2] + n[k][1] * e * 1.22; if (C.inside(foot, x, q) && !paved(x, q)) cup(r, x, q); }
    }
  }
  z.repeat(level, w => { w.put('Suckers', 'sucker', laidOn(round(0, 0, 1, 1, 12), .045, () => 0), FLAT); w.put('Suckers', 'sucker-ring', laidOn(round(0, 0, .42, .42, 9), .072, () => 0), FLAT); }, [0, 0, 0, 180]);
  for (const [text, [x, q], way] of marks) {
    const [ux, uz] = bearing(way); z.put('Depth marks', 'door-white', plate([x, q], way, 3.9, 2, .045, lies), FLAT);
    painting(z, 'Depth marks', 'kraken-dark', text, [x - ux * .68, q - uz * .68], way, 1.36, (a, c) => lies(a, c) + .045);
  }
  // A LANE ROPE lies where it was let go, all its floats on it; and so does somebody's crocodile, since the first of them rode over it
  const rope = C.spline([[-7.9, 44.4], [-7.7, 46.6], [-5.8, 48.5], [-3.1, 48.1], [-1.9, 45.4], [-3, 42.8], [-1.3, 41], [1.6, 41.3], [3.2, 43.2], [5.2, 43.4]], { step: .25 }), knots = C.distances(rope), floats: Stand[] = [];
  for (let d = .5; d < knots[knots.length - 1] - .4; d += .98) {
    const a = C.pointAt(rope, d - .4, knots), b = C.pointAt(rope, d + .4, knots), x = (a[0] + b[0]) / 2, q = (a[2] + b[2]) / 2;
    floats.push([fine(x), fine(bed(x, q) + .045), fine(q), Math.round(Math.atan2(b[0] - a[0], a[2] - b[2]) / RAD) + 180]);
  }
  for (const odd of [0, 1]) z.repeat(floats.filter((_, i) => i % 2 === odd), w => {
    const f = surface(), corners = [[-.24, 0, .44], [-.24, 0, -.44], [0, .24, .36], [0, .24, -.36], [.24, 0, .44], [.24, 0, -.44]] as const;
    for (const [x, y, q] of corners) { f.positions.push(x, y, q); f.normals.push(x, .3, 0); f.uvs.push(x, q); }
    f.indices.push(0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5); w.put(`Lane rope ${odd}`, odd ? 'red' : 'door-white', faced(f), SEEN);
  }, [0, 0, 0, 180]);
  crocodile(z, [5.9, 14.4], 292, lies);
  // It has been a sailor: a tattoo on the arm that has hold of the start
  const [tx, tz] = TATTOO, heart = (size: number): XZ[] => Array.from({ length: 24 }, (_, i): XZ => {
    const a = i / 24 * Math.PI * 2, up = 13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a);
    return [tx + size * 2.2 * Math.sin(a) ** 3, tz - .15 * (size * (up + 2.5) - 2.5)];
  });
  const banner = (wide: number): XZ[] => stroke([[-3, .5], [-2.1, .1], [-1, -.12], [0, -.2], [1, -.12], [2.1, .1], [3, .5]].map(([x, q]) => [tx + x * (wide > .6 ? 1.04 : 1), tz + q, wide] as const));
  z.put('Tattoo', 'navy', laidOn(heart(1.1), .03, lies), FLAT); z.put('Tattoo', 'door-red', laidOn(heart(.97), .05, lies), FLAT); z.put('Tattoo', 'navy', laidOn(banner(.66), .07, lies), FLAT);
  z.put('Tattoo', 'white', laidOn(banner(.55), .09, lies), FLAT); painting(z, 'Tattoo', 'navy', 'MOM', [tx, tz + .22], 0, .82, (x, q) => lies(x, q) + .08);
  return { foot, upright };
}

/** A beam without the side it lies against something with: nobody sees that one. */
const backed = (b: Surface, [x, y, z]: Point): Surface => some(b, b.indices.filter((_, i) => { const n = b.indices[i - i % 3] * 3; return b.normals[n] * x + b.normals[n + 1] * y + b.normals[n + 2] * z < .5; }));
/** Out there is only water under the pier, and nobody looks up at it. */
const overSea = (x: number, z: number): boolean => z < -17 && (x < 5 || x > 34);

// ---- THE BELLY --------------------------------------------------------------------------------------------------------------------------------
/** Seen from under the pier it is no monster at all, but the work of shipwrights: a hull of planks on ribs, painted red against the worm. Where one could no longer stand under it, it lies in the sand. */
function belly(z: Zone, foot: Curve): void {
  const n = LIP.points.length, rim = C.offset(LIP, (_, p) => Math.min(.5, Math.max(.05, C.reach(DECK, p[0], p[2]).distance - .16)), 'out').points, room = 3.2;
  const low = (x: number, q: number): number => { const y = Math.min(bed(x, q) - .7, deckY(x, q) - 1.25), sand = beach(x, q); return C.lerp(y, sand - .4, C.ramp(y - sand, room, room - .5)); };
  const rows: Point[][] = [];
  for (let c = 0; c < n; c += 2) {
    const a = rim[c], f = foot.points[c], b = Math.min(low(f[0], f[2]), a[1] - 1.25), t = Math.min(a[1] - .6, -.6), at = (u: number, y: number): Point => [C.lerp(a[0], f[0], u), y, C.lerp(a[2], f[2], u)];
    rows.push([at(0, t), at(.02, C.lerp(t, b, .45)), at(.22, C.lerp(t, b, .8)), at(.62, b + .12), at(1, b)]);
  }
  const hull = surface(), m = rows.length, R = rows[0].length, out = C.sideways(LIP, 'out');
  for (let c = 0; c <= m; c++) rows[c % m].forEach((p, r) => {
    const [ox, oz] = out[c % m * 2], up = [.1, .1, .5, .9, 1][r]; hull.positions.push(...p); hull.normals.push(ox * (1 - up), -up, oz * (1 - up)); hull.uvs.push(p[0], p[2]);
  });
  lattice(hull, m + 1, R);
  z.put('Belly', 'deck-red', hull, { rock: true }); z.put('Belly', 'deck-red', flipped(ground({ closed: true, points: rows.map(r => r[R - 1]) }, [], { spacing: 6.5, relief: low })), { rock: true });
  // its frames: one for the arms and one for the head, wherever the wall over them stands upright, each as far across as the middle of the arm
  for (const deep of [3, 4.8]) {
    const run = deep * .85, b = -deep - .7, at = C.distances(LIP), places: Stand[] = []; let last = -99;
    const down = (t: number): number => C.lerp(-.6, b, t), under = (t: number): number => C.lerp(.5, -run, t), reach = -run - (deep > 4 ? 3.4 : 1.95);
    const line: Point[] = [[0, -.6, .62], [0, down(.45), .56], [0, down(.8) - .06, under(.22) + .08], [0, b, under(.62)], [0, b - .1, -run], [0, b - .1, reach]];
    for (let i = 0; i < n; i++) {
      const [x, y, q] = LIP.points[i], [fx, fy, fz] = foot.points[i], [ox, oz] = out[i];
      if (at[i] - last < 6.9 || overSea(x, q) || Math.abs(y - fy - deep) > .12 || Math.abs(Math.hypot(fx - x, fz - q) - run) > .25 || Math.abs(y) > .02 || low(fx, fz) < bed(fx, fz) - .8) continue;
      last = at[i]; places.push([Math.round(x * 100) / 100, 0, Math.round(q * 100) / 100, Math.round(Math.atan2(ox, -oz) / RAD * 10) / 10]);
    }
    z.repeat(places, w => {
      const wood = surface(); for (let k = 0; k + 1 < line.length; k++) merge(wood, backed(beam(line[k], line[k + 1], .3, .3, false), k < 2 ? [0, 0, -1] : k < 4 ? [0, .7, -.7] : [0, 1, 0]));
      w.put(`Frame ${deep}`, 'timber-dark', wood, SEEN);
    }, [0, 0, 0, 180]);
  }
  // (what the shipwrights wrote on it, for whoever would put it in)
  const south = rows.filter(r => r[0][2] > 57 && Math.abs(r[0][0]) < 13).sort((p, q) => p[0][0] - q[0][0]);
  const down = (r: readonly Point[], y: number): Point => {
    let k = 1; while (k < r.length - 1 && r[k][1] > y) k++;
    const p = r[k - 1], q = r[k], t = (y - p[1]) / (q[1] - p[1]); return [C.lerp(p[0], q[0], t), y, C.lerp(p[2], q[2], t)];
  };
  const side = (u: number, y: number): Point => {
    let k = 1; while (k < south.length - 1 && down(south[k], y)[0] < u) k++;
    const p = down(south[k - 1], y), q = down(south[k], y); return [u, y, C.lerp(p[2], q[2], (u - p[0]) / (q[0] - p[0]))];
  };
  lettered(z, 'This side down', 'spray-white', 'THIS SIDE DOWN', .92, (u, v) => { const p = side(u, -2.45 + v); return [p[0], p[1], p[2] + .035]; }, [0, 0, 1]);
}

// ---- THE DECK ---------------------------------------------------------------------------------------------------------------------------------
/** A place `along` metres from a place on the plan in a direction, and `off` metres to the right of that. */
const from = ([x, q]: XZ, [dx, dz]: XZ, along: number, off = 0): XZ => [x + dx * along - dz * off, q + dz * along + dx * off];
/** Two more holes, that somebody has laid boards over: in the yard between the burst arm and that of Mrs Squid (over the landing stage), and across the last island (over the boat ramp beside it). */
const GIVES: readonly Curve[] = ([
  [[17.5, -27.4], [20.2, -27.7], [23.4, -27.2], [23.7, -23.8], [23.2, -20.6], [20.4, -20.3], [17.4, -20.8], [17.1, -24.2]], [[2.4, -27.7], [5.2, -27.5], [6.2, -30.4], [7.3, -33], [5.8, -33.4], [4, -33.2], [3.1, -30.4]],
] as const).map(list => ({ closed: true, points: list.map(([x, q]): Point => [x, deckY(x, q), q]) }));
function deck(z: Zone, site: Site, upright: readonly number[]): void {
  // a border of pale stone round the pool, as broad as a hand's breadth is to a kraken
  const stone = C.offset(LIP, (_, p, i) => Math.min(.62 * upright[i], Math.max(0, C.reach(DECK, p[0], p[2]).distance - .3)), 'out'), rim = surface(), n = LIP.points.length;
  for (let c = 0; c <= n; c++) for (const p of [LIP.points[c % n], stone.points[c % n]]) { rim.positions.push(...p); rim.normals.push(0, 1, 0); rim.uvs.push(p[0], p[2]); }
  lattice(rim, n + 1, 2); z.put('Stones', 'kraken-pale', rim);
  const holes = [...HOLES, ...TRAPS, ...GIVES], sloping = (x: number, q: number): boolean => x < -38 && q < -5 && q > -38 || q < -40 || Math.hypot(x - 14.6, q + 40) < 13;
  painted(z, 'Deck', DECK, [stone, ...holes], { spacing: (x, q) => sloping(x, q) ? 3 : 7.5, finest: 3, relief: deckY }, () => 'deck');
  z.face('Deck edge', 'timber-dark', DECK, (_, p) => p[1] - 1.1, 'out'); for (const h of holes) z.face('Deck edge', 'timber-dark', h, (_, p) => p[1] - 1.1, 'in');
  underside(z, 'Deck under', 'deck-wet', DECK, [LIP, ...holes], 1.1, { spacing: (x, q) => sloping(x, q) ? 3 : 9, finest: 3, relief: deckY });
  // the joists it lies on, from below; and where it broke off, its boards and joists stick out over nothing
  const clear = (x: number, q: number): boolean => C.inside(DECK, x, q) && FIELD(x, q) > .55 && !holes.some(h => C.inside(h, x, q)) && Math.abs(deckY(x, q)) < .03, joists: Stand[] = [], beamed: Stand[] = [];
  for (let q = 60.6; q > -47; q -= 3.7) for (let x = -79.5, begin = NaN; x < 60; x += .5) {
    const free = clear(x, q), end = x - .5, long = end - begin; if (free && Number.isNaN(begin)) begin = x; if (free || Number.isNaN(begin)) continue;
    if (long > 2.4 && !overSea((begin + end) / 2, q)) {
      const z0 = Math.round(q * 10) / 10, eights = Math.floor(long / 8), rest = begin + eights * 8, left = end - rest; for (let k = 0; k < eights; k++) beamed.push([begin + 4 + k * 8, -1.1, z0]);
      if (left > .6) for (let k = 0; k < Math.ceil(left / 4); k++) joists.push([Math.max(rest + Math.min(2, left / 2), Math.min(end - 2, rest + 2 + k * 4)), -1.1, z0]);
    }
    begin = NaN;
  }
  for (const [list, half] of [[joists, 2], [beamed, 4]] as const) z.repeat(list, w => w.put('Joists', 'timber-dark', backed(beam([-half, -.14, 0], [half, -.14, 0], .3, .3, false), [0, 1, 0]), SEEN), [0, 0, 0, 180]);
  const broke = (a: XZ, b: XZ, step = 4.1): Stand[] => {
    const k = Math.floor(Math.hypot(b[0] - a[0], b[1] - a[1]) / step), way = Math.round(Math.atan2(b[0] - a[0], -(b[1] - a[1])) / RAD) + 270, dm = (v: number): number => Math.round(v * 10) / 10;
    return Array.from({ length: k }, (_, i): Stand => { const t = (i + .5) / k, x = C.lerp(a[0], b[0], t), q = C.lerp(a[1], b[1], t); return [dm(x), Math.round((deckY(x, q + .8) - .07) * 100) / 100, dm(q), way]; });
  };
  site.props.stand(SPLINTERS, ...broke([-9, -52], [-56, -50], 4.8), ...broke([-58, -44], [-79, -40.4], 4.8), ...broke([56, -47.2], [24, -51]), ...broke([22.4, -44.1], [6, -44.6]), ...broke([4.4, -57.5], [-4.4, -57.5]));
}

/** What gives way: boards laid crooked over a hole. */
function loose(z: Zone, site: Site): void {
  const lay = (of: string, line: readonly Point[], wide: number, hold: number, seed: number, more: Parameters<typeof looseBoards>[4] = {}): void => z.wreck(of, { does: 'gives', hold, back: 18 }, w => looseBoards(w, of, C.curve(line), wide, { beams: .7, seed, ...more }));
  // Each holds for as long as twelve or thirteen metres a second take to get over it. In the street, before the bridge over the sag; in the yard; and across the last island
  lay('Boards over the street', [[41.7, .02, 6.5], [41.6, .02, .3]], 6.6, .5, 11);
  lay('Boards in the yard', [[20.4, .02, -19.8], [20.4, .02, -28.2]], 7.2, .64, 23, { crooked: 1.3 }); site.props.stand(BARRIER, [22.6, 0, -18.8, 350], [23, .02, -29.6, 171]);
  lay('The last planks', [[3.55, .02, -27], [4.05, .02, -29], [4.85, .02, -31.4], [5.75, .02, -34]], 4.3, .5, 5, { crooked: 1.15 });
}

/** THE DOLPHINS' BRIDGE over the arm that goes to the Circus: a hump of boards between two dolphins of plaster that leap over it, one on either side. One grinds along their backs. */
function bridge(z: Zone): void {
  const { south, north, wide, high } = BRIDGE, long = Math.hypot(north[0] - south[0], north[1] - south[1]), d: XZ = [(north[0] - south[0]) / long, (north[1] - south[1]) / long];
  const hump = (t: number): number => .02 + high * Math.sin(Math.PI * C.clamp(t, 0, 1)) ** 2, at = (t: number, off: number, y: number): Point => { const [x, q] = from(south, d, t * long, off); return [x, y, q]; };
  const line = C.curve(Array.from({ length: 15 }, (_, i) => at(i / 14, 0, hump(i / 14)))), thickness = (t: number): number => .1 + .5 * Math.sin(Math.PI * t) ** .6;
  z.loft('Dolphins bridge', ['deck-pale-uv', 'timber-white', 'timber-dark', 'timber-white'], line, t => [[-wide / 2, 0], [wide / 2, 0], [wide / 2, -thickness(t)], [-wide / 2, -thickness(t)]], { crease: 30 });
  // each dolphin: its back an arc over the edge of the bridge, its belly under it, its flukes up at one end and its bottle nose on the boards at the other
  for (const [e, name] of [[1, 'East dolphin'], [-1, 'West dolphin']] as const) {
    const sin = (t: number, a: number, b: number): number => Math.sin(Math.PI * C.clamp((t - a) / (b - a), 0, 1)), snout = (t: number): number => C.ramp(t, .885, .915);
    const back = (t: number): number => hump(t) + C.lerp(.12 + .98 * sin(t, -.02, 1.12) ** .6, .34, snout(t)), under = (t: number): number => hump(t) - C.lerp(.05 + 1.65 * sin(t, .02, 1.04) ** .85, -.04, snout(t));
    const thick = (t: number): number => C.lerp(.16 + .56 * sin(t, -.05, 1.08) ** .8, .24, snout(t));
    const off = e * (wide / 2 + .02), spine = C.curve([...Array.from({ length: 23 }, (_, i) => i / 22 * .88), .9, .915, .96, 1.005].map(t => at(t, off, 0)));
    z.loft(name, ['plaster-green', 'plaster-green', 'plaster-green', 'white', 'white', 'plaster-green'], spine, (_, p) => {
      const t = ((p[0] - south[0]) * d[0] + (p[2] - south[1]) * d[1]) / long, top = back(t), low = Math.min(top - .06, under(t)), w = thick(t), mid = C.lerp(low, top, .46);
      return [[-.16, top - .05], [.05, top], [w * .82, C.lerp(mid, top, .7)], [w, mid], [w * .6, C.lerp(low, mid, .3)], [-.1, low]].map(([x, y]): Rib => [x * e, y]);
    }, { crease: 50, capPaint: 'plaster-green' });
    const grind = C.curve(Array.from({ length: 19 }, (_, i) => { const t = .15 + i / 18 * .72; return at(t, off + e * .02, back(t) + .015); }));
    z.rail(grind, { bare: true, name: `${name}, back` }); z.loft(`${name}, stripe`, 'rail', C.raise(grind, .012), [[.07, 0], [-.07, 0]], { closed: false, ...FLAT });
    // its eye and its smile; its flukes and its flipper; and the fin on its back, which one of them has lost
    const out = (t: number, y: number, w: number): Point => at(t, off + e * w, y), eye = out(.84, C.lerp(under(.84), back(.84), .6), thick(.84) * .97), look: Point = [-d[1] * e, .2, d[0] * e];
    z.put(`${name}, eye`, 'white', disc(eye, look, .24, .05, 9), SEEN); z.put(`${name}, eye`, 'night', disc(plus(eye, look, .05), look, .13, .03, 7), SEEN);
    const smile = [[.99, .42], [.93, .4], [.895, .38], [.87, .46], [.86, .56]].map(([t, h]) => out(t, C.lerp(under(t), back(t), h), thick(t) * .95 + .02));
    z.tube(`${name}, smile`, 'night', C.curve(smile), .04, { sides: 4, ...SEEN });
    // (each of these is cut out of a board and set against its side: `t` along it, `w` out from its spine)
    const fitted = (part: string, t: number, w: number, shape: readonly XZ[]): void => {
      const { front, edge, back: rear } = cutout(shape, .16), set = ({ positions: P, normals: N, uvs, indices }: Surface): Surface => {
        const f = surface(); f.uvs = [...uvs]; f.indices = [...indices];
        for (let i = 0; i < P.length; i += 3) {
          f.positions.push(...at(t + P[i] / long, off + e * (w - P[i + 2]), hump(t) + P[i + 1])); f.normals.push(d[0] * N[i] + d[1] * e * N[i + 2], N[i + 1], d[1] * N[i] - d[0] * e * N[i + 2]);
        }
        return faced(f);
      };
      z.put(`${name}, ${part}`, 'plaster-green', [set(front), set(edge), set(rear)], SEEN);
    };
    fitted('flukes', 0, .06, [[.5, .05], [-.1, .2], [-.95, 1.5], [-.5, 1.62], [.05, 1.05], [.5, 1.3], [1.05, 1.95], [1.3, 1.75], [.95, .8], [1.3, .3]]);
    fitted('flipper', .7, .5, [[0, -.35], [.75, -.4], [.35, -1.1], [-.55, -1.75], [-.7, -1.6], [-.35, -.9]]);
    if (e > 0) fitted('fin', .47, .3, [[-1, .8], [1.05, .85], [.45, 1.35], [0, 2], [-.75, 2.5], [-.9, 2.4], [-.62, 1.7]]);
    else fitted('stump of a fin', .47, .3, [[-1, .8], [1.05, .85], [.6, 1.2], [.2, 1.12], [-.2, 1.4], [-.55, 1.2]]);
  }
}

/** NO RUNNING, says the deck; and then comes a DIVING BOARD, of new ply on the old block, out over the pool. It is the best way in: he who bursts through the hoarding in the south has just the run-up for it, and whoever only
 * rolls off its end comes down clear of the wall. */
function springboard(z: Zone): void {
  const { x, from: a, to: b, wide, high } = BOARD, long = a - b, up = (q: number): number => { const t = (a - q) / long; return .02 + high * t * (.65 + .35 * t); }, n = 7;
  const line = C.curve(Array.from({ length: n + 1 }, (_, i): Point => { const q = C.lerp(a, b, i / n); return [x, up(q), q]; }));
  // (rock: it bends upwards, and is no wall to hang from all the same)
  z.loft('Diving board', ['ply', 'new', 'new', 'new'], line, t => {
    const low = -Math.min(.14, .02 + t * long * .03); return [[-wide / 2, 0], [wide / 2, 0], [wide / 2, low], [-wide / 2, low]];
  }, { crease: 30, capPaint: 'new', rock: true });
  for (const [q0, q1, half, paint] of [[37.4, 31.5, 1.15, 'white'], [32.1, 31.2, 1.27, 'green-trim']] as const)
    z.loft('Diving block', paint, C.curve([q0, (q0 + q1) / 2, q1].map((q): Point => [x, 0, q])), (_, [, , q]) => [[-half, -.05], [-half, up(q) - .13], [half, up(q) - .13], [half, -.05]],
      { closed: false, crease: 30, faces: 'left' });
  for (const e of [-1, 1]) z.tube('Diving board hoops', 'chrome',
    C.curve([[0, 40.1], [1.05, 39.8], [1.55, 39], [1.75, 36.6], [1.4, 35.7], [.1, 35.5]].map(([y, q]): Point => [x + e * 1.62, y, q])), .07, { sides: 4, ...SEEN });
  painting(z, 'No running', 'spray-red', 'NO', [19.3, 44.1], 0, .95, deckY); painting(z, 'No running', 'spray-red', 'RUNNING', [19.3, 45.4], 0, .95, deckY);
}

/** The games the pier's guests played between the arms, painted on its boards; and what the dead still play with them. */
function games(z: Zone): void {
  const line = (name: string, paint: string, a: XZ, b: XZ, w: number): void => z.put(name, paint, laidOn(stroke([[...a, w], [...b, w]]), .02, deckY), FLAT);
  // CHESS, on the horses' island. One rides through its men as through skittles; some time later they stand in their places again, ghost green, and wait for the next move
  const S = 1.32, board: XZ = [-21.6, 38.2], u: XZ = [Math.cos(12 * RAD), Math.sin(12 * RAD)], v: XZ = [-u[1], u[0]];
  const spot = (i: number, k: number): XZ => [board[0] + (u[0] * (i - 3.5) + v[0] * (k - 3.5)) * S, board[1] + (u[1] * (i - 3.5) + v[1] * (k - 3.5)) * S];
  const squares = Array.from({ length: 64 }, (_, i): XZ => [i % 8, Math.floor(i / 8)]).filter(([i, k]) => (i + k) % 2 === 0 && !(i === 7 && k === 3) && !(i === 0 && k === 6)); // (two of them the sun has eaten)
  z.repeat(squares.map(([i, k]): Stand => { const [x, q] = spot(i, k); return [x, .02, q, 180 + 12]; }), w => w.put('Chessboard', 'deck-cream', slate(S, S, 0), FLAT), [0, 0, 0, 180]);
  const rim = [spot(-.62, -.62), spot(7.62, -.62), spot(7.62, 7.62), spot(-.62, 7.62)]; rim.forEach((a, i) => line('Chessboard edge', 'deck-green', a, rim[(i + 1) % 4], .1));
  const man = (name: string, paint: string, places: readonly XZ[], outline: readonly (readonly [number, number])[], high: number, top?: (w: Zone) => void): void => {
    const men = places.map(([i, k]): Stand => { const [x, q] = spot(i, k); return [x, 0, q, 180 + (i * 37 + k * 71) % 90]; });
    z.repeat(men, t => t.wreck(name, { does: 'smashes', speed: 5, back: 16 }, w => {
      w.turned(name, paint, [0, 0], outline, { sides: 8, ...SEEN }); top?.(w); w.box(`${name}, felt`, { top: paint, side: paint }, [0, 0], [.72, .72], high, 0, { visible: false });
    }), [0, 0, 0, 180]);
  };
  const pawn = [[.5, 0], [.46, .16], [.26, .3], [.17, .8], [.3, .92], [.16, 1], [.29, 1.18], [.27, 1.42], [0, 1.56]] as const;
  man('White pawn', 'white', [[1, 5], [3, 5], [4, 3], [6, 6]], pawn, 1.5); man('Navy pawn', 'navy', [[2, 2], [5, 4], [0, 1]], pawn, 1.5);
  man('White king', 'white', [[3, 7]], [[.6, 0], [.56, .2], [.3, .4], [.2, 1.3], [.42, 1.5], [.2, 1.62], [.36, 2.1], [.4, 2.3], [.12, 2.42], [0, 2.44]], 2.4, w => {
    w.put('White king', 'white', [moved(block([.14, .5, .12]), { at: [0, 2.4, 0] }), moved(block([.42, .13, .12]), { at: [0, 2.6, 0] })], SEEN);
  });
  // SHUFFLEBOARD, between the head and the arm that has hold of the start
  const p = (along: number, off: number): XZ => from([19.4, 42.6], [Math.sin(3 * RAD), -Math.cos(3 * RAD)], along, off), court = (a: XZ, b: XZ): void => line('Shuffleboard', 'deck-cream', a, b, .06);
  const marks = [['10', .24, 0], ['8', .53, -.24], ['8', .53, .24], ['7', .85, -.45], ['7', .85, .45]] as const;
  for (const e of [-1]) { // (its other end went when they put the diving board there)
    const base = 8.6 * e, tip = 4.9 * e, off = base + e * .95, foul = tip - e * 2.6, on = (t: number): number => C.lerp(tip, base, t), up = e > 0 ? 3 : -177;
    for (const o of [-1, 1]) { court(p(base, o), p(tip, 0)); court(p(base, o), p(off, o)); }
    for (const t of [.36, .7]) court(p(on(t), -t), p(on(t), t));
    for (const a of [base, off, foul]) court(p(a, -1), p(a, 1));
    court(p(base, 0), p(on(.36), 0));
    for (const [text, t, o] of marks) painting(z, 'Shuffleboard', 'deck-cream', text, p(on(t) + e * .22, o * -e), up, .42, deckY);
    painting(z, 'Shuffleboard', 'deck-red', '10 OFF', p(base + e * .72, 0), up, .42, deckY);
  }
  const pucks = [p(-7.4, .2), p(-5.9, -.35), p(-5.1, 1.5)].map(([x, q]): Stand => [x, 0, q]);
  z.repeat(pucks, t => t.turned('Puck', 'navy', [0, 0], [[.36, .02], [.36, .13], [.28, .15], [0, .15]], { sides: 12, ...SEEN }), [0, 0, 0, 180]);
  z.tube('Cue', 'loose', C.curve([p(-1.6, 1.2), p(-4.4, 1.9)].map(([x, q]): Point => [x, .12, q])), .05, { sides: 5, ...SEEN });
}

/** What the skaters have put on the deck, and what the fire left there. */
function odds(z: Zone): void {
  // THE LEAP over the wheel's arm: a ramp of ply, and sheets where one lands
  kicker(z, 'Leap', { ride: 'ply', side: 'new' }, { foot: LEAP.foot, way: LEAP.way, length: LEAP.long, height: LEAP.high, width: 5, floor: 0 });
  const way = bearing(LEAP.way), sheets = [[17.9, -1.3, 2], [17.7, 1.2, -3], [20.5, -1.1, 0], [20.3, 1.35, 3], [23.1, -.2, -2]];
  const lying = sheets.map(([a, o, t]): Stand => { const [x, q] = from(LEAP.foot, [way[0], way[1]], a, o); return [x, .025, q, LEAP.way + 180 + t]; });
  lying.push([-37.9, deckY(-37.9, -36) + .025, -36, 186], [-35.6, deckY(-35.6, -36.1) + .025, -36.1, 177]); // (and from the shallow end to the bite's runway)
  z.repeat(lying, w => w.put('Landing sheets', 'ply', slate(2.4, 2.5, 0), FLAT), [0, 0, 0, 180]);
  // THE PLANK over the hole at the brink: it is all that is left to go along there, so one grinds over
  const span = C.curve([[-27.2, .03, -38.6], [-26, .4, -38.9], [-20.6, .36, -40.2], [-15, .4, -41.5], [-13.4, .4, -41.9]]);
  z.loft('Plank', ['new', 'new-pale', 'new', 'new'], span, [[.26, -.34], [.26, 0], [-.26, 0], [-.26, -.34]], { capPaint: 'new' });
  z.loft('Plank stripe', 'rail', C.raise(span, .02), [[.09, 0], [-.09, 0]], { closed: false, ...FLAT }); z.rail(span, { bare: true, name: 'Plank' });
  for (const [x, q] of [[-25.6, -39], [-14.4, -41.65]] as const) z.box('Plank blocks', { top: 'timber', side: 'timber' }, [x, q], [.7, .9], .1, 0, { yaw: 14 });
  // a low pad on the last island, for whoever comes up over the beak: a gull has it
  pad(z, 'Pad', { top: 'ply', side: 'new' }, [1.1, -11.6], [2.7, 5.4], .2, 0, { yaw: -4, edges: 'long' });
  // boards that have come away, more of them the nearer one comes to the Bite: one looks down into the dark, and they lie beside it
  const gone = [[-29.6, 1.4, 180], [-36.8, -13.4, 0], [-18.6, -19.4, 180], [-15.2, -29.6, 0], [3.1, -24.9, 180], [21.4, -17.6, 0]];
  z.repeat(gone.map(([x, q, way], i): Stand => [x, deckY(x, q) + .022, q, way, .85 + .4 * dice(i + 3)]), w => {
    w.put('Gone boards', 'spray-black', [slate(.42, 2.6, 0), slate(.42, 1.7, 0, .45, .7)], FLAT); w.put('Gone board', 'timber', moved(block([.4, .05, 2.5]), { turn: [0, 24, 0], at: [-1.15, 0, .5] }), SEEN);
  }, [0, 0, 0, 180]);
  // what the fire left of the two arms' ends: their ribs, that stand up like those of a whale
  const ribs = [
    [5.2, -46.4, 90, 1], [5.12, -49.2, 90, .8], [5, -52, 90, 1.12], [-5.2, -48.8, 270, 1.06], [-5.3, -51.2, 270, .76], [-5.4, -53.6, 270, .94],
    [8.5, -35.2, 270, .82], [8.9, -38.4, 270, 1.05], [20.1, -36, 90, 1.02], [20.3, -39, 90, .72],
  ];
  z.repeat(ribs.map(([x, q, b, size]): Stand => [x, bed(x, q) + .1, q, b, size]), w => {
    const rib = space([[0, 0, .1], [0, 1.5, .28], [0, 3, .22], [0, 4.3, -.18], [0, 5.1, -.75]], 1.2); w.put('Rib', 'timber', tube(rib, t => .27 - .15 * t, 5), { rock: true });
  }, [0, 0, 0, 180]);
}

/** THE ANGLER, on the point between the horses' arm and the circus's. The water has been gone for years; nobody told him, and there is a sign. What he has on the hook is his own other boot. */
function angler(z: Zone): void {
  const [x, q] = [-31.9, 18.1], way = 96, [dx, dz] = bearing(way), at = (a: number, y: number, r = 0): Point => [x + dx * a - dz * r, y, q + dz * a + dx * r];
  const bone = (list: readonly Point[], thick: number): Surface => tube(C.curve(list), thick, 4);
  const foot = (a: number, y: number, r: number): Surface[] => [beam(at(a - .16, y + .28, r), at(a + .2, y + .28, r), .3, .56), beam(at(a + .14, y + .13, r), at(a + .5, y + .13, r), .3, .26)];
  z.wreck('The angler', { does: 'smashes', speed: 4, back: 16 }, w => {
    w.turned('Bucket', 'door-teal', [x, q], [[.5, 0], [.4, .74], [0, .74]], { sides: 8, ...SEEN });
    const coat = turned(0, 0, [[.56, -.1], [.5, .3], [.42, .8], [.2, 1.12]], { sides: 8 }), lean = { turn: [9, 180 - way, 0], at: at(.02, .84) } as const; w.put('Oilskin', 'door-yellow', moved(coat, lean), SEEN);
    w.put('Skull', 'bone', [moved(ball([.36, .38, .4], { sides: 8, rings: 5 }), { at: at(.26, 2.18) }), beam(at(.24, 1.88), at(.62, 1.88), .4, .14)], SEEN);
    for (const e of [-1, 1]) {
      w.put('Sockets', 'night', disc(at(.6, 2.2, e * .16), [dx, .05, dz], .12, .05, 7, false), FLAT); w.put('What looks out of them', 'ghost', disc(at(.62, 2.19, e * .15), [dx, .05, dz], .05, .05, 5, false), FLAT);
    }
    w.put("Sou'wester", 'door-yellow', moved(turned(0, 0, [[.62, -.1], [.38, .02], [.34, .26], [0, .42]], { sides: 9 }), { turn: [-8, 180 - way, 0], at: at(.2, 2.36) }), SEEN);
    // (his arms, his legs, one boot; and the rod)
    w.put('Bones', 'bone', [bone([at(.12, 1.78, .4), at(.5, 1.3, .5), at(1, 1.5, .16)], .08), bone([at(.12, 1.78, -.4), at(.45, 1.25, -.46), at(.78, 1.42, -.1)], .08),
      bone([at(.2, .86, .24), at(1.05, .92, .3), at(1.12, .4, .3)], .09), bone([at(.2, .86, -.24), at(1.02, .96, -.3), at(1.2, .1, -.34), at(1.6, .07, -.4)], .09)], SEEN);
    w.put('Boot', 'kraken-dark', foot(1.1, 0, .3), SEEN); w.put('Rod', 'new', tube(C.curve([at(.55, 1.3), at(3, 2.5), at(5.2, 3.3), at(7.2, 3.55)]), t => .06 - .04 * t, 4), SEEN);
    w.put('Line', 'spray-white', tube(C.curve([at(7.2, 3.55), at(7.24, -1.5)]), .015, 3), FLAT); w.put('Boot', 'kraken-dark', foot(7.2, -2.16, 0).map(b => moved(b, {})), SEEN);
    w.box('Angler, felt', { top: 'bone', side: 'bone' }, [x + dx * .3, q + dz * .3], [1, 1], 2, 0, { visible: false });
  });
  const sign = [x - 1.2, q - 1.7] as const, b = bearing(108), face = (u: number, v: number, d: number): Point => [sign[0] + .03 + b[1] * u + b[0] * d, v, sign[1] - b[0] * u + b[1] * d];
  z.put('No fishing', 'timber', beam([sign[0], 0, sign[1]], [sign[0] + .06, 2.7, sign[1]], .14), SEEN);
  z.put('No fishing', 'white-trim', beam(face(-1.15, 2.2, .1), face(1.15, 2.26, .1), .07, 1.02), SEEN);
  lettered(z, 'No fishing, letters', 'spray-red', 'NO', .36, (u, v) => face(u, 2.26 + v, .16), [b[0], 0, b[1]]);
  lettered(z, 'No fishing, letters', 'spray-red', 'FISHING', .36, (u, v) => face(u, 1.8 + v, .16), [b[0], 0, b[1]]);
}

/** Small things: what grows there, who sits there, and what became of those who did not get over. */
function trifles(z: Zone, site: Site): void {
  // THE GRAVEYARD at the very end of the last island: the boards that the Bite has had. One sees them against the sea
  const power = (v: number, e: number): number => Math.sign(v) * Math.abs(v) ** e;
  const shape = Array.from({ length: 14 }, (_, i): XZ => { const a = i / 14 * Math.PI * 2; return [.34 * power(Math.cos(a), .5), .72 + .98 * power(Math.sin(a), .62)]; });
  const grave = (paint: string, places: readonly (readonly [number, number, number, number])[], more?: (w: Zone) => void): void => z.repeat(places.map(([x, q, way, size]): Stand => [x, deckY(x, q), q, way, size]), w => {
    const { front, edge, back } = cutout(shape, .09), lean = { turn: [-7, 0, 0], at: [0, 0, .04] } as const;
    w.put('Grave', paint, [moved(front, lean), moved(back, lean)], SEEN); w.put('Grave', 'loose', moved(edge, lean), SEEN); more?.(w);
    w.box('Grave, felt', { top: 'loose', side: 'loose' }, [0, 0], [.66, .3], 1.5, 0, { visible: false });
  }, [0, 0, 0, 180]);
  grave('tarp', [[5.3, -41.4, 172, 1], [8.9, -42.6, 196, .9]]); grave('spray-red', [[7.7, -41.6, 166, .96]]);
  grave('loose-green', [[6.4, -42.2, 188, 1.12]], w => lettered(w, 'Grave letters', 'spray-white', 'RIP', .3, (u, v) => [u, .98 + v, .065 - (.98 + v) * Math.sin(7 * RAD)], [0, 0, 1]));
  // the score, beside the jump
  const at: Point = [-8.6, deckY(-8.6, -45.4), -45.4], b = bearing(148), board = (u: number, v: number, d = 0): Point => [at[0] + b[1] * u + b[0] * d, at[1] + v, at[2] - b[0] * u + b[1] * d];
  z.put('Score', 'ply', beam(board(-1.75, 1.95, .05), board(1.75, 1.95, .05), .1, 2), SEEN); z.put('Score', 'new', [-1.3, 1.3].map(u => beam(board(u, 0, -.02), board(u, 2.7, -.02), .16)), SEEN);
  z.box('Score, felt', { top: 'ply', side: 'ply' }, [at[0], at[2]], [3.5, .4], at[1] + 2.9, at[1], { yaw: 180 - 148, visible: false });
  lettered(z, 'Score letters', 'spray-black', 'BITE 41', .72, (u, v) => board(u, 2.06 + v, .13), [b[0], 0, b[1]]);
  lettered(z, 'Score letters', 'spray-red', 'US 9', .72, (u, v) => board(u - .62, 1.14 + v, .13), [b[0], 0, b[1]]);
  // who sits there
  site.props.stand(BENCH, [-24.4, 0, 45.6, 340], [-36.6, 0, 20.6, 330], [24.6, 0, 11.2, 235]);
  const perch = from(BRIDGE.south, [.32, -.947], 6, -3.3);
  site.props.stand(GULL, [perch[0], 2.32, perch[1], 70], [BOARD.x - 1.62, 1.8, 37.6, 70], [-26.6, .02, 2.6, 130], [5.1, deckY(5.1, -39.4), -39.4, 215], [6.4, deckY(6.4, -42.2) + 1.93, -42.36, 160], [-44.2, .02, 24.6, 100]);
  site.props.stand(GULL_CROSS, [2.2, .02, -12.4, 160], [-22.6, .02, -27.6, 200]);
  // THE LIFEGUARD, on the point between the wheel's arm and the long one. He is on duty
  site.props.stand(GUARD_CHAIR, [-12.1, 0, -14.6, 168]); site.props.stand(GULL, [-12.05, 2.98, -14.35, 160, 1.25]);
  // what grows in the cracks
  const low = [[-14.9, -7.1, 0, 1], [-11.3, .3, 80, .8], [17.5, -2.6, 200, .9], [-30.6, 57.8, 30, .9], [31.6, 57.4, 120, 1.1], [50.8, 27.2, 60, 1], [-42.4, -30.6, 90, .8]];
  const high = [
    [-27.6, 32.8, 10, 1], [-27.4, 45.2, 210, .8], [24.2, 38.4, 300, 1.1], [-34.4, 16.2, 140, .9], [-24.4, 4.4, 20, 1],
    [22.4, 13.2, 160, .9], [4.4, -9.8, 260, 1], [-19, -17.6, 40, .9], [-12.6, -20.6, 100, .7], [18.4, -9.4, 0, .8],
  ];
  site.props.stand(WEEDS, ...low.map(([x, q, way, size]): Stand => [x, bed(x, q), q, way, size]), ...high.map(([x, q, way, size]): Stand => [x, 0, q, way, size]));
}

/** WHAT BREAKS FIRST. Straight on from the start one comes over the beak and down into the long arm, and there somebody has nailed up the way to the jump: it bursts in full view, some six seconds after the start. */
function shortcut(z: Zone): void {
  z.wreck('Shortcut', { does: 'smashes', speed: 6, back: 14 }, w => { nailedBoards(w, 'Shortcut', [-4.4, -3, -40], [1.8, -3, -40], 3.2, { seed: 7 }); lettered(w, 'Shortcut, letters', 'spray-red', 'CLOSED', .98, (u, v) => [-1.3 + u, -1.95 + v, -39.76], [0, 0, 1]); });
}

export function kraken(site: Site): void {
  const { foot, upright } = pool(site.plan.zone('Kraken'), site);
  belly(site.plan.zone('Belly'), foot);
  const z = site.plan.zone('Deck'); deck(z, site, upright); loose(z, site); bridge(z); springboard(z); games(z); odds(z); angler(z); shortcut(z); trifles(z, site);
}
