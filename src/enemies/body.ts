import type { Bone, Box3 } from 'three';
import type { Form, XYZ } from './proxy';
import type { RigKind } from './types';

/** The broad box and the counter volumes stay independent of a future
 * skin. Keep the original proxy solids on the bones as damage limits.
 * Only a possible body hit pays for a pose query. No vertex sampling or
 * matrix inversion is needed, including on a compressed or folded limb. */
export function needsBodyFit(kind: RigKind): boolean {
  switch (kind) {
    case 'grunt': case 'slider': case 'shutters': case 'duelist': case 'intercept':
    case 'bounder': case 'press': case 'pounce': case 'turtle': case 'stompOnly':
    case 'sentry': case 'burst': case 'mortar': case 'disc': case 'seeker':
    case 'swoop': case 'airlane': case 'antiAir':
      return true;
    default: return false;
  }
}

type Solid = {
  joint: Bone;
  form: Form;
  x: number; y: number; z: number;
  a: number; b: number; c: number;
  cos: number; sin: number;
};

/** Support radius of the posed solid along a world axis expressed in
 * joint space. The local pitch is baked into the bind shape on the rig. */
function radius(s: Solid, x: number, y: number, z: number): number {
  const u = x * s.a;
  const v = (s.cos * y + s.sin * z) * s.b;
  const w = (s.cos * z - s.sin * y) * s.c;
  if (s.form === 'box') return Math.abs(u) + Math.abs(v) + Math.abs(w);
  if (s.form === 'round') return Math.sqrt(u*u + v*v + w*w);
  const ring = Math.sqrt(u*u + w*w);
  // A tip's base is at -b, so the two opposing supports differ.
  return s.form === 'tip' ? Math.max(v, ring - v) : ring + Math.abs(v);
}

function outsideEdge(s: Solid, m: readonly number[], x: number, z: number, w: number, d: number,
  edgeX: number, edgeZ: number): boolean {
  // The normal (-edgeZ, edgeX) doesn't need to be a unit vector.
  const separation = Math.abs(z*edgeX - x*edgeZ) - w*Math.abs(edgeZ) - d*Math.abs(edgeX);
  return separation > 0 && separation > radius(s, m[2]*edgeX-m[0]*edgeZ,
    m[6]*edgeX-m[4]*edgeZ, m[10]*edgeX-m[8]*edgeZ);
}

export class PosedBody {
  private readonly solids: Solid[] = [];

  add(joint: Bone, form: Form, size: XYZ, [x,y,z]: XYZ, pitch: number): void {
    this.solids.push({joint, form, x,y,z, a:size[0]/2,b:size[1]/2,c:size[2]/2,
      cos:Math.cos(pitch),sin:Math.sin(pitch)});
  }

  overlaps(root: Bone, hurt: Box3): boolean {
    const {min,max} = hurt;
    const x = (min.x + max.x)/2, y = (min.y + max.y)/2, z = (min.z + max.z)/2;
    const w = (max.x - min.x)/2, h = (max.y - min.y)/2, d = (max.z - min.z)/2;
    root.updateWorldMatrix(true, true);
    for (const s of this.solids) {
      const m = s.joint.matrixWorld.elements;
      const dy = y - (m[1]*s.x + m[5]*s.y + m[9]*s.z + m[13]);
      const sy = dy < 0 ? -1 : 1;
      if (Math.abs(dy) > h + radius(s,sy*m[1],sy*m[5],sy*m[9])) continue;
      const dx = x - (m[0]*s.x + m[4]*s.y + m[8]*s.z + m[12]);
      const sx = dx < 0 ? -1 : 1;
      if (Math.abs(dx) > w + radius(s,sx*m[0],sx*m[4],sx*m[8])) continue;
      const dz = z - (m[2]*s.x + m[6]*s.y + m[10]*s.z + m[14]);
      const sz = dz < 0 ? -1 : 1;
      if (Math.abs(dz) > d + radius(s,sz*m[2],sz*m[6],sz*m[10])) continue;

      // A turning rectangular plate can keep a corner of its world
      // bounds well outside the skin. Also test the projected edges of
      // its footprint. This works when two stretched joints introduce
      // shear, since it uses the transformed edge, not an inverse.
      if (s.form === 'box' && (
        outsideEdge(s, m, dx,dz,w,d, m[0],m[2]) ||
        outsideEdge(s, m, dx,dz,w,d, m[4]*s.cos+m[8]*s.sin,m[6]*s.cos+m[10]*s.sin) ||
        outsideEdge(s, m, dx,dz,w,d, m[8]*s.cos-m[4]*s.sin,m[10]*s.cos-m[6]*s.sin)
      )) continue;

      // Cut the empty corners of the axis bounds. Project along the
      // vector from this part to the nearest point on the vulnerable
      // core. Its squared length avoids normalising a zero vector.
      const u = sx * Math.max(0,Math.abs(dx)-w);
      const v = sy * Math.max(0,Math.abs(dy)-h);
      const q = sz * Math.max(0,Math.abs(dz)-d);
      if (u*u + v*v + q*q <= radius(s,
        u*m[0] + v*m[1] + q*m[2], u*m[4] + v*m[5] + q*m[6], u*m[8] + v*m[9] + q*m[10])) return true;
    }
    return false;
  }
}
