import type { CoachPad } from './watch';

/** The controls as the game reads them, with the way to call off a jump. */
export type LentPad = CoachPad & { moveAnalog?: boolean; jumpCancelled?: boolean };

/** Two pairs of hands on one controller. While the friend plays a bit, his buttons go in and the player's do not count, and neither
 *  of the two changes may leave half a jump behind: begun by one and never let go of by the other, it would pin the rider to the spot. */
export class Lending {
  private his = false;
  private jump = false;

  reset(): void { this.his = this.jump = false; }

  /** Each fixed step, before he moves. `his`: what the friend presses now, or null while the player plays. True if it went in. */
  pass(pad: LentPad, his: Readonly<CoachPad> | null): boolean {
    if (his ? !this.his && !his.jumpHeld : this.jump && !pad.jumpHeld) pad.jumpCancelled = true;
    this.his = his !== null; this.jump = his?.jumpHeld === true;
    if (his) Object.assign(pad, his, { moveAnalog: false });
    return this.his;
  }
}
