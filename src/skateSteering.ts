export type SkateSteeringIntent = 'carve' | 'pullback-brake';

export interface SkateSteeringSolution {
  readonly targetX: number;
  readonly targetZ: number;
  readonly angle: number;
  readonly intent: SkateSteeringIntent;
}

const EPSILON = 1e-6;

/**
 * Transform the stick through the camera or lane, then measure its angle
 * against the direction of travel. The brake cone rotates with the board.
 */
export function solveSkateSteering(
  headingX: number,
  headingZ: number,
  screenForwardX: number,
  screenForwardZ: number,
  moveX: number,
  moveY: number,
  brakeAngle: number,
  screenBackOnly = false,
): SkateSteeringSolution {
  let sfX = Number.isFinite(screenForwardX) ? screenForwardX : 0;
  let sfZ = Number.isFinite(screenForwardZ) ? screenForwardZ : -1;
  const sfLength = Math.hypot(sfX, sfZ);
  if (sfLength <= EPSILON) {
    sfX = 0;
    sfZ = -1;
  } else {
    sfX /= sfLength;
    sfZ /= sfLength;
  }

  let hX = Number.isFinite(headingX) ? headingX : sfX;
  let hZ = Number.isFinite(headingZ) ? headingZ : sfZ;
  const headingLength = Math.hypot(hX, hZ);
  if (headingLength <= EPSILON) {
    hX = sfX;
    hZ = sfZ;
  } else {
    hX /= headingLength;
    hZ /= headingLength;
  }

  const inputX = Number.isFinite(moveX) ? moveX : 0;
  const inputY = Number.isFinite(moveY) ? moveY : 0;
  const inputLength = Math.hypot(inputX, inputY);
  if (inputLength <= EPSILON) {
    return { targetX: hX, targetZ: hZ, angle: 0, intent: 'carve' };
  }

  // screen-right is the clockwise perpendicular to screen-forward.
  const srX = -sfZ;
  const srZ = sfX;
  const targetX = (sfX * inputY + srX * inputX) / inputLength;
  const targetZ = (sfZ * inputY + srZ * inputX) / inputLength;
  const forward = targetX * hX + targetZ * hZ;
  const side = targetX * hZ - targetZ * hX;
  let angle = Math.atan2(side, forward);

  const threshold = Number.isFinite(brakeAngle)
    ? Math.max(0, Math.min(Math.PI, brakeAngle))
    : Math.PI;
  let brake = Math.abs(angle) > threshold;
  if (screenBackOnly) {
    // Old recordings braked only on a downward pull against upward travel.
    // Their exact lateral reversals took the turn through screen-forward.
    const travelForward = hX * sfX + hZ * sfZ;
    const travelRight = hX * srX + hZ * srZ;
    brake = brake && inputY < -Math.abs(inputX) && travelForward > Math.abs(travelRight);
    if (forward < -1 + EPSILON && Math.abs(side) <= EPSILON && Math.abs(travelRight) > Math.abs(travelForward))
      angle = Math.sign(travelRight) * Math.PI;
  }

  return { targetX, targetZ, angle, intent: brake ? 'pullback-brake' : 'carve' };
}
