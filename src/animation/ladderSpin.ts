import * as THREE from 'three';
import { LADDER, type LadderGrip } from '../ladder';
import type { PlayerAnimationRig } from './bridge';
import type { reaches } from './ladderReach';
import { pulse } from './ladderTraverse';

const { lerp, smoothstep } = THREE.MathUtils;
const { sin, cos, PI } = Math;
const up = new THREE.Vector3(0, 1, 0);
const right = new THREE.Vector3(), out = new THREE.Vector3();
const origin = new THREE.Vector3(), goal = new THREE.Vector3(), bend = new THREE.Vector3();
const angles = new THREE.Euler(), rotation = new THREE.Quaternion();

// A near constant speed through the strike, with a short ramp at either
// end. A smoothstep across the entire turn rushes past the front pose.
function revolution(t: number) {
  const u = THREE.MathUtils.clamp((t - .117) / .703, 0, 1);
  const ramp = .176;
  const end = Math.min(u, 1 - u);
  const angle = (end < ramp ? .5 * end * end / ramp : end - .5 * ramp) / (1 - ramp);
  return 2 * PI * (u < .5 ? angle : 1 - angle);
}

// An attack pressed during a board catch borrows a few frames from
// the follow-through. Finish the take-up before turning off the wall.
function spinTime({ age, spin, board }: LadderGrip) {
  const stowing = board ? 1 - smoothstep(age - spin * LADDER.spinTime, 0, .18) : 0;
  const takeup = smoothstep(spin, 0, .285);
  const release = .56 * smoothstep(spin, .21, .569) + .44 * smoothstep(spin, .72, .988);
  return spin - stowing * .08 * (takeup - release);
}

export function spinPose(g: LadderGrip) {
  const side = g.spinSide, t = spinTime(g);
  if (!t) return;
  const load = pulse(t, 0, .105, .245);
  const launch = pulse(t, .08, .32, .54);
  const hang = pulse(t, .072, .438, .832);
  const cast = pulse(t, .26, .496, .727);
  const catchUp = pulse(t, .534, .734, .89);
  const brake = pulse(t, .678, .835, .963);
  const rebound = pulse(t, .851, .939, 1);
  const flight = smoothstep(t, .029, .415) - smoothstep(t, .48, .828);
  const weight = smoothstep(t, 0, .221) - smoothstep(t, .727, 1);
  const yaw = side * (.125 * load - revolution(t) - .128 * pulse(t, .693, .816, .962));
  return { t, side, load, launch, hang, cast, catchUp, brake, rebound, flight, weight, yaw };
}

type Spin = NonNullable<ReturnType<typeof spinPose>>;

// Each glove opens as it peels off, closes into a fist, then uncurls
// over the bar. The driving shoe stays behind to finish the push.
export function spinFree(g: LadderGrip, side: number, hand = true) {
  const t = spinTime(g), lead = side === g.spinSide;
  if (hand) return lead ? smoothstep(t, .012, .306) - smoothstep(t, .576, .778)
    : smoothstep(t, .082, .349) - smoothstep(t, .568, .89);
  return lead ? smoothstep(t, .048, .327) - smoothstep(t, .612, .894)
    : smoothstep(t, .053, .36) - smoothstep(t, .546, .842);
}

export function spinStretch(s: Spin, part: number, side: number, beat: number) {
  const { load, launch, hang, cast, catchUp, brake, rebound } = s;
  const lead = side === s.side;
  const arm = part === 1 || part === 2;
  const force = part === 0 ? -1.25 * load + 1.18 * launch + .63 * cast - 1.16 * brake + .58 * rebound
    : arm ? lead ? 1.19 * launch + .68 * cast + 1.53 * catchUp - .48 * brake
      : .46 * load + 1.26 * cast + .57 * brake
    : lead ? -.8 * load - .96 * launch + 1.02 * cast - .74 * brake
      : .64 * launch - .68 * hang - .69 * brake;
  return lerp(beat, force, s.weight);
}

