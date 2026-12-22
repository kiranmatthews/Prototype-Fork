import * as THREE from 'three';
import { LadderGrip, type Ladder, type LadderApproach } from '../ladder';
import { CONST, TUNING } from '../tuning';
import type { PlayerAnimationBridge, PlayerAnimationRig } from './bridge';
import { fanTrailingHand, hookRung } from './ladderCatch';
import { poseLimb, reaches } from './ladderReach';

const { clamp, smoothstep } = THREE.MathUtils;
const at = new THREE.Vector3(), delta = new THREE.Vector3();
const up = new THREE.Vector3(0, 1, 0);
const axis = new THREE.Quaternion(), face = new THREE.Quaternion(), euler = new THREE.Euler();

export interface LadderSpot {
  grip: LadderGrip;
  open: number;
  height: number;
  arms?: ReturnType<typeof flightArms>;
  trailingWrist?: THREE.Quaternion;
  withdrawing?: boolean;
}

export function withdrawReach(was: LadderSpot | null): LadderSpot | null {
  const step = was?.grip.board && was.grip.planar ? .081 : .14;
  return was && was.open > step ? { ...was, open: was.open - step, withdrawing: true } : null;
}

/** Carry the airborne heel of the last running stride onto the floor.
 * Turning the legs together with the torso would drive the toe into the
 * ground mid-step, then skate it sideways to the first foothold. */
export function mountSoles(g: LadderGrip, rig: PlayerAnimationRig, from: THREE.Vector3[], t: number, planar: boolean): void {
  clearBrow(g.ladder, rig, 1 - smoothstep(t, .69, 1));
  for (const limb of reaches) {
    if (limb.hand) {
      if (!planar && t < 1) passUpright(limb, g.ladder, rig, 1 - smoothstep(t, .54, 1));
      continue;
    }
    const ankle = rig.jointsById.get(limb.ids[2])?.node;
    const knee = rig.jointsById.get(limb.ids[1])?.node;
    if (!ankle || !knee) continue;
    const start = from[limb.side < 0 ? 0 : 1];
    if (t === 0) {
      ankle.getObjectByName(limb.socketName)?.getWorldPosition(start);
    }
    knee.getWorldPosition(limb.pole);
    ankle.updateWorldMatrix(true, false);
    limb.up.set(0, 1, 0).transformDirection(ankle.matrixWorld);
    limb.forward.set(0, 0, 1).transformDirection(ankle.matrixWorld);
    const { target } = limb;
    const high = smoothstep(start.y - g.start.y, .16, .48);
    const phase = t + .073 * (1 - t) * high;
    const roll = smoothstep(phase, 0, 1) + (.21 + .96 * high) * phase * (1 - phase) ** 2;
    if (high && g.traverse.hold(g, limb.side, false).row === 0) {
      g.ladder.at(0, at, g.across + limb.side * .2).addScaledVector(g.ladder.out, .225);
      target.lerp(at, high * (1 - smoothstep(t, .48, .89)));
    }
    // Anticipate the sideways part of the turn instead of travelling
    // twice with the moving controller just before the knee lifts.
    const shift = g.ladder.at(0, at, g.across).sub(g.start).dot(g.ladder.right);
    target.addScaledVector(g.ladder.right, .68 * shift * (1 - high) * (1 - smoothstep(t, .18, .81)));
    const raised = target.y;
    target.lerpVectors(start, target, roll);
    const reach = phase + (1 - phase) * smoothstep(phase, 0, .73);
    target.y = THREE.MathUtils.lerp(start.y, raised, reach);
    const edge = .26 * Math.abs(limb.forward.y) + .235 * Math.max(0, -limb.up.y);
    const floor = g.start.y + edge + .006;
    const wave = t * (1 - t);
    if (!planar) limb.pole.addScaledVector(g.ladder.out, -1.35 * wave);
    target.y = Math.max(floor, target.y) + .18 * high * wave;
    poseLimb(limb, rig, 1 - smoothstep(t, .88, 1));
  }
}

