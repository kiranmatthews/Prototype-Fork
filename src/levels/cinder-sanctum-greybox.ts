// Cinder Sanctum (Grey Box) is an independent port reference. Edit the JSON in place.
// The main route runs north through the casting floor, east along the first gallery,
// north past the vault, east over the furnace and north through the split crucible.
// The two eastbound stretches use side views. The upper furnace stair leads to the
// crystal. The mill beneath it catches a miss and rejoins at the same ramp.
//
// Plain stone is permanent, gold steps retract into the walls, and phase pads use
// the game's own warning outline. Steps in a crossing share a cycle. Copper bars
// above each slot count its turn, starting with one. Groups follow the walk order.
//
// Cinder Vault is still the original greybox room. Neither file imports campaign
// geometry. The picker loads both as text on demand (see src/greyboxLevels.ts).
import type { CustomLevelData } from '../level';
import level from './cinder-sanctum-greybox.json?raw';
import bonus from './cinder-sanctum-greybox-bonus.json?raw';

export const CINDER_SANCTUM_GREYBOX_LEVEL = JSON.parse(level) as CustomLevelData;
/** The room behind the course's bonus pad. It is also a level of its own in the level picker. */
export const CINDER_SANCTUM_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
