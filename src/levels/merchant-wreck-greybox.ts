// The Merchant Wreck (Grey Box) is an independent development course and an Unreal port reference.
// Round the customs quay, run towards the camera through the sluice and board the wreck in the lagoon.
// Cross the hulls in side view, then turn towards the head-on transfers and the winding slipway.
// The course uses flat colours for play cues. See docs/MERCHANT_WRECK_GREYBOX.md for the survey.
//
// The two JSON files are the editable sources, one component per line. Keep edits here or export
// from the in-game editor. The initial drawing in tools/merchant-wreck-greybox refuses to overwrite
// a hand edit. Never rebuild either file from a campaign level.
//
// The Captain’s Last Ledger is still the original greybox room. Both levels load on demand through
// src/greyboxLevels.ts and stay out of campaign progress.
import type { CustomLevelData } from '../level';
import level from './merchant-wreck-greybox.json';
import bonus from './merchant-wreck-greybox-bonus.json?raw';

export const MERCHANT_WRECK_GREYBOX_LEVEL = level as unknown as CustomLevelData;
/** The room behind the course's bonus pad. */
export const MERCHANT_WRECK_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