/** A short look ahead only selects the gesture. Use the controller's
 * actual reach envelope; a last second turn can still miss the bar. */
export function spotLadder(ladders: readonly Ladder[], skip: Ladder | null, feet: THREE.Vector3,
    flight: LadderApproach, rig: PlayerAnimationRig, was: LadderSpot | null,
    regrabAfter = Infinity): LadderSpot | null {
  const { board, vx, vz } = flight;
  const ahead = !board && flight.planar ? .259 : .206;
  const window = board && flight.requested ? .284 : ahead;
  let best = window, goal: LadderGrip | null = null;
  for (const ladder of ladders) {
    // A straight hop can climb several rungs. Anticipate the first
    // reachable hold after the re-grab delay, only on the way down.
    const returning = ladder === skip;
    if (returning && (!flight.requested || board || regrabAfter >= best)) continue;
    let cooldown = regrabAfter;
    const reach = 1.75 + Math.hypot(vx, vz) * best;
    ladder.feet(ladder.len + feet.y - ladder.anchor.y, at).sub(feet);
    if (Math.abs(at.dot(ladder.out)) > reach || Math.abs(at.dot(ladder.right)) > ladder.halfWidth + reach) continue;
    const dt = CONST.fixedStep;
    const projected = { ...flight };
    at.copy(feet);
    for (let time = dt; time < best; time += dt) {
      const vy = projected.vy;
      const gravity = board ? vy >= 0 ? TUNING.boardRiseGravity : TUNING.boardFallGravity
        : vy >= 0 ? TUNING.riseGravity : TUNING.fallGravity;
      projected.vy -= gravity * dt;
      at.x += vx * dt;
      at.z += vz * dt;
      at.y += projected.vy * dt;
      // The catch test precedes both the timer and the physics update.
      // Count down in the same steps or a fast fall can pick the next row.
      if (returning) {
        cooldown -= dt;
        if (cooldown > 0 || projected.vy >= 0) continue;
      }
      const next = LadderGrip.catch(ladder, at, false, false, null, projected);
      if (next) {
        best = time;
        goal = next;
        break;
      }
    }
  }
  if (!goal) return withdrawReach(was);
  // In a sideways riding stance the front shoulder is already most
  // of an arm closer. Let that glove hook while the other balances.
  const carry = was?.grip.ladder === goal.ladder;
  if (carry && (board || Math.abs(goal.catchEdge) < .36)) goal.catchSide = was.grip.catchSide;
  else if (board && !flight.planar) {
    const left = rig.jointsById.get('shoulderLeft')?.node, right = rig.jointsById.get('shoulderRight')?.node;
    if (left && right) {
      delta.setFromMatrixPosition(right.matrixWorld).sub(at.setFromMatrixPosition(left.matrixWorld));
      if (Math.abs(delta.dot(goal.ladder.out)) > .18) goal.catchSide = delta.dot(goal.ladder.out) > 0 ? -1 : 1;
    }
  }
  const unfold = flight.planar ? window : ahead;
  const open = smoothstep(unfold - best, 0, unfold - .014);
  const y = hookRung(goal, true, at).y;
  const last = carry ? was.open : 0;
  return { grip: goal, arms: carry ? was.arms : undefined,
    trailingWrist: carry && board && !was.withdrawing ? was.trailingWrist : undefined,
    open: clamp(open, last - .14, last + (board ? .155 : .126)),
    height: carry ? clamp(y, was.height - .16, was.height + .16) : y };
}

/** In switch the ladder may be at his back. Pivot into the reach on
 * bent legs, carrying each ankle over the same truck as before. */
