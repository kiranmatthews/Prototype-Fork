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

export function packPark(components: readonly CustomComponent[], water: readonly PackedWater[] = [], land: readonly PackedBox[] = []): PackedPark {
  const S = RIDER_SCALE, floats: number[] = [], indices: number[] = [];
  const bodies = new Map<string, { vert: boolean; rock: boolean; ids: Map<string, number>; corners: number[]; faces: number[] }>();
  components.forEach((c, index) => {
    if (!isParkGround(c)) return;
    const key = c.nm ? `${c.grp ?? 0}:${c.nm}` : `part ${index}`;
    let body = bodies.get(key);
    if (!body) bodies.set(key, body = { vert: false, rock: false, ids: new Map(), corners: [], faces: [] });
    if (c.vert) body.vert = true; else if (c.vert === false) body.rock = true;
    const { vertices: v = [], indices: f = Array.from({ length: v.length / 3 }, (_, i) => i) } = c, a = (c.yaw ?? 0) * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a), s = c.s ?? [1, 1, 1], ids: number[] = [];
    for (let i = 0; i < v.length; i += 3) {
      const x = v[i] * s[0], z = v[i + 2] * s[2], at = [c.p[0] + x * cos + z * sin, c.p[1] + v[i + 1] * s[1], c.p[2] - x * sin + z * cos];
      const place = at.map(n => Math.round(n * 1e3)).join(',');
      let id = body.ids.get(place);
      if (id === undefined) { body.ids.set(place, id = body.ids.size); body.corners.push(at[0] * S, at[1] * S, at[2] * S); }
      ids.push(id);
    }
    for (let i = 0; i + 2 < f.length; i += 3) {
      const [p, q, r] = [ids[f[i]], ids[f[i + 1]], ids[f[i + 2]]];
      if (p !== q && q !== r && r !== p) body.faces.push(p, q, r);
    }
  });
  const colliders = [...bodies].filter(([, body]) => body.faces.length).map(([name, body]) => {
    const from: [number, number] = [floats.length, body.corners.length], faces: [number, number] = [indices.length, body.faces.length];
    for (const n of body.corners) floats.push(n);
    for (const n of body.faces) indices.push(n);
    return { name, mirrored: false, ramp: body.vert, ...(body.rock && !body.vert ? { rock: true } : {}), moving: false, position: [0, 0, 0] as [number, number, number], rotation: [0, 0, 0, 1] as [number, number, number, number], vertices: from, indices: faces };
  });
  // The archive lists its lines with the opposite Z to its solids.
  const lines = components.filter(isParkLine).map(c => {
    const at = lineOf(c), closed = c.closed === true;
    return { coping: c.coping === true, line: { name: c.nm ?? '', loop: closed, moving: false, rope: false,
      points: at.flatMap(p => [p[0] * S, p[1] * S, -p[2] * S]), ...(c.coping ? { rights: inward(at, closed).flatMap(([x, z]) => [x, 0, -z]) } : {}) } };
  });
  return {
    header: { version: 2, map: 'park kit', marker: null, colliders, rails: lines.filter(l => !l.coping).map(l => l.line), copings: lines.filter(l => l.coping).map(l => l.line),
      water: water.map(w => ({ minX: w.minX * S, maxX: w.maxX * S, minZ: w.minZ * S, maxZ: w.maxZ * S, y: w.y * S })),
      ...(land.length ? { land: land.map(b => ({ minX: b.minX * S, maxX: b.maxX * S, minZ: b.minZ * S, maxZ: b.maxZ * S })) } : {}),
      floats: floats.length, indices: indices.length, indexBytes: indices.length * 4 },
    floats: Float32Array.from(floats), indices: Uint32Array.from(indices),
  };
}
