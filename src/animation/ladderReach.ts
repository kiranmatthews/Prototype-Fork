import * as THREE from 'three';
import type { PlayerAnimationBridge, PlayerAnimationRig } from './bridge';
import { solveTwoBoneIk } from './ik';

const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3();
const at = new THREE.Vector3();
const basis = new THREE.Matrix4(), inverse = new THREE.Matrix4();

/** Goals are the centre of the curled fingers and the contact plane of
 * the shoe. Wrist/ankle offsets depend on the player’s actual proportions. */
class LadderReach {
  /** Wrist or ankle centre after measuring the contact socket. */
  readonly goal = new THREE.Vector3();
  readonly target = new THREE.Vector3();
  readonly pole = new THREE.Vector3();
  readonly up = new THREE.Vector3();
  readonly forward = new THREE.Vector3();
  readonly side: number;
  readonly upper: string;
  readonly lower: string;
  readonly ids: readonly string[];
  readonly socketName: string;

  constructor(name: 'Left' | 'Right', readonly hand: boolean) {
    this.side = name === 'Left' ? -1 : 1;
    const limb = hand ? 'arm' : 'leg', side = name.toLowerCase();
    this.upper = `deform.${limb}.upper.${side}.length`;
    this.lower = `deform.${limb}.lower.${side}.length`;
    this.ids = (hand ? ['shoulder', 'elbow', 'wrist'] : ['hip', 'knee', 'ankle']).map(id => id + name);
    this.socketName = `socket-${hand ? 'grip' : 'foot'}-${side}`;
  }

  anchor(rig: PlayerAnimationRig): void {
    const root = rig.jointsById.get(this.ids[0])?.node;
    if (root) this.pole.setFromMatrixPosition(root.matrixWorld);
  }

  private orient(mid: THREE.Object3D, end: THREE.Object3D): void {
    inverse.copy(mid.matrixWorld).invert();
    y.copy(this.up).transformDirection(inverse);
    z.copy(this.forward).transformDirection(inverse);
    x.crossVectors(y, z).normalize();
    z.crossVectors(x, y);
    end.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z));
  }

  /** Turn the palm onto the bar or the sole onto the tread, then measure
   * the implied wrist/ankle in the parent's space. A non-uniform character
   * scale must not turn with the elbow. */
  measure(rig: PlayerAnimationRig, bridge?: PlayerAnimationBridge): number {
    const root = rig.jointsById.get(this.ids[0])?.node;
    const mid = rig.jointsById.get(this.ids[1])?.node;
    const end = rig.jointsById.get(this.ids[2])?.node;
    const socket = end?.getObjectByName(this.socketName);
    if (!root?.parent || !mid || !end || !socket) return 0;
    this.orient(mid, end);
    this.goal.copy(this.target).sub(socket.getWorldPosition(at)).add(end.getWorldPosition(at));
    if (!bridge) return 1;

    // Let the authored length do the work until the joint is about
    // to lock. Resolve only the shortfall and leave a soft elbow/knee.
    inverse.copy(root.parent.matrixWorld).invert();
    const reach = at.copy(this.goal).applyMatrix4(inverse).distanceTo(root.position);
    const length = mid.position.length() + end.position.length();
    if (reach <= length * .97 || length <= .001) return 1;
    const scale = Math.max(bridge.deformationValue(this.upper), bridge.deformationValue(this.lower));
    return Math.min(reach / (.97 * length), (this.hand ? 1.6 : 1.32) / scale);
  }

  solve(rig: PlayerAnimationRig): void {
    const root = rig.jointsById.get(this.ids[0])!.node;
    const mid = rig.jointsById.get(this.ids[1])!.node;
    const end = rig.jointsById.get(this.ids[2])!.node;
    root.rotation.set(this.hand ? -.5 : -.85, 0, -this.side * (this.hand ? .56 : .22));
    mid.rotation.set(this.hand ? -1.22 : .98, 0, 0);
    solveTwoBoneIk({ root, mid, end, target: this.goal, pole: this.pole, solveSpace: root.parent!, chainOnly: true });
    // Restore the exact same world orientation after bending. Only the
    // shafts change length, so the measured socket offset is preserved.
    this.orient(mid, end);
    end.updateWorldMatrix(false, true);
  }
}

export const reaches = [
  new LadderReach('Left', true), new LadderReach('Right', true),
  new LadderReach('Left', false), new LadderReach('Right', false),
];

const before = new THREE.Quaternion(), bent = new THREE.Quaternion(), distal = new THREE.Quaternion();

/** Ease a single solved contact into an existing jump or riding pose.
 * Measuring rotates the wrist or ankle too, so keep all three joints. */
export function poseLimb(limb: LadderReach, rig: PlayerAnimationRig, weight: number): void {
  if (weight <= 0) return;
  if (weight >= 1) {
    if (limb.measure(rig)) limb.solve(rig);
    return;
  }
  const root = rig.jointsById.get(limb.ids[0])?.node;
  const mid = rig.jointsById.get(limb.ids[1])?.node;
  const end = rig.jointsById.get(limb.ids[2])?.node;
  if (!root || !mid || !end) return;
  before.copy(root.quaternion); bent.copy(mid.quaternion); distal.copy(end.quaternion);
  if (limb.measure(rig)) limb.solve(rig);
  root.quaternion.slerp(before, 1 - weight);
  mid.quaternion.slerp(bent, 1 - weight);
  end.quaternion.slerp(distal, 1 - weight);
  root.updateWorldMatrix(false, true);
}

/** At most one extra deformation pass for all four contacts. Keep both
 * segments editable and never scale a hand, shoe or the whole skeleton. */
export function solveReaches(rig: PlayerAnimationRig, bridge?: PlayerAnimationBridge,
  refit?: (factors: Record<string, number>) => void): void {
  let fit: Record<string, number> | undefined;
  for (const limb of reaches) {
    const ratio = limb.measure(rig, bridge);
    if (!ratio) return;
    if (ratio > 1) {
      fit ??= {};
      fit[limb.upper] = fit[limb.lower] = ratio;
    }
  }
  if (fit && bridge) {
    if (refit) refit(fit);
    else bridge.modulateDeformations(fit);
  }
  for (const limb of reaches) limb.solve(rig);
}
