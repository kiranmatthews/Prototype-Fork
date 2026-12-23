import { clamp, mix, smooth, type Point3 } from '../downhill/course';
import { RoadKit, blend, noise, round, shade, tint, type Tint } from './low-road-kit';

/** The old trees of the forest road: great trunks with spreading feet, made by hand and gathered many to a mesh, and what
 * stops a body that meets one. Their crowns are the leaf crowns of the treehouse forest; trees too deep in the wood to be
 * reached carry simple ones of their own. */

export interface Tree {
  x: number; y: number; z: number;
  /** Metre of road it is nearest to: trees near each other share a mesh. */
  s: number;
  /** Thickness at breast height, half of it. */
  radius: number;
  height: number;
  /** Metres its top stands off to the east and the south. */
  lean: readonly [number, number];
  seed: number;
}

const BARK = tint('#d6b49a'), DAMP = tint('#7d6a5c'), MOSS = tint('#93a63e'), HEART = tint('#c98f62');

/** How far the trunk reaches out at a height, on the side facing `w`: the foot runs out in a few great roots. */
export function girth(tree: Tree, up: number, w: number): number {
  const roots = 4 + Math.floor(tree.seed * 7) % 3, t = clamp(up / tree.height), foot = Math.exp(-Math.max(0, up) / (tree.radius * .95));
  const ridge = Math.cos(w * roots + tree.seed * 40) * .5 + Math.cos(w * (roots + 2) + tree.seed * 90) * .22;
  return tree.radius * ((1 - .34 * t) * (1 + .05 * ridge + .05 * noise(up * .35, w * 1.3 + tree.seed * 30)) + foot * (.62 + .5 * ridge));
}

interface Piece { kind: string; s: number; origin: Point3; vertices: number[]; normals: number[]; colors: number[]; uvs: number[]; indices: number[] }

export class Wood {
  private readonly pieces: Piece[] = [];
  private readonly stops = new Map<number, { origin: Point3; vertices: number[]; indices: number[] }>();
  constructor(readonly kit: RoadKit, readonly grp: number, readonly stretch = 56) {}

  /** What one trunk, one crown or one fern is written to. */
  private piece(kind: string, s: number): Piece {
    const piece: Piece = { kind, s, origin: this.kit.land.course.place(s).map(round) as Point3, vertices: [], normals: [], colors: [], uvs: [], indices: [] };
    this.pieces.push(piece);
    return piece;
  }
  private put({ kind, origin, vertices, normals, colors, uvs, indices }: Piece): void {
    if (!indices.length) return;
    this.kit.add(kind === 'bark' ? { t: 'mesh', p: origin, vertices, normals, colors, uvs, indices, tex: 'waterfall-bark', solid: false, grp: this.grp, nm: 'Trunks' }
      : { t: 'mesh', p: origin, vertices, normals, colors, indices, tex: 'solid', solid: false, doubleSided: true, castShadow: kind === 'near leaves', grp: this.grp, nm: kind === 'ferns' ? 'Ferns along the bank' : 'Crowns deep in the wood' });
  }
  /** The pieces are put together in the order they stand along the road. So every mesh is full, and none is longer than
   * it has to be: the wood behind him is not drawn. */
  flush(): void {
    for (const kind of new Set(this.pieces.map(piece => piece.kind))) {
      let to: Piece | null = null;
      for (const piece of this.pieces.filter(q => q.kind === kind).sort((a, b) => a.s - b.s)) {
        if (to && Math.max(to.vertices.length + piece.vertices.length, to.indices.length + piece.indices.length) > 4090 * 3) { this.put(to); to = null; }
        if (!to) { to = piece; continue; }
        const base = to.vertices.length / 3, by = piece.origin.map((v, k) => v - to!.origin[k]);
        for (let i = 0; i < piece.vertices.length; i++) to.vertices.push(round(piece.vertices[i] + by[i % 3]));
        to.normals.push(...piece.normals); to.colors.push(...piece.colors); to.uvs.push(...piece.uvs);
        for (const i of piece.indices) to.indices.push(i + base);
      }
      if (to) this.put(to);
    }
    for (const { origin, vertices, indices } of this.stops.values()) this.kit.add({ t: 'mesh', p: origin, vertices, indices, tex: 'solid', solidSides: true, invisible: true, edgeGrinding: false, grp: 7, nm: 'Trunks, what stops him' });
    this.pieces.length = 0; this.stops.clear();
  }

