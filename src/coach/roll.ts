import type { CoachRider } from './watch';

/** The buttons this may take away for a moment. */
export interface RollPad { moveX: number; moveY: number; jumpHeld: boolean; jumpPressed: boolean; jumpReleased: boolean; jumpCancelled?: boolean }

/** A board that has rolled to a stop the other way pays no heed to a stick that is already down, for as long as it stays
 *  down: a rule nobody finds out by himself. So his thumb is let go for him, for a moment, and off the board goes. */
export class RollOn {
  /** Steps it has stood still against his push; steps left of the help; the way it last rolled. */
  private stood = 0;
  private left = 0;
  private way = 0;
  private last = NaN;
  /** The part of the stick that pushes along: right and left from the side, up and down where the way leads into the screen. */
  private stick: 'moveX' | 'moveY' = 'moveX';

  reset(): void { this.stood = this.left = this.way = 0; this.last = NaN; }

  /** Each fixed step, once he has moved. */
  watch(rider: CoachRider, sideways: boolean): void {
    const stick = sideways ? 'moveX' : 'moveY', at = sideways ? rider.position.x : -rider.position.z, moved = at - this.last;
    this.last = at;
    if (stick !== this.stick) { this.stick = stick; this.stood = this.left = this.way = 0; } else if (Math.abs(moved) > .02 && Math.abs(moved) < 2) this.way = Math.sign(moved);
  }

  /** Each fixed step, before he moves. */
  help(pad: RollPad, rider: CoachRider): void {
    const push = pad[this.stick];
    if (this.left > 0) { this.left--; pad.jumpHeld = pad.jumpPressed = pad.jumpReleased = false; if (this.left < 2) pad[this.stick] = 0; return; }
    const still = rider.onBoard && rider.grounded && !rider.perched && Math.abs(rider.speed) < .15 && Math.abs(push) > .5 && this.way * push < 0;
    this.stood = still ? this.stood + 1 : 0;
    if (this.stood <= 12) return;
    this.stood = 0; this.left = 36;
    if (pad.jumpHeld) pad.jumpCancelled = true;
    pad.jumpHeld = pad.jumpPressed = pad.jumpReleased = false;
  }
}
