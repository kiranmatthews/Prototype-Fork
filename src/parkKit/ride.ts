import type { CustomComponent } from '../level';
import type { PackedBox, PackedPark, PackedWater } from '../shopifyParkCollision';
import { RIDER_SCALE } from '../shopifySkate/riderScale';
import { roundCorners } from '../pathNodes';

// PARK KIT: what a sculpted park is to a board.
//
// The archived Shopify parks are ridden by rules of their own (boardRideRules.ts): copings a board hangs from, crosses
// and comes out over, wheels that lie on the curve under them, rails that stand free, walls that glance a rider
// off. Those rules read a park as a list of solids, rails and copings. This hands them a park of our own the same way:
// the solid `mesh` parts of its level, put together by name into the bodies they were cut from, and its `rail`s.

type Corner = readonly [number, number, number];

/** The parts of a sculpted park that are its ground, and its lines. (What takes whoever touches it back to safe ground, or ends his
 * run, is no ground: the park draws it where it is to be seen, and the level makes its body as it does everywhere.) */
export const isParkWard = (c: CustomComponent): boolean => c.t === 'mesh' && c.solid !== false && (c.outOfBounds === true || c.lethal === true);
export const isParkGround = (c: CustomComponent): boolean => c.t === 'mesh' && c.paint !== undefined && c.solid !== false && !isParkWard(c);
export const isParkLine = (c: CustomComponent): boolean => c.t === 'rail' && !c.amp;

/** A rail's line in the level: its nodes, with its corners rounded as the level rounds them. */
export function lineOf(c: CustomComponent): Corner[] {
  if (c.pts && c.pts.length > 1) return roundCorners(c.pts, c.closed === true).map(q => [c.p[0] + q.x, c.p[1] + q.y, c.p[2] + q.z]);
  const long = (c.len ?? 12) / 2, a = (c.yaw ?? 0) * Math.PI / 180, x = Math.sin(a) * long, z = Math.cos(a) * long;
  return [[c.p[0] - x, c.p[1], c.p[2] - z], [c.p[0] + x, c.p[1], c.p[2] + z]];
}

/** Which way a coping's wall lies from each of its corners: to the RIGHT of the way it is listed (plan.ts `coping`). */
function inward(line: readonly Corner[], closed: boolean): [number, number][] {
  const n = line.length;
  return line.map((_, i) => {
    const a = line[closed ? (i + n - 1) % n : Math.max(0, i - 1)], b = line[closed ? (i + 1) % n : Math.min(n - 1, i + 1)];
    const dx = b[0] - a[0], dz = b[2] - a[2], l = Math.hypot(dx, dz) || 1;
    return [-dz / l, dx / l];
  });
}

/** The engine takes an upright wall to be as high, all along each of its triangles, as that triangle's highest corner. The side of
 * a bank or of a flight of steps runs down to nothing: in one piece it would stop a board where it is a hand high, and hold a
 * rider who rolls off over it. So a flat wall whose top climbs or falls is handed over in strips, a new one wherever its top has
 * changed by `RISE` (none narrower than `STRIP`): each is as high as it looks. */
