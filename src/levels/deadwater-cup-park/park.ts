import type { CustomLevelData } from '../../level';
import { ParkPlan } from '../../parkKit/plan';
import { below } from './below';
import { bite } from './bite';
import { castle } from './castle';
import { circus } from './circus';
import { DUSK, laid } from './dusk';
import { hill } from './hill';
import { kraken } from './kraken';
import { BURNS, CREST, HILL, SEA } from './lines';
import { midway } from './midway';
import { pierhead } from './pierhead';
import { serpent } from './serpent';
import { Site } from './site';
import { town } from './town';

/** The districts, each a file of its own; the lines they share are in lines.ts. */
export const DISTRICTS = { kraken, below, hill, serpent, circus, midway, castle, bite, pierhead } as const;
export type District = keyof typeof DISTRICTS;

/** DEADWATER CUP (GREY BOX): what is left of a pleasure pier, and what its skaters made of it. A kraken of plaster lies in its deck with an arm round every ride; the old coaster runs round it like the rim
 * round a coin; years ago a fire broke the pier in two. `which`: some of its districts only, without the town behind them (for whoever works on one). */
export function deadwaterCupPark(which?: readonly District[]): CustomLevelData {
  const plan = new ParkPlan(), site = new Site(plan);
  for (const name of which ?? Object.keys(DISTRICTS) as District[]) DISTRICTS[name](site);
  if (!which) town(plan);
  site.props.build(plan.zone('Props'));
  return { v: 1, name: 'Deadwater Cup (Grey Box)', spawn: [0, CREST + .2, HILL.brink + .6], killY: -30, skatepark: true, ...DUSK,
    // (the sea is one sheet to the horizon: behind the tide line the ground is hollow over it)
    toonPark: { look: 'deadwater', water: [{ minX: -500, maxX: 500, minZ: -600, maxZ: 500, y: SEA }], land: [{ minX: -500, maxX: 500, minZ: 6, maxZ: 500 }], burns: BURNS }, components: plan.components(laid), groups: plan.groups };
}
