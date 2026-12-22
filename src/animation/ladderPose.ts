import { catchBody, catchLimb, catchPose } from './ladderCatch';
import * as THREE from 'three';
import type { LadderGrip } from '../ladder';
import type { PlayerAnimationBridge, PlayerAnimationRig } from './bridge';
import { ELASTIC_LENGTH_CONTROLS, characterElasticityAmplitudes } from './elasticity';
import { climbArc, climbBody, climbLimb, climbStretch, climbStroke } from './ladderClimb';
import { chargeBody, chargeLimb, chargePose, chargeStretch } from './ladderCharge';
import { reaches, solveReaches } from './ladderReach';
import { riggingBody, riggingFoot, riggingLimb, riggingStretch, riggingStroke } from './ladderRigging';
import { landingBeats, landingBrace, landingPose, landingReach, landingRelease } from './ladderLandings';
import { spinBody, spinFree, spinLimb, spinPose, spinStretch } from './ladderSpin';
import { climbPhase, pulse } from './ladderTraverse';

const profile = characterElasticityAmplitudes('ladder');
const { clamp, smoothstep, lerp } = THREE.MathUtils;
const { PI, cos, sin } = Math;

export function ladderHandOpen(grip: LadderGrip, side: number): number {
  const { pull, age } = grip;
  const { lift } = grip.traverse.hold(grip, side, true);
  const letGo = landingRelease(grip, side);
  const fingers = .94 * smoothstep(lift, .006, grip.ladder.rigging ? .56 : .41);
  let open = lerp(fingers * (1 - smoothstep(grip.charge, .08, .89)), .42 + .42 * sin(PI * pull), letGo) + .35 * sin(PI * letGo);
  const { hold, loose, bearing } = catchPose(grip);
  const first = side === grip.catchSide;
  open = lerp(open, first ? 1 - smoothstep(age, .015, .09) : loose, first ? bearing : hold);
  const fling = spinFree(grip, side);
  return clamp(open * (1 - fling) + .9 * sin(PI * fling), 0, 1);
}

function movement(grip: LadderGrip) {
  const { age, pull, mount, intent, crossIntent, traverse } = grip;
  const q = Math.min(grip.stride, grip.ladder.count - 2);
  const drive = -cos(2 * PI * (q - .09)) * (.44 + .56 * Math.abs(intent));
  const grab = catchPose(grip);
  const charge = chargePose(grip, q);
  const coil = charge?.load ?? 0;
  const spin = spinPose(grip);
  const step = smoothstep(mount, .1, .8) * (1 - smoothstep(pull, 0, .28));
  const stride = lerp(drive, 1.38 * Math.abs(traverse.reach) - .64, Math.abs(crossIntent)) * step;
  const { lay, press, push, land } = landingBeats(grip);
  const approach = clamp(grip.approach / 6, -1, 1) * (1 - smoothstep(age, .1, grab.save ? .52 : .34));
  const quiet = traverse.rest * step * (1 - grab.hold) * (1 - Math.min(1, coil));
  const breath = quiet * sin(2.7 * age);
  const stroke = climbStroke(grip, q, grab.hold);
  const net = riggingStroke(grip, q, grab.hold);
  return { q, stroke, net, grab, charge, coil, spin, step, stride, lay, press, push, land, approach, quiet, breath };
}

/** Independent compression, extension and recoil on top of the editable
 * character tracks. A caught glove takes the weight before its partner. */
export function ladderElasticity(grip: LadderGrip): Record<string, number> {
  const { traverse } = grip;
  const { stroke, net, grab, charge, spin, step, stride, lay, press, push, land, breath } = movement(grip);
  const load = lay + .83 * press + .94 * land;
  const values: Record<string, number> = {};
  for (const [name, part] of ELASTIC_LENGTH_CONTROLS) {
    const hand = part === 1 || part === 2;
    const side = name.includes('right') ? 1 : -1;
    const u = climbPhase(grip, side, hand), reach = -cos(PI * u);
    const lift = hand ? traverse.hold(grip, side, true).lift : 0;
    const beat = hand ? .34 + .63 * reach + .45 * lift
      : -.50 * reach + 1.14 * pulse(u < .5 ? u : u - 2, -.3, .13, .41);
    const brace = landingBrace(grip, side, hand);
    const caught = side === grip.catchSide ? 1 : 1 - grab.loose;
    const amount = part === 0 ? .93 * stride + .96 * push - load + 1.32 * grab.weight + .095 * breath
      : hand ? step * beat + brace + .48 * push + 1.9 * grab.weight * caught + .42 * load
      : step * beat + brace + .75 * push - .77 * load - .72 * grab.weight;
    const beatAmount = stroke ? climbStretch(stroke, part, u, lift, amount)
      : net ? riggingStretch(grip, net, part, side, amount) : amount;
    const loaded = charge ? chargeStretch(charge, part, side, beatAmount) : beatAmount;
    values[name] = 1 + profile[part] * (spin ? spinStretch(spin, part, side, loaded) : loaded);
  }
  return values;
}

