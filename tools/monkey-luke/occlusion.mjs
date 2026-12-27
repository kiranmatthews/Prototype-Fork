// Bake short-range contact at the fitted vertices. Cosine-weighted Fibonacci hemisphere,
// a smooth rolloff to the search radius and a fixed sample pattern for repeatable exports.
import { readFileSync } from 'node:fs';
import { BufferAttribute, BufferGeometry, DoubleSide, Ray, Vector3 } from 'three';
import { MeshBVH } from 'three-mesh-bvh';

const bytes = readFileSync(0);
const count = bytes.readUInt32LE(0), faces = bytes.readUInt32LE(4);
const size = bytes.readFloatLE(8), samples = bytes.readUInt32LE(12);
const data = new Float32Array(bytes.buffer, bytes.byteOffset + 16, count * 6);
const geom = new BufferGeometry();
geom.setAttribute('position', new BufferAttribute(data.subarray(0, count * 3), 3));
geom.setIndex(new BufferAttribute(new Uint32Array(bytes.buffer, bytes.byteOffset + 16 + count * 24, faces * 3), 1));
const tree = new MeshBVH(geom);
const n = new Vector3(), x = new Vector3(), y = new Vector3(), ray = new Ray();
const out = new Float32Array(count);
const directions = Array.from({length: samples}, (_, i) => {
  const r = Math.sqrt((i + .5) / samples), t = i * Math.PI * (Math.sqrt(5) - 1);
  return [r * Math.cos(t), r * Math.sin(t), Math.sqrt(1 - r * r)];
});

for (let i = 0; i < count; i++) {
  n.fromArray(data, (count + i) * 3);
  if (n.lengthSq() < .5) continue;
  x.set(0, 1, 0);
  if (Math.abs(n.y) > .9) x.set(0, 0, 1);
  x.cross(n).normalize();
  y.crossVectors(n, x);
  ray.origin.fromArray(data, i * 3).addScaledVector(n, .006);
  let occ = 0;
  for (const [a, b, c] of directions) {
    ray.direction.copy(n).multiplyScalar(c).addScaledVector(x, a).addScaledVector(y, b);
    const hit = tree.raycastFirst(ray, DoubleSide, .006, size);
    if (hit) occ += 1 - Math.sqrt(hit.distance / size);
  }
  out[i] = occ / samples;
}
process.stdout.write(new Uint8Array(out.buffer));
