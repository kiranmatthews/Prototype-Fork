import * as C from '../../parkKit/curves';
import type { Zone } from '../../parkKit/plan';
import { stripe } from '../../parkKit/shore';
import { merge, surface, tube } from '../../parkKit/surfaces';
import { Y, pro } from './lines';
import type { Site } from './site';

// WHAT JOINS THE DISTRICTS: the dark granite of the Parade, laid through everything that is pale, from the lookout's edge to the forum's
// steps, and the Crossing's bar over the water. (Paving laid over paving lies three centimetres higher: a wheel does not feel it.)

/** THE CROSSING: one bar from the west bank to the forum. It begins on the broad back of the cape, keeps to its crest out to the point,
 * and leaps from there over the meeting of the two basins down to the low court: beach and forum in one line, both ways. A bowed timber
 * carries it over the gap. */
function crossing(z: Zone): void {
  const from = -31.2, to = -10.5, bow = (x: number): number => { const u = (x - from) / (to - from); return C.lerp(1.1, -.1, u) + 7.8 * u * (1 - u); };
  const level = C.spline([[-65, -22, 2.74], [-59.2, -26, 2.46], [-56.5, -27.36, 2.08], [-53.4, -28.6, 1.9], [-45.1, -30.65, 1.76], [-39.2, -31.87, 1.72], [-33.2, -32.4, 1.72], [-27.4, -32.65, 1.72], [-19, -34, 1], [-12, -35.65, .52], [-8.8, -36.4, .52]], { step: .3 });
  // (it lies on the bow, and at both ends eases off it to the height of a rail)
  const fine = C.lift(level, (_, p) => { const b = bow(p[0]) + .035; return (p[1] + b + Math.hypot(p[1] - b, .5)) / 2; }), bar = C.thinned(fine, .03), all = C.lengthOf(fine);
  z.rail(bar, { bare: true, name: 'Crossing' }); z.tube('Crossing', 'rail-coral', bar, .075, { sides: 6, solid: false });
  // (its posts are open where they end: in the bar, in the ground and in the timber)
  const posts = surface();
  for (let i = 0; i < 15; i++) { const p = C.pointAt(fine, C.lerp(.3, all - .3, i / 14)), over = p[0] > from && p[0] < to ? p[1] - bow(p[0]) + .03 : .7; if (over > .2) merge(posts, tube(C.curve([p, [p[0], p[1] - over, p[2]]]), .06, 5, false)); }
  z.put('Crossing', 'rail-coral', posts, { solid: false });
  const back = C.lift(C.part(fine, C.reach(fine, from, -32.5).s, C.reach(fine, to, -36).s), (_, p) => bow(p[0]));
  z.loft('Crossing bow', 'timber', C.thinned(back, .04), t => { const w = .09 + .06 * Math.sin(Math.PI * t), d = .16 + .2 * Math.sin(Math.PI * t); return [[w, -d], [w, 0], [-w, 0], [-w, -d]]; }, { solid: false });
}

export function ways({ plan }: Site): void {
  const z = plan.zone('Ways');
  stripe(z, 'Way', 'terrace', C.straight(pro(-3, 0, Y.rim), pro(.1, 0, Y.rim), 1.2), 6.6, .03);
  for (const [from, to, y] of [[14.4, 26, Y.first], [40.4, 52, Y.second], [66.4, 87.6, Y.bank], [112.8, 123.1, Y.bank]] as const) stripe(z, 'Way', 'granite', C.straight(pro(from, 0, y), pro(to, 0, y), 5), 6.6, .03);
  crossing(plan.zone('Crossing'));
}
