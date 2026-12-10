/** Shopify's unpowered wheel friction, in metres and seconds. */
export function parkCoastSpeed(speed: number, dt: number): number {
  const v = Math.abs(speed);
  const drag = .42 + .30 * Math.min(1, Math.max(0, 4 - v)) + .5 * Math.max(0, v - 12);
  return Math.sign(speed) * Math.max(0, v - drag * dt);
}

/** A stopped board is stood on where the ground under it stands at least this upright (about 20 degrees). */
export const PARK_STAND_NORMAL = .94;

// The original Jump on Board push track plays at 1.2x speed.
const stepOn = [[0,0],[.08,.3],[.15,1.2],[.18,2.1],[.25,2.9],[.28,3],[.44,3],[.5,3.9]] as const;
export const PARK_STEP_ON_SECONDS = .5 / 1.2;
export function parkPushSpeed(seconds: number): number {
  const t = Math.max(0, seconds) * 1.2;
  for (let i = 1; i < stepOn.length; i++) {
    const [a, lo] = stepOn[i-1], [b, hi] = stepOn[i];
    if (t <= b) return 1.2 * (lo + (hi-lo) * (t-a)/(b-a));
  }
  return 3.9 * 1.2;
}

/** Standing steering uses the original 3 m/s minimum, 1.4 m radius,
 * three-quarter grip, and 50% tightening over one second of held steer. */
export function parkPivotAngle(stick: number, held: number, dt: number): number {
  const t = Math.min(1, Math.abs(held));
  return -stick * Math.abs(stick) * (3 / 1.4) * .75 * (1 + .5*t*t*(3-2*t)) * dt;
}
