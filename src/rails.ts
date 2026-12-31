// Grind rails are authored polylines. Grinding is NOT physics: once attached,
// the rail owns the player's position and moves it along the path by arc
// length at a constant authored grind speed.

import * as THREE from 'three';
import type { Turning } from './setPieces';
import {mergeGeometries} from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** Batch visual segments within each rail, keeping the gameplay polyline and
 * independently moving/hidden rail groups untouched. No shape simplification. */
export function batchRailVisuals(group:THREE.Group):void {
  const cells=new Map<string,THREE.Mesh[]>();
  for(const child of group.children){
    if(!(child instanceof THREE.Mesh)||Array.isArray(child.material)||!child.visible)continue;
    const key=`${child.material.uuid}:${Math.floor(child.position.x/16)}:${Math.floor(child.position.z/16)}`;
    const cell=cells.get(key)??[];cell.push(child);cells.set(key,cell);
  }
  for(const pieces of cells.values()){
    if(pieces.length<2)continue;
    const geometries=pieces.map(mesh=>{mesh.updateMatrix();return mesh.geometry.clone().applyMatrix4(mesh.matrix);});
    const geometry=mergeGeometries(geometries);geometries.forEach(g=>g.dispose());
    if(!geometry)continue;
    geometry.computeBoundingBox();geometry.computeBoundingSphere();
    const mesh=new THREE.Mesh(geometry,pieces[0].material);mesh.name='Batched rail segments';
    mesh.castShadow=pieces[0].castShadow;mesh.receiveShadow=pieces[0].receiveShadow;
    group.add(mesh);
    for(const piece of pieces){piece.removeFromParent();piece.geometry.dispose();}
  }
}

export interface RailSample {
  t: number; // arc length along the rail
  point: THREE.Vector3;
  tangent: THREE.Vector3; // unit, pointing toward increasing t
  distance: number; // 3D distance from the queried position
}

export interface RailSharpCorner {
  /** Arc length of the authored polyline node. */
  t: number;
  /** Direction change in radians along the requested travel direction. */
  angle: number;
  incoming: THREE.Vector3;
  outgoing: THREE.Vector3;
}

/** A mill bar turns in the same frame and on the same clock as a turning
 * scenery mesh. Both the visible tube and the contact path are baked in
 * world coordinates. Always work from the rest shape, never integrate deltas. */
export class TurningRail {
  private readonly axis: THREE.Vector3;
  private readonly rate: number;
  private readonly offsets: THREE.Vector3[];

  constructor(readonly rail: Rail, private readonly pivot: THREE.Vector3, turn: Turning) {
    rail.turning = true;
    this.axis = new THREE.Vector3(...turn.axis).normalize();
    this.rate = THREE.MathUtils.degToRad(turn.speed);
    this.offsets = rail.points.map(p => p.clone().sub(pivot));
  }

  update(time: number): void {
    const { object, points } = this.rail;
    object.quaternion.setFromAxisAngle(this.axis, this.rate * time % (2 * Math.PI));
    object.position.copy(this.pivot).negate().applyQuaternion(object.quaternion).add(this.pivot);
    for (let i = 0; i < points.length; i++)
      points[i].copy(this.offsets[i]).applyQuaternion(object.quaternion).add(this.pivot);
    this.rail.rebake();
  }
}

interface RailSupports {
  inset: number;
  height: number;
  floating?: boolean;
  stripe?: string;
}

export class Rail {
  readonly points: THREE.Vector3[];
  totalLength: number;
  readonly object: THREE.Group;
  // A rail that is not there right now. The sky-bridge ropes snap and fall,
  // and a fallen rope's Rail stays in level.rails with its nodes wherever the
  // plunge left them — a grindable line hanging in empty air where nothing is
  // drawn. Clearing this takes it out of every grind query until it restrings.
  grindable = true;
  turning = false;

