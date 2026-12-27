// Tribal Run (Grey Box) — The Drumline. A standalone skate course and Unreal port reference.
// The route starts along -Z, turns east through the side gallery and returns above the first
// drum. Scene groups, the map key and playtest routes are in docs/TRIBAL_RUN_GREYBOX.md.
//
// Edit the JSON directly or replace it with an editor export. The construction script in
// tools/tribal-run-greybox refuses to overwrite a hand edit. The Resonance Vault remains
// the original greybox room. Never regenerate either file from the campaign levels.
import type { CustomLevelData } from '../level';
import level from './tribal-run-greybox.json';
import bonus from './tribal-run-greybox-bonus.json';

export const TRIBAL_RUN_GREYBOX_LEVEL = level as unknown as CustomLevelData;
/** The room behind the course's bonus pad. */
export const TRIBAL_RUN_GREYBOX_BONUS = bonus as unknown as CustomLevelData;
