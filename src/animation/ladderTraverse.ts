import { MathUtils } from 'three';
import type { LadderGrip } from '../ladder';

const { clamp, lerp, smoothstep } = MathUtils;
export const pulse = (t: number, start: number, peak: number, end: number) =>
  smoothstep(t, start, peak) - smoothstep(t, peak, end);

export function climbPhase(grip: LadderGrip, side: number, hand: boolean): number {
  // Zero to one reaches. One to two bears weight. Match the high knee
  // at the lip even when the distance from the floor is an odd rung count.
  const high = (side === grip.leadingSide) !== hand;
  const { count } = grip.ladder;
  return (Math.min(grip.stride, count - 2) + count + Number(high)) % 2;
}

interface Hold {
  row: number;
  across: number;
  lift: number;
}

function climbHold(grip: LadderGrip, side: number, hand: boolean): Hold {
  const u = climbPhase(grip, side, hand);
  const { count } = grip.ladder;
  const low = Math.round(Math.min(grip.stride, count - 2) - u) + (hand ? 2 : 0);
  const reach = hand ? smoothstep(u, .01, .95) : smoothstep(u, .055, 1);
  return {
    row: lerp(low, Math.min(low + 2, count), reach),
    across: grip.across,
    lift: pulse(u, .01, .48, 1),
  };
}

interface Pair { hand: Hold; foot: Hold }

/** The open net has no single stride coordinate. Keep a diagonal pair
 * planted in rope coordinates while the other changes rows, columns or
 * both. Only the free pair follows a turn. Finish the step even if input
 * stops so both grips can close. Simulation owns this, never render time. */
export class LadderTraverse {
  private pairs?: [Pair, Pair];
  private moving = 1;
  private start?: Pair;
  private goalX = 0;
  private goalHand = 0;
  private goalFoot = 0;
  private age = 0;
  private phase = 1;
  private seconds = 0;
  private lastX?: number;
  private lastRow?: number;
  private pauseRow = 0;
  private pauseAge = 0;
  get rest(): number { return smoothstep(this.pauseAge, .025, .235); }

  hold(grip: LadderGrip, side: number, hand: boolean): Hold {
    const pair = this.pairs?.[Number((side === 1) === hand)];
    if (pair) return hand ? pair.hand : pair.foot;
    const target = climbHold(grip, side, hand);
    // Pause anywhere between steps without freezing an open glove or
    // suspended shoe. Only the free limb closes on the nearest real bar.
    // Keep its choice through the first few frames of a reversal.
    if (this.rest > 0 && target.lift > 0) {
      const base = Math.floor(this.pauseRow);
      if (base === Math.floor(grip.stride)) {
        const k = this.rest * (1 - smoothstep(Math.abs(this.pauseRow - grip.stride), 0, .24));
        const row = base + Math.round(2 * (this.pauseRow - base)) + (hand ? 2 : 0);
        target.row = lerp(target.row, Math.min(row, grip.ladder.count), k);
        target.lift *= 1 - k;
      }
    }
    return target;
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
    return this.pairs && .5 * (this.pairs[0].hand.across + this.pairs[1].hand.across);
  }

  get active(): boolean { return !!this.pairs; }
  get reach(): number { return this.pairs ? this.moving * pulse(this.phase, 0, .45, 1) : 0; }

  // A glove reaches up to the next rope. The opposite shoe steps on
  // the rope nearest the feet, including the bottom edge of the net.
  // Keep each choice through a small reversal near the half-row. A turn
  // cannot strand a glove four ropes above the last planted shoe.
  private aimRows(row: number, count: number, support: Pair, first: boolean): void {
    if (first || Math.abs(row - this.goalFoot) > .61)
      this.goalFoot = clamp(Math.round(row), Math.max(0, support.hand.row - 3), count - 2);
    if (first || Math.abs(row + 2.59 - this.goalHand) > .61)
      this.goalHand = clamp(Math.round(row + 2.59), 2, Math.min(count, support.foot.row + 3));
  }