function windFromBoard(g: LadderGrip, rig: PlayerAnimationRig, open: number): number {
  const belt = rig.jointsById.get('hips')?.node;
  if (!belt?.parent || !open) return 0;
  const { ladder } = g;
  const back = delta.setFromMatrixColumn(belt.matrixWorld, 2).normalize().dot(ladder.out);
  const turn = smoothstep(back, -.42, .38) * open;
  if (!turn) return 0;
  const sign = Math.sign(g.approach) || g.catchSide;
  for (const limb of reaches) if (!limb.hand) {
    const joint = rig.jointsById.get(limb.ids[2])?.node;
    const foot = joint?.getObjectByName(limb.socketName);
    const knee = rig.jointsById.get(limb.ids[1])?.node;
    if (!joint || !foot || !knee) return 0;
    foot.getWorldPosition(limb.target);
    limb.up.setFromMatrixColumn(joint.matrixWorld, 1).normalize();
    limb.forward.setFromMatrixColumn(joint.matrixWorld, 2).normalize();
    knee.getWorldPosition(limb.pole);
    if (limb.side === sign) limb.pole.addScaledVector(ladder.out, .53 * turn);
  }
  belt.getWorldPosition(at);
  const depth = delta.subVectors(at, ladder.anchor).dot(ladder.out);
  at.addScaledVector(ladder.out, Math.max(0, .59 - depth) * turn + .27 * turn * (1 - turn));
  at.y -= .125 * turn;
  belt.position.copy(belt.parent.worldToLocal(at));
  belt.parent.getWorldQuaternion(axis).invert();
  face.setFromEuler(euler.set(.075, ladder.yaw + sign * 1.63, -.04 * sign, 'YXZ'));
  belt.quaternion.slerp(axis.multiply(face), turn);
  belt.updateWorldMatrix(false, true);
  for (const limb of reaches) if (!limb.hand) poseLimb(limb, rig, 1);
  return turn;
}

// A glove coming from the side has to clear the outside of the
// upright before it can curl over the rung. Measure from the solved
// palm: the arms may already be at full extension in switching stance.
function passUpright(limb: typeof reaches[number], ladder: Ladder, rig: PlayerAnimationRig, passing = 0, leaving = false) {
  if (ladder.rigging && !passing) return;
  const wrist = rig.jointsById.get(limb.ids[2])?.node;
  const socket = wrist?.getObjectByName(limb.socketName);
  const elbow = rig.jointsById.get(limb.ids[1])?.node;
  if (!socket || !wrist || !elbow) return;
  socket.getWorldPosition(at);
  ladder.at(at.y - ladder.anchor.y + ladder.len, delta);
  delta.subVectors(at, delta);
  const edge = Math.abs(delta.dot(ladder.right)) - ladder.halfWidth;
  const d = delta.dot(ladder.out);
  const lift = passing ? (.356 - d) * passing :
    Math.max(.058 - d, (.34 - d) * smoothstep(edge, -.37, -.086)) * (1 - smoothstep(edge, .21, .89));
  if (lift <= .001) return;
  limb.target.copy(at).addScaledVector(ladder.out, lift);
  limb.up.setFromMatrixColumn(wrist.matrixWorld, 1);
  limb.forward.setFromMatrixColumn(wrist.matrixWorld, 2);
  elbow.getWorldPosition(limb.pole).addScaledVector(ladder.out, lift * .85);
  poseLimb(limb, rig, leaving ? smoothstep(lift, 0, .142) : 1);
}

function shiftOut(rig: PlayerAnimationRig, out: THREE.Vector3, distance: number): void {
  const { root } = rig;
  if (!root.parent || !distance) return;
  root.getWorldPosition(at).addScaledVector(out, distance);
  root.position.copy(root.parent.worldToLocal(at));
  root.updateWorldMatrix(false, true);
}

// A forward sprint can arrive with the forehead half a metre ahead
// of the hips. Brake according to the lean in the actual clip.
function clearBrow(ladder: Ladder, rig: PlayerAnimationRig, weight: number) {
  const head = rig.jointsById.get('head')?.node.getObjectByName('socket-head-visual-center');
  if (!head) return;
  const depth = head.getWorldPosition(at).sub(ladder.anchor).dot(ladder.out);
  if (depth < .58) shiftOut(rig, ladder.out, (.58 - depth) * weight);
}

/** A side-on running line passes closer to the ladder than a swinging
 * glove. Give it room before the first stride reaches the post. This
 * only seats the picture, leaving the actual grab window unchanged. */
