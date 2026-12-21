import * as THREE from 'three';
import type { LadderGrip } from '../ladder';
import type { PlayerAnimationRig } from './bridge';
import { ELASTIC_LENGTH_CONTROLS, characterElasticityAmplitudes } from './elasticity';
import { solveTwoBoneIk } from './ik';

const profile = characterElasticityAmplitudes('ladder');
const { smoothstep, lerp } = THREE.MathUtils;
const { PI, cos, sin } = Math;
const arc = (u: number, a: number, b: number, c: number) => smoothstep(u, a, b) - smoothstep(u, b, c);

/** Zero to one is a reach, one to two the planted return. At the lip the
 * inside knee is already up and the opposite hand carries the load. */
function phase(grip: LadderGrip, side: number, hand: boolean): number {
  const high = (side === grip.leadingSide) !== hand;
  return (Math.min(grip.stride, grip.ladder.count - 2) + grip.ladder.count + Number(high)) % 2;
}

function letGo(grip: LadderGrip, side: number): number {
  if (grip.mount < 1) {
    const high = phase(grip, side, true) === 1;
    return 1 - smoothstep(grip.mount, high ? 0 : .08, high ? .78 : .93);
  }
  const delay = side === grip.leadingSide ? 0 : .095;
  return smoothstep(grip.pull, .06 + delay, .39 + delay);
}

export function ladderHandOpen(grip: LadderGrip, side: number): number {
  const reach = arc(phase(grip, side, true), .015, .38, .94);
  const free = letGo(grip, side);
  return lerp(.92 * reach, .42 + .42 * sin(PI * grip.pull), free) + .35 * sin(PI * free);
}

/** Independent segment lengths, layered on the editable rope clips.
 * Give into the catch, then reach long and gather on each new hold. */
export function ladderElasticity(grip: LadderGrip): Record<string, number> {
  const { age, mount, pull } = grip;
  const load = sin(age * 22) * arc(age, 0, .07, .38);
  const drive = -cos(2 * PI * (grip.stride - .09));
  const push = arc(pull, .08, .42, .7) - arc(pull, .66, .78, .95);
  const step = mount * (1 - smoothstep(pull, 0, .24));
  const values: Record<string, number> = {};
  for (const [name, part] of ELASTIC_LENGTH_CONTROLS) {
    const hand = part === 1 || part === 2;
    const side = name.includes('right') ? 1 : -1;
    const u = phase(grip, side, hand), reach = -cos(PI * u);
    const beat = part === 0 ? .76 * drive : hand ? .32 + .60 * reach
      : -.5 * reach + 1.14 * arc(u < .5 ? u : u - 2, -.3, .13, .41);
    const brace = side === grip.leadingSide || part === 0 ? 0 : hand
      ? 1.20 * arc(pull, .05, .28, .46) : .88 * arc(pull, .39, .60, .77);
    const amount = step * beat + brace + (hand ? .5 : 1) * push + load * (hand ? .8 : -.48);
    values[name] = 1 + profile[part] * amount;
  }
  return values;
}

const up = new THREE.Vector3(0, 1, 0);
const at = new THREE.Vector3(), hips = new THREE.Vector3();
const target = new THREE.Vector3(), pole = new THREE.Vector3(), goal = new THREE.Vector3();
const x = new THREE.Vector3(), y = new THREE.Vector3(), z = new THREE.Vector3();
const basis = new THREE.Matrix4(), inverse = new THREE.Matrix4();

/** One planted glove and the opposite sole hold their exact rung. The
 * other hand opens and leads its shoe, which comes off the face to clear
 * the intervening rung. All arcs reverse with travel on either ladder. */
