import { runAncientGates } from './ancient-gates-pilot.mjs';

export function* runAncientGatesBonus(r, options = {}) {
  const result = yield* runAncientGates(r, options);
  if (!options.shortcut && !options.expectMiss && result.cratesBroken !== r.l.totalCrates)
    throw Error(`Recovered ${result.cratesBroken} of ${r.l.totalCrates} boxes in the Hoard`);
  return result;
}