  /** A trunk from under the ground up into its crown. */
  trunk(tree: Tree, sides: number, rows: number): void {
    const to = this.piece('bark', tree.s), [ox, oy, oz] = to.origin, base = to.vertices.length / 3;
    const place = (up: number, w: number): Point3 => {
      const r = girth(tree, up, w), bend = clamp(up / tree.height) ** 1.6;
      return [tree.x + Math.cos(w) * r + tree.lean[0] * bend, tree.y + up, tree.z + Math.sin(w) * r + tree.lean[1] * bend];
    };
    const around = Math.max(2, Math.round(tree.radius * 1.7));
    for (let i = 0; i <= rows; i++) {
      // (closest together at the foot, where the shape is)
      const up = -1.2 + (tree.height + 1.2) * (i / rows) ** 1.9;
      for (let j = 0; j <= sides; j++) {
        const w = j / sides * Math.PI * 2, p = place(up, w), a = place(up, w + .08), b = place(up, w - .08), c = place(up + .15, w), d = place(up - .15, w);
        const ax = a[0] - b[0], ay = a[1] - b[1], az = a[2] - b[2], cx = c[0] - d[0], cy = c[1] - d[1], cz = c[2] - d[2];
        const nx = cy * az - cz * ay, ny = cz * ax - cx * az, nz = cx * ay - cy * ax, l = Math.hypot(nx, ny, nz) || 1;
        to.vertices.push(round(p[0] - ox), round(p[1] - oy), round(p[2] - oz)); to.normals.push(round(nx / l), round(ny / l), round(nz / l));
        to.uvs.push(round(j / sides * around), round(up / 4.6));
        // Moss climbs out of the ground, highest on the side away from the sun.
        const shy = .5 - .5 * (Math.cos(w) * .5 - Math.sin(w) * .866), m = clamp(smooth(1.2 + 4.5 * shy, .1, up + 1.1 * noise(w * 1.6 + tree.seed * 50, up * .7)) * .95);
        const wood = blend(BARK, HEART, clamp(.35 * noise(tree.seed * 77, 3) + .2 * noise(up * .2, tree.seed * 9)));
        to.colors.push(...shade(blend(blend(DAMP, wood, smooth(-.4, 2.6, up)), MOSS, m), .92 + .12 * noise(w * 2 + tree.seed * 20, up * .5)).map(v => round(clamp(v))));
        if (i < rows && j < sides) { const k = base + i * (sides + 1) + j, m1 = k + sides + 1; to.indices.push(k, m1, k + 1, k + 1, m1, m1 + 1); }
      }
    }
  }

