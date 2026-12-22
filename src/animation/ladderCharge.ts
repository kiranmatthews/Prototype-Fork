import * as THREE from 'three';
import type { LadderGrip } from '../ladder';
import type { PlayerAnimationRig } from './bridge';
import type { reaches } from './ladderReach';
import { pulse } from './ladderTraverse';

const { smoothstep, lerp } = THREE.MathUtils;
const axis = new THREE.Vector3(), goal = new THREE.Vector3();
const angles = new THREE.Euler(), rotation = new THREE.Quaternion();
const local = new THREE.Quaternion();

/** A short pull up, then a sit back against the fingers. Let the ribs
 * finish folding after the belt bottoms out and take a breath at full
 * tension. Let the current charge pace the windup. */
export function chargePose(g: LadderGrip, q: number) {
  const { power, relax, look, lean } = g.traverse.brace;
  if (!power) return;
  const fade = 1 - smoothstep(relax, 0, .2);
  const spot = smoothstep(power, 0, .38) * fade;
  const load = smoothstep(power, .064, .67) * fade;
  const rise = pulse(power, 0, .18, .39) * fade;
  const sink = pulse(power, .39, .68, .94) * fade;
  const fold = pulse(power, .48, .757, 1) * fade;
  const breath = Math.sin(g.age * 4.2) * smoothstep(power, .76, 1) * fade;
  const height = (side: number, hand: boolean) =>
    (g.traverse.hold(g, side, hand).row - q) * g.ladder.pitch;
  const left = height(-1, false), right = height(1, false);
  const high = Math.max(left, right), low = Math.min(left, right);
  const leftHand = height(-1, true), rightHand = height(1, true);
  const shoulder = (rightHand - leftHand) / g.ladder.pitch, knee = (right - left) / g.ladder.pitch;
  const top = Math.max(leftHand, rightHand), reach = smoothstep(top - low, 1.52, 2.06);
  // On a short, square brace both soles can disappear behind the
  // shorts. Sit over the back shoe and draw the leading knee up.
  const paired = (1 - reach) * (1 - smoothstep(Math.abs(knee) + Math.abs(shoulder), 0, .84));
  return { q, look, lean, spot, rise, load, sink, fold, breath, high, low, top, shoulder, knee,
    leftHand, rightHand, reach, paired };
}

type Charge = NonNullable<ReturnType<typeof chargePose>>;

export function chargeStretch(c: Charge, part: number, side: number, amount: number) {
  const { load, rise, sink, fold, breath, shoulder, lean } = c;
  const force = part === 0 ? -1.55 - .27 * fold + .07 * breath
    : part <= 2 ? .23 + side * (.43 * shoulder - .21 * lean) + .35 * sink
    : .41 + .34 * sink - .19 * side * lean;
  return lerp(amount, force, load) + (part === 0 ? .35 : .18) * rise;
}

/** Sit over the driving foot and turn the ribs against the pelvis.
 * Lift the shoulder under the high hand. Leave room to fold the high
 * knee, including on the last step when the top bar limits the grip. */
