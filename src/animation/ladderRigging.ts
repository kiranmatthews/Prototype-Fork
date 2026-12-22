import * as THREE from 'three';
import type { LadderGrip } from '../ladder';
import type { PlayerAnimationRig } from './bridge';
import type { reaches } from './ladderReach';

const { sin, cos, PI } = Math;
const { smoothstep, lerp, clamp } = THREE.MathUtils;
const axis = new THREE.Vector3();
const euler = new THREE.Euler(), turn = new THREE.Quaternion();

/** The hands open out as the feet come together. Take the beat from
 * the moving contacts, so a turn, half-step or blocked edge cannot
 * restart the sway in a different phase. */
export function riggingStroke(g: LadderGrip, q: number, caught: number) {
  if (!g.ladder.rigging) return;
  const weight = (1 - caught) * smoothstep(g.mount, .55, 1) * (1 - smoothstep(g.pull, 0, .15));
  if (!weight) return;
  const { traverse } = g;
  const travel = traverse.look;
  const lh = traverse.hold(g, -1, true), rh = traverse.hold(g, 1, true);
  const lf = traverse.hold(g, -1, false), rf = traverse.hold(g, 1, false);
  const wide = clamp((rh.across - lh.across + lf.across - rf.across) / .72, -1, 1);
  const step = .52 * (rh.lift - lh.lift) + .48 * (lf.lift - rf.lift);
  const swing = step * (1.87 - .87 * Math.abs(step));
  const high = clamp(rh.row - lh.row, -1, 1);
  const quiet = traverse.rest;
  const drive = (1 - quiet) * Math.abs(g.intent) * -cos(2 * PI * (q - .19));
  const pull = drive * (1 - Math.abs(travel)) + .78 * wide - .40 * travel * swing;
  const breath = quiet * sin(2.7 * g.age);
  return { weight, travel, high, swing, pull, quiet, breath, spread: rf.across - lf.across,
    support: lf.row - rf.row, top: Math.max(lh.row, rh.row) - q,
    low: Math.min(lf.row, rf.row) - q, knee: Math.max(lf.row, rf.row) - q };
}

type Stroke = NonNullable<ReturnType<typeof riggingStroke>>;

/** Stand inside a cell, without snapping from one opening to the next.
 * A sideways step can bring the two holds a quarter metre closer, so
 * leave half of that travel per toe before easing away from each cord.
 * Ease out of this correction while the shoe is off the net. */
export function riggingFoot(ladder: LadderGrip['ladder'], across: number, side: number, lift = 0): number {
  const { cellWidth, halfWidth } = ladder;
  const cell = (across + halfWidth + side * .125) / cellWidth;
  const centre = Math.floor(cell) + .5;
  const gap = cell - centre;
  const step = .5 * Math.sign(gap) * smoothstep(Math.abs(gap), .19, .5);
  const plant = (centre + step) * cellWidth - halfWidth + side * .17;
  const free = across + side * (.301 - .042 * lift);
  // At an edge straddle the last shroud to push off the corner.
  const outer = halfWidth - .26;
  const inner = halfWidth - cellWidth - .225;
  return clamp(lerp(plant, free, smoothstep(lift, 0, 1)),
    side > 0 ? -inner : -outer, side < 0 ? inner : outer);
}

/** Choose the nearest clear foothold on this ratline. Keep the split
 * within one step of the shoe taking the weight on the other side. */
