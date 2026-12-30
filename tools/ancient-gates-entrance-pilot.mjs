import { runAncientGates } from './ancient-gates-pilot.mjs';

export function* approachAncientHoard(r) {
  return yield* runAncientGates(r, { stopAtBonus: true });
}
