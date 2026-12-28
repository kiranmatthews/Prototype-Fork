import { boardwalk } from './boardwalk.mjs';
import { lagoon } from './lagoon.mjs';
import { rides } from './rides.mjs';
import { fixtures } from './fixtures.mjs';
import { station } from './station.mjs';
export function scenery(c) {
  boardwalk(c);
  lagoon(c);
  rides(c);
  fixtures(c);
  station(c);
}
