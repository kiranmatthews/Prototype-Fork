import type { Clearing } from '../../parkKit/mountain';
import type { ParkPlan } from '../../parkKit/plan';
import type { Curve, Point } from '../../parkKit/curves';

/** What the districts share while the park is put down: the plan, and the ground the mountain's rock has to keep clear of. The
 * rock is laid last (fire.ts `mountain`), under and beside everything that was ridden into it. */
export class Site {
  readonly clear: Clearing[] = [];
  constructor(readonly plan: ParkPlan) {}
  /** The rock stays under this closed line (at the height of its corners) and rises again beside it. */
  keep(line: Curve, o: Partial<Clearing> = {}): void { this.clear.push({ line, under: .5, slope: 1.7, ledge: 1, ...o }); }
}
/** A closed line down one side and back up the other. */
export const loop = (a: Curve, b: Curve): Curve => ({ closed: true, points: [...a.points, ...[...b.points].reverse()] });
/** The same line at other heights. */
export const level = (c: Curve, y: number | ((p: Point, i: number) => number)): Curve => ({ closed: c.closed, points: c.points.map((p, i) => [p[0], typeof y === 'number' ? y : y(p, i), p[2]] as Point) });

/** The paints of what is built by hand: dark for fire's stone, pale for the sun's. */
export const DARK = { top: 'basalt', side: 'stone' } as const, PALE = { top: 'terrace', side: 'stone-pale' } as const;
export const STEPS = { tread: 'tread', riser: 'riser', side: 'stone-pale' } as const, STEPS_DARK = { tread: 'tread-dark', riser: 'riser-dark', side: 'stone' } as const;
