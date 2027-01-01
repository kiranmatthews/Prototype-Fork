// An independent, editable grey box for the Unreal port. The main midway
// begins heading east in profile, switches to chase for the water rides,
// returns to profile at the arcade and heads north to the ghost train.
// See docs/HAUNTED_HASSLE_GREYBOX.md for the route and the play checks.
//
// These two JSON files are the level sources. Keep manual edits here or
// replace either with its in-game export. Keep both independent of the archived layout.
// Loading as text keeps large arrays of mesh vertices out of the build AST.
import type { CustomLevelData } from '../level';
import level from './haunted-hassle-greybox.json?raw';
import bonus from './haunted-hassle-greybox-bonus.json?raw';

export const HAUNTED_HASSLE_GREYBOX_LEVEL = JSON.parse(level) as CustomLevelData;
/** The room behind the course's bonus pad. It is also a level of its own in the level picker. */
export const HAUNTED_HASSLE_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
