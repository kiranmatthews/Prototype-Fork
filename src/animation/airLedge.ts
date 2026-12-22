import * as THREE from 'three';
import type { Level } from '../level';
import type { PlayerAnimationRig } from './bridge';
import type { LedgeHandMotion } from './ledgeHands';
import { solveTwoBoneIk } from './ik';

export interface AirLedge {
  normal: THREE.Vector3;
  plane: number;
  top: number;
  wall: THREE.Box3;
}

/** A slab over the crest of this rise. Its underside can stop the jump
 * before the controller even reaches the side collider. Read the drawn
 * top from the platform, since the wall box stops short of the surface. */
export function airLedgeAhead(level: Level, from: THREE.Vector3, dx: number, dz: number,
  crest: number, reach: number): AirLedge | null {
  if (level.ledgeGrabs === false || Math.hypot(dx, dz) < .01) return null;
  let first = 1, edge: AirLedge | null = null;
  for (const wall of level.walls) {
    const { min, max } = wall;
    if (min.y <= from.y || max.y > crest + reach || max.y < crest) continue;
    const faceX = dx > 0 ? min.x : max.x, faceZ = dz > 0 ? min.z : max.z;
    const x = dx ? (faceX - from.x) / dx : -Infinity;
    const z = dz ? (faceZ - from.z) / dz : -Infinity;
    const t = Math.max(x, z);
    if (t < 0 || t > first) continue;
    const across = x > z ? from.z + t * dz : from.x + t * dx;
    if (x > z ? across < min.z || across > max.z : across < min.x || across > max.x) continue;
    const surface = level.wallSupport(wall);
    if (!surface || surface instanceof THREE.Mesh || surface.t !== 'platform' ||
      surface.pts || (surface.yaw ?? 0) % 90 !== 0) continue;
    const top = surface.p[1] + (surface.s?.[1] ?? 1) / 2;
    if (top - crest > reach) continue;
    first = t;
    const normal = x > z ? new THREE.Vector3(-Math.sign(dx), 0, 0) : new THREE.Vector3(0, 0, -Math.sign(dz));
    edge = { normal, plane: normal.x * faceX + normal.z * faceZ, top, wall };
  }
  return edge;
}

const at = new THREE.Vector3(), offset = new THREE.Vector3(), pole = new THREE.Vector3();
const target = new THREE.Vector3(), goal = new THREE.Vector3();
const step = THREE.MathUtils.smoothstep;

/** The controller can rise all the way into the overhang before the
 * collision redraw. Let the chest brake outside the face, then reach
 * over the corner and feed the gloves onto the hang's own contacts. */
export function poseAirLedge(edge: AirLedge, pos: THREE.Vector3, body: THREE.Object3D,
  rig: PlayerAnimationRig, hands: LedgeHandMotion, progress: number): void {
  const { normal, plane, top, wall } = edge;
  const gap = normal.dot(pos) - plane;
  const across = normal.x ? 'z' : 'x';
  const near = 1 - step(Math.max(wall.min[across] - pos[across], pos[across] - wall.max[across]), 0, .45);
  const weight = near * (1 - step(top - pos.y, 2.4, 3)) * (1 - step(-gap, .15, .7));
  if (!weight || gap > 1.35 || !body.parent) return;
  const joints = rig.jointsById;
  const depth = (id: string, radius: number) => {
    const node = joints.get(id)?.node;
    return node ? radius + plane - normal.dot(node.getWorldPosition(at)) : 0;
  };
  // Round the start of the stop, retaining clearance even on a sideways
  // approach where the leading elbow reaches the wall before the head.
  const push = Math.max(depth('head', .42), depth('hips', .43), depth('chest', .30),
    depth('elbowLeft', .16), depth('elbowRight', .16));
  const back = (push < .16 ? Math.max(0, push + .16) ** 2 / .64 : push) * (1 - step(progress, .5, 1));
  if (back > 0) {
    body.getWorldPosition(at);
    offset.copy(at).addScaledVector(normal, back * weight);
    body.position.add(body.parent.worldToLocal(offset).sub(body.parent.worldToLocal(at)));
    body.updateWorldMatrix(true, true);
  }
  // Once the grip starts the controller eases away from the lip. Keep
  // reaching through that retreat instead of drawing the arms back.
  const reach = weight * (.56 * (progress > 0 ? 1 : 1 - step(gap, 0, .68)) + .44 * step(progress, 0, .5));
  if (!reach) return;
  const plant = step(progress, .42, .91);
  for (const side of ['Left', 'Right'] as const) {
    const root = joints.get('shoulder' + side)?.node, mid = joints.get('elbow' + side)?.node;
    const end = joints.get('wrist' + side)?.node;
    const effector = end?.getObjectByName('socket-grip-' + side.toLowerCase());
    if (!root || !mid || !end || !effector) continue;
    const grip = side === 'Left' ? hands.left : hands.right;
    const spread = side === 'Left' ? hands.spread : -hands.spread;
    if (progress > 0) goal.copy(grip).addScaledVector(normal, .16);
    else goal.copy(pos).addScaledVector(normal, .16 - gap).add(at.set(-normal.z * spread, 0, normal.x * spread));
    goal.y = top + .09;
    effector.getWorldPosition(target).lerp(goal, reach).lerp(grip, plant);
    mid.getWorldPosition(pole).addScaledVector(normal, .1 * reach);
    for (let i = 0; i < 3; i++) solveTwoBoneIk({ root, mid, end, effector, target, pole, tolerance: .002 });
  }
}
