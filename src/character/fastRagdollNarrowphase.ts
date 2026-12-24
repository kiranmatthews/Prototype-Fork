import {
  Body,
  Box,
  Shape,
  Sphere,
  type ContactEquation,
  type ContactMaterial,
  type FrictionEquation,
  type Narrowphase,
  type World,
} from 'cannon-es';
import { BailPatchMesh } from './bailScenery';
import { BAIL_RAIL_BODIES } from './skaterRagdoll';

const TYPE_SPHERE = Shape.types.SPHERE;
const TYPE_BOX = Shape.types.BOX;
const TYPE_TRIMESH = Shape.types.TRIMESH;
/** Ground that is solid below (BailPatchMesh.solidBelow): how deep under it a part is still found, how much of that
 * is made up at once (all of it in one step would shoot him out), and how far up a face must look to be ground. */
const UNDER = { deep: 0.45, sink: 0.05, up: 0.2 } as const;

interface CachedBodySpheres {
  stamp: number;
  count: number;
  centers: Float64Array;
  radii: Float64Array;
  minX: number;
  minY: number;
  minZ: number;
  maxX: number;
  maxY: number;
  maxZ: number;
}

interface NarrowphaseInternal extends Narrowphase {
  contactPointPool: ContactEquation[];
  frictionEquationPool: FrictionEquation[];
  result: ContactEquation[];
  frictionResult: FrictionEquation[];
  currentContactMaterial: ContactMaterial;
  createContactEquation(
    bi: Body,
    bj: Body,
    si: Shape,
    sj: Shape,
    overrideShapeA?: Shape,
    overrideShapeB?: Shape,
  ): ContactEquation;
  createFrictionEquationsFromContact(contactEquation: ContactEquation, outArray: FrictionEquation[]): boolean;
}

// Module-level scratch buffers for coplanar triangle contact merging per (sphere, BailPatchMesh) pair.
const MAX_MERGED_CONTACTS = 8;
const mcNx = new Float64Array(MAX_MERGED_CONTACTS);
const mcNy = new Float64Array(MAX_MERGED_CONTACTS);
const mcNz = new Float64Array(MAX_MERGED_CONTACTS);
const mcCx = new Float64Array(MAX_MERGED_CONTACTS);
const mcCy = new Float64Array(MAX_MERGED_CONTACTS);
const mcCz = new Float64Array(MAX_MERGED_CONTACTS);
const mcDepth = new Float64Array(MAX_MERGED_CONTACTS);

const fallbackP1: Body[] = new Array(1);
const fallbackP2: Body[] = new Array(1);

// Closest point on triangle ABC to point P (Christer Ericson, Real-Time Collision Detection §5.1.5).
// Result written to module-level cpX, cpY, cpZ to keep zero allocations.
let cpX = 0;
let cpY = 0;
let cpZ = 0;

// A triangle with no area (two corners in one place, or all three on a line: the
// tapered ends of the boardwalk's rope lashings have four) is only its edges.
// Ericson's regions divide by an edge's squared length or by the area, 0/0 for
// such a triangle; this finds the nearest point of its three edges instead.
function closestPointOnTriangleEdges(
  px: number,
  py: number,
  pz: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number,
): void {
  let best = Infinity;
  for (let edge = 0; edge < 3; edge++) {
    const sx = edge === 0 ? ax : edge === 1 ? bx : cx;
    const sy = edge === 0 ? ay : edge === 1 ? by : cy;
    const sz = edge === 0 ? az : edge === 1 ? bz : cz;
    const ex = edge === 0 ? bx : edge === 1 ? cx : ax;
    const ey = edge === 0 ? by : edge === 1 ? cy : ay;
    const ez = edge === 0 ? bz : edge === 1 ? cz : az;
    const dx = ex - sx, dy = ey - sy, dz = ez - sz;
    const lengthSq = dx * dx + dy * dy + dz * dz;
    let t = lengthSq > 0 ? ((px - sx) * dx + (py - sy) * dy + (pz - sz) * dz) / lengthSq : 0;
    t = t < 0 ? 0 : t > 1 ? 1 : t;
    const qx = sx + t * dx, qy = sy + t * dy, qz = sz + t * dz;
    const ox = px - qx, oy = py - qy, oz = pz - qz;
    const distSq = ox * ox + oy * oy + oz * oz;
    if (distSq < best) {
      best = distSq;
      cpX = qx; cpY = qy; cpZ = qz;
    }
  }
}

