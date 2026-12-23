import * as THREE from 'three';
import {solidHedgeReplay} from './footMovementPolicy';
import type {Level} from './level';
import {Rail} from './rails';
import {boardNormalSamplers} from './meshContactNormal';
import {mapPark} from './shopifySkate/parkGeometry';
import {parkColliderGeometry, parkColliderMesh, type ParkCollider} from './shopifySkate/parkColliders';
import {adoptPark, enlargePark, ownTransition, legacyTransition} from './shopifySkate/parkAdoption';
import {PARK_SCALE, RIDER_SCALE} from './shopifySkate/riderScale';

// A park of the archived Shopify skate build as a BoneMan level's ground.
//
// The archive builds its colliders, rails and copings at run time from its
// level model, and the Shopify page reads them from the running simulation
// each visit (shopifySkate/native.ts). tools/extract-shopify-park.mjs reads
// the same things once and packs them; this module hands a packed park to a
// level the way that page does, through the same measuring and adoption, so
// BoneMan rides the same park in the main game with nothing of the archive
// running beside him.

interface PackedCollider {
  name: string; mirrored: boolean; ramp: boolean; moving: boolean;
  /** Rock: whatever its shape, no transition is measured in it (src/parkKit/ride.ts). The archive has none. */
  rock?: boolean;
  /** What it is made of, in the game's own words: the dust it throws and its sound (puffs.ts, playerSound.ts). The archive does not say. */
  surface?: string;
  position: [number, number, number]; rotation: [number, number, number, number];
  vertices?: [number, number]; indices?: [number, number];
  halfExtents?: [number, number, number]; radius?: number; halfHeight?: number;
  /** Its first so many indices are the faces of walls that were drawn to be ridden up. (The archive does not say: there it is read from the shape.) */
  walls?: number;
}
interface PackedLine { name: string; loop: boolean; moving: boolean; rope: boolean; points: number[]; rights?: number[] }
/** A sheet of water, as the archive keeps one: a box on the map and its height (its colliders' own x and z, unlike
 * its rails and its start, whose z runs the other way). */
export interface PackedBox { minX: number; maxX: number; minZ: number; maxZ: number }
export interface PackedWater extends PackedBox { y: number }
interface PackedHeader {
  version: number; map: string;
  marker: {foot: [number, number, number]; forward: [number, number, number]} | null;
  colliders: PackedCollider[]; rails: PackedLine[]; copings: PackedLine[];
  water?: PackedWater[];
  /** Where the land stands over the park's water: it is not swum there. */
  land?: PackedBox[];
  /** A fast flight is met on any slope it crosses between two steps, as it is on a ride wall. */
  swept?: boolean;
  modelSolids?: {name: string; vertices: number[]; indices: number[]}[];
  floats: number; indices: number;
  /** How many bytes its faces are packed into. */
  indexBytes: number;
}
export interface PackedPark { header: PackedHeader; floats: Float32Array; indices: Uint32Array }

/** A coping or a rail as the archive lists one, for the ride rules that read its lists. */
interface ParkLineSource {
  name: string; isLoop: boolean; isRope: boolean;
  waypoints: {x: number; y: number; z: number}[]; rights?: {x: number; y: number; z: number}[];
}

/** What a level gets from a packed park. */
export interface AdoptedPark {
  /** Meshes the level does not own: the caller disposes of them with the level. */
  solids: THREE.Mesh[];
  /** The park's copings as the archive lists them, and its sea, for `BoardRideRules`. */
  copings: ParkLineSource[];
  sea: (x: number, z: number) => number | null;
  /** Where a rider starts, and the way he faces, in the level's own metres. */
  spawn: THREE.Vector3 | null;
  heading: THREE.Vector3 | null;
  /** Its sheets of water, in the level's own metres. */
  water: {box: THREE.Box2; y: number}[];
  /** Its rope lines among its rails (a bunting line, a power line), for what swings them (shopifyParkMotion.ts). */
  ropes: {rail: Rail; name: string}[];
  /** Its colliders' parts, by the name of the piece each was read from (a conveyor's belt is carried by its own). */
  parts: Map<string, THREE.Mesh[]>;
  colliders: number; faces: number; rails: number;
}