  // A vertical hang has no speed along the line. Either end of a
  // rotating bar can arrive at that lip, so take the longer way in.
  entryDirection(along: number, t: number): 1 | -1 {
    if (this.turning && !this.closed && Math.abs(along) < 1e-6) return t > this.totalLength / 2 ? -1 : 1;
    return along >= 0 ? 1 : -1;
  }
  // A ramp's flush lip is a grind target, not a freestanding street barrier.
  coping = false;
  /** Set as a trip hazard (a crash yard's crossbar): never clambered over. It keeps the older
   * rule, so a fast skate into it catches a truck and goes over the bars. */
  trip = false;
  /** How much of the ground's slope pull a grind feels on this rail. 1 is every ordinary rail: a climb
   * costs what the same hill would. A living rail that lifts its rider along with it asks for less. */
  slopeGravity = 1;
  /** The pace (m/s) this rail draws a slower grind up to; 0, as on every ordinary rail, leaves a grind its own. A
   * living rail hauls its rider in, and a line that runs beside a train is never ridden at a crawl. `drivePull` is
   * how hard it draws (m/s²). */
  drive = 0;
  drivePull = 8;
  /** How hard it lets a faster grind fall back to that pace (m/s²); 0 leaves it alone. Along a line that never ends,
   * what each hop adds would otherwise add up. */
  settle = 0;
  /** Caught from this much further off than an ordinary rail (m), and before one that is nearer by less than that. */
  magnet = 0;
  /** How restless the balance needle is on this rail. 1 is every ordinary bar; something broader underfoot is steadier. */
  wobble = 1;
  /** How fast the needle goes on this rail: its drift, its wander and what the stick does to it alike. 1 is every ordinary
   * bar; at less, a thumb has longer to see where it is off to, and pushes it less far past the middle. */
  needlePace = 1;
  /** A stick still held the way he hopped pushes the needle over only by degrees for at least this long after a catch (s). */
  catchEase = 0;
  /** Sunk in the deck it runs along, as a tramline is: rolled across, and landed on, like the deck itself. */
  flush = false;
  /** Where the ground beside this rail ends, a rider who goes on along it within `reach` metres of the line does not fall: on
   * foot he walks it like a tightrope, at up to `speed` m/s, and on the board he drops into a grind. null, as on every
   * ordinary rail: he falls. */
  runOn: { reach: number; speed: number } | null = null;
  /** There is only a drop beside this line. A hop off it comes down on whichever of these is nearest to where the stick would have
   * taken him, this one among them if it is named: a thumb that is busy with the needle does not throw him off the line.
   * Nor is it too slow for him: the stick is heard for a tenth of a second after he has left, and pushed on and aside at once it is aside.
   * And where the line runs out under him, what he still has on the needle does not turn his board.
   * `ground`: there is something there to come down on. null, as on every ordinary rail, or none named: he goes where the stick takes him. */
  hopsTo: ((ground: boolean) => readonly Rail[]) | null = null;
  /** False for a thing nobody could stand on, a live one say: coming down on it on foot is never a tightrope walk. */
  walkable = true;
  /** It is part of something that gives way (toonWrecks.ts): whoever grinds it when it stops being there is let go of. */
  letsGo = false;
  /** A floating bar can go under and resurface upstream. */
  readonly floating: boolean;
  private readonly arrival?: { group: THREE.Group; foam: THREE.MeshBasicMaterial };
  private hasVisual = true;
  /** A BAR: a rail that draws its own tube and stands free on its posts. A body does not pass
   * through one. Met across his travel it is clambered over; met along it, it is run into.
   * A kerb's edge, a ramp's lip, a rope, a berm's top, a handrail drawn by something else and
   * a bar set as a trip hazard are grind lines, and keep the older rule (a walk is curbed, a
   * fast skate trips). */
  get hasBarVisual(): boolean { return this.hasVisual; }
  get bar(): boolean { return this.hasVisual && !this.coping && !this.trip; }

  private segDirs: THREE.Vector3[] = [];
  private segLengths: number[] = [];
  private cumLengths: number[] = []; // arc length at the start of each segment
  private queryBounds = new THREE.Box3();
  private queryBoundsOrigin = new THREE.Vector3();
  private queryBoundsDirty = true;

