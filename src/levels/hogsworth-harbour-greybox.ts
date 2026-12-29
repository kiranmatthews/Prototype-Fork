// Independent, editable reference for the Unreal port. These two December 2026 copies
// are maintained in the JSON files below, one component per line. Never regenerate them
// from the campaign course or its bonus.
//
// Follow the six districts along the ordered camera lane. The copper caps mark
// grindable folds in the solid roof meshes. The first two yellow switches have
// their own groups for the sorting chute and the Hook's crates and outer sail.
// The lighthouse fuse lifts the toll arm. The final dormer switch clears the
// Nitro loads on both routes and bursts the two racks beside the finish.
//
// The Storm Parlour remains a separate side-on level. The harbour places its own crystal
// and bonus pad. Both entries are registered in src/greyboxLevels.ts outside the campaign.
// Parsing the text on demand keeps the release build's memory use down.
import type { CustomLevelData } from '../level';
import level from './hogsworth-harbour-greybox.json?raw';
import bonus from './hogsworth-harbour-greybox-bonus.json?raw';

export const HOGSWORTH_HARBOUR_GREYBOX_LEVEL = JSON.parse(level) as CustomLevelData;
/** The room behind the course's bonus pad. It is also a level of its own in the level picker. */
export const HOGSWORTH_HARBOUR_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