export function placeOnLadder(grip: LadderGrip, feet: THREE.Vector3, body: THREE.Object3D, rig: PlayerAnimationRig): void {
  const { ladder, landing, pull, mount, intent } = grip;
  const joints = rig.jointsById;
  const pelvis = joints.get('hips')?.node, parent = body.parent;
  if (!pelvis || !parent) return;
  const q = Math.min(grip.stride, ladder.count - 2);
  const climb = smoothstep(mount, 0, .76) * (1 - smoothstep(pull, 0, .32));
  const side = grip.leadingSide * (ladder.count % 2 ? -1 : 1);
  const high = -side * cos(PI * q) * climb;
  const shift = side * cos(PI * (q - .34)) * climb;
  const drive = -cos(2 * PI * (q - .09)) * climb;
  const cross = sin(PI * pull) ** 2;
  const sideways = landing && Math.abs(goal.copy(landing).sub(ladder.anchor).dot(ladder.right)) > 1;
  const twist = sideways ? grip.leadingSide * cross : 0;
  const press = arc(pull, 0, .24, .58), land = arc(pull, .61, .79, .96);
  const catchLoad = arc(grip.age, 0, .1, .29);
  const lean = -ladder.line.theta * (1 - smoothstep(pull, 0, .65)) * smoothstep(mount, 0, .9);

  // Carry the weight over the pushing knee. Turn the pelvis away from the
  // reaching shoulder and let the eyes pick out the next rung first.
  const turn = .15 * high - .40 * twist;
  const curl = .16 * climb - .08 * drive + .34 * press + .24 * land + (sideways ? 0 : .22 * cross);
  joints.get('root')?.node.rotation.set(0, ladder.yaw - body.rotation.y, lean);
  pelvis.rotation.set(-.06, -.12 * high - .33 * twist, .09 * high);
  joints.get('torsoRoot')?.node.rotation.set(.05, .43 * turn, -.09 * high);
  joints.get('spine')?.node.rotation.set(.55 * curl, .52 * turn, -.065 * high - .055 * shift);
  joints.get('chest')?.node.rotation.set(.45 * curl, .33 * turn, -.055 * high);
  joints.get('neck')?.node.rotation.set(-.45 * curl, -.2 * turn, .09 * high);
  joints.get('head')?.node.rotation.set(-.27 * intent * climb - .54 * curl + .23 * cross,
    -.34 * twist - .11 * shift, .09 * high - .36 * lean);
  for (const name of ['Left', 'Right'] as const) {
    const sign = name === 'Left' ? -1 : 1;
    joints.get(`clavicle${name}`)?.node.rotation.set(0, sign * .12 * climb,
      -sign * (.10 * climb + .22 * sign * high));
  }

  const height = .975 + .044 * drive - .018 * catchLoad - .10 * press + .037 * cross - .115 * land;
  ladder.at(q * ladder.pitch + height, at)
    .addScaledVector(ladder.out, .54 - .038 * drive)
    .addScaledVector(ladder.right, .086 * shift);
  if (mount < 1) {
    at.lerp(goal.copy(feet).addScaledVector(up, height), 1 - smoothstep(mount, 0, 1));
  } else if (pull > 0) {
    const y = feet.y + height;
    at.lerp(feet, smoothstep(pull, 0, .37));
    at.y = y;
  }
  body.updateWorldMatrix(true, true);
  pelvis.getWorldPosition(hips);
  body.position.add(parent.worldToLocal(at).sub(parent.worldToLocal(hips)));
  body.updateWorldMatrix(true, true);

  for (const name of ['Left', 'Right'] as const) {
    const sign = name === 'Left' ? -1 : 1;
    for (const hand of [true, false]) {
      const root = joints.get(`${hand ? 'shoulder' : 'hip'}${name}`)?.node;
      const mid = joints.get(`${hand ? 'elbow' : 'knee'}${name}`)?.node;
      const end = joints.get(`${hand ? 'wrist' : 'ankle'}${name}`)?.node;
      const socket = end?.getObjectByName(`socket-${hand ? 'grip' : 'foot'}-${name.toLowerCase()}`);
      if (!root || !mid || !end || !socket) continue;
      const u = phase(grip, sign, hand);
      const low = Math.round(q - u) + (hand ? 2 : 0);
      const lead = sign === grip.leadingSide;
      const free = hand ? letGo(grip, sign) : 0;
      const step = hand ? smoothstep(u, .01, .95) : smoothstep(u, .055, 1);
      let rise = lerp(low, Math.min(low + 2, ladder.count), step);
      let lift = arc(u, .01, .48, 1);
      if (!hand && mount < 1 && rise > 0) {
        rise *= smoothstep(mount, .23, 1);
        lift = .65 * arc(mount, .22, .64, 1);
      } else if (!hand && pull > 0 && !lead) {
        // The outside foot comes up to the top rung and pushes the inside
        // knee across. Keep the first shoe planted while the other follows.
        rise = ladder.count - 2 + 2 * smoothstep(pull, .02, .445);
        lift = arc(pull, .015, .23, .445);
      }
      ladder.at(rise * ladder.pitch, target)
        .addScaledVector(ladder.right, sign * (hand ? .365 + .135 * lift : .20 + .096 * lift))
        .addScaledVector(ladder.out, hand ? .17 * lift : .055 + .32 * lift);
      root.getWorldPosition(pole);
      const balance = lead ? arc(pull, .12, .49, .94) : arc(pull, .28, .67, 1);
      if (hand) {
        at.copy(pole).addScaledVector(ladder.right, sign * (.11 + .45 * balance))
          .addScaledVector(ladder.out, -.16 + (lead ? -.07 : .12) * balance);
        at.y -= .74 - (lead ? .39 : .63) * balance;
        target.lerp(at, free);
        target.addScaledVector(ladder.right, sign * .21 * sin(PI * free));
        target.y += .085 * sin(PI * free);
      } else {
        target.y += .061 * smoothstep(rise, 0, .48);
        target.addScaledVector(ladder.out, .17 * (1 - smoothstep(rise, 0, .62)));
        if (mount < 1) {
          const flat = 1 - smoothstep(mount, .12, u === 1 ? .55 : 1);
          target.lerp(at.copy(feet).addScaledVector(ladder.right, sign * .2), flat);
        }
        if (landing && pull > 0) {
          const across = lead ? smoothstep(pull, sideways ? .31 : .42, .74) : smoothstep(pull, .485, .89);
          const level = lead ? smoothstep(pull, .28, sideways ? .55 : .46) : across;
          const y = lerp(target.y, landing.y, level);
          target.lerp(at.copy(landing).addScaledVector(ladder.right, sign * .2), across);
          target.y = y + .235 * sin(PI * across);
          // Bring the toe around the upright. On a front exit the knee
          // instead clears the lip before the foot starts across it.
          if (sideways) target.addScaledVector(ladder.out, lead
            ? .37 * arc(pull, .26, .465, .705) : .19 * arc(pull, .53, .72, .89));
          if (!lead) target.y += .10 * arc(grip.age, .04, .14, .22);
        }
      }
      pole.addScaledVector(ladder.right, sign * (hand ? .49 - .32 * free : .52))
        .addScaledVector(ladder.out, hand ? .32 + .38 * free : -.42);
      pole.y += hand ? -.47 + .22 * free : .17;

      // Turn the palms onto the bar and the sole onto the tread. Resolve
      // their offsets again after bending the elbow or knee.
      root.rotation.set(hand ? -.5 : -.85, 0, -sign * (hand ? .56 : .22));
      mid.rotation.set(hand ? -1.22 : .98, 0, 0);
      mid.updateWorldMatrix(true, false);
      for (let i = 0; i < 2; i++) {
        inverse.copy(mid.matrixWorld).invert();
        if (hand) y.copy(ladder.out).lerp(up, free).addScaledVector(ladder.right, -sign * 1.3 * balance * free);
        else y.copy(up).addScaledVector(ladder.out, -.22 * lift);
        y.transformDirection(inverse);
        z.copy(hand ? ladder.right : ladder.out).multiplyScalar(hand ? -sign : -1).transformDirection(inverse);
        x.crossVectors(y, z).normalize();
        z.crossVectors(x, y);
        end.quaternion.setFromRotationMatrix(basis.makeBasis(x, y, z));
        goal.copy(target).sub(socket.getWorldPosition(at)).add(end.getWorldPosition(at));
        solveTwoBoneIk({ root, mid, end, target: goal, pole, solveSpace: root.parent!, chainOnly: true });
      }
      end.updateWorldMatrix(false, true);
    }
  }
}
