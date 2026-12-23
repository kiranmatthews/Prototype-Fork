import * as THREE from 'three';
import type { Ladder, LadderGrip } from '../ladder';
import type { PlayerAnimationRig } from './bridge';
import { poseLimb, reaches } from './ladderReach';
import { riggingFoot } from './ladderRigging';
import { climbPhase, pulse } from './ladderTraverse';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const { sin, cos, PI } = Math;
const up = new THREE.Vector3(0, 1, 0);
const at = new THREE.Vector3(), base = new THREE.Vector3(), joint = new THREE.Vector3();
const deckOffset = new THREE.Vector3();
const bend = new THREE.Vector3(), forward = new THREE.Vector3(), lateral = new THREE.Vector3();
const turn = new THREE.Quaternion(), angles = new THREE.Euler();
type Limb = typeof reaches[number];

// At the lip the inside knee comes through first. Keep the glove above
// the other knee on the bar, except on a side exit where the corner hand
// takes the weight as he swings his legs around the outside of the post.
function palm(grip: LadderGrip, side: number): boolean {
  return side === (grip.exitSide || -grip.leadingSide);
}

export function landingBrace(grip: LadderGrip, side: number, hand: boolean): number {
  if (!grip.pull) return 0;
  if (hand) return palm(grip, side) ? 1.52 * pulse(grip.pull, .04, .318, .525) : 0;
  return side === (grip.exitSide || grip.leadingSide) ? 0 : .88 * pulse(grip.pull, .39, .60, .77);
}

export function landingRelease(grip: LadderGrip, side: number): number {
  if (grip.mount < 1) {
    const high = climbPhase(grip, side, true) === 1;
    const lower = smoothstep(-grip.intent, 0, .9);
    return 1 - smoothstep(grip.mount, high ? .025 * (1 - lower) : .12, high ? .685 + .151 * lower : .87);
  }
  return palm(grip, side) ? smoothstep(grip.pull, .454, .837) : smoothstep(grip.pull, .186, .525);
}

export function floorLead(grip: LadderGrip): number {
  return climbPhase(grip, 1, false) === 1 ? 1 : -1;
}

export function landingBeats(grip: LadderGrip) {
  const { pull: p, mount: m } = grip;
  const down = smoothstep(-grip.intent, 0, .9);
  const lay = 1.22 * pulse(m, 0, .33, .69) - .40 * pulse(m, .54, .79, 1);
  const press = 1.22 * pulse(p, 0, .145, .37);
  const push = 1.12 * pulse(p, .19, .44, .63);
  const land = pulse(p, .56, .704, .846) - .29 * pulse(p, .723, .835, .934) + .30 * pulse(p, .844, .923, 1);
  return { down, lay, press, push, land };
}

