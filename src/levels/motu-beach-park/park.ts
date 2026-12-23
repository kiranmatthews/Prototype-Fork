import type { CustomLevelData } from '../../level';
import { MOTU_BEACH_LOOK as LOOK } from '../../motuBeachLook';
import { ParkPlan } from '../../parkKit/plan';
import { arena } from './arena';
import { centre } from './centre';
import { channels } from './channels';
import { coast } from './coast';
import { DAYLIGHT } from './daylight';
import { forum } from './forum';
import { harbour } from './harbour';
import { hill } from './hill';
import { horizon } from './horizon';
import { LAND, SEA, Y } from './lines';
import { lookout } from './lookout';
import { pier } from './pier';
import { baths } from './baths';
import { Site } from './site';
import { street } from './street';
import { terraces } from './terraces';
import { viaduct } from './viaduct';
import { ways } from './ways';
import { west } from './west';
import { westside } from './westside';

/** What is laid by the surface's own measure: boards and courses of stone, and, to the decimetre, the joints that only run down from a lip, metres apart. The rest
 * goes by where it lies on the map. */
const laid = (paint: string): boolean | 'roughly' => { const { uv, slab } = LOOK.paints[paint] ?? {}; return uv && slab && slab[1] > 30 ? 'roughly' : !!(uv || LOOK.cloths[paint]); };

/** MOTU BEACH INVITATIONAL (GREY BOX): the waterfront of an island town, made over with its skaters. Water comes down from the hill in
 * three channels, runs through the old tidal baths round a turtle and round the forum in a figure of eight, and meets the sea at a
 * breakwater drawn like a wave. For a week each summer the baths are drained and the contest is held there. Every district is a file
 * of its own; the lines they share are in lines.ts. */
export function motuBeachPark(): CustomLevelData {
  const plan = new ParkPlan(), site = new Site(plan), water = channels(site);
  baths(site, water); forum(site); arena(site); viaduct(site); street(site, terraces(site, water));
  west(site, water); pier(site); lookout(site); ways(site);
  hill(site); coast(plan.zone('Coast')); westside(site); harbour(site); centre(site); site.town.build(plan.zone('Town stock')); horizon(plan.zone('Horizon'), SEA);
  return { v: 1, name: 'Motu Beach Invitational (Grey Box)', spawn: [-13, Y.rim + .1, 78.2], killY: -30, skatepark: true, ...DAYLIGHT,
    toonPark: { look: 'motu-beach', water: [{ minX: -400, maxX: 400, minZ: -400, maxZ: 400, y: SEA }], land: LAND }, components: plan.components(laid), groups: plan.groups };
}
