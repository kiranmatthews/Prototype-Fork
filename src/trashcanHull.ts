import * as THREE from 'three';

// Pairs of opposing support planes follow the actual vertices, including the
// lid handle, tilted rim and every permanent crease. Y is first for floor seating.
const axes = [[0,1,0],[1,0,0],[0,0,1],[1,0,1],[1,0,-1],
  [1,1,0],[-1,1,0],[0,1,1],[0,1,-1]].map(a => new THREE.Vector3(...a).normalize());
const direction = new THREE.Vector3(), inverse = new THREE.Quaternion();
export interface CanDeck {
  forward: THREE.Vector3;
  length: number;
  width: number;
  centreY: number;
  halfY: number;
}
export interface CanContact { normal: THREE.Vector3; depth: number; time: number }

export class TrashcanHull {
  private low = new Float64Array(axes.length);
  private high = new Float64Array(axes.length);
  private priorLow = this.low.slice();
  private priorHigh = this.high.slice();
  private contact: CanContact = { normal: new THREE.Vector3(), depth: 0, time: 0 };

  get bottom(): number { return this.low[0]; }
  get top(): number { return this.high[0]; }
  center(out: THREE.Vector3): THREE.Vector3 {
    return out.set((this.low[1] + this.high[1]) / 2, (this.bottom + this.top) / 2, (this.low[2] + this.high[2]) / 2);
  }

  fit(mesh: THREE.Mesh, append = false): void {
    const points = mesh.geometry.getAttribute('position').array;
    inverse.copy(mesh.quaternion).invert();
    for (let i = 0; i < axes.length; i++) {
      direction.copy(axes[i]).applyQuaternion(inverse);
      const { x, y, z } = direction, offset = axes[i].dot(mesh.position);
      let lo = Infinity, hi = -Infinity;
      for (let k = 0; k < points.length; k += 3) {
        const d = x * points[k] + y * points[k+1] + z * points[k+2];
        if (d < lo) lo = d;
        if (d > hi) hi = d;
      }
      this.low[i] = append ? Math.min(this.low[i], lo + offset) : lo + offset;
      this.high[i] = append ? Math.max(this.high[i], hi + offset) : hi + offset;
    }
  }

  translate(x: number, y: number, z: number): void {
    for (let i = 0; i < axes.length; i++) {
      const n = axes[i], d = x*n.x + y*n.y + z*n.z;
      this.low[i] += d; this.high[i] += d;
    }
  }

  capture(): void { this.priorLow.set(this.low); this.priorHigh.set(this.high); }

  /** Sweep the upright rider against both poses, then separate along the entry face.
   * Traversing the whole can in one tick still returns the face the rider struck. */
  sweep(from: THREE.Vector3, to: THREE.Vector3, radius: number, height: number, deck?: CanDeck): CanContact | undefined {
    let entry = 0, exit = 1, nearest = -Infinity, face = 0, side = 1, endDepth = 0;
    for (let i = 0; i < axes.length; i++) {
      const n = axes[i], rider = radius * Math.hypot(n.x, n.z) + height * Math.abs(n.y);
      // The nose and tail reach well beyond the skater's feet, at deck height.
      const board = deck ? Math.hypot(deck.length * n.dot(deck.forward),
        deck.width * (n.x*deck.forward.z - n.z*deck.forward.x)) + deck.halfY * Math.abs(n.y) : 0;
      const a = n.dot(from), b = n.dot(to);
      for (let sign = 1; sign >= -1; sign -= 2) {
        const pad = deck ? Math.max(rider,board - sign*n.y*deck.centreY) : rider;
        const start = sign * a - (sign > 0 ? this.priorHigh[i] : -this.priorLow[i]) - pad;
        const end = sign * b - (sign > 0 ? this.high[i] : -this.low[i]) - pad;
        if (start > .002 && end > .002) return;
        if (start > 0 && start > end) {
          const t = start / (start - end);
          if (t > entry) { entry = t; face = i; side = sign; endDepth = -end; }
        } else if (start <= 0 && end > .002) {
          exit = Math.min(exit, -start / (end - start));
        }
        if (entry === 0 && start > nearest) { nearest = start; face = i; side = sign; endDepth = -end; }
        if (entry > exit) return;
      }
    }
    if (endDepth < -.002 || entry > 1) return;
    this.contact.normal.copy(axes[face]).multiplyScalar(side);
    this.contact.depth = Math.max(0, endDepth);
    this.contact.time = entry;
    return this.contact;
  }
}
