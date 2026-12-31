import * as THREE from "three";
import { legacyLedgeReplay } from "./footMovementPolicy";

export interface LedgeBasis {
  nx: number;
  nz: number;
  tx: number;
  tz: number;
  skin: number;
}

export interface LedgeCatchEnvelope {
  reach: number;
  minimumAirRise: number;
  maximumRisingSpeed: number;
  nearMiss: number;
  forwardProbe: number;
  airIntoThreshold: number;
  groundedIntoThreshold: number;
}

export interface LedgeGripIntent {
  shim: number;
  away: number;
  pullingAway: boolean;
  pullingToward: boolean;
}

export const LEDGE_SHIM_INPUT_THRESHOLD = 0.25;
export const LEDGE_AWAY_INPUT_THRESHOLD = 0.55;
export const LEDGE_AWAY_DOMINANCE_MARGIN = 0.05;

export const LEDGE_CLIMB_HOLD_SECONDS = .75;
const STICK_DEADZONE = .2;
interface LedgeClimbControls {
  moveX: number; moveY: number;
  jumpHeld?: boolean; jumpPressed?: boolean;
  spinHeld?: boolean; spinPressed?: boolean;
}

/** A catch consumes its approach input. Only a new deliberate input, or a
 * continuous post-catch hold, may mantle. Raw stick direction is tracked so
 * camera turns and refitted corner normals cannot manufacture a fresh press. */
export class LedgeClimbInput {
  private x = 0;
  private y = 0;
  private jumpHeld = false;
  private spinHeld = false;
  private towardSeconds = 0;
  private jumpSeconds = 0;
  private rescueBlock: { stick: boolean; jump: boolean; spin: boolean } | null = null;

  reset(input: LedgeClimbControls = {moveX: 0, moveY: 0}, rescued = false): void {
    const length = Math.hypot(input.moveX, input.moveY);
    this.x = length > STICK_DEADZONE ? input.moveX / length : 0;
    this.y = length > STICK_DEADZONE ? input.moveY / length : 0;
    this.jumpHeld = Boolean(input.jumpHeld || input.jumpPressed);
    this.spinHeld = Boolean(input.spinHeld || input.spinPressed);
    this.towardSeconds = this.jumpSeconds = 0;
    this.rescueBlock = rescued ? { stick: length > STICK_DEADZONE, jump: this.jumpHeld, spin: this.spinHeld } : null;
  }

  /** Consume recovery mashing until the hands settle. Then each control
   * re-arms independently, so a fresh jump can climb even with the stick
   * still held. Filter before projection so the old stick cannot drop or
   * shimmy the rider either. */
  controls(input: LedgeClimbControls, settling: boolean): LedgeClimbControls {
    const block = this.rescueBlock;
    if (!block) return input;
    block.stick = (settling || block.stick) && Math.hypot(input.moveX, input.moveY) > STICK_DEADZONE;
    block.jump = (settling || block.jump) && Boolean(input.jumpHeld || input.jumpPressed);
    block.spin = (settling || block.spin) && Boolean(input.spinHeld || input.spinPressed);
    if (settling) return { moveX: 0, moveY: 0 };
    if (!block.stick && !block.jump && !block.spin) {
      this.rescueBlock = null;
      return input;
    }
    return {
      moveX: block.stick ? 0 : input.moveX, moveY: block.stick ? 0 : input.moveY,
      jumpHeld: !block.jump && input.jumpHeld, jumpPressed: !block.jump && input.jumpPressed,
      spinHeld: !block.spin && input.spinHeld, spinPressed: !block.spin && input.spinPressed,
    };
  }

  update(dt: number, input: LedgeClimbControls, pullingToward: boolean): boolean {
    const length = Math.hypot(input.moveX, input.moveY);
    const x = length > STICK_DEADZONE ? input.moveX / length : 0;
    const y = length > STICK_DEADZONE ? input.moveY / length : 0;
    // Ignore analog jitter and strength changes. A neutral/repress or a clear
    // change of direction is a new request; the camera is not an input edge.
    const freshDirection = length > STICK_DEADZONE && (this.x === 0 && this.y === 0 || x * this.x + y * this.y < .8);
    if (length <= STICK_DEADZONE || freshDirection) { this.x = x; this.y = y; }
    this.towardSeconds = pullingToward ? (freshDirection ? dt : this.towardSeconds + dt) : 0;
    this.jumpSeconds = input.jumpHeld ? this.jumpSeconds + dt : 0;
    const requested = pullingToward && (freshDirection || this.towardSeconds > LEDGE_CLIMB_HOLD_SECONDS + 1e-8)
      || Boolean(input.jumpPressed && !this.jumpHeld)
      || Boolean(input.spinPressed && !this.spinHeld)
      || this.jumpSeconds > LEDGE_CLIMB_HOLD_SECONDS + 1e-8;
    this.jumpHeld = Boolean(input.jumpHeld || input.jumpPressed);
    this.spinHeld = Boolean(input.spinHeld || input.spinPressed);
    return requested;
  }
}