export function riggingPlant(ladder: LadderGrip['ladder'], across: number, side: number,
    support: number, committed?: number): number {
  const { cellWidth, halfWidth } = ladder;
  const minSplit = .304, maxSplit = 1.14;
  // Tuck the feet closer in narrow openings. In a wide cell, a full
  // stride from the last opening can leave less room for the back shoe.
  const stance = clamp(cellWidth - .42, minSplit, .34);
  const spacing = clamp(maxSplit - .5 * (cellWidth + stance) - .205, minSplit, stance);
  const outer = halfWidth - .26, inner = halfWidth - cellWidth - .225;
  const low = Math.max(side > 0 ? -inner : -outer, support + (side > 0 ? spacing : -maxSplit));
  const high = Math.min(side > 0 ? outer : inner, support + (side > 0 ? maxSplit : -spacing));
  // Allow two shoes in the same cell. When the belt lines up with
  // an upright, straddle it instead of reaching across the next gap.
  const centre = across + side * .125;
  const knot = Math.round((centre + halfWidth) / cellWidth) * cellWidth - halfWidth;
  const gap = centre - knot;
  const x = Math.abs(gap) < .075 ? knot + side * .218
    : knot + .5 * cellWidth * Math.sign(gap) + side * .5 * stance;
  // On a narrow cell the split limit can land on another cord.
  // When a turn would overextend the leg, let the toe come closer.
  let target = clamp(committed ?? x, low, high);
  const mark = Math.round((target + halfWidth) / cellWidth) * cellWidth - halfWidth;
  if (Math.abs(mark - target) < .16) {
    const room = Math.min(.205, .5 * (cellWidth - stance) - .001);
    const right = mark - room < low || (target > mark && mark + room <= high);
    target = mark + (right ? room : -room);
  }
  const tuck = .34 - stance;
  const reach = across + side * (.24 - tuck);
  return clamp(clamp(target, reach - .36 - tuck, reach + .36 + tuck), low, high);
}

/** Stand on the loaded shoe, then draw the ribs under the opposite
 * glove. Wind the shoulder forward into the hook as the knee folds. */
export function riggingBody(g: LadderGrip, s: Stroke, rig: PlayerAnimationRig) {
  const { weight, high, swing, travel, pull, quiet, breath, knee, low } = s;
  const { line, pitch } = g.ladder;
  const pose = (id: string, x: number, y: number, z: number) =>
    rig.jointsById.get(id)?.node.quaternion.slerp(turn.setFromEuler(euler.set(x, y, z)), weight);
  const sway = quiet * sin(1.39 * g.age + .6);
  const tuck = .87 * swing + .52 * s.support;
  const reach = .67 * swing + .71 * high;
  const short = 1 - smoothstep(s.top - low, 2, 2.89);
  const twist = .41 * high - .45 * swing - .15 * travel - .08 * sway;
  const curl = .239 - .089 * pull - .04 * quiet - .029 * breath + .077 * short;
  const tilt = .19 * tuck;
  pose('hips', .18 * curl, .142 * swing - .162 * high, tilt);
  pose('torsoRoot', .14 * curl, .33 * twist, -.86 * tilt - .134 * reach - .32 * line.theta + (.19 + .09 * pull) * travel);
  pose('spine', .39 * curl, .41 * twist, -.119 * reach + .035 * travel);
  pose('chest', .29 * curl, .26 * twist, -.095 * reach);
  // Lead the hands with the eyes, even with the shoulders pulling
  // back across the line. Glance down past the elbow on the descent.
  const look = -.82 * travel - .09 * swing - .19 * high * g.intent + .24 * quiet * sin(1.61 * g.age);
  const nod = -.37 * g.intent + .13 * Math.max(0, -g.intent) - .11 * quiet - .083 * sway
    + (.21 * short - .051) * Math.abs(travel);
  pose('neck', -.54 * curl, .31 * look - .19 * twist, .121 * reach);
  pose('head', -.46 * curl + nod - .03 * pull, .69 * look - .37 * twist,
    .149 * reach + .54 * line.theta - .056 * travel);
  for (const side of [-1, 1]) {
    const lift = g.traverse.hold(g, side, true).lift;
    pose(side < 0 ? 'clavicleLeft' : 'clavicleRight', 0, side * (.03 - .57 * lift) - .12 * twist,
      -side * (.049 + .05 * pull) - .206 * reach);
  }
  const split = smoothstep(s.spread, .07, .54);
  const press = .972 + .072 * pull + .013 * breath - .024 * quiet - .018 * split - .057 * short;
  // A wide step around a shroud can shift both shoes the same way.
  // Let the belt follow them so the low leg can still carry the turn.
  const centre = g.traverse.centre ?? g.across;
  let balance = 0, span = 0;
  for (const side of [-1, 1]) {
    const { across, lift, sole } = g.traverse.hold(g, side, false);
    const x = riggingFoot(g.ladder, across, side, lift);
    balance += .16 * split * (x - across) + .245 * ((sole ?? x) - x);
    // As the toe clears the rope the belt can rise with the reaching glove.
    if (sole !== undefined) span = Math.max(span, Math.abs(sole - centre) - .155 * lift);
  }
  // Let the knees take a wide landing without dragging the far toe.
  // A higher step already has one knee tucked under the belt.
  const crouch = .162 * smoothstep(span, .45, .8) * (1 - .5 * smoothstep(Math.abs(s.support), 0, 1));
  const limit = 1.063 + low * pitch - Math.max(.084 * split, crouch);
  const push = press + .67 * low * pitch;
  const fold = Math.max(.411 + .074 * Math.abs(swing) + knee * pitch - .084 * split, s.top * pitch - 1.20);
  const bend = Math.max(0, 1 - Math.abs(push - fold) / .135);
  return {
    height: Math.min(limit, Math.max(push, fold) + .034 * bend * bend),
    depth: .659 - .035 * pull + .019 * Math.max(0, -g.intent) - .016 * split,
    shift: .102 * tuck - .014 * travel + .034 * sway + .53 * line.theta + balance,
  };
}

