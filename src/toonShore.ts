import type { PackedWater } from './shopifyParkCollision';
import type { ToonPart } from './toonPaint';

// WHERE THE LAND MEETS THE WATER, read off the land itself.
//
// The sea's colour and its foam follow how far a point is from the shore. The shore is wherever the level's own ground
// comes up through the water: beach, rock, a pile or a wall. So it is measured from those surfaces, and moves with them.

const SIZE = 512;
/** How far out from the shore each point is (less than nothing on land), over a box round the land; for `toonSea`. */
export function shoreOf(parts: readonly ToonPart[], sea: PackedWater): { coast: (x: number, z: number) => number; box: readonly [number, number, number, number] } {
  const y = sea.y + 1e-3, lines: number[] = [], wet: ToonPart[] = [];
  let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const part of parts) {
    const v = part.vertices, f = part.indices, before = lines.length;
    for (let t = 0; t < f.length; t += 3) {
      const at: number[] = [];
      for (let k = 0; k < 3; k++) {
        const a = f[t + k] * 3, b = f[t + (k + 1) % 3] * 3, ya = v[a + 1] - y, yb = v[b + 1] - y;
        if (ya > 0 !== yb > 0) { const s = ya / (ya - yb); at.push(v[a] + (v[b] - v[a]) * s, v[a + 2] + (v[b + 2] - v[a + 2]) * s); }
      }
      if (at.length === 4) { lines.push(...at); x0 = Math.min(x0, at[0], at[2]); x1 = Math.max(x1, at[0], at[2]); z0 = Math.min(z0, at[1], at[3]); z1 = Math.max(z1, at[1], at[3]); }
    }
    if (lines.length > before) wet.push(part);
  }
  if (!lines.length) return { coast: () => 1e3, box: [sea.minX, sea.minZ, sea.maxX, sea.maxZ] };
  const box = [x0 - 60, z0 - 60, x1 + 60, z1 + 60] as const, w = (box[2] - box[0]) / SIZE, d = (box[3] - box[1]) / SIZE;
  // The nearest piece of shore to every cell, handed on from neighbour to neighbour and measured each time.
  const nearest = new Int32Array(SIZE * SIZE).fill(-1), far = new Float32Array(SIZE * SIZE).fill(Infinity), count = lines.length / 4;
  const reach = (i: number, j: number, k: number): number => {
    const x = box[0] + (i + .5) * w, z = box[1] + (j + .5) * d, o = k * 4, ax = lines[o], az = lines[o + 1], bx = lines[o + 2] - ax, bz = lines[o + 3] - az, l = bx * bx + bz * bz;
    const s = l > 0 ? Math.min(1, Math.max(0, ((x - ax) * bx + (z - az) * bz) / l)) : 0;
    return Math.hypot(x - ax - bx * s, z - az - bz * s);
  };
  const offer = (i: number, j: number, k: number): void => {
    if (i < 0 || j < 0 || i >= SIZE || j >= SIZE || k < 0) return;
    const at = j * SIZE + i; if (nearest[at] === k) return;
    const r = reach(i, j, k); if (r < far[at]) { far[at] = r; nearest[at] = k; }
  };
  for (let k = 0; k < count; k++) {
    const o = k * 4, steps = Math.max(1, Math.ceil(Math.hypot(lines[o + 2] - lines[o], lines[o + 3] - lines[o + 1]) / Math.min(w, d) * 2));
    for (let s = 0; s <= steps; s++) {
      const i = Math.floor((lines[o] + (lines[o + 2] - lines[o]) * s / steps - box[0]) / w), j = Math.floor((lines[o + 1] + (lines[o + 3] - lines[o + 1]) * s / steps - box[1]) / d);
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) offer(i + a, j + b, k);
    }
  }
  for (let pass = 0; pass < 2; pass++) for (const way of [1, -1]) for (let n = 0; n < SIZE * SIZE; n++) {
    const at = way > 0 ? n : SIZE * SIZE - 1 - n, i = at % SIZE, j = (at - i) / SIZE;
    for (const [a, b] of [[-1, 0], [-1, -1], [0, -1], [1, -1]]) { const x = i + a * way, z = j + b * way; if (x >= 0 && z >= 0 && x < SIZE && z < SIZE) offer(i, j, nearest[z * SIZE + x]); }
  }
  // Land: wherever a surface that comes out of the water stands over it.
  for (const { vertices: v, indices: f } of wet) for (let t = 0; t < f.length; t += 3) {
    const [a, b, c] = [f[t] * 3, f[t + 1] * 3, f[t + 2] * 3]; if (Math.max(v[a + 1], v[b + 1], v[c + 1]) <= y) continue;
    const area = (v[b] - v[a]) * (v[c + 2] - v[a + 2]) - (v[c] - v[a]) * (v[b + 2] - v[a + 2]); if (Math.abs(area) < 1e-9) continue;
    const i0 = Math.max(0, Math.ceil((Math.min(v[a], v[b], v[c]) - box[0]) / w - .5)), i1 = Math.min(SIZE - 1, Math.floor((Math.max(v[a], v[b], v[c]) - box[0]) / w - .5));
    const j0 = Math.max(0, Math.ceil((Math.min(v[a + 2], v[b + 2], v[c + 2]) - box[1]) / d - .5)), j1 = Math.min(SIZE - 1, Math.floor((Math.max(v[a + 2], v[b + 2], v[c + 2]) - box[1]) / d - .5));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) {
      const x = box[0] + (i + .5) * w - v[a], z = box[1] + (j + .5) * d - v[a + 2], q = (x * (v[c + 2] - v[a + 2]) - (v[c] - v[a]) * z) / area, r = ((v[b] - v[a]) * z - x * (v[b + 2] - v[a + 2])) / area;
      if (q >= 0 && r >= 0 && q + r <= 1 && v[a + 1] + (v[b + 1] - v[a + 1]) * q + (v[c + 1] - v[a + 1]) * r > y) far[j * SIZE + i] = -Math.abs(far[j * SIZE + i]);
    }
  }
  return { box, coast: (x, z) => far[Math.min(SIZE - 1, Math.max(0, Math.floor((z - box[1]) / d))) * SIZE + Math.min(SIZE - 1, Math.max(0, Math.floor((x - box[0]) / w)))] };
}
