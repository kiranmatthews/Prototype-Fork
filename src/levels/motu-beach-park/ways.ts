import * as C from '../../parkKit/curves';
import type { Curve, Point } from '../../parkKit/curves';
import { onGround } from '../../parkKit/pictures';
import type { Zone } from '../../parkKit/plan';
import { stripe } from '../../parkKit/shore';
import type { Surface } from '../../parkKit/surfaces';
import { FIRST, MOUTHS, SECOND, Y, pro, type XZ } from './lines';
import type { Site } from './site';

// WHAT THE GROUND SAYS. Flush paint that leads the eye and never stops a wheel: the three streams as they are born at the crater
// (fire to the west and ahead, warm water to the east), the water's way over the terraces and the street down to the arena, the
// Procession's dark stone, and the ripples the river has left beside its banks.

/** A stream that grows: its width at both ends, and a bright run in its middle. */
function stream(z: Zone, line: Curve, from: number, to: number, paints: readonly (readonly [paint: string, part: number, over: number])[]): void {
  for (const [paint, k, over] of paints) z.loft('Stream', paint, C.raise(line, over), q => { const w = C.lerp(from, to, q ** 1.6) / 2 * k; return [[w, 0], [-w, 0]]; }, { closed: false, solid: false, shadow: false });
}
const FIRE = [['ember', 1, .03], ['lava-glow', .34, .05]] as const, WATER = [['white', 1, .03], ['lagoon-floor', .88, .05]] as const;
/** A flat disc of paint. */
const disc = ([x, y, q]: Point, r: number, n = 28): Surface => ({ positions: [x, y, q, ...Array.from({ length: n }, (_, i) => [x + Math.cos(i / n * 2 * Math.PI) * r, y, q + Math.sin(i / n * 2 * Math.PI) * r]).flat()], normals: Array.from({ length: n + 1 }, () => [0, 1, 0]).flat(), uvs: Array.from({ length: (n + 1) * 2 }, () => 0), indices: Array.from({ length: n }, (_, i) => [0, (i + 1) % n + 1, i + 1]).flat() });
const flat = (knots: readonly XZ[], y: number, step = 1.4): Curve => C.spline(knots, { step, y });

export function ways({ plan }: Site): void {
  const glow = plan.zone('Glow'), water = plan.zone('Springs'), z = plan.zone('Ways');
  // three streams begin at his feet: fire to the left and ahead, water to the right; and a pale lane to the Procession's steps
  stream(glow, flat([[-14.5, 79.1], [-18.4, 79.3], [-23.2, 78.8]], Y.rim, .9), 1.3, 6.4, FIRE);
  stream(glow, flat([[-13, 80.2], [-13, 78.6], [-13, 77.1]], Y.rim, .7), 1.3, 8.6, FIRE);
  stream(water, flat([[-11.5, 79.2], [-6.2, 79.6], [1.6, 81.6], [10.4, 84.7], [18, 86.6], [24.4, 87.4]], Y.rim), 1.3, 8.2, WATER);
  stripe(z, 'Way', 'terrace', C.straight(pro(-3, 0, Y.rim), pro(.1, 0, Y.rim), 1.2), 6.6, .03);
  for (const [paint, r, over] of [['cream', 1.7, .07], ['navy', 1.42, .085]] as const) z.put('Start', paint, disc([-13, Y.rim + over, 79.1], r), { solid: false, shadow: false });
  onGround(z, 'Start', 'emblem', [-13, Y.rim, 79.1], 0, { wide: 2.5, tall: 2.5, lift: .1 });
  // the warm water runs on, terrace by terrace, down to the arena: follow it and you are in the finals
  stream(water, flat([[58.6, 80.2], [58.7, 77.9]], Y.first, .8), 7.6, 7.6, WATER);
  stream(water, flat([[58.7, 71.8], [60.2, 64.6], [59.9, 56.4], [57.4, 48.6], [58.6, 40.7]], Y.second), 6.6, 7, WATER);
  stream(water, flat([[58.6, 33.6], [59.3, 28.4], [MOUTHS.arena.at[0], MOUTHS.arena.at[1] + .1]], Y.bank), 6.6, 7, WATER);
  // the Procession: a road of the mountain's stone, laid over everything that is pale
  for (const [from, to, y] of [[14.4, 26, Y.first], [40.4, 52, Y.second], [66.4, 87.6, Y.bank], [112.8, 126.6, Y.bank]] as const) stripe(z, 'Way', 'basalt', C.straight(pro(from, 0, y), pro(to, 0, y), 5), 6.6, .03);
  // ripples: beside each terrace's edge, and in the west where the river throws its riders out
  for (const [lip, a, b, y] of [[FIRST, 28, 54, Y.first], [SECOND, 16, 44, Y.second]] as const) for (const [o, w] of [[2.2, .8], [3.7, .45]] as const) stripe(z, 'Ripple', 'reef-floor', C.lift(C.offset(C.part(lip, a, b), o, 'right'), y), w, .03);
}
