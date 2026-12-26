import * as THREE from 'three';
import type { EnemyAnimationFrame, EnemyNodeRole } from './types';
import { ease } from './motion';
import { BEATS } from './tactics';

type Joints = Partial<Record<EnemyNodeRole, {node: THREE.Object3D}>>;
const inverse = new THREE.Matrix4(), rest = new THREE.Vector3(), desired = new THREE.Vector3();
const arc = new THREE.Quaternion(), start = new THREE.Quaternion();

/** Swing a joint along an actor-space vector. Compute the shortest arc
 * from the actual animated segment, retaining roll, length and bind axes.
 * The provider's Mixamo and arthropod armatures use different joint frames. */
export function direct(root: THREE.Group, joint: THREE.Object3D | undefined, end: THREE.Object3D | undefined,
                weight: number, x: number, y: number, z: number): void {
  if (!weight || !joint?.parent || !end) return;
  joint.parent.updateWorldMatrix(true, false);
  inverse.copy(joint.parent.matrixWorld).invert();
  end.getWorldPosition(rest).applyMatrix4(inverse).sub(joint.position);
  if (rest.lengthSq() < 1e-10) return;
  desired.set(x, y, z).transformDirection(root.matrixWorld).transformDirection(inverse);
  arc.setFromUnitVectors(rest.normalize(), desired);
  start.copy(joint.quaternion);
  joint.quaternion.premultiply(arc);
  if (weight < 1) joint.quaternion.slerp(start, 1-weight);
}

/** Fold the free arm over the chest, draw the striking shoulder back,
 * sweep from outside to inside and finish low. The attacking hand itself
 * drives contact, so there is no invisible hit in the rest of the arc. */
export function hunterArms(root: THREE.Group, joints: Joints, f: EnemyAnimationFrame): void {
  const t = f.stateTime;
  const gather = f.state === 'gather', swipe = f.state === 'swipe', tired = f.state === 'recover';
  const raise = gather ? ease(t / .38) : swipe ? 1 : 0;
  const drive = swipe ? ease(t / .105) : 0;
  const follow = swipe ? ease((t-.12)/.185) : 0;
  const strength = tired ? .3 * (1-ease(t/.3)) : swipe ? 1-.65*ease((t-.235)/.125) : .4+.6*raise;
  const ahead = f.state === 'chase' ? .65 : .35;
  direct(root, joints.frontUpperRight?.node, joints.frontLowerRight?.node, strength,
    -.58-.55*raise+1.23*drive+.94*follow, -.8+.89*raise-.32*drive, ahead-.73*raise+1.28*drive-.5*follow);
  direct(root, joints.frontLowerRight?.node, joints.frontFootRight?.node, strength,
    .12+.28*raise-.22*drive+.63*follow, .25+.5*raise-.76*drive-.53*follow, .9);
  direct(root, joints.frontUpperLeft?.node, joints.frontLowerLeft?.node, strength,
    .42, -.9+.3*raise, .35+.55*raise-1.6*drive);
  direct(root, joints.frontLowerLeft?.node, joints.frontFootLeft?.node, strength,
    -.65+.86*drive, .47-.54*drive, .85-.75*drive);
}

/** Lift both pincers as a shield. During the last part of the tell they
 * spread apart before clapping together in front of the leaning body. */
export function snapperArms(root: THREE.Group, joints: Joints, f: EnemyAnimationFrame): void {
  const t = f.stateTime, snapping = f.state === 'snap';
  const wind = f.state === 'raise' ? ease(t / BEATS.snapper.raise) : snapping ? 1 : 0;
  const snap = snapping ? ease(t / .095) : 0;
  const tired = f.state === 'recover' ? 1-ease((t-.37)/.7) : 0;
  const recoil = Math.sin(Math.PI * ease(1 - (f.guardRecoil ?? 0) / BEATS.parry));
  const rise = .55+.48*wind-.78*snap-.92*tired+.36*recoil;
  const spread = wind*(1-snap);
  const lean = .19*snap-.065*wind-.09*recoil;
  if (joints.torso) {
    joints.torso.node.position.z += lean;
    joints.torso.node.rotateX(lean*.75+.16*tired);
  }
  for (const side of ['Left','Right'] as const) {
    const sign = side === 'Left' ? 1 : -1;
    const upper = joints[`pincerUpper${side}`]?.node, lower = joints[`pincerLower${side}`]?.node;
    const hand = joints[`pincer${side}`]?.node;
    if (!upper || !lower || !hand) continue;
    // The extension comes from unfolding both segments and an independent
    // shoulder reach. Leave the clamped feet to the contact solver.
    upper.position.z += snap*.125;
    direct(root, upper, lower, 1, sign*(.48+.51*spread-.63*snap), rise, .54+.4*snap);
    direct(root, lower, hand, 1, sign*(-.4+.64*spread-.21*snap), rise-.18, .64+.32*snap);
    hand.rotateY(sign*(.6*spread-.42*snap+.26*recoil));
  }
}
