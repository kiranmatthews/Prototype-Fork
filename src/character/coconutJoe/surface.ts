import * as THREE from 'three';
import type { Face } from './controls';

export const enum Paint {
  Coir, Void, Lip, Brow, Hair, Bone, Twist, Tuft, Cut,
}

export interface Deformation {
  face: Face;
  squash: number;
  bend: number;
  sway: number;
  spring: number;
}

export interface Region {
  name: string;
  first: number;
  count: number;
  cols: number;
  rows: number;
  indexOffset: number;
  indexCount: number;
}

/**
 * One opaque surface per character. A patch is a quad grid, the last row
 * and column inclusive. The retopology is fixed. Sample the moving shell
 * in the husk's original chart so a column following a lid doesn't drag
 * the grain on the forehead. The lips, tufts and rope have local UVs.
 */
export class Surface {
  readonly geometry = new THREE.BufferGeometry();
  readonly regions: Region[] = [];
  private readonly patches: ((pose: Deformation) => void)[] = [];
  private readonly joins: number[][] = [];
  private readonly faces: number[] = [];
  private count = 0;
  private painted = 0;
  private rest = true;
  private position!: THREE.BufferAttribute;
  private normal!: THREE.BufferAttribute;
  private uv!: THREE.BufferAttribute;
  private paint!: THREE.BufferAttribute;

  patch(name: string, cols: number, rows: number, material: Paint,
    evaluate: (pose: Deformation, put: Put) => void, reverse = false) {
    const first = this.count, stride = cols + 1, count = stride*(rows+1);
    this.count += count;
    const moving = material === Paint.Coir || material === Paint.Lip;
    if (moving) this.painted = this.count;
    const indexOffset = this.faces.length;
    for (let j = 0; j < rows; ++j) for (let i = 0; i < cols; ++i) {
      const a = first+j*stride+i, b = a+1, c = b+stride, d = a+stride;
      if (reverse) this.faces.push(a,d,b,b,d,c);
      else this.faces.push(a,b,d,b,c,d);
    }
    this.regions.push({name, first, count, cols, rows, indexOffset, indexCount: this.faces.length - indexOffset});
    const put: Put = (i, j, x, y, z, u, v, light = 1, detail = 0, accent = 0) => {
      const k = first+j*stride+i;
      this.position.setXYZ(k, x, y, z);
      if (this.rest || moving) {
        this.uv.setXY(k, u, v);
        this.paint.setXYZW(k, material, light, detail, accent);
      }
    };
    this.patches.push(pose => evaluate(pose, put));
    return first;
  }

  finish(neutral: Deformation) {
    const {geometry, count} = this;
    this.position = new THREE.BufferAttribute(new Float32Array(count*3), 3).setUsage(THREE.DynamicDrawUsage);
    this.uv = new THREE.BufferAttribute(new Float32Array(count*2), 2).setUsage(THREE.DynamicDrawUsage);
    this.paint = new THREE.BufferAttribute(new Float32Array(count*4), 4).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('position', this.position);
    geometry.setAttribute('uv', this.uv);
    geometry.setAttribute('paint', this.paint);
    geometry.boundingSphere = new THREE.Sphere(new THREE.Vector3(0,.5,0), 2.25);
    for (const evaluate of this.patches) evaluate(neutral);
    this.rest = false;

    // Unify the two sides of a UV seam for lighting. A material boundary,
    // e.g. the cut through the shell, keeps its intentionally crisp edge.
    const weld = new Map<string, number[]>();
    const point = new THREE.Vector3();
    for (let i=0; i<count; i++) {
      point.fromBufferAttribute(this.position, i).multiplyScalar(1e5).round();
      const key = this.paint.getX(i) + ':' + point.toArray().join(',');
      const existing = weld.get(key);
      if (existing) existing.push(i);
      else weld.set(key, [i]);
    }
    const shared = new Uint32Array(count);
    for (const joint of weld.values()) {
      if (joint.length > 1) this.joins.push(joint);
      for (const i of joint) shared[i] = joint[0];
    }
    // Poles, socket corners and pointed tips are fans. Keep their UV
    // splits but drop the unneeded half of each collapsed grid cell.
    // Do this once at rest, never by testing a blinking or speaking pose.
    const triangles: number[] = [];
    for (const patch of this.regions) {
      const start = triangles.length;
      for (let i=patch.indexOffset; i<patch.indexOffset+patch.indexCount; i+=3) {
        const a = this.faces[i], b = this.faces[i+1], c = this.faces[i+2];
        if (shared[a] !== shared[b] && shared[b] !== shared[c] && shared[c] !== shared[a]) {
          triangles.push(a,b,c);
        }
      }
      patch.indexOffset = start;
      patch.indexCount = triangles.length-start;
    }
    this.faces.length = 0;
    geometry.setIndex(triangles);
    this.normal = new THREE.BufferAttribute(new Float32Array(count*3), 3).setUsage(THREE.DynamicDrawUsage);
    geometry.setAttribute('normal', this.normal);
    this.normals();
  }

  apply(pose: Deformation) {
    for (const evaluate of this.patches) evaluate(pose);
    this.position.needsUpdate = true;
    // All the strand and accessory charts after the lips are static.
    this.uv.clearUpdateRanges();
    this.uv.addUpdateRange(0, 2*this.painted);
    this.uv.needsUpdate = true;
    this.paint.clearUpdateRanges();
    this.paint.addUpdateRange(0, 4*this.painted);
    this.paint.needsUpdate = true;
    this.normals();
  }

  private normals() {
    // The buffers are contiguous and the index never changes. Accumulate
    // area-weighted normals directly, then smooth matching seam copies.
    const n = this.normal;
    const p = this.position.array, sum = n.array, faces = this.geometry.index!.array;
    sum.fill(0);
    for (let i = 0; i < faces.length; i += 3) {
      const a = 3*faces[i], b = 3*faces[i+1], c = 3*faces[i+2];
      const cx = p[c]-p[b], cy = p[c+1]-p[b+1], cz = p[c+2]-p[b+2];
      const ax = p[a]-p[b], ay = p[a+1]-p[b+1], az = p[a+2]-p[b+2];
      const x = cy*az-cz*ay, y = cz*ax-cx*az, z = cx*ay-cy*ax;
      sum[a] += x; sum[a+1] += y; sum[a+2] += z;
      sum[b] += x; sum[b+1] += y; sum[b+2] += z;
      sum[c] += x; sum[c+1] += y; sum[c+2] += z;
    }
    for (let i = 0; i < sum.length; i += 3) {
      const x = sum[i], y = sum[i+1], z = sum[i+2];
      const s = 1/(Math.sqrt(x*x + y*y + z*z) || 1);
      sum[i] = x*s; sum[i+1] = y*s; sum[i+2] = z*s;
    }
    n.needsUpdate = true;
    for (const joint of this.joins) {
      let x = 0, y = 0, z = 0;
      for (const i of joint) { x += n.getX(i); y += n.getY(i); z += n.getZ(i); }
      const length = Math.sqrt(x*x + y*y + z*z) || 1;
      for (const i of joint) n.setXYZ(i, x/length, y/length, z/length);
    }
  }
}

export type Put = (i:number, j:number, x:number, y:number, z:number, u:number, v:number,
  light?:number, detail?:number, accent?:number) => void;
