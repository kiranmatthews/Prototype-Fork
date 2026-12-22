import * as THREE from 'three';
import type { Ladder, LadderGrip } from '../ladder';
import type { PlayerAnimationRig } from './bridge';
import { ELASTIC_LENGTH_CONTROLS, characterElasticityAmplitudes } from './elasticity';
import { leapRung, type LadderLeap } from './ladderLeap';
import { poseLimb, reaches } from './ladderReach';
import { pulse } from './ladderTraverse';

const { smoothstep, lerp } = THREE.MathUtils;
const up = new THREE.Vector3(0, 1, 0), at = new THREE.Vector3(), hips = new THREE.Vector3();
const turn = new THREE.Quaternion(), local = new THREE.Quaternion();
const profile = characterElasticityAmplitudes('ladder');
type Lengths = Readonly<Record<string, number>>;

interface Contact {
  origin: THREE.Vector3;
  point: THREE.Vector3;
  bend: THREE.Vector3;
  up: THREE.Vector3;
  forward: THREE.Vector3;
}

export interface LadderPush {
  ladder: Ladder;
  side: number;
  heading: THREE.Quaternion;
  vertical: boolean;
  board: boolean;
  lengths: Lengths;
  contacts: (Contact | null)[];
}

/** The stick can change sides at release, even in mid-stride. Work from
 * the four actual contacts of the last frame, including a moving net. */
export function captureLadderPush(grip: LadderGrip, aim: number, vertical: boolean, body: THREE.Object3D,
    rig: PlayerAnimationRig, lengths: Lengths): LadderPush {
  const side = Math.sign(aim) || grip.leadingSide;
  const contacts = reaches.map(limb => {
    const end = rig.jointsById.get(limb.ids[2])?.node;
    const socket = end?.getObjectByName(limb.socketName);
    if (!end?.parent?.parent || !socket) return null;
    return {
      origin: end.parent.parent.getWorldPosition(new THREE.Vector3()),
      point: socket.getWorldPosition(new THREE.Vector3()),
      bend: end.parent.getWorldPosition(new THREE.Vector3()),
      up: new THREE.Vector3().setFromMatrixColumn(end.matrixWorld, 1).normalize(),
      forward: new THREE.Vector3().setFromMatrixColumn(end.matrixWorld, 2).normalize(),
    };
  });
  const heading = body.getWorldQuaternion(new THREE.Quaternion()).normalize();
  return { ladder: grip.ladder, board: grip.board, side, lengths, contacts, heading, vertical };
}

/** Ease the turn from the drawn heading, before the pelvis is seated.
 * The player frame itself may have turned this tick to face the jump. */
export function carryLadderTurn(launch: LadderPush, age: number, body: THREE.Object3D): void {
  if (!body.parent) return;
  const follow = smoothstep(age, 0, .154);
  body.parent.getWorldQuaternion(local).invert().multiply(launch.heading);
  body.quaternion.slerp(local, 1 - follow);
}

function beats(leap: LadderLeap, age: number, feet: THREE.Vector3) {
  const { ladder, side, across, seconds, mounted } = leap;
  const rung = leapRung(leap, feet);
  const gap = side * ladder.at(rung, at, across).sub(feet).dot(ladder.right);
  const phase = age / seconds;
  const push = pulse(age, 0, .108, .235);
  const flight = pulse(phase, .01, .49, 1.11);
  const sweep = pulse(phase, .21, .64, 1.06);
  const gather = 1 - smoothstep(gap, .58, 1.97);
  const low = 1 - smoothstep(at.y, .8, 1.69);
  const fade = mounted ? 1 : 1 - smoothstep(age, seconds + .04, seconds + .22);
  return { phase, push, flight, sweep, gather, low, fade, rung };
}

/** Separate the force through the driving leg from the reach through the
 * other shoulder. Ease out of the actual loaded lengths. A riding ollie
 * underneath this action has its own stretch, so don't stack both pops. */
