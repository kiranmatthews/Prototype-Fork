import * as THREE from 'three';
import type { Ladder, LadderGrip } from '../ladder';
import { TUNING } from '../tuning';
import type { PlayerAnimationRig } from './bridge';
import { catchPose, hookRung } from './ladderCatch';
import { poseLimb, reaches } from './ladderReach';
import { pulse } from './ladderTraverse';

const { smoothstep, clamp } = THREE.MathUtils;
const at = new THREE.Vector3();

/** A sideways leap to another climbing face opens toward a rung. The
 * estimate chooses a gesture only. Steering can still take him past it. */
export interface LadderLeap {
  ladder: Ladder;
  side: number;
  across: number;
  height: number;
  seconds: number;
  mounted: boolean;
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
    best = { ladder, side, across, height: row * ladder.pitch, seconds, mounted: !!boardSpeed };
  }
  return best;
}

/** Allow time to descend to a lower ladder. Stop reaching as soon as he
 * passes the last bar, falls short or leaves the climbing face. */
export function inBoardLeap(leap: LadderLeap, age: number, feet: THREE.Vector3): boolean {
  const { ladder, side, height, across, seconds } = leap;
  if (age > seconds + .22) return false;
  ladder.at(height, at, across).sub(feet);
  const gap = side * at.dot(ladder.right);
  const depth = -at.dot(ladder.out);
  return gap > -1.06 && depth > 0 && depth < 1.25 && (age < seconds || gap < 1.06);
}

// A shallow stick can bring a higher hold within reach long before the
// predicted touchdown. Keep a close prediction on its original bar.
export function leapRung({ ladder, height }: LadderLeap, feet: THREE.Vector3): number {
  const extra = ladder.len + feet.y - ladder.anchor.y + 1.77 - height;
  return Math.min(ladder.len, height + extra * smoothstep(extra, .26, .81));
}

/** Uncurl on release and start closing as the reaching glove clears
 * the near post. Judge this by actual travel in case he steers away. */
export function leapHandOpen(leap: LadderLeap, age: number, feet: THREE.Vector3, side: number): number {
  if (side !== leap.side) return .88 * smoothstep(age, .028, .155);
  const { ladder, across } = leap;
  ladder.at(leapRung(leap, feet), at, across).sub(feet);
  const gap = Math.max(side * at.dot(ladder.right), -at.dot(ladder.out) - .24, .74 - at.y, at.y - 2.15);
  return smoothstep(age, 0, .092) * smoothstep(gap, .54, 1.10);
}

/** Refit the live rung targets after blending the pelvis and shoulders.
 * Hang from the first glove as the second clears the post and closes. */
export function plantLeapGrip(grip: LadderGrip, rig: PlayerAnimationRig): void {
  const { right, out } = grip.ladder;
  const { loose } = catchPose(grip);
  for (const limb of reaches) {
    if (!limb.hand) continue;
    const { side, pole, target } = limb;
    const lead = side === grip.catchSide;
    limb.anchor(rig);
    if (lead) {
      // At the lip the first rung can be well below the incoming
      // shoulder. Roll the wrist over it as the torso swings down.
      const low = smoothstep(pole.y - target.y, .12, .33);
      limb.up.y += .46 * low * pulse(grip.age, 0, .077, .15);
    } else if (loose > 0) {
      // The second glove is already rising at the end of a leap.
      // Bring it above the hold, then in across the front of the post.
      const sweep = Math.sin(Math.PI * loose);
      target.copy(pole).addScaledVector(right, side * .46).addScaledVector(out, grip.board ? -.10 : .14);
      target.y += grip.board ? .41 : .17;
      target.lerp(hookRung(grip, false, at), 1 - loose).addScaledVector(out, .09 * sweep)
        .addScaledVector(right, -side * .14 * sweep);
      target.y += .14 * sweep;
    }
    pole.addScaledVector(right, side * .49).addScaledVector(out, lead ? .055 : grip.board ? .11 : .29);
    pole.y -= .47;
    poseLimb(limb, rig, 1);
  }
}
