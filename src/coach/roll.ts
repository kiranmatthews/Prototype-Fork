import type { CoachRider } from './watch';

/** The buttons this may take away for a moment. */
export interface RollPad { moveX: number; jumpHeld: boolean; jumpPressed: boolean; jumpReleased: boolean; jumpCancelled?: boolean }

/** A board that has rolled to a stop the other way pays no heed to a stick that is already down, for as long as it stays
 *  down: a rule nobody finds out by himself. So his thumb is let go for him, for a moment, and off the board goes. */
export class RollOn {
  /** Steps it has stood still against his push; steps left of the help; the way it last rolled. */
  private stood = 0;
  private left = 0;
  private way = 0;
  private x = NaN;

  reset(): void { this.stood = this.left = this.way = 0; this.x = NaN; }

  /** Each fixed step, once he has moved. */
  watch(rider: CoachRider): void {
    const dx = rider.position.x - this.x; this.x = rider.position.x;
    if (Math.abs(dx) > .02 && Math.abs(dx) < 2) this.way = Math.sign(dx);
  }

  /** Each fixed step, before he moves. */
  help(pad: RollPad, rider: CoachRider): void {
    if (this.left > 0) { this.left--; pad.jumpHeld = pad.jumpPressed = pad.jumpReleased = false; if (this.left < 2) pad.moveX = 0; return; }
    const still = rider.onBoard && rider.grounded && !rider.perched && Math.abs(rider.speed) < .15 && Math.abs(pad.moveX) > .5 && this.way * pad.moveX < 0;
    this.stood = still ? this.stood + 1 : 0;
    if (this.stood <= 12) return;
    this.stood = 0; this.left = 36;
    if (pad.jumpHeld) pad.jumpCancelled = true;
    pad.jumpHeld = pad.jumpPressed = pad.jumpReleased = false;
  }
}
