import * as THREE from 'three';
import type { Level } from './level';
import { kineticPose } from './kineticPlatforms';
import { CONST } from './tuning';

const UP = new THREE.Vector3(0, 1, 0);
const DOWN = new THREE.Vector3(0, -1, 0);
const STEP = CONST.fixedStep;
const MAX_STEPS = Math.ceil(5 / STEP);

type Mover = Level['movers'][number];
type NextHeight = (point: THREE.Vector3, speed: number, elapsed: number) => number;

/** The first support the airborne feet can contact if their present travel
 * continues. This only reads collision, never the camera's ground or the
 * player's contact/ledge state. All positions are in world coordinates. */
export class LandingIndicator {
  readonly point = new THREE.Vector3();
  readonly normal = new THREE.Vector3();
  supportWidth = 0;
  private readonly support = new THREE.Box3();
  private readonly ray = new THREE.Raycaster();
  private readonly hits: THREE.Intersection[] = [];
  private readonly heights = new Float64Array(MAX_STEPS + 1);
  private readonly normalMatrix = new THREE.Matrix3();
  private readonly feet = new THREE.Vector3();
  private readonly n = new THREE.Vector3();
  private readonly future = new THREE.Vector3();
  private readonly span = new THREE.Box3();
  private readonly bounds: THREE.Box3[] = [];
  private readonly sphere = new THREE.Sphere();
  private readonly surfaces: THREE.Mesh[] = [];
  private readonly movers: Mover[] = [];
  private readonly crates: Level['crates'] = [];
  private readonly pits: THREE.Box3[] = [];
  private readonly walls: THREE.Box3[] = [];
  private height = -Infinity;
  private fatal = false;

  // Cull once for the flight, rather than raycasting the level at every tick.
  private collect(level: Level): void {
    const { span } = this;
    const size = Math.max(span.max.x - span.min.x, span.max.z - span.min.z);
    const center = span.getCenter(this.future);
    // Limit spatial index queries after a teleport or a very long glide.
    const index = size < 200 ? level.parkSurfaces : undefined;
    const meshes = index?.nearby(center.x, center.z, size / 2) ?? level.groundMeshes;
    for (const mesh of meshes) {
      const data = mesh.userData;
      const crumble = level.crumbles[data.crumbleId];
      if (crumble?.state === 'fall' || crumble?.state === 'gone') continue;
      const mover = level.movers[data.moverId];
      if (mover?.mesh === mesh) { this.movers.push(mover); continue; }
      const geometry = mesh.geometry;
      if (!geometry.boundingSphere) geometry.computeBoundingSphere();
      if (!span.intersectsSphere(this.sphere.copy(geometry.boundingSphere!).applyMatrix4(mesh.matrixWorld))) continue;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      const box = this.bounds[this.surfaces.length] ??= new THREE.Box3();
      box.copy(geometry.boundingBox!).applyMatrix4(mesh.matrixWorld);
      if (span.intersectsBox(box)) this.surfaces.push(mesh);
    }
    for (const box of level.pitBoxes) if (span.intersectsBox(box)) this.pits.push(box);
    for (const box of level.walls) if (span.intersectsBox(box)) this.walls.push(box);
    for (const crate of level.crates)
      if (crate.alive && !crate.pending && span.intersectsBox(crate.box)) this.crates.push(crate);
  }

  private consider(offsetY: number, previousY: number): void {
    for (const hit of this.hits) {
      if (!hit.face || hit.point.y + offsetY <= this.height) continue;
      const n = this.n.copy(hit.face.normal).applyNormalMatrix(this.normalMatrix.getNormalMatrix(hit.object.matrixWorld));
      if (n.y < .2) continue; // undersides and walls
      const data = hit.object.userData, pipe = data.halfpipe;
      if (pipe && !pipe.isRideSide(pipe.crossCoord(hit.point.x, hit.point.z), previousY - offsetY)) continue;
      this.height = hit.point.y + offsetY;
      this.fatal = !!(data.lethal || data.outOfBounds);
      this.point.copy(hit.point);
      this.normal.copy(n);
      const geometry = (hit.object as THREE.Mesh).geometry;
      if (!geometry.boundingBox) geometry.computeBoundingBox();
      this.support.copy(geometry.boundingBox!).applyMatrix4(hit.object.matrixWorld);
      this.supportWidth = Math.min(this.support.max.x - this.support.min.x, this.support.max.z - this.support.min.z);
    }
    this.hits.length = 0;
  }

