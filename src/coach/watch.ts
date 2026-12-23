// WHAT THE PLAYER'S HANDS JUST DID. The coach never guesses: every jump is remembered from take-off to landing
// with each button pressed on the way, when, and for how long, so a correction can be about the thing that
// actually happened. Plain numbers on the fixed step. No DOM, no audio, no Three.

/** What the coach may see of the rider (player.ts keeps it: `coachRider`). Read only. */
export interface CoachRider {
  readonly position: { readonly x: number; readonly y: number; readonly z: number };
  /** 'ride' on the ground (walking or rolling), 'air', 'grind', 'hang' from a ledge, 'dead', 'finished' … */
  readonly state: string;
  readonly grounded: boolean;
  readonly onBoard: boolean;
  /** Floating above a pipe's lip. */
  readonly vertAir: boolean;
  /** Standing on a pipe's lip with the board under him, waiting to drop in. */
  readonly perched: boolean;
  readonly slamming: boolean;
  readonly spinning: boolean;
  readonly sliding: boolean;
  readonly crouching: boolean;
  /** This air's second jump is spent. */
  readonly doubled: boolean;
  /** Down after a wipeout. */
  readonly tumbling: boolean;
  /** Walking along a rail he landed on without Grind. */
  readonly tiptoeing: boolean;
  /** Stopped on the board with the stick against it: that stick pushes nothing until it has been let go. */
  readonly stalled: boolean;
  readonly speed: number;
  readonly verticalSpeed: number;
  /** Spine transfers so far. */
  readonly transfers: number;
  /** The grind's balance needle, -1..1. */
  readonly balance: number;
  /** How much of the hold that puts him on the board is done, 0..1. */
  readonly mounting: number;
  readonly boxes: number;
}

/** The controls this step, as the game itself reads them (input.ts is one of these). */
export interface CoachPad {
  moveX: number; moveY: number;
  jumpHeld: boolean; jumpPressed: boolean; jumpReleased: boolean;
  grabHeld: boolean; grabPressed: boolean;
  spinHeld: boolean; spinPressed: boolean;
  grindHeld: boolean; grindPressed: boolean;
}
export const NO_PAD: Readonly<CoachPad> = Object.freeze({ moveX: 0, moveY: 0, jumpHeld: false, jumpPressed: false, jumpReleased: false,
  grabHeld: false, grabPressed: false, spinHeld: false, spinPressed: false, grindHeld: false, grindPressed: false });

/** What a pair of thumbs is doing: the stick along the way and across it, and the buttons held. */
export interface Thumbs { along?: number; across?: number; jump?: boolean; grab?: boolean; spin?: boolean; grind?: boolean }
/** Thumbs as the controls they press, with the edges a held button makes against the step before. */
export function thumbsToPad(t: Thumbs, sideways: boolean, before: Readonly<CoachPad>): CoachPad {
  const along = t.along ?? 0, across = t.across ?? 0, jump = !!t.jump, grab = !!t.grab, spin = !!t.spin, grind = !!t.grind;
  return { moveX: sideways ? along : across, moveY: sideways ? across : along,
    jumpHeld: jump, jumpPressed: jump && !before.jumpHeld, jumpReleased: !jump && before.jumpHeld,
    grabHeld: grab, grabPressed: grab && !before.grabHeld, spinHeld: spin, spinPressed: spin && !before.spinHeld, grindHeld: grind, grindPressed: grind && !before.grindHeld };
}

export type Button = 'jump' | 'grab' | 'spin' | 'grind';
export const BUTTONS: readonly Button[] = ['jump', 'grab', 'spin', 'grind'];

export interface Press { button: Button; /** Seconds after take-off. */ at: number; /** How long, so far. */ held: number; down: boolean }

/** One trip through the air, from the feet (or wheels) leaving to their coming down. */
export interface Air {
  board: boolean;
  /** He was launched off a pipe's wall and hangs above its lip. */
  lip: boolean;
  x0: number; y0: number; z0: number;
  t: number;
  /** The highest his feet got above where they left. */
  top: number;
  /** Seconds after take-off when he stopped rising. */
  topAt: number;
  /** Share of the time the stick was pushed along the way. */
  pushed: number;
  presses: Press[];
  doubled: boolean; slammed: boolean; spun: boolean;
  /** A jump (or pop) made it, rather than walking off an edge. */
  jumped: boolean;
  /** How it ended. */
  end: 'ground' | 'ledge' | 'rail' | 'tumble' | null;
  x1: number; y1: number; z1: number;
}

