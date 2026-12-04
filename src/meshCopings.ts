import {Box3, Mesh, Raycaster, Vector3} from 'three';
import type {Halfpipe} from './halfpipe';
import {copingPlane} from './vertHangPlane';

interface LipFrame { center: Vector3; inward: Vector3 }
interface WallSeat { point: Vector3; normal: Vector3; mesh: Mesh }
export type DropInLip = LipFrame & (
  { pipe: Halfpipe; side: 1 | -1; key: Halfpipe } |
  { pipe: null; seat: WallSeat; key: readonly Vector3[] }
);
type Segment = {path: Vector3[]; a: Vector3; b: Vector3; dx: number; dz: number; length2: number};
type Cell = {segments: Segment[]; meshes?: Mesh[]};
const CELL = 6;
const APPROACH = 3;
const DOWN = new Vector3(0, -1, 0);

/** Local cross-sections of an imported park's actual coping and triangles.
 * A line by itself cannot offer a drop-in. The deck and transition must meet
 * at the same height, and a spine needs a descending face on the far side. */
export class MeshCopings {
  private cells = new Map<string, Cell>();
  private surfaces: {mesh: Mesh; bounds: Box3}[];
  private moving: Mesh[];
  private ray = new Raycaster();
  private origin = new Vector3();
  private direction = new Vector3();

  constructor(paths: Vector3[][], meshes: Mesh[]) {
    this.moving = meshes.filter(mesh => mesh.userData.solidDynamic);
    this.surfaces = meshes.filter(mesh => !mesh.userData.solidDynamic).map(mesh => ({mesh, bounds: new Box3().setFromObject(mesh)}));
    for (const path of paths) for (let i = 1; i < path.length; i++) {
      const a = path[i-1], b = path[i], dx = b.x-a.x, dz = b.z-a.z;
      const segment = {path, a, b, dx, dz, length2: dx*dx+dz*dz};
      if (segment.length2 < 1e-8) continue;
      for (let x = Math.floor((Math.min(a.x,b.x)-APPROACH)/CELL); x <= Math.floor((Math.max(a.x,b.x)+APPROACH)/CELL); x++) {
        for (let z = Math.floor((Math.min(a.z,b.z)-APPROACH)/CELL); z <= Math.floor((Math.max(a.z,b.z)+APPROACH)/CELL); z++) {
          const key = x+','+z;
          let cell = this.cells.get(key);
          if (!cell) this.cells.set(key, cell = {segments: []});
          cell.segments.push(segment);
        }
      }
    }
  }

  private cellAt(p: Vector3): Cell | undefined {
    const x = Math.floor(p.x/CELL), z = Math.floor(p.z/CELL);
    const cell = this.cells.get(x+','+z);
    if (cell && !cell.meshes) {
      cell.meshes = this.surfaces.filter(({bounds: b}) =>
        b.max.x >= x*CELL-APPROACH && b.min.x <= (x+1)*CELL+APPROACH &&
        b.max.z >= z*CELL-APPROACH && b.min.z <= (z+1)*CELL+APPROACH).map(s => s.mesh);
    }
    return cell;
  }

  private floor(center: Vector3, inward: Vector3, offset: number, riderY?: number) {
    const meshes = this.cellAt(center)?.meshes;
    if (!meshes) return null;
    this.origin.copy(center).addScaledVector(inward, offset);
    this.origin.y = riderY === undefined ? center.y+.6 : Math.max(center.y+.6, riderY+2.5);
    this.ray.set(this.origin, DOWN); this.ray.far = this.origin.y-center.y+(riderY === undefined ? 4.4 : .75);
    // A stationary coping can have a moving or raised landing. Sample its
    // current position and let the rider clear its measured height first.
    const candidates = riderY !== undefined && this.moving.length ? meshes.concat(this.moving) : meshes;
    for (const hit of this.ray.intersectObjects(candidates, false)) {
      if (!hit.face) continue;
      const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
      if (normal.y > .01) return {point: hit.point, normal, mesh: hit.object as Mesh};
    }
    return null;
  }