  constructor(points: THREE.Vector3[], visual = true, readonly closed = false,
    supports?: RailSupports) {
    if (points.length < 2) throw new Error('rail needs at least 2 points');
    if (closed && points[0].distanceToSquared(points[points.length - 1]) > 1e-10)
      points = [...points, points[0].clone()];
    this.points = points;
    this.hasVisual = visual;
    this.floating = supports?.floating === true;
    if (this.floating) {
      this.walkable = false;
      if (visual) this.arrival = {
        group: new THREE.Group(),
        foam: new THREE.MeshBasicMaterial({ color: 0xc8faff, transparent: true, depthWrite: false }),
      };
    }

    let total = 0;
    for (let i = 0; i < points.length - 1; i++) {
      const dir = points[i + 1].clone().sub(points[i]);
      const len = dir.length();
      this.cumLengths.push(total);
      this.segLengths.push(len);
      this.segDirs.push(dir.normalize());
      total += len;
    }
    this.totalLength = total;

    this.object = this.hasVisual ? this.buildVisual(supports) : new THREE.Group();
  }

  // RE-BAKE after moving the nodes.
  //
  // Segment directions, lengths and arc offsets are computed once in the
  // constructor, which is why the only motion a live rail may normally make is
  // a rigid translation. A rope that SAGS is a stretch: its nodes drop but its
  // baked directions stay horizontal, so closest()/pointAt() keep returning
  // the taut line — a flat step per segment with a hard vertical pop at every
  // node, up to a third of a metre off the rope you can see. Anything that
  // deforms a rail non-rigidly must call this immediately afterwards so the
  // grind path is the line that is actually drawn. Arc length changes with the
  // shape, so a rider's grindT shifts slightly along the span; that is far
  // smaller than the staircase it replaces.
  rebake(): void {
    this.queryBoundsDirty = true;
    let total = 0;
    for (let i = 0; i < this.points.length - 1; i++) {
      const dir = this.segDirs[i] ??= new THREE.Vector3();
      const len = dir.subVectors(this.points[i + 1], this.points[i]).length();
      this.cumLengths[i] = total;
      this.segLengths[i] = len;
      if (len > 1e-9) dir.divideScalar(len);
      else dir.set(1, 0, 0);
      total += len;
    }
    // (a living rail may have fewer nodes than it had)
    this.segDirs.length = this.segLengths.length = this.cumLengths.length = this.points.length - 1;
    this.totalLength = total;
  }

  /** Move the baked path without changing its directions or arc lengths. */
  translate(delta: THREE.Vector3): void {
    for (const point of this.points) point.add(delta);
    this.invalidateQueryBounds();
  }

  /** Notify a node restore that intentionally retains the current bake. */
  invalidateQueryBounds(): void { this.queryBoundsDirty = true; }

  /** Conservative distance to the actual baked path. The origin check also
   * supports existing direct rigid moves; owned moves explicitly invalidate. */
  distanceLowerBound(pos: THREE.Vector3): number {
    if (this.queryBoundsDirty || !this.queryBoundsOrigin.equals(this.points[0])) {
      this.queryBounds.makeEmpty();
      for (let i = 0; i < this.segLengths.length; i++) {
        const a = this.points[i];
        this.queryBounds.expandByPoint(a);
        // Use the baked endpoint, matching closestDistance() even when
        // normalization puts it a floating-point step past the authored node.
        railBoundsEnd.copy(a).addScaledVector(this.segDirs[i], this.segLengths[i]);
        this.queryBounds.expandByPoint(railBoundsEnd);
      }
      this.queryBoundsOrigin.copy(this.points[0]);
      this.queryBoundsDirty = false;
    }
    const min = this.queryBounds.min, max = this.queryBounds.max;
    const x = Math.max(min.x-pos.x, 0, pos.x-max.x);
    const y = Math.max(min.y-pos.y, 0, pos.y-max.y);
    const z = Math.max(min.z-pos.z, 0, pos.z-max.z);
    return Math.sqrt(x*x+y*y+z*z);
  }

  // Closest point on the polyline to `pos`, as arc length + tangent. Only the
  // place found becomes objects: a road's edge has a thousand segments.
  closest(pos: THREE.Vector3): RailSample {
    let nearest = 0, along = 0, distance = Infinity;
    for (let i = 0; i < this.segLengths.length; i++) {
      const a = this.points[i], d = this.segDirs[i];
      const on = THREE.MathUtils.clamp((pos.x-a.x)*d.x + (pos.y-a.y)*d.y + (pos.z-a.z)*d.z, 0, this.segLengths[i]);
      const x = a.x + d.x*on - pos.x, y = a.y + d.y*on - pos.y, z = a.z + d.z*on - pos.z;
      const far = Math.sqrt(x*x+y*y+z*z);
      if (i > 0 && !(far < distance)) continue;
      nearest = i; along = on; distance = far;
    }
    const tangent = this.segDirs[nearest].clone();
    return { t: this.cumLengths[nearest] + along, point: this.points[nearest].clone().addScaledVector(tangent, along), tangent, distance };
  }