/**
 * Expand the default catch gates for a level-authored 0..1 accessibility
 * assist. Zero is byte-for-byte the shipped global feel; one is the generous
 * Jungle Gate recovery envelope, still far short of bridging its route gaps.
 */
export function ledgeCatchEnvelope(
  baseReach: number,
  assistValue: number,
  out?: LedgeCatchEnvelope,
): LedgeCatchEnvelope {
  const assist = Math.min(1, Math.max(0, assistValue));
  const envelope = out ?? ({} as LedgeCatchEnvelope);
  envelope.reach = baseReach + assist * 1.4;
  envelope.minimumAirRise = 0.7 - assist * 0.25;
  envelope.maximumRisingSpeed = 1.5 + assist * 4.5;
  envelope.nearMiss = 0.14 + assist * 0.26;
  envelope.forwardProbe = 0.62 + assist * 0.3;
  envelope.airIntoThreshold = 0.2 - assist * 0.12;
  envelope.groundedIntoThreshold = 0.65 - assist * 0.2;
  return envelope;
}

/**
 * Build one horizontal ledge frame for arbitrary (including diagonal) faces.
 * `skin` is the AABB support radius along the normal plus a small air gap.
 */
export function ledgeBasis(
  normal: { x: number; z: number },
  halfX: number,
  halfZ: number,
  airGap = 0.06,
): LedgeBasis {
  const length = Math.hypot(normal.x, normal.z);
  const nx = length > 1e-6 ? normal.x / length : 0;
  const nz = length > 1e-6 ? normal.z / length : 1;
  return {
    nx,
    nz,
    tx: nz,
    tz: -nx,
    skin: Math.abs(nx) * halfX + Math.abs(nz) * halfZ + airGap,
  };
}

/**
 * Resolve one world-space stick vector in the ledge's live tangent/normal
 * frame. Corners continuously refit that frame, so one held direction can
 * temporarily project strongly onto both axes. Shimmy wins that ambiguous
 * overlap; dropping requires an outward component that is clearly dominant.
 */
export function ledgeGripIntent(
  worldX: number,
  worldZ: number,
  basis: LedgeBasis,
): LedgeGripIntent {
  const shim = Math.max(
    -1,
    Math.min(1, worldX * basis.tx + worldZ * basis.tz),
  );
  const away = Math.max(
    -1,
    Math.min(1, worldX * basis.nx + worldZ * basis.nz),
  );
  return {
    shim,
    away,
    pullingAway:
      away > LEDGE_AWAY_INPUT_THRESHOLD &&
      away > Math.abs(shim) + LEDGE_AWAY_DOMINANCE_MARGIN,
    pullingToward:
      away < -LEDGE_AWAY_INPUT_THRESHOLD &&
      -away > Math.abs(shim) + LEDGE_AWAY_DOMINANCE_MARGIN,
  };
}

/**
 * Resolve raw screen input through the camera's flattened ground frame before
 * projecting it onto an arbitrary ledge. This deliberately ignores the
 * player's course/skate axes: a hang returns before travel-zone remapping, and
 * those axes may describe board handedness or an airborne approach rather
 * than what the arrows mean on screen.
 */
export function ledgeScreenGripIntent(
  moveX: number,
  moveY: number,
  cameraForward: { x: number; z: number },
  basis: LedgeBasis,
): LedgeGripIntent {
  const length = Math.hypot(cameraForward.x, cameraForward.z);
  const fx = length > 1e-6 ? cameraForward.x / length : 0;
  const fz = length > 1e-6 ? cameraForward.z / length : -1;
  const rightX = -fz;
  const rightZ = fx;
  const intent = ledgeGripIntent(
    rightX * moveX + fx * moveY,
    rightZ * moveX + fz * moveY,
    basis,
  );
  // On a diagonal, a single up key can project equally onto the lip and
  // the inward normal. Reserve that vertical press for the pull-up. Left
  // and right can still traverse, and an ambiguous push away never drops.
  if (!legacyLedgeReplay() && Math.abs(moveX) <= LEDGE_SHIM_INPUT_THRESHOLD &&
      intent.away < -LEDGE_AWAY_INPUT_THRESHOLD && !intent.pullingToward) {
    intent.pullingToward = true;
    intent.shim = 0;
  }
  return intent;
}