export function ladderLaunchLengths(leap: LadderLeap | null, push: LadderPush | null, age: number,
    feet: THREE.Vector3, current: Lengths): Lengths {
  const next = { ...current };
  if (leap) {
    const beat = beats(leap, age, feet);
    for (const [id, part] of ELASTIC_LENGTH_CONTROLS) {
      const front = id.includes('right') === (leap.side > 0);
      const amount = part === 0 ? .80 * beat.push - .41 * beat.sweep - .79 * beat.gather
        : part <= 2 ? front ? .36 * beat.push + 1.62 * beat.sweep + 1.75 * beat.gather
          : .46 * beat.push + 1.71 * beat.flight + .36 * beat.gather
        : front ? .5 * beat.push + (part === 3 ? .9 : -.27) * beat.flight + .43 * beat.gather
          : 1.52 * beat.push + 1.54 * beat.flight - .42 * beat.gather;
      next[id] = lerp(next[id] ?? 1, 1 + profile[part] * amount, .88 * beat.fade);
    }
  }
  if (push) {
    const give = smoothstep(age, 0, .095);
    for (const [id] of ELASTIC_LENGTH_CONTROLS) next[id] = lerp(push.lengths[id] ?? 1, next[id] ?? 1, give);
  }
  return next;
}

const rotation = new THREE.Euler();
/** Lead with the eyes, then the ribs. The belt rolls after the shoulders,
 * passing underneath just as the reaching glove starts to bear weight. */
export function placeLadderLeap(leap: LadderLeap, age: number, feet: THREE.Vector3, body: THREE.Object3D,
    rig: PlayerAnimationRig): void {
  const { ladder, side } = leap;
  const { right, out } = ladder;
  const joints = rig.jointsById, pelvis = joints.get('hips')?.node, parent = body.parent;
  if (!parent || !pelvis) return;
  const { phase, push, flight, sweep, gather, low, fade } = beats(leap, age, feet);
  const bank = side * (.08 + .68 * flight + .14 * push + .14 * gather);
  const twist = side * (.14 + .37 * flight - .10 * gather);
  const spot = side * (1 - .94 * smoothstep(phase, .39, .98));
  const curl = .045 - .14 * push + .29 * sweep + .27 * gather;
  // The board controller banks the parent. Face the climbing frame in
  // world space so that bank can't cancel the lean in just one stance.
  parent.getWorldQuaternion(local).invert();
  body.quaternion.slerp(turn.setFromAxisAngle(up, ladder.yaw + Math.PI).premultiply(local), fade);
  const pose = (id: string, x: number, y: number, z: number) =>
    joints.get(id)?.node.quaternion.slerp(turn.setFromEuler(rotation.set(x, y, z)), fade);
  pose('root', 0, 0, 0);
  pose('hips', -.075 - .065 * gather, -.30 * twist, .29 * side * sweep);
  pose('torsoRoot', .025, -.21 * twist, .35 * bank);
  pose('spine', .59 * curl, -.26 * twist, .48 * bank);
  pose('chest', .41 * curl, -.23 * twist, -.18 * side * sweep);
  pose('neck', -.44 * curl - .08 * push, -.36 * spot, -.51 * bank);
  pose('head', -.65 * curl - .42 * push - .35 * flight + (.21 + .16 * low) * gather, -.65 * spot, -.35 * bank - .07 * side);
  for (const sign of [side, -side]) {
    const lead = sign === side;
    pose(sign > 0 ? 'clavicleRight' : 'clavicleLeft', 0, sign * (lead ? .17 + .20 * gather : .08),
      -sign * (lead ? .45 + .12 * push : -.17 * flight + .18 * gather));
  }
  at.copy(feet).addScaledVector(right, side * (-.095 * push - .044 * flight + .164 * gather))
    .addScaledVector(out, .13 + .098 * flight - .055 * gather);
  at.y += .975 + .021 * push - .035 * sweep - (.093 + .15 * low) * gather;
  pelvis.getWorldPosition(hips);
  body.position.addScaledVector(parent.worldToLocal(at).sub(parent.worldToLocal(hips)), fade);
}

