// Current Affair is the campaign course and Unreal port reference. The main
// course was laid out anew in December 2026. Its flat colours distinguish
// banks, springs, takeoffs and high routes. See docs/SUNSET_SAFARI_GREYBOX.md.
//
// The two JSON files hold the campaign course and Willowmill Cache (metres, Y up).
// Edit them in place. The file IDs still use sunset-safari for links and saved edits.
import type { CustomLevelData } from '../level';
import level from './sunset-safari-greybox.json';
import bonus from './sunset-safari-greybox-bonus.json?raw';

export const SUNSET_SAFARI_GREYBOX_LEVEL = level as unknown as CustomLevelData;
/** The room behind the course's bonus pad. */
export const SUNSET_SAFARI_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