// A pack keeps its corners and faces as tools/extract-shopify-park.mjs packs them (`packCorners`,
// `packFaces`): the same numbers in about half the bytes, because the site has a size budget.
/** Corners: the three axes apart, every number as its step from the one before (as the 32 bits it is stored
 * in), and the four bytes of every step apart. */
function unpackCorners(bytes: Uint8Array, count: number): Float32Array {
  const apart = new Uint32Array(count);
  for (let i = 0, previous = 0; i < count; i++)
    apart[i] = previous = (previous + (bytes[i] | bytes[count + i] << 8 | bytes[2 * count + i] << 16 | bytes[3 * count + i] << 24)) >>> 0;
  const words = new Uint32Array(count);
  let at = 0;
  for (let axis = 0; axis < 3; axis++) for (let i = axis; i < count; i += 3) words[i] = apart[at++];
  return new Float32Array(words.buffer);
}
/** Faces: every index as its step from the one before (down as odd numbers, up as even), seven bits to a byte. */
function unpackFaces(bytes: Uint8Array, count: number): Uint32Array {
  const indices = new Uint32Array(count);
  for (let i = 0, at = 0, previous = 0; i < count; i++) {
    let code = 0, scale = 1, byte: number;
    do { byte = bytes[at++]; code += (byte & 127) * scale; scale *= 128; } while (byte & 128);
    indices[i] = previous += code % 2 ? -(code + 1) / 2 : code / 2;
  }
  return indices;
}

/** A packed park from its unpacked bytes. */
export function parsePackedPark(bytes: ArrayBuffer): PackedPark {
  const view = new DataView(bytes);
  if (bytes.byteLength < 8 || String.fromCharCode(...new Uint8Array(bytes, 0, 4)) !== 'BMPK') throw new Error('not a packed park');
  const length = view.getUint32(4, true);
  const header = JSON.parse(new TextDecoder().decode(new Uint8Array(bytes, 8, length))) as PackedHeader;
  if (header.version !== 2) throw new Error(`packed park version ${header.version}`);
  const corners = 8 + length, faces = corners + header.floats * 4;
  if (bytes.byteLength < faces + header.indexBytes) throw new Error('packed park cut short');
  const floats = unpackCorners(new Uint8Array(bytes, corners, header.floats * 4), header.floats);
  const indices = unpackFaces(new Uint8Array(bytes, faces, header.indexBytes), header.indices);
  return {header, floats, indices};
}

