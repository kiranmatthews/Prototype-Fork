import { characterElasticityAmplitudes, ELASTIC_LENGTH_CONTROLS } from './animation/elasticity';

/**
 * Tightrope walking on raised skinny rails and ropes (on foot only).
 * All rail bails (nutshot, body slam, balance slip-off) route through the
 * game's live ragdoll system (`Player.bail` / `SkaterRagdoll`).
 */
export const RAIL_TIGHTROPE = {
  /** Radius of a dedicated rail tube (matches Rail.buildVisual & RAIL_VAULT). */
  tubeRadius: 0.09,
  /** Radius of a braided rope (matches BraidedRope radius 0.11 in level.ts). */
  ropeRadius: 0.105,
  /** Random steady tightrope window (s) on a static rail before losing balance. */
  minDuration: 1.0,
  maxDuration: 3.0,
  /** Balance window multiplier on moving rails or swaying ropes (slightly worse balance). */
  movingDurationScale: 0.82,
  /** Extra balance drain rate while a rope/rail is actively moving or swaying. */
  movingBurnRate: 0.35,
  /** Panic flailing / slipping-off beat (s) before tumbling off the bar/rope. */
  slipDuration: 0.62,
  /** Careful tightrope pace forward and backward (m/s, in rider space). */
  walkSpeed: 3.4,
  backSpeed: 2.75,
  /** Ignore small cross-stick errors, then use the whole remaining range. */
  deadZone: 0.04,
  /** Short gather into a step and a quicker check when stopping or reversing (m/s²). */
  acceleration: 34,
  braking: 52,
  /** Below this much space under the line, the floor catches the legs before a fold across the bar. */
  foldClearance: 0.95,
  /** Stumble speed multiplier while actively losing balance. */
  wobbleSpeedScale: 0.34,
  /** Horizontal catch skin (m) for landing on foot atop a skinny bar or rope. */
  catchRadius: 0.42,
  /** Vertical landing band around railY + radius (m). */
  topToleranceAbove: 0.14,
  topToleranceBelow: 0.18,
  /** Minimum clearance beneath a non-rope rail line (m) so flush deck edges are excluded. */
  minClearance: 0.25,
  /** Minimum horizontal tangent component (excludes vertical poles). */
  minHorizontalTangent: 0.35,
  /** Brief grace after jumping off a tightrope rail so takeoff never re-hits. */
  relandGrace: 0.12,
  /** Brief grace after walking off an open rail end so the bar tip never snags. */
  stepOffGrace: 0.28,
  /** Time (s) to close on the line of a rail he ran on to (`Rail.runOn`), from as far off as its reach. */
  runOnEase: 0.25,
} as const;

/** At a run (`Rail.runOn`) a step is longer than his legs are. A foot comes down as far ahead as it reaches from a hip this much
 * lower, is down for this much of the step, and both are off the line between: at 9 m/s that is 6.7 footfalls a second, where the
 * walk's own steps would be 14 and a flicker. He gives a little over the foot he is on; and `ball` is how far in front of the ankle
 * a foot turns as its heel comes up, tuned until the hips keep their height (six centimetres of bob; the run on the deck has seven).
 * Rig metres, on a leg of .683; the toe in radians. */
const RUN = { reach: 0.40, down: 0.70, drop: 0.035, give: 0.02, lift: 0.21, rise: 0.02, toe: 0.6, ball: 0.24 } as const;

const ease = (from: number, to: number, x: number): number => { const k = Math.max(0, Math.min(1, (x - from) / (to - from))); return k * k * (3 - 2 * k); };

/** How far ahead of him and behind him a foot is on the line, and for how much of a step it stays there. `run` is how much of a
 * run it is: 0 is the careful walk, never off the line. */
function tightropeGait(speedRatio: number, run: number): { reach: number; down: number } {
  const walk = (0.40 + 0.14 * Math.min(1, Math.abs(speedRatio))) * 0.5;
  return { reach: walk + (RUN.reach - walk) * run, down: 1 + (RUN.down - 1) * run };
}

/** Distance between ankle plants in rig space. Even a slow shuffle clears the other shoe. */
export function tightropeStepLength(speedRatio: number, run = 0): number {
  const { reach, down } = tightropeGait(speedRatio, run);
  return (2 * reach) / down;
}

export interface TightropeArmPose {
  swing: number;
  spread: number;
  elbow: number;
  wrist: number;
}