interface Held { down: boolean; for: number; presses: number; /** Seconds since it was last let go. */ since: number; /** How long the last finished press lasted. */ last: number }

export class CoachWatch {
  /** Metres he has gone the right way: along -Z on the beach, along +X in the side view. */
  readonly buttons: Record<Button, Held> = { jump: held(), grab: held(), spin: held(), grind: held() };
  /** The stick, along the way (+1 is on) and across it. */
  along = 0; across = 0;
  /** Seconds the stick has been pushed the right way, and seconds with nothing touched at all. */
  pushing = 0; idle = 0;
  /** On the very step that somebody comes back to the controls: how long they had been left alone. */
  woke = 0;
  /** Metres a second he is going up, whatever he is on. */
  climb = 0;
  /** Seconds without getting any further. (Three metres to and fro in front of something is not getting anywhere.) */
  stuck = 0;
  /** Seconds of that with the stick held the right way: he is up against something. */
  get jammed(): number { return this.rolls ? 0 : Math.min(this.stuck, this.pushing); }
  /** Presses of late, forgotten in a second or two: two for a double jump, three and more for somebody who just hammers. */
  hammer = 0;
  air: Air | null = null;
  /** The last finished trip through the air, and how many there have been. */
  lastAir: Air | null = null; airs = 0;
  /** Seconds since that one ended. */
  sinceAir = 99;
  /** Seconds on his feet, on his wheels, and in the state he is in. */
  onFeet = 0; rolling = 0; inState = 0;
  mounts = 0; dismounts = 0; tumbles = 0; spins = 0; slams = 0; jumps = 0; doubles = 0; grinds = 0; transfers = 0; slides = 0;
  /** Boxes broken since the watch began, and seconds since the last one. */
  boxes = 0; sinceBox = 99;
  sideways = false;
  private was = { board: false, spinning: false, slamming: false, doubled: false, sliding: false, tumbling: false, state: '', transfers: 0, boxes: 0, vert: false };
  private ref = 0;
  private rolls = false;
  private lastY = 0;
  private started = false;
  /** Where along the way he last stood or rolled on the level: which of two pools he is in, whatever wall he is on now. */
  level = 0;

  /** `sideways`: the course runs along +X here. */
  step(dt: number, rider: CoachRider, pad: CoachPad, sideways: boolean): void {
    const { was } = this, p = rider.position;
    if (!this.started) { this.started = true; was.board = rider.onBoard; was.transfers = rider.transfers; was.boxes = rider.boxes; this.ref = sideways ? p.x : -p.z; this.lastY = p.y; }
    this.climb = (p.y - this.lastY) / dt; this.lastY = p.y;
    if (sideways !== this.sideways) { this.sideways = sideways; this.ref = sideways ? p.x : -p.z; }
    this.along = sideways ? pad.moveX : pad.moveY; this.across = sideways ? pad.moveY : pad.moveX;
    let touched = Math.hypot(pad.moveX, pad.moveY) > .2;
    this.hammer *= Math.exp(-dt / 1.5);
    for (const name of BUTTONS) {
      const b = this.buttons[name], down = pad[`${name}Held`];
      if (pad[`${name}Pressed`]) { b.presses++; b.for = 0; b.last = 0; this.hammer++; }
      if (down) { b.for += dt; touched = true; } else if (b.down) { b.last = b.for; b.for = 0; b.since = 0; } else b.since += dt;
      b.down = down;
    }
    this.woke = touched ? this.idle : 0; this.idle = touched ? 0 : this.idle + dt;
    this.pushing = this.along > .4 ? this.pushing + dt : 0; this.rolls = rider.onBoard && Math.abs(rider.speed) > 1;
    const way = sideways ? p.x : -p.z;
    if (rider.grounded && Math.abs(this.climb) < 1.5) this.level = way;
    if (way > this.ref + .8) { this.ref = way; this.stuck = 0; } else { this.ref = Math.min(this.ref, way + 3); this.stuck += dt; }

    this.inState = rider.state === was.state ? this.inState + dt : 0;
    const landed = rider.grounded || rider.state === 'hang' || rider.state === 'grind';
    if (rider.onBoard) { this.rolling += dt; this.onFeet = 0; } else { this.onFeet += dt; this.rolling = 0; }
    if (rider.onBoard && !was.board) this.mounts++;
    if (!rider.onBoard && was.board) this.dismounts++;
    if (rider.tumbling && !was.tumbling) this.tumbles++;
    if (rider.spinning && !was.spinning) this.spins++;
    if (rider.slamming && !was.slamming) this.slams++;
    if (rider.sliding && !was.sliding) this.slides++;
    if (rider.doubled && !was.doubled) this.doubles++;
    if (rider.state === 'grind' && was.state !== 'grind') this.grinds++;
    this.transfers += Math.max(0, rider.transfers - was.transfers);
    this.boxes += Math.max(0, rider.boxes - was.boxes); this.sinceBox = rider.boxes > was.boxes ? 0 : this.sinceBox + dt;

    this.sinceAir += dt;
    if (this.air) this.fly(dt, rider, pad);
    // A pipe's wall gives him back to the air at its lip: that hang is a trip of its own.
    if (this.air && !this.air.lip && rider.vertAir && !was.vert) this.land(rider, 'ground');
    if (!this.air && !landed && rider.state === 'air') this.take(rider, pad);
    else if (this.air && (landed || rider.tumbling)) this.land(rider, rider.tumbling ? 'tumble' : rider.state === 'hang' ? 'ledge' : rider.state === 'grind' ? 'rail' : 'ground');

    Object.assign(was, { board: rider.onBoard, spinning: rider.spinning, slamming: rider.slamming, doubled: rider.doubled, sliding: rider.sliding,
      tumbling: rider.tumbling, state: rider.state, transfers: rider.transfers, boxes: rider.boxes, vert: rider.vertAir });
  }