export function approachLane(ladders: readonly Ladder[], feet: THREE.Vector3,
    rig: PlayerAnimationRig, weight: number, board: boolean, planar: boolean, jump: number,
    yaw: number, legacy: boolean): void {
  if (planar && !weight) return;
  let close: Ladder | undefined, room = 0, outside = 0;
  for (const ladder of ladders) {
    const y = feet.y - ladder.anchor.y;
    if (legacy && ladder.rigging) continue;
    if (y >= 0 || y < -ladder.len - 3.6) continue;
    ladder.at(ladder.len + y + 1.3, at);
    delta.subVectors(feet, at);
    const d = delta.dot(ladder.out);
    const edge = Math.abs(delta.dot(ladder.right)) - ladder.halfWidth;
    if (d < .06 || d > 1.72 || edge > 2.35) continue;
    const depth = planar ? 1 - smoothstep(d, .57, 1.14) : 1 - smoothstep(d, 1.21, 1.72);
    // A fast drop from above crosses the top half metre in one tick.
    // Ease toward the outer lane over the height of the whole rider.
    const top = planar && !board && jump < 0 ? 2.35 : .58;
    const blend = (1 - smoothstep(edge, .68, 2.35)) * depth * smoothstep(d, .06, .38)
      * smoothstep(-y, 0, top) * smoothstep(ladder.len + y, -3.6, -2.25);
    if (blend > room) { close = ladder; room = blend; outside = edge; }
  }
  if (!close) return;
  // Ease back onto the same running line before touchdown. A jump
  // from the face is still banking forward when he opens the knees.
  const floor = feet.y - close.anchor.y + close.len;
  const lane = !planar ? 0 : jump < 0 ? 1 : smoothstep(jump, .28, .51) * (1 - smoothstep(floor, 0, 2.3));
  if (planar) room *= weight;
  const entry = room;
  if (legacy && board) room *= 1 - smoothstep(floor, .10, 3.24);
  if (!room) return;
  // Carry both trucks with the rider when skating past the frame.
  if (lane < 1) clearBrow(close, rig, (1 - lane) * room);
  if (lane) {
    // Rise alongside the post before turning to a side landing. Match
    // the depth of the hanging pose before a glove reaches the lip.
    const high = !board && jump < 0 ? smoothstep(floor, 1.3, 2.98) : 0;
    shiftOut(rig, close.out, (.375 + .24 * high) * room * lane);
  }
  if (lane && !board && jump < 0) {
    // A square-on vertical jump can tuck the skull into the next bar.
    // Keep the same space while rising and give it back on a side exit.
    const square = Math.max(0, Math.cos(yaw - close.yaw)) ** 2;
    clearBrow(close, rig, entry * lane * (1 - smoothstep(outside, .14 + .25 * square, .77 + .56 * square)));
  }
  // Let the elbow unfold as soon as the shoulder passes the post.
  // Drawing the hand back once it has cleared folds the forearm in two.
  if (jump >= 0) room *= 1 - smoothstep(outside, .22, .92);
  if (!room) return;
  for (const limb of reaches) if (limb.hand) passUpright(limb, close, rig, room, jump >= 0);
}

type Reach = typeof reaches[number];
const cross = new THREE.Vector3(), z = new THREE.Vector3();
const basis = new THREE.Matrix4();

function turnPalm(limb: Reach, angle: THREE.Quaternion, weight: number): void {
  limb.up.normalize();
  cross.crossVectors(limb.up, limb.forward).normalize();
  z.crossVectors(cross, limb.up);
  face.setFromRotationMatrix(basis.makeBasis(cross, limb.up, z)).slerp(angle, 1 - weight);
  limb.up.set(0, 1, 0).applyQuaternion(face);
  limb.forward.set(0, 0, 1).applyQuaternion(face);
}

