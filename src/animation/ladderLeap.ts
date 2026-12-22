import * as THREE from 'three';
import type { Ladder, LadderGrip } from '../ladder';
import { TUNING } from '../tuning';
import type { PlayerAnimationRig } from './bridge';
import { solveTwoBoneIk } from './ik';
import { reaches } from './ladderReach';
import { pulse } from './ladderTraverse';

const { smoothstep, clamp } = THREE.MathUtils;
const at = new THREE.Vector3(), pole = new THREE.Vector3();
const euler = new THREE.Euler(), turnTo = new THREE.Quaternion();
const shoulder = new THREE.Quaternion(), elbow = new THREE.Quaternion(), wrist = new THREE.Quaternion();

/** A sideways leap to another climbing face opens toward a rung. The
 * estimate chooses a gesture only. Steering can still take him past it. */
export interface LadderLeap {
  ladder: Ladder;
  side: number;
  across: number;
  height: number;
  seconds: number;
}

export function ladderLeap(from: Ladder, ladders: readonly Ladder[], feet: THREE.Vector3,
    aim: number, vy: number, boardSpeed = 0): LadderLeap | null {
  if (Math.abs(aim) < .2) return null;
  const gravity = boardSpeed ? TUNING.boardRiseGravity : TUNING.riseGravity;
  const fallGravity = boardSpeed ? TUNING.boardFallGravity : TUNING.fallGravity;
  const side = Math.sign(aim), apex = vy / gravity;
  let best: LadderLeap | null = null;
  for (const ladder of ladders) {
    if (ladder === from || ladder.out.dot(from.out) < .85) continue;
    const across = ladder.rigging ? -side * (ladder.halfWidth - .46) : 0;
    const base = ladder.anchor.y - ladder.len;
    ladder.feet(feet.y - base, at, across).sub(feet);
    const distance = side * at.dot(from.right);
    if (distance < .8 || Math.abs(at.dot(from.out)) > .85) continue;
    const seconds = (distance - .56) / Math.max(.01, boardSpeed || TUNING.walkSpeed * Math.abs(aim));
    // Stay slung for a short transfer. A longer flight has time for both
    // the regular board release and the turn into a second catch.
    if (boardSpeed && seconds > .50) continue;
    if (best && seconds >= best.seconds) continue;
    const rise = Math.min(seconds, apex), fall = seconds - rise;
    const y = feet.y + rise * (vy - gravity * rise / 2) - fallGravity * fall * fall / 2;
    if (y < base - 1.5 || y > ladder.anchor.y + .1) continue;
    const row = clamp(Math.round((y - base) / ladder.pitch + 2.55), 1, ladder.count);
    best = { ladder, side, across, height: row * ladder.pitch, seconds };
  }
  return best;
}

export function shortLeap(leap: LadderLeap): boolean { return leap.seconds <= .5; }

/** Uncurl on release and start closing as the reaching glove clears
 * the near post. Judge this by actual travel in case he steers away. */
export function leapHandOpen(leap: LadderLeap, age: number, feet: THREE.Vector3, side: number): number {
  if (side !== leap.side) return smoothstep(age, .04, .17);
  const { ladder, height, across } = leap;
  ladder.at(height, at, across).sub(feet);
  const gap = Math.max(side * at.dot(ladder.right), -at.dot(ladder.out) - .24, Math.abs(at.y - 1.8));
  return smoothstep(age, 0, .105) * smoothstep(gap, .54, 1.10);
}

function poseHand(hand: typeof reaches[number], rig: PlayerAnimationRig, weight: number, catchGrip?: LadderGrip): void {
  if (weight <= 0) return;
  if (weight >= 1) {
    if (hand.measure(rig)) hand.solve(rig);
    return;
  }
  const name = hand.side > 0 ? 'Right' : 'Left';
  const joints = rig.jointsById;
  const root = joints.get('shoulder' + name)?.node, mid = joints.get('elbow' + name)?.node;
  const end = joints.get('wrist' + name)?.node;
  if (!root?.parent || !mid || !end) return;
  shoulder.copy(root.quaternion); elbow.copy(mid.quaternion); wrist.copy(end.quaternion);
  if (hand.measure(rig)) hand.solve(rig);
  root.quaternion.slerp(shoulder, 1 - weight);
  mid.quaternion.slerp(elbow, 1 - weight);
  end.quaternion.slerp(wrist, 1 - weight);
  if (catchGrip) {
    // Sweep the whole trailing arm around the corner post. Curling the
    // wrist alone cuts the corner between ticks. Keep the palm looking
    // at the bar as the bent elbow travels away from the ladder.
    const sweep = pulse(catchGrip.age, .039, .091, .142);
    if (!sweep) return;
    wrist.copy(root.quaternion).multiply(mid.quaternion).multiply(end.quaternion);
    root.getWorldQuaternion(shoulder);
    root.parent.getWorldQuaternion(elbow).invert();
    at.set(0, 1, 0).addScaledVector(catchGrip.ladder.right, hand.side * .54).normalize();
    turnTo.setFromAxisAngle(at, -hand.side * 1.32 * sweep);
    root.quaternion.copy(elbow).multiply(turnTo).multiply(shoulder);
    end.quaternion.copy(root.quaternion).multiply(mid.quaternion).invert().multiply(wrist);
  }
}

/** The jump clip folds forward for a landing on the ground. A short
 * crossing banks sideways instead. Keep the spring and leg action, but
 * sweep the shoulders around the posts and gather under the first hand. */
