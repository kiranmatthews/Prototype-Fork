import { MathUtils } from 'three';
import type { LadderGrip } from '../ladder';
import { riggingFoot, riggingPlant } from './ladderRigging';

const { clamp, lerp, smoothstep } = MathUtils;
export const pulse = (t: number, start: number, peak: number, end: number) =>
  smoothstep(t, start, peak) - smoothstep(t, peak, end);

export function climbPhase(grip: LadderGrip, side: number, hand: boolean, stride = grip.stride): number {
  // Zero to one reaches. One to two bears weight. Match the high knee
  // at the lip even when the distance from the floor is an odd rung count.
  const high = (side === grip.leadingSide) !== hand;
  const { count } = grip.ladder;
  const row = Math.min(stride, count - 2), base = Math.floor(row);
  // Retain the original fraction. Adding a large rung count can round
  // it up to the next bar one tick before the supporting pair changes.
  return (base + count + Number(high)) % 2 + (row - base);
}

interface Hold {
  row: number;
  across: number;
  lift: number;
  sole?: number; // Boot position on the ratline. Keep across for the next stride.
}

// The glove hooks first, before the boot clears the rung. Going down
// the same arc puts the scouting shoe in front of the lowering hand.
function transfer(u: number, hand: boolean): number {
  return hand ? smoothstep(u, .02, .675) : smoothstep(u, .115, .94);
}

function climbHold(grip: LadderGrip, side: number, hand: boolean, stride: number): Hold {
  const u = climbPhase(grip, side, hand, stride);
  const { count } = grip.ladder;
  const low = Math.round(Math.min(stride, count - 2) - u) + (hand ? 2 : 0);
  const high = Math.min(low + 2, count);
  if (grip.ladder.rigging) {
    // Close the toe just before the other glove peels off. Even a
    // diagonal turn right on the bar keeps a whole pair in contact.
    const reach = hand ? smoothstep(u, .045, .83) : smoothstep(u, .105, .954);
    return {
      row: lerp(low, high, reach),
      across: grip.across,
      lift: hand ? pulse(u, .04, .35, .89) : pulse(u, .05, .49, .96),
    };
  }
  const hook = hand ? pulse(u, .305, .615, .845) : pulse(u, .65, .858, .995);
  return {
    row: lerp(low, high, transfer(u, hand)) + (hand ? .287 : .065) * hook,
    across: grip.across,
    lift: hand ? pulse(u, 0, .29, .845) : smoothstep(u, .042, .335) * (1 - smoothstep(u, .64, .96)),
  };
}

interface Pair { hand: Hold; foot: Hold }

// Finish an interrupted step from the grip and toe actually in flight.
// On a reversal the remaining interval runs to the other end of the
// stride. Neither the glove nor the boot has to catch up in a few ticks.
interface Stop extends Pair { row: number; age: number }

function interruptedStep(stop: Stop, row: number, hand: boolean, ladder: LadderGrip['ladder']): Hold {
  const { count, rigging } = ladder;
  const from = hand ? stop.hand : stop.foot;
  const base = Math.floor(stop.row), phase = stop.row - base;
  const low = base + (hand ? 2 : 0);
  const k = smoothstep(stop.age, 0, hand ? .185 : .235);
  // A glove can catch overhead. A boot needs the belt to be nearly
  // level with the next rung first. Pick from the body position, since
  // a second tap may find the hand still finishing an earlier release.
  // On a net the resting toe can become the next sideways support.
  // Leave enough runway for the rate limit below to reach a whole row.
  const early = hand ? .29 : rigging ? .32 : .34;
  const late = hand ? .55 : rigging ? .70 : .665;
  const peg = phase < early ? 0 : phase > late ? 2 : 1;
  const rest = lerp(from.row, Math.min(count, low + peg), k);
  const delta = row - stop.row;
  const end = Math.min(count, low + (delta < 0 ? 0 : 2));
  const span = Math.max(.0001, delta < 0 ? phase : 1 - phase);
  const u = Math.abs(delta) / span;
  const lift = from.lift * (1 - k), clear = Math.min(1, Math.abs(end - rest), span * 1.85);
  const ease = lerp(smoothstep(u, 0, 1), u, smoothstep(Math.abs(end - rest) / span, 2.7, 4.2));
  const t = row - base, rate = hand ? 4.45 : 3.55;
  const off = hand || rigging ? .42 : .53;
  return {
    row: clamp(lerp(rest, end, ease), Math.min(count, low + 2) - (1 - t) * rate, low + t * rate),
    lift: Math.min(lerp(lift, Math.max(lift, clear), smoothstep(u, 0, .42))
      * (1 - smoothstep(u, off, 1)), 5 * t, 5 * (1 - t)),
    across: from.across,
  };
}

