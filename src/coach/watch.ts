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
  /** The deck is turning over under him, and how (skateTricks.ts). */
  readonly flipping: boolean;
  readonly flip: string;
  /** A hand is on the deck, or still coming back from it, and where. */
  readonly grabbing: boolean;
  readonly grab: string;
  /** Tricks in the air so far: finished in time, finished too late, turns landed, and the degrees of the last one. */
  readonly tricks: Readonly<{ flips: number; lateFlips: number; grabs: number; lateGrabs: number; turns: number; turned: number }>;
  /** Times he has jumped off the board in the air. */
  readonly ejects: number;
  /** Times an enemy has knocked him back. */
  readonly bumps: number;
  /** Times a trampoline has thrown him up. */
  readonly launches: number;
  /** Enemies beaten, and whether one of them was jumped on. */
  readonly beaten: number;
  readonly squashed: boolean;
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
  /** He was launched off a pipe's wall and hangs above its lip. `crossed`: he came down on the other side of it. */
  lip: boolean; crossed: boolean;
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
  /** A trampoline threw him up, and he had slammed into it. (From one bounce to the next is a trip of its own.) */
  flung: boolean;
  /** The deck's last flip and the last grab of this air ('' for none), and whether each was over before he landed. */
  flip: string; flipped: boolean; grab: string; grabbed: boolean;
  /** Degrees he had turned when he landed on the board, and whether he came down without it. */
  turned: number; ejected: boolean;
  /** A jump (or pop) made it, rather than walking off an edge or a trampoline. */
  jumped: boolean;
  /** How it ended. */
  end: 'ground' | 'ledge' | 'rail' | 'tumble' | null;
  x1: number; y1: number; z1: number;
}

