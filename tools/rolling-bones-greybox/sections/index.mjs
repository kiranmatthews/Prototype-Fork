// The order of the scenes. He starts at s 60 as the tenth pin and rides away from it: north, then east, then south to the sea.
import { pin } from './pin.mjs'; import { lane } from './lane.mjs'; import { rackroom } from './rackroom.mjs'; import { back } from './back.mjs'; import { hip } from './hip.mjs'; import { house } from './house.mjs';
import { wall } from './wall.mjs'; import { bell } from './bell.mjs'; import { spare } from './spare.mjs'; import { eye } from './eye.mjs'; import { head } from './head.mjs'; import { lastdoor } from './lastdoor.mjs'; import { green } from './green.mjs';
export const START = { x: 0, y: 206, z: 60, heading: 0 }, SPAWN = 60;
export const SECTIONS = [pin, lane, rackroom, back, hip, house, wall, bell, spare, eye, head, lastdoor, green];