  /** A trunk or a limb lying where it fell, along a line of places. Moss has grown along the top of it, and its broken
   * ends show the wood. */
  log(line: readonly Point3[], s: number, radius: (t: number) => number, sides: number, seed: number): void {
    const n = line.length, to = this.piece('bark', s), [ox, oy, oz] = to.origin, base = to.vertices.length / 3;
    let run = 0;
    const ends: [Point3, Point3, Point3[], number][] = [];
    line.forEach((p, i) => {
      const a = line[Math.max(0, i - 1)], b = line[Math.min(n - 1, i + 1)], t = i / (n - 1), l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]);
      const along: Point3 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l], flat = Math.hypot(along[0], along[2]) || 1;
      const side: Point3 = [along[2] / flat, 0, -along[0] / flat], up: Point3 = [side[1] * along[2] - side[2] * along[1], side[2] * along[0] - side[0] * along[2], side[0] * along[1] - side[1] * along[0]];
      if (i) run += Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1], p[2] - line[i - 1][2]);
      const rim: Point3[] = [];
      for (let j = 0; j <= sides; j++) {
        const w = j / sides * Math.PI * 2, c = Math.cos(w), h = Math.sin(w), r = radius(t) * (1 + .07 * noise(c * 1.8 + seed, h * 1.8 + run * .4)), sign = up[1] < 0 ? -1 : 1;
        const d: Point3 = [side[0] * c + up[0] * h * sign, side[1] * c + up[1] * h * sign, side[2] * c + up[2] * h * sign], q: Point3 = [p[0] + d[0] * r - ox, p[1] + d[1] * r - oy, p[2] + d[2] * r - oz];
        to.vertices.push(...q.map(round)); to.normals.push(...d.map(round)); to.uvs.push(round(j / sides * Math.max(1, Math.round(radius(.5) * 2.4))), round(run / 3.4)); rim.push(q);
        to.colors.push(...shade(blend(BARK, MOSS, clamp(smooth(.05, .75, d[1] + .5 * noise(run * .5 + seed, c * 2)) * .95)), .8 + .2 * d[1]).map(v => round(clamp(v))));
        if (i < n - 1 && j < sides) { const k = base + i * (sides + 1) + j, m = k + sides + 1; to.indices.push(...(sign > 0 ? [k, m, k + 1, k + 1, m, m + 1] : [k, k + 1, m, k + 1, m + 1, m])); }
      }
      if (i === 0 || i === n - 1) ends.push([p, along, rim, i ? 1 : -1]);
    });
    // Where it broke off the rings of its years are seen: bark, pale new wood, then darker to the heart.
    for (const [p, along, rim, out] of ends) {
      const first = to.vertices.length / 3, face = along.map(v => round(v * out)), middle: Point3 = [p[0] - ox + along[0] * out * .08, p[1] - oy, p[2] - oz + along[2] * out * .08], rings = [[1, .5], [.9, 1.3], [.68, .95], [.6, 1.2], [.34, .78], [.26, 1.05], [0, .6]] as const;
      for (const [k, tone] of rings) for (const q of rim) {
        const wide = k * (k && k < .9 ? 1 + .06 * noise(q[0] * 3 + seed, q[1] * 3 + k) : 1);
        to.vertices.push(...q.map((v, i) => round(mix(middle[i], v, wide)))); to.normals.push(...face); to.uvs.push(round(q[0] * .02), round(q[1] * .02)); to.colors.push(...shade(HEART, tone).map(v => round(clamp(v))));
      }
      for (let r = 0; r < rings.length - 1; r++) for (let j = 0; j < sides; j++) { const a = first + r * (sides + 1) + j, b = a + sides + 1; to.indices.push(...(out > 0 ? [a, a + 1, b, b, a + 1, b + 1] : [a, b, a + 1, b, b + 1, a + 1])); }
    }
  }

  /** What stops him: an upright sleeve round the foot of a trunk. */
  stop(tree: Tree): void {
    const chunk = Math.floor(tree.s / this.stretch);
    let to = this.stops.get(chunk);
    if (!to) this.stops.set(chunk, to = { origin: [round(tree.x), round(tree.y), round(tree.z)], vertices: [], indices: [] });
    const base = to.vertices.length / 3, sides = 8;
    for (let j = 0; j < sides; j++) {
      const w = j / sides * Math.PI * 2, r = girth(tree, .9, w) + .05, x = round(tree.x + Math.cos(w) * r - to.origin[0]), z = round(tree.z + Math.sin(w) * r - to.origin[2]);
      to.vertices.push(x, round(tree.y - 1.5 - to.origin[1]), z, x, round(tree.y + 7 - to.origin[1]), z);
      const k = base + j * 2, m = base + (j + 1) % sides * 2;
      to.indices.push(k, k + 1, m, m, k + 1, m + 1);
    }
  }

  /** A crown of its own for a tree that stands too deep in the wood to be looked at closely: the same broad hanging
   * leaves as the crowns beside the road have, fewer and larger, round a dark heart. */
  leaves(tree: Tree, wide: number, tall: number, dark: Tint, light: Tint, gold: Tint, sun: Point3, near: boolean): void {
    const count = near ? 58 : 42, to = this.piece(near ? 'near leaves' : 'leaves', tree.s), [ox, oy, oz] = to.origin;
    const cx = tree.x + tree.lean[0], cy = tree.y + tree.height, cz = tree.z + tree.lean[1], base = to.vertices.length / 3;
    for (const p of BALL.points) {
      const lump = 1 + .25 * noise(p[0] * 1.9 + tree.seed * 70, p[2] * 1.9 + p[1]);
      to.vertices.push(round(cx + p[0] * wide * .24 * lump - ox), round(cy + tall * .1 + p[1] * tall * .26 * lump - oy), round(cz + p[2] * wide * .24 * lump - oz));
      to.normals.push(...p.map(round)); to.colors.push(...shade(blend(dark, light, .22), .8 + .2 * p[1]).map(v => round(clamp(v))));
    }
    for (const f of BALL.faces) to.indices.push(base + f[0], base + f[1], base + f[2]);
    for (let i = 0; i < count; i++) {
      const t = (i + .5) / count, w = i * 2.39996 + tree.seed * 60, up = mix(.98, -.3, t), out = Math.sqrt(1 - up * up), size = .86 + .28 * noise(i * 1.7, tree.seed * 90);
      const dx = Math.cos(w) * out, dz = Math.sin(w) * out, at = (r: number, y: number, side: number): Point3 => [cx + dx * r * wide * .5 - Math.sin(w) * side - ox, cy + tall * (.12 + up * .42 * r) + y - oy, cz + dz * r * wide * .5 + Math.cos(w) * side - oz];
      const half = wide * .1 * size, k = to.vertices.length / 3, droop = tall * (.1 + .2 * out);
      // Lit from behind as much as from in front: the sun shines through a leaf.
      const lit = clamp(.42 + .5 * (dx * sun[0] + dz * sun[2]) + .4 * up), c = blend(blend(dark, light, lit), gold, smooth(.7, 1.15, lit + .14 * noise(i, tree.seed * 40)));
      const n: Point3 = [dx * .5, .8, dz * .5], l = Math.hypot(...n), normal = n.map(v => round(v / l));
      for (const [p, by] of [[at(.42, tall * .05, 0), .62], [at(.78, -droop * .15, half), .95], [at(.78, -droop * .15, -half), .9], [at(1.02 * size + .06, -droop, 0), 1.12]] as const) { to.vertices.push(...p.map(round)); to.normals.push(...normal); to.colors.push(...shade(c, by).map(v => round(clamp(v)))); }
      to.indices.push(k, k + 1, k + 3, k, k + 3, k + 2);
    }
  }

  /** A fern: a ring of fronds arching out of one root. */
  fern(s: number, u: number, size: number, dark: Tint, light: Tint, seed: number): void {
    const count = 8, to = this.piece('ferns', s), [ox, oy, oz] = to.origin, root = this.kit.point(s, u, -.05);
    for (let i = 0; i < count; i++) {
      const w = (i + .35 * noise(i, seed)) / count * Math.PI * 2 + seed, long = size * (.85 + .3 * noise(i * 2.3, seed + 4)), c = Math.cos(w), h = Math.sin(w), k = to.vertices.length / 3, half = long * .15;
      const at = (r: number, y: number, side: number): Point3 => [root[0] + c * r * long - h * side - ox, root[1] + y * long - oy, root[2] + h * r * long + c * side - oz];
      const n: Point3 = [c * .35, .9, h * .35], l = Math.hypot(...n), normal = n.map(v => round(v / l)), tone = .84 + .28 * noise(i * 3.1, seed * 2);
      for (const [p, by] of [[at(.04, 0, 0), 0], [at(.42, .4, half), .5], [at(.42, .47, 0), .42], [at(.42, .4, -half), .5], [at(.74, .43, half * .72), .82], [at(1, .24, 0), 1]] as const) { to.vertices.push(...p.map(round)); to.normals.push(...normal); to.colors.push(...shade(blend(dark, light, by), tone).map(v => round(clamp(v)))); }
      to.indices.push(k, k + 1, k + 2, k, k + 2, k + 3, k + 1, k + 4, k + 5, k + 1, k + 5, k + 3);
    }
  }
}

/** A ball of eighty faces, wound outward. */
const BALL = (() => {
  const g = (1 + Math.sqrt(5)) / 2, unit = (p: number[]): Point3 => { const l = Math.hypot(...p); return [p[0] / l, p[1] / l, p[2] / l]; };
  const points: Point3[] = [[-1, g, 0], [1, g, 0], [-1, -g, 0], [1, -g, 0], [0, -1, g], [0, 1, g], [0, -1, -g], [0, 1, -g], [g, 0, -1], [g, 0, 1], [-g, 0, -1], [-g, 0, 1]].map(unit);
  const coarse = [[0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11], [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8], [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9], [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1]];
  const faces: number[][] = [], halves = new Map<string, number>();
  const half = (a: number, b: number): number => {
    const key = a < b ? `${a}:${b}` : `${b}:${a}`; let k = halves.get(key);
    if (k === undefined) { k = points.length; points.push(unit([0, 1, 2].map(i => (points[a][i] + points[b][i]) / 2))); halves.set(key, k); }
    return k;
  };
  for (const [a, b, c] of coarse) { const ab = half(a, b), bc = half(b, c), ca = half(c, a); faces.push([a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]); }
  return { points, faces };
})();