/** A jump away from the frame, driven by the lower body. The eyes
 * pick up the turn before the ribs, pause as the shoulders pass and
 * find the rung again while the belt still has a quarter turn to go. */
export function spinBody(g: LadderGrip, s: Spin, hips: THREE.Vector3, rig: PlayerAnimationRig) {
  const { t, side, load, launch, hang, cast, catchUp, brake, rebound, flight, weight } = s;
  const { ladder } = g;
  const pose = (id: string, x: number, y: number, z: number) =>
    rig.jointsById.get(id)?.node.quaternion.slerp(rotation.setFromEuler(angles.set(x, y, z, 'YXZ')), weight);
  const twist = side * (.228 * load - .253 * launch + .091 * cast - .174 * catchUp + .183 * brake);
  const bank = side * (.182 * load - .157 * launch + .158 * cast - .142 * catchUp + .156 * brake);
  const curl = .086 + .203 * load - .079 * launch + .133 * cast + .157 * brake - .067 * rebound;
  const spot = side * (-.64 * pulse(t, .01, .221, .481) + .305 * pulse(t, .358, .493, .714)
    - .422 * pulse(t, .474, .684, .845) + .12 * brake);
  pose('hips', .047 + .062 * load + .064 * cast - .079 * brake, -.194 * twist, -.346 * bank);
  pose('torsoRoot', .13 * curl, .40 * twist, .47 * bank);
  pose('spine', .51 * curl, .49 * twist, .68 * bank);
  pose('chest', .36 * curl, .42 * twist, .48 * bank);
  pose('neck', -.34 * curl, .34 * spot, -.26 * bank);
  pose('head', -.58 * curl + .19 * load - .086 * launch + .11 * cast - .23 * catchUp + .11 * brake,
    .66 * spot, -.45 * bank);
  const shrug = side * (.124 * launch - .216 * cast + .157 * catchUp);
  const bearing = (sign: number) => {
    const height = (g.traverse.hold(g, sign, true).row - g.stride) * ladder.pitch;
    return smoothstep(height, 1.87, 2.44);
  };
  const left = bearing(-1), right = bearing(1);
  const lift = .16 * load + .52 * brake;
  pose('clavicleLeft', 0, -.13 + .25 * twist, .09 + shrug + left * lift);
  pose('clavicleRight', 0, .13 + .25 * twist, -.09 + shrug - right * lift);

  const depth = flight * (g.board ? .826 : .80);
  const shift = side * (-.035 * load + .088 * launch - .069 * catchUp + .043 * brake);
  const height = .993 + .274 * hang;
  ladder.at(Math.min(g.height, g.lastStep) + height, goal, g.across).addScaledVector(ladder.out, .58);
  hips.lerp(goal, flight).addScaledVector(ladder.out, depth).addScaledVector(ladder.right, shift);
  // Meet the higher glove with the belt, especially when the ladder
  // swings across the reach. The free arm can keep swinging through.
  const pull = (sign: number) => (.28 + .72 * smoothstep(-sign * ladder.line.theta, .063, .302))
    * (.58 * load + (side === sign ? pulse(t, .589, .765, .966) : pulse(t, .678, .853, .985)));
  const l = left * pull(-1), r = right * pull(1);
  const high = Math.max(l, r);
  hips.addScaledVector(ladder.right, .073 * (r - l)).addScaledVector(ladder.out, -.065 * high);
  hips.y += .114 * high - (.136 * load + .104 * brake) * (1 - .63 * g.charge) + .049 * rebound;
}

/** Interpolate the articulation in the rotating frame. Blending two
 * world-space poses would cut across the forearm on the way out and
 * could send the glove through a stile on the way back. */
