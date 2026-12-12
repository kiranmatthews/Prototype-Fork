export const PLAYER_WALK_CLIP_ID = 'player.walk';
export const LOCOMOTION_WALK_BLEND_INPUT = 'locomotionWalkBlend';
export const LOCOMOTION_PHASE_MATCHED_IDLE = 'quaternius-phase-matched-idle-v1';
export const PLAYER_RUN_PLAYBACK_SPEED = 1.6;
export const LOCOMOTION_STOP_BLEND_SECONDS = .26;
export const LOCOMOTION_START_BLEND_SECONDS = .18;

/** The first third of the gait ramp is Walk. The remaining two thirds blend into Run. */
const WALK_END = 1 / 3;

export function locomotionWalkBlendWeight(normalizedSpeed: number): number {
  const speed = Number.isFinite(normalizedSpeed)
    ? Math.max(0, Math.min(1, normalizedSpeed))
    : 0;
  return 1 - Math.max(
    0,
    Math.min(1, (speed - WALK_END) / (1 - WALK_END)),
  );
}

/**
 * Ground travel as a fraction of full run speed. The gameplay walk sweeps
 * about 1 m per shoe at 0.75 cycles/s, or 1.5 m/s at the walk endpoint.
 * Both cadence and stride grow in the blend. A quadratic run contribution
 * fits the shoe travel and joins the walk without a change in acceleration.
 */
export function groundSpeedForGait(gait: number): number {
  const run = 1 - locomotionWalkBlendWeight(gait);
  return (gait + run * run) / 2;
}

/** Recover the same gait after physics has limited or carried the velocity. */
export function gaitForGroundSpeed(speed: number): number {
  if (speed <= WALK_END / 2) return 2 * speed;
  // Above Walk, 2 * speed = WALK_END + (1 - WALK_END) * run + run².
  const span = 1 - WALK_END;
  const run = (Math.sqrt(span * span + 4 * (2 * speed - WALK_END)) - span) / 2;
  return WALK_END + span * run;
}