  /** Shoot horizontally underneath the rim. A downward ray misses a vertical
   * face or places the rider metres below a short, steep transition. */
  private seat(center: Vector3, inward: Vector3, fromDeck = false): WallSeat | null {
    const meshes = this.cellAt(center)?.meshes;
    if (!meshes) return null;
    this.origin.copy(center).addScaledVector(inward, 1.5); this.origin.y -= .38;
    this.ray.set(this.origin, this.direction.copy(inward).negate()); this.ray.far = 1.95;
    for (const hit of this.ray.intersectObjects(meshes, false)) {
      if (!hit.face) continue;
      const normal = hit.face.normal.clone().transformDirection(hit.object.matrixWorld);
      if (normal.dot(inward) <= .4) continue;
      if (!hit.object.userData.authoredVertMesh || normal.y < -.025) return null;
      if (!fromDeck && hit.distance < .6) return null;
      if (hit.distance < .35) break;
      return {point: hit.point, normal, mesh: hit.object as Mesh};
    }
    if (!fromDeck) return null;
    // Some coping strips have a rolled top or a shallow first panel. The
    // horizontal ray can pass through air there. Seat the wheels on the first
    // descending transition under the nose, with a measured drop from the deck.
    for (const offset of [.28, .55, .9, 1.2]) {
      const face = this.floor(center, inward, offset);
      if (!face || !face.mesh.userData.authoredVertMesh) continue;
      const drop = center.y - face.point.y;
      if (drop >= .14 && drop <= 1.1 && face.normal.dot(inward) > .22) return face;
    }
    return null;
  }

  deckAt(position: Vector3, heading: Vector3): DropInLip | null {
    const cell = this.cellAt(position);
    if (!cell) return null;
    let best = APPROACH * APPROACH, result: DropInLip | null = null;
    for (const {path, a, b, dx, dz, length2} of cell.segments) {
      const projection = ((position.x-a.x)*dx+(position.z-a.z)*dz)/length2;
      const t = Math.max(0, Math.min(1, projection));
      if ((projection-t)**2 * length2 > .25**2) continue;
      const y = a.y + t*(b.y-a.y);
      if (Math.abs(position.y-y) > .58) continue;
      const x = a.x+t*dx, z = a.z+t*dz, ex = position.x-x, ez = position.z-z;
      const d2 = ex*ex+ez*ez;
      if (d2 >= best) continue;
      const center = new Vector3(x,y,z), inward = new Vector3(-dz,0,dx).normalize();
      if (d2 < 1e-8 ? inward.dot(heading)<0 : ex*inward.x+ez*inward.z>0) inward.negate();
      // Lab decks end across the line of travel. In a 3D bowl a rider can
      // also carve alongside the edge. Accept diagonal travel into the bowl
      // while leaving tangential travel free for a grind.
      if (heading.dot(inward) <= .42 * Math.hypot(heading.x,heading.z)) continue;
      const deck = this.floor(center, inward, -.45);
      if (!deck || deck.normal.y < .78 || Math.abs(deck.point.y-y) > .55) continue;
      const seat = this.seat(center, inward, true);
      if (!seat) continue;
      best = d2;
      result = {key: path, pipe: null, center, inward, seat};
    }
    return result;
  }

  landingBeyond(center: Vector3, outward: Vector3, riderY: number): number | null {
    const deck = this.floor(center, outward, 1.2, riderY);
    if (!deck || deck.normal.y < .7 || deck.point.y < center.y-.75 ||
        deck.mesh.userData.lethal || deck.mesh.userData.outOfBounds) return null;
    return deck.point.y;
  }

  launchRim(paths:readonly Vector3[][],at:Vector3,normal:Vector3):{rise:number;distance:number}|null{
    const horizontal=Math.hypot(normal.x,normal.z);
    let best=Infinity,result:{rise:number;distance:number}|null=null;
    for(const path of paths){
      const rim=copingPlane(path,at,normal);
      if(!rim||rim.ended)continue;
      if(rim.nx*normal.x+rim.nz*normal.z<horizontal*.72)continue;
      const rise=rim.y-at.y,distance=Math.hypot(at.x-rim.x,at.z-rim.z);
      if(rise<-.6||rise>12||distance>2.4)continue;
      const cost=distance*distance+rise*rise*.085;
      if(cost<best){best=cost;result={rise,distance};}
    }
    return result;
  }

  hangAt(paths: readonly Vector3[][], at: Vector3, normal: Vector3): readonly Vector3[] | null {
    let best = Infinity, selected: readonly Vector3[] | null = null;
    for (const path of paths) {
      const rim = copingPlane(path, at, normal);
      if (!rim || rim.ended) continue;
      const horizontal = (at.x-rim.x)**2+(at.z-rim.z)**2, rise = rim.y-at.y;
      // A tall near-vertical extension can put the coping several metres
      // directly above the last wheel contact. Match only its own wall plane.
      const upperReach=horizontal<.8*.8?6:2;
      if (horizontal > 2*2 || rise>upperReach || rise< -2 || rim.nx*normal.x+rim.nz*normal.z < .68*Math.hypot(normal.x,normal.z)) continue;
      const cost = horizontal+rise*rise;
      if (cost < best) {best=cost; selected=path;}
    }
    return selected;
  }

  spineBeyond(center: Vector3, outward: Vector3): boolean {
    const lower = this.floor(center, outward, 1.2);
    return !!lower && lower.mesh.userData.authoredVertMesh === true &&
      lower.point.y < center.y-.45 && lower.normal.dot(outward) > .25 &&
      this.seat(center, outward) !== null;
  }
}