type Reach = typeof reaches[number];
type Beat = ReturnType<typeof beats>;
const base = new THREE.Vector3();

/** Peel the glove out before sweeping across the post. Keep pressure on
 * the far shoe while the near knee is already driving off the tread. */
function peel(limb: Reach, contact: Contact, launch: LadderPush, age: number, footRelease: boolean): void {
  const lead = limb.side === launch.side;
  const start = lead ? 0 : limb.hand ? .023 : .036;
  const end = lead ? .103 : limb.hand ? .14 : footRelease ? .112 : .151;
  const free = smoothstep(age, start, end);
  const { out, right } = launch.ladder;
  const arc = Math.sin(Math.PI * free);
  const travel = at.subVectors(base, contact.origin);
  // Move away from the post before travelling across. The leading
  // hand comes free at once and rides upward with the shoulder.
  limb.target.lerp(contact.point, 1 - free).addScaledVector(out, (limb.hand ? .19 : .14) * arc);
  if (lead) {
    limb.target.y += travel.y * (1 - free) * (limb.hand ? .9 : .48);
    limb.target.addScaledVector(right, .56 * travel.dot(right) * (1 - free));
    if (limb.hand) {
      // Uncurl in place, then swing past the post. A glove on the
      // top bar must first get around the wider cap and its bolt.
      const cap = 1 - smoothstep(Math.abs(contact.point.y - launch.ladder.anchor.y), .11, .43);
      const clear = pulse(age, 0, .026, .086);
      const across = limb.target.dot(right) - contact.point.dot(right);
      const depth = limb.target.dot(out) - contact.point.dot(out);
      // A lower hand reaches chin height during the push. Turn it
      // out beside the face as soon as the knuckles clear the bar.
      const high = smoothstep(contact.point.y - contact.origin.y, .10, .36);
      const sweep = smoothstep(age, .006, launch.vertical ? .074 : .038 + .019 * high);
      limb.target.addScaledVector(right, .153 * arc * limb.side * sweep - across * (1 - sweep))
        .addScaledVector(out, Math.max(0, (.28 + .09 * cap) * clear - depth) * (1 - free));
      limb.target.y += .058 * cap * clear;
    }
  } else {
    const rise = smoothstep(age, .017, .084);
    limb.target.y += travel.y * (1 - free) * (limb.hand ? .62 : .38) * rise;
    if (limb.hand && footRelease) {
      // Once the palm opens, bring the knuckles past the bar before
      // swinging sideways. A short leap may stop level with the post.
      const sweep = smoothstep(age, .05, .10) * (1 - smoothstep(age, .138, .158));
      const gap = limb.target.dot(out) - contact.point.dot(out);
      limb.target.addScaledVector(out, Math.max(0, .32 * sweep - gap));
    }
    if (footRelease && !limb.hand) {
      const tuck = pulse(age, .032, .066, .116);
      limb.target.addScaledVector(right, -limb.side * .18 * tuck);
      limb.target.y += .19 * tuck;
    }
  }
  if (!limb.hand) {
    const clear = pulse(age, lead ? 0 : .018, lead ? .045 : .061, .115);
    const depth = limb.target.dot(out) - contact.point.dot(out);
    limb.target.addScaledVector(out, Math.max(0, .392 * clear - depth) * (1 - free));
    if (!lead) limb.target.y += .035 * pulse(age, 0, .021, .061);
  } else if (!lead) {
    limb.target.addScaledVector(right, -limb.side * .022 * pulse(age, 0, .026, .061));
  }
  // A nearly straight arm has no reliable bend direction. Give the
  // rear elbow a consistent outside route as the shoulder passes it.
  if (limb.hand && !lead) {
    at.copy(base).addScaledVector(right, limb.side * .52).addScaledVector(out, .31);
    at.y -= .36;
    limb.pole.lerp(at, 1 - free);
  } else limb.pole.lerp(travel.add(contact.bend), 1 - free);
  if (launch.vertical && limb.hand && lead) {
    at.copy(base).addScaledVector(right, limb.side * .49).addScaledVector(out, .15);
    at.y -= .23;
    limb.pole.lerp(at, pulse(age, .002, .062, .15));
  }
  if (launch.vertical && !limb.hand && footRelease) {
    // The standing leg straightens as it leaves the rung. Keep its
    // bend ahead of the hip while the heel sweeps underneath.
    at.copy(base).addScaledVector(right, limb.side * .58).addScaledVector(out, -.76);
    limb.pole.lerp(at, pulse(age, .014, .083, .152));
  }
  limb.up.lerp(contact.up, 1 - free);
  limb.forward.lerp(contact.forward, 1 - free);
}

