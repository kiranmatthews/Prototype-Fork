import { characterElasticityAmplitudes, ELASTIC_LENGTH_CONTROLS } from './animation/elasticity';

/**
 * Tightrope walking on raised skinny rails (on foot only) and the comedic
 * rail-wreck straddle bail when trying to jump and land back on the same rail
 * on foot without grinding.
 */
export const RAIL_TIGHTROPE = {
  /** Radius of a dedicated rail tube (matches Rail.buildVisual & RAIL_VAULT). */
  tubeRadius: 0.09,
  /** Random tightrope window (s) before losing balance begins. */
  minDuration: 1.0,
  maxDuration: 3.0,
  /** Panic wobble / slipping-off beat (s) before tumbling into wipeout. */
  slipDuration: 0.55,
  /** Careful tightrope pace forward and backward (m/s, in rider space). */
  walkSpeed: 3.4,
  backSpeed: 2.75,
  /** Stumble speed multiplier while actively losing balance. */
  wobbleSpeedScale: 0.38,
  /** Horizontal catch skin (m) for landing on foot atop a skinny bar. */
  catchRadius: 0.42,
  /** Vertical landing band around railY + tubeRadius (m). */
  topToleranceAbove: 0.14,
  topToleranceBelow: 0.18,
  /** Minimum clearance beneath the rail line (m) for non-park levels so flush
   * edges/curbs embedded on decks are excluded. */
  minClearance: 0.25,
  /** Minimum horizontal tangent component (excludes vertical poles). */
  minHorizontalTangent: 0.35,
  /** Brief grace after jumping off a tightrope rail so takeoff never re-hits. */
  relandGrace: 0.12,
  /** Slapstick straddle-crunch beat (s) on re-landing on foot before catapult. */
  wreckFreeze: 0.16,
  /** Catapult velocities (m/s) out of the hilarious rail-wreck straddle. */
  wreckLaunchUp: 7.0,
  wreckLaunchSide: 5.4,
  wreckLaunchAlong: 2.2,
  /** Slip-off wipeout velocities (m/s) when balance runs out. */
  slipLaunchUp: 2.8,
  slipLaunchSide: 4.0,
} as const;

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
  /** Lateral offset across the rail (m); narrow inline during walk, slips outward on wobble. */
  aside: number;
  /** Ankle/toe pitch (rad). */
  toePitch: number;
  /** Sideways ankle roll (rad) as the shoe slips off the round tube. */
  footRoll: number;
}