  /** Read the point in the future deck's local frame, but draw it on the
   * visible deck now. The next Player.step sees the current mover transform. */
  private movingTop(mover: Mover, elapsed: number, top: number, previousY: number): void {
    const { mesh, base, axisV, amp, speed, phase, orbit, spin } = mover;
    kineticPose(base, axisV, amp, speed, phase, (mover.poseTime ?? 0) + elapsed, orbit, this.future);
    const offset = this.future.y - mesh.position.y;
    const origin = this.ray.ray.origin.set(this.feet.x, top, this.feet.z).sub(this.future);
    if (spin) origin.applyAxisAngle(UP, -THREE.MathUtils.degToRad(spin) * elapsed);
    origin.add(mesh.position);
    this.ray.intersectObject(mesh, false, this.hits);
    this.consider(offset, previousY);
  }

  predict(level: Level, start: THREE.Vector3, dx: number, vy: number, dz: number,
    advance: NextHeight, overlaps: (box: THREE.Box3, x: number, z: number) => boolean): boolean {
    // Integrate the vertical path once. Stop at the kill plane and only query
    // scenery inside the resulting flight bounds, even on very deep courses.
    const { feet, heights, span } = this;
    feet.copy(start);
    heights[0] = start.y;
    let steps = 0, apex = 0;
    while (steps < MAX_STEPS && feet.y > level.killY) {
      steps++;
      vy = advance(feet, vy, steps * STEP);
      heights[steps] = feet.y;
      if (vy > 0) apex = steps;
    }
    if (steps === apex) return false;
    feet.set(start.x + dx * steps, heights[steps], start.z + dz * steps);
    span.makeEmpty().expandByPoint(start).expandByPoint(feet);
    span.max.y = heights[apex];
    span.expandByScalar(.6);
    this.collect(level);
    const landed = this.trace(level, start, dx, dz, apex, steps, overlaps);
    // Avoid retaining the previous level's scene graph when the player warps.
    this.surfaces.length = this.movers.length = this.crates.length = this.pits.length = this.walls.length = 0;
    return landed;
  }

  private trace(level: Level, start: THREE.Vector3, dx: number, dz: number, apex: number, steps: number,
    overlaps: (box: THREE.Box3, x: number, z: number) => boolean): boolean {
    const { feet, heights, ray } = this;
    ray.ray.direction.copy(DOWN);
    for (let i = 1; i <= steps; i++) {
      feet.set(start.x + dx * i, heights[i], start.z + dz * i);
      if (i <= apex) {
        if (this.blocked(level)) return false;
        continue;
      }
      // Match stepAir's reachable-height retry. A higher deck in the same
      // column cannot mask a lower one, even on a fast drop or a narrow step.
      const previousY = heights[i - 1];
      const top = Math.max(previousY + .05, feet.y + .35), bottom = feet.y - .05;
      this.height = -Infinity;
      this.fatal = false;
      ray.ray.origin.set(feet.x, top, feet.z);
      ray.far = top - bottom;
      for (let j = 0; j < this.surfaces.length; j++) {
        const { min, max } = this.bounds[j];
        if (bottom > max.y || top < min.y || feet.x < min.x || feet.x > max.x ||
            feet.z < min.z || feet.z > max.z) continue;
        ray.intersectObject(this.surfaces[j], false, this.hits);
      }
      this.consider(0, previousY);
      for (const mover of this.movers) this.movingTop(mover, (i - 1) * STEP, top, previousY);
      for (const crate of this.crates) {
        const box = crate.box, lid = box.max.y;
        if (lid < bottom || lid > top || lid <= this.height || !overlaps(box, feet.x, feet.z)) continue;
        this.height = lid;
        this.fatal = !!crate.nitro;
        box.clampPoint(feet, this.point).y = lid;
        this.normal.copy(UP);
        this.supportWidth = Math.min(box.max.x - box.min.x, box.max.z - box.min.z);
      }
      if (this.fatal) return false;
      const landed = this.height > -Infinity;
      if (landed) feet.y = this.height;
      if (this.blocked(level)) return false;
      if (landed) return true;
    }
    return false;
  }

  private blocked(level: Level): boolean {
    const feet = this.feet;
    if (feet.y <= level.killY) return true;
    for (const pit of this.pits)
      if (pit.containsPoint(feet) && !level.pitMissesPoly(pit, feet.x, feet.z)) return true;
    for (const wall of this.walls)
      if (feet.y < wall.max.y - .05 && wall.containsPoint(feet)) return true;
    return false;
  }
}
