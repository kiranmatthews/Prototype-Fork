import * as THREE from 'three';
import {computeBoundsTree, acceleratedRaycast} from 'three-mesh-bvh';
import type {Level} from '../level';
import type {Rail} from '../rails';
import {ParkSurfaceIndex} from '../parkSurfaceIndex';
import {MeshCopings} from '../meshCopings';
import {boundParkRaycast, sortParkFaces, type ParkCollider} from './parkColliders';
import {PARK_SCALE} from './riderScale';

// How a park measured from Shopify's colliders becomes part of a BoneMan
// level. The Shopify page does this each visit from its running simulation
// (native.ts); a level built from a packed park (shopifyParkLevel.ts) does it
// once from the file. Both go through here, so they ride the same park.

// Older Shopify meshes predate the __SURFACE authoring tag. These are the
// actual transition assets, not their adjacent handrails, fences or boosters.
export const legacyTransition = /^(?:PoolTransition|plaza pool|docks_pool|(?:dock|spiral|logistics|mall_roof|server_torus|toilet|server_roof)_bowl|receipt_side_ramp|wavy_ramp)(?:\.\d+)?$/i;

/** Hand an imported park to the level. Each kind of face goes to the engine
 * system that owns that contact: ground and upright walls to the collision
 * surfaces, leaning walls to the side sweep, undersides and the leaning faces
 * of broken-up shapes to the scenery sweep.
 * Chest rays and copings still see every triangle. Returns the meshes the
 * level does not own, for the caller to dispose of. */
export function adoptPark(level: Level, colliders: Iterable<ParkCollider>, rails: Rail[], copings: THREE.Vector3[][]): THREE.Mesh[] {
  const list=[...colliders];
  const {walls,scenery}=sortParkFaces(list);
  const surfaces=list.flatMap(collider=>collider.parts),solids=[...walls,...scenery];
  for(const mesh of [...surfaces,...solids]){
    computeBoundsTree.call(mesh.geometry);
    mesh.raycast=acceleratedRaycast;
  }
  level.addCollisionSurfaces(surfaces,rails);
  for(const wall of walls)level.meshSideCollisions.add(wall,()=>true);
  for(const mesh of scenery)level.carlisleScenery.addMesh(mesh);
  const faces=[...surfaces,...solids];
  level.parkSurfaces=new ParkSurfaceIndex(faces);
  level.meshCopings=new MeshCopings(copings,faces);
  // Last, over whatever raycast the level has given each mesh.
  for(const mesh of faces)boundParkRaycast(mesh);
  return solids;
}

/** Enlarge a park from its own metres into rider space: each collider part
 * about the world's origin, and each coping line with it. Parts cut from one
 * collider share their vertices. */
export function enlargePark(colliders: Iterable<ParkCollider>, lines: Iterable<THREE.Vector3[]>): void {
  const enlarged=new Set<object>();
  for(const {parts} of colliders)for(const mesh of parts){
    const vertices=mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
    if(!enlarged.has(vertices)){
      enlarged.add(vertices);
      const array=vertices.array as Float32Array;
      for(let i=0;i<array.length;i++)array[i]*=PARK_SCALE;
      vertices.needsUpdate=true;
    }
    mesh.geometry.boundingBox=null;mesh.geometry.boundingSphere=null;
    mesh.position.multiplyScalar(PARK_SCALE);mesh.updateMatrixWorld(true);
  }
  for(const line of lines)for(const point of line)
    if(!enlarged.has(point)){enlarged.add(point);point.multiplyScalar(PARK_SCALE);}
}

/** Give a measured transition the engine's vert ownership, with the rims a
 * board can leave it by, hang from and stall on. */
export function ownTransition(mesh: THREE.Mesh, rims: THREE.Vector3[][]): void {
  Object.assign(mesh.userData,{vert:true,authoredVertMesh:true,pipeTransition:true,
    copingHang:!!rims.length,hangLock:!!rims.length,vertCopings:rims,authoredLipStalls:!!rims.length});
}
