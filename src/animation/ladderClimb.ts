import * as THREE from 'three';
import type { LadderGrip } from '../ladder';
import type { PlayerAnimationRig } from './bridge';
import type { reaches } from './ladderReach';
import { climbPhase, pulse } from './ladderTraverse';

const { cos, sin, PI } = Math;
const { smoothstep, lerp } = THREE.MathUtils;
const axis = new THREE.Vector3();
const euler = new THREE.Euler(), turn = new THREE.Quaternion();

/** One rung per push. All offsets are reversible in rung space. Intent
 * affects the sightline and the accent but cannot move a bearing hand. */
export function climbStroke(g: LadderGrip, q: number, caught: number) {
  if (g.ladder.rigging) return;
  const weight = (1 - caught) * smoothstep(g.mount, .55, 1) * (1 - smoothstep(g.pull, 0, .15));
  if (!weight) return;
  const side = g.leadingSide * (g.ladder.count % 2 ? -1 : 1);
  const quiet = g.traverse.rest;
  const drive = (1 - quiet) * (.72 + .28 * Math.abs(g.intent));
  const shove = pulse(q % 1, .36, .64, .89) * drive;
  const sink = cos(2 * PI * (q - .226)) * drive;
  const support = side * cos(PI * (q - .24));
  const reach = side * cos(PI * (q - .64));
  const breath = quiet * sin(2.7 * g.age);
  return { q, weight, quiet, drive, shove, sink, support, reach, breath, board: g.board };
}

type Stroke = NonNullable<ReturnType<typeof climbStroke>>;

const nearCollar = (toLip: number) => 1 - smoothstep(toLip, .36, 1.69);

// At the top of an inward swing the post confines the reaching glove.
// Take that shoulder back and lead with the elbow so the wrist can pass.
function shoulderPull(g: LadderGrip, s: Stroke, side: number, rise: number, lift: number) {
  const inward = smoothstep(side * g.ladder.line.theta, .08, .17);
  return inward * (1 - s.quiet) * nearCollar(g.ladder.count - s.q - rise)
    * smoothstep(rise, 2.05, 3.1) * smoothstep(lift, .02, .35);
}

/** The drive starts in the loaded knee. The chest follows, then the
 * opposite shoulder comes through as the hand hooks the next bar. */
export function climbBody(g: LadderGrip, s: Stroke, rig: PlayerAnimationRig) {
  const { q, weight, support, reach, drive, shove, sink, quiet, breath } = s;
  const joints = rig.jointsById;
  const pose = (id: string, x: number, y: number, z: number) =>
    joints.get(id)?.node.quaternion.slerp(turn.setFromEuler(euler.set(x, y, z)), weight);
  // At rest the wrists and soles remain planted. Let the ribcage
  // breathe against the arms and the belt drift under the next grip.
  const sway = quiet * sin(1.34 * g.age + .5);
  const dip = .065 + .058 * sink - .028 * breath;
  const curl = .188 + .074 * sink + .045 * shove - .042 * quiet - .02 * breath;
  const twist = .38 * reach + .13 * support - .088 * sway;
  const down = Math.max(0, -g.intent);
  const peek = .27 * quiet * sin(1.65 * g.age);
  const look = -.38 * g.intent + .13 * down - .047 * shove - .095 * quiet - .077 * sway;
  pose('hips', dip, -.19 * reach, -.16 * support);
  // Counter the swinging line through the ribs. On the descent look
  // down past the loaded arm, leaving space for the open glove to pass.
  pose('torsoRoot', .025 - .046 * down, .32 * twist,
    .095 * support - .39 * g.ladder.line.theta - .131 * reach * down - .071 * sway);
  pose('spine', .53 * curl, .42 * twist, -.083 * reach + .035 * support);
  pose('chest', .47 * curl, .26 * twist, -.12 * reach);
  pose('neck', -.52 * (dip + curl), -.19 * twist, .063 * reach + .045 * sway);
  pose('head', look - .48 * (dip + curl) - .029 * breath, -.29 * support * g.intent - .47 * twist + peek,
    .104 * reach + .05 * support * drive + .56 * g.ladder.line.theta);
  for (const sign of [-1, 1]) {
    // Pull the shoulder back to let the hand pass the chest, especially
    // when starting up again from two hands on the same bar.
    const { row, lift } = g.traverse.hold(g, sign, true);
    const height = (row - q) * g.ladder.pitch * cos(g.ladder.line.theta);
    const retract = 4 * lift * (1 - lift) * (1 - smoothstep(height, 2.23, 2.54));
    const pull = shoulderPull(g, s, sign, row - q, lift);
    pose(sign > 0 ? 'clavicleRight' : 'clavicleLeft', 0, sign * (.115 - .56 * retract - 1.24 * pull) + .125 * reach,
      -sign * (.055 + .045 * shove + .077 * breath) - .28 * reach);
  }

  // Let the belt settle over the low shoe, keeping enough clearance
  // for the high thigh. Round the crossover so the belt doesn't kick
  // when the knee takes the weight, particularly after a pause.
  const { pitch, line } = g.ladder;
  const left = g.traverse.hold(g, -1, false).row, right = g.traverse.hold(g, 1, false).row;
  const settle = Math.max(0, q - Math.min(left, right) - .06) * pitch + .046 * quiet;
  const bend = (Math.max(left, right) - q) * pitch + .38;
  const push = 1.058 - .068 * sink + .035 * shove + .014 * breath - settle;
  const blend = Math.max(0, 1 - Math.abs(push - bend) / .14);
  return {
    height: Math.max(bend, push) + .035 * blend * blend,
    depth: .656 + .039 * sink - .043 * shove + .032 * down,
    shift: (.135 - .029 * quiet) * support + .22 * line.theta + .046 * sway,
  };
}