function crossStep(u: number, hand: boolean): number {
  return hand ? smoothstep(u, 0, .91) : lerp(smoothstep(u, .035, 1), u, .51);
}

/** The open net has no single stride coordinate. Keep a diagonal pair
 * planted in rope coordinates while the other changes rows, columns or
 * both. Only the free pair follows a turn. Finish the step even if input
 * stops so both grips can close. Simulation owns this, never render time. */
export class LadderTraverse {
  readonly brace = { power: 0, relax: 0, look: 0, lean: 0 };
  private pairs?: [Pair, Pair];
  private moving = 1;
  private start?: Pair;
  private goalX = 0;
  private goalHand = 0;
  private goalFoot = 0;
  private goalSole = 0;
  private arc = { hand: 0, foot: 0 };
  private gaze = 0;
  private age = 0;
  private phase = 1;
  private seconds = 0;
  private lastX?: number;
  private lastRow?: number;
  private pauseAge = 0;
  private stop?: Stop;
  get rest(): number { return smoothstep(this.pauseAge, .025, .235); }

  hold(grip: LadderGrip, side: number, hand: boolean, stride = grip.stride): Hold {
    const pair = this.pairs?.[Number((side === 1) === hand)];
    if (pair) return hand ? pair.hand : pair.foot;
    if (this.stop && climbPhase(grip, side, hand, stride) < 1)
      return interruptedStep(this.stop, stride, hand, grip.ladder);
    return climbHold(grip, side, hand, stride);
  }

  /** On a sudden reversal, follow the last planted shoe or high glove
   * until the opposite pair can take that weight. Units are rung spacings. */
  verticalBias(row: number): number {
    if (!this.pairs) return 0;
    const [a, b] = this.pairs;
    const high = Math.max(a.hand.row, b.hand.row) - 3.14;
    const low = Math.min(a.foot.row, b.foot.row);
    // Settle into bent knees when both shoes use the same ratline.
    const bend = .215 * (1 - smoothstep(Math.abs(a.foot.row - b.foot.row), 0, 1));
    const bias = Math.max(0, high - row) - 1.2 * Math.max(0, row - low + bend);
    return smoothstep(this.age, 0, .15) * clamp(bias, -.91, .72);
  }

  get centre(): number | undefined {
    if (!this.pairs) return;
    const [a, b] = this.pairs;
    return .18 * (a.hand.across + b.hand.across) + .32 * (a.foot.across + b.foot.across);
  }

  get look(): number { return this.gaze; }
  get active(): boolean { return !!this.pairs; }
  get reach(): number { return this.pairs ? this.moving * pulse(this.phase, 0, .45, 1) : 0; }

