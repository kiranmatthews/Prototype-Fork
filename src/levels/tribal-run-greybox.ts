// Tribal Run (Grey Box) — The Drumline. A standalone skate course and Unreal port reference.
// Descend a full turn under the mill, cross the pipes in profile and climb back over the
// first drum. Scene groups, the map key and playtest routes are in docs/TRIBAL_RUN_GREYBOX.md.
//
// Edit the JSON directly or replace it with an editor export. The construction script in
// tools/tribal-run-greybox refuses to overwrite a hand edit. The Resonance Vault remains
// the original greybox room. Never regenerate either file from the campaign levels.
import type { CustomLevelData } from '../level';
// Parse the six-megabyte mesh data once when this level opens. Importing it as
// an object literal makes the build hold a syntax node for every coordinate.
import level from './tribal-run-greybox.json?raw';
import bonus from './tribal-run-greybox-bonus.json?raw';

export const TRIBAL_RUN_GREYBOX_LEVEL = JSON.parse(level) as CustomLevelData;
/** The room behind the course's bonus pad. */
export const TRIBAL_RUN_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