function shoeDepth(high: number, lift: number): number {
  // Round the high toe's approach before the heel settles against the bar.
  return (.333 + (.051 + .072 * (1 - lift)) * high) * lift;
}

/** Pull the fingers clear of the post before fanning the hand out.
 * The lifted shoe comes back in under its knee ahead of the plant. */
export function climbArc(hand: boolean, rise: number, lift: number, toLip: number) {
  const cap = hand ? nearCollar(toLip) : 0;
  if (hand) return {
    width: .365 + (.208 - .18 * (1 - lift) - .157 * cap) * lift,
    depth: (.241 + .254 * (1 - lift)) * lift + .134 * cap * smoothstep(lift, 0, .42),
  };
  return {
    width: .20 + .045 * lift,
    depth: .055 + shoeDepth(smoothstep(rise, .44, 1.07), lift),
  };
}

/** Roll off the bar, uncurl through the reach, lead the hook with the
 * fingers. The free toe drops away and scoops over the next tread. */
export function climbLimb(g: LadderGrip, s: Stroke, limb: typeof reaches[number],
    rise: number, lift: number): void {
  const { hand, side, pole } = limb;
  const { out, right } = g.ladder;
  const { weight } = s;
  if (hand) {
    const high = smoothstep(rise, 2.05, 3.1);
    axis.copy(out).multiplyScalar(1 - .43 * lift);
    axis.y = .22 - .65 * high - (.68 + .17 * (1 - lift)) * lift;
    limb.up.lerp(axis.normalize(), weight);
    limb.forward.y -= side * .32 * lift * weight;
    // Keep the empty elbow below the high truck of the slung board.
    const tuck = s.board ? lift : 0;
    const pull = shoulderPull(g, s, side, rise, lift);
    pole.addScaledVector(right, side * (.64 - .42 * lift - .15 * high + .10 * tuck + .53 * pull) * weight)
      .addScaledVector(out, (.505 - .28 * high + .41 * lift - .31 * tuck - .32 * pull) * weight);
    pole.y += (-.425 + .10 * lift - .195 * high - .26 * tuck + .45 * pull) * weight;
  } else {
    const u = climbPhase(g, side, false);
    const high = smoothstep(rise, .44, 1.07);
    const toe = lift * (.66 - .86 * smoothstep(u, .41, .86));
    // Pivot on the toe while it is still on the rung. The shoe stays
    // outside the next bar until the sole can come down onto its top.
    const skim = .21 * pulse(u, .42, .695, .98) * (1.4 - .4 * lift) * lift;
    // On a reversal the empty shoe can turn straight back onto its
    // previous bar. Only make up the height the scoop hasn't covered.
    // Clear the toe horizontally before letting the sole drop below it.
    const row = s.q + rise;
    const toBar = (Math.ceil(row) - row) * g.ladder.pitch;
    const gap = Math.max(0, .287 - shoeDepth(high, lift));
    const shortfall = Math.max(0, toBar - skim);
    const clear = Math.min(1.5 * shortfall, gap) * (1 - smoothstep(toBar, .386, .562));
    const over = Math.min(shortfall, gap) * (1 - smoothstep(shortfall, .195, .365));
    limb.target.addScaledVector(out, clear * weight);
    limb.target.y += (.247 * Math.max(0, sin(toe)) + skim + over) * weight;
    axis.copy(out).multiplyScalar(-sin(toe));
    axis.y = cos(toe);
    limb.up.lerp(axis, weight);
    limb.forward.addScaledVector(right, side * (.085 + .15 * lift) * weight);
    // Lead the folded knee up and away from the hip-to-ankle line,
    // especially when reversing on a swaying ladder.
    const fold = high * lift * (2 - lift);
    pole.addScaledVector(right, side * (.22 + .14 * lift + .158 * high) * weight)
      .addScaledVector(out, (-.765 + .24 * fold) * weight);
    pole.y += (.12 + .58 * fold) * weight;
  }
}

/** Elastic shafts reach long at the end of a pull. Fold the empty
 * elbow and heel on the way through without shrinking the extremities. */
export function climbStretch(s: Stroke, part: number, u: number, lift: number, beat: number): number {
  const hand = part === 1 || part === 2;
  const reach = -cos(PI * u);
  const spring = part === 0 ? -.88 * s.sink + .26 * s.shove + .24 * s.breath
    : hand ? .53 * reach - .69 * pulse(u, 0, .26, .47) + .87 * pulse(u, .33, .62, .97)
    : -1.12 * reach - .76 * pulse(u, .3, .6, .97) + .41 * pulse(u, 1.25, 1.76, 2);
  const load = part === 0 ? spring : spring * (1 - .8 * s.quiet);
  const tuck = hand && s.board ? smoothstep(lift, 0, .43) : 0;
  return lerp(beat, lerp(load, -2.42, tuck), s.weight);
}
