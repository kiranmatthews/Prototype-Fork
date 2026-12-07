import {Vector3} from 'three';
import {parkPivotAngle} from '../parkBoardStop';

/** The engine's own thresholds: a stick is held past a tenth of its throw,
 * and steers a standing board past a fifth. */
const HELD = .1, STEER = .2;
/** A thumb resting on the stick trembles this far without meaning a turn. */
const TREMBLE = 5 * Math.PI / 180;
/** Stick travel that brings the frame most of the way (1 - 1/e) back to the screen. */
const REREAD = 30 * Math.PI / 180;

const wrap = (angle: number) => Math.atan2(Math.sin(angle), Math.cos(angle));

/** Which way is up on the stick while BoneMan walks the park.
 *
 * Shopify's chase arm comes round behind a walker within a second. A frame
 * taken from the screen once and kept for as long as the stick is held is
 * then a quarter turn off the screen: a stick held left runs him straight up
 * it. A frame taken from the screen on every tick turns him as fast as the
 * arm can follow, 250 degrees a second, and would turn a walker pulled toward
 * the camera back round each time the arm passed behind him.
 *
 * So the stick is read against the screen when it is pressed, and again by
 * as much as it moves. Held to one side, its frame follows the screen as the
 * camera comes round, no faster than the same stick turns his standing board:
 * he keeps running to that side of the screen and circles. Held forward or
 * back it keeps its line, whatever the camera does behind him. */
export class WalkFrame {
  /** Up on the stick, flat and of unit length. */
  readonly forward = new Vector3(0, 0, -1);
  private held = false;
  /** Where the stick pointed when it was last read, as an angle from up. */
  private stick = 0;
  /** Seconds the stick has steered to one side, signed by the side. */
  private steer = 0;

  reset(): void { this.held = false; this.steer = 0; }

  /** `screen` is the camera's flat forward. He turns only while `turning`:
   * on the ground or in the water, not through a jump. */
  step(moveX: number, moveY: number, screen: Readonly<Vector3>, turning: boolean, dt: number): Vector3 {
    const forward = this.forward;
    if (Math.hypot(moveX, moveY) <= HELD) { this.reset(); return forward.copy(screen); }
    const stick = Math.atan2(moveX, moveY);
    if (!this.held) {
      this.held = true; this.stick = stick; this.steer = 0;
      return forward.copy(screen);
    }
    let yaw = Math.atan2(forward.x, forward.z);
    const toScreen = () => wrap(Math.atan2(screen.x, screen.z) - yaw);
    const moved = wrap(stick - this.stick), past = Math.abs(moved) - TREMBLE;
    if (past > 0) {
      this.stick = wrap(this.stick + Math.sign(moved) * past);
      yaw += toScreen() * (1 - Math.exp(-past / REREAD));
    }
    if (Math.abs(moveX) < STEER) this.steer = 0;
    else if (turning) {
      const side = Math.sign(moveX);
      this.steer = side * (dt + (Math.sign(this.steer) === side ? Math.abs(this.steer) : 0));
      const most = Math.abs(parkPivotAngle(moveX, this.steer, dt));
      yaw += Math.min(most, Math.max(-most, toScreen()));
    }
    return forward.set(Math.sin(yaw), 0, Math.cos(yaw));
  }
}