  /** Same baked-segment distance as closest(), without allocating a sample
   * for every distant edge. Only the winning rail needs point/tangent objects. */
  closestDistance(pos: THREE.Vector3): number {
    let best = Infinity;
    for (let i = 0; i < this.segLengths.length; i++) {
      const a = this.points[i], d = this.segDirs[i];
      const along = THREE.MathUtils.clamp((pos.x-a.x)*d.x + (pos.y-a.y)*d.y + (pos.z-a.z)*d.z, 0, this.segLengths[i]);
      const x = a.x + d.x*along - pos.x, y = a.y + d.y*along - pos.y, z = a.z + d.z*along - pos.z;
      const distance = Math.sqrt(x*x+y*y+z*z);
      if (distance < best) best = distance;
    }
    return best;
  }

  // Closest point on the polyline measured in the XZ plane only (ignoring
  // height), plus the rail's local tangent and the interpolated rail height
  // there. Used by the on-foot rail block / high-speed trip, which cares about
  // horizontal proximity to the rail line and tests vertical overlap
  // separately (a rail overhead or underfoot must not block you).
  closestXZ(pos: THREE.Vector3): { point: THREE.Vector3; tangent: THREE.Vector3; distXZ: number } {
    let best: { point: THREE.Vector3; tangent: THREE.Vector3; distXZ: number } | null = null;
    for (let i = 0; i < this.segLengths.length; i++) {
      const a = this.points[i];
      const dir = this.segDirs[i];
      const len = this.segLengths[i];
      // Project (pos - a) onto the segment's XZ SHADOW. dir is a 3D unit
      // vector, so (dir.x, dir.z) is NOT unit length on a sloped rail — it is
      // sqrt(1 - dir.y^2). Dotting against it raw (as this did) scales the
      // parameter down, dragging the returned point back toward the segment
      // start: distXZ came out too big and point.y too high, so on a steep
      // rail the on-foot block and the high-speed trip both under-triggered.
      // Divide by |xz|^2 for the true arc parameter; the clamp stays in 3D
      // arc units because addScaledVector below walks the 3D direction.
      const ox = pos.x - a.x;
      const oz = pos.z - a.z;
      const dxz2 = dir.x * dir.x + dir.z * dir.z;
      // A purely vertical segment has no XZ shadow: its whole length collapses
      // to one point in plan view, so clamp to the start rather than skipping
      // it (skipping could leave best null on an all-vertical rail, and both
      // callers dereference the result).
      const along =
        dxz2 < 1e-9
          ? 0
          : THREE.MathUtils.clamp((ox * dir.x + oz * dir.z) / dxz2, 0, len);
      const point = a.clone().addScaledVector(dir, along); // carries the rail's Y here
      const dxz = Math.hypot(pos.x - point.x, pos.z - point.z);
      if (!best || dxz < best.distXZ) best = { point, tangent: dir.clone(), distXZ: dxz };
    }
    return best!;
  }

  wrapDistance(t: number): number {
    return this.closed && this.totalLength > 0
      ? ((t % this.totalLength) + this.totalLength) % this.totalLength
      : t;
  }

  pointAt(t: number): THREE.Vector3 {
    t = this.wrapDistance(t);
    const i = this.segmentIndexAt(t);
    const local = THREE.MathUtils.clamp(t - this.cumLengths[i], 0, this.segLengths[i]);
    return this.points[i].clone().addScaledVector(this.segDirs[i], local);
  }

  tangentAt(t: number): THREE.Vector3 {
    return this.segDirs[this.segmentIndexAt(this.wrapDistance(t))].clone();
  }