const up = new THREE.Vector3(0, 1, 0);
const at = new THREE.Vector3(), hips = new THREE.Vector3(), goal = new THREE.Vector3();

/** Work from measured rope coordinates even during a catch or a reversal.
 * Animation may move the pelvis around the controller, never the reverse. */
export function placeOnLadder(grip: LadderGrip, feet: THREE.Vector3, body: THREE.Object3D,
  rig: PlayerAnimationRig, bridge?: PlayerAnimationBridge, refit?: (factors: Record<string, number>) => void): void {
  const { ladder, pull, mount, intent, crossIntent, exitSide } = grip;
  const joints = rig.jointsById;
  const pelvis = joints.get('hips')?.node, parent = body.parent;
  if (!pelvis || !parent) return;
  const { q, stroke, net, grab, charge, coil, spin, step, stride, lay, press, land, approach, quiet, breath } = movement(grip);
  const side = grip.leadingSide * (ladder.count % 2 ? -1 : 1);
  const climb = step * (1 - Math.abs(crossIntent));
  const high = -side * cos(PI * q) * climb;
  const shift = side * cos(PI * (q - .34)) * climb;
  const cross = sin(PI * pull) ** 2;
  const twist = exitSide * cross;
  const crab = grip.traverse.reach * step;
  const travel = crossIntent * step;
  const down = Math.max(0, -intent);
  const lean = -ladder.line.theta * (1 - smoothstep(pull, 0, .65)) * smoothstep(mount, 0, .9) * (1 - (spin?.flight ?? 0));
  const { right, out } = ladder;
  const yaw = spin?.yaw ?? 0;

  // Shift over the driving knee. Let the shoulders wind against the belt,
  // with eyes already on the landing or the next hold on the way down.
  const turn = .15 * high - .40 * twist - .21 * travel;
  const curl = .14 * step - .11 * stride + .34 * press + .24 * land + (exitSide ? .06 : .22) * cross
    + .26 * lay - .026 * breath;
  const roll = .085 * travel - .085 * crab + .085 * approach;
  joints.get('root')?.node.rotation.set(0, ladder.yaw - body.rotation.y + yaw, lean);
  pelvis.rotation.set(-.06, -.12 * high - .33 * twist + .11 * crab, .09 * high + roll);
  joints.get('torsoRoot')?.node.rotation.set(.05, .43 * turn, -.09 * high);
  joints.get('spine')?.node.rotation.set(.55 * curl, .52 * turn, -.065 * high - .055 * shift + .32 * roll);
  joints.get('chest')?.node.rotation.set(.45 * curl, .33 * turn, -.055 * high + .08 * crab);
  joints.get('neck')?.node.rotation.set(-.45 * curl, -.2 * turn, .09 * high - .25 * roll);
  joints.get('head')?.node.rotation.set((.14 * down - .29 * intent) * step - .54 * curl + .23 * cross + .18 * down * press
    - .04 * breath, -.34 * twist - .13 * shift - .25 * down * high - .38 * travel
      + .33 * down * exitSide * cross + .09 * quiet * sin(1.75 * grip.age),
    .09 * high - .36 * lean - .41 * roll);
  for (const name of ['Left', 'Right'] as const) {
    const sign = name === 'Left' ? -1 : 1;
    joints.get(`clavicle${name}`)?.node.rotation.set(0, sign * .12 * step,
      -sign * (.10 * step + .22 * sign * high + .15 * sign * crab));
  }

  const biasY = grip.traverse.verticalBias(q) * ladder.pitch * .73 * step;
  let height = .975 + biasY + .064 * stride - .085 * lay - .10 * press + .055 * cross - .136 * land
    + .014 * breath;
  let depth = .54 + .041 * down * step - .044 * stride + .055 * lay;
  let hipShift = .092 * shift + .052 * crab;
  const weight = stroke?.weight ?? net?.weight ?? 0;
  const belt = stroke ? climbBody(grip, stroke, rig) : net ? riggingBody(grip, net, rig) : undefined;
  if (belt) {
    height = lerp(height, belt.height, weight);
    depth = lerp(depth, belt.depth, weight);
    hipShift = lerp(hipShift, belt.shift, weight);
  }
  const centre = grip.traverse.centre ?? grip.across;
  const bias = clamp(centre - grip.across, -.52, .52) * step;
  ladder.at(q * ladder.pitch + height, at, grip.across + bias)
    .addScaledVector(ladder.out, depth)
    .addScaledVector(ladder.right, hipShift + .089 * approach);
  if (charge) chargeBody(grip, charge, at, rig, yaw);
  if (mount < 1) {
    at.lerp(goal.copy(feet).addScaledVector(up, height), 1 - smoothstep(mount, 0, 1));
  } else if (pull > 0) {
    const y = feet.y + height;
    at.lerp(feet, smoothstep(pull, 0, .37));
    at.y = y;
  }
  const landingStep = landingPose(grip, feet, at, rig, 1 - grab.hold, coil);
  if (grab.hold) catchBody(grip, grab, at, rig);
  if (spin) spinBody(grip, spin, at, rig);
  pelvis.getWorldPosition(hips);
  body.position.add(parent.worldToLocal(at).sub(parent.worldToLocal(hips)));
  body.updateWorldMatrix(true, true);

  for (const limb of reaches) {
    const { hand, side: sign, target, pole } = limb;
    if (landingStep?.weight === 1) {
      landingReach(landingStep, limb, rig);
      if (spin) spinLimb(grip, spin, limb, rig);
      continue;
    }
    const hold = grip.traverse.hold(grip, sign, hand);
    const { row: rise, lift } = hold;
    const scuttle = Math.abs(travel);
    const width = hand ? .365 + (.135 - .080 * scuttle) * lift : .20 + .096 * lift;
    let x = !hand && ladder.rigging ? hold.sole ?? riggingFoot(ladder, hold.across, sign, lift)
      : clamp(hold.across + sign * width, .12 - ladder.halfWidth, ladder.halfWidth - .12);
    let clearance = hand ? (.16 - .068 * scuttle) * lift : .055 + (.32 - .14 * scuttle) * lift;
    if (stroke) {
      const arc = climbArc(hand, rise - q, lift, ladder.count - rise);
      x = lerp(x, hold.across + sign * arc.width, stroke.weight);
      clearance = lerp(clearance, arc.depth, stroke.weight);
    }
    ladder.at(rise * ladder.pitch, target, x).addScaledVector(ladder.out, clearance);
    target.y += (hand ? .106 : .235) * scuttle * lift;
    limb.anchor(rig);
    if (hand) {
      // When the belt sinks below a held bar, let the wrist orbit
      // under the fingers. The elbow stays soft on a loaded high hand.
      const under = 1.12 * smoothstep(target.y - pole.y, .20, .92) * (1 - lift);
      limb.up.copy(out).addScaledVector(up, -under - .75 * lift * (1 - grab.hold));
      limb.forward.copy(right).multiplyScalar(-sign);
    } else {
      target.y += .061 * (ladder.rigging ? 1 : smoothstep(rise, 0, .48));
      if (!ladder.rigging) target.addScaledVector(ladder.out, .17 * (1 - smoothstep(rise, 0, .62)));
      limb.up.copy(up).addScaledVector(out, -.22 * lift);
      limb.forward.copy(out).negate();
    }
    // Keep the bend direction clear of the wrist/ankle line as the
    // knee comes up. Crossing it flips the limb on a tight reversal.
    const base = 1 - weight;
    pole.addScaledVector(right, sign * (hand ? .49 : .68) * base)
      .addScaledVector(out, (hand ? .055 : -.105 + .23 * lift) * base);
    pole.y += (hand ? -.47 : .46) * base;
    if (stroke) climbLimb(grip, stroke, limb, rise - q, lift);
    if (net) riggingLimb(grip, net, limb, rise, hold.across, lift, x);
    if (charge) chargeLimb(grip, charge, limb, rig);
    if (landingStep) landingReach(landingStep, limb, rig);
    if (grab.bearing) catchLimb(grip, grab, limb, rig);
    if (spin) spinLimb(grip, spin, limb, rig);
  }
  // The collars on the top bar are wider than the uprights. Cant the
  // wrists inwards as the gloves close, keeping the knuckles clear and
  // the bearing fingers centred on the same points as the lower rungs.
  if (!ladder.rigging) for (const limb of reaches) {
    if (!limb.hand) continue;
    goal.copy(ladder.anchor).addScaledVector(right, limb.side * .365);
    const seated = 1 - smoothstep(limb.target.distanceTo(goal), .06, .31);
    limb.up.addScaledVector(right, -.312 * limb.side * seated * limb.up.length());
  }
  solveReaches(rig, bridge, refit);
}