export interface TightropeMotionSample {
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
 * Presentation-only tightrope balance and inline heel-to-toe walking pose.
 * Legs keep zero length deformation so soles stay locked onto the skinny bar;
 * torso and outstretched balancing arms carry stretch, compression and rebound.
 */
export function sampleTightropeMotion(
  time: number,
  stepPhase: number,
  weight: number,
  speedRatio: number,
  wobble: number,
  slipSide: number,
  landAge: number,
  charge: number,
): TightropeMotionSample {
  const w = Math.max(0, Math.min(1, weight));
  const wb = Math.max(0, Math.min(1, wobble));
  const move = Math.max(-1, Math.min(1, speedRatio));
  const moveMag = Math.abs(move);
  const backing = move < -0.08 ? Math.min(1, (-move - 0.08) / 0.5) : 0;
  const side = slipSide < 0 ? -1 : 1;

  // Cushioned touchdown settle: quick knee/torso give, light rebound, finite settle.
  const landU = Math.max(0, Math.min(1, landAge / 0.28));
  const landGive = Math.sin(landU * Math.PI) * (1 - landU) * 1.35;
  const landRebound = landU > 0.45 ? Math.sin(((landU - 0.45) / 0.55) * Math.PI) * 0.28 : 0;

  // Calm nervous seesaw while steady; escalating frantic windmilling as balance slips.
  const swayCycle = time * Math.PI * 2 * (0.72 + 0.35 * moveMag);
  const panicCycle = time * Math.PI * 2 * 2.35;
  const sway = Math.sin(swayCycle) * (1 - wb * 0.4) + Math.sin(panicCycle) * wb * 0.95;

  // Arms stay wide like a circus tightrope walker, seesawing for counterbalance
  // and windmilling out of phase when losing balance.
  const arms: [TightropeArmPose, TightropeArmPose] = [-1, 1].map((armSign) => {
    const isRight = armSign === 1;
    const windmill = wb * Math.sin(panicCycle + (isRight ? Math.PI : 0));
    const spreadBase = 1.24 + 0.14 * landGive - 0.16 * charge;
    const seesaw = armSign * sway * (0.28 + 0.42 * wb);
    const spread = armSign * Math.max(0.55, Math.min(1.62, spreadBase + seesaw + wb * 0.22 * (armSign === side ? -0.4 : 0.6)));
    const swing =
      (-0.14 + 0.22 * Math.cos(swayCycle + (isRight ? Math.PI : 0)) * (0.45 + 0.55 * moveMag) +
        0.95 * windmill +
        0.18 * backing) *
      w;
    const elbow = -(0.26 + 0.14 * moveMag + 0.28 * wb * (0.5 + 0.5 * Math.cos(panicCycle + (isRight ? 1.4 : 0))) + 0.2 * charge) * w;
    const wrist = (0.34 + 0.22 * Math.sin(swayCycle - 0.5 + (isRight ? 1.3 : 0)) + 0.3 * wb) * w;
    return { swing, spread: spread * w, elbow, wrist };
  }) as [TightropeArmPose, TightropeArmPose];

  // Inline heel-to-toe tightrope steps: left and right feet step along the bar's
  // center line (tiny lateral stagger, never a wide straddle while walking).
  const strideLen = 0.24 * moveMag * (1 - 0.45 * wb);
  const liftPeak = (0.11 * moveMag + 0.05 * wb) * w;
  const legs: [TightropeLegTarget, TightropeLegTarget] = [0, 1].map((idx) => {
    const legSign = idx === 0 ? -1 : 1; // 0 = left, 1 = right
    const phase = stepPhase + (idx === 1 ? Math.PI : 0);
    const s = Math.sin(phase);
    const c = Math.cos(phase);
    const swingUp = Math.max(0, c);
    // One foot leads slightly even at idle (natural tightrope tandem stance).
    const idleStagger = (idx === 0 ? 0.08 : -0.08) * (1 - moveMag);
    const ahead = (s * strideLen + idleStagger) * w;
    const lift = swingUp * swingUp * liftPeak;
    // Foot slips sideways off the rounded tube as wobble climbs toward 1.
    const slipLeg = legSign === side ? 1 : 0.35;
    const aside = (legSign * 0.022 + side * wb * wb * 0.11 * slipLeg) * w;
    const toePitch = (0.08 * swingUp + 0.16 * wb * slipLeg - 0.06 * backing) * w;
    const footRoll = -side * wb * wb * 0.52 * slipLeg * w;
    return { ahead, lift, aside, toePitch, footRoll };
  }) as [TightropeLegTarget, TightropeLegTarget];

  // Pelvis sits slightly crouched for stability (deeper on touchdown/charge),
  // shifting toward the slip side as footing gives way.
  const hipDrop = (0.075 + 0.10 * landGive - 0.03 * landRebound + 0.13 * charge + 0.07 * wb * wb) * w;
  const hipAside = (sway * 0.045 + side * wb * wb * 0.14) * w;

  // Torso pitches slightly forward (more when backpedaling carefully) and tilts
  // hard into the slip during wobble while fighting back in panic.
  const spinePitch = (0.14 + 0.14 * backing + 0.18 * landGive + 0.22 * charge + 0.16 * wb) * w;
  const spineRoll = (-sway * 0.13 - side * wb * (0.44 + 0.22 * Math.sin(panicCycle))) * w;
  const spineYaw = (backing * 0.18 * side + 0.1 * Math.sin(stepPhase) * moveMag) * w;

  // Head stays level looking down along the rail, snapping down in alarm on slip.
  const headPitch = (0.24 + 0.26 * wb - 0.08 * landRebound) * w;
  const headYaw = (-backing * 0.36 * side + 0.18 * wb * Math.sin(panicCycle * 0.7)) * w;
  const headRoll = (-spineRoll * 0.55 + 0.12 * wb * Math.cos(panicCycle)) * w;

  const amplitudes = characterElasticityAmplitudes('tightrope');
  const deformations: Record<string, number> = {};
  for (const [target, part] of ELASTIC_LENGTH_CONTROLS) {
    if (!amplitudes[part]) continue; // planted legs preserve exact rail-top sole contact
    const lag = part === 2 ? 0.55 : part === 1 ? 0.28 : 0;
    const opposite = target.includes('.right.') ? Math.PI : 0;
    const pulse =
      part === 0
        ? -1.15 * landGive + 0.55 * landRebound - 0.75 * charge + 0.45 * Math.sin(swayCycle) + 0.65 * wb * Math.sin(panicCycle)
        : 0.45 * landGive + 0.55 * Math.sin(swayCycle - lag + opposite) + 0.9 * wb * Math.sin(panicCycle - lag + opposite);
    deformations[target] = 1 + amplitudes[part] * w * pulse;
  }

  return {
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

export interface RailWreckMotionSample {
  hipDrop: number;
  shudderX: number;
  shudderY: number;
  spinePitch: number;
  spineRoll: number;
  headPitch: number;
  headRoll: number;
  legSpread: number;
  legPitch: number;
  kneeFlex: number;
  anklePitch: number;
  armSwing: number;
  armSpread: number;
  elbowFlex: number;
  deformations: Record<string, number>;
}

/**
 * Hilarious cartoon straddle-crunch beat right before getting catapulted off
 * the skinny rail when re-landing on foot. Independent segment squash/stretch
 * drives the accordion crunch and spring-loaded launch rebound.
 */
export function sampleRailWreckMotion(progress: number, side: number): RailWreckMotionSample {
  const u = Math.max(0, Math.min(1, progress));
  const s = side < 0 ? -1 : 1;
  // High-frequency comic impact shudder that decays as the catapult builds.
  const shudder = Math.sin(u * Math.PI * 6) * (1 - u * 0.65);
  // Sharp crunch down on the bar (u=0..0.45), then spring-loaded shock pop (u=0.65..1).
  const crunch = Math.sin(Math.min(1, u / 0.55) * Math.PI);
  const pop = u > 0.55 ? (u - 0.55) / 0.45 : 0;

  const hipDrop = 0.46 + 0.14 * crunch - 0.24 * pop;
  const shudderX = shudder * 0.055 * s;
  const shudderY = Math.abs(shudder) * 0.035;

  // Jackknife forward on impact, then snap upright in cartoonish shock right as it springs.
  const spinePitch = 0.56 * crunch - 0.24 * pop;
  const spineRoll = s * (0.16 + 0.24 * pop + 0.1 * shudder);
  const headPitch = -0.36 - 0.14 * crunch + 0.22 * pop; // chin thrown up in cartoon shock while staying seated on neck
  const headRoll = -s * (0.18 + 0.14 * shudder);

  // Legs splayed hilariously wide on either side of the steel rail!
  const legSpread = 0.7 + 0.14 * crunch;
  const legPitch = -0.3 + 0.2 * pop;
  const kneeFlex = 0.52 + 0.34 * crunch;
  const anklePitch = 0.42;

  // Arms jerk wide in shock then flail outward as the catapult fires (keeping humeral heads seated in sockets).
  const armSwing = -0.38 * crunch - 0.62 * pop;
  const armSpread = 1.08 + 0.36 * pop + 0.14 * Math.abs(shudder);
  const elbowFlex = -(0.85 * crunch + 0.32 * (1 - pop));

  const amplitudes = characterElasticityAmplitudes('rail-wreck');
  const deformations: Record<string, number> = {};
  const elasticWave = -1.0 * crunch + 0.95 * pop;
  for (const [target, part] of ELASTIC_LENGTH_CONTROLS) {
    if (!amplitudes[part]) continue;
    const factor = part === 0 ? elasticWave : part >= 3 ? -0.55 * crunch + 0.85 * pop : 0.75 * crunch + 0.9 * pop;
    deformations[target] = 1 + amplitudes[part] * factor;
  }

  return {
    hipDrop,
    shudderX,
    shudderY,
    spinePitch,
    spineRoll,
    headPitch,
    headRoll,
    legSpread,
    legPitch,
    kneeFlex,
    anklePitch,
    armSwing,
    armSpread,
    elbowFlex,
    deformations,
  };
}
