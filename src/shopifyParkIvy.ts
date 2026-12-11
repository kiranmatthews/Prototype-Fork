import * as THREE from 'three';

// The ivy of the archived Shopify skate build's beach, read from the file that
// build grows it from (its World chunk: zet and Bet read "ivy.bin"; Ket, Uet
// and Yet lay its leaves and stems). The file is a header and three blocks:
// how many points each strand has, the strands' points (where, which way the
// wall faces, how thick), and the leaves (where, facing, pointing, how long
// and wide, which green and shape, how far the tip may flutter), every number
// packed small. The leaves are drawn as one mesh of cards cut out by the
// archive's own sheet of leaf shapes, each an ink line of its own, and moved
// in its wind by the park's shaders (PARK_LEAF in shopifyParkShaders.ts); the
// stems as one mesh of ribbons in the archive's stem green.

const MAGIC = 'IVY1', VERSION = 8, POINT_BYTES = 9, LEAF_BYTES = 14;
/** What a unit of a point's thickness, a leaf's length and its sway is, in metres. */
const THICK = 25e-5, LONG = .005, SWAY = .001;
/** The archive's leaf greens (its Het) and stem green (o9). */
export const IVY_LEAF_COLOURS = ['#5a8a45', '#4c7a3f', '#7fae5a', '#7fae5a'] as const;
const STEM = {color: '#4f7d3c', shade: '#335a2a'} as const;

/** The ivy's two shapes, in the park's own metres. */
export interface ShopifyIvy { leaves: THREE.BufferGeometry; stems: THREE.BufferGeometry; leafCount: number; strandCount: number }

/** A direction packed as two bytes (an octahedral map: a9). */
function unpack(a: number, b: number, out: Float32Array, at: number): void {
  let x = a / 127, y = b / 127;
  const z = 1 - Math.abs(x) - Math.abs(y);
  if (z < 0) { const e = x; x = (1 - Math.abs(y)) * Math.sign(e || 1); y = (1 - Math.abs(e)) * Math.sign(y || 1); }
  const n = Math.hypot(x, y, z) || 1;
  out[at] = x / n; out[at + 1] = y / n; out[at + 2] = z / n;
}

/** Reads the archive's ivy file (gzipped or not); null if it is not one this reads. */
export async function readShopifyIvy(buffer: ArrayBuffer, surface: (leaf: number) => number[]): Promise<ShopifyIvy | null> {
  let bytes = new Uint8Array(buffer);
  if (bytes.length > 2 && bytes[0] === 31 && bytes[1] === 139) {
    buffer = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
    bytes = new Uint8Array(buffer);
  }
  if (new TextDecoder().decode(bytes.subarray(0, 4)) !== MAGIC) return null;
  const view = new DataView(buffer), length = view.getUint32(4, true);
  const head = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + length))) as {version: number; origin: number[]; scale: number[];
    blocks: {strands: number; points: number; leaves: number; countsAt: number; pointsAt: number; leavesAt: number}};
  if (head.version !== VERSION) return null;
  const {origin, scale, blocks} = head;
  // The strands' points.
  const where = new Float32Array(blocks.points * 3), facing = new Float32Array(blocks.points * 3), thick = new Float32Array(blocks.points);
  for (let i = 0; i < blocks.points; i++) {
    const at = blocks.pointsAt + i * POINT_BYTES;
    for (let k = 0; k < 3; k++) where[i * 3 + k] = origin[k] + view.getUint16(at + k * 2, true) * scale[k];
    unpack(view.getInt8(at + 6), view.getInt8(at + 7), facing, i * 3);
    thick[i] = view.getUint8(at + 8) * THICK;
  }
  const counts: number[] = [];
  for (let i = 0; i < blocks.strands; i++) counts.push(view.getUint16(blocks.countsAt + i * 2, true));
  // The leaves (Ket, Uet): a card from its foot out along where it points, as wide as its share of its length.
  const n = blocks.leaves, position = new Float32Array(n * 12), normal = new Float32Array(n * 12), uv = new Float32Array(n * 8);
  const leaf = new Float32Array(n * 16), sway = new Float32Array(n * 4), ink = new Uint8Array(n * 16), index = new Uint32Array(n * 6);
  const nrm = new Float32Array(3), tan = new Float32Array(3);
  for (let i = 0; i < n; i++) {
    const at = blocks.leavesAt + i * LEAF_BYTES;
    const x = origin[0] + view.getUint16(at, true) * scale[0], y = origin[1] + view.getUint16(at + 2, true) * scale[1];
    const z = origin[2] + view.getUint16(at + 4, true) * scale[2];
    unpack(view.getInt8(at + 6), view.getInt8(at + 7), nrm, 0); unpack(view.getInt8(at + 8), view.getInt8(at + 9), tan, 0);
    const long = view.getUint8(at + 10) * LONG, wide = view.getUint8(at + 11) / 100, look = view.getUint8(at + 12);
    const tip = view.getUint8(at + 13) * SWAY;
    const dot = tan[0] * nrm[0] + tan[1] * nrm[1] + tan[2] * nrm[2];
    let ox = tan[0] - dot * nrm[0], oy = tan[1] - dot * nrm[1], oz = tan[2] - dot * nrm[2];
    const ol = Math.hypot(ox, oy, oz) || 1; ox /= ol; oy /= ol; oz /= ol;
    const sx = nrm[1] * oz - nrm[2] * oy, sy = nrm[2] * ox - nrm[0] * oz, sz = nrm[0] * oy - nrm[1] * ox;
    const half = wide * long / 2, tx = x + ox * long, ty = y + oy * long, tz = z + oz * long;
    const corners = [[x - sx * half, y - sy * half, z - sz * half, -1, 0], [x + sx * half, y + sy * half, z + sz * half, 1, 0],
      [tx + sx * half, ty + sy * half, tz + sz * half, 1, 1], [tx - sx * half, ty - sy * half, tz - sz * half, -1, 1]];
    const colour = surface(i);
    corners.forEach(([px, py, pz, u, v], k) => {
      const vtx = i * 4 + k;
      position.set([px, py, pz], vtx * 3); normal.set(nrm, vtx * 3); uv.set([u, v], vtx * 2);
      leaf.set([look & 3, look >> 4, v, i], vtx * 4); sway[vtx] = tip * v;
      ink.set([colour[0], colour[1], colour[2], 255], vtx * 4);
    });
    index.set([0, 2, 1, 0, 3, 2].map(k => i * 4 + k), i * 6);
  }
  const leaves = new THREE.BufferGeometry();
  leaves.setAttribute('position', new THREE.BufferAttribute(position, 3));
  leaves.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  leaves.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  leaves.setAttribute('_leaf', new THREE.BufferAttribute(leaf, 4));
  leaves.setAttribute('_leaf_sway', new THREE.BufferAttribute(sway, 1));
  leaves.setAttribute('color_1', new THREE.BufferAttribute(ink, 4, true));
  leaves.setIndex(new THREE.BufferAttribute(index, 1));
  leaves.computeBoundingSphere();
  return {leaves, stems: stems(where, facing, thick, counts), leafCount: n, strandCount: counts.length};
}

