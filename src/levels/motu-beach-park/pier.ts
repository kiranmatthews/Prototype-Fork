import * as C from '../../parkKit/curves';
import type { Curve } from '../../parkKit/curves';
import * as P from '../../parkKit/parts';
import { SEA, Y, pier as out, xz } from './lines';
import type { Site } from './site';

// THE PIER: timber over the sea, and the hull of a boat hung under its head.

export function pier({ plan }: Site): void {
  const z = plan.zone('Pier'), y = Y.bank, stem = 6, head = 13, S1 = 25, S2 = 50.5;
  const hull = C.path([out(29.5, -10.2), out(29.5, 10.2), out(45.5, 10.2), out(45.5, -10.2)].map(p => [p[0], p[2], 7] as [number, number, number]), { closed: true, y, step: 1.3, straight: 2.4 });
  const plank: Curve = { closed: true, points: [out(0, -stem), out(0, stem), out(6.5, stem), out(18.5, stem), out(S1, stem), out(S1, head), out(S2, head), out(S2, -head), out(S1, -head), out(S1, -stem)] };
  z.ground('Pier deck', 'deck', plank, [hull], { spacing: 6 });
  z.face('Pier edge', 'timber', C.curve([out(18.5, stem), out(S1, stem), out(S1, head), out(S2, head), out(S2, -head), out(S1, -head), out(S1, -stem), out(0, -stem)]), y - .8, 'right'); z.face('Pier edge', 'timber', C.curve([out(0, stem), out(6.5, stem)]), y - .8, 'right');
  P.bowl(z, 'The Hull', { paint: 'mat', bands: [[.5, 'band']] }, hull, { to: y - 2.9, foot: 2.7, floor: 'deck-pale' });
  z.loft('Hull outside', 'carved', C.lift(C.offset(hull, .25, 'out'), y - .5), [[0, 0], [1.3, -1.6], [3.4, -2.9]], { closed: false, faces: 'down', solid: false });
  // up to it from the plaza: steps with a bank beside them; down from it to the beach: a roll-in into the river's mouth
  const root = P.stairs(z, 'Pier steps', { at: xz(out(0, -3.4)), top: y, way: 170, width: 5, steps: 16, paint: { tread: 'deck-pale', riser: 'timber', side: 'timber' } }); P.handrail(z, root, 0, { paint: 'rail-navy' });
  P.ramp(z, 'Pier bank', 'deck-pale', { closed: false, points: [out(0, 5.9), out(0, 2.5), out(0, -.8)] }, { down: 'left', to: 0, steepest: 24, foot: 5, crown: 2.8, coping: false, side: 'timber' });
  P.ramp(z, 'Slipway', 'deck-pale', { closed: false, points: [out(18.5, stem), out(12.5, stem), out(6.5, stem)] }, { down: 'left', to: 0, steepest: 25, foot: 7, crown: 3.2, coping: false, side: 'timber', base: -4.6 });
  // its long rail, on the side of the setting sun
  z.rail(C.curve([out(3, -stem + .5, y + .6), out(S1 - 1, -stem + .5, y + .6)]), { paint: 'rail-coral', height: .6 }); z.rail(C.curve([out(S1 + 1.5, -head + .6, y + .6), out(S2 - 2, -head + .6, y + .6)]), { paint: 'rail-coral', height: .6 });
  for (const [ss, rr] of [[[1, 10, 19], [-5.2, 5.2]], [[26.2, 34.4, 42.6, 49.6], [-12, 12]]] as const) for (const s of ss) for (const r of rr) z.turned('Pile', 'timber', xz(out(s, r)), [[.36, 0], [.3, y - .8 - (SEA - 3) + .4]], { y: SEA - 3, sides: 7 });
}