/** The backflip and the returning deck have their own flight. Follow
 * their live joints so the last release frame joins the clip exactly. */
function followJump(limb: Reach, launch: LadderPush, age: number, rig: PlayerAnimationRig): boolean {
  const { hand, side: sign, pole, target } = limb;
  const { right, out } = launch.ladder;
  const leading = sign === launch.side;
  const end = rig.jointsById.get(limb.ids[2])?.node;
  const socket = end?.getObjectByName(limb.socketName);
  if (!end?.parent || !socket) return false;
  socket.getWorldPosition(target);
  end.parent.getWorldPosition(pole);
  limb.up.setFromMatrixColumn(end.matrixWorld, 1).normalize();
  limb.forward.setFromMatrixColumn(end.matrixWorld, 2).normalize();
  const spring = pulse(age, 0, .084, .148);
  if (hand) {
    target.addScaledVector(right, sign * .39 * spring);
    target.y += (leading ? .23 : -.055) * spring;
    if (!launch.board && !leading) pole.addScaledVector(out, -.44 * pulse(age, .052, .096, .14));
  } else {
    target.addScaledVector(right, (leading || !launch.board ? .10 : .36) * sign * spring);
    target.y += (leading ? .27 : launch.board ? -.26 : .05) * spring;
  }
  return true;
}

/** The leading elbow opens late. Its partner swings down and tucks
 * back in just before the first hand meets the post. */
function reachHand(limb: Reach, leap: LadderLeap, beat: Beat): void {
  const { side: sign, target, pole } = limb;
  const { ladder } = leap, { right, out } = ladder;
  const { flight: bend, sweep: reach, gather } = beat;
  const leading = sign === leap.side;
  if (leading) {
    target.copy(pole).addScaledVector(right, sign * (.49 + .43 * reach)).addScaledVector(out, -.23 - .22 * gather);
    target.y += .49 - .15 * reach;
    ladder.at(beat.rung, at, leap.across + sign * .35);
    target.lerp(at, gather).addScaledVector(out, .12 * Math.sin(Math.PI * gather));
    limb.up.copy(out).addScaledVector(right, -sign * 2.3 * bend)
      .addScaledVector(up, -.79 * bend);
  } else {
    const draw = smoothstep(beat.phase, .57, 1.01);
    // Pass the trailing wrist to the ladder side of the stowed deck
    // until the hand has cleared the end of the board.
    const around = leap.mounted ? .24 + .21 * bend : 0;
    target.copy(pole).addScaledVector(right, sign * (.46 + .56 * bend))
      .addScaledVector(out, -.11 + .21 * bend + .25 * draw - around);
    target.y -= .55 + .18 * bend - (leap.mounted ? .96 : .72) * draw;
    limb.up.copy(up).multiplyScalar(1 - .3 * draw).addScaledVector(right, -sign * (.92 * bend + .57 * draw)).addScaledVector(out, draw);
    // Sweep out, then carry the fingertips up with the rising forearm.
    const arc = smoothstep(beat.phase, .455, .92);
    const roll = smoothstep(beat.phase, .63, .94);
    at.copy(out).multiplyScalar(.37).addScaledVector(right, -sign * (.78 + .91 * (1 - roll)));
    limb.up.lerp(at.setY(lerp(.61, -1.23, roll)), arc);
  }
  limb.forward.copy(right).multiplyScalar(-sign);
  pole.addScaledVector(right, sign * (leading ? .26 + .23 * gather : .65 - .16 * gather)).addScaledVector(out, leading ? .06 : leap.mounted ? .11 : .30);
  pole.y -= .49;
}