/** The strands as ribbons along the wall (Yet), each as thick as its points, in the archive's stem green. */
function stems(where: Float32Array, facing: Float32Array, thick: Float32Array, counts: readonly number[]): THREE.BufferGeometry {
  const total = where.length / 3, position = new Float32Array(total * 6), normal = new Float32Array(total * 6);
  const uv = new Float32Array(total * 4), colour = new Float32Array(total * 6), index: number[] = [];
  const green = new THREE.Color(STEM.shade).lerp(new THREE.Color(STEM.color), .6);
  let first = 0;
  for (const count of counts) {
    let run = 0;
    for (let l = 0; l < count; l++) {
      const p = first + l, a = first + Math.max(0, l - 1), b = first + Math.min(count - 1, l + 1);
      let dx = where[b * 3] - where[a * 3], dy = where[b * 3 + 1] - where[a * 3 + 1], dz = where[b * 3 + 2] - where[a * 3 + 2];
      const dl = Math.hypot(dx, dy, dz) || 1; dx /= dl; dy /= dl; dz /= dl;
      const nx = facing[p * 3], ny = facing[p * 3 + 1], nz = facing[p * 3 + 2];
      let sx = dy * nz - dz * ny, sy = dz * nx - dx * nz, sz = dx * ny - dy * nx, sl = Math.hypot(sx, sy, sz);
      if (sl < 1e-4) { sx = -dz; sy = 0; sz = dx; sl = Math.hypot(sx, sz); if (sl < 1e-4) { sx = 1; sl = 1; } }
      sx /= sl; sy /= sl; sz /= sl;
      if (l > 0) run += Math.hypot(where[p * 3] - where[(p - 1) * 3], where[p * 3 + 1] - where[(p - 1) * 3 + 1], where[p * 3 + 2] - where[(p - 1) * 3 + 2]);
      const half = thick[p] / 2;
      for (let t = 0; t < 2; t++) {
        const o = t === 0 ? -1 : 1, v = p * 2 + t;
        position.set([where[p * 3] + sx * half * o, where[p * 3 + 1] + sy * half * o, where[p * 3 + 2] + sz * half * o], v * 3);
        normal.set([nx, ny, nz], v * 3); uv.set([o, run], v * 2); colour.set([green.r, green.g, green.b], v * 3);
      }
      if (l > 0) { const e = (p - 1) * 2, f = p * 2; index.push(e, e + 1, f + 1, e, f + 1, f); }
    }
    first += count;
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(position, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normal, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  geometry.setAttribute('_uber_color', new THREE.BufferAttribute(colour, 3));
  geometry.setIndex(index);
  geometry.computeBoundingSphere();
  return geometry;
}