/** Seconds in the air from which on a jump with the board is a flight: rolling over the end of a ramp makes .6 of them. */
export const LEAP = .85;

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
  /** What he has done in this run, and how often. The last four are done on the board: long flights, flips and grabs that were over in time, and jumping off it in the air. */
  mounts = 0; spins = 0; jumps = 0; doubles = 0; grinds = 0; transfers = 0; slides = 0; leaps = 0; flips = 0; grabs = 0; ejects = 0;
  /** Where along the way he was last on a rail. */
  railed = -Infinity;
  /** Boxes broken since the watch began, and seconds since the last one. */
  boxes = 0; sinceBox = 99;
  /** Seconds since an enemy knocked him back. */
  sinceBump = 99;
  sideways = false;
  private was = { board: false, spinning: false, doubled: false, sliding: false, state: '', transfers: 0, boxes: 0, bumps: 0, launches: 0, vert: false };
  /** How many tricks he had done when he took off. */
  private before = { flips: 0, grabs: 0, turns: 0, ejects: 0, transfers: 0 };
  private ref = 0;
  private rolls = false;
  private lastY = 0;
  private started = false;
  private knocked = false;
  /** Where along the way he last stood or rolled on the level: which of two pools he is in, whatever wall he is on now. */
  level = 0;

  /** `sideways`: the course runs along +X here. */
  step(dt: number, rider: CoachRider, pad: CoachPad, sideways: boolean): void {
    const { was } = this, p = rider.position;
    if (!this.started) { this.started = true; was.board = rider.onBoard; was.transfers = rider.transfers; was.boxes = rider.boxes; was.bumps = rider.bumps; was.launches = rider.launches; this.ref = sideways ? p.x : -p.z; this.lastY = p.y; }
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
    if (rider.spinning && !was.spinning) this.spins++;
    if (rider.sliding && !was.sliding) this.slides++;
    // (Knocked back by an enemy he is in the air without having jumped, and his second jump is spent: neither is something he can do now.)
    this.sinceBump = rider.bumps > was.bumps ? 0 : this.sinceBump + dt;
    if (rider.bumps > was.bumps) this.knocked = true;
    if (rider.doubled && !was.doubled && !this.knocked) this.doubles++;
    if (rider.state === 'grind') { this.railed = way; if (was.state !== 'grind') this.grinds++; }
    this.transfers += Math.max(0, rider.transfers - was.transfers);
    this.boxes += Math.max(0, rider.boxes - was.boxes); this.sinceBox = rider.boxes > was.boxes ? 0 : this.sinceBox + dt;

    this.sinceAir += dt;
    if (this.air) this.fly(dt, rider, pad);
    // A pipe's wall gives him back to the air at its lip: that hang is a trip of its own.
    if (this.air && !this.air.lip && rider.vertAir && !was.vert) this.land(rider, 'ground');
    const slammed = this.air?.slammed === true, thrown = rider.launches > was.launches;
    if (this.air && thrown) this.land(rider, 'ground');
    if (!this.air && !landed && rider.state === 'air') { this.take(rider, pad, thrown); this.air!.flung = thrown && slammed; }
    else if (this.air && (landed || rider.tumbling)) this.land(rider, rider.tumbling ? 'tumble' : rider.state === 'hang' ? 'ledge' : rider.state === 'grind' ? 'rail' : 'ground');
    if (landed && rider.bumps === was.bumps) this.knocked = false; // (after that: the step he lands in is still part of it)

    Object.assign(was, { board: rider.onBoard, spinning: rider.spinning, doubled: rider.doubled, sliding: rider.sliding, state: rider.state,
      transfers: rider.transfers, boxes: rider.boxes, bumps: rider.bumps, launches: rider.launches, vert: rider.vertAir });
  }

  /** The first press of a button in this air (or the last one), if there was one. */
  static press(air: Air | null, button: Button, after = 0): Press | null { return air?.presses.find(p => p.button === button && p.at >= after) ?? null; }
  /** How often a button was pressed in this air. */
  static presses(air: Air, button: Button): number { return air.presses.reduce((n, p) => n + +(p.button === button && p.at > 0), 0); }

  /** A fresh start: nothing carried over a respawn. */
  reset(): void {
    this.air = null; this.lastAir = null; this.idle = this.stuck = this.pushing = 0; this.sinceBump = 99; this.started = false;
  }

  /** The whole run again: nothing has been done in it yet. */
  again(): void { this.reset(); this.mounts = this.spins = this.jumps = this.doubles = this.grinds = this.transfers = this.slides = this.leaps = this.flips = this.grabs = this.ejects = this.boxes = 0; this.railed = -Infinity; }

  private take(rider: CoachRider, pad: CoachPad, thrown = false): void {
    const p = rider.position, jump = this.buttons.jump, { flips, grabs, turns } = rider.tricks;
    this.before = { flips, grabs, turns, ejects: rider.ejects, transfers: rider.transfers };
    this.air = { board: rider.onBoard, lip: rider.vertAir, crossed: false, x0: p.x, y0: p.y, z0: p.z, t: 0, top: 0, topAt: 0, pushed: 0, presses: [], doubled: false, slammed: false, spun: false, flung: false, flip: '', flipped: false, grab: '', grabbed: false, turned: 0, ejected: false,
      jumped: !this.knocked && !thrown && (pad.jumpReleased || jump.since < .12 || rider.verticalSpeed > 3), end: null, x1: 0, y1: 0, z1: 0 };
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
    air.doubled ||= rider.doubled && !this.knocked; air.slammed ||= rider.slamming; air.spun ||= rider.spinning;
    if (rider.flipping) air.flip = rider.flip;
    if (rider.grabbing) air.grab = rider.grab;
    this.trick(rider, air);
  }

  private trick(rider: CoachRider, air: Air): void {
    const { before } = this, { flips, grabs, turns, turned } = rider.tricks;
    air.flipped ||= flips > before.flips; air.grabbed ||= grabs > before.grabs; air.crossed ||= rider.transfers > before.transfers;
    if (!air.ejected && rider.ejects > before.ejects) { air.ejected = true; this.ejects++; }
    if (turns > before.turns) air.turned = turned;
  }

  private land(rider: CoachRider, end: NonNullable<Air['end']>): void {
    const air = this.air!, p = rider.position;
    this.trick(rider, air); // (what was still turning is settled as he lands)
    Object.assign(air, { end, x1: p.x, y1: p.y, z1: p.z, pushed: air.t > 0 ? air.pushed / air.t : 0 });
    if (air.board && !air.lip && end !== 'tumble') { this.leaps += +(air.t >= LEAP); this.flips += +air.flipped; this.grabs += +air.grabbed; }
    this.lastAir = air; this.air = null; this.airs++; this.sinceAir = 0;
  }
}

function held(): Held { return { down: false, for: 0, presses: 0, since: 9, last: 0 }; }
