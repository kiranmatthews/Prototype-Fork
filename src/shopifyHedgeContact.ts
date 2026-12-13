import * as THREE from 'three';

// The archive samples a 20 cm field built from the individual leaf clumps
// and core triangles. Only effects read it. No guide belongs to the floor,
// wall, grind or camera queries.
const CELL = .2;
export class HedgeField {
  private readonly bounds = new THREE.Box3();
  private cards: {center: THREE.Vector3; radius: number; count: number; colour: number}[] = [];
  private triangles: {a: THREE.Vector3; b: THREE.Vector3; c: THREE.Vector3; colour: number}[] = [];
  private top = new Float32Array();
  private side = new Float32Array();
  private palette = new Uint8Array();
  private nx = 0;
  private nz = 0;
  inside = false;
  metres = 0;
  turns = 0;

  constructor(readonly box: THREE.Box3, readonly shaded: boolean) {}
  owns({x, y, z}: THREE.Vector3): boolean {
    const {min, max} = this.box;
    return x >= min.x - .05 && x <= max.x + .05 && z >= min.z - .05 && z <= max.z + .05 && y >= min.y - .25 && y <= max.y;
  }

  addCard(root: THREE.Vector3, radius: number, colour: number): void {
    const last = this.cards[this.cards.length - 1];
    if (last && last.center.distanceToSquared(root) < 1e-6) {
      last.radius += radius;
      last.count++;
    } else this.cards.push({center: root.clone(), radius, count: 1, colour});
  }
  addTriangle(position: THREE.BufferAttribute, i: number, j: number, k: number, colour: number): void {
    const at = (n: number) => new THREE.Vector3().fromBufferAttribute(position, n);
    const a = at(i), b = at(j), c = at(k);
    this.bounds.expandByPoint(a).expandByPoint(b).expandByPoint(c);
    this.triangles.push({a, b, c, colour});
  }
  finish(): void {
    const bounds = this.bounds;
    for (const card of this.cards) {
      card.radius *= .69 / (card.count * Math.SQRT2);
      bounds.union(new THREE.Box3().setFromCenterAndSize(card.center, new THREE.Vector3().setScalar(2 * card.radius)));
    }
    if (bounds.isEmpty()) return;
    const {min, max} = bounds;
    min.x -= 2 * CELL; min.z -= 2 * CELL; min.y = this.box.min.y - .15;
    const nx = this.nx = Math.ceil((max.x - min.x) / CELL) + 3;
    const nz = this.nz = Math.ceil((max.z - min.z) / CELL) + 3;
    const top = this.top = new Float32Array(nx * nz).fill(-Infinity);
    const palette = this.palette = new Uint8Array(nx * nz);
    const raster = (x0: number, z0: number, x1: number, z1: number, colour: number,
      height: (x: number, z: number) => number) => {
      const left = Math.ceil((x0 - min.x) / CELL), right = Math.floor((x1 - min.x) / CELL);
      const back = Math.floor((z1 - min.z) / CELL);
      for (let z = Math.ceil((z0 - min.z) / CELL); z <= back; z++) for (let x = left; x <= right; x++) {
        const y = height(min.x + x * CELL, min.z + z * CELL), k = z * nx + x;
        if (y > top[k]) { top[k] = y; palette[k] = colour; }
      }
    };
    for (const {center: c, radius: r, colour} of this.cards) {
      if (c.y + r <= this.box.min.y) continue;
      raster(c.x - r, c.z - r, c.x + r, c.z + r, colour,
        (x, z) => c.y + Math.sqrt(r*r - (x-c.x)**2 - (z-c.z)**2));
    }
    for (const {a, b, c, colour} of this.triangles) {
      const bx = b.x - a.x, bz = b.z - a.z, cx = c.x - a.x, cz = c.z - a.z;
      const determinant = bx * cz - cx * bz;
      if (Math.abs(determinant) < 1e-9) continue;
      raster(Math.min(a.x,b.x,c.x), Math.min(a.z,b.z,c.z), Math.max(a.x,b.x,c.x), Math.max(a.z,b.z,c.z), colour,
        (x, z) => {
          const u = ((x-a.x) * cz - (z-a.z) * cx) / determinant, v = ((z-a.z) * bx - (x-a.x) * bz) / determinant;
          return u >= 0 && v >= 0 && u + v <= 1 ? a.y + (b.y-a.y) * u + (c.y-a.y) * v : -Infinity;
        });
    }
    this.cards = []; this.triangles = [];
    // A nearest opposite cell always lies on the boundary. Extend the
    // top and colour out past that boundary so bilinear lookups stay finite.
    const filled = top.map(y => +(y > this.box.min.y));
    const edges: number[][] = [[], []];
    for (let k = 0; k < top.length; k++) {
      if (filled[k] !== filled[k-1] || filled[k] !== filled[k+1] || filled[k] !== filled[k-nx] || filled[k] !== filled[k+nx])
        edges[filled[k]].push(k);
    }
    if (!edges[1].length) { bounds.makeEmpty(); return; }
    this.side = new Float32Array(top.length);
    for (let k = 0; k < top.length; k++) {
      let nearest = 0, distance = Infinity;
      for (const j of edges[1 - filled[k]]) {
        const d = (k % nx - j % nx)**2 + (Math.floor(k / nx) - Math.floor(j / nx))**2;
        if (d < distance) { distance = d; nearest = j; }
      }
      this.side[k] = (Math.sqrt(distance) - .5) * CELL * (filled[k] ? 1 : -1);
      if (!filled[k]) { top[k] = top[nearest]; palette[k] = palette[nearest]; }
    }
    max.x = min.x + (nx - 1) * CELL; max.z = min.z + (nz - 1) * CELL;
    max.y += 2 * CELL;
  }

  colour(x: number, z: number): number {
    const {min} = this.bounds;
    const col = THREE.MathUtils.clamp(Math.round((x - min.x) / CELL), 0, this.nx - 1);
    const row = THREE.MathUtils.clamp(Math.round((z - min.z) / CELL), 0, this.nz - 1);
    return this.palette[row * this.nx + col];
  }

  /** Positive inside. Return the nearest point on the leaves for the burst. */
  depth(at: THREE.Vector3, surface: THREE.Vector3): number {
    if (!this.inside && !this.bounds.containsPoint(at)) return -Infinity;
    const {min} = this.bounds;
    const gx = (at.x - min.x) / CELL, gz = (at.z - min.z) / CELL;
    const x = THREE.MathUtils.clamp(gx, 0, this.nx - 1.0001), z = THREE.MathUtils.clamp(gz, 0, this.nz - 1.0001);
    const a = Math.floor(x) + Math.floor(z) * this.nx, b = a + 1, c = a + this.nx, d = c + 1;
    const u = x % 1, v = z % 1, mix = THREE.MathUtils.lerp;
    const sample = (t: Float32Array) => mix(mix(t[a], t[b], u), mix(t[c], t[d], u), v);
    const dx = (t: Float32Array) => mix(t[b]-t[a], t[d]-t[c], v);
    const dz = (t: Float32Array) => mix(t[c]-t[a], t[d]-t[b], u);
    const side = sample(this.side) - CELL * (Math.abs(x-gx) + Math.abs(z-gz));
    surface.set(-dx(this.top), CELL, -dz(this.top)).normalize();
    const top = (sample(this.top) - at.y) * surface.y;
    if (side <= top) {
      surface.set(-dx(this.side), 0, -dz(this.side)).normalize();
      if (!surface.lengthSq()) surface.y = 1;
    }
    surface.multiplyScalar(Math.min(top, side)).add(at);
    return Math.min(side, top, at.y - min.y);
  }
}