// A transition can be interrupted, reversed, or overlaid by an attack.
// The animation clock is distance on the actual ladder, in both directions.
export function landingPose(grip: LadderGrip, feet: THREE.Vector3, belt: THREE.Vector3, rig: PlayerAnimationRig, free: number, coil: number) {
  const { mount: m, pull: p, ladder, landing, exitSide, across } = grip;
  const floor = m < 1;
  if (!floor && (!p || !landing)) return;
  const weight = free * (floor ? 1 - smoothstep(m, .69, 1) : smoothstep(p, 0, .135));
  if (weight <= 0) return;
  const { down, lay, press, land } = landingBeats(grip);
  const lead = floor ? floorLead(grip) : exitSide || grip.leadingSide;
  const pose = (id: string, x: number, y: number, z: number) => {
    turn.setFromEuler(angles.set(x, y, z, 'YXZ'));
    rig.jointsById.get(id)?.node.quaternion.slerp(turn, weight);
  };

  let yaw: number, fold: number, bank: number, twist: number, look: number, pitch: number, shrug: number;
  if (floor) {
    const reach = pulse(m, 0, .51, .96);
    const leave = down * (1 - smoothstep(m, 0, .67));
    const back = down * (1 - smoothstep(m, .36, .826));
    const pivot = grip.planar || grip.board ? 0 : leave;
    yaw = .18 * lead * reach + .72 * pivot;
    fold = .15 + .26 * reach + .16 * lay - .13 * back;
    bank = lead * (.15 * reach - .1 * lay);
    twist = .25 * lead * reach - .36 * pivot;
    look = -.27 * lead * reach - .72 * pivot;
    pitch = lerp(-.54 * reach, .40 * reach + .105 * pulse(m, .43, .71, .98), down);
    shrug = lead * reach;
    ladder.at(0, at, across).addScaledVector(ladder.out, .645);
    at.lerp(feet, 1 - smoothstep(m, .22, .82));
    at.addScaledVector(ladder.right, lead * (.08 * leave - .085 * reach));
    // Sit back over the descending heel as the forehead passes the
    // upper bar. The eye line finds the floor before the hips settle.
    at.addScaledVector(ladder.out, (.14 + .067 * reach) * back);
    at.y += .992 - .164 * lay - .074 * leave;
  } else {
    const vault = pulse(p, .098, .393, .755);
    const pivot = exitSide ? pulse(p, .078, .515, 1.095) : pulse(p, .16, .555, .978);
    const study = down * pulse(p, .52, .744, 1.025);
    const step = smoothstep(p, .303, .856);
    const load = pulse(p, .475, .683, .955);
    const brace = exitSide ? pulse(p, .245, .45, .666) : 0;
    // The face turns ahead of the shoulders. On the way down look back
    // over the free arm before unweighting the shoe nearest the edge.
    yaw = lead * ((exitSide ? 1.13 : .36) * pivot - (exitSide ? .57 : .31) * study);
    fold = .16 + (exitSide ? .83 : 1.06) * vault + .14 * press + .35 * land + .24 * study + .12 * load;
    bank = lead * (.10 * press + .19 * load - .12 * vault - .20 * study);
    twist = lead * ((exitSide ? -.275 : .42) * vault - .255 * load + .41 * study);
    look = lead * ((exitSide ? -.68 : -.46) * pulse(p, 0, .235, .646) + .88 * study);
    pitch = .11 + .28 * vault + (exitSide ? .055 : -.128) * load + down * (.35 * pivot + .31 * study);
    shrug = lead * (exitSide ? .78 : .93) * vault;
    ladder.at(ladder.len, at, across).addScaledVector(ladder.out, .708);
    at.lerp(landing!, step).addScaledVector(ladder.right, lead * (.063 * press + .124 * load));
    at.addScaledVector(ladder.out, exitSide ? -.097 * brace : -.059 * vault - .052 * load);
    const rise = smoothstep(p, .121, .729);
    at.y += lerp(1.055 - 2 * ladder.pitch, .992, rise) - .095 * press - .18 * land - .131 * load - .041 * brace;
    // The first backward step can start well inside the deck. Include
    // the short approach to the selected landing before going over.
    deckOffset.set(0, 0, 0);
    if (grip.entry === 'deck' && grip.age < .45) {
      deckOffset.subVectors(grip.start, landing!).setY(0).multiplyScalar(1 - smoothstep(grip.age, .265, .45));
      at.addScaledVector(deckOffset, smoothstep(p, .775, .993));
    }
  }
  // A fresh charge can pause this step. Keep the support contacts in
  // place and compress over them, even if one foot is already on deck.
  fold += .31 * coil;
  look -= grip.aim * .81 * coil;
  pitch -= .25 * coil;
  at.y -= .194 * coil;
  pose('hips', .25 * fold, -yaw, .28 * bank);
  pose('torsoRoot', .39 * fold, .35 * twist, .48 * bank);
  pose('spine', .25 * fold, .42 * twist, .27 * bank);
  pose('chest', .11 * fold, .23 * twist, .11 * bank);
  pose('neck', -.35 * fold, .30 * look, -.30 * bank);
  pose('head', -.65 * fold + pitch, .70 * look, -.52 * bank);
  for (const sign of [-1, 1])
    pose(sign < 0 ? 'clavicleLeft' : 'clavicleRight', 0, sign * .16, -.1 * sign + .225 * shrug);

  belt.lerp(at, weight);
  forward.copy(ladder.out).multiplyScalar(-cos(yaw)).addScaledVector(ladder.right, sin(yaw));
  lateral.copy(ladder.right).multiplyScalar(cos(yaw)).addScaledVector(ladder.out, sin(yaw));
  return { grip, feet, weight, lead, down, floor, yaw };
}

