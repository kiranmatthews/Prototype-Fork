import type { ToonPart } from './toonPaint';

/**
 * Which way the surface of a body faces at each corner of its parts, worked out from the triangles alone: smooth over
 * every joint flatter than `crease` degrees, wherever corners meet, whichever part, paint or cut they belong to. The toon
 * light has one hard line where the sun leaves a surface; with each part's normals worked out by itself that line jumps
 * wherever a painted band ends, a mesh was cut, or a curved face was made of loose panels.
 * Parts in the level's metres; one list of normals comes back for each.
 */
export function bodyNormals(parts: readonly ToonPart[], crease = 32): Float32Array[] {
  // (corners less than a millimetre apart are one place; the quarter keeps a coordinate that ends on a half from wavering)
  const place = (x: number, y: number, z: number): number => ((Math.round(x * 500 + .25) + 131072) * 262144 + Math.round(z * 500 + .25) + 131072) * 65536 + Math.round(y * 500 + .25) + 32768;
  const first = new Map<number, number>(), next: number[] = [], faces: number[] = [], limit = Math.cos(crease * Math.PI / 180);
  const own = parts.map(part => new Float32Array(part.vertices.length)), at = (p: ToonPart, i: number, k: number): number => p.vertices[i * 3 + k] + (p.at?.[k] ?? 0);
  parts.forEach((part, n) => {
    const { indices: f } = part;
    for (let t = 0; t + 2 < f.length; t += 3) {
      const c = [f[t], f[t + 1], f[t + 2]].map(i => [at(part, i, 0), at(part, i, 1), at(part, i, 2)]), e = [0, 1, 2].map(k => c[(k + 1) % 3].map((v, j) => v - c[k][j]));
      let x = e[0][1] * -e[2][2] + e[0][2] * e[2][1], y = e[0][2] * -e[2][0] + e[0][0] * e[2][2], z = e[0][0] * -e[2][1] + e[0][1] * e[2][0]; const l = Math.hypot(x, y, z);
      if (l < 1e-9) continue;
      x /= l; y /= l; z /= l;
      for (let k = 0; k < 3; k++) { // (each face counts by the angle it fills at the corner, so how it was cut into triangles does not matter)
        const a = e[k], b = e[(k + 2) % 3], w = Math.acos(Math.min(1, Math.max(-1, -(a[0] * b[0] + a[1] * b[1] + a[2] * b[2]) / (Math.hypot(...a) * Math.hypot(...b))))), i = f[t + k], key = place(c[k][0], c[k][1], c[k][2]);
        own[n][i * 3] += x * w; own[n][i * 3 + 1] += y * w; own[n][i * 3 + 2] += z * w;
        next.push(first.get(key) ?? -1); first.set(key, next.length - 1); faces.push(x, y, z, w);
      }
    }
  });
  return parts.map((part, n) => {
    const out = new Float32Array(part.vertices.length), mine = own[n];
    for (let i = 0; i < out.length / 3; i++) {
      let [x, y, z] = [mine[i * 3], mine[i * 3 + 1], mine[i * 3 + 2]]; const l = Math.hypot(x, y, z) || 1, r = [x / l, y / l, z / l]; x = y = z = 0;
      for (let k = first.get(place(at(part, i, 0), at(part, i, 1), at(part, i, 2))) ?? -1; k >= 0; k = next[k]) {
        const o = k * 4; if (faces[o] * r[0] + faces[o + 1] * r[1] + faces[o + 2] * r[2] > limit) { x += faces[o] * faces[o + 3]; y += faces[o + 1] * faces[o + 3]; z += faces[o + 2] * faces[o + 3]; }
      }
      const s = Math.hypot(x, y, z); out.set(s > 1e-9 ? [x / s, y / s, z / s] : r, i * 3);
    }
    return out;
  });
}