function closestPointOnTriangle(
  px: number,
  py: number,
  pz: number,
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number,
): void {
  const abx = bx - ax, aby = by - ay, abz = bz - az;
  const acx = cx - ax, acy = cy - ay, acz = cz - az;
  const apx = px - ax, apy = py - ay, apz = pz - az;

  const d1 = abx * apx + aby * apy + abz * apz;
  const d2 = acx * apx + acy * apy + acz * apz;
  if (d1 <= 0 && d2 <= 0) {
    cpX = ax; cpY = ay; cpZ = az;
    return;
  }

  const bpx = px - bx, bpy = py - by, bpz = pz - bz;
  const d3 = abx * bpx + aby * bpy + abz * bpz;
  const d4 = acx * bpx + acy * bpy + acz * bpz;
  if (d3 >= 0 && d4 <= d3) {
    cpX = bx; cpY = by; cpZ = bz;
    return;
  }

  // Each region's division below is by a squared edge length or by the area; it
  // is zero only for a triangle without area, which goes to its edges instead.
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) {
    const edgeSq = d1 - d3;
    if (!(edgeSq > 0)) {
      closestPointOnTriangleEdges(px, py, pz, ax, ay, az, bx, by, bz, cx, cy, cz);
      return;
    }
    const v = d1 / edgeSq;
    cpX = ax + v * abx; cpY = ay + v * aby; cpZ = az + v * abz;
    return;
  }

  const cpx = px - cx, cpy = py - cy, cpz = pz - cz;
  const d5 = abx * cpx + aby * cpy + abz * cpz;
  const d6 = acx * cpx + acy * cpy + acz * cpz;
  if (d6 >= 0 && d5 <= d6) {
    cpX = cx; cpY = cy; cpZ = cz;
    return;
  }

  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) {
    const edgeSq = d2 - d6;
    if (!(edgeSq > 0)) {
      closestPointOnTriangleEdges(px, py, pz, ax, ay, az, bx, by, bz, cx, cy, cz);
      return;
    }
    const w = d2 / edgeSq;
    cpX = ax + w * acx; cpY = ay + w * acy; cpZ = az + w * acz;
    return;
  }

  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
    const edgeSq = d4 - d3 + (d5 - d6);
    if (!(edgeSq > 0)) {
      closestPointOnTriangleEdges(px, py, pz, ax, ay, az, bx, by, bz, cx, cy, cz);
      return;
    }
    const w = (d4 - d3) / edgeSq;
    cpX = bx + w * (cx - bx); cpY = by + w * (cy - by); cpZ = bz + w * (cz - bz);
    return;
  }

  const area = va + vb + vc;
  if (!(area > 0)) {
    closestPointOnTriangleEdges(px, py, pz, ax, ay, az, bx, by, bz, cx, cy, cz);
    return;
  }
  const denom = 1 / area;
  const v = vb * denom;
  const w = vc * denom;
  cpX = ax + abx * v + acx * w;
  cpY = ay + aby * v + acy * w;
  cpZ = az + abz * v + acz * w;
}

/** Whether a place on the map lies inside a triangle seen from above. */
function straightBelow(x: number, z: number, pts: ArrayLike<number>, a: number, b: number, c: number): boolean {
  const ax = pts[a] - x, az = pts[a + 2] - z, bx = pts[b] - x, bz = pts[b + 2] - z, cx = pts[c] - x, cz = pts[c + 2] - z;
  const p = ax * bz - az * bx, q = bx * cz - bz * cx, r = cx * az - cz * ax;
  return p >= 0 && q >= 0 && r >= 0 || p <= 0 && q <= 0 && r <= 0;
}

/**
 * Replaces Cannon-es's generic narrowphase on a ragdoll World with a specialized
 * zero-allocation scalar narrowphase for Sphere-Sphere, Sphere-Box, and
 * Sphere-BailPatchMesh pairs. Preserves Cannon's exact ContactEquation sign
 * convention (ni points out of the sphere toward the other shape) and falls back
 * to Cannon's stock narrowphase for any other shape combination.
 */
