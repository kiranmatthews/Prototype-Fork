/**
 * Mid-air spin glide replay policy:
 *  - 0 (absent): legacy spinAirCorrection nudge only.
 *  - 1: spin glide engages immediately on Spin press in eligible air.
 *  - 2: spin hover/glide engages ONLY while holding Spin (normal quick taps
 *       perform an ordinary air spin with standard fall gravity).
 */
export const SPIN_GLIDE_POLICY = 2 as const;
export type SpinGlidePolicy = 1 | 2;

let policy: 0 | SpinGlidePolicy = SPIN_GLIDE_POLICY;

export function setSpinGlideReplayPolicy(value: 0 | SpinGlidePolicy): void {
  policy = value;
}

export function setLegacySpinGlideReplay(value: boolean): void {
  policy = value ? 0 : SPIN_GLIDE_POLICY;
}

export function legacySpinGlideReplay(): boolean {
  return policy < 1;
}

export function spinGlideHoldOnly(): boolean {
  return policy >= 2;
}

