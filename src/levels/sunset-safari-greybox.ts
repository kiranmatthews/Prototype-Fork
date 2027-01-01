// Sunset Safari (Grey Box) is a standalone, editable port reference. The main
// course was laid out anew in December 2026. Its flat colours distinguish
// banks, springs, takeoffs and high routes. See docs/SUNSET_SAFARI_GREYBOX.md.
//
// The two JSON files are the level sources (metres, Y up). Willowmill Cache
// is still the independently editable grey box of the original bonus room.
// Never refresh either one from the campaign. src/greyboxLevels.ts registers
// both with the picker and keeps them outside campaign progress.
import type { CustomLevelData } from '../level';
import level from './sunset-safari-greybox.json';
import bonus from './sunset-safari-greybox-bonus.json?raw';

export const SUNSET_SAFARI_GREYBOX_LEVEL = level as unknown as CustomLevelData;
/** The room behind the course's bonus pad. */
export const SUNSET_SAFARI_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