export function installFastRagdollNarrowphase(world: World): void {
  const np = world.narrowphase as NarrowphaseInternal;
  const fallbackGetContacts = np.getContacts.bind(np);
  const sphereCache = new WeakMap<Body, CachedBodySpheres>();
  let substepStamp = 0;

  function isAllSpheres(body: Body): boolean {
    const shapes = body.shapes;
    const n = shapes.length;
    if (n === 0) return false;
    for (let i = 0; i < n; i++) {
      if (shapes[i].type !== TYPE_SPHERE) return false;
    }
    return true;
  }

  function getBodySpheres(body: Body): CachedBodySpheres {
    let cached = sphereCache.get(body);
    const shapes = body.shapes;
    const n = shapes.length;
    if (!cached || cached.count !== n) {
      cached = {
        stamp: -1,
        count: n,
        centers: new Float64Array(n * 3),
        radii: new Float64Array(n),
        minX: 0,
        minY: 0,
        minZ: 0,
        maxX: 0,
        maxY: 0,
        maxZ: 0,
      };
      for (let i = 0; i < n; i++) cached.radii[i] = (shapes[i] as Sphere).radius;
      sphereCache.set(body, cached);
    }
    if (cached.stamp === substepStamp) return cached;
    cached.stamp = substepStamp;

    const px = body.position.x, py = body.position.y, pz = body.position.z;
    const q = body.quaternion;
    const qx = q.x, qy = q.y, qz = q.z, qw = q.w;
    const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
    const xx = qx * x2, xy = qx * y2, xz = qx * z2;
    const yy = qy * y2, yz = qy * z2, zz = qz * z2;
    const wx = qw * x2, wy = qw * y2, wz = qw * z2;
    const m00 = 1 - (yy + zz), m01 = xy - wz, m02 = xz + wy;
    const m10 = xy + wz, m11 = 1 - (xx + zz), m12 = yz - wx;
    const m20 = xz - wy, m21 = yz + wx, m22 = 1 - (xx + yy);

    const offsets = body.shapeOffsets;
    const centers = cached.centers;
    const radii = cached.radii;
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let i = 0; i < n; i++) {
      const off = offsets[i];
      const ox = off.x, oy = off.y, oz = off.z;
      const cx = px + m00 * ox + m01 * oy + m02 * oz;
      const cy = py + m10 * ox + m11 * oy + m12 * oz;
      const cz = pz + m20 * ox + m21 * oy + m22 * oz;
      const i3 = i * 3;
      centers[i3] = cx;
      centers[i3 + 1] = cy;
      centers[i3 + 2] = cz;
      const r = (shapes[i] as Sphere).radius;
      radii[i] = r;
      if (cx - r < minX) minX = cx - r;
      if (cy - r < minY) minY = cy - r;
      if (cz - r < minZ) minZ = cz - r;
      if (cx + r > maxX) maxX = cx + r;
      if (cy + r > maxY) maxY = cy + r;
      if (cz + r > maxZ) maxZ = cz + r;
    }
    cached.minX = minX; cached.minY = minY; cached.minZ = minZ;
    cached.maxX = maxX; cached.maxY = maxY; cached.maxZ = maxZ;
    return cached;
  }

  function hasSimpleShapeTransform(body: Body, shapeIdx: number): boolean {
    const off = body.shapeOffsets[shapeIdx];
    const ori = body.shapeOrientations[shapeIdx];
    return (
      off.x === 0 && off.y === 0 && off.z === 0 &&
      ori.x === 0 && ori.y === 0 && ori.z === 0
    );
  }

  function emitContact(
    bi: Body,
    bj: Body,
    si: Shape,
    sj: Shape,
    bodyContactMaterial: ContactMaterial | null,
    nx: number,
    ny: number,
    nz: number,
    rix: number,
    riy: number,
    riz: number,
    rjx: number,
    rjy: number,
    rjz: number,
    result: ContactEquation[],
    frictionResult: FrictionEquation[],
  ): void {
    const cm =
      (si.material && sj.material && world.getContactMaterial(si.material, sj.material)) ||
      bodyContactMaterial ||
      world.defaultContactMaterial;
    np.currentContactMaterial = cm;
    const c = np.createContactEquation(bi, bj, si, sj, si, sj);
    c.ni.set(nx, ny, nz);
    c.ri.set(rix, riy, riz);
    c.rj.set(rjx, rjy, rjz);
    result.push(c);
    if (cm.friction > 0 || si.material || sj.material || bi.material || bj.material) {
      np.createFrictionEquationsFromContact(c, frictionResult);
    }
  }

  function collideSphereBodyVsSphereBody(
    bi: Body,
    bj: Body,
    bodyContactMaterial: ContactMaterial | null,
    justTest: boolean,
    result: ContactEquation[],
    frictionResult: FrictionEquation[],
  ): void {
    const ci = getBodySpheres(bi);
    const cj = getBodySpheres(bj);
    if (
      ci.maxX < cj.minX || ci.minX > cj.maxX ||
      ci.maxY < cj.minY || ci.minY > cj.maxY ||
      ci.maxZ < cj.minZ || ci.minZ > cj.maxZ
    ) return;

    const shapesI = bi.shapes, shapesJ = bj.shapes;
    const centersI = ci.centers, centersJ = cj.centers;
    const radiiI = ci.radii, radiiJ = cj.radii;
    const nI = ci.count, nJ = cj.count;
    const bix = bi.position.x, biy = bi.position.y, biz = bi.position.z;
    const bjx = bj.position.x, bjy = bj.position.y, bjz = bj.position.z;

    for (let i = 0; i < nI; i++) {
      const si = shapesI[i];
      const siMask = si.collisionFilterMask, siGroup = si.collisionFilterGroup;
      const i3 = i * 3;
      const xi = centersI[i3], yi = centersI[i3 + 1], zi = centersI[i3 + 2];
      const ri = radiiI[i];

      for (let j = 0; j < nJ; j++) {
        const sj = shapesJ[j];
        if (!((siMask & sj.collisionFilterGroup) && (sj.collisionFilterMask & siGroup))) continue;
        const j3 = j * 3;
        const xj = centersJ[j3], yj = centersJ[j3 + 1], zj = centersJ[j3 + 2];
        const rj = radiiJ[j];
        const dx = xj - xi, dy = yj - yi, dz = zj - zi;
        const rSum = ri + rj;
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > rSum * rSum) continue;
        if (justTest) {
          world.shapeOverlapKeeper.set(si.id, sj.id);
          world.bodyOverlapKeeper.set(bi.id, bj.id);
          continue;
        }
        let nx = 0, ny = 1, nz = 0;
        if (d2 > 1e-12) {
          const invD = 1 / Math.sqrt(d2);
          nx = dx * invD; ny = dy * invD; nz = dz * invD;
        }
        emitContact(
          bi, bj, si, sj, bodyContactMaterial,
          nx, ny, nz,
          xi + nx * ri - bix, yi + ny * ri - biy, zi + nz * ri - biz,
          xj - nx * rj - bjx, yj - ny * rj - bjy, zj - nz * rj - bjz,
          result, frictionResult,
        );
      }
    }
  }

  function collideSphereBodyVsBoxShape(
    bi: Body,
    bj: Body,
    sj: Box,
    bodyContactMaterial: ContactMaterial | null,
    justTest: boolean,
    result: ContactEquation[],
    frictionResult: FrictionEquation[],
  ): void {
    const ci = getBodySpheres(bi);
    const bx = bj.position.x, by = bj.position.y, bz = bj.position.z;
    const hx = sj.halfExtents.x, hy = sj.halfExtents.y, hz = sj.halfExtents.z;
    const q = bj.quaternion;
    const qx = q.x, qy = q.y, qz = q.z, qw = q.w;
    const isIdentity = Math.abs(qx) < 1e-7 && Math.abs(qy) < 1e-7 && Math.abs(qz) < 1e-7;

    if (isIdentity) {
      if (
        ci.maxX < bx - hx || ci.minX > bx + hx ||
        ci.maxY < by - hy || ci.minY > by + hy ||
        ci.maxZ < bz - hz || ci.minZ > bz + hz
      ) return;
    }

    let r00 = 1, r01 = 0, r02 = 0;
    let r10 = 0, r11 = 1, r12 = 0;
    let r20 = 0, r21 = 0, r22 = 1;
    if (!isIdentity) {
      const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
      const xx = qx * x2, xy = qx * y2, xz = qx * z2;
      const yy = qy * y2, yz = qy * z2, zz = qz * z2;
      const wx = qw * x2, wy = qw * y2, wz = qw * z2;
      r00 = 1 - (yy + zz); r01 = xy - wz; r02 = xz + wy;
      r10 = xy + wz; r11 = 1 - (xx + zz); r12 = yz - wx;
      r20 = xz - wy; r21 = yz + wx; r22 = 1 - (xx + yy);
    }

    const shapesI = bi.shapes;
    const centersI = ci.centers;
    const radiiI = ci.radii;
    const nI = ci.count;
    const sjMask = sj.collisionFilterMask, sjGroup = sj.collisionFilterGroup;
    const bix = bi.position.x, biy = bi.position.y, biz = bi.position.z;

    for (let i = 0; i < nI; i++) {
      const si = shapesI[i];
      if (!((si.collisionFilterMask & sjGroup) && (sjMask & si.collisionFilterGroup))) continue;
      const i3 = i * 3;
      const sx = centersI[i3], sy = centersI[i3 + 1], sz = centersI[i3 + 2];
      const R = radiiI[i];
      const wx = sx - bx, wy = sy - by, wz = sz - bz;

      let lx: number, ly: number, lz: number;
      if (isIdentity) {
        lx = wx; ly = wy; lz = wz;
      } else {
        lx = r00 * wx + r10 * wy + r20 * wz;
        ly = r01 * wx + r11 * wy + r21 * wz;
        lz = r02 * wx + r12 * wy + r22 * wz;
      }

      if (
        lx < -hx - R || lx > hx + R ||
        ly < -hy - R || ly > hy + R ||
        lz < -hz - R || lz > hz + R
      ) continue;

      let cx = lx < -hx ? -hx : (lx > hx ? hx : lx);
      let cy = ly < -hy ? -hy : (ly > hy ? hy : ly);
      let cz = lz < -hz ? -hz : (lz > hz ? hz : lz);
      const dx = cx - lx, dy = cy - ly, dz = cz - lz;
      const d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > R * R) continue;

      if (justTest) {
        world.shapeOverlapKeeper.set(si.id, sj.id);
        world.bodyOverlapKeeper.set(bi.id, bj.id);
        continue;
      }

      let lnx: number, lny: number, lnz: number;
      if (d2 > 1e-12) {
        const invD = 1 / Math.sqrt(d2);
        lnx = dx * invD; lny = dy * invD; lnz = dz * invD;
      } else {
        // Sphere center is inside the box: project onto shallowest face.
        const penX = hx - Math.abs(lx);
        const penY = hy - Math.abs(ly);
        const penZ = hz - Math.abs(lz);
        if (penY <= penX && penY <= penZ) {
          if (ly >= 0) { cy = hy; lnx = 0; lny = -1; lnz = 0; }
          else { cy = -hy; lnx = 0; lny = 1; lnz = 0; }
        } else if (penX <= penZ) {
          if (lx >= 0) { cx = hx; lnx = -1; lny = 0; lnz = 0; }
          else { cx = -hx; lnx = 1; lny = 0; lnz = 0; }
        } else {
          if (lz >= 0) { cz = hz; lnx = 0; lny = 0; lnz = -1; }
          else { cz = -hz; lnx = 0; lny = 0; lnz = 1; }
        }
      }

      let nx: number, ny: number, nz: number;
      let rjx: number, rjy: number, rjz: number;
      if (isIdentity) {
        nx = lnx; ny = lny; nz = lnz;
        rjx = cx; rjy = cy; rjz = cz;
      } else {
        nx = r00 * lnx + r01 * lny + r02 * lnz;
        ny = r10 * lnx + r11 * lny + r12 * lnz;
        nz = r20 * lnx + r21 * lny + r22 * lnz;
        rjx = r00 * cx + r01 * cy + r02 * cz;
        rjy = r10 * cx + r11 * cy + r12 * cz;
        rjz = r20 * cx + r21 * cy + r22 * cz;
      }

      emitContact(
        bi, bj, si, sj, bodyContactMaterial,
        nx, ny, nz,
        sx + nx * R - bix, sy + ny * R - biy, sz + nz * R - biz,
        rjx, rjy, rjz,
        result, frictionResult,
      );
    }
  }

  function collideSphereBodyVsBailPatchMesh(
    bi: Body,
    bj: Body,
    sj: BailPatchMesh,
    bodyContactMaterial: ContactMaterial | null,
    justTest: boolean,
    result: ContactEquation[],
    frictionResult: FrictionEquation[],
  ): void {
    const ci = getBodySpheres(bi);
    const tx = bj.position.x, ty = bj.position.y, tz = bj.position.z;
    const q = bj.quaternion;
    const qx = q.x, qy = q.y, qz = q.z, qw = q.w;
    const isIdentity = Math.abs(qx) < 1e-7 && Math.abs(qy) < 1e-7 && Math.abs(qz) < 1e-7;

    let r00 = 1, r01 = 0, r02 = 0;
    let r10 = 0, r11 = 1, r12 = 0;
    let r20 = 0, r21 = 0, r22 = 1;
    if (!isIdentity) {
      const x2 = qx + qx, y2 = qy + qy, z2 = qz + qz;
      const xx = qx * x2, xy = qx * y2, xz = qx * z2;
      const yy = qy * y2, yz = qy * z2, zz = qz * z2;
      const wx = qw * x2, wy = qw * y2, wz = qw * z2;
      r00 = 1 - (yy + zz); r01 = xy - wz; r02 = xz + wy;
      r10 = xy + wz; r11 = 1 - (xx + zz); r12 = yz - wx;
      r20 = xz - wy; r21 = yz + wx; r22 = 1 - (xx + yy);
    }

    const aabbLo = sj.tree.aabb.lowerBound, aabbHi = sj.tree.aabb.upperBound;
    const aLoX = aabbLo.x, aLoY = aabbLo.y, aLoZ = aabbLo.z;
    const aHiX = aabbHi.x, aHiY = aabbHi.y, aHiZ = aabbHi.z;
    if (isIdentity) {
      if (
        ci.maxX < tx + aLoX || ci.minX > tx + aHiX ||
        ci.maxY < ty + aLoY || ci.minY > ty + aHiY ||
        ci.maxZ < tz + aLoZ || ci.minZ > tz + aHiZ
      ) return;
    }

    const pts = sj.vertices;
    const idx = sj.indices;
    const bounds = sj.triBounds;
    const normals = sj.normals;
    const offsets = sj.cellOffsets;
    const cellTris = sj.cellTris;
    const visited = sj.visitStamp;
    const gNx = sj.gridNx, gNy = sj.gridNy, gNz = sj.gridNz;
    const nxy = gNx * gNy;
    const cellCount = nxy * gNz;
    const minX = sj.gridMinX, minY = sj.gridMinY, minZ = sj.gridMinZ;
    const invX = sj.gridInvX, invY = sj.gridInvY, invZ = sj.gridInvZ;
    const triCount = sj.triCount;
    const under = sj.solidBelow ? UNDER.deep : 0;

    const shapesI = bi.shapes;
    const centersI = ci.centers;
    const radiiI = ci.radii;
    const nI = ci.count;
    const sjMask = sj.collisionFilterMask, sjGroup = sj.collisionFilterGroup;
    const bix = bi.position.x, biy = bi.position.y, biz = bi.position.z;

    for (let i = 0; i < nI; i++) {
      const si = shapesI[i];
      if (!((si.collisionFilterMask & sjGroup) && (sjMask & si.collisionFilterGroup))) continue;
      const i3 = i * 3;
      const sx = centersI[i3], sy = centersI[i3 + 1], sz = centersI[i3 + 2];
      const R = radiiI[i];
      const wx = sx - tx, wy = sy - ty, wz = sz - tz;

      let lx: number, ly: number, lz: number;
      if (isIdentity) {
        lx = wx; ly = wy; lz = wz;
      } else {
        lx = r00 * wx + r10 * wy + r20 * wz;
        ly = r01 * wx + r11 * wy + r21 * wz;
        lz = r02 * wx + r12 * wy + r22 * wz;
      }

      const sLoX = lx - R, sHiX = lx + R;
      const sLoY = ly - R, sHiY = ly + R + under;
      const sLoZ = lz - R, sHiZ = lz + R;
      if (
        sLoX > aHiX || sHiX < aLoX ||
        sLoY > aHiY || sHiY < aLoY ||
        sLoZ > aHiZ || sHiZ < aLoZ
      ) continue;

      const rSq = R * R;
      let mcCount = 0;
      let hitJustTest = false;
      let beneath = false;

      const testTriangle = (t: number): boolean => {
        const b6 = t * 6;
        if (
          bounds[b6] > sHiX || bounds[b6 + 3] < sLoX ||
          bounds[b6 + 1] > sHiY || bounds[b6 + 4] < sLoY ||
          bounds[b6 + 2] > sHiZ || bounds[b6 + 5] < sLoZ
        ) return false;
        const t3 = t * 3;
        const i0 = idx[t3] * 3, i1 = idx[t3 + 1] * 3, i2 = idx[t3 + 2] * 3;
        if (beneath) return false;
        if (under > 0 && !justTest && normals[t3 + 1] > UNDER.up) {
          const nx = normals[t3], ny = normals[t3 + 1], nz = normals[t3 + 2];
          const over = (lx - pts[i0]) * nx + (ly - pts[i0 + 1]) * ny + (lz - pts[i0 + 2]) * nz;
          if (over < 0 && over > -under && straightBelow(lx, lz, pts, i0, i1, i2)) {
            // The middle of this part is in the ground. It goes out by the way it came in, and nothing else of the
            // ground touches it meanwhile.
            const sunk = Math.min(-over, UNDER.sink);
            beneath = true;
            mcCount = 1;
            mcNx[0] = -nx; mcNy[0] = -ny; mcNz[0] = -nz;
            mcCx[0] = lx + nx * sunk; mcCy[0] = ly + ny * sunk; mcCz[0] = lz + nz * sunk;
            mcDepth[0] = R + sunk;
            return false;
          }
        }
        closestPointOnTriangle(
          lx, ly, lz,
          pts[i0], pts[i0 + 1], pts[i0 + 2],
          pts[i1], pts[i1 + 1], pts[i1 + 2],
          pts[i2], pts[i2 + 1], pts[i2 + 2],
        );
        const dx = cpX - lx, dy = cpY - ly, dz = cpZ - lz;
        const d2 = dx * dx + dy * dy + dz * dz;
        // (written to refuse a distance that is not a number: one NaN contact
        // poisons every multiplier in the solve, and the ragdoll with it)
        if (!(d2 < rSq)) return false;

        let lnx: number, lny: number, lnz: number, depth: number;
        if (d2 > 1e-12) {
          if (justTest) return true;
          const dist = Math.sqrt(d2);
          const invD = 1 / dist;
          lnx = dx * invD; lny = dy * invD; lnz = dz * invD;
          depth = R - dist;
        } else {
          lnx = -normals[t3]; lny = -normals[t3 + 1]; lnz = -normals[t3 + 2];
          // A triangle without area has no face normal (Cannon leaves it zero):
          // a centre exactly on it gets its push from the neighbouring faces.
          if (lnx === 0 && lny === 0 && lnz === 0) return false;
          if (justTest) return true;
          depth = R;
        }

        // Merge coplanar triangle contacts on the same surface, keeping deepest penetration.
        for (let m = 0; m < mcCount; m++) {
          if (mcNx[m] * lnx + mcNy[m] * lny + mcNz[m] * lnz > 0.96) {
            if (depth > mcDepth[m]) {
              mcNx[m] = lnx; mcNy[m] = lny; mcNz[m] = lnz;
              mcCx[m] = cpX; mcCy[m] = cpY; mcCz[m] = cpZ;
              mcDepth[m] = depth;
            }
            return false;
          }
        }
        if (mcCount < MAX_MERGED_CONTACTS) {
          mcNx[mcCount] = lnx; mcNy[mcCount] = lny; mcNz[mcCount] = lnz;
          mcCx[mcCount] = cpX; mcCy[mcCount] = cpY; mcCz[mcCount] = cpZ;
          mcDepth[mcCount] = depth;
          mcCount++;
        }
        return false;
      };

      if (cellCount === 1) {
        for (let t = 0; t < triCount; t++) {
          if (testTriangle(t)) {
            hitJustTest = true;
            break;
          }
        }
      } else {
        let x0 = Math.floor((sLoX - minX) * invX); if (x0 < 0) x0 = 0; else if (x0 >= gNx) x0 = gNx - 1;
        let x1 = Math.floor((sHiX - minX) * invX); if (x1 < 0) x1 = 0; else if (x1 >= gNx) x1 = gNx - 1;
        let y0 = Math.floor((sLoY - minY) * invY); if (y0 < 0) y0 = 0; else if (y0 >= gNy) y0 = gNy - 1;
        let y1 = Math.floor((sHiY - minY) * invY); if (y1 < 0) y1 = 0; else if (y1 >= gNy) y1 = gNy - 1;
        let z0 = Math.floor((sLoZ - minZ) * invZ); if (z0 < 0) z0 = 0; else if (z0 >= gNz) z0 = gNz - 1;
        let z1 = Math.floor((sHiZ - minZ) * invZ); if (z1 < 0) z1 = 0; else if (z1 >= gNz) z1 = gNz - 1;
        const singleCell = x0 === x1 && y0 === y1 && z0 === z1;
        let stamp = 0;
        if (!singleCell) {
          stamp = ++sj.stamp;
          if (stamp >= 0xffffffff) {
            visited.fill(0);
            stamp = sj.stamp = 1;
          }
        }
        outer: for (let iz = z0; iz <= z1; iz++) {
          const zOff = iz * nxy;
          for (let iy = y0; iy <= y1; iy++) {
            const yzOff = zOff + iy * gNx;
            for (let ix = x0; ix <= x1; ix++) {
              const cell = yzOff + ix;
              const end = offsets[cell + 1];
              for (let k = offsets[cell]; k < end; k++) {
                const t = cellTris[k];
                if (!singleCell) {
                  if (visited[t] === stamp) continue;
                  visited[t] = stamp;
                }
                if (testTriangle(t)) {
                  hitJustTest = true;
                  break outer;
                }
              }
            }
          }
        }
      }

      if (hitJustTest) {
        world.shapeOverlapKeeper.set(si.id, sj.id);
        world.bodyOverlapKeeper.set(bi.id, bj.id);
        continue;
      }

      for (let m = 0; m < mcCount; m++) {
        const lnx = mcNx[m], lny = mcNy[m], lnz = mcNz[m];
        const lcx = mcCx[m], lcy = mcCy[m], lcz = mcCz[m];
        let nx: number, ny: number, nz: number;
        let rjx: number, rjy: number, rjz: number;
        if (isIdentity) {
          nx = lnx; ny = lny; nz = lnz;
          rjx = lcx; rjy = lcy; rjz = lcz;
        } else {
          nx = r00 * lnx + r01 * lny + r02 * lnz;
          ny = r10 * lnx + r11 * lny + r12 * lnz;
          nz = r20 * lnx + r21 * lny + r22 * lnz;
          rjx = r00 * lcx + r01 * lcy + r02 * lcz;
          rjy = r10 * lcx + r11 * lcy + r12 * lcz;
          rjz = r20 * lcx + r21 * lcy + r22 * lcz;
        }
        emitContact(
          bi, bj, si, sj, bodyContactMaterial,
          nx, ny, nz,
          sx + nx * R - bix, sy + ny * R - biy, sz + nz * R - biz,
          rjx, rjy, rjz,
          result, frictionResult,
        );
      }
    }
  }

  np.getContacts = function fastGetContacts(
    p1: Body[],
    p2: Body[],
    w: World,
    result: ContactEquation[],
    oldcontacts: ContactEquation[],
    frictionResult: FrictionEquation[],
    frictionPool: FrictionEquation[],
  ): void {
    np.contactPointPool = oldcontacts;
    np.frictionEquationPool = frictionPool;
    np.result = result;
    np.frictionResult = frictionResult;
    substepStamp++;

    for (let k = 0, N = p1.length; k < N; k++) {
      let bi = p1[k];
      let bj = p2[k];

      const biSpheres = isAllSpheres(bi);
      const bjSpheres = isAllSpheres(bj);

      if (!biSpheres && !bjSpheres) {
        fallbackP1[0] = bi;
        fallbackP2[0] = bj;
        fallbackGetContacts(fallbackP1, fallbackP2, w, result, oldcontacts, frictionResult, frictionPool);
        continue;
      }

      const bodyContactMaterial =
        bi.material && bj.material ? w.getContactMaterial(bi.material, bj.material) || null : null;
      const justTest = Boolean(
        (bi.type & Body.KINEMATIC && bj.type & Body.STATIC) ||
        (bi.type & Body.STATIC && bj.type & Body.KINEMATIC) ||
        (bi.type & Body.KINEMATIC && bj.type & Body.KINEMATIC),
      );

      if (biSpheres && bjSpheres) {
        collideSphereBodyVsSphereBody(bi, bj, bodyContactMaterial, justTest, result, frictionResult);
        continue;
      }

      // Orient so bi is the all-Sphere ragdoll body and bj is the scenery body.
      if (!biSpheres) {
        const tmp = bi;
        bi = bj;
        bj = tmp;
      }

      const shapesJ = bj.shapes;
      let canFast = !BAIL_RAIL_BODIES.has(bj);
      for (let j = 0; canFast && j < shapesJ.length; j++) {
        const sj = shapesJ[j];
        if (
          !hasSimpleShapeTransform(bj, j) ||
          !(
            sj.type === TYPE_BOX ||
            (sj.type === TYPE_TRIMESH &&
              sj instanceof BailPatchMesh &&
              sj.scale.x === 1 && sj.scale.y === 1 && sj.scale.z === 1)
          )
        ) {
          canFast = false;
          break;
        }
      }
      if (!canFast) {
        fallbackP1[0] = bi;
        fallbackP2[0] = bj;
        fallbackGetContacts(fallbackP1, fallbackP2, w, result, oldcontacts, frictionResult, frictionPool);
        continue;
      }
      for (let j = 0; j < shapesJ.length; j++) {
        const sj = shapesJ[j];
        if (sj.type === TYPE_BOX) {
          collideSphereBodyVsBoxShape(bi, bj, sj as Box, bodyContactMaterial, justTest, result, frictionResult);
        } else {
          collideSphereBodyVsBailPatchMesh(bi, bj, sj as BailPatchMesh, bodyContactMaterial, justTest, result, frictionResult);
        }
      }
    }
  };
}
