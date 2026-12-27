import * as THREE from 'three';
import { LOOP_TURN, isSideLoopShape, type LoopShape } from './loopRide';

/**
 * A LOOP ON A SIDE-SCROLLING LINE, as the player meets it (a loop `mesh` with `loopSide`).
 *
 * From the side it is a ring standing on the floor, entered at its foot and left at its foot. Across the line
 * it is two lanes `offset` apart: the lane it is entered on, from which its near quarter rises, and the lane
 * it is left on, onto which its far quarter comes down. Neither quarter comes near the other lane, at any
 * height: a body in the entry lane short of the feet can meet only the face of the near quarter, and a body
 * in the exit lane past them only the face of the far one. The line itself runs midway between the lanes.
 *
 * The lanes are the game's to keep, not the player's. Near a side loop a body is held to the lane it needs:
 *  - on the loop's own ribbon, the lane of the quarter it is on;
 *  - anywhere else, the entry lane short of the feet and the exit lane past them;
 *  - all the way out to `reach` from the feet (the loop's radius and a metre), exactly in that lane;
 *  - over the next `ease` metres, drawn back to the line, which it joins there.
 * Entered at speed, it goes round and comes off in the exit lane. Run at the exit lane's quarter from the far
 * side, it is ridden backwards and comes off in the entry lane. A stall rolls back out the way it came.
 */
export const SIDE_LOOP_LANES = {
  /** Past the loop's own reach (its radius), this much more is held in the lane. */
  margin: 1,
  /** Over this many metres more the lane is drawn back to the line (a smoothstep: no kink at either end). */
  ease: 8,
  /** A body put somewhere other than its lane (by a fall, a respawn) is eased into it over about this (s). */
  settle: 0.12,
} as const;

const smooth = (v: number): number => { const t = Math.max(0, Math.min(1, v)); return t * t * (3 - 2 * t); };
const LOCAL_FORWARD = new THREE.Vector3();
const LOCAL_POINT = new THREE.Vector3();
const LOCAL_ACROSS = new THREE.Vector3();
const LOCAL_FOOT = new THREE.Vector3();

export type SideLane = 'entry' | 'exit';

export class SideLoop {
  /** World x of both feet (they stand side by side across the line), and the floor height there. */
  readonly footX: number;
  readonly footY: number;
  /** +1 if it is gone round travelling +X (entered from the west), -1 travelling -X. */
  readonly dir: 1 | -1;
  /** World z of the lane it is entered on, of the lane it is left on, and of the line between them. */
  readonly entryZ: number;
  readonly exitZ: number;
  readonly lineZ: number;
  /** Held exactly in a lane this far from the feet, either way. */
  readonly reach: number;

  private constructor(readonly mesh: THREE.Object3D, readonly shape: LoopShape) {
    mesh.updateMatrixWorld(true);
    const forward = LOCAL_FORWARD.set(0, 0, -1).transformDirection(mesh.matrixWorld);
    this.dir = forward.x >= 0 ? 1 : -1;
    const entry = mesh.localToWorld(LOCAL_FOOT.set(0, 0, 0));
    this.footX = entry.x; this.footY = entry.y; this.entryZ = entry.z;
    this.exitZ = mesh.localToWorld(LOCAL_FOOT.set(shape.offset, 0, 0)).z;
    this.lineZ = (this.entryZ + this.exitZ) / 2;
    this.reach = shape.radius + SIDE_LOOP_LANES.margin;
  }

  /** The side loop a mesh is, or null: an upright loop with `loopSide`, its way round along X and its lanes along Z. */
  static of(mesh: THREE.Object3D): SideLoop | null {
    const known = SIDE_LOOPS.get(mesh);
    if (known !== undefined) return known;
    const data = mesh.userData;
    let loop: SideLoop | null = null;
    if (data.sideLoop === true && typeof data.loopRadius === 'number') {
      const shape: LoopShape = { radius: data.loopRadius, width: data.loopWidth, offset: data.loopOffset ?? 0, kind: data.loopKind };
      mesh.updateMatrixWorld(true);
      const forward = LOCAL_FORWARD.set(0, 0, -1).transformDirection(mesh.matrixWorld);
      const across = LOCAL_ACROSS.set(1, 0, 0).transformDirection(mesh.matrixWorld);
      if (isSideLoopShape(shape) && Math.abs(forward.x) > 0.99 && Math.abs(across.z) > 0.99) loop = new SideLoop(mesh, shape);
    }
    SIDE_LOOPS.set(mesh, loop);
    return loop;
  }

  /** Signed metres along the way round from the feet: negative short of them (the entry side), positive past them. */
  along(x: number): number { return (x - this.footX) * this.dir; }

  /** Hold only the corridor around both lanes. A return road can pass the same x far from the loop. */
  holds(pos: THREE.Vector3): boolean {
    const halfDepth = (Math.abs(this.exitZ - this.entryZ) + this.shape.width) / 2;
    return Math.abs(this.along(pos.x)) <= this.reach + SIDE_LOOP_LANES.ease &&
      Math.abs(pos.z - this.lineZ) <= halfDepth + SIDE_LOOP_LANES.margin;
  }