  /**
   * First unsmoothed corner crossed by one grind step. Curves are authored as
   * dense, gently turning segments and remain continuous; a raw right-angle
   * polyline node is an edge to launch from, not a free instant redirect.
   */
  sharpCornerBetween(
    from: number,
    to: number,
    minimumAngle: number,
  ): RailSharpCorner | null {
    if (!(this.totalLength > 0)) return null;
    const forward = to >= from;
    const epsilon = 1e-7;
    const first = this.closed ? 0 : 1;
    const start = forward ? first : this.segDirs.length - 1;
    const end = forward ? this.segDirs.length : first - 1;
    const step = forward ? 1 : -1;
    const firstLap = this.closed ? Math.floor(from / this.totalLength) : 0;
    const lastLap = this.closed ? Math.floor(to / this.totalLength) : 0;
    for (let lap = firstLap; lap !== lastLap + step; lap += step) {
      for (let index = start; index !== end; index += step) {
        const boundary = this.cumLengths[index] + lap * this.totalLength;
        const crossed = forward
          ? boundary > from + epsilon && boundary <= to + epsilon
          : boundary < from - epsilon && boundary >= to - epsilon;
        if (!crossed) continue;
        const previous = (index + this.segDirs.length - 1) % this.segDirs.length;
        const incoming = forward
          ? this.segDirs[previous].clone()
          : this.segDirs[index].clone().negate();
        const outgoing = forward
          ? this.segDirs[index].clone()
          : this.segDirs[previous].clone().negate();
        const angle = incoming.angleTo(outgoing);
        if (angle >= minimumAngle) {
          return { t: boundary, angle, incoming, outgoing };
        }
      }
    }
    return null;
  }

  private segmentIndexAt(t: number): number {
    for (let i = this.segLengths.length - 1; i >= 0; i--) {
      if (t >= this.cumLengths[i]) return i;
    }
    return 0;
  }

  /** Swap the stock floats once the scenery asset has loaded. The rings
   * belong to the current, so they survive the change of body. */
  replaceFloatBody(body: THREE.Object3D, foamColour: number): void {
    if (!this.arrival) return;
    const materials = new Set<THREE.Material>();
    for (const part of [...this.object.children]) {
      if (!(part instanceof THREE.Mesh)) continue;
      part.removeFromParent();
      part.geometry.dispose();
      materials.add(part.material);
    }
    for (const material of materials) material.dispose();
    this.arrival.foam.color.setHex(foamColour);
    this.object.add(body);
  }

  // The two rings mark where the next pair of floats will break the
  // surface. Keep them still even while this bar is far downstream.
  signalArrival(seconds: number, upstream: number, axis: THREE.Vector3, offset: THREE.Vector3): void {
    if (!this.arrival) return;
    const { group: rings, foam } = this.arrival;
    rings.visible = seconds >= -1.15 && seconds < .65;
    if (!rings.visible) return;
    rings.position.copy(axis).multiplyScalar(upstream).sub(offset);
    const t = (seconds + 1.15) / 1.8;
    foam.opacity = 1 - THREE.MathUtils.smoothstep(t, .65, 1);
    for (const ring of rings.children) ring.scale.setScalar(.2 + 1.25 * t);
  }