export async function loadPackedPark(url: string): Promise<PackedPark> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Shopify park ${url}: ${response.status}`);
  let bytes = await response.arrayBuffer();
  const head = new Uint8Array(bytes);
  // (a server that names the encoding has already unpacked it)
  if (head[0] === 31 && head[1] === 139)
    bytes = await new Response(new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  return parsePackedPark(bytes);
}

const points = (flat: readonly number[]) => {
  const list: {x: number; y: number; z: number}[] = [];
  for (let i = 0; i + 2 < flat.length; i += 3) list.push({x: flat[i], y: flat[i + 1], z: flat[i + 2]});
  return list;
};
// The archive's rails and copings are listed with the opposite Z to its colliders and its picture.
const worldPoint = (p: {x: number; y: number; z: number}) => new THREE.Vector3(p.x, p.y, -p.z);
const riderPoint = (p: {x: number; y: number; z: number}) => worldPoint(p).multiplyScalar(PARK_SCALE);
const railKey = (line: THREE.Vector3[]) => line.map(p => p.toArray().map(n => n.toFixed(3)).join(',')).join(';');

// ---- the board's lie, as the archive's wheels read it ----------------------
// The archive stands its board on a centre ray and four wheel rays, and reads
// each hit's normal off a trimesh smoothed across its edges (a crease of 50
// degrees or more stays sharp). The Shopify page asks the archive for that
// reading at each of BoneMan's contacts. Here it is the same reading made on
// the same triangles, so his board lies over a curved bank as it does there.
/** The probe starts this far up the support's normal and reaches this far (park metres)... */
const PROBE_LIFT = .35, PROBE_REACH = .65;
/** ...beside and along the board (park metres)... */
const WHEELS: readonly (readonly [number, number])[] = [[-.12, -.25], [.12, -.25], [-.12, .25], [.12, .25]];
/** ...takes no face that turns this far from the support's... */
const PROBE_FACING = .5;
/** ...and reads the centre only where it is the support itself, this near (park metres). */
const PROBE_NEAR = .05;
const CREASE = Math.cos(THREE.MathUtils.degToRad(50));
/** The park's sea is swum this deep below its surface (metres), as the main game's own water is... */
const SEA_SWIM_DEPTH = 8;
/** ...and runs on this far past the sheet the archive draws, so no swimmer ever swims off its edge (metres). */
const SEA_SWIM_MARGIN = 1000;
/** A sheet of water, its margin with it, that leaves out the boxes the land stands in (in the level's own metres). */
function sheetRound(box: THREE.Box2, land: readonly THREE.Box2[]): THREE.BufferGeometry {
  const {min, max} = box.clone().expandByScalar(SEA_SWIM_MARGIN), positions: number[] = [], indices: number[] = [];
  const rows = [...new Set([min.y, max.y, ...land.flatMap(b => [b.min.y, b.max.y])])].filter(z => z >= min.y && z <= max.y).sort((a, b) => a - b);
  const quad = (x0: number, z0: number, x1: number, z1: number): void => {
    if (x1 - x0 < 1e-6) return;
    const i = positions.length / 3; positions.push(x0, 0, z0, x0, 0, z1, x1, 0, z1, x1, 0, z0); indices.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  for (let r = 1; r < rows.length; r++) {
    const middle = (rows[r - 1] + rows[r]) / 2;
    let x = min.x;
    for (const b of land.filter(b => b.min.y < middle && b.max.y > middle).sort((a, b) => a.min.x - b.min.x)) { quad(x, rows[r - 1], Math.max(x, b.min.x), rows[r]); x = Math.max(x, b.max.x); }
    quad(x, rows[r - 1], max.x, rows[r]);
  }
  const plane = new THREE.BufferGeometry();
  plane.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3)); plane.setIndex(indices); plane.computeVertexNormals();
  return plane;
}

/** Every corner of a trimesh collider that meets at one place, with its face's normal and weight. */
interface Facets { group: Uint32Array; normals: Float32Array[]; }

function facetsOf(geometry: THREE.BufferGeometry): Facets | null {
  const position = geometry.getAttribute('position') as THREE.BufferAttribute | undefined, index = geometry.index;
  if (!position || !index) return null;
  const group = new Uint32Array(position.count), ids = new Map<string, number>();
  const mm = (v: number) => Math.round(v * 1e3);
  for (let i = 0; i < position.count; i++) {
    const key = `${mm(position.getX(i))},${mm(position.getY(i))},${mm(position.getZ(i))}`;
    let id = ids.get(key);
    if (id === undefined) ids.set(key, id = ids.size);
    group[i] = id;
  }
  const lists: number[][] = Array.from({length: ids.size}, () => []);
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), ab = new THREE.Vector3(), ac = new THREE.Vector3(), n = new THREE.Vector3();
  const corners = [a, b, c];
  for (let f = 0; f + 2 < index.count; f += 3) {
    const at = [index.getX(f), index.getX(f + 1), index.getX(f + 2)];
    a.fromBufferAttribute(position, at[0]); b.fromBufferAttribute(position, at[1]); c.fromBufferAttribute(position, at[2]);
    n.crossVectors(ab.subVectors(b, a), ac.subVectors(c, a));
    const area = n.length();
    if (area <= 1e-12) continue;
    n.divideScalar(area);
    for (let k = 0; k < 3; k++) {
      ab.subVectors(corners[(k + 1) % 3], corners[k]); ac.subVectors(corners[(k + 2) % 3], corners[k]);
      lists[group[at[k]]].push(n.x, n.y, n.z, ab.angleTo(ac) * area);
    }
  }
  return {group, normals: lists.map(list => Float32Array.from(list))};
}

/** The smoothed normal at a corner of a face whose own normal is `face` (both in the mesh's frame). */
function cornerNormal(facets: Facets, vertex: number, face: THREE.Vector3, out: THREE.Vector3): THREE.Vector3 {
  const list = facets.normals[facets.group[vertex]];
  out.set(0, 0, 0);
  for (let i = 0; i + 3 < list.length; i += 4) {
    let x = list[i], y = list[i + 1], z = list[i + 2], dot = x * face.x + y * face.y + z * face.z;
    if (dot < 0) { x = -x; y = -y; z = -z; dot = -dot; }
    if (dot < CREASE) continue;
    const weight = list[i + 3];
    out.x += x * weight; out.y += y * weight; out.z += z * weight;
  }
  return out.lengthSq() < 1e-18 ? out.copy(face) : out.normalize();
}

class WheelProbe {
  private readonly ray = new THREE.Raycaster();
  private readonly owner = new Map<THREE.Object3D, number>();
  private readonly facets = new Map<number, Facets | null>();
  private readonly hits: THREE.Intersection[] = [];
  private readonly side = new THREE.Vector3(); private readonly along = new THREE.Vector3();
  private readonly origin = new THREE.Vector3(); private readonly down = new THREE.Vector3();
  private readonly sum = new THREE.Vector3(); private readonly normal = new THREE.Vector3();
  private readonly centre = new THREE.Vector3(); private readonly local = new THREE.Vector3();
  private readonly faceNormal = new THREE.Vector3(); private readonly bary = new THREE.Vector3();
  private readonly a = new THREE.Vector3(); private readonly b = new THREE.Vector3(); private readonly c = new THREE.Vector3();
  private readonly na = new THREE.Vector3(); private readonly nb = new THREE.Vector3(); private readonly nc = new THREE.Vector3();
  private readonly inverse = new THREE.Matrix4();

  constructor(private readonly level: Level) {}

  /** `facets` is measured on the collider's own triangles before any are cut away into parts. */
  add(id: number, parts: readonly THREE.Mesh[], facets: Facets | null): void {
    this.facets.set(id, facets);
    for (const mesh of parts) {
      this.owner.set(mesh, id);
      boardNormalSamplers.set(mesh, (point, face, heading) => this.sample(id, point, face, heading));
    }
  }

  /** One ray down the support's normal: the nearest face that is turned to it. Its normal is left in `normal`. */
  private cast(up: THREE.Vector3): {collider: number; point: THREE.Vector3} | null {
    this.down.copy(up).negate();
    this.ray.set(this.origin, this.down); this.ray.near = 0; this.ray.far = PROBE_REACH * PARK_SCALE;
    this.hits.length = 0;
    for (const mesh of this.level.parkSurfaces!.nearby(this.origin.x, this.origin.z))
      if (this.owner.has(mesh)) mesh.raycast(this.ray, this.hits);
    let best: THREE.Intersection | null = null;
    for (const hit of this.hits) {
      if (!hit.face || (best && hit.distance >= best.distance)) continue;
      const mesh = hit.object as THREE.Mesh, id = this.owner.get(mesh)!, facets = this.facets.get(id);
      // (in the mesh's own frame, which is turned and placed but never stretched)
      const position = mesh.geometry.getAttribute('position') as THREE.BufferAttribute;
      this.a.fromBufferAttribute(position, hit.face.a); this.b.fromBufferAttribute(position, hit.face.b); this.c.fromBufferAttribute(position, hit.face.c);
      this.faceNormal.crossVectors(this.b.clone().sub(this.a), this.c.clone().sub(this.a)).normalize();
      this.inverse.copy(mesh.matrixWorld).invert();
      this.local.copy(up).transformDirection(this.inverse);
      if (this.faceNormal.dot(this.local) < 0) this.faceNormal.negate();
      let read = this.faceNormal;
      if (facets) {
        this.local.copy(hit.point).applyMatrix4(this.inverse);
        THREE.Triangle.getBarycoord(this.local, this.a, this.b, this.c, this.bary);
        cornerNormal(facets, hit.face.a, this.faceNormal, this.na); cornerNormal(facets, hit.face.b, this.faceNormal, this.nb);
        cornerNormal(facets, hit.face.c, this.faceNormal, this.nc);
        this.na.multiplyScalar(this.bary.x).addScaledVector(this.nb, this.bary.y).addScaledVector(this.nc, this.bary.z);
        if (this.na.lengthSq() >= 1e-8) { read = this.na.normalize(); if (read.dot(this.faceNormal) < 0) read.negate(); }
      }
      read.transformDirection(mesh.matrixWorld);
      if (read.dot(up) < PROBE_FACING) continue;
      best = hit; this.normal.copy(read);
    }
    return best ? {collider: this.owner.get(best.object)!, point: best.point} : null;
  }

  private sample(collider: number, point: THREE.Vector3, face: THREE.Vector3, heading: THREE.Vector3): THREE.Vector3 {
    const up = face;
    // (a heading straight up the support's normal has no line in its plane: the archive reads the world's up
    // instead, and where that has none either its four wheels stand on the centre)
    if (Math.abs(heading.dot(up)) > .9999) this.along.set(0, 1, 0); else this.along.copy(heading);
    this.along.addScaledVector(up, -this.along.dot(up));
    if (this.along.lengthSq() < 1e-10) this.along.set(0, 0, 0); else this.along.normalize();
    this.side.crossVectors(up, this.along);
    const lift = PROBE_LIFT * PARK_SCALE;
    this.origin.copy(point).addScaledVector(up, lift);
    const middle = this.cast(up);
    if (!middle) return face;
    const support = middle.collider;
    this.centre.copy(middle.point);
    this.sum.copy(this.normal).multiplyScalar(2);
    for (const [across, forward] of WHEELS) {
      this.origin.copy(point).addScaledVector(this.side, across * PARK_SCALE).addScaledVector(this.along, forward * PARK_SCALE).addScaledVector(up, lift);
      if (this.cast(up)) this.sum.add(this.normal);
    }
    if (this.sum.lengthSq() < 1e-10) return face;
    this.sum.normalize();
    // At a deck edge another collider can lie under the probe. Only the actual
    // support face supplies the centre. An open edge stays open.
    const distance = (point.x - this.centre.x) * this.sum.x + (point.y - this.centre.y) * this.sum.y + (point.z - this.centre.z) * this.sum.z;
    if (support === collider && Math.abs(distance) < PROBE_NEAR * PARK_SCALE) face.copy(this.sum);
    return face;
  }
}

/** Hand a packed park to a level. Parts of the archive that move under its own simulation stand where they were
 * read: its rope lines and conveyors are handed on with it for shopifyParkMotion.ts to move. */
export function adoptPackedPark(level: Level, park: PackedPark): AdoptedPark {
  const {header} = park;
  const source = (line: PackedLine): ParkLineSource => ({name: line.name, isLoop: line.loop, isRope: line.rope,
    waypoints: points(line.points), ...(line.rights?.length ? {rights: points(line.rights)} : {})});
  const copingSources = header.copings.map(source), railSources = header.rails.map(source);
  const copings = copingSources.map(coping => {
    const line = coping.waypoints.map(worldPoint);
    if (coping.isLoop && line.length > 2 && line[0].distanceToSquared(line[line.length - 1]) > 1e-8) line.push(line[0].clone());
    return line;
  });
  const seen = new Set<string>(), rails: Rail[] = [], ropes: {rail: Rail; name: string}[] = [];
  for (const line of [...copingSources, ...railSources]) {
    const at = line.waypoints.map(riderPoint), key = railKey(at);
    if (at.length < 2 || seen.has(key)) continue;
    seen.add(key);
    const rail = new Rail(at, false, line.isLoop);
    rail.coping = copingSources.includes(line);
    rail.object.name = line.name || (rail.coping ? 'Shopify coping' : 'Shopify rail');
    rails.push(rail);
    if (line.isRope && !rail.coping) ropes.push({rail, name: line.name});
  }

  interface Entry extends ParkCollider { mesh: THREE.Mesh; ramp: boolean; rock?: boolean; facets: Facets | null }
  const entries: Entry[] = [];
  for (const collider of header.colliders) {
    // What the archive's own simulation moves was read wherever it was at the time: a conveyor's box
    // (shopifyParkMotion.ts makes its own, from the belt's own list) or a cargo robot and the box it carries.
    if (collider.moving) continue;
    const vertices = collider.vertices ? park.floats.subarray(collider.vertices[0], collider.vertices[0] + collider.vertices[1]) : null;
    const indices = collider.indices ? park.indices.subarray(collider.indices[0], collider.indices[0] + collider.indices[1]) : null;
    const trimesh = !!vertices?.length && !!indices?.length;
    const geometry = parkColliderGeometry({vertices, indices,
      ...(collider.halfExtents ? {halfExtents: {x: collider.halfExtents[0], y: collider.halfExtents[1], z: collider.halfExtents[2]}} : {}),
      radius: collider.radius, halfHeight: collider.halfHeight}, collider.mirrored);
    if (!geometry) continue;
    const mesh = parkColliderMesh(geometry, collider.name, collider.moving);
    if (collider.walls) mesh.userData.climbed = collider.walls;
    if (collider.surface) mesh.userData.surfaceName = collider.surface;
    mesh.position.fromArray(collider.position); mesh.quaternion.fromArray(collider.rotation);
    mesh.updateMatrixWorld(true);
    entries.push({mesh, moving: collider.moving, parts: [mesh], ramp: collider.ramp, rock: collider.rock, facets: trimesh ? facetsOf(geometry) : null});
  }
  // Shopify authors a bowl, its deck and sometimes its back wall inside the
  // same named object. Only the measured transition gets vert ownership.
  const groups = new Map<string, THREE.Mesh[]>(), owners = new Map<THREE.Mesh, Entry>();
  for (const entry of entries) {
    owners.set(entry.mesh, entry);
    const key = entry.moving ? entry.mesh.uuid : entry.mesh.name;
    let group = groups.get(key); if (!group) groups.set(key, group = []); group.push(entry.mesh);
  }
  const fixedPaths = copings.filter((_, i) => !header.copings[i].moving);
  const pathBounds = copings.map(line => new THREE.Box3().setFromPoints(line));
  const generated = new Set<THREE.Vector3[]>();
  const measured = [...groups.values()].filter(meshes => !meshes.every(mesh => owners.get(mesh)!.rock)).map(meshes => ({meshes,
    hinted: meshes.some(mesh => owners.get(mesh)!.ramp || legacyTransition.test(mesh.name))}));
  for (const {mesh, source: from, paths} of mapPark(measured)) {
    const owner = owners.get(from)!;
    if (owner.mesh !== mesh) owner.parts.push(mesh);
    const bounds = new THREE.Box3().setFromObject(mesh).expandByScalar(2);
    const nearby = copings.filter((_, i) => bounds.intersectsBox(pathBounds[i]));
    const lines = owner.moving ? nearby : [...nearby, ...paths];
    if (!owner.moving) for (const path of paths) generated.add(path);
    ownTransition(mesh, lines);
  }
  // Only recordings made while the hedge guides were solid need their facets.
  if (solidHedgeReplay()) for (const solid of header.modelSolids ?? []) {
    const geometry = parkColliderGeometry(solid);
    if (!geometry) continue;
    const mesh = parkColliderMesh(geometry, solid.name);
    entries.push({mesh, moving: false, parts: [mesh], ramp: false, facets: facetsOf(geometry)});
  }
  // Everything above measured the park in its own metres.
  // What the level itself stands in the park (the pad he leaves by) is ground like the park's own.
  const own = [...level.groundMeshes];
  enlargePark(entries, [...copings, ...generated]);
  const solids = adoptPark(level, entries, rails, [...fixedPaths, ...generated]);
  for (const mesh of own) level.parkSurfaces?.add(mesh);
  if (header.swept) for (const mesh of entries.flatMap(entry => entry.parts)) if (!mesh.userData.vert) mesh.userData.sweptLanding = true;
  // The level draws its own root, and the park's picture is drawn apart from its ground: the ground itself is unseen.
  for (const mesh of [...entries.flatMap(entry => entry.parts), ...solids]) {
    (mesh.material as THREE.Material).visible = false;
    mesh.castShadow = mesh.receiveShadow = false;
  }
  const probe = new WheelProbe(level);
  entries.forEach((entry, id) => probe.add(id, entry.parts, entry.facets));

  const water = header.water ?? [];
  const sea = (x: number, z: number): number | null => {
    const px = x * RIDER_SCALE, pz = z * RIDER_SCALE;
    let y: number | null = null;
    for (const sheet of water)
      if (px >= sheet.minX && px <= sheet.maxX && pz >= sheet.minZ && pz <= sheet.maxZ) y = y === null ? sheet.y : Math.max(y, sheet.y);
    return y === null ? null : y * PARK_SCALE;
  };
  const marker = header.marker;
  const sheets = water.map(sheet => ({y: sheet.y * PARK_SCALE, box: new THREE.Box2(
    new THREE.Vector2(sheet.minX * PARK_SCALE, sheet.minZ * PARK_SCALE), new THREE.Vector2(sheet.maxX * PARK_SCALE, sheet.maxZ * PARK_SCALE))}));
  const land = (header.land ?? []).map(b => new THREE.Box2(new THREE.Vector2(b.minX * PARK_SCALE, b.minZ * PARK_SCALE), new THREE.Vector2(b.maxX * PARK_SCALE, b.maxZ * PARK_SCALE)));
  // The sea is swum, as the main game's water is (the archive handed its rider back to dry ground instead): he
  // falls in, swims, and walks out up the beach. Its surface is an unseen sheet; the park's picture draws the sea.
  for (const sheet of sheets) {
    const size = new THREE.Vector2(), centre = new THREE.Vector2();
    sheet.box.getSize(size); sheet.box.getCenter(centre);
    const plane = land.length ? sheetRound(sheet.box, land) : new THREE.PlaneGeometry(size.x + 2 * SEA_SWIM_MARGIN, size.y + 2 * SEA_SWIM_MARGIN).rotateX(-Math.PI / 2);
    const mesh = new THREE.Mesh(plane, new THREE.MeshBasicMaterial({visible: false}));
    mesh.name = 'Shopify sea';
    mesh.position.set(land.length ? 0 : centre.x, sheet.y, land.length ? 0 : centre.y);
    level.addSwimmingWater(mesh, SEA_SWIM_DEPTH);
    solids.push(mesh);
  }
  const parts = new Map<string, THREE.Mesh[]>();
  for (const entry of entries) {
    const list = parts.get(entry.mesh.name);
    if (list) list.push(...entry.parts); else parts.set(entry.mesh.name, [...entry.parts]);
  }
  return {solids, copings: copingSources, sea, water: sheets, ropes, parts,
    spawn: marker ? riderPoint({x: marker.foot[0], y: marker.foot[1], z: marker.foot[2]}) : null,
    heading: marker ? worldPoint({x: marker.forward[0], y: marker.forward[1], z: marker.forward[2]}).setY(0).normalize() : null,
    colliders: entries.length, faces: entries.reduce((sum, entry) => sum + entry.parts.reduce((n, mesh) => n + (mesh.geometry.index?.count ?? 0) / 3, 0), 0),
    rails: rails.length};
}