  /** The lane a body needs: the lane of the quarter it stands on, or by which side of the feet it is. */
  laneFor(x: number, ribbonAngle: number | null): SideLane {
    if (ribbonAngle !== null) return ribbonAngle < Math.PI ? 'entry' : 'exit';
    return this.along(x) <= 0 ? 'entry' : 'exit';
  }

  /** World z that lane is at, at this x: the lane itself near the loop, drawn back to the line further out. Null out of the stretch. */
  laneZ(x: number, lane: SideLane): number | null {
    const d = this.along(x);
    if (Math.abs(d) > this.reach + SIDE_LOOP_LANES.ease) return null;
    const z = lane === 'entry' ? this.entryZ : this.exitZ, out = lane === 'entry' ? -d : d;
    if (out <= this.reach) return z;
    return z + (this.lineZ - z) * smooth((out - this.reach) / SIDE_LOOP_LANES.ease);
  }

  /**
   * How far round the ring a point is (in the loop's own frame), from the entry foot: 0 at the entry foot,
   * 2π at the exit foot. The ring alone cannot tell the two feet apart (they are one point of it, seen from
   * the side): the lane the point is in does. Short of the entry foot it is below 0, past the exit foot above
   * 2π; the caller clamps it.
   */
  angleAt(local: THREE.Vector3): number {
    const r = this.shape.radius, pitch = this.shape.offset / LOOP_TURN;
    const a = Math.atan2(-local.z, r - local.y);
    // (the ribbon is at x = pitch × angle in the loop's frame: of the readings a turn apart, the one in his lane)
    let best = a;
    for (const turn of [-LOOP_TURN, LOOP_TURN]) if (Math.abs(local.x - pitch * (a + turn)) < Math.abs(local.x - pitch * best)) best = a + turn;
    return best;
  }

  /**
   * How far a point in the world is behind the ribbon: outside the ring, within the ribbon's breadth where it
   * passes (and no more than `reach` out, a metre unless asked: further is not behind it, it is away from it).
   * 0 in front of it, and short of either foot or past it.
   */
  behind(world: THREE.Vector3, reach = 1): number {
    const local = this.mesh.worldToLocal(LOCAL_POINT.copy(world)), a = this.angleAt(local);
    if (a <= 0.02 || a >= LOOP_TURN - 0.02) return 0;
    if (Math.abs(local.x - this.shape.offset / LOOP_TURN * a) > this.shape.width / 2) return 0;
    const out = Math.hypot(local.y - this.shape.radius, local.z) - this.shape.radius;
    return out > 1e-3 && out < reach ? out : 0; // (on the ribbon itself, to a millimetre, is on it)
  }

  /** How far a point in the world is out from the ring, in its own plane: below 0 inside it, whatever its breadth. */
  outOfRing(world: THREE.Vector3): number {
    const local = this.mesh.worldToLocal(LOCAL_POINT.copy(world));
    return Math.hypot(local.y - this.shape.radius, local.z) - this.shape.radius;
  }

  /** World x and y of the ring's middle (its plane is along the line). */
  centre(out: THREE.Vector3): THREE.Vector3 { return out.set(this.footX, this.footY + this.shape.radius, this.lineZ); }

  /**
   * The near quarter as a walker running at it sees it, in its own plane: metres along the floor from the
   * foot toward the loop (`s`), and metres up from the floor (`y`). It rises from the floor to stand upright
   * at its full radius out and up, then leans back over his head, as far round as the ribbon still hangs
   * over him (it drifts across toward the other lane as it goes round: until its edge is 0.4 m short of the
   * middle of his lane, the breadth of his shoulders), and three eighths of a turn at most. There is nothing on it to take hold of: its end is the run-up's lip, with no ledge.
   */
  wallArc(steps = 36): { s: number; y: number }[] {
    const r = this.shape.radius, end = Math.min(Math.PI * (this.shape.width + 0.8) / Math.abs(this.shape.offset), Math.PI * 0.75);
    const out: { s: number; y: number }[] = [];
    for (let i = 1; i <= steps; i++) {
      const a = (i / steps) * end;
      out.push({ s: r * Math.sin(a), y: r * (1 - Math.cos(a)) });
    }
    return out;
  }
}
const SIDE_LOOPS = new WeakMap<THREE.Object3D, SideLoop | null>();

/** The side loops among a level's loops. */
export function sideLoopsOf(loopMeshes: readonly THREE.Object3D[]): SideLoop[] {
  const found = SIDE_LIST.get(loopMeshes);
  if (found && found.count === loopMeshes.length) return found.loops;
  const loops = loopMeshes.map(mesh => SideLoop.of(mesh)).filter((loop): loop is SideLoop => loop !== null);
  SIDE_LIST.set(loopMeshes, { count: loopMeshes.length, loops });
  return loops;
}
const SIDE_LIST = new WeakMap<readonly THREE.Object3D[], { count: number; loops: SideLoop[] }>();