/** Drive the near knee, leave the rear toe extended, then collect
 * both feet under him as he takes the weight on the first arm. */
function reachFoot(limb: Reach, leap: LadderLeap, beat: Beat): void {
  const { side: sign, target, pole } = limb;
  const { right, out } = leap.ladder;
  const { flight: bend, sweep: reach, gather } = beat;
  const leading = sign === leap.side;
  if (leading) {
    target.copy(pole).addScaledVector(right, sign * (.21 + .31 * reach + .07 * gather))
      .addScaledVector(out, -.10 + .12 * bend + .22 * gather);
    target.y -= .59 - .086 * bend + .061 * gather;
    pole.addScaledVector(right, sign * (.64 + .69 * bend)).addScaledVector(out, -.53 + .23 * bend);
    pole.y += .28;
  } else {
    target.copy(pole).addScaledVector(right, sign * (.25 + .53 * bend + .12 * reach - .08 * gather))
      .addScaledVector(out, .23 * bend + .24 * gather);
    target.y -= 1.03 + .12 * bend - .15 * reach - .34 * gather;
    pole.addScaledVector(right, sign * .19).addScaledVector(out, -.65);
    pole.y += .05;
  }
  limb.up.copy(up).addScaledVector(out, -.14 - .39 * bend).addScaledVector(right, sign * (leading ? .52 : -.37) * bend);
  limb.forward.copy(out).negate().addScaledVector(right, (leading ? .91 : -.24) * sign * bend);
}

/** A flip needs room even when a wall stops the sideways part of the
 * leap. Push off the face first, rolling over the shoulder as the last
 * hand peels away. The feet still follow the controller in open space. */
export function springOut(launch: LadderPush, age: number, feet: THREE.Vector3, body: THREE.Object3D,
    flip: number, rig: PlayerAnimationRig): void {
  if (!body.parent) return;
  const { ladder } = launch;
  ladder.at(feet.y - ladder.anchor.y + ladder.len + 1, at).sub(feet);
  const edge = Math.abs(at.dot(ladder.right)) - ladder.halfWidth;
  const depth = -at.dot(ladder.out);
  const clear = (1 - smoothstep(edge, .17, 1.74)) * smoothstep(depth, -.33, .17);
  const drive = smoothstep(age, 0, .14);
  // The heels come past the ladder first. Leave room for the head on
  // the return half of the roll, narrowing the arc as the knees open.
  const vault = flip ? .66 * pulse(age / flip, .08, .83, 1.3) : 0;
  const rise = launch.vertical ? smoothstep(age, .29, .52) : 0;
  // Steering out of a vertical jump swings the trailing arm behind
  // the shoulder. Arc clear of the post before returning to the lane.
  const turnOut = smoothstep(edge, -.64, .34) * rise;
  const arc = (1.22 - .36 * rise + .47 * turnOut) * (1 - smoothstep(age, .53, .78)) + vault;
  const floor = feet.y - ladder.anchor.y + ladder.len;
  const land = smoothstep(age, .28, .51) * (1 - smoothstep(floor, 0, 2.3));
  const offset = Math.max(0, arc - depth) * drive * clear * (1 - land);
  if (offset > 0) {
    body.getWorldPosition(at).addScaledVector(ladder.out, offset);
    body.position.copy(body.parent.worldToLocal(at));
  }
  if (launch.vertical) jumpReach(launch, age, body, rig);
}