  private buildVisual(supports?: RailSupports): THREE.Group {
    const group = new THREE.Group();
    const stripe = supports?.stripe;
    const mat = new THREE.MeshLambertMaterial({ color: stripe ?? (this.floating ? 0xf0faff : 0xc8d8e8),
      emissive: stripe ? 0x532200 : 0x223344 });
    const up = new THREE.Vector3(0, 1, 0);
    const radius = this.floating || stripe ? .135 : .09;
    for (let i = 0; i < this.segLengths.length; i++) {
      const geo = new THREE.CylinderGeometry(radius, radius, this.segLengths[i], 6);
      const mesh = new THREE.Mesh(geo, mat);
      mesh.position.copy(this.points[i]).addScaledVector(this.segDirs[i], this.segLengths[i] / 2);
      mesh.quaternion.setFromUnitVectors(up, this.segDirs[i]);
      group.add(mesh);
    }
    if (stripe && this.totalLength > 3) {
      group.userData.banded = true;
      // Rings are part of the bar. They sweep, slide and change ends
      // with the exact same parent transform as the contact tube.
      const dark = new THREE.MeshLambertMaterial({ color: 0x382451 });
      const bright = new THREE.MeshLambertMaterial({ color: 0xfff1c2, emissive: 0x683c14 });
      for (const end of [0, this.totalLength]) {
        for (const [offset, width, size, material] of [
          [.46, .95, .175, dark], [.13, .27, .235, mat], [.51, .16, .18, bright], [.84, .12, .18, bright],
        ] as const) {
          const d = end ? end - offset : offset;
          const ring = new THREE.Mesh(new THREE.CylinderGeometry(size, size, width, 10), material);
          ring.position.copy(this.pointAt(d));
          ring.quaternion.setFromUnitVectors(up, this.tangentAt(d));
          group.add(ring);
        }
      }
    }
    if (supports?.height === 0) return group;
    // On a moving shell both posts stand on the carapace. The tube
    // still reaches the two original catch points.
    const postMat = new THREE.MeshLambertMaterial({ color: 0x55606d });
    const height = supports?.height ?? 1.2;
    const inset = THREE.MathUtils.clamp(supports?.inset ?? 0, 0, this.totalLength / 2);
    const ends = inset > 0 ? [this.pointAt(inset), this.pointAt(this.totalLength - inset)]
      : [this.points[0], this.points[this.points.length - 1]];
    for (const p of ends) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.15, height, 0.15), postMat);
      post.position.set(p.x, p.y - height / 2, p.z);
      group.add(post);
    }
    if (this.arrival) {
      // Short cross-floats straddle the bar at the waterline. The double
      // amber band sits just before each end, on the moving take-off itself.
      const amber = new THREE.MeshLambertMaterial({ color: 0xff9f19, emissive: 0x512100 });
      const dark = new THREE.MeshLambertMaterial({ color: 0x17334b });
      const { group: rings, foam } = this.arrival;
      rings.visible = false;
      group.add(rings);
      for (const [i, end] of ends.entries()) {
        const at = (s: number) => i === 0 ? s : this.totalLength - s;
        const dir = this.tangentAt(at(inset));
        const ring = new THREE.Mesh(new THREE.RingGeometry(.8, 1, 16), foam);
        ring.position.copy(end);
        ring.position.y -= .94;
        ring.rotation.x = -Math.PI / 2;
        rings.add(ring);
        const float = new THREE.Mesh(new THREE.BoxGeometry(1.8, .47, .76), amber);
        float.position.copy(end);
        float.position.y -= height;
        float.rotation.y = Math.atan2(dir.x, dir.z);
        group.add(float);
        for (const x of [-.55, .55]) {
          const strap = new THREE.Mesh(new THREE.BoxGeometry(.16, .49, .78), dark);
          strap.position.copy(float.position);
          strap.rotation.copy(float.rotation);
          strap.translateX(x);
          group.add(strap);
        }
        for (const d of [inset, inset + .45]) {
          const band = new THREE.Mesh(new THREE.CylinderGeometry(.19, .19, .24, 8), amber);
          band.position.copy(this.pointAt(at(d)));
          band.quaternion.setFromUnitVectors(up, dir);
          group.add(band);
        }
      }
    }
    return group;
  }
}

const railBoundsEnd = new THREE.Vector3();

// Nearest rail to a position across a set of rails.
export function nearestRail(
  rails: Rail[],
  pos: THREE.Vector3,
  accept?: (rail: Rail, sample: RailSample) => boolean,
): { rail: Rail; sample: RailSample } | null {
  let best: Rail | null = null, bestSample: RailSample | null = null, distance = Infinity;
  for (const rail of rails) {
    if (!rail.grindable) continue; // a snapped rope is not a rail right now
    // Strict rejection retains the first rail at equal distance. An invalid
    // bound falls through to the existing exact query rather than hiding it.
    if (best && rail.distanceLowerBound(pos) - rail.magnet > distance) continue;
    const candidate = rail.closestDistance(pos) - rail.magnet;
    if (best && candidate >= distance) continue;
    if (accept) {
      const sample = rail.closest(pos);
      if (!accept(rail, sample)) continue;
      best = rail; bestSample = sample; distance = candidate;
    } else {
      best = rail; distance = candidate;
    }
  }
  return best ? { rail: best, sample: bestSample ?? best.closest(pos) } : null;
}
