import {CONST, TUNING} from '../tuning';
import type {Input} from '../input';

/** Shopify finishes the turn this long before the board lands (its `lHe`)... */
const FINISH_BEFORE = .15;
/** ...turns no faster than this (radians a second; its 360 deg/s)... */
const FASTEST = Math.PI * 2;
/** ...and stops within half a degree of the half turn. */
const DONE = Math.PI / 360;
/** Sideways drift along the coping (his metres a second) past which the
 * engine faces him along the coping itself, and would undo the turn. */
const DRIFT = 1.5;
/** The stick this far out is the player's own spin. */
const SPIN = .3;

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Shopify's half turn in a vert air, for BoneMan.
 *
 * In a vert air Shopify's skater keeps its board on the wall and turns its
 * heading half round about the wall's normal, at one steady rate that ends
 * 0.15 s before the board lands, worked out from the time it will land
 * (its `assistLandingTurn`). It comes back down the wall facing down it,
 * having turned through the air. BoneMan's engine never turns him: he faces
 * up the wall through the apex and comes down backwards, and at touchdown the
 * engine relabels the landing a fakie and swings the deck end for end in one
 * tick.
 *
 * Here his drawn heading, the engine's own presentation yaw, turns at
 * Shopify's rate over the air, the shorter way round, to face down the wall
 * into the bowl, so he arrives facing the way he will ride. (The engine faces
 * him along his horizontal travel, and the coping's hold re-seating him on the
 * first ticks of the air reads as travel: the turn is aimed at where he must
 * end, not half round from wherever that left him.) Once he faces more down
 * the wall than up it, his travel heading is reversed with him, so the
 * touchdown is read as forward and nothing is relabelled. The landing judge and the score
 * never read the drawn heading: a grab held through it is untouched, and a
 * spin of the player's own takes the turn over, the half turn made so far
 * handed to the spin, so the engine's own snap and judgement rule from there.
 * Airs too short to finish the turn, airs drifting along the coping, spine
 * crossings, exits and special grabs are left as they were. */
export class AirTurn {
  /** Turned so far this air (radians), which way, and the drawn heading it ends on. */
  private turned = 0;
  private sign = 1;
  private target = 0;
  /** This air's turn: not yet decided, turning, or given up (handed to the player, or never begun). */
  private stage: 'none' | 'turning' | 'done' = 'none';
  /** His travel heading is reversed for the turn. */
  private flipped = false;
  /** Ticks into this air. */
  private ticks = 0;
  /** Turns made, for the browser checks. */
  count = 0;

  constructor(private readonly player: unknown, private readonly crossingBusy: () => boolean) {}

  /** The time to the board landing back on the wall (s). */
  private timeToLand(): number {
    const p = this.player as any, g = TUNING.pipeAirGravity;
    return (p.vVel + Math.sqrt(Math.max(0, p.vVel * p.vVel + 2 * g * Math.max(0, p.pos.y - p.vertAnchor.y)))) / g;
  }

  /** Put the reversed travel heading back the way the engine left it. */
  private unflip(): void {
    const p = this.player as any;
    if (!this.flipped) return;
    p.axisF.negate(); p.axisL.negate();
    this.flipped = false;
  }

  /** Hand the turn so far to the player's own spin: the engine's snap and judgement take it from here. */
  private handOver(): void {
    const p = this.player as any;
    if (this.turned > 0) {
      p.visualYaw -= this.sign * this.turned;
      p.grabSpinAngle = (p.grabSpinAngle ?? 0) + this.sign * this.turned;
    }
    this.unflip();
    this.turned = 0;
    this.stage = 'done';
  }

  /** Run before the engine's step. */
  beforeStep(input: Input): void {
    const p = this.player as any, dt = CONST.fixedStep;
    const air = p.vertAir && p.pipeHang && !p.grounded && p.state === 'air' && p.freeSkate && p.airFromSkate && !p.isBailing;
    if (!air) {
      // (on the ground the engine eases what is left of the turn on at its own rate)
      this.stage = 'none'; this.turned = 0; this.flipped = false; this.ticks = 0;
      return;
    }
    this.ticks++;
    if (this.stage === 'done') return;
    const spinning = p.grabSpinAngle !== 0 || Math.abs(input.moveX) > SPIN && !p.sideOnSpinLatch;
    const crossing = this.crossingBusy() || (p.spinePoseDuration > 0 && p.spinePoseElapsed < p.spinePoseDuration);
    const drifting = Math.abs(p.vertLatVel) >= DRIFT;
    if (this.stage === 'turning' && (spinning || crossing || p.specialGrab || drifting || p.flipT > 0)) { this.handOver(); return; }
    if (this.stage === 'none') {
      // From the tick after the launch, which still carries his travel across the lip.
      if (this.ticks < 2) return;
      if (spinning || crossing || p.specialGrab || drifting || p.flipT > 0 || p.vVel <= 0) { this.stage = 'done'; return; }
      // Only where the whole half turn fits before the landing at Shopify's fastest.
      if (this.timeToLand() - FINISH_BEFORE < Math.PI / FASTEST) { this.stage = 'done'; return; }
      // Facing down the wall: the engine's drawn heading for travel into the bowl.
      this.target = wrap(Math.atan2(p.vertNormal.x, p.vertNormal.z) - Math.PI);
      const away = wrap(this.target - p.visualYaw);
      this.sign = away >= 0 ? 1 : -1;
      this.stage = 'turning';
      this.count++;
    }
    // What is left of the turn, the chosen way round.
    let left = wrap(this.target - p.visualYaw) * this.sign;
    if (left < 0) left += Math.PI * 2;
    if (left < DONE || left > Math.PI * 2 - DONE) return;
    const step = Math.min(left * Math.min(1, dt / Math.max(this.timeToLand() - FINISH_BEFORE, .05)), FASTEST * dt);
    this.turned += step;
    p.visualYaw += this.sign * step;
    if (!this.flipped && left - step < Math.PI / 2) { p.axisF.negate(); p.axisL.negate(); this.flipped = true; }
  }

  /** The turn so far this air (radians), for the browser checks. */
  get angle(): number { return this.turned; }
}
