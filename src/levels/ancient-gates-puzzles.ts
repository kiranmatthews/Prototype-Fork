import { CRATE_SIZE } from '../crateDimensions';
import type { CustomComponent } from '../level';
import type { GateRun, Bowl } from './ancient-gates-kit';

export function sentry(run: GateRun, x: number, y: number, foe: NonNullable<CustomComponent['foe']>,
  name: string, range = 1.4, speed = 1.6): void {
  run.add({ t: 'enemy', p: [x, y, 0], foe, axis: 'x', range, speed, nm: name });
}

/** Drop onto stretched hemp. The first few beads describe the fall, the
 * next describe the rebound. The receiver is higher than a rolling ollie. */
export function spring(run: GateRun, name: string, span: number, rise: number, bounce = 21): void {
  const { x, y } = run, bed = y - 2.5;
  run.add({ t: 'trampoline', p: [x + 5, bed, 0], s: [10, .55, 5.8], tex: 'wood', bounce, amp: 1.25, nm: name });
  // Roll off at 12 m/s. The bed catches the board about four metres
  // out. A held jump clears the wing formation at the first receiver.
  for (const [dx, dy] of [[1, .8], [2.8, -.7], [4.6, -1], [5.8, 1.5], [7.1, 4], [8.7, 5.9], [10.3, 7.4]])
    run.fruit(x + dx, y + dy);
  run.pit(x, x + span, bed, name + ' · under the net');
  run.x += span;
  run.y += rise;
}

type Swing = { offset: number; height: number; length: number; phase: number; range: number; rate: number };
export function ferry(run: GateRun, name: string, span: number, rise: number, swings: Swing[]): void {
  const { x, y } = run;
  for (const [i, s] of swings.entries()) {
    run.add({ t: 'ropeswing', p: [x + s.offset, y + s.height, 0], len: s.length, amp: .44, speed: s.rate,
      axis: 'x', range: s.range, cycle: s.rate, phase: s.phase, travelPhase: s.phase - .25, nm: name + ' · ' + (i + 1) });
    run.fruit(x + s.offset, y + s.height - s.length + 1.4);
    run.fruit(x + s.offset + s.range + 3, y + s.height - s.length + 3);
  }
  run.pit(x, x + span, y - 3, name + ' · ravine');
  run.x += span;
  run.y += rise;
}

/** Each pair is pinned against the moving web in its own coordinates.
 * Paths are measured from the foot. Allow a whole body above each hold. */
export function weave(run: GateRun, name: string, grp: number, high: boolean): void {
  const { x, y } = run, at = x + 7.4, height = high ? 11.2 : 9.8, w = 12.8;
  run.groups.push({ id: grp, nm: name, parent: run.sections.length });
  run.add({ t: 'rigging', p: [at, y + height, -.46], grp, w, len: height, amp: high ? .24 : .16,
    speed: high ? 1.49 : 1.2, phase: high ? 1.7 : -.5, nm: name });
  const cluster = (dx: number, up: number, horizontal = false, reverse = false) => {
    for (let i = 0; i < 2; ++i) {
      run.add({ t: 'crate', kind: !!i === reverse ? 'nitro' : 'tnt', grp, nm: name + ' · lashings',
        p: [at + dx + (horizontal ? i * CRATE_SIZE : 0), y + up + (horizontal ? 0 : i * CRATE_SIZE), CRATE_SIZE / 2 - .46] });
    }
  };
  if (high) {
    cluster(-2, .4);
    cluster(-5.6, 6.6, true, true);
    cluster(.35, 5.9, false, true);
    cluster(3.2, 1, true);
    cluster(3, 9.6, true);
  } else {
    cluster(-1.8, .35);
    cluster(-4, 6.5, true, true);
    cluster(2.5, 3.6, false, true);
  }
  const route = high
    ? [[-5, 2], [-4, 4.4], [-2, 4.4], [0, 4.4], [2.4, 4.4], [4.5, 5.5], [5.6, 7], [5.6, 9], [5.6, 11]]
    : [[-5, 2], [-4, 4], [-1.8, 4], [0, 5], [0, 7], [2.5, 7.5], [4.6, 8.4], [5.6, 9.6]];
  for (const [dx, up] of route) run.add({ t: 'wumpa', p: [at + dx, y + up, 0], grp });
  run.x += 13.8;
  run.y += height;
  run.pit(x, run.x, y - 2, name + ' · shaft');
}

/** The bar is a diameter. Commit as the left end descends, then grind
 * through the axle to meet a receiver above the centre on the rising end. */
export function wheel(run: GateRun, bowl: Bowl, name: string, span: number, rate: number, angle: number, bars: number): void {
  const radius = span / 2, at = bowl.east + radius - .55, hub = bowl.eastY + 2.5;
  // Additional diameters give a second chance on the return swing. All
  // the spokes are live, including the end that started on the far side.
  for (let i = 0; i < bars; i++) {
    const a = (angle / 180 + i / bars) * Math.PI, dx = radius * Math.cos(a), dy = radius * Math.sin(a);
    run.add({ t: 'rail', p: [at, hub, 0], pts: [[-dx, 0, 0, -dy], [dx, 0, 0, dy]],
      turning: { axis: [0, 0, 1], speed: rate }, drive: 14, settle: 20, coping: true, wobble: .55,
      color: '#ffb42e', nm: name });
  }
  run.x = bowl.east + span - 2;
  run.y = hub + 1.5;
  run.pit(bowl.east + .6, run.x, bowl.floor - 1, name + ' · wheel pit');
  for (let i = -2; i <= 2; ++i) run.fruit(at + i * radius * .37, hub + 1 + i * .48);
}