export function spinLimb(g: LadderGrip, s: Spin, limb: typeof reaches[number], rig: PlayerAnimationRig) {
  const { hand, side, target, pole, up: normal, forward } = limb;
  const root = rig.jointsById.get(limb.ids[0])?.node;
  if (!root) return;
  origin.setFromMatrixPosition(root.matrixWorld);
  // Roll under a high grip as the shoulder sinks. Keep the fingers on
  // the bar while the wrist comes down, including on the bearing arm.
  if (hand) normal.y -= .95 * (s.brake + s.load) * smoothstep(target.y - origin.y, .58, 1);
  const fly = spinFree(g, side, hand);
  if (!fly) return;
  const { t, yaw, launch, cast, catchUp } = s;
  const lead = side === s.side;
  const lane = g.ladder.right, away = g.ladder.out;
  const turn = yaw + (t > .5 ? s.side * 2 * PI : 0);
  // Keep the palms and soles square to the ladder through contact.
  // Only release their twist once the wrist or heel is clear.
  const swivel = turn * lerp(fly, 1, smoothstep(fly, 0, .46));
  right.copy(lane).multiplyScalar(cos(turn)).addScaledVector(away, -sin(turn));
  out.copy(away).multiplyScalar(cos(turn)).addScaledVector(lane, sin(turn));
  const arc = sin(PI * fly);
  if (hand) {
    const open = lead ? .49 + .158 * launch + .204 * cast : .47 + .113 * launch + .296 * cast + .145 * catchUp;
    const height = lead ? .304 * launch - .31 * cast + .147 * catchUp : -.152 * launch + .389 * cast - .188 * catchUp;
    const lag = lead ? -.145 * launch - .142 * cast - .197 * catchUp : -.215 * launch - .163 * cast - .096 * catchUp;
    goal.copy(origin).addScaledVector(right, side * open).addScaledVector(out, lag);
    goal.y += height;
    target.lerp(goal, fly).addScaledVector(away, .093 * arc);
    const clear = smoothstep(target.dot(away) - g.ladder.anchor.dot(away), .215, .55);
    target.addScaledVector(lane, side * (.227 * clear - .057) * arc);
    target.y += (t > .5 ? .076 : .025) * arc;
    bend.copy(origin).addScaledVector(right, side * (.65 - .34 * fly)).addScaledVector(out, .145 + .125 * fly);
    bend.y -= .46;
    const fan = side * (PI * .5 + lag) * fly;
    normal.lerp(away, fly).applyAxisAngle(up, swivel - fan).addScaledVector(up, -height * fly);
    forward.lerp(goal.copy(lane).multiplyScalar(-side), fly).applyAxisAngle(up, swivel - fan);
  } else {
    const tuck = lead ? pulse(t, .055, .237, .489) : pulse(t, .243, .517, .794);
    const kick = lead ? cast : .29 * launch + .38 * catchUp;
    goal.copy(origin).addScaledVector(right, side * (.15 + .62 * kick + .158 * tuck))
      .addScaledVector(out, .063 + .048 * tuck - .196 * kick);
    goal.y -= .899 - .412 * tuck - .473 * kick;
    // A lifted heel may already be level with the crouching belt.
    // Drop it clear of the knee before winding into the kick.
    const fold = pulse(t, 0, .104, .298) * smoothstep(target.y - origin.y, -.52, -.12)
      * smoothstep(target.dot(away) - g.ladder.anchor.dot(away), .16, .289);
    const high = Math.max(0, target.y - goal.y);
    target.lerp(goal, fly).addScaledVector(away, .163 * arc);
    target.y += (.118 * arc + high * fly * (1 - fly)) * (1 - smoothstep(fly, .14, .62));
    target.y -= .28 * fold + .14 * arc * smoothstep(target.y - origin.y, -.77, -.31) * smoothstep(fly, .12, .66);
    bend.copy(origin).addScaledVector(right, side * (.26 + .26 * kick)).addScaledVector(out, -.66);
    bend.y += .14;
    const fan = side * (.154 + .87 * kick) * fly;
    const toe = (.738 + .125 * tuck - .466 * kick) * smoothstep(fly, .23, 1);
    forward.lerp(goal.copy(away).negate(), fly).applyAxisAngle(up, swivel - fan);
    normal.lerp(up, fly).multiplyScalar(cos(toe)).addScaledVector(forward, sin(toe));
  }
  pole.lerp(bend, fly);
}
