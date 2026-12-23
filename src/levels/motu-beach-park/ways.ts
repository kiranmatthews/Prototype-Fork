import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import { onGround } from '../../parkKit/pictures';
import type { Zone } from '../../parkKit/plan';
import { stripe } from '../../parkKit/shore';
import type { Surface } from '../../parkKit/surfaces';
import { FIRST, GATE, MOUTHS, SECOND, TONGUE, Y, pro, xz, type XZ } from './lines';
import type { Site } from './site';

// WHAT THE GROUND SAYS. Flush paint that leads the eye and never stops a wheel: the three streams as they are born at the crater
// (fire to the west and ahead, whose glowing hearts are fire.ts's; warm water to the east), the water's way over the terraces and the
// street down to the arena, the Procession's dark stone, and the ripples the river has left beside its banks. (Coats of paint lie two
// centimetres apart, and low: a wheel is ten high, and must not look sunk in them.)

/** A stream that grows: its width at both ends, and a bright run in its middle. Where it runs over a brink that lies aslant (`brink`:
 * two places on it, with what is behind it to the right of the way from one to the other) it ends along that. */
function stream(z: Zone, line: Curve, from: number, to: number, paints: readonly (readonly [paint: string, part: number, over: number])[], brink?: readonly [XZ, XZ]): void {
  for (const [paint, k, over] of paints) if (brink) {
    const [a, b] = brink, past = (p: Point): number => (b[0] - a[0]) * (p[2] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]);
    const edge = (side: C.Side): Point[] => { const all = C.raise(C.offset(line, q => C.lerp(from, to, q ** 1.6) / 2 * k, side), over).points, i = all.findIndex(p => past(p) < 0), p = all[i - 1], q = all[i], t = past(p) / (past(p) - past(q)); return [...all.slice(0, i), [C.lerp(p[0], q[0], t), p[1], C.lerp(p[2], q[2], t)]]; };
    z.ground('Stream', paint, { closed: true, points: [...edge('left'), ...edge('right').reverse()] }, [], { spacing: 1e3, solid: false, shadow: false });
  } else z.loft('Stream', paint, C.raise(line, over), q => { const w = C.lerp(from, to, q ** 1.6) / 2 * k; return [[w, 0], [-w, 0]]; }, { closed: false, solid: false, shadow: false });
}
const FIRE = [['ember', 1, .03]] as const, WATER = [['white', 1, .03], ['lagoon-floor', .88, .05]] as const;
/** A flat disc of paint. */
const disc = ([x, y, q]: Point, r: number, n = 28): Surface => ({ positions: [x, y, q, ...Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 2 * Math.PI) * r, y, q + Math.sin(i / n * 2 * Math.PI) * r]).flat()], normals: Array.from({ length: n + 1 }, () => [0, 1, 0]).flat(), uvs: Array.from({ length: (n + 1) * 2 }, () => 0), indices: Array.from({ length: n }, (_, i) => [0, (i + 1) % n + 1, i + 1]).flat() });
const flat = (knots: readonly XZ[], y: number, step = 1.4): Curve => C.spline(knots, { step, y });

export function ways({ plan }: Site): void {
  const glow = plan.zone('Glow'), water = plan.zone('Springs'), z = plan.zone('Ways');
  // three streams begin at his feet: fire to the left and ahead, water to the right; and a pale lane to the Procession's steps
  stream(glow, flat([[-14.5, 79.1], [-18.4, 79.3], [-23.2, 78.8], [-28, 78]], Y.rim, .9), 1.3, 10.4, FIRE, [xz(GATE.points[GATE.points.length - 1]), xz(GATE.points[0])]);
  // (the ground rises two centimetres to the tongue's brink)
  const [p, q] = TONGUE.points, l = Math.hypot(q[0] - p[0], q[2] - p[2]), brink = [-9, 9].map((k): XZ => [p[0] - (q[2] - p[2]) / l * k, p[2] + (q[0] - p[0]) / l * k]);
  stream(glow, C.spline([[-13, 80.2, Y.rim], [-13, 78.4, Y.rim], [-13, 77.2, Y.rim + .01], [-13, 76, Y.rim + .01]], { step: .7 }), 1.3, 9.6, FIRE, [brink[0], brink[1]]);
  stream(water, flat([[-11.5, 79.2], [-6.2, 79.6], [1.6, 81.6], [10.4, 84.7], [18.4, 86], [24.6, 87.6]], Y.rim), 1.3, 8.3, WATER);
  stripe(z, 'Way', 'terrace', C.straight(pro(-3, 0, Y.rim), pro(.1, 0, Y.rim), 1.2), 6.6, .03);
  for (const [paint, r, over] of [['cream', 1.7, .07], ['navy', 1.42, .09]] as const) z.put('Start', paint, disc([-13, Y.rim + over, 79.1], r), { solid: false, shadow: false });
  onGround(z, 'Start', 'emblem', [-13, Y.rim, 79.1], 0, { wide: 2.5, tall: 2.5, lift: .11 });
  // the warm water runs on, terrace by terrace, down to the arena: follow it and you are in the finals
  stream(water, flat([[58.7, 71.8], [60.2, 64.6], [59.9, 56.4], [57.4, 48.6], [58.6, 40.7]], Y.second), 6.6, 7, WATER);
  stream(water, flat([[58.6, 33.6], [59.3, 28.4], [MOUTHS.arena.at[0], MOUTHS.arena.at[1] + .1]], Y.bank), 6.6, 7, WATER);
  // the Procession: a road of the mountain's stone, laid over everything that is pale
  for (const [from, to, y] of [[14.4, 26, Y.first], [40.4, 52, Y.second], [66.4, 87.6, Y.bank], [112.8, 123.1, Y.bank]] as const) stripe(z, 'Way', 'basalt', C.straight(pro(from, 0, y), pro(to, 0, y), 5), 6.6, .03);
  // ripples: beside each terrace's edge, and in the west where the river throws its riders out
  for (const [lip, a, b, y] of [[FIRST, 28, 54, Y.first], [SECOND, 16, 44, Y.second]] as const) for (const [o, w] of [[2.2, .8], [3.7, .45]] as const) stripe(z, 'Ripple', 'reef-floor', C.lift(C.offset(C.part(lip, a, b), o, 'right'), y), w, .03);
}