// As the elbow folds over the board, the two local wrist poses can
// pass a half turn apart. The shortest arc then reverses. At this
// blend weight the other arc differs by exactly one weighted turn.
function continuePalmTurn(spot: LadderSpot, wrist: THREE.Object3D, from: THREE.Quaternion, weight: number) {
  const q = wrist.quaternion;
  const previous = spot.trailingWrist ??= q.clone();
  if (previous.angleTo(q) > Math.PI * Math.min(weight, 1 - weight)) {
    from.invert().multiply(q);
    delta.set(from.x, from.y, from.z).normalize();
    face.setFromAxisAngle(delta, (from.w < 0 ? 2 : -2) * Math.PI * weight).premultiply(q);
    if (Math.abs(previous.dot(face)) > Math.abs(previous.dot(q))) {
      q.copy(face);
      wrist.updateWorldMatrix(false, true);
    }
  }
  previous.copy(q);
}

// Save directions relative to the shoulders, before the rib cage
// turns. A trailing wrist can otherwise spin right around a bent elbow.
function flightArms(rig: PlayerAnimationRig) {
  return reaches.map(limb => {
    if (!limb.hand) return;
    const base = rig.jointsById.get(limb.ids[0])?.node;
    const elbow = rig.jointsById.get(limb.ids[1])?.node;
    const wrist = rig.jointsById.get(limb.ids[2])?.node;
    const socket = wrist?.getObjectByName(limb.socketName);
    if (!base || !elbow || !wrist || !socket) return;
    base.getWorldPosition(at);
    return { hand: socket.getWorldPosition(new THREE.Vector3()).sub(at),
      pole: elbow.getWorldPosition(new THREE.Vector3()).sub(at).normalize(),
      angle: wrist.getWorldQuaternion(new THREE.Quaternion()).normalize() };
  });
}

/** Eyes first. Unfold from the jump before arriving at the face,
 * leaving the lower body and both truck contacts with the jump clip. */
