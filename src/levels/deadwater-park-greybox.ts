// Deadwater Park (Grey Box) is an independent layout for playtesting and porting.
// The admission deck at y = 178 leads through two crossings, the east-facing
// arcade, the Boomerang pools and the splash coaster to the exit at y = -201.
// The pad beside the arcade still leads to this grey box’s own Valve House.
//
// Both JSON files belong to the editor. Keep hand edits and never regenerate
// either from the archived layout. See docs/DEADWATER_PARK_GREYBOX.md for the route,
// test rides and the guarded construction script for the main course.
// Load the files as text to keep the mesh coordinates out of the bundler’s AST.
import type { CustomLevelData } from '../level';
import level from './deadwater-park-greybox.json?raw';
import bonus from './deadwater-park-greybox-bonus.json?raw';

export const DEADWATER_PARK_GREYBOX_LEVEL = JSON.parse(level) as CustomLevelData;
/** The room behind the course's bonus pad. It is also a level of its own in the level picker. */
export const DEADWATER_PARK_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
