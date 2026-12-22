import * as THREE from 'three';
import type { Level } from '../level';
import type { PlayerAnimationRig } from './bridge';
import type { LedgeHandMotion } from './ledgeHands';
import { solveTwoBoneIk } from './ik';
import { poseLimb, reaches } from './ladderReach';

export interface AirLedge {
  normal: THREE.Vector3;
  plane: number;
  top: number;
  wall: THREE.Box3;
  /** Signed distance along the edge to clear the post of a side ladder. */
  ladderStep?: number;
  /** Pass a side post on the normal double-jump arc. */
  corner?: number;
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
const softStop = (value: number, width: number) =>
  value < width ? Math.max(0, value + width) ** 2 / (4 * width) : value;

/** The controller can rise all the way into the overhang before the
 * collision redraw. Let the chest brake outside the face, then reach
 * over the corner and feed the gloves onto the hang's own contacts. */
export function poseAirLedge(edge: AirLedge, pos: THREE.Vector3, body: THREE.Object3D,
  rig: PlayerAnimationRig, hands: LedgeHandMotion, progress: number): void {
  const { normal, plane, top, wall, ladderStep, corner } = edge;
  const shift = corner ?? ladderStep ?? 0;
  const gap = normal.dot(pos) - plane;
  const across = normal.x ? 'z' : 'x';
  const near = 1 - step(Math.max(wall.min[across] - pos[across], pos[across] - wall.max[across]), 0, .45);
  // A side leap starts under an overhang. The feet can have travelled
  // farther into it before the controller sees the lip above his head.
  const weight = ladderStep
    ? near * (1 - step(top - pos.y, 3.8, 4.75)) * (1 - step(-gap, 2.7, 4.35))
    : near * (1 - step(top - pos.y, 2.4, 3)) * (1 - step(-gap, .15, .7));
  if (!weight || gap > 1.35 || !body.parent) return;
  const joints = rig.jointsById;
  const depth = (id: string, radius: number) => {
    const node = joints.get(id)?.node;
    return node ? radius + plane - normal.dot(node.getWorldPosition(at)) : 0;
  };
  // Round the start of the stop, retaining clearance even on a sideways
  // approach where the leading elbow reaches the wall before the head.
  const hold = 1 - step(progress, .5, 1);
  const push = ladderStep
    ? Math.max(depth('hips', .4 * hold), depth('head', .21 + .29 * hold), depth('chest', .33 * hold))
    : Math.max(depth('head', .42), depth('hips', .43), depth('chest', .30),
      depth('elbowLeft', .16), depth('elbowRight', .16));
  const back = softStop(push, .16) * (ladderStep ? 1 : hold);
  if (back > 0 || shift) {
    body.getWorldPosition(at);
    offset.copy(at).addScaledVector(normal, back * weight);
    if (shift) {
      // Keep the knees under the slab and the shoulders below the
      // wrists, including on the stretched part of the takeoff.
      const hips = joints.get('hips')?.node.getWorldPosition(pole);
      if (!hips) return;
      if (ladderStep) {
        const neck = joints.get('neck')?.node.getWorldPosition(goal);
        const rise = Math.max(hips.y + 1.04, (neck?.y ?? hips.y) + .4) - top;
        offset.y -= weight * softStop(rise + .18 * step(progress, 0, .8), .3);
      }
      const along = normal.x * (hips.z - pos.z) - normal.z * (hips.x - pos.x);
      const clear = Math.sign(shift) * Math.max(0, Math.abs(shift) - along * Math.sign(shift)) *
        (1 - step(top - pos.y, 2.36, 2.98));
      offset.x -= normal.z * clear * weight;
      offset.z += normal.x * clear * weight;
    }
    body.position.add(body.parent.worldToLocal(offset).sub(body.parent.worldToLocal(at)));
    body.updateWorldMatrix(true, true);
  }
  // Once the grip starts the controller eases away from the lip. Keep
  // reaching through that retreat instead of drawing the arms back.
  const reach = weight * (ladderStep
    ? .88 * (1 - step(top - pos.y, 1.94, 3.25)) + .12 * step(progress, 0, .5)
    : .56 * (progress > 0 ? 1 : 1 - step(gap, 0, .68)) + .44 * step(progress, 0, .5));
  if (!reach) return;
  const plant = ladderStep ? step(progress, .12, .7) : step(progress, .42, .91);
  for (const side of ['Left', 'Right'] as const) {
    const root = joints.get('shoulder' + side)?.node, mid = joints.get('elbow' + side)?.node;
    const end = joints.get('wrist' + side)?.node;
    const effector = end?.getObjectByName('socket-grip-' + side.toLowerCase());
    if (!root || !mid || !end || !effector) continue;
    let grip = side === 'Left' ? hands.left : hands.right;
    if (shift) grip = at.copy(grip).add(offset.set(-normal.z * shift, 0, normal.x * shift));
    const spread = side === 'Left' ? hands.spread : -hands.spread;
    if (progress > 0) goal.copy(grip).addScaledVector(normal, .16);
    else {
      const along = spread + shift;
      goal.copy(pos).addScaledVector(normal, .16 - gap).add(offset.set(-normal.z * along, 0, normal.x * along));
    }
    goal.y = top + .09;
    effector.getWorldPosition(target).lerp(goal, reach).lerp(grip, plant);
    if (ladderStep) {
      const guard = (1 - plant) * (1 - step(top - pos.y, 2.75, 3.25));
      target.addScaledVector(normal, guard * Math.max(0, plane + .26 - normal.dot(target)));
      // Turn the palm down onto the lip as it opens from the bar.
      const arm = reaches[side === 'Left' ? 0 : 1];
      root.getWorldPosition(arm.pole).addScaledVector(normal, .29);
      target.y += Math.max(0, arm.pole.y + .43 - target.y) * step(reach, .23, .54) * (1 - plant);
      arm.target.copy(target);
      arm.up.set(normal.x, -1.9, normal.z);
      arm.forward.set(-normal.z * arm.side, 0, normal.x * arm.side);
      arm.pole.x -= normal.z * spread * 1.5;
      arm.pole.z += normal.x * spread * 1.5;
      arm.pole.y -= .17;
      poseLimb(arm, rig, step(reach, .02, .4) * (1 - step(progress, .58, .98)));
    }
    mid.getWorldPosition(pole).addScaledVector(normal, .1 * reach);
    for (let i = 0; i < 3; i++) solveTwoBoneIk({ root, mid, end, effector, target, pole, tolerance: .002 });
  }
}