/** Unfold upwards with one knee and the opposite shoulder ahead.
 * At a low lip the glove circles out to the side instead of reaching
 * for empty space above the deck. The falling hand seeks the real hold. */
function jumpReach(launch: LadderPush, age: number, body: THREE.Object3D, rig: PlayerAnimationRig): void {
  const press = pulse(age, .035, .184, .437);
  if (!press) return;
  const { ladder, side } = launch, { out, right } = ladder;
  const top = ladder.anchor.y;
  const drive = pulse(age, .061, .236, .44);
  const joints = rig.jointsById;
  joints.get('spine')?.node.rotateZ(-side * .24 * press);
  joints.get('head')?.node.rotateX(-.33 * press);
  joints.get('neck')?.node.rotateZ(side * .14 * press);
  body.updateWorldMatrix(true, true);
  for (const limb of reaches) {
    const { pole, target, hand } = limb;
    const lead = limb.side === side;
    limb.anchor(rig);
    if (hand) {
      const high = smoothstep(top - pole.y, -.86, .58);
      target.copy(pole).addScaledVector(right, limb.side * (lead ? .51 - .19 * high : .45))
        .addScaledVector(out, lead ? -.48 : .34);
      target.y += lead ? .28 + .51 * high : -.53;
      limb.up.copy(out).addScaledVector(up, lead ? -.33 : 1.21);
      limb.forward.copy(right).multiplyScalar(-limb.side);
      pole.addScaledVector(right, limb.side * .6).addScaledVector(out, .19);
      pole.y -= .47;
    } else {
      target.copy(pole).addScaledVector(right, limb.side * (lead ? .13 : .32))
        .addScaledVector(out, lead ? .36 : -.23);
      target.y -= lead ? 1.11 : .54;
      limb.up.copy(up).addScaledVector(out, lead ? -.74 : -.18);
      limb.forward.copy(out).negate().addScaledVector(right, limb.side * .32);
      pole.addScaledVector(right, limb.side * .48).addScaledVector(out, -.69);
      pole.y += .21;
    }
    poseLimb(limb, rig, hand ? press : drive * .81);
  }
}

/** Solve contacts in world space after the handover has placed the spine. */
export function releaseLadder(leap: LadderLeap | null, launch: LadderPush | null, age: number,
    feet: THREE.Vector3, body: THREE.Object3D, rig: PlayerAnimationRig): void {
  if (!age) return;
  const beat = leap && beats(leap, age, feet);
  const weight = beat?.fade ?? 1 - smoothstep(age, .133, .159);
  if (!weight) return;
  // Resist the first upward impulse while the far shoe still presses
  // the tread, then let the hips catch up as the foot straightens.
  // The slung board already draws the shoulders down over a low
  // hold. Give the belt less extra resistance on a mounted leap.
  if (launch) body.position.y -= (leap?.mounted ? .065 : .089) * pulse(age, 0, .039, .159);
  if (!leap && launch) {
    const throwArm = pulse(age, 0, .077, .158);
    const joint = rig.jointsById;
    joint.get('spine')?.node.rotateZ(.27 * launch.side * throwArm);
    joint.get('neck')?.node.rotateZ(-.18 * launch.side * throwArm);
    joint.get('head')?.node.rotateX((launch.board ? .26 : -.18) * throwArm);
  }
  body.updateWorldMatrix(true, true);
  for (let i = 0; i < reaches.length; ++i) {
    const limb = reaches[i];
    limb.anchor(rig);
    base.copy(limb.pole);
    if (leap && beat) {
      if (limb.hand) reachHand(limb, leap, beat);
      else reachFoot(limb, leap, beat);
    } else if (!launch || !followJump(limb, launch, age, rig)) continue;
    const contact = launch?.contacts[i];
    if (launch && contact) peel(limb, contact, launch, age, !leap && !launch.board);
    poseLimb(limb, rig, weight);
  }
}