  /** The first press of a button in this air (or the last one), if there was one. */
  static press(air: Air | null, button: Button, after = 0): Press | null { return air?.presses.find(p => p.button === button && p.at >= after) ?? null; }

  /** A fresh start: nothing carried over a respawn. */
  reset(): void {
    this.air = null; this.lastAir = null; this.idle = this.stuck = this.pushing = 0; this.started = false;
  }

  private take(rider: CoachRider, pad: CoachPad): void {
    const p = rider.position, jump = this.buttons.jump;
    this.air = { board: rider.onBoard, lip: rider.vertAir, x0: p.x, y0: p.y, z0: p.z, t: 0, top: 0, topAt: 0, pushed: 0, presses: [], doubled: false, slammed: false, spun: false,
      jumped: pad.jumpReleased || jump.since < .12 || rider.verticalSpeed > 3, end: null, x1: 0, y1: 0, z1: 0 };
    // Buttons already down when he leaves are part of the attempt: a held Grind catches the log.
    for (const button of BUTTONS) if (this.buttons[button].down) this.air.presses.push({ button, at: 0, held: this.buttons[button].for, down: true });
    if (this.air.jumped && !rider.onBoard) this.jumps++;
  }

  private fly(dt: number, rider: CoachRider, pad: CoachPad): void {
    const air = this.air!, p = rider.position;
    air.t += dt;
    if (this.along > .4) air.pushed += dt;
    const height = p.y - air.y0;
    if (height > air.top + 1e-4) { air.top = height; air.topAt = air.t; }
    for (const button of BUTTONS) {
      if (pad[`${button}Pressed`]) air.presses.push({ button, at: air.t, held: 0, down: true });
      for (let i = air.presses.length - 1; i >= 0; i--) {
        const press = air.presses[i];
        if (press.button !== button) continue;
        if (press.down) { if (pad[`${button}Held`]) press.held += dt; else press.down = false; }
        break;
      }
    }
    air.doubled ||= rider.doubled; air.slammed ||= rider.slamming; air.spun ||= rider.spinning;
  }

  private land(rider: CoachRider, end: NonNullable<Air['end']>): void {
    const air = this.air!, p = rider.position;
    Object.assign(air, { end, x1: p.x, y1: p.y, z1: p.z, pushed: air.t > 0 ? air.pushed / air.t : 0 });
    this.lastAir = air; this.air = null; this.airs++; this.sinceAir = 0;
  }
}

function held(): Held { return { down: false, for: 0, presses: 0, since: 9, last: 0 }; }
