import { LegError } from '../pilot.mjs';
import { LEAP, STEP } from './07-stair.mjs';
import { aside, sweep } from './08-rope.pilot.mjs';

/** One leap of the stair. True if he stands on the next step; false if he slipped and stands on the shelf. */
function* leap(r, i) {
  try { yield* r.jump(r.m('stair') + STEP * i - .4, { hold: 3 }); } catch (error) { if (!(error instanceof LegError)) throw error; }
  for (let n = 0; r.on !== 'ground'; n++) { if (n > 200) r.fail(`hangs at step ${i + 1}`); yield* r.hold(r.on === 'hang' ? { jump: n % 20 > 7 && n % 20 < 11 } : {}); }
  return r.y > 1.2 * i - .5;
}
/** From the shelf back to the corner: to its end, up at the edge over his head, and on again when the first step comes. */
function* back(r) {
  const e = r.m('stair'), west = extra => r.hold({ aim: [-1, 0], ...extra }); yield* r.run(e + 2.6); r.say('up to the corner again');
  for (let n = 0; n < 16; n++) yield* west({ jump: true });
  for (let n = 0; r.y < -.2 || r.on !== 'ground'; n++) { if (n > 150) r.fail('does not get back to the corner'); yield* west({ jump: r.on === 'hang' && n % 20 > 7 && n % 20 < 11 }); }
  yield* r.stop(e - 2.4); yield* r.wait(LEAP - .9);
}
export const legs = [
  { name: 'The stair', from: 11.3, flow: true, grid: .8, *go(r) {
    const l = r.m('ledge'); if (r.all) { yield* sweep(r, 5, [17.6, 19.6, 21.4, 19.3, 18.2, 20.4, 17.4, 21.6], 1.4); yield* aside(r, 32, -1.6); yield* r.spin({ seconds: .6 }); }
    // He runs at the stone and on as soon as it lets him, and leaps at every edge.
    yield* r.run(48, { by: 9, until: () => r.s > 44 && r.on === 'ground' });
    for (let i = 0, slips = 0; i <= 8; i++) if (!(yield* leap(r, i))) { if (++slips > 4) r.fail('slipped five times'); yield* back(r); i = -1; }
    if (r.all) yield* sweep(r, 6, [3.6, 2.4, 1.6, 3.2, 2.2].map(s => l + s), -1.2);
    yield* r.bank(l + 8.5, { u: 1.4 });
  } },
];