const RISE = .2 * RIDER_SCALE, STRIP = .25 * RIDER_SCALE;
function strips(corners: number[], faces: readonly number[]): number[] {
  const n = faces.length / 3, at = (i: number, k: number): number => corners[i * 3 + k], own = (t: number): number[] => [0, 1, 2].map(k => faces[t * 3 + k]);
  const ways = new Map<number, readonly [number, number]>(), edges = new Map<string, number[]>(), root = Array.from({ length: n }, (_, t) => t);
  const find = (t: number): number => { while (root[t] !== t) t = root[t] = root[root[t]]; return t; };
  for (let t = 0; t < n; t++) {
    const [p, q, r] = own(t), ux = at(q, 0) - at(p, 0), uy = at(q, 1) - at(p, 1), uz = at(q, 2) - at(p, 2), vx = at(r, 0) - at(p, 0), vy = at(r, 1) - at(p, 1), vz = at(r, 2) - at(p, 2);
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, z);
    if (l < 1e-7 || Math.abs(y) > .01 * l) continue;
    ways.set(t, [z / l, -x / l]); // (its direction on the plan)
    for (const [a, b] of [[p, q], [q, r], [r, p]]) { const key = a < b ? `${a},${b}` : `${b},${a}`, list = edges.get(key); if (list) list.push(t); else edges.set(key, [t]); }
  }
  // Upright triangles that share an edge in one plane are one wall. Its free edges with nothing over them are its top.
  const flat = (s: number, t: number): boolean => { const a = ways.get(s)!, b = ways.get(t)!; return Math.abs(a[0] * b[1] - a[1] * b[0]) < 1e-3; };
  for (const list of edges.values()) for (const t of list.slice(1)) if (flat(t, list[0])) root[find(t)] = find(list[0]);
  const tops = new Map<number, [number, number, number, number][]>();
  for (const [key, list] of edges) for (const t of list) {
    if (list.some(other => other !== t && find(other) === find(t))) continue;
    const wall = find(t), [dx, dz] = ways.get(wall)!, along = (i: number): number => at(i, 0) * dx + at(i, 2) * dz, [a, b] = key.split(',').map(Number).sort((i, j) => along(i) - along(j)), c = own(t).find(i => i !== a && i !== b)!;
    const u = along(a), v = along(b); if (v - u < 1e-4 || at(c, 1) > at(a, 1) + (at(b, 1) - at(a, 1)) * (along(c) - u) / (v - u)) continue;
    const list2 = tops.get(wall); if (list2) list2.push([u, at(a, 1), v, at(b, 1)]); else tops.set(wall, [[u, at(a, 1), v, at(b, 1)]]);
  }
  const cuts = new Map<number, number[]>();
  for (const [wall, top] of tops) {
    top.sort((a, b) => a[0] - b[0]); let last = top[0][0], low = top[0][1], high = low; const list: number[] = [], begin = (u: number, h: number): void => { list.push(u); last = u; low = high = h; };
    for (const [u, h, v, g] of top) {
      if (Math.max(high, h) - Math.min(low, h) > RISE && u - last >= STRIP) begin(u, h);
      low = Math.min(low, h); high = Math.max(high, h); const slope = (g - h) / (v - u);
      for (;;) { const next = Math.max(last + STRIP, slope ? u + ((slope > 0 ? low + RISE : high - RISE) - h) / slope : Infinity); if (!(next < v - 1e-4)) break; begin(next, h + slope * (next - u)); }
      low = Math.min(low, g); high = Math.max(high, g);
    }
    if (list.length) cuts.set(wall, list);
  }
  const out: number[] = [];
  for (let t = 0; t < n; t++) {
    const list = ways.has(t) ? cuts.get(find(t)) : undefined; if (!list) { out.push(...own(t)); continue; }
    const [dx, dz] = ways.get(find(t))!, add = (q: { i: number; u: number }[]): void => { for (let i = 1; i + 1 < q.length; i++) out.push(q[0].i, q[i].i, q[i + 1].i); };
    let rest = own(t).map(i => ({ i, u: at(i, 0) * dx + at(i, 2) * dz })); const high = Math.max(...rest.map(q => q.u));
    for (const u of list) if (u > Math.min(...rest.map(q => q.u)) + 1e-4 && u < high - 1e-4) {
      const near: typeof rest = [], beyond: typeof rest = [];
      rest.forEach((p, k) => {
        const q = rest[(k + 1) % rest.length]; (p.u <= u ? near : beyond).push(p); if ((p.u - u) * (q.u - u) >= 0) return;
        const f = (u - p.u) / (q.u - p.u), c = { i: corners.length / 3, u }; corners.push(...[0, 1, 2].map(j => at(p.i, j) + (at(q.i, j) - at(p.i, j)) * f)); near.push(c); beyond.push(c);
      });
      add(near); rest = beyond;
    }
    add(rest);
  }
  return out;
}

