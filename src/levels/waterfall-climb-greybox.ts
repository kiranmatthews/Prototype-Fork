// Waterfall Climb (Grey Box) is an independent layout for playtesting and the Unreal port.
// A curved steering lane follows the river between three side-on climbs.
// Edit waterfall-climb-greybox.json by hand or export it from the editor. Its numbered
// groups, colour key and movement tests are described in docs/WATERFALL_CLIMB_GREYBOX.md.
//
// The pad at the foot of the first falls still opens the original greybox bonus room.
// Both files are independent of the campaign and of each other. See src/greyboxLevels.ts.
import type { CustomLevelData } from '../level';
import level from './waterfall-climb-greybox.json';
import bonus from './waterfall-climb-greybox-bonus.json';

export const WATERFALL_CLIMB_GREYBOX_LEVEL = level as unknown as CustomLevelData;
/** The room behind the course's bonus pad. */
export const WATERFALL_CLIMB_GREYBOX_BONUS = bonus as unknown as CustomLevelData;
