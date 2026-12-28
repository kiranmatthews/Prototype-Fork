// Tunnelbore Tracks (Grey Box) is the independent, editable reference for the
// Unreal port. Its three downhill runs turn east for the climbing galleries.
// docs/TUNNELBORE_TRACKS_GREYBOX.md describes the route and its colour cues.
//
// Both JSON files are standalone sources. Edit them directly or export from
// the in-game editor. The drawing in tools/tunnelbore-tracks-greybox refuses
// to overwrite hand edits. Never regenerate either from a campaign level.
//
// The bonus siding still opens the original grey Willowmill Cache. Both entries
// load on demand via src/greyboxLevels.ts and record no campaign progress.
// Parse the mesh data as text to keep it out of the bundler's syntax tree.
import type { CustomLevelData } from '../level';
import level from './tunnelbore-tracks-greybox.json?raw';
import bonus from './tunnelbore-tracks-greybox-bonus.json?raw';

export const TUNNELBORE_TRACKS_GREYBOX_LEVEL = JSON.parse(level) as CustomLevelData;
/** The room behind the course's bonus pad. It is also a level of its own in the level picker. */
export const TUNNELBORE_TRACKS_GREYBOX_BONUS = JSON.parse(bonus) as CustomLevelData;
