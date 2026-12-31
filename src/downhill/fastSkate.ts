import { clamp, mix, smooth } from './course';
import { DOWNHILL, DownhillRide, type DownhillControls } from './ride';

let legacy = false;
export function setLegacyFastSkateReplay(value: boolean): void { legacy = value; }

/** The regular board can borrow the downhill gestures at speed. It has no road,
 * centre line, dedicated camera, checkpoint or edge rules. Units are m/s. */
export class FastSkate {
  readonly ride = new DownhillRide();
  readonly controls: DownhillControls = { steer: 0, tuck: 0, brake: false };
  /** Presentation only. Allow the joints to come back after the input is gone. */
  private recovery = 0;
  get active(): boolean { return this.recovery > 0; }
  weight = 0;
  private armed = false;
  private sampled = false;
  /** Fraction of the board's usual air resistance to apply this step. */
  get drag(): number {
    if (!this.sampled) return 1;
    return mix(1, DOWNHILL.wind[1] / DOWNHILL.wind[0], Math.min(this.ride.tuck, this.controls.tuck));
  }

  reset(): void {
    this.ride.reset();
    this.armed = this.sampled = this.controls.brake = false;
    this.weight = this.recovery = this.controls.tuck = this.controls.steer = 0;
  }

  /** Use the live charged ceiling. Small dips in speed over a seam should
   * neither pump the arms nor let a brake go. Cruise alone never qualifies. */
  ready(speed: number, cruise: number, charged: number): boolean {
    if (legacy) return false;
    const floor = Math.max(DOWNHILL.slideFrom, Math.min(cruise, charged) + 2);
    this.armed = speed >= Math.max(floor, charged * (this.armed ? .82 : .96));
    return this.armed || (this.ride.sliding && speed > DOWNHILL.slideUntil);
  }

  /** Input in the board's own frame, positive toward the nose and rider's right.
   * Steering remains the free board's. Never invent a turn for a straight brake. */
  step(dt: number, speed: number, forward: number, right: number, brake: boolean): void {
    const { controls, ride } = this;
    this.sampled = true;
    controls.brake = brake;
    controls.steer = right;
    controls.tuck = !brake && this.armed ? smooth(.6, .94, forward) : 0;
    ride.gesture(dt, controls, speed);
    if (ride.sliding) controls.tuck = 0; // let a flick finish before folding again
    ride.across = right * DOWNHILL.lock[2];
    this.weight = Math.max(controls.tuck, ride.sliding ? 1 : 0);
    if (this.weight) this.recovery = .8;
  }

  /** A tap has the road's short, light scrub. Hold to bring the normal full
   * brake in behind it so there is still room to stop on a platform. */
  brakeRate(speed: number, full: number, ramp: number): number {
    const { ride } = this;
    const held = this.controls.brake ? smooth(DOWNHILL.tap, DOWNHILL.tap + ramp, ride.slideTime) : 0;
    return mix(Math.min(full, ride.scrub(speed)), full, held);
  }

  /** Sharpen the regular carve as the board goes across the line. The tap
   * bites early. Ease off close to the stick's heading, never overshoot it. */
  turnScale(): number {
    const d = Math.max(this.ride.bite, clamp(this.ride.depth));
    return mix(1, DOWNHILL.slideHold / DOWNHILL.hold[0], d);
  }

  /** Every physics step, including jumps, grinds and early exits. */
  settle(dt: number, supported: boolean): void {
    if (!this.sampled || !supported) {
      this.armed = this.controls.brake = false;
      this.controls.tuck = this.controls.steer = this.weight = 0;
      if (this.active) this.ride.release(dt);
    }
    if (this.active && this.recovery <= dt) this.ride.reset();
    this.sampled = false;
    this.recovery = Math.max(0, this.recovery - dt);
  }
}