function springAcross(leap: LadderLeap, age: number, feet: THREE.Vector3, body: THREE.Object3D,
    rig: PlayerAnimationRig, fade: number): void {
  const { ladder, side, seconds, height, across } = leap;
  const { right, out } = ladder;
  const joints = rig.jointsById, pelvis = joints.get('hips')?.node, parent = body.parent;
  if (!pelvis || !parent) return;
  const phase = age / seconds;
  const split = pulse(phase, 0, .48, 1.09), gather = smoothstep(phase, .52, 1.07);
  const tip = side * (.095 + .30 * split), look = side * (1 - .93 * gather);
  const yaw = ladder.yaw - .43 * side * split - body.rotation.y;
  body.rotation.y += fade * Math.atan2(Math.sin(yaw), Math.cos(yaw));
  const pose = (id: string, x: number, y: number, z: number) =>
    joints.get(id)?.node.quaternion.slerp(turnTo.setFromEuler(euler.set(x, y, z)), fade);
  pose('hips', -.10, .09 * side * split, -.14 * tip);
  pose('torsoRoot', .05, -.06 * look, .46 * tip);
  pose('spine', .09, -.09 * look, .43 * tip);
  pose('chest', .07 + .09 * gather, -.045 * look, .26 * tip);
  pose('neck', -.13, -.18 * look, -.31 * tip);
  pose('head', -.26 + .32 * gather, -.59 * look, -.49 * tip);
  for (const sign of [side, -side]) {
    const name = sign > 0 ? 'Right' : 'Left';
    pose('clavicle' + name, 0, .13 * sign, sign === side ? -.23 * sign : .10 * sign);
    joints.get('hip' + name)?.node.rotateZ(-.43 * sign * split * fade);
  }
  at.copy(feet).addScaledVector(out, .15 + .095 * split).addScaledVector(right, -.09 * look);
  at.y += .95 + .11 * split - .065 * gather;
  pelvis.getWorldPosition(pole);
  body.position.addScaledVector(parent.worldToLocal(at).sub(parent.worldToLocal(pole)), fade);
  body.updateWorldMatrix(true, true);

  for (const limb of reaches) {
    if (!limb.hand) continue;
    const { side: sign, target, pole } = limb;
    limb.anchor(rig);
    if (sign === side) {
      ladder.at(height, target, across + .35 * sign).addScaledVector(out, .24 * (1 - gather));
      target.y = pole.y + clamp(target.y - pole.y, -.26, .39);
      limb.up.copy(out).addScaledVector(right, -sign * 1.4 * split);
    } else {
      // Let the trailing elbow drop and the fingers stream sideways
      // through the float. Straighten again as the first glove catches.
      const drift = pulse(phase, .19, .51, .94);
      target.copy(pole).addScaledVector(right, sign * (.49 + .53 * split - .24 * drift))
        .addScaledVector(out, .12 + .22 * gather);
      target.y -= .20 + .21 * drift + .22 * gather;
      limb.up.set(0, 1, 0).addScaledVector(right, -sign * (split + 1.15 * drift));
    }
    limb.forward.copy(right).multiplyScalar(-sign);
    pole.addScaledVector(right, sign * .35).addScaledVector(out, .17);
    pole.y -= .52;
    poseHand(limb, rig, fade);
  }
}

/** Refit the live rung targets after blending the pelvis and shoulders.
 * Hang from the first glove as the second clears the post and closes. */
export function plantLeapGrip(grip: LadderGrip, rig: PlayerAnimationRig): void {
  for (const limb of reaches) {
    if (!limb.hand) continue;
    const lead = limb.side === grip.catchSide;
    const weight = lead ? 1 : smoothstep(grip.age, .03, .13);
    const curl = lead ? 0 : pulse(grip.age, .058, .104, .14);
    limb.anchor(rig);
    limb.target.addScaledVector(grip.ladder.out, .225 * curl).addScaledVector(grip.ladder.right, -.13 * limb.side * curl);
    limb.pole.addScaledVector(grip.ladder.right, limb.side * .49).addScaledVector(grip.ladder.out, .055);
    limb.pole.y -= .47;
    poseHand(limb, rig, weight, lead ? undefined : grip);
  }
}

/** A longer jump has time to turn into the direction of travel before
 * spotting the bar and reaching with the near glove. */
export function reachAcross(leap: LadderLeap, age: number, yaw: number, rig: PlayerAnimationRig,
    feet: THREE.Vector3, body: THREE.Object3D): void {
  const { ladder, side, height, across, seconds } = leap;
  const lead = Math.min(.27, seconds * .78);
  const fade = 1 - smoothstep(age, seconds + .04, seconds + .22);
  if (shortLeap(leap)) return springAcross(leap, age, feet, body, rig, fade);
  const open = smoothstep(age, 0, lead) * fade;
  if (!open) return;
  const joints = rig.jointsById;
  const delta = ladder.yaw - yaw;
  const turn = clamp(Math.atan2(Math.sin(delta), Math.cos(delta)), -1.65, 1.65);
  const follow = smoothstep(age, lead * .35, lead + .04) * fade;
  joints.get('spine')?.node.rotateY(.21 * turn * follow);
  joints.get('chest')?.node.rotateY(.29 * turn * follow);
  joints.get('head')?.node.rotateY(.32 * turn * open);
  for (const sign of [side, -side]) {
    const name = sign > 0 ? 'Right' : 'Left';
    const root = joints.get('shoulder' + name)?.node, mid = joints.get('elbow' + name)?.node;
    const end = joints.get('wrist' + name)?.node;
    if (!root?.parent || !mid || !end) continue;
    ladder.at(height, at, across + .35 * sign).addScaledVector(ladder.out, .07);
    root.getWorldPosition(pole).addScaledVector(ladder.right, .4 * sign).addScaledVector(ladder.out, .2);
    pole.y -= .58;
    solveTwoBoneIk({ root, mid, end, target: at, pole, weight: sign === side ? .94 * open : .72 * follow,
      solveSpace: root.parent, chainOnly: true });
  }
}