type Landing = NonNullable<ReturnType<typeof landingPose>>;

function glove(pose: Landing, limb: Limb) {
  const { grip, floor, lead, weight, down } = pose;
  const { pull: p, mount: m, ladder } = grip;
  const { right, out } = ladder;
  const { side, target } = limb;
  const high = side !== lead;
  const support = floor ? high : palm(grip, side);
  const free = landingRelease(grip, side);
  const corner = grip.exitSide && !floor;
  const roll = floor ? 0 : smoothstep(p, .05, .334) * (1 - free);
  const flight = floor ? pulse(m, .05, high ? .31 : .45, high ? .685 : .87) * (high ? 1 - .83 * down : 1)
    : support ? pulse(p, .522, .777, 1) : corner ? pulse(p, .188, .56, .928) : pulse(p, .194, .481, .808);
  const hold = grip.traverse.hold(grip, side, true);
  const x = clamp(hold.across + side * .365, .12 - ladder.halfWidth, ladder.halfWidth - .12);
  ladder.at(hold.row * ladder.pitch, at, x);
  if (corner && support) {
    // The outer post of a steel ladder stands higher than the tied end
    // of a rope. Catch the cap on the way past and press off the corner.
    const reach = smoothstep(p, .084, .296);
    ladder.at(ladder.len, base, ladder.halfWidth * side);
    base.y += ladder.rope ? .073 : .41;
    at.lerp(base, reach);
    at.y += .104 * sin(PI * reach);
  }
  // Rotate around the bar before extending the elbow. The wrist moves
  // from below the rung to above it without dragging the closed fingers.
  const drive = floor ? (high ? .205 : -.13) : corner ? (support ? -.195 : -.88) : (support ? .22 : -.56);
  base.copy(joint).addScaledVector(lateral, side * (.097 + (corner ? .294 : support ? .15 : .245) * flight))
    .addScaledVector(forward, .14 + drive * flight);
  const lift = floor ? (high ? .416 : .32) : corner ? (support ? .315 : .496) : support ? .21 : .304;
  base.y -= .77 - lift * flight;
  at.lerp(base, free).addScaledVector(lateral, side * .104 * sin(PI * free));
  at.y += (floor ? .11 : .047) * sin(PI * free);
  if (floor) {
    // A diagonal approach can put the near glove behind a steel post.
    // Keep it in front of the frame until the wrist turns onto the bar.
    at.addScaledVector(out, (high ? .24 - .096 * down : .102) * sin(PI * free));
    if (high) at.y -= .108 * down * pulse(m, .24, .515, .81);
  } else if (support) {
    // Peel the palm up off the bar before carrying it past the knee.
    const peel = pulse(p, .454, .555, .761);
    at.y += (corner ? .204 : .143) * peel;
    if (corner) at.addScaledVector(out, .12 * peel + (.073 + .256 * down) * pulse(p, .54, .688, .875));
    else if (ladder.rigging) {
      // The net is hung in front of a spar. Lift the supporting palm
      // before reaching past the timber.
      at.y += .173 * pulse(p, .454, .531, .72);
      at.addScaledVector(out, -.07 * pulse(p, .51, .575, .761));
    } else at.addScaledVector(out, -.182 * peel);
  } else if (corner) {
    // Trail the shoulders as a counterweight to the swing around the post.
    const clear = pulse(p, .184, .311, .539);
    at.y += .24 * clear;
    at.addScaledVector(out, .231 * clear);
  } else {
    // Lift inside the wide collar, then fan the opening glove over the cap.
    at.addScaledVector(right, side * (.165 * pulse(p, .342, .454, .686) - .132 * pulse(p, .186, .338, .47)));
    at.addScaledVector(out, .125 * pulse(p, .194, .331, .522) + .097 * down * pulse(p, .606, .714, .866));
    at.y += .295 * pulse(p, .186, .388, .531) + .179 * pulse(p, .331, .453, .772);
  }
  target.lerp(at, weight);
  const unfold = !floor && !corner && !support ? pulse(p, .181, .387, .672) : 0;
  const angle = (corner ? 1.31 : 1.78) * roll + PI / 2 * free + .536 * unfold;
  at.copy(out).multiplyScalar(cos(angle)).addScaledVector(up, sin(angle))
    .addScaledVector(lateral, -side * (.72 * flight * free - .062 * unfold))
    .addScaledVector(forward, -drive * flight * free);
  limb.up.lerp(at, weight);
  limb.forward.lerp(at.copy(right).lerp(lateral, free).multiplyScalar(-side), weight);
  bend.copy(joint).addScaledVector(lateral, side * (.52 - .335 * free))
    .addScaledVector(forward, -.33 - .145 * free);
  bend.y -= .23 - .21 * roll + .24 * free;
  if (floor && !high) {
    bend.y -= .245 * pulse(m, .41, .619, .822);
  }
  if (floor && high) {
    const tuck = down * pulse(m, 0, .34, .83);
    bend.addScaledVector(lateral, -side * .56 * tuck);
    bend.y += .64 * tuck;
  }
  if (corner) {
    // Fan the elbow clear as the shoulders turn past the corner.
    const fan = flight * free;
    bend.addScaledVector(lateral, side * (support ? .18 : -.22) * fan)
      .addScaledVector(forward, -.30 * fan);
    if (support) {
      const load = pulse(p, .27, .41, .587);
      bend.addScaledVector(lateral, side * .31 * load).addScaledVector(out, -.30 * load);
      bend.y -= .235 * load;
    }
  } else if (!floor && support) {
    const load = pulse(p, .21, .38, .56);
    bend.addScaledVector(lateral, side * .19 * load).addScaledVector(out, .49 * load);
    bend.y += .13 * load;
  } else if (unfold) {
    // Lead with the elbow as the wrist turns away from the top bar.
    bend.addScaledVector(right, side * (.538 * pulse(p, .35, .502, .654) - .26 * unfold))
      .addScaledVector(out, -.113 * unfold);
    bend.y += 1.186 * unfold;
  }
}

