import * as THREE from 'three';
import type { LadderGrip } from '../ladder';
import type { PlayerAnimationRig } from './bridge';
import { ELASTIC_LENGTH_CONTROLS, characterElasticityAmplitudes } from './elasticity';
import { solveTwoBoneIk } from './ik';

const profile = characterElasticityAmplitudes('rope-catch');
const { smoothstep } = THREE.MathUtils;

/** Take the catch in the arms. The rebound ends even if the player rests
 * halfway between two steps. The underlying rope clips remain editable. */
export function ladderElasticity(grip: LadderGrip): Record<string, number> {
  const load = Math.sin(grip.age * 25) * (1 - smoothstep(grip.age, 0, .32));
  const values: Record<string, number> = {};
  for (const [name, part] of ELASTIC_LENGTH_CONTROLS)
    values[name] = 1 + profile[part] * (part > 2 ? -.55 : 1) * load;
  return values;
}

const up = new THREE.Vector3(0, 1, 0);
const at = new THREE.Vector3(), hips = new THREE.Vector3(), side = new THREE.Vector3(), spine = new THREE.Vector3();
const forward = new THREE.Vector3(), target = new THREE.Vector3(), pole = new THREE.Vector3(), goal = new THREE.Vector3();
const turn = new THREE.Quaternion(), frame = new THREE.Quaternion(), basis = new THREE.Matrix4();
const inverseTurn = new THREE.Quaternion();
const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3();
const inverse = new THREE.Matrix4();

/** Hands alternate by *distance*, not elapsed time. One hand and the
 * opposite shoe stay on their rung while the other pair passes them.
 * Descending reverses the exact same arcs. */
