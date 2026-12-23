import * as THREE from 'three';

// What everything sculpted beside that road is made with.

const lerp = THREE.MathUtils.lerp, clamp = THREE.MathUtils.clamp;
export const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const hash = (a: number, b = 0): number => { const s = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return s - Math.floor(s); };
/** Rough ground for the sculpted things: value noise on a grid. */
export const noise = (x: number, y: number, z = 0): number => {
  const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k, s = (t: number): number => t * t * (3 - 2 * t), at = (a: number, b: number, c: number): number => hash(i + a + (k + c) * 57, j + b);
  const q = (c: number): number => lerp(lerp(at(0, 0, c), at(1, 0, c), s(f)), lerp(at(0, 1, c), at(1, 1, c), s(f)), s(g)); return lerp(q(0), q(1), s(h));
};
/** Every face its own flat facet, for rock and leaves. */
export const facets = (g: THREE.BufferGeometry): THREE.BufferGeometry => { const f = g.index ? g.toNonIndexed() : g; f.computeVertexNormals(); return f; };
export const shove = (g: THREE.BufferGeometry, by: (p: THREE.Vector3) => void): THREE.BufferGeometry => { const a = g.getAttribute('position') as THREE.BufferAttribute; for (let i = 0; i < a.count; i++) { _v.fromBufferAttribute(a, i); by(_v); a.setXYZ(i, _v.x, _v.y, _v.z); } return g; };
const _v = new THREE.Vector3();