export function reachForRung(spot: LadderSpot, rig: PlayerAnimationRig): void {
  const { grip: g, open, height } = spot;
  const { board, ladder, catchSide } = g;
  const { right, out } = ladder;
  if (!board && open > 0) spot.arms ??= flightArms(rig);
  if (!board && g.planar) {
    const belt = rig.jointsById.get('hips')?.node;
    if (belt?.parent) {
      belt.getWorldPosition(at).addScaledVector(out, .169 * open);
      belt.position.copy(belt.parent.worldToLocal(at));
    }
  }
  const sideOn = board && g.planar;
  const look = sideOn ? open : smoothstep(open, 0, .71), turn = sideOn ? open : smoothstep(open, .07, 1);
  const orient = (id: string, pitch: number, yaw: number, roll: number, weight: number) => {
    const joint = rig.jointsById.get(id)?.node;
    if (!joint?.parent) return;
    joint.parent.getWorldQuaternion(axis).invert();
    face.setFromEuler(euler.set(pitch, Math.PI + ladder.yaw + yaw, roll, 'YXZ'));
    joint.quaternion.slerp(axis.multiply(face), weight);
  };
  const lean = .23 * clamp(g.catchEdge, -1, 1);
  // Riding along the face puts the folded ollie directly alongside a
  // stile. Open the rib cage before reaching across it. The belt and
  // shoes keep following the board until the hand takes his weight.
  const along = sideOn ? open : 0;
  const back = along ? windFromBoard(g, rig, open) : 0;
  if (along) {
    const hips = rig.jointsById.get('hips')?.node;
    if (hips) {
      const depth = hips.getWorldPosition(at).sub(ladder.anchor).dot(out);
      if (depth < .559) shiftOut(rig, out, (.559 - depth) * along);
    }
  }
  if (spot.withdrawing) return;
  if (!board) orient('spine', .26, .12 * catchSide, -.42 * lean, .67 * turn);
  else if (along) orient('spine', -.16, (.16 - .73 * back) * catchSide, -.38 * lean, .83 * along);
  orient('chest', board ? .015 - .19 * along : -.05, (.13 - .32 * back) * catchSide, -lean, (board ? .63 : .88) * turn);
  orient('head', -.105, -.27 * catchSide, -.41 * lean, .91 * look);
  rig.root.updateWorldMatrix(true, true);
  for (const [index, limb] of reaches.entries()) {
    if (!limb.hand) continue;
    const first = limb.side === catchSide;
    const weight = first ? open : board ? .86 * smoothstep(open, .18, 1) : open;
    if (weight <= 0) continue;
    limb.anchor(rig);
    const { target, pole, side } = limb;
    if (first) {
      hookRung(g, true, target);
      target.y = height + .145 * Math.sin(Math.PI * open);
      target.addScaledVector(out, .055 + (sideOn ? .60 * (1 - smoothstep(open, .35, 1)) : .23 * (1 - open)));
    } else if (board || g.entry === 'save') {
      target.copy(pole).addScaledVector(right, side * (board ? .27 : .55)).addScaledVector(out, board ? .50 : .29);
      target.y -= board ? .61 + .07 * turn : .28 + .10 * turn;
    } else {
      target.copy(pole).addScaledVector(right, side * .41).addScaledVector(out, .21);
      target.y -= .33;
    }
    const wide = !first;
    limb.up.copy(out).addScaledVector(up, wide ? .82 : -.33);
    limb.forward.copy(right).multiplyScalar(-side);
    if (wide && board) {
      // Reach down for the near rail. Roll the thumb in as the tail
      // comes up, with the fingers still in line with the forearm.
      limb.up.copy(up).addScaledVector(out, -.14).addScaledVector(right, -side * .40).normalize();
      limb.forward.applyAxisAngle(limb.up, side * .74);
    } else if (wide) fanTrailingHand(g, limb);
    const start = spot.arms?.[index];
    if (start) {
      target.lerp(at.copy(pole).add(start.hand), 1 - weight);
      turnPalm(limb, start.angle, weight);
    }
    at.copy(pole);
    pole.addScaledVector(right, side * .42).addScaledVector(out, .28);
    pole.y -= .54;
    if (start) {
      const keep = Math.max(1 - weight, .66 * (1 - smoothstep(weight, .54, .97)));
      pole.lerp(at.addScaledVector(start.pole, .82), keep);
    }
    const trailing = board && wide ? rig.jointsById.get(limb.ids[2])?.node : undefined;
    if (trailing) axis.copy(trailing.quaternion);
    poseLimb(limb, rig, start ? 1 : weight);
    if (trailing) continuePalmTurn(spot, trailing, axis, weight);
    if (g.planar || !board) passUpright(limb, ladder, rig);
    if (start) {
      const elbow = rig.jointsById.get(limb.ids[1])?.node;
      limb.anchor(rig);
      if (elbow) start.pole.setFromMatrixPosition(elbow.matrixWorld).sub(limb.pole).normalize();
    }
  }
}

// A missed catch can turn into a 180 or touch down while the fingers
// are still open. Follow the live pose from the last displayed arc.
// Re-solving against an abandoned bar can flip the wrist over the post.
export class ReachRecovery {
  private readonly joints = ['spine', 'chest', 'head', 'shoulderLeft', 'shoulderRight',
    'elbowLeft', 'elbowRight', 'wristLeft', 'wristRight'].map(id => ({
    id, previous: new THREE.Quaternion(), live: new THREE.Quaternion(),
  }));
  private time = 0;
  private duration = 0;

  get active(): boolean { return this.duration > 0; }
  reset(): void { this.duration = 0; }

