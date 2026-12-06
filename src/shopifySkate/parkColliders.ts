import * as THREE from 'three';
import {ConvexGeometry} from 'three/examples/jsm/geometries/ConvexGeometry.js';

/** A park face that tilts up by this much or less is a wall or a ceiling: the
 * body's sweep stops at it and the foot ray never stands on it. The archive
 * draws its own line between a wall and ground at the same tilt. A measured
 * transition keeps the vert rules: it is ridden all the way up to vertical. */
export const PARK_WALL_NORMAL_Y = .2;

export interface ParkColliderShape {
  vertices?: ArrayLike<number> | null;
  indices?: ArrayLike<number> | null;
  halfExtents?: {x: number; y: number; z: number};
  radius?: number;
  halfHeight?: number;
}

/** One Rapier collider shape as triangles whose normals face out of the solid.
 * The archive bakes each placed instance into its collider. A mirrored
 * instance keeps the index order of its unmirrored source, which turns every
 * face inside out: Rapier does not mind, a foot ray reads a floor as a ceiling. */
export function parkColliderGeometry(shape: ParkColliderShape, mirrored = false): THREE.BufferGeometry | null {
  if (shape.vertices?.length && shape.indices?.length) {
    const indices = new Uint32Array(shape.indices);
    if (mirrored) for (let i = 0; i + 2 < indices.length; i += 3) {
      const b = indices[i + 1]; indices[i + 1] = indices[i + 2]; indices[i + 2] = b;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(Float32Array.from(shape.vertices), 3));
    geometry.setIndex(new THREE.BufferAttribute(indices, 1));
    geometry.computeVertexNormals();
    return geometry;
  }
  if (shape.vertices && shape.vertices.length >= 12) {
    // A convex collider carries its corners and no faces.
    const points: THREE.Vector3[] = [];
    for (let i = 0; i + 2 < shape.vertices.length; i += 3)
      points.push(new THREE.Vector3(shape.vertices[i], shape.vertices[i + 1], shape.vertices[i + 2]));
    let hull: THREE.BufferGeometry;
    try { hull = new ConvexGeometry(points); } catch { return null; }
    const position = hull.getAttribute('position');
    if (!position || position.count < 3) { hull.dispose(); return null; }
    // The rest of the import welds and splits faces by index.
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', position);
    geometry.setIndex(Array.from({length: position.count}, (_, i) => i));
    geometry.computeVertexNormals();
    return geometry;
  }
  if (shape.halfExtents) {
    const h = shape.halfExtents;
    return new THREE.BoxGeometry(h.x * 2, h.y * 2, h.z * 2);
  }
  if (shape.radius && shape.halfHeight) return new THREE.CylinderGeometry(shape.radius, shape.radius, shape.halfHeight * 2, 24);
  if (shape.radius) return new THREE.SphereGeometry(shape.radius, 16, 12);
  return null;
}

/** The collision mesh BoneMan stands on and is stopped by. It is never drawn. */
export function parkColliderMesh(geometry: THREE.BufferGeometry, name: string, moving = false): THREE.Mesh {
  const mesh = new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({side: THREE.DoubleSide}));
  mesh.name = name;
  mesh.userData = {authoredGround: true, solidSides: true, smoothCollision: true, vert: false, edgeGrinding: false,
    solidDynamic: moving, wallNormalY: PARK_WALL_NORMAL_Y};
  return mesh;
}