function shoe(pose: Landing, limb: Limb) {
  const { grip, weight, floor, feet, lead, down, yaw } = pose;
  const { ladder, pull: p, exitSide, mount: m } = grip;
  const { right, out } = ladder;
  const { side, target } = limb;
  const first = side === lead;
  const hold = grip.traverse.hold(grip, side, false);
  const x = ladder.rigging ? hold.sole ?? riggingFoot(ladder, hold.across, side) : hold.across + side * .20;
  ladder.at(hold.row * ladder.pitch, at, x).addScaledVector(out, .055);
  at.y += .061;
  let toe: number, heading: number, swing: number;
  if (floor) {
    const plant = smoothstep(m, .24, .94);
    swing = first ? sin(PI * plant) : 0;
    const step = down * (1 - smoothstep(m, .24, .64));
    base.copy(feet);
    if (first && grip.entry === 'floor') base.lerp(grip.start, 1 - smoothstep(grip.age, .018, .124));
    base.addScaledVector(right, side * (.185 + .104 * step))
      .addScaledVector(out, first ? .05 + .18 * step : -.18);
    if (!first && !ladder.rigging) {
      at.y -= .061;
      at.addScaledVector(out, .17);
    }
    // Start unwinding the descending knee as the heel peels away.
    const rise = smoothstep(m, .144, .774 + .046 * down);
    const y = lerp(base.y, at.y, rise);
    at.lerp(base, 1 - (first ? plant : smoothstep(m, .04, .586)))
      .addScaledVector(out, .165 * swing).addScaledVector(right, side * .117 * swing);
    if (ladder.rigging && !first) {
      // Sweep around the first shroud before planting the low shoe.
      const arc = smoothstep(Math.abs(x - hold.across), .33, .53) * pulse(m, .04, .43, .586);
      at.addScaledVector(right, side * .10 * arc).addScaledVector(out, .05 * arc);
    }
    if (first) {
      at.y = y + .104 * pulse(m, .157, .688, .94);
      at.addScaledVector(out, -.125 * down * pulse(m, .08, .33, .61));
    }
    heading = yaw * (first ? 1 - plant : .65) + side * (.09 + .24 * swing);
    toe = first ? .43 * pulse(m, .144, .45, .698) - .094 * pulse(m, .626, .752, .94) : 0;
  } else {
    const landing = grip.landing!;
    // Transfer the low shoe onto the last foothold. Press off that rope
    // as the inside knee travels up and around the lip, then follow it.
    let roll = 0;
    if (!first) {
      const gather = smoothstep(p, .035, .237);
      const sweep = smoothstep(p, .036, .162) * (1 - smoothstep(p, .196, .313));
      const push = ladder.rigging ? riggingFoot(ladder, grip.across, side) : grip.across + side * .224;
      ladder.at(ladder.len - ladder.pitch, base, push).addScaledVector(out, .055);
      base.y += .061;
      at.lerp(base, gather).addScaledVector(out, .326 * sweep);
      at.y += .079 * pulse(p, .073, .214, .313);
      roll = .39 * pulse(p, .036, .132, .207) - .12 * pulse(p, .171, .23, .313);
    }
    const low = clamp(ladder.count - 1 - hold.row, 0, 1);
    const lift = first ? smoothstep(p, .23 - .132 * low, .51)
      : exitSide ? smoothstep(p, .392, .662) : smoothstep(p, .38, .632);
    const pass = first ? smoothstep(p, exitSide ? .335 : .385, .667) : smoothstep(p, exitSide ? .392 : .523, .896);
    const clear = first ? pulse(p, .28, .508, .656) : pulse(p, .408, .672, .884);
    swing = first ? smoothstep(p, .18 - .082 * low, .385 - .133 * low) * (1 - smoothstep(p, .385, .61))
      : pulse(p, .405, .579, .795);
    base.copy(landing).addScaledVector(right, side * .2)
      .addScaledVector(out, first ? 0 : exitSide ? -.109 : -.20);
    const y = lerp(at.y, landing.y, lift) + (first ? .255 : .226) * clear;
    at.lerp(base, pass).addScaledVector(out, (exitSide ? .53 : .348) * swing)
      .addScaledVector(right, side * (exitSide ? (first ? .165 : -.15) : .049) * swing);
    // Roll off the toe before folding the knee. The sole must be above
    // the lip before the shoe can sweep forward over the last bar.
    toe = (.51 + down * .17) * swing - .12 * clear;
    const pivot = exitSide ? (first ? 1 - smoothstep(p, .238, .435) : 0) : 1;
    at.y = y + .232 * Math.max(0, toe) * pivot;
    if (!first && (!exitSide || ladder.rigging)) {
      // A side exit from a net starts one cell farther away. Draw the
      // heel back past the intervening cord before crossing that cell.
      const heel = pulse(p, .376, .46, .56);
      at.addScaledVector(out, (exitSide ? .194 : .162) * heel);
      if (!exitSide) at.y += .07 * heel;
    }
    toe += roll;
    heading = exitSide * ((first ? .73 : .28) * lift + .41 * swing) + side * .20 * swing;
    if (deckOffset.lengthSq() > .0001) {
      // Back up to the edge one foot at a time. The far shoe holds its
      // original spot until the near one has taken a short step back.
      const step = first ? smoothstep(p, .818, .988) : smoothstep(p, .558, .89);
      const size = smoothstep(deckOffset.length(), .02, .4);
      at.addScaledVector(deckOffset, step);
      if (first) {
        const roll = size * sin(PI * step);
        at.y += .152 * roll;
        toe += .26 * roll;
      } else at.addScaledVector(out, size * step * (exitSide ? .109 : .20));
    }
  }
  target.lerp(at, weight);
  at.copy(out).multiplyScalar(-cos(heading)).addScaledVector(right, sin(heading));
  limb.forward.lerp(at, weight);
  limb.up.lerp(base.copy(up).addScaledVector(at, toe), weight);
  bend.copy(joint).addScaledVector(lateral, side * (.198 + (first ? .257 : grip.exitSide ? .105 : -.18) * swing))
    .addScaledVector(forward, .57);
  bend.y += .28 + .22 * swing;
  if (!first && !floor && !grip.exitSide) {
    // Route the trailing knee around the planted palm. Leave space
    // between the pole and hip–ankle axis through the deepest tuck.
    const tuck = swing * smoothstep(p, .352, .605);
    const fan = pulse(p, .33, .428, .622);
    bend.addScaledVector(right, side * (.58 * tuck + .60 * fan)).addScaledVector(out, .18 * fan);
    bend.y -= .35 * tuck + .23 * fan;
  }
}