export function chargeBody(g: LadderGrip, c: Charge, hips: THREE.Vector3, rig: PlayerAnimationRig, yaw: number) {
  const { ladder, traverse } = g;
  const { load, spot, lean, look, rise, sink, fold, breath, shoulder, knee, high, low, top, reach, paired } = c;
  const pose = (id: string, x: number, y: number, z: number, weight = load) =>
    rig.jointsById.get(id)?.node.quaternion.slerp(rotation.setFromEuler(angles.set(x, y, z, 'YXZ')), weight);
  // The outer group banks differently on a side view and a forward
  // approach. Keep the weight shift and the sightline in rung space.
  const face = (id: string, x: number, y: number, z: number, weight: number) => {
    const node = rig.jointsById.get(id)?.node;
    if (!node?.parent) return;
    node.parent.getWorldQuaternion(local).normalize().invert();
    rotation.setFromEuler(angles.set(x, ladder.yaw + Math.PI + yaw + y, z, 'YXZ'));
    node.quaternion.slerp(local.multiply(rotation), weight);
  };
  const twist = -.36 * lean + .17 * shoulder;
  const tilt = .146 * lean - .112 * shoulder;
  const curl = .424 + .117 * fold - .030 * breath;
  const sway = ladder.line.theta;
  face('hips', .115 * curl, .113 * lean, .103 * knee - .016 * lean - .65 * sway, load);
  pose('torsoRoot', .245 * curl, .35 * twist, .53 * tilt - .103 * knee - .15 * sway);
  pose('spine', .43 * curl, .44 * twist, .47 * tilt);
  pose('chest', .21 * curl, .21 * twist, -.06 * shoulder);
  // Keep the jaw up off the higher shoulder as the eyes turn past it.
  pose('neck', -1.07 * curl - .055 * rise, -.32 * look, -.10 * tilt + .13 * look - .18 * shoulder, spot);
  face('head', -.305 - .128 * rise + .115 * fold + .037 * breath - .085 * Math.max(0, shoulder * look),
    -1.29 * look - .04 * shoulder, .095 * look - .11 * shoulder - .42 * sway, spot);
  for (const side of [-1, 1]) {
    const shrug = smoothstep(side < 0 ? c.leftHand : c.rightHand, 1.57, 2.38);
    const under = Math.max(0, side * look);
    pose(side < 0 ? 'clavicleLeft' : 'clavicleRight', 0, side * (.076 + .3 * shrug) - .17 * twist,
      -side * (.016 + (.51 - .34 * under) * shrug + .06 * sink));
  }
  // Follow the higher grip as the frame swings out.
  const shift = -(.113 + .17 * paired) * lean - .052 * knee + .065 * shoulder
    - (.66 - .48 * lean * sway) * sway * reach;
  const height = Math.max(.59 + .36 * low, .142 + high, top - 1.58 + .50 * Math.abs(sway) * reach)
    - .048 * sink + .014 * breath + .05 * paired;
  const depth = .703 + .034 * sink - .023 * Math.abs(knee);
  ladder.at(c.q * ladder.pitch + height, goal, (traverse.centre ?? g.across) + shift)
    .addScaledVector(ladder.out, depth);
  hips.lerp(goal, load).addScaledVector(ladder.out, -.046 * rise);
  hips.y += .055 * rise;
}

/** Roll the wrists around their bars and open the leading knee. A
 * half-finished step still owns its path, right through to contact. */
export function chargeLimb(g: LadderGrip, c: Charge, limb: typeof reaches[number], rig: PlayerAnimationRig) {
  const { side, hand, target, pole } = limb;
  const { load, sink, lean } = c;
  const { right, out } = g.ladder;
  const root = rig.jointsById.get(limb.ids[0])?.node;
  if (!root) return;
  goal.setFromMatrixPosition(root.matrixWorld);
  if (hand) {
    const high = smoothstep(target.y - goal.y, -.12, .71);
    axis.copy(out).setY(.32 - 2.32 * high);
    // A high cuff rolls closer to the upright. Let it tip back
    // toward the fingers before it catches the post.
    const tuck = (.21 - .18 * side * c.look) * (1 - 1.05 * smoothstep(high, .42, .95));
    axis.normalize().addScaledVector(right, side * tuck * high * smoothstep(g.ladder.anchor.y - target.y, .04, .36));
    limb.up.lerp(axis, load);
    goal.addScaledVector(right, side * (.69 - .13 * high + .086 * sink))
      .addScaledVector(out, .40 - .24 * high);
    goal.y -= .52;
  } else {
    const high = 1 - smoothstep(goal.y - target.y, .15, .54);
    goal.addScaledVector(right, side * (.64 + .29 * high + .12 * sink) + (.21 - .35 * c.paired) * lean)
      .addScaledVector(out, -.36);
    goal.y += .26 + .8 * c.paired * Math.max(0, side * lean);
  }
  pole.lerp(goal, load);
}