export interface TightropeLegTarget {
  /** Sagittal reach along the rail (+ ahead, - behind) in rig-local metres. */
  ahead: number;
  /** Vertical lift above the rail top (m). */
  lift: number;
  /** As much of that lift as takes the sole off the rail; the rest is the heel coming up over the toe (only at a run). */
  clear: number;
  /** Lateral offset across the rail (m); narrow inline during walk, slips outward on wobble. */
  aside: number;
  /** Ankle/toe pitch (rad). */
  toePitch: number;
  /** Sideways ankle roll (rad) as the shoe slips off the round tube/rope. */
  footRoll: number;
}

export interface TightropeMotionSample {
  /** How far the lower sole is off the line (m): only between the steps of a run. */
  rise: number;
  hipDrop: number;
  hipAside: number;
  spinePitch: number;
  spineRoll: number;
  spineYaw: number;
  headPitch: number;
  headYaw: number;
  headRoll: number;
  arms: readonly [TightropeArmPose, TightropeArmPose];
  legs: readonly [TightropeLegTarget, TightropeLegTarget];
  deformations: Record<string, number>;
}

/**
 * Presentation-only tightrope balance, inline heel-to-toe walking, and frantic
 * out-of-control loss-of-balance flailing pose.
 *
 * `localSlipSide` (+1 or -1) is in rig-local +X space so the visual lean, hip
 * drift, and foot slip ALWAYS match the exact world side of the upcoming bail.
 * Legs keep zero length deformation so planted soles stay locked onto the bar;
 * torso and flailing arms carry independent stretch, compression and rebound.
 */