/** Targets are in the moving rung frame until the instant a toe pushes
 * away, and in the stationary deck frame once the sole hits the deck. */
export function landingReach(pose: Landing, limb: Limb, rig: PlayerAnimationRig): void {
  const root = (limb.hand ? 'shoulder' : 'hip') + (limb.side < 0 ? 'Left' : 'Right');
  const node = rig.jointsById.get(root)?.node;
  if (!node) return;
  joint.setFromMatrixPosition(node.matrixWorld);
  if (limb.hand) glove(pose, limb);
  else shoe(pose, limb);
  limb.pole.lerp(bend, pose.weight);
}

/** Carry the incoming swing around the skater's shoulders. The high
 * glove passes beside the temple and the lower one clears the ribs. */
export function mountReach(grip: LadderGrip, rig: PlayerAnimationRig, hands: MountHands, t: number): void {
  const { ladder } = grip;
  const { right, out } = ladder;
  for (const limb of reaches) {
    if (!limb.hand) continue;
    const { target, side, pole } = limb;
    const wrist = rig.jointsById.get(limb.ids[2])?.node;
    const elbow = rig.jointsById.get(limb.ids[1])?.node;
    const opposite = rig.jointsById.get(side < 0 ? 'shoulderRight' : 'shoulderLeft')?.node;
    if (!wrist || !elbow || !opposite) continue;
    wrist.updateWorldMatrix(true, false);
    at.copy(pole);
    limb.anchor(rig);
    joint.copy(pole);
    const start = (hands.starts ??= [mountHand(), mountHand()])[side < 0 ? 0 : 1];
    if (!t) {
      wrist.getObjectByName(limb.socketName)?.getWorldPosition(start.palm);
      start.palm.sub(joint);
      wrist.getWorldQuaternion(start.turn).normalize();
      start.last.copy(start.turn);
      wrist.getWorldPosition(start.axis).sub(joint).normalize();
      elbow.getWorldPosition(start.elbow).sub(joint);
      start.elbow.addScaledVector(start.axis, -start.axis.dot(start.elbow)).normalize();
      continue;
    }
    const high = climbPhase(grip, side, true) === 1;
    const move = smoothstep(t, 0, 1);
    // Retain the same arc if the turning palm passes half a turn away
    // from the running pose. Account for the fingers beyond the wrist.
    limb.up.normalize();
    lateral.crossVectors(limb.up, limb.forward).normalize();
    forward.crossVectors(lateral, limb.up);
    turn.setFromRotationMatrix(wristFrame.makeBasis(lateral, limb.up, forward));
    if (turn.dot(start.last) < 0) turn.set(-turn.x, -turn.y, -turn.z, -turn.w);
    start.last.copy(turn);
    turn.multiply(handRotation.copy(start.turn).invert());
    bend.set(turn.x, turn.y, turn.z);
    const angle = 2 * Math.atan2(bend.length(), turn.w);
    turn.setFromAxisAngle(bend.normalize(), move * angle).multiply(start.turn);
    limb.up.set(0, 1, 0).applyQuaternion(turn);
    limb.forward.set(0, 0, 1).applyQuaternion(turn);
    if (!limb.measure(rig)) continue;
    const offset = forward.subVectors(limb.goal, target);
    // The outside shoulder comes through first on a fast turn. The
    // glove travels with it, opening towards a point clear of the post.
    lateral.subVectors(joint, opposite.getWorldPosition(base)).setY(0).normalize();
    base.copy(joint).addScaledVector(lateral, .34).addScaledVector(right, side * (high ? .5 : .17));
    if (!high) base.addScaledVector(bend.crossVectors(up, lateral), side * .07);
    base.y += high ? .23 : -.24;
    const depth = bend.subVectors(base, ladder.anchor).dot(out);
    base.addScaledVector(out, Math.max(0, (high ? .48 : .38) - depth)).addScaledVector(offset, high ? -.35 : .12);
    const fan = high ? .45 * smoothstep(t, 0, .36) * (1 - smoothstep(t, .674, .991))
      : smoothstep(t, 0, .58) * (1 - smoothstep(t, .35, 1));
    const take = move + (high ? .48 : -.12) * move * (1 - move);
    target.lerp(bend.addVectors(start.palm, joint), 1 - take).lerp(base, fan);
    if (high) {
      // Keep the heel of the hand on the near side of the post
      // until the fingers are inside it.
      target.addScaledVector(out, .101 * pulse(t, .58, .794, .977));
      target.y -= .062 * pulse(t, .57, .745, .98);
      const head = rig.jointsById.get('head')?.node.getObjectByName('socket-head-visual-center');
      if (head) {
        const gap = bend.copy(target).addScaledVector(offset, .45).distanceTo(head.getWorldPosition(base));
        target.addScaledVector(right, side * Math.max(0, .637 - gap) * 1.11 * smoothstep(t, 0, .32) * (1 - smoothstep(t, .68, 1)));
      }
    }
    const gather = pulse(t, .63, .834, .98);
    target.addScaledVector(right, -side * .023 * gather);
    limb.goal.addVectors(target, offset);
    const aim = bend.subVectors(limb.goal, joint).normalize();

    // Follow the changing reach with the bend of the elbow. Crossing
    // the shoulder-wrist line with a fixed pole reverses the forearm.
    const carried = start.elbow.applyQuaternion(turn.setFromUnitVectors(start.axis, aim));
    start.axis.copy(aim);
    pole.copy(joint).addScaledVector(out, .83);
    pole.y += .15;
    if (!high) pole.addScaledVector(lateral, .19);
    pole.lerp(at, high ? smoothstep(t, .38, .916) : smoothstep(t, .69, 1)).sub(joint);
    pole.addScaledVector(aim, -aim.dot(pole)).normalize();
    const twist = Math.atan2(aim.dot(lateral.crossVectors(carried, pole)), carried.dot(pole));
    const rate = .6 + 3 * smoothstep(t, .76, 1);
    carried.applyAxisAngle(aim, clamp(twist * lerp(high ? .46 : .28, 1, smoothstep(t, .2, .95)), -rate, rate));
    pole.copy(joint).add(carried);
    limb.solve(rig);
  }
}

