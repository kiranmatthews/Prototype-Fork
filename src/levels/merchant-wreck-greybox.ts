// The Merchant Wreck (Grey Box) is an independent development course and an Unreal port reference.
// It starts on the quay toward -Z, runs along +X through the hold and leaves via a bending slipway.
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
import bonus from './merchant-wreck-greybox-bonus.json';

export const MERCHANT_WRECK_GREYBOX_LEVEL = level as unknown as CustomLevelData;
/** The room behind the course's bonus pad. */
export const MERCHANT_WRECK_GREYBOX_BONUS = bonus as unknown as CustomLevelData;