/** Peel off the rope before travelling, then roll onto the next hold.
 * In the gaps of the net, draw the knee up under the ribs instead of
 * spreading the thighs as far apart as the shoes. */
export function riggingLimb(g: LadderGrip, s: Stroke, limb: typeof reaches[number], rise: number,
    across: number, lift: number, sole: number): void {
  const { side, hand, target, pole } = limb;
  const { ladder } = g;
  const { out, right, halfWidth } = ladder;
  const { weight, travel } = s;
  const along = Math.abs(travel);
  const width = .365 + (.154 - .095 * along) * lift;
  const x = hand ? clamp(across + side * width, .12 - halfWidth, halfWidth - .12)
    : sole;
  const depth = hand ? (.214 - .062 * along + .079 * (1 - lift)) * lift
    : .055 + .307 * (1 - (1 - lift) ** 3.6);
  ladder.at(rise * ladder.pitch, axis, x).addScaledVector(out, depth);
  // A high arc out with the leading glove, a lower tuck on the way in.
  axis.y += hand ? (.165 + .068 * side * travel) * along * lift : .061;
  target.lerp(axis, weight);
  if (hand) {
    const high = smoothstep(target.y - pole.y, -.18, .58);
    axis.copy(out);
    axis.y = .404 - .894 * high - 1.034 * lift;
    limb.up.lerp(axis.normalize(), weight);
    limb.forward.y -= side * .35 * lift * weight;
    pole.addScaledVector(right, side * .555 * weight)
      .addScaledVector(out, (.252 - .153 * high) * weight);
    pole.y -= (.617 - .232 * high) * weight;
  } else {
    const high = 1 - smoothstep(pole.y - target.y, .28, .71);
    const toe = (.45 - .27 * high) * lift;
    // Pass over the upper rope before drawing the shoe into its plane.
    // This same arc plays backwards while lowering from the high side.
    const gap = (Math.ceil(rise) - rise) * ladder.pitch;
    const skim = Math.min(gap, .157) * (1 - smoothstep(gap, .157, .9 * ladder.pitch))
      * (1 - smoothstep(lift, .65, .98));
    target.y += Math.max(.23 * sin(toe) + skim, (.215 - .16 * high) * along * lift) * weight;
    axis.copy(out).multiplyScalar(-sin(toe));
    axis.y = cos(toe);
    limb.up.lerp(axis, weight);
    limb.forward.addScaledVector(right, (side * .038 + .24 * travel * lift) * weight);
    pole.addScaledVector(right, (side * (.185 + .23 * high) + .135 * travel * lift) * weight)
      .addScaledVector(out, -.745 * weight);
    pole.y += .14 * weight;
  }
}

export function riggingStretch(g: LadderGrip, s: Stroke, part: number, side: number, amount: number): number {
  const hand = part === 1 || part === 2;
  const lift = g.traverse.hold(g, side, hand).lift;
  const reach = side * s.high;
  const drive = part === 0 ? .87 * s.pull + .20 * s.breath
    : hand ? .36 * reach - 1.33 * lift + .32 * 4 * lift * (1 - lift)
    : .33 * reach - 1.06 * lift + .42 * s.pull;
  return lerp(amount, drive, s.weight);
}