  // A glove reaches up to the next rope. The opposite shoe steps on
  // the rope nearest the feet, including the bottom edge of the net.
  // Keep each choice through a small reversal near the half-row. A turn
  // cannot strand a glove four ropes above the last planted shoe.
  private aimRows(row: number, count: number, support: Pair, first: boolean): void {
    const hand = support.hand.row, foot = support.foot.row;
    // Never split either pair across two gaps. On a fast traverse
    // step to the adjacent rope rather than skipping over one as well.
    const start = this.start!;
    const h = Math.round(start.hand.row), f = start.foot.row;
    const span = this.seconds < .21 ? 1 : 2;
    if (first || Math.abs(row - this.goalFoot) > .61)
      this.goalFoot = clamp(Math.round(row), Math.max(0, hand - 3, foot - 1, Math.ceil(f - 1.02)),
        Math.min(count - 2, foot + 1, Math.floor(f + 1.02)));
    if (first || Math.abs(row + 2.59 - this.goalHand) > .61)
      this.goalHand = clamp(Math.round(row + 2.59), Math.max(2, hand - 1, h - span),
        Math.min(count, foot + 3, hand + 1, h + span));
  }

  step(grip: LadderGrip, dt: number): void {
    if (dt <= 0) return;
    // Let the eyes get ahead of the weight transfer on a reversal.
    // On cancel, release the held pose instead of playing it backwards.
    const b = this.brace;
    b.look = MathUtils.damp(b.look, grip.aim, 27, dt);
    b.lean = MathUtils.damp(b.lean, b.look, 17, dt);
    if (grip.charge < b.power) b.relax += dt;
    if (grip.charge >= b.power || b.relax >= .2) {
      b.power = grip.charge;
      b.relax = 0;
    }
    const { across, ladder } = grip;
    const row = Math.min(grip.stride, ladder.count - 2);
    const previousX = this.lastX ?? grip.caughtAcross;
    const vx = (across - previousX) / dt;
    const previousRow = this.lastRow ?? Math.min(grip.caughtStride, ladder.count - 2);
    const vy = (row - previousRow) / dt;
    this.lastX = across;
    this.lastRow = row;
    const still = grip.direction === 0 && Math.abs(vx) < .001 && grip.mount === 1 && grip.pull === 0;
    this.pauseAge = clamp(this.pauseAge + (still ? dt : -dt), 0, .235);
    if (!ladder.rigging || (!this.pairs && Math.abs(vx) < .001)) {
      if (this.stop && (Math.floor(row) !== Math.floor(this.stop.row) || grip.pull > 0 || grip.mount < 1))
        this.stop = undefined;
      if (still && row > Math.floor(row)) {
        if (!this.stop || this.stop.row !== row) {
          const side = climbPhase(grip, 1, true) < 1 ? 1 : -1;
          this.stop = { row, age: 0, hand: this.hold(grip, side, true), foot: this.hold(grip, -side, false) };
        }
        this.stop.age += dt;
      }
      return;
    }
    this.gaze += (grip.crossIntent - this.gaze) * (1 - Math.exp(-23 * dt));

    // A straight climb keeps the same reversible gait as a narrow ladder.
    // Start from those exact holds on the first sideways step, mid-air or
    // mid-stride. Retain the planted glove even if the stick reverses.
    const canStep = grip.mount === 1 && grip.pull === 0;
    const first = !this.pairs;
    if (!this.pairs) {
      if (!canStep || Math.abs(vx) < .001) return;
      const pair = (side: number): Pair => {
        const hand = this.hold(grip, side, true, previousRow), foot = this.hold(grip, -side, false, previousRow);
        hand.across = foot.across = previousX;
        foot.sole = riggingFoot(ladder, previousX, -side, foot.lift);
        return { hand, foot };
      };
      this.pairs = [pair(-1), pair(1)];
      this.stop = undefined;
      this.moving = climbPhase(grip, 1, true, previousRow) < 1 ? 1 : -1;
      if (this.pairs.every(p => !p.hand.lift && !p.foot.lift)) this.moving = Math.sign(vx);
    }
    let free = this.pairs[Number(this.moving === 1)];
    let support = this.pairs[Number(this.moving !== 1)];
    this.age += dt;
    if (this.phase >= 1) {
      if (!canStep) return;
      const next = row + vy * .27;
      const settled = (pair: Pair) => Math.abs(across + vx * .13 - pair.hand.across) < .13 &&
        Math.abs(next - pair.foot.row) < .55 && Math.abs(Math.min(ladder.count, next + 2.59) - pair.hand.row) < .55;
      if (!first && settled(free)) {
        if (settled(support)) return;
        this.moving = -this.moving;
        [free, support] = [support, free];
      }
      this.start = { hand: { ...free.hand }, foot: { ...free.foot } };
      // A full pair takes just under a cell. Keep a quicker cadence
      // when the stick turns up and a shoe is still on the lower row.
      const behind = Math.sign(vy) * (row - free.foot.row);
      const step = Math.min(.33, ladder.cellWidth / 2);
      this.seconds = clamp(step / Math.max(.1, Math.abs(vx)), .145, behind > .73 ? .182 : .214);
      const ahead = clamp(vy * this.seconds * 1.65, -.73, .73);
      this.aimRows(row + ahead, ladder.count, support, true);
      this.goalX = across;
      this.phase = 0;
    }

    // Lead the centre of mass by half a support interval. The landing is
    // committed just before contact, so no finger slides as it curls shut.
    const before = this.phase;
    const u = this.phase = Math.min(1, before + dt / this.seconds);
    if (u < .34) this.aimRows(row + vy * this.seconds * (1.55 - u), ladder.count, support, false);
    const edge = ladder.halfWidth - .49;
    const nextX = clamp(across + vx * this.seconds * (1.45 - u), -edge, edge);
    const base = support.hand.across;
    const limit = Math.min(1, dt * 23) * (1 - smoothstep(u, .52, .88));
    const targetX = base + this.moving * clamp(this.moving * (nextX - base), -.36, .42);
    this.goalX = before === 0 ? targetX : this.goalX + clamp(targetX - this.goalX, -.26, .26) * limit;
    for (const hand of [true, false]) {
      const key = hand ? 'hand' : 'foot';
      const from = this.start![key], to = free[key];
      const w = crossStep(u, hand), was = crossStep(before, hand);
      const remaining = was < 1 ? (w - was) / (1 - was) : 0;
      // The trailing shoe gathers beside its partner without crossing it
      // when the leading glove reaches for the far side of a cell.
      const x = hand ? this.goalX : support.foot.across + this.moving *
        clamp(this.moving * (this.goalX - support.foot.across), -.49, .25);
      const y = hand ? this.goalHand : this.goalFoot;
      to.across = lerp(from.across, x, w);
      to.row = lerp(to.row, y, remaining);
      // Decide which side of the upright to stand on while the boot is
      // clear. Keep the exact point through contact and the next push.
      let span = Math.abs(x - from.across);
      if (!hand) {
        const committed = before > 0 && u >= .54 ? this.goalSole : undefined;
        this.goalSole = riggingPlant(ladder, x, -this.moving, support.foot.sole!, committed);
        const a = smoothstep(before, .09, .98), b = smoothstep(u, .09, .98);
        if (a < 1) to.sole = lerp(to.sole!, this.goalSole, (b - a) / (1 - a));
        span = Math.max(span, Math.abs(this.goalSole - from.sole!));
      }
      // A shoe can step up while its glove keeps the same purchase,
      // particularly under the top spar. Only lift a limb that travels.
      const distance = span + Math.abs(y - from.row) * ladder.pitch;
      const peak = hand ? .39 : .53;
      const height = smoothstep(distance, .01, .36);
      const arc = this.arc[key] = before === 0 ? height
        : Math.max(this.arc[key], Math.min(height, this.arc[key] + 13 * dt));
      to.lift = lerp(from.lift, arc, smoothstep(u, hand ? 0 : .025, peak))
        * (1 - smoothstep(u, peak, hand ? .93 : 1));
    }
    if (u === 1) this.moving = -this.moving;
  }
}