/** The actual lip point beneath a hanging body centre. */
export function ledgeEdgePoint(
  out: THREE.Vector3,
  anchor: { x: number; y: number; z: number },
  basis: LedgeBasis,
): THREE.Vector3 {
  return out.set(
    anchor.x - basis.nx * basis.skin,
    anchor.y,
    anchor.z - basis.nz * basis.skin,
  );
}

/** A standing foot point `depth` inward from the lip, along -normal. */
export function ledgeLandingPoint(
  out: THREE.Vector3,
  anchor: { x: number; y: number; z: number },
  basis: LedgeBasis,
  depth: number,
  groundY: number,
): THREE.Vector3 {
  const fromAnchor = basis.skin + depth;
  return out.set(
    anchor.x - basis.nx * fromAnchor,
    groundY,
    anchor.z - basis.nz * fromAnchor,
  );
}

/** Advance a hanging body along the ledge tangent. */
export function ledgeTraversePoint(
  out: THREE.Vector3,
  anchor: { x: number; y: number; z: number },
  basis: LedgeBasis,
  distance: number,
): THREE.Vector3 {
  return out.set(
    anchor.x + basis.tx * distance,
    anchor.y,
    anchor.z + basis.tz * distance,
  );
}

/** Physics body volume for a standing or climbing foot position. */
export function ledgeBodyBox(
  out: THREE.Box3,
  feet: { x: number; y: number; z: number },
  half: { x: number; y: number; z: number },
  inset = 0.025,
): THREE.Box3 {
  const hx = Math.max(0.05, half.x - inset);
  const hz = Math.max(0.05, half.z - inset);
  out.min.set(feet.x - hx, feet.y + inset, feet.z - hz);
  out.max.set(
    feet.x + hx,
    feet.y + half.y * 2 - inset,
    feet.z + hz,
  );
  return out;
}

/** Supports ending at the foot plane are not standing-body obstructions. */
export function ledgeBlockerIntersects(
  blocker: THREE.Box3,
  body: THREE.Box3,
  footY: number,
  supportEpsilon = 0.12,
): boolean {
  return blocker.max.y > footY + supportEpsilon && blocker.intersectsBox(body);
}

/** Follow the same path for clearance and animation. A cabin vault rises
 * fully above its rim, moves the whole body inward, then settles onto the
 * lower receiver. Ordinary platform mantles retain their existing arc. */
export function ledgeClimbPoint(
  out: THREE.Vector3,
  from: THREE.Vector3,
  to: THREE.Vector3,
  lipY: number,
  progress: number,
  slopeLift = 0,
): THREE.Vector3 {
  const t = THREE.MathUtils.clamp(progress, 0, 1);
  const smooth = (v: number): number => THREE.MathUtils.smoothstep(v, 0, 1);
  // On an incline, tuck above the high side before bringing the feet
  // over, then settle to the actual foothold (which can be below the lip).
  if (slopeLift > 0) {
    const peak = Math.max(lipY, to.y) + slopeLift;
    const height = THREE.MathUtils.lerp(from.y, peak, smooth(t / .62));
    out.lerpVectors(from, to, smooth((t - .4) / .6));
    out.y = THREE.MathUtils.lerp(height, to.y, smooth((t - .64) / .36));
    return out;
  }
  const vault = to.y < lipY - 0.1;
  const rise = smooth(t / (vault ? 0.4 : 0.65));
  const inward = smooth((t - (vault ? 0.42 : 0.35)) / (vault ? 0.31 : 0.65));
  const settle = vault ? smooth((t - 0.76) / 0.24) : 0;
  const peak = vault ? lipY + 0.06 : to.y;
  return out.set(
    THREE.MathUtils.lerp(from.x, to.x, inward),
    THREE.MathUtils.lerp(THREE.MathUtils.lerp(from.y, peak, rise), to.y, settle),
    THREE.MathUtils.lerp(from.z, to.z, inward),
  );
}
