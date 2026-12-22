import * as THREE from 'three';
import type { PlayerAnimationRig } from './bridge';
import { ELASTIC_LENGTH_CONTROLS, characterElasticityAmplitudes } from './elasticity';
import type { LadderLeap } from './ladderLeap';
import { reaches, solveReaches } from './ladderReach';
import { pulse } from './ladderTraverse';

const { smoothstep, clamp } = THREE.MathUtils;
const up = new THREE.Vector3(0, 1, 0);
const point = new THREE.Vector3(), hips = new THREE.Vector3();
const profile = characterElasticityAmplitudes('ladder');

/** Allow time to descend to a lower ladder. Stop reaching as soon as he
 * passes the last bar, falls short or leaves the climbing face. */
export function inBoardLeap(leap: LadderLeap, age: number, feet: THREE.Vector3): boolean {
  const { ladder, side, height, across, seconds } = leap;
  if (age > seconds + .22) return false;
  ladder.at(height, point, across).sub(feet);
  const gap = side * point.dot(ladder.right);
  const depth = -point.dot(ladder.out);
  return gap > -1.06 && depth > 0 && depth < 1.25 && (age < seconds || gap < 1.06);
}

/** The deck remains on his back while the push opens into a split. The
 * glove stretches last, then the live catch takes the rider's weight. */
export function boardLeapElasticity({ side, seconds }: LadderLeap, age: number): Record<string, number> {
  const phase = age / seconds;
  const push = pulse(phase, 0, .34, .83);
  const reach = smoothstep(phase, .22, .76);
  const values: Record<string, number> = {};
  for (const [id, part] of ELASTIC_LENGTH_CONTROLS) {
    const front = id.includes('right') === (side > 0);
    const amount = part === 0 ? .34 * push - .35 * reach
      : part <= 2 ? front ? .73 * push + 1.29 * reach : .58 * push
      : front ? -.59 * push + .36 * reach : .98 * push - .41 * reach;
    values[id] = 1 + profile[part] * amount;
  }
  return values;
}

/** Follow the actual jump. The outstretched hand tracks the moving bar
 * within arm's reach. It cannot move the controller or force a grab. */
export function placeBoardLeap(leap: LadderLeap, age: number, feet: THREE.Vector3, body: THREE.Object3D,
    rig: PlayerAnimationRig): void {
  const joints = rig.jointsById, pelvis = joints.get('hips')?.node, parent = body.parent;
  if (!pelvis || !parent) return;
  const { ladder, side, seconds, height, across } = leap;
  const { right, out } = ladder;
  const phase = age / seconds;
  const spring = pulse(phase, 0, .33, .78);
  const split = pulse(phase, .08, .52, 1.12);
  const gather = smoothstep(phase, .53, 1.05);
  const tip = side * (.06 + .21 * split);
  const look = side * (1 - .86 * gather);
  // The ollie banks the entire riding frame. Keeping that bank here
  // would tilt the reaching shoulder away from the next bar in one stance.
  body.rotation.set(0, body.rotation.y, 0);
  joints.get('root')?.node.rotation.set(0, ladder.yaw - body.rotation.y, 0);
  pelvis.rotation.set(-.09 + .10 * gather, .11 * side * split, -.10 * side * split);
  joints.get('torsoRoot')?.node.rotation.set(.035, -.12 * look, tip * .58);
  joints.get('spine')?.node.rotation.set(.07, -.16 * look, tip * .54);
  joints.get('chest')?.node.rotation.set(.04 + .07 * gather, -.10 * look, tip * .35);
  joints.get('neck')?.node.rotation.set(-.07, -.19 * look, -.21 * tip);
  joints.get('head')?.node.rotation.set(-.23 - .12 * spring + .26 * gather, -.47 * look, -.56 * tip);
  for (const name of ['Left', 'Right']) {
    const sign = name === 'Right' ? 1 : -1;
    joints.get('clavicle' + name)?.node.rotation.set(0, .13 * sign, sign === side ? -.22 * sign : .07 * sign);
  }
  point.copy(feet).addScaledVector(right, -.10 * side * split).addScaledVector(out, .15 + .07 * spring);
  point.y += 1.01 + .08 * spring - .13 * gather;
  pelvis.getWorldPosition(hips);
  body.position.add(parent.worldToLocal(point).sub(parent.worldToLocal(hips)));
  body.updateWorldMatrix(true, true);

  for (const limb of reaches) {
    const { side: sign, target, pole } = limb;
    const lead = side === sign;
    limb.anchor(rig);
    if (limb.hand) {
      if (lead) {
        ladder.at(height, target, across + .35 * sign).addScaledVector(out, .07);
        target.y = pole.y + clamp(target.y - pole.y, -.21, .47);
      } else {
        target.copy(pole).addScaledVector(right, sign * (.52 + .31 * split))
          .addScaledVector(out, .10 - .39 * gather);
        target.y -= .27 + .16 * split - .31 * gather;
      }
      limb.up.copy(out).addScaledVector(up, lead ? 0 : 1);
      limb.forward.copy(right).multiplyScalar(-sign);
      pole.addScaledVector(right, sign * .25).addScaledVector(out, .29);
      pole.y -= .52;
    } else {
      target.copy(pole).addScaledVector(right, sign * (lead ? .28 + .28 * split : .20 + .62 * split))
        .addScaledVector(out, lead ? -.21 + .41 * gather : .18 * split - .19 * gather);
      target.y -= lead ? .63 - .29 * split : .94 - .28 * gather;
      limb.up.copy(up).addScaledVector(out, -.28 - .32 * split);
      limb.forward.copy(out).negate().addScaledVector(right, sign * .31 * split);
      pole.addScaledVector(right, sign * .49).addScaledVector(out, -.58);
      pole.y += .31;
    }
  }
  solveReaches(rig);
}
