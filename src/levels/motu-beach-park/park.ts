import type { CustomLevelData } from '../../level';
import { MOTU_BEACH_LOOK as LOOK } from '../../motuBeachLook';
import { ParkPlan } from '../../parkKit/plan';
import { arena } from './arena';
import { DAYLIGHT } from './daylight';
import { fire } from './fire';
import { gallery } from './gallery';
import { horizon } from './horizon';
import { LAND, SEA, Y } from './lines';
import { marae } from './marae';
import { pier } from './pier';
import { rim } from './rim';
import { river } from './river';
import { Site } from './site';
import { street } from './street';
import { terraces } from './terraces';
import { mountain } from './volcano';
import { ways } from './ways';
import { west } from './west';

/** What is painted by the surface's own measure; the rest goes by where it lies on the map. */
const laid = (paint: string): boolean => !!(LOOK.paints[paint]?.uv || LOOK.cloths[paint] || LOOK.pictures[paint]);

/** MOTU BEACH INVITATIONAL (GREY BOX): fire comes down the mountain, runs round the turtle and round the temple in a figure of
 * eight, and leaves as a wave. Every district is a file of its own; the lines they share are in lines.ts. */
export function motuBeachPark(): CustomLevelData {
  const plan = new ParkPlan(), site = new Site(plan);
  const lava = fire(site);
  river(site, lava); marae(site); arena(site); gallery(site); street(site, terraces(site, lava));
  west(site, lava); pier(site); rim(site); ways(site);
  mountain(site); horizon(plan.zone('Horizon'), SEA);
  return { v: 1, name: 'Motu Beach Invitational (Grey Box)', spawn: [-13, Y.rim + .1, 78.2], killY: -30, skatepark: true, ...DAYLIGHT,
    toonPark: { look: 'motu-beach', water: [{ minX: -400, maxX: 400, minZ: -400, maxZ: 400, y: SEA }], land: LAND }, components: plan.components(laid), groups: plan.groups };
}