const handRotation = new THREE.Quaternion();
const wristFrame = new THREE.Matrix4();
const mountHand = () => ({
  palm: new THREE.Vector3(), elbow: new THREE.Vector3(), axis: new THREE.Vector3(),
  turn: new THREE.Quaternion(), last: new THREE.Quaternion(),
});
export interface MountHands { starts?: ReturnType<typeof mountHand>[] }

/** Follow the foot which took the last rung. When Down becomes a run
 * back toward the camera, swivel over the ball of that foot and pass
 * the other shoe around it. The first running stride lands heel first. */
export function stepAwayPivot(rig: PlayerAnimationRig, plants: THREE.Vector3[], floor: number,
    t: number, weight: number, lead: number, angled: boolean, ladder: Ladder): void {
  const [heel, toe] = plants;
  // Steering pulls the hip away sooner. Roll over the same toe
  // into the shorter first step, following the chosen direction.
  const quick = angled || lead < 0;
  const push = angled ? t + .115 * smoothstep(t, 0, .27) : t;
  let stride = 0;
  for (const limb of reaches) {
    if (limb.hand) continue;
    const ankle = rig.jointsById.get(limb.ids[2])?.node;
    const knee = rig.jointsById.get(limb.ids[1])?.node;
    const sole = ankle?.getObjectByName(limb.socketName);
    if (!ankle || !knee || !sole) continue;
    const { target, side } = limb;
    sole.getWorldPosition(target);
    knee.getWorldPosition(limb.pole);
    limb.forward.set(0, 0, 1).transformDirection(ankle.matrixWorld);
    limb.up.set(0, 1, 0).transformDirection(ankle.matrixWorld);
    // A high trailing heel can flick back into the lowest bar during
    // the first running stride. Fold it under the knee until it passes.
    const rise = target.y - floor;
    if (t > .7 && rise > .18 && limb.forward.y < -.34) {
      const depth = at.subVectors(target, ladder.anchor).dot(ladder.out);
      const pull = (.17 - depth) * smoothstep(rise, .18, .33) * smoothstep(-limb.forward.y, .34, .70);
      if (pull > 0) {
        target.addScaledVector(ladder.out, pull);
        target.y -= .18 * pull * smoothstep(rise, .27, .38);
        limb.pole.addScaledVector(ladder.out, .34 * pull);
        poseLimb(limb, rig, weight * smoothstep(t, .70, .85) * (1 - smoothstep(t, 1.16, 1.35)));
        continue;
      }
    }
    if (t >= 1) continue;
    forward.copy(limb.forward).setY(0).normalize();

    // A higher incoming stride already clears the floor. Let it take
    // over earlier instead of dragging the heel back down to the tile.
    if (side < 0) stride = angled
      ? smoothstep(Math.abs(limb.forward.y), .29, .53) : smoothstep(target.y - floor, .088, .125);
    let lift = .143 * pulse(t, 0, .30, .71);
    if (side === lead) {
      const off = quick ? smoothstep(push, .30, .63) : smoothstep(t, .385 - .02 * stride, .75 - .07 * stride);
      const press = weight * (1 - off);
      const roll = .32 * pulse(push, .095, .45, .79);
      if (!t) toe.copy(target).addScaledVector(forward, .20);
      base.copy(toe).addScaledVector(forward, -.20 * cos(roll));
      base.y = floor + .236 * sin(roll);
      target.lerp(base, press);
      limb.up.lerp(bend.copy(up).multiplyScalar(cos(roll)).addScaledVector(forward, sin(roll)), press);
      target.y += weight * .078 * (quick ? pulse(push, .29, .52, .71) : pulse(t, .395, .64, .86));
      lift = 0;
    }
    if (side < 0) {
      const tip = .52 * pulse(t, .345, .72, 1);
      const peel = angled ? smoothstep(t, .73, .905) : smoothstep(t, .815, 1);
      const land = (smoothstep(t, .415, .675) - peel) * (1 - stride) * weight;
      limb.up.lerp(bend.copy(up).multiplyScalar(cos(tip)).addScaledVector(forward, -sin(tip)), land);
      const reach = .205 * cos(tip);
      if (t < (angled ? .75 : .71)) heel.copy(target).addScaledVector(forward, -reach);
      target.lerp(base.copy(heel).addScaledVector(forward, reach), land);
      if (angled) {
        // Turn over a lifting heel or follow the running shoe when
        // its toe is already tipped steeply down into the stride.
        const height = lerp(.28 * Math.abs(limb.forward.y), .274 * sin(tip), land);
        lift = Math.max(lift, height + .022 * pulse(t, .46, .63, .75));
      } else lift += .26 * sin(tip);
    } else if (quick) {
      lift += (angled ? .28 * smoothstep(push, .30, .63) : .26) * Math.abs(limb.forward.y);
    }
    target.y += weight * Math.max(0, floor + lift - target.y);
    lateral.crossVectors(up, forward);
    const spread = (quick ? .027 : .09 - .04 * stride) * pulse(push, .40, .55, .68);
    target.addScaledVector(lateral, -side * spread * weight ** 3);
    if (t) poseLimb(limb, rig, 1 - smoothstep(t, .89, angled ? .95 : 1));
  }
}