/** `madeOf` tells what a paint is made of. A body is what most of its floor is. */
export function packPark(components: readonly CustomComponent[], water: readonly PackedWater[] = [], land: readonly PackedBox[] = [], madeOf?: (paint: string) => string): PackedPark {
  const S = RIDER_SCALE, floats: number[] = [], indices: number[] = [];
  const bodies = new Map<string, { vert: boolean; rock: boolean; made: Map<string, number>; ids: Map<string, number>; corners: number[]; faces: number[]; walls: number[] }>(); // (`walls`: its faces that are drawn to be ridden up)
  components.forEach((c, index) => {
    if (!isParkGround(c)) return;
    const key = c.nm ? `${c.grp ?? 0}:${c.nm}` : `part ${index}`;
    let body = bodies.get(key);
    if (!body) bodies.set(key, body = { vert: false, rock: false, made: new Map(), ids: new Map(), corners: [], faces: [], walls: [] });
    if (c.vert) body.vert = true; else if (c.vert === false) body.rock = true;
    const { vertices: v = [], indices: f = Array.from({ length: v.length / 3 }, (_, i) => i) } = c, a = (c.yaw ?? 0) * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a), s = c.s ?? [1, 1, 1], ids: number[] = [];
    for (let i = 0; i < v.length; i += 3) {
      const x = v[i] * s[0], z = v[i + 2] * s[2], at = [c.p[0] + x * cos + z * sin, c.p[1] + v[i + 1] * s[1], c.p[2] - x * sin + z * cos];
      const place = at.map(n => Math.round(n * 1e3)).join(',');
      let id = body.ids.get(place);
      if (id === undefined) { body.ids.set(place, id = body.ids.size); body.corners.push(at[0] * S, at[1] * S, at[2] * S); }
      ids.push(id);
    }
    let floor = .001;
    for (let i = 0; i + 2 < f.length; i += 3) {
      const [p, q, r] = [ids[f[i]], ids[f[i + 1]], ids[f[i + 2]]];
      if (p === q || q === r || r === p) continue;
      (c.vert ? body.walls : body.faces).push(p, q, r);
      const on = (corner: number, k: number): number => body.corners[corner * 3 + k] - body.corners[p * 3 + k]; floor += Math.max(0, on(q, 2) * on(r, 0) - on(q, 0) * on(r, 2));
    }
    if (madeOf) { const what = madeOf(c.paint!); body.made.set(what, (body.made.get(what) ?? 0) + floor); }
  });
  const colliders = [...bodies].filter(([, body]) => body.faces.length + body.walls.length).map(([name, body]) => {
    // (a wall that is ridden up keeps its own ends: its curve is measured in them)
    const cut = body.vert ? [...body.walls, ...body.faces] : strips(body.corners, body.faces), from: [number, number] = [floats.length, body.corners.length], faces: [number, number] = [indices.length, cut.length];
    for (const n of body.corners) floats.push(n);
    for (const n of cut) indices.push(n);
    return { name, mirrored: false, ramp: body.vert, ...(body.vert ? { walls: body.walls.length } : {}), ...(body.rock && !body.vert ? { rock: true } : {}), ...(body.made.size ? { surface: [...body.made].reduce((a, b) => b[1] > a[1] ? b : a)[0] } : {}), moving: false, position: [0, 0, 0] as [number, number, number], rotation: [0, 0, 0, 1] as [number, number, number, number], vertices: from, indices: faces };
  });
  // The archive lists its lines with the opposite Z to its solids.
  const lines = components.filter(isParkLine).map(c => {
    const at = lineOf(c), closed = c.closed === true;
    return { coping: c.coping === true, line: { name: c.nm ?? '', loop: closed, moving: false, rope: false,
      points: at.flatMap(p => [p[0] * S, p[1] * S, -p[2] * S]), ...(c.coping ? { rights: inward(at, closed).flatMap(([x, z]) => [x, 0, -z]) } : {}) } };
  });
  return {
    header: { version: 2, map: 'park kit', marker: null, swept: true, colliders, rails: lines.filter(l => !l.coping).map(l => l.line), copings: lines.filter(l => l.coping).map(l => l.line),
      water: water.map(w => ({ minX: w.minX * S, maxX: w.maxX * S, minZ: w.minZ * S, maxZ: w.maxZ * S, y: w.y * S })),
      ...(land.length ? { land: land.map(b => ({ minX: b.minX * S, maxX: b.maxX * S, minZ: b.minZ * S, maxZ: b.maxZ * S })) } : {}),
      floats: floats.length, indices: indices.length, indexBytes: indices.length * 4 },
    floats: Float32Array.from(floats), indices: Uint32Array.from(indices),
  };
}
