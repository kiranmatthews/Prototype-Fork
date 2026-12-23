import * as THREE from 'three';
import type { PlayerAnimationRig } from './bridge';
import { poseLimb, reaches } from './ladderReach';

const { clamp, smoothstep, lerp } = THREE.MathUtils;
const UP = new THREE.Vector3(0, 1, 0);
const right = new THREE.Vector3(), at = new THREE.Vector3(), flat = new THREE.Vector3();
const sx = new THREE.Vector3(), sy = new THREE.Vector3(), sz = new THREE.Vector3();
const face = new THREE.Quaternion(), above = new THREE.Quaternion(), euler = new THREE.Euler();
interface Sole { readonly at: THREE.Vector3; readonly up: THREE.Vector3; readonly forward: THREE.Vector3; }
/** A joint as it was before the hold turned it, and as the hold left it. */
interface Turned { readonly node: THREE.Object3D; readonly was: THREE.Object3D; readonly left: THREE.Object3D; }
const JOINTS = ['hips', 'spine', 'chest', 'head', ...reaches.flatMap(limb => limb.ids)];

/** Both hands on the end of a line with something heavy on the other end of it, as a hammer is thrown: his arms go out
 * straight along it, his knees bend, and he sits back against the pull, stepping round on his own soles as it turns
 * him. Laid over whatever pose he is in, and given up again as smoothly. */
export class HeldLine {
  /** Where the middle of his two fists is, and the way the line goes from there. */
  private readonly grip = new THREE.Vector3();
  private readonly along = new THREE.Vector3(0, 0, 1);
  private strain = 0;
  private taken = false;
  private hold = 0;
  private turned: Turned[] = [];
  private readonly soles: readonly Sole[] = [0, 1].map(() => ({ at: new THREE.Vector3(), up: new THREE.Vector3(), forward: new THREE.Vector3() }));

  /** For this step: `strain` is how hard it pulls, 0..1. */
  take(grip: THREE.Vector3, along: THREE.Vector3, strain: number): void {
    this.grip.copy(grip); this.along.copy(along).normalize(); this.strain = clamp(strain, 0, 1); this.taken = true;
  }
  drop(): void { this.hold = 0; this.taken = false; this.putBack(); this.turned.length = 0; }
  get live(): boolean { return this.taken || this.hold > 0; }

  /** Whatever nothing has posed afresh since the hold was last laid over it, as it was before: so it never builds up, and
   * nothing of it is left behind. */
  private putBack(): void {
    for (const { node, was, left } of this.turned) {
      // (some poses set only the height of his hips)
      for (const k of ['x', 'y', 'z'] as const) if (node.position[k] === left.position[k]) node.position[k] = was.position[k];
      if (node.quaternion.equals(left.quaternion)) node.quaternion.copy(was.quaternion);
    }
  }

  pose(rig: PlayerAnimationRig, dt: number): void {
    this.putBack();
    this.hold = clamp(this.hold + (this.taken ? dt / .14 : -dt / .08), 0, 1); this.taken = false;
    const w = smoothstep(this.hold, 0, 1), pull = this.strain;
    const hips = rig.jointsById.get('hips')?.node;
    flat.copy(this.along).setY(0);
    if (w <= 0 || !hips?.parent || flat.lengthSq() < 1e-6) { this.turned.length = 0; return; }
    if (this.turned[0]?.node !== hips) this.turned = JOINTS.flatMap(id => {
      const node = rig.jointsById.get(id)?.node;
      return node ? [{ node, was: new THREE.Object3D(), left: new THREE.Object3D() }] : [];
    });
    for (const { node, was } of this.turned) { was.position.copy(node.position); was.quaternion.copy(node.quaternion); }
    flat.normalize(); right.crossVectors(UP, flat).negate(); // (his right, as he faces along it)
    const yaw = Math.atan2(flat.x, flat.z);
    rig.root.updateWorldMatrix(true, true);
    // Where his soles are: they stay on the ground however he sits. Turning, he picks up one and then the other.
    for (const limb of reaches) {
      if (limb.hand) continue;
      const end = rig.jointsById.get(limb.ids[2])?.node, socket = end?.getObjectByName(limb.socketName), sole = this.soles[limb.side < 0 ? 0 : 1];
      if (!end || !socket) return;
      socket.getWorldPosition(sole.at); end.matrixWorld.extractBasis(sx, sy, sz);
      sole.up.copy(sy).normalize(); sole.forward.copy(sz).normalize();
      sole.at.addScaledVector(right, limb.side * .1 * w).addScaledVector(flat, (limb.side < 0 ? .13 : -.02) * w);
      sole.at.y += Math.max(0, Math.sin(yaw * 2 + (limb.side < 0 ? 0 : Math.PI))) * .11 * w;
    }
    // Down and back: his weight hangs on the line.
    hips.getWorldPosition(at).addScaledVector(flat, -lerp(.16, .36, pull) * w); at.y -= lerp(.1, .2, pull) * w;
    hips.position.copy(hips.parent.worldToLocal(at));
    const turn = (id: string, pitch: number, weight: number): void => {
      const joint = rig.jointsById.get(id)?.node;
      if (!joint?.parent) return;
      joint.parent.updateWorldMatrix(true, false); joint.parent.getWorldQuaternion(above).invert();
      face.setFromEuler(euler.set(pitch, yaw, 0, 'YXZ'));
      joint.quaternion.slerp(above.multiply(face), weight * w); joint.updateWorldMatrix(false, true);
    };
    const back = lerp(.1, .42, pull);
    turn('hips', -back * .7, .9); turn('spine', -back, .95); turn('chest', -back * .8, .95);
    turn('head', -Math.asin(clamp(this.along.y, -1, 1)) * .6, .9); // (he keeps his eyes on what is on the end of it)
    rig.root.updateWorldMatrix(true, true);
    for (const limb of reaches) {
      limb.anchor(rig);
      if (limb.hand) {
        // A fist beside a fist, across the line.
        limb.target.copy(this.grip).addScaledVector(right, limb.side * .085);
        limb.pole.addScaledVector(right, limb.side * .5).addScaledVector(UP, -1).addScaledVector(flat, -.1);
        limb.up.copy(this.along).negate().addScaledVector(UP, .2).normalize(); limb.forward.copy(right).multiplyScalar(-limb.side);
        poseLimb(limb, rig, w);
      } else {
        const sole = this.soles[limb.side < 0 ? 0 : 1];
        limb.target.copy(sole.at); limb.up.copy(sole.up); limb.forward.copy(sole.forward);
        limb.pole.addScaledVector(flat, 1).addScaledVector(right, limb.side * .25);
        poseLimb(limb, rig, 1);
      }
    }
    for (const { node, left } of this.turned) { left.position.copy(node.position); left.quaternion.copy(node.quaternion); }
  }
}