  follow(spot: LadderSpot | null, rig: PlayerAnimationRig, dt: number): void {
    const reaching = spot && !spot.withdrawing;
    if (reaching) {
      this.time = 0;
      this.duration = .093 + .116 * spot.open;
    } else if (this.time + dt >= this.duration) {
      this.reset();
      return;
    }
    const from = smoothstep(this.time, 0, this.duration);
    const to = smoothstep(this.time + dt, 0, this.duration);
    const follow = reaching ? 1 : (to - from) / (1 - from);
    if (!reaching) this.time += dt;
    for (const { id, live } of this.joints) {
      const node = rig.jointsById.get(id)?.node;
      if (!node) continue;
      live.copy(node.quaternion);
      for (let p = node.parent; p; p = p.parent) live.premultiply(p.quaternion);
    }
    for (const { id, live, previous } of this.joints) {
      const node = rig.jointsById.get(id)?.node;
      if (!node) continue;
      previous.slerp(live, follow);
      if (reaching) continue;
      axis.identity();
      for (let p = node.parent; p; p = p.parent) axis.premultiply(p.quaternion);
      node.quaternion.copy(axis.invert().multiply(previous));
    }
  }
}

/** During a catch the pelvis is blending from a flying pose. Guide
 * the wrists along the actual approach instead of interpolating three
 * joint rotations, which can take the fingers right through a post. */
export class RungTakeup {
  private height = 0;
  private fall = 0;
  private readonly spinPole = new THREE.Vector3();
  private readonly hands = reaches.filter(limb => limb.hand).map(limb => ({
    limb, at: new THREE.Vector3(), pole: new THREE.Vector3(), angle: new THREE.Quaternion(), distance: 0,
  }));

  begin(g: LadderGrip, rig: PlayerAnimationRig, hipsRate: number): void {
    const hips = rig.jointsById.get('hips')?.node;
    this.height = hips ? hips.getWorldPosition(at).y : g.ladder.anchor.y - g.ladder.len + g.height + 1;
    this.fall = clamp(g.catchSpeed + hipsRate, -17, 6);
    for (const hand of this.hands) {
      const { limb, at, pole, angle } = hand;
      const wrist = rig.jointsById.get(limb.ids[2])?.node;
      const elbow = rig.jointsById.get(limb.ids[1])?.node;
      const socket = wrist?.getObjectByName('socket-grip-' + (limb.side < 0 ? 'left' : 'right'));
      if (!socket || !elbow || !wrist) continue;
      socket.getWorldPosition(at);
      const shoulder = rig.jointsById.get(limb.ids[0])?.node;
      if (!shoulder) continue;
      elbow.getWorldPosition(pole).sub(shoulder.getWorldPosition(delta)).normalize();
      wrist.getWorldQuaternion(angle).normalize();
      hand.distance = hookRung(g, g.catchSide === limb.side, delta).distanceTo(at);
    }
  }

  /** Carry a falling jump into the stretch with the incoming tangent.
   * The controller also brakes vertically. Applying that second curve
   * to a posed belt gives a conspicuous stop halfway down the swing. */
  drop(g: LadderGrip, authored: number): number {
    const duration = g.entry === 'save' ? .16 : .124;
    const t = Math.min(1, g.age / duration);
    const start = g.ladder.at(g.caughtStride * g.ladder.pitch, at).y + 1.05 - g.catchGap;
    return authored + (this.height - start) * (1 - smoothstep(t, 0, 1)) + this.fall * g.age * (1 - t) ** 2;
  }

  // The contact solve sees the new shoulders before the flight has
  // blended out. Give the arms only the extra length in use so far.
  load(age: number, factors: Record<string, number>): void {
    if (age >= .072) return;
    const allowance = 1 + age * 8.1;
    for (const { limb } of this.hands) for (const id of [limb.upper, limb.lower])
      if (factors[id] > allowance) factors[id] = allowance;
  }