export function sampleTightropeMotion(
  time: number,
  stepPhase: number,
  weight: number,
  speedRatio: number,
  wobble: number,
  localSlipSide: number,
  landAge: number,
  charge: number,
  instability = 0,
  run = 0,
): TightropeMotionSample {
  const w = Math.max(0, Math.min(1, weight));
  const wb = Math.max(0, Math.min(1, wobble));
  const wb2 = wb * wb;
  const inst = Math.max(0, Math.min(1, instability));
  const move = Math.max(-1, Math.min(1, speedRatio));
  const moveMag = Math.abs(move);
  const backing = Math.min(1, Math.max(0, -move) / 0.42) * (1 - wb);
  const side = localSlipSide < 0 ? -1 : 1;

  // Cushioned touchdown settle: quick knee/torso give, light rebound, finite settle.
  const landU = Math.max(0, Math.min(1, landAge / 0.28));
  const landGive = Math.sin(landU * Math.PI) * (1 - landU) * 1.35;
  const landRebound = landU > 0.45 ? Math.sin(((landU - 0.45) / 0.55) * Math.PI) * 0.28 : 0;

  // Steady tightrope counterbalance (livelier when standing on a swaying rope/moving rail),
  // escalating into frantic, erratic, asymmetrical flailing once balance breaks!
  // Never re-time the whole balance clock on a change of pace or direction.
  const swayCycle = time * Math.PI * 2 * 0.78 + 0.4 * Math.sin(stepPhase) * moveMag;
  const panicFast = time * Math.PI * 2 * 3.45;
  const panicWhip = time * Math.PI * 2 * 5.25;
  const swayAmp = 1 + 0.55 * inst + 0.35 * run;
  // At a run each foot that comes down on the line tips him a little the other way as well, and presses him together; the push lets
  // him out again (1 as he leaves the line, -1 just after he is down; his hands come after).
  const tip = run * Math.sin(stepPhase);
  const stride = stepPhase / Math.PI - Math.floor(stepPhase / Math.PI);
  const spring = (late: number): number => -run * Math.cos((stride - 0.2) * Math.PI * 2 - late);
  const sway =
    Math.sin(swayCycle) * swayAmp * (1 - wb * 0.45) +
    (Math.sin(panicFast) * 1.15 + Math.sin(panicWhip + 0.9) * 0.65) * wb +
    0.55 * tip;

  // Arms: wide circus tightrope counterbalance while steady; wild, asymmetrical,
  // out-of-control overhead windmilling and elbow whipping when losing balance!
  const arms: [TightropeArmPose, TightropeArmPose] = [-1, 1].map((armSign) => {
    const isRight = armSign === 1;
    const isFallArm = armSign === side;
    const phaseA = panicFast + (isRight ? 2.35 : 0.0);
    const phaseB = panicWhip + (isRight ? 0.65 : 2.85);
    const windmill = wb * (Math.sin(phaseA) * 1.15 + Math.cos(phaseB) * 0.65);
    const overheadFlail = wb * (0.62 * Math.sin(phaseA * 0.85 + 0.4) + 0.42 * Math.sin(phaseB));
    const spreadBase = 1.24 + 0.14 * landGive + 0.08 * inst - 0.16 * charge - 0.08 * spring(0.6);
    const seesaw = armSign * sway * (0.28 + 0.14 * inst + 0.45 * wb);
    // Counter-arm whips high upward trying to grab thin air; fall-side arm reaches & flails out wildly.
    const panicSpreadBias = wb * (isFallArm ? 0.18 + 0.45 * Math.cos(phaseB) : 0.62 + 0.52 * Math.sin(phaseA));
    const spread =
      armSign *
      Math.max(
        0.35,
        Math.min(2.35, spreadBase + seesaw + panicSpreadBias + overheadFlail),
      );
    const swing =
      (-0.14 +
        0.22 * Math.cos(swayCycle + (isRight ? Math.PI : 0)) * (0.45 + 0.55 * moveMag + 0.35 * inst) +
        1.55 * windmill +
        (isFallArm ? 0.35 * wb : -0.45 * wb) +
        0.18 * backing) *
      w;
    const elbowPanic = wb * (0.55 + 0.65 * Math.abs(Math.sin(phaseB + (isRight ? 1.1 : 0))));
    const elbow = -(0.26 + 0.14 * moveMag + 0.1 * inst + elbowPanic + 0.2 * charge) * w;
    const wrist =
      (0.34 +
        0.22 * Math.sin(swayCycle - 0.5 + (isRight ? 1.3 : 0)) +
        0.85 * wb * Math.sin(phaseB + 0.7)) *
      w;
    return { swing, spread: spread * w, elbow, wrist };
  }) as [TightropeArmPose, TightropeArmPose];

  // Inline heel-to-toe tightrope steps while steady; panicked slipping, churning
  // counter-foot kick, and ankle roll toward the actual fall side during wobble!
  const { reach, down } = tightropeGait(move, run);
  const liftPeak = 0.072 + 0.038 * moveMag + 0.025 * inst + RUN.lift * run;
  const legs: [TightropeLegTarget, TightropeLegTarget] = [0, 1].map((idx) => {
    const legSign = idx === 0 ? -1 : 1; // 0 = left (-X local), 1 = right (+X local)
    // One half-cycle per step. The planted ankle goes back exactly as far as
    // the hips travel. Reversing retraces the same arc with the same foot up.
    const step = stepPhase / Math.PI + idx;
    const cycle = step - 2 * Math.floor(step / 2);
    const swinging = cycle > down;
    const turn = swinging ? 1 + (cycle - down) / (2 - down) : cycle / down;
    const swingUp = swinging ? Math.sin(turn * Math.PI) ** 2 : 0;
    const travel = swinging ? Math.cos(turn * Math.PI) : 1 - 2 * turn;
    const isFallFoot = legSign === side;
    // As balance completely gives way, the off-side foot kicks wildly off the bar
    // while the fall-side foot slips/rolls outward off the round edge!
    const panicStepKick = !isFallFoot && wb > 0.28
      ? Math.pow((wb - 0.28) / 0.72, 1.35) * (0.14 + 0.12 * Math.abs(Math.sin(panicFast + idx * 1.4)))
      : 0;
    const panicAhead = wb * (isFallFoot ? 0.08 : -0.14) * Math.sin(panicFast * 0.8 + idx * 2.1);
    const ahead = (travel * reach * (1 - 0.55 * wb) + panicAhead) * w;
    const slipLeg = isFallFoot ? 1 : 0.45;
    // The shoes are wider than the tube. Swing around the planted heel
    // and bring the sole back over the centreline before putting weight on it.
    const pass = 0.16 * (1 - (1 - swingUp) ** 3) * (1 - wb);
    const aside =
      (legSign * (0.022 + pass) +
        side * wb2 * 0.17 * slipLeg +
        (!isFallFoot ? -side * wb2 * 0.09 * Math.abs(Math.sin(panicFast)) : 0)) *
      w;
    // At a run he goes off the ball of the foot, trails it, and has it level again to come down with. The heel comes up by as much as
    // the toe goes down, so that it is his legs that work, and not his head.
    const toe = RUN.toe * run * (swinging ? 1 - ease(0, 0.75, turn - 1) : ease(0.5, 1, turn));
    const clear = (swingUp * liftPeak + panicStepKick) * w, lift = clear + RUN.ball * Math.sin(toe) * w;
    const toePitch =
      ((0.08 - 0.18 * backing) * swingUp +
        toe +
        (isFallFoot ? 0.28 : -0.35) * wb +
        0.16 * wb * Math.sin(panicWhip + idx)) *
      w;
    const footRoll = -side * wb2 * 0.78 * slipLeg * w;
    return { ahead, lift, aside, toePitch, footRoll, clear };
  }) as [TightropeLegTarget, TightropeLegTarget];

  // Between two steps of a run he is in the air: both feet up, and he a little higher than either would have him.
  const rise = run > 0 && stride > down
    ? Math.min(legs[0].clear, legs[1].clear) + RUN.rise * run * Math.sin(((stride - down) / (1 - down)) * Math.PI) * w : 0;

  // Pelvis crouches for stability, lurching noticeably toward `side` as footing gives way.
  const hipDrop =
    (0.075 +
      0.10 * landGive -
      0.03 * landRebound +
      0.035 * inst +
      RUN.drop * run + RUN.give * run * Math.sin(Math.min(1, stride / down) * Math.PI) +
      0.13 * charge +
      0.11 * wb2 +
      0.035 * wb * Math.sin(panicFast)) *
    w;
  const hipAside =
    (sway * (0.045 + 0.025 * inst) +
      side * (0.06 * wb + 0.18 * wb2) +
      0.04 * wb * Math.sin(panicWhip)) *
    w;

  // Torso pitches & twists frantically in panic while leaning hard into `side`
  // (negative Z rotation leans local +Y torso toward local +X!).
  const spinePitch =
    (0.14 +
      0.12 * run +
      0.14 * backing +
      0.18 * landGive +
      0.22 * charge +
      0.24 * wb +
      0.26 * wb * Math.sin(panicFast + 0.5) +
      0.12 * wb * Math.cos(panicWhip)) *
    w;
  const spineRoll =
    (-sway * (0.13 + 0.07 * inst) -
      side * wb * (0.58 + 0.28 * wb + 0.34 * Math.sin(panicFast) + 0.16 * Math.sin(panicWhip))) *
    w;
  const spineYaw =
    (backing * 0.24 * side +
      0.1 * Math.sin(stepPhase) * moveMag +
      wb * (0.46 * Math.sin(panicFast + 0.8) + 0.22 * Math.cos(panicWhip) - 0.24 * side)) *
    w;

  // Head whips wildly trying to fight the tip before losing control.
  const headPitch =
    (0.24 -
      0.16 * run +
      0.34 * wb +
      0.24 * wb * Math.cos(panicFast) -
      0.08 * landRebound) *
    w;
  const headYaw =
    (backing * 0.62 * side +
      wb * (0.52 * Math.sin(panicFast * 1.15 - 0.4) + 0.22 * side)) *
    w;
  const headRoll =
    (-spineRoll * 0.48 +
      wb * (0.34 * Math.cos(panicWhip) - 0.22 * side * wb)) *
    w;

  // Independent segment elasticity (torso & flailing arms stretch/rebound; planted legs stay 0).
  const amplitudes = characterElasticityAmplitudes('tightrope');
  const deformations: Record<string, number> = {};
  for (const [target, part] of ELASTIC_LENGTH_CONTROLS) {
    if (!amplitudes[part]) continue; // planted legs preserve exact rail-top sole contact
    const lag = part === 2 ? 0.55 : part === 1 ? 0.28 : 0;
    const opposite = target.includes('.right.') ? Math.PI : 0;
    const pulse =
      part === 0
        ? -1.15 * landGive +
          0.55 * landRebound -
          0.75 * charge +
          0.55 * spring(0) +
          0.45 * swayAmp * Math.sin(swayCycle) +
          1.25 * wb * Math.sin(panicFast) +
          0.55 * wb * Math.cos(panicWhip)
        : 0.45 * landGive +
          0.5 * spring(lag) +
          0.55 * swayAmp * Math.sin(swayCycle - lag + opposite) +
          1.45 * wb * Math.sin(panicFast - lag + opposite) +
          0.65 * wb * Math.cos(panicWhip - lag);
    deformations[target] = 1 + amplitudes[part] * w * pulse;
  }

  return {
    rise,
    hipDrop,
    hipAside,
    spinePitch,
    spineRoll,
    spineYaw,
    headPitch,
    headYaw,
    headRoll,
    arms,
    legs,
    deformations,
  };
}
