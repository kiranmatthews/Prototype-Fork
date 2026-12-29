// Independent, editable reference for the Unreal port. These two December 2026 copies
// are maintained in the JSON files below, one component per line. Never regenerate them
// from the campaign course or its bonus.
//
// The six harbour districts follow the ordered camera lane. The copper caps mark convex
// folds in the solid roof meshes. Only the folds provide those grinds. The blue panes
// break on contact and the red marks show the departures. The off-course silhouettes
// fade into height fog as the roofline descends toward the clock.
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