  step(grip: LadderGrip, dt: number): void {
    if (dt <= 0) return;
    const { across, ladder } = grip;
    const row = Math.min(grip.stride, ladder.count - 2);
    const previousX = this.lastX ?? grip.caughtAcross;
    const vx = (across - previousX) / dt;
    const vy = (row - (this.lastRow ?? Math.min(grip.caughtStride, ladder.count - 2))) / dt;
    this.lastX = across;
    this.lastRow = row;
    const still = grip.direction === 0 && Math.abs(vx) < .001 && grip.mount === 1 && grip.pull === 0;
    // A quick tap can end on the other side of a bar. Let the previous
    // settle finish fading before choosing a different rung.
    const settle = still && (this.pauseAge <= .025 || Math.round(row * 2) === Math.round(this.pauseRow * 2));
    if (settle) this.pauseRow = row;
    this.pauseAge = clamp(this.pauseAge + (settle ? dt : -2 * dt), 0, .235);
    if (!ladder.rigging) return;

    // A straight climb keeps the same reversible gait as a narrow ladder.
    // Start from those exact holds on the first sideways step, mid-air or
    // mid-stride. Retain the planted glove even if the stick reverses.
    const canStep = grip.mount === 1 && grip.pull === 0;
    const first = !this.pairs;
    if (!this.pairs) {
      if (!canStep || Math.abs(vx) < .001) return;
      const pair = (side: number): Pair => {
        const hand = this.hold(grip, side, true), foot = this.hold(grip, -side, false);
        hand.across = foot.across = previousX;
        return { hand, foot };
      };
      this.pairs = [pair(-1), pair(1)];
      this.moving = climbPhase(grip, 1, true) < 1 ? 1 : -1;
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
      // One complete scuttle spans a mesh cell. Larger vertical changes
      // take longer so the lead knee can clear the next horizontal rope.
      this.seconds = clamp(ladder.cellWidth / (2 * Math.max(.1, Math.abs(vx))) - dt / 2, .15, .22);
      const ahead = clamp(vy * this.seconds * 1.65, -.73, .73);
      this.aimRows(row + ahead, ladder.count, support, true);
      this.goalX = across;
      this.phase = 0;
    }

    // Lead the centre of mass by half a support interval. The landing is
    // committed just before contact, so no finger slides as it curls shut.
    const before = this.phase;
    const u = this.phase = Math.min(1, before + dt / this.seconds);
    if (u < .60) this.aimRows(row + vy * this.seconds * (1.55 - u), ladder.count, support, false);
    const edge = ladder.halfWidth - .49;
    const nextX = clamp(across + vx * this.seconds * (1.45 - u), -edge, edge);
    const base = support.hand.across;
    const limit = Math.min(1, dt * 28) * (1 - smoothstep(u, .64, .94));
    const targetX = clamp(nextX, base - .54, base + .54);
    this.goalX = before === 0 ? targetX : this.goalX + clamp(targetX - this.goalX, -.26, .26) * limit;
    for (const hand of [true, false]) {
      const key = hand ? 'hand' : 'foot';
      const from = this.start![key], to = free[key];
      const w = hand ? smoothstep(u, 0, .94) : smoothstep(u, .04, 1);
      const was = hand ? smoothstep(before, 0, .94) : smoothstep(before, .04, 1);
      const remaining = was < 1 ? (w - was) / (1 - was) : 0;
      // The trailing shoe gathers beside its partner without crossing it
      // when the leading glove reaches for the far side of a cell.
      const across = hand ? this.goalX : support.foot.across + this.moving *
        Math.min(.26, this.moving * (this.goalX - support.foot.across));
      to.across = lerp(from.across, across, w);
      to.row = lerp(to.row, hand ? this.goalHand : this.goalFoot, remaining);
      to.lift = lerp(from.lift, 1, smoothstep(u, 0, .45)) * (1 - smoothstep(u, .45, hand ? .94 : 1));
    }
    if (u === 1) this.moving = -this.moving;
  }
}