  fit(g: LadderGrip, rig: PlayerAnimationRig, bridge: PlayerAnimationBridge,
    refit: (factors: Record<string, number>) => void): void {
    // An immediate attack can open the arm before the second glove
    // arrives. Let it continue into its strike instead of snapping
    // from the rung at the end of the catch.
    const strike = smoothstep(g.spin, 0, .215);
    for (const { limb, at, pole, angle, distance } of this.hands) {
      const lead = limb.side === g.catchSide;
      const turn = !lead && g.entry === 'air';
      const duration = lead ? clamp(distance * .114, .039, .132) : !turn ? .129 : g.board ? .176 : .15;
      const settle = smoothstep(g.age, 0, duration);
      const fan = smoothstep(g.age, 0, lead ? .11 : .15);
      if (fan < 1) {
        // The board catch still has to follow the turning riding stance.
        if (strike && !g.board) this.spinPole.copy(limb.pole);
        limb.anchor(rig);
        delta.copy(g.ladder.right).multiplyScalar(limb.side * .81).addScaledVector(g.ladder.out, .145);
        delta.y -= .41;
        if (turn) {
          const wing = Math.sin(fan * Math.PI);
          delta.addScaledVector(g.ladder.out, .30 * wing);
          delta.y += .40 * wing;
        }
        limb.pole.add(delta.lerp(pole, 1 - fan));
        if (strike && !g.board) limb.pole.lerp(this.spinPole, strike);
      }
      if (settle < 1) {
        const arc = Math.sin(Math.PI * settle);
        if (turn) {
          // Scoop from the side of the board around the post. Pass the
          // shoulder below it, never across the elbow's folding point.
          const sweep = smoothstep(g.age, 0, g.board ? .137 : .155);
          const lift = smoothstep(g.age, g.board ? .065 : .039, duration);
          hookRung(g, false, delta);
          const y = THREE.MathUtils.lerp(at.y, delta.y, lift);
          delta.lerp(at, 1 - sweep).addScaledVector(g.ladder.out,
            (g.planar ? .32 : .085) * Math.sin(Math.PI * sweep));
          limb.target.lerp(delta.setY(y), 1 - strike);
        } else {
          limb.target.lerp(at, 1 - settle).addScaledVector(g.ladder.out, lead ? 0 : .14 * arc);
        }
        turnPalm(limb, angle, settle);
      }
      // On a reaching fall the airborne shoulder can still be well
      // outside the one we measured on the climbing pose. Take the
      // remaining slack on that arm alone once the glove has closed.
      if (lead && g.entry === 'save' && g.age < .14) {
        const stretch = Math.min(limb.measure(rig, bridge), 1 + .29 * smoothstep(g.age, .012, .07));
        if (stretch > 1.001) refit({ [limb.upper]: stretch, [limb.lower]: stretch });
      }
      poseLimb(limb, rig, 1);
      if (settle < 1) passUpright(limb, g.ladder, rig);
    }
    if (g.catchFloor === -Infinity || g.board) return;
    // The last airborne stride is still blending into the reaching
    // leg. Take the first few centimetres on the toe and roll to flat.
    for (const limb of reaches) if (!limb.hand) {
      const ankle = rig.jointsById.get(limb.ids[2])?.node;
      const sole = ankle?.getObjectByName(limb.socketName);
      const knee = rig.jointsById.get(limb.ids[1])?.node;
      if (!ankle || !sole || !knee) continue;
      const floor = g.catchFloor + .003;
      const height = sole.getWorldPosition(limb.target).y - floor;
      if (height > .44) continue;
      const w = 1 - smoothstep(height, 0, .44);
      limb.target.y = Math.max(limb.target.y, floor);
      const y = limb.target.y;
      delta.copy(g.start).addScaledVector(g.ladder.right, .17 * limb.side).addScaledVector(g.ladder.out, -.073);
      // A falling shoe takes weight straight away. When jumping from
      // the foot of the ladder, finish the turn in the air first.
      const land = g.catchSpeed > 0
        ? smoothstep(g.age, .017, .117) * (1 - smoothstep(g.age, .065, .16)) : 1;
      limb.target.lerp(delta, land * (1 - smoothstep(height, .022, .29))).setY(y);
      limb.up.setFromMatrixColumn(ankle.matrixWorld, 1).normalize().lerp(up, w);
      limb.forward.setFromMatrixColumn(ankle.matrixWorld, 2);
      const bend = w * smoothstep(g.age, 0, .091);
      knee.getWorldPosition(limb.pole).addScaledVector(g.ladder.out, -.25 * bend)
        .addScaledVector(g.ladder.right, .16 * limb.side * bend);
      poseLimb(limb, rig, 1);
    }
  }
}