export function placeOnLadder(grip: LadderGrip, feet: THREE.Vector3, body: THREE.Object3D, rig: PlayerAnimationRig): void {
  const { ladder, landing, pull } = grip;
  const weight = Math.max(smoothstep(grip.age, 0, .12), smoothstep(pull, .12, .5));
  const joints = rig.jointsById;
  const pelvis = joints.get('hips')?.node;
  const left = joints.get('shoulderLeft')?.node, right = joints.get('shoulderRight')?.node;
  const parent = body.parent;
  if (!pelvis || !left || !right || !parent || weight === 0) return;

  // Put the hips slightly behind the line. Roll the shoulders with the
  // swing and transfer weight to each bearing arm in turn.
  body.updateWorldMatrix(true, true);
  pelvis.getWorldPosition(hips);
  left.getWorldPosition(side);
  right.getWorldPosition(at);
  spine.copy(side).lerp(at, .5).sub(hips).normalize();
  side.sub(at).normalize();
  forward.crossVectors(side, spine).normalize();
  side.crossVectors(spine, forward);
  frame.setFromRotationMatrix(basis.makeBasis(side, spine, forward));
  const shift = Math.cos(grip.stride * Math.PI) * (1 - pull);
  ladder.at(grip.height + .96, at).addScaledVector(ladder.out, .45).addScaledVector(ladder.right, shift * .04);
  // Leave knee flexion even on the first frame down, while the catch
  // briefly shortens the legs. The deck foot must remain within reach.
  if (pull > 0) at.lerp(goal.copy(feet).addScaledVector(up, .94), smoothstep(pull, .24, .8));
  const lean = -Math.tan(ladder.line.theta) * (1 - pull) + .06 * shift + .12 * grip.leadingSide * Math.sin(Math.PI * pull);
  spine.copy(up).addScaledVector(ladder.right, lean).normalize();
  forward.copy(ladder.out).negate();
  side.crossVectors(spine, forward);
  turn.setFromRotationMatrix(basis.makeBasis(side, spine, forward)).multiply(frame.invert());
  parent.getWorldQuaternion(frame);
  turn.premultiply(inverseTurn.copy(frame).invert()).multiply(frame).multiply(body.quaternion);
  body.quaternion.slerp(turn, weight);
  pelvis.getWorldPosition(hips);
  body.position.add(parent.worldToLocal(at).sub(parent.worldToLocal(hips)).multiplyScalar(weight));
  body.updateWorldMatrix(true, true);

  for (const name of ['Left', 'Right'] as const) {
    const sign = name === 'Left' ? -1 : 1;
    for (const hand of [true, false]) {
      const root = joints.get(`${hand ? 'shoulder' : 'hip'}${name}`)?.node;
      const mid = joints.get(`${hand ? 'elbow' : 'knee'}${name}`)?.node;
      const end = joints.get(`${hand ? 'wrist' : 'ankle'}${name}`)?.node;
      const socket = end?.getObjectByName(`socket-${hand ? 'grip' : 'foot'}-${name.toLowerCase()}`);
      if (!root || !mid || !end || !socket) continue;
      const odd = (sign > 0) === hand ? 1 : 0;
      const lower = 2 * Math.floor((grip.stride - odd) / 2) + odd;
      const step = smoothstep(grip.stride - lower, 0, 1);
      const rise = (lower + 2 * step + (hand ? 4 : 0)) * ladder.pitch;
      const lift = Math.sin(Math.PI * step);
      ladder.at(rise, target).addScaledVector(ladder.right, sign * (hand ? .32 : .2));
      target.addScaledVector(ladder.out, hand ? lift * .14 : .055 + lift * .29);
      if (!hand && rise > 0) target.y += .061;
      root.getWorldPosition(pole);
      // Free the hand nearest the deck first. The other presses on the
      // top rung a little longer, then both sweep out for balance and drop
      // beside the hips. Retrace this movement on a descent from the lip.
      if (hand && pull > 0) {
        const delay = sign === grip.leadingSide ? 0 : .13;
        const free = smoothstep(pull, .18 + delay, .78 + delay);
        const reach = Math.sin(Math.PI * free);
        at.copy(pole).addScaledVector(ladder.right, sign * (.13 + reach * .57))
          .addScaledVector(ladder.out, -.13 - .18 * reach);
        at.y -= .65 - .55 * reach;
        target.lerp(at, free);
      } else if (!hand && landing && pull > 0) {
        // Clear the lip before swinging the shoe across. Plant the inside
        // sole on the landing while the trailing leg finishes its step.
        const delay = sign === grip.leadingSide ? 0 : .19;
        const across = smoothstep(pull, .32 + delay, .79 + delay);
        const level = smoothstep(pull, .28 + delay, .58 + delay);
        const height = THREE.MathUtils.lerp(target.y, landing.y, level);
        target.lerp(at.copy(landing).addScaledVector(ladder.right, sign * .2), across);
        target.y = height + .22 * Math.sin(Math.PI * across);
      }
      pole.addScaledVector(ladder.right, sign * (hand ? .48 : .25)).addScaledVector(ladder.out, hand ? .24 : -.48);
      pole.y += hand ? -.44 : .16;

      // Solve to the real sole and glove sockets. Turning the shoe level
      // after bending the knee changes its offset, hence the second pass.
      for (let i = 0; i < 2; i++) {
        inverse.copy(mid.matrixWorld).invert();
        y.copy(hand ? ladder.out : up).transformDirection(inverse);
        z.copy(hand ? ladder.right : ladder.out).multiplyScalar(hand ? -sign : -1).transformDirection(inverse);
        x.crossVectors(y, z).normalize();
        z.crossVectors(x, y);
        end.quaternion.slerp(turn.setFromRotationMatrix(basis.makeBasis(x, y, z)), weight);
        goal.copy(target).sub(socket.getWorldPosition(at)).add(end.getWorldPosition(at));
        solveTwoBoneIk({ root, mid, end, target: goal, pole, solveSpace: root.parent!, weight, chainOnly: true });
      }
      end.updateWorldMatrix(false, true);
    }
  }
}
